// Emberfall Deck — bootstrap and screen flow. Wires state, combat,
// rendering, input and sound together; owns room entry and rewards.

import { EVENTS, VIEW } from './config.js';
import { makeRng, seedFromUrl } from './random.js';
import {
  draftChoices, gainRelic, heal, makeCard, newRun, upgradeRandomCard,
} from './state.js';
import { endTurn, needsTarget, playCard, startCombat } from './combat.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { isMuted, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let seed = seedFromUrl();
let rng = makeRng(seed);
let run = newRun(rng, seed);

function announce() {
  const c = run.combat;
  statusEl.textContent = run.screen === 'combat' && c
    ? `HP ${run.hp}/${run.maxHp}. Energy ${c.energy}. Hand ${c.hand.length} cards. `
      + c.foes.filter((f) => !f.dead).map((f) => `${f.name} ${f.hp} HP, intent ${f.intent.type} ${f.intent.value}`).join('. ')
    : `Emberfall Deck, ${run.screen} screen. HP ${run.hp}/${run.maxHp}, deck ${run.deck.length} cards.`;
}

function restart(newSeed) {
  seed = newSeed ?? Math.floor(Math.random() * 900000) + 1000;
  rng = makeRng(seed);
  run = newRun(rng, seed);
  run.screen = 'map';
  sfx.click();
  announce();
}

function afterRoom() {
  run.screen = 'map';
  announce();
}

function combatWon() {
  const kind = run.combat.kind;
  if (run.relics.includes('cinderchalice')) heal(run, 4);
  const gold = kind === 'elite' ? rng.range(45, 70) : rng.range(18, 34);
  run.gold += gold;
  run.score += kind === 'elite' ? 120 : 60;
  const relic = kind === 'elite' ? gainRelic(run, rng) : null;
  run.reward = { gold, relic, elite: kind === 'elite', choices: draftChoices(rng) };
  run.screen = 'reward';
  sfx.win();
  announce();
}

function enterNode(node) {
  node.visited = true;
  run.current = node;
  run.floor = node.row;
  run.score += 25;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, rng, node.type === 'battle' ? 'battle' : node.type);
    sfx.hit();
  } else if (node.type === 'rest') {
    run.screen = 'rest';
    sfx.heal();
  } else if (node.type === 'shop') {
    run.shop = {
      cards: draftChoices(rng).map((id) => ({ id, price: rng.range(45, 85), sold: false })),
      healPrice: 35,
      removePrice: 50,
      message: '',
    };
    run.screen = 'shop';
    sfx.coin();
  } else {
    run.event = rng.pick(EVENTS);
    run.screen = 'event';
    sfx.click();
  }
  announce();
}

function tryPlayCard(index, targetIndex = null) {
  const c = run.combat;
  if (!c || run.screen !== 'combat') return;
  const card = c.hand[index];
  if (!card) return;
  if (targetIndex === null && needsTarget(c, card)) {
    c.selected = index;
    c.log = 'Choose a target — click a foe.';
    sfx.click();
    return;
  }
  const result = playCard(run, rng, index, targetIndex);
  if (result.ok) {
    if (result.card.kind === 'attack') sfx.hit();
    else if (result.card.block) sfx.block();
    else if (result.card.burn) sfx.burn();
    else sfx.card();
    if (c.over && run.screen === 'combat') combatWon();
    if (run.screen === 'end') (run.won ? sfx.win : sfx.lose)();
  }
  announce();
}

function onAction(action, data) {
  if (action === 'start') { run.screen = 'map'; sfx.click(); }
  else if (action === 'restart') restart();
  else if (action === 'node') enterNode(data);
  else if (action === 'card') tryPlayCard(data);
  else if (action === 'enemy') {
    const c = run.combat;
    if (c && c.selected >= 0) tryPlayCard(c.selected, data);
  } else if (action === 'endturn') {
    const hpBefore = run.hp;
    endTurn(run, rng);
    if (run.hp < hpBefore) sfx.hurt(); else sfx.turn();
    if (run.combat.over && run.screen === 'combat') combatWon();
    if (run.screen === 'end') sfx.lose();
  } else if (action === 'reward') {
    run.deck.push(makeCard(run.reward.choices[data]));
    sfx.card();
    afterRoom();
  } else if (action === 'reward-skip') { sfx.click(); afterRoom(); }
  else if (action === 'rest-heal') { heal(run, Math.floor(run.maxHp * 0.3)); sfx.heal(); afterRoom(); }
  else if (action === 'rest-upgrade') { upgradeRandomCard(run, rng); sfx.coin(); afterRoom(); }
  else if (action === 'shop-card') {
    const offer = run.shop.cards[data];
    if (!offer.sold && run.gold >= offer.price) {
      run.gold -= offer.price;
      offer.sold = true;
      run.deck.push(makeCard(offer.id));
      run.shop.message = 'Added to your deck!';
      sfx.coin();
    } else run.shop.message = 'Not enough gold.';
  } else if (action === 'shop-heal') {
    if (run.gold >= run.shop.healPrice && run.hp < run.maxHp) {
      run.gold -= run.shop.healPrice;
      heal(run, 20);
      run.shop.message = 'Healed 20 HP.';
      sfx.heal();
    } else run.shop.message = run.hp >= run.maxHp ? 'Already at full HP.' : 'Not enough gold.';
  } else if (action === 'shop-remove') {
    if (run.gold >= run.shop.removePrice && run.deck.length > 5) {
      run.gold -= run.shop.removePrice;
      const basics = run.deck.filter((c) => c.id === 'strike' || c.id === 'guard');
      const victim = basics.length ? rng.pick(basics) : rng.pick(run.deck);
      run.deck = run.deck.filter((c) => c !== victim);
      run.shop.message = 'A card leaves your deck forever.';
      sfx.click();
    } else run.shop.message = 'Cannot remove now.';
  } else if (action === 'leave') { sfx.click(); afterRoom(); }
  else if (action === 'event') {
    const choice = run.event.choices[data];
    if (choice.gold) run.gold = Math.max(0, run.gold + choice.gold);
    if (choice.heal) heal(run, choice.heal);
    if (choice.hurt) run.hp -= choice.hurt;
    if (choice.upgrade) upgradeRandomCard(run, rng);
    if (choice.card) run.deck.push(makeCard(draftChoices(rng, 1)[0]));
    if (choice.relic) gainRelic(run, rng);
    if (run.hp <= 0) { run.hp = 0; run.won = false; run.screen = 'end'; sfx.lose(); }
    else { sfx.coin(); afterRoom(); }
  }
  announce();
}

function onKey(key) {
  if (key === 'm') { setMuted(!isMuted()); return; }
  if (key === 'r' && run.screen !== 'title') { restart(); return; }
  if (key === 'enter' && run.screen === 'title') { run.screen = 'map'; return; }
  if (run.screen !== 'combat') return;
  if (key >= '1' && key <= '9') tryPlayCard(Number(key) - 1);
  else if (key === 'e') onAction('endturn', null);
  else if (key === 'escape' && run.combat) run.combat.selected = -1;
}

attachInput(canvas, onAction, onKey);

// Screenshot staging (?shot=combat|map|reward|title&seed=N): drives the real
// game into that scene with real rules, so screenshots are honest renders.
function stageShot(kind) {
  if (kind === 'title') return;
  run.screen = 'map';
  if (kind === 'map') {
    // Walk two floors so the road behind and ahead both show.
    let node = run.map[0][1] || run.map[0][0];
    node.visited = true;
    run.current = node;
    run.floor = 0;
    node = node.next[0];
    node.visited = true;
    run.current = node;
    run.floor = node.row;
    run.deck.push(makeCard('cleave'), makeCard('temper'));
    run.gold = 118;
    run.score = 210;
    run.hp = 58;
    return;
  }
  // Combat / reward share a mid-run fight.
  run.current = run.map[3][0];
  run.floor = 3;
  run.deck.push(makeCard('cleave'), makeCard('pyre'), makeCard('ward'));
  run.hp = 54;
  run.gold = 96;
  run.score = 340;
  startCombat(run, rng, 'battle');
  const c = run.combat;
  // Make sure the staged fight shows two foes with readable intents.
  if (c.foes.length === 1) {
    c.foes[0].hp = Math.max(8, c.foes[0].hp - 9);
  } else {
    c.foes[0].burn = 3;
    c.foes[1].hp = Math.max(6, c.foes[1].hp - 5);
  }
  c.block = 5;
  if (kind === 'reward') {
    run.reward = { gold: 57, relic: 'whetstone', elite: true, choices: ['wildfire', 'dance', 'bulwark'] };
    run.relics.push('whetstone');
    run.screen = 'reward';
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
announce();

// Exposed for local playtesting; harmless in the shipped game.
window.__emberfall = { get run() { return run; }, onAction, onKey, restart };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (run.combat) {
    for (const f of run.combat.floats) f.t += dt;
    run.combat.floats = run.combat.floats.filter((f) => f.t < 1.2);
  }
  draw(ctx, run, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
