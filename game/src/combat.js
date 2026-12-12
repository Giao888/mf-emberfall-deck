// Combat resolution: intents, card effects, status ticks and turn flow.
// Pure state transitions plus a floating-text event list for the renderer;
// input and drawing live in their own modules.

import { BASE_ENERGY, FOES, HAND_SIZE } from './config.js';
import { cardStats } from './state.js';

function foeGroup(rng, row, kind) {
  if (kind === 'boss') return ['furnaceheart'];
  if (kind === 'elite') {
    return row >= 4 ? [rng.pick(['kilnknight', 'slagbrute']), 'emberbat'] : [rng.pick(['slagbrute', 'kilnknight'])];
  }
  if (row === 0) return [rng.pick(['sootling', 'emberbat'])];
  if (row <= 2) return rng.chance(0.5) ? [rng.pick(['cindermaw', 'ashpriest'])] : ['sootling', 'emberbat'];
  if (row <= 4) return rng.chance(0.5)
    ? [rng.pick(['slagbrute', 'cindermaw']), rng.pick(['emberbat', 'sootling'])]
    : [rng.pick(['ashpriest', 'cindermaw']), 'sootling'];
  return rng.chance(0.5)
    ? [rng.pick(['kilnknight', 'slagbrute'])]
    : ['cindermaw', rng.pick(['ashpriest', 'emberbat'])];
}

function rollIntent(rng, foe) {
  const t = FOES[foe.kind];
  const [wAtk, wDef, wBuff, wDebuff] = t.weights;
  const roll = rng.next() * (wAtk + wDef + wBuff + wDebuff);
  if (roll < wAtk) {
    const base = rng.range(t.atk[0], t.atk[1]) + foe.strength;
    return { type: 'attack', value: foe.weak > 0 ? Math.floor(base * 0.75) : base };
  }
  if (roll < wAtk + wDef) return { type: 'defend', value: rng.range(6, 11) };
  if (roll < wAtk + wDef + wBuff) return { type: 'buff', value: rng.range(1, 2) };
  return { type: 'debuff', value: rng.range(1, 2) };
}

export function startCombat(run, rng, kind) {
  const row = run.current ? run.current.row : 0;
  const foes = foeGroup(rng, row, kind).map((id) => {
    const t = FOES[id];
    const scale = kind === 'boss' ? 0 : Math.floor(row * 1.6);
    const hp = rng.range(t.hp[0], t.hp[1]) + scale;
    return {
      kind: id, name: t.name, icon: t.icon, hp, maxHp: hp,
      block: 0, strength: 0, burn: 0, vulnerable: 0, weak: 0, intent: null,
    };
  });
  const combat = {
    kind,
    foes,
    drawPile: rng.shuffle(run.deck),
    hand: [],
    discard: [],
    exhaust: [],
    energy: BASE_ENERGY,
    maxEnergy: BASE_ENERGY,
    block: 0,
    strength: run.relics.includes('whetstone') ? 1 : 0,
    vulnerable: 0,
    weak: 0,
    turn: 1,
    selected: -1,
    log: kind === 'boss' ? 'The Furnace Heart wakes…' : 'Foes bar the way!',
    floats: [], // {x-slot, text, color, t} rendered by render.js
    over: false,
  };
  if (run.relics.includes('bellowsheart')) combat.energy += 1;
  for (const foe of foes) foe.intent = rollIntent(rng, foe);
  drawCards(combat, rng, HAND_SIZE);
  run.combat = combat;
  run.screen = 'combat';
  return combat;
}

export function drawCards(combat, rng, n) {
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= 10) return;
    if (!combat.drawPile.length) {
      if (!combat.discard.length) return;
      combat.drawPile = rng.shuffle(combat.discard);
      combat.discard = [];
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

function float(combat, slot, text, color) {
  combat.floats.push({ slot, text, color, t: 0 });
}

function damageFoe(run, combat, foe, raw) {
  let amount = raw;
  if (foe.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(foe.block, amount);
  foe.block -= blocked;
  foe.hp -= amount - blocked;
  const slot = combat.foes.indexOf(foe);
  float(combat, slot, blocked && amount - blocked === 0 ? 'Blocked' : `-${amount - blocked}`, '#ffd166');
  if (foe.hp <= 0 && !foe.dead) {
    foe.dead = true;
    foe.hp = 0;
    run.kills += 1;
    run.score += foe.kind === 'furnaceheart' ? 500 : 40;
    float(combat, slot, 'Slain!', '#ff8c42');
  }
}

export function damagePlayer(run, combat, raw) {
  let amount = raw;
  if (combat.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(combat.block, amount);
  combat.block -= blocked;
  run.hp -= amount - blocked;
  float(combat, 'player', blocked && amount - blocked === 0 ? 'Blocked' : `-${amount - blocked}`, '#ff6b6b');
  return amount - blocked;
}

// A card needs a chosen foe when it hits one target and several are alive.
export function needsTarget(combat, card) {
  const d = cardStats(card);
  const targeted = (d.dmg || d.burn || d.vulnerable || d.weak) && !d.all;
  return Boolean(targeted) && combat.foes.filter((f) => !f.dead).length > 1;
}

export function playCard(run, rng, handIndex, targetIndex) {
  const combat = run.combat;
  if (!combat || combat.over) return { ok: false };
  const card = combat.hand[handIndex];
  if (!card) return { ok: false };
  const d = cardStats(card);
  if (d.cost > combat.energy) {
    combat.log = 'Not enough energy!';
    return { ok: false, reason: 'energy' };
  }
  const alive = combat.foes.filter((f) => !f.dead);
  let target = combat.foes[targetIndex];
  if (!target || target.dead) target = alive[0];
  if (needsTarget(combat, card) && (targetIndex === undefined || targetIndex === null)) {
    combat.selected = handIndex;
    combat.log = `Choose a target for ${d.name}.`;
    return { ok: false, reason: 'target' };
  }

  combat.energy -= d.cost;
  combat.hand.splice(handIndex, 1);
  combat.selected = -1;
  const targets = d.all ? alive : [target];

  if (d.dmg) {
    const hits = d.hits || 1;
    for (const foe of targets) {
      for (let h = 0; h < hits && !foe.dead; h++) {
        let amount = d.dmg + combat.strength;
        if (combat.weak > 0) amount = Math.floor(amount * 0.75);
        damageFoe(run, combat, foe, Math.max(0, amount));
      }
    }
  }
  if (d.burn) for (const foe of targets) if (!foe.dead) { foe.burn += d.burn; float(combat, combat.foes.indexOf(foe), `🔥${d.burn}`, '#ff9f43'); }
  if (d.vulnerable) for (const foe of targets) if (!foe.dead) foe.vulnerable += d.vulnerable;
  if (d.weak) for (const foe of targets) if (!foe.dead) foe.weak += d.weak;
  if (d.block) { combat.block += d.block; float(combat, 'player', `🛡️+${d.block}`, '#7fd4ff'); }
  if (d.strength) { combat.strength += d.strength; float(combat, 'player', `💪+${d.strength}`, '#ffd166'); }
  if (d.energy) combat.energy += d.energy;
  if (d.heal) { run.hp = Math.min(run.maxHp, run.hp + d.heal); float(combat, 'player', `+${d.heal} HP`, '#8be28b'); }
  if (d.selfBurn) damagePlayer(run, combat, d.selfBurn);
  if (d.draw) drawCards(combat, rng, d.draw);

  (d.exhaust ? combat.exhaust : combat.discard).push(card);
  combat.log = `Played ${d.name}.`;
  checkCombatEnd(run);
  return { ok: true, card: d };
}

export function endTurn(run, rng) {
  const combat = run.combat;
  if (!combat || combat.over) return;
  combat.discard.push(...combat.hand);
  combat.hand = [];
  combat.selected = -1;

  for (const foe of combat.foes) {
    if (foe.dead) continue;
    const intent = foe.intent;
    if (intent.type === 'attack') damagePlayer(run, combat, intent.value);
    else if (intent.type === 'defend') { foe.block += intent.value; float(combat, combat.foes.indexOf(foe), `🛡️+${intent.value}`, '#7fd4ff'); }
    else if (intent.type === 'buff') { foe.strength += intent.value; float(combat, combat.foes.indexOf(foe), `💪+${intent.value}`, '#ffd166'); }
    else if (intent.type === 'debuff') {
      if (rng.chance(0.5)) combat.vulnerable += intent.value;
      else combat.weak += intent.value;
      float(combat, 'player', 'Cursed!', '#c39bd3');
    }
    // Burn ticks after the foe acts, then statuses count down.
    if (foe.burn > 0 && !foe.dead) {
      foe.hp -= foe.burn;
      float(combat, combat.foes.indexOf(foe), `🔥-${foe.burn}`, '#ff9f43');
      foe.burn = Math.max(0, foe.burn - 1);
      if (foe.hp <= 0) { foe.dead = true; foe.hp = 0; run.kills += 1; run.score += 40; }
    }
    foe.vulnerable = Math.max(0, foe.vulnerable - 1);
    foe.weak = Math.max(0, foe.weak - 1);
    foe.block = 0; // foe block lasts one round
    if (!foe.dead) foe.intent = rollIntent(rng, foe);
  }

  combat.vulnerable = Math.max(0, combat.vulnerable - 1);
  combat.weak = Math.max(0, combat.weak - 1);
  if (checkCombatEnd(run)) return;

  combat.turn += 1;
  combat.block = 0;
  combat.energy = combat.maxEnergy;
  drawCards(combat, rng, HAND_SIZE);
  combat.log = `Turn ${combat.turn} — your move.`;
}

export function checkCombatEnd(run) {
  const combat = run.combat;
  if (!combat || combat.over) return true;
  if (run.hp <= 0) {
    run.hp = 0;
    combat.over = true;
    run.won = false;
    run.screen = 'end';
    return true;
  }
  if (combat.foes.every((f) => f.dead)) {
    combat.over = true;
    if (combat.kind === 'boss') {
      run.won = true;
      run.score += 300 + run.hp * 2;
      run.screen = 'end';
    }
    return true;
  }
  return false;
}
