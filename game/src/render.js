// Canvas rendering for every screen. Each frame rebuilds the clickable
// button registry that input.js hit-tests, so what you see is what clicks.

import { RELICS, ROOM_META, VIEW } from './config.js';
import { cardStats, reachableNodes } from './state.js';
import { isMuted } from './audio.js';

export const buttons = [];

const INK = '#f5e9dc';
const DIM = '#c9b8a6';
const PANEL = 'rgba(38,26,22,0.88)';
const EDGE = '#8a5a3b';
const GOLD = '#ffd166';
const EMBER = '#ff8c42';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, fill = PANEL, edge = EDGE) {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size = 18, color = INK, align = 'center', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, size, color, lineHeight = size * 1.25) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, color));
  return lines.length;
}

function button(ctx, x, y, w, h, label, action, data = null, opts = {}) {
  const hot = opts.hot;
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = hot ? '#a33d1d' : 'rgba(74,44,30,0.95)';
  ctx.fill();
  ctx.strokeStyle = hot ? GOLD : EDGE;
  ctx.lineWidth = hot ? 3 : 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, opts.size || 20, opts.color || INK);
  buttons.push({ x, y, w, h, action, data });
}

function background(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#1d1210');
  g.addColorStop(0.55, '#2b1812');
  g.addColorStop(1, '#140d0b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Drifting embers, deterministic from index + time.
  for (let i = 0; i < 70; i++) {
    const px = ((i * 173.3) % VIEW.w + Math.sin(time * 0.4 + i) * 14 + VIEW.w) % VIEW.w;
    const py = VIEW.h - (((i * 97.7) + time * (14 + (i % 5) * 6)) % (VIEW.h + 40));
    const r = 1 + (i % 3);
    ctx.fillStyle = `rgba(255,${140 + (i % 4) * 22},60,${0.25 + (i % 4) * 0.13})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Kiln arch silhouettes.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (const [x, w, h] of [[-40, 220, 300], [VIEW.w - 180, 220, 340], [VIEW.w / 2 - 90, 180, 190]]) {
    ctx.beginPath();
    ctx.moveTo(x, VIEW.h);
    ctx.lineTo(x, VIEW.h - h + w / 2);
    ctx.arc(x + w / 2, VIEW.h - h + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, VIEW.h);
    ctx.closePath();
    ctx.fill();
  }
}

function hud(ctx, run) {
  panel(ctx, 16, 12, VIEW.w - 32, 52, 'rgba(24,15,12,0.92)');
  text(ctx, `❤️ HP ${run.hp}/${run.maxHp}`, 120, 38, 21, run.hp <= 18 ? '#ff6b6b' : INK);
  text(ctx, `🪙 ${run.gold} gold`, 300, 38, 20, GOLD);
  text(ctx, `🃏 DECK ${run.deck.length} cards`, 500, 38, 20);
  text(ctx, `🏔️ Floor ${Math.min(run.floor + 1, 8)}/8`, 700, 38, 20);
  text(ctx, `⭐ Score ${run.score}`, 880, 38, 20);
  const relicText = run.relics.length
    ? run.relics.map((id) => RELICS[id].icon).join(' ')
    : 'no relics yet';
  text(ctx, `Relics: ${relicText}`, 1080, 38, 18, DIM);
  // HP bar
  rr(ctx, 40, 56, 160, 6, 3);
  ctx.fillStyle = '#4a2c1e'; ctx.fill();
  rr(ctx, 40, 56, 160 * Math.max(0, run.hp / run.maxHp), 6, 3);
  ctx.fillStyle = '#e05252'; ctx.fill();
}

const KIND_COLORS = { attack: '#b3402a', skill: '#2a6db3', power: '#7d4fa3' };

export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const d = cardStats(card);
  const lift = opts.selected ? -26 : opts.hover ? -10 : 0;
  y += lift;
  ctx.save();
  if (opts.angle) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(opts.angle);
    ctx.translate(-w / 2, -h / 2);
    x = 0; y = 0;
  }
  rr(ctx, x, y, w, h, 14);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#3d2a20');
  g.addColorStop(1, '#241611');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = opts.selected ? GOLD : KIND_COLORS[d.kind];
  ctx.lineWidth = opts.selected ? 4 : 3;
  ctx.stroke();
  // Header band + cost orb
  rr(ctx, x + 6, y + 6, w - 12, 34, 9);
  ctx.fillStyle = KIND_COLORS[d.kind];
  ctx.fill();
  text(ctx, d.name, x + w / 2 + 12, y + 24, w > 140 ? 16 : 14, '#fff');
  ctx.beginPath();
  ctx.arc(x + 24, y + 24, 17, 0, Math.PI * 2);
  ctx.fillStyle = opts.affordable === false ? '#6b6b6b' : '#e8a33d';
  ctx.fill();
  ctx.strokeStyle = '#fff2d9'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(d.cost), x + 24, y + 25, 20, '#2b1608', 'center', '800');
  text(ctx, d.icon, x + w / 2, y + h * 0.42, 52);
  text(ctx, d.kind.toUpperCase(), x + w / 2, y + h * 0.60, 13, DIM);
  wrap(ctx, d.text, x + w / 2, y + h * 0.70, w - 22, 15, INK, 19);
  if (opts.key) text(ctx, `[${opts.key}]`, x + w - 22, y + h - 16, 13, DIM);
  ctx.restore();
  return { x, y: y, w, h };
}

function intentLabel(intent) {
  if (intent.type === 'attack') return `⚔️ ATTACK ${intent.value}`;
  if (intent.type === 'defend') return `🛡️ DEFEND ${intent.value}`;
  if (intent.type === 'buff') return `💪 BUFF +${intent.value}`;
  return `☠️ CURSE ${intent.value}`;
}

function statusLine(ctx, parts, x, y) {
  const shown = parts.filter(Boolean).join('   ');
  if (shown) text(ctx, shown, x, y, 16, GOLD);
}

function drawCombat(ctx, run, time) {
  const c = run.combat;
  text(ctx, c.kind === 'boss' ? '🫀 THE FURNACE HEART' : c.kind === 'elite' ? '💀 ELITE FIGHT' : '⚔️ BATTLE',
    VIEW.w / 2, 92, 26, EMBER, 'center', '800');
  text(ctx, `Turn ${c.turn} · ${c.log}`, VIEW.w / 2, 122, 17, DIM);

  // Player avatar, left.
  const px = 150, py = 300;
  ctx.beginPath(); ctx.arc(px, py, 62, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(74,44,30,0.9)'; ctx.fill();
  ctx.strokeStyle = EMBER; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '🧑‍🚀', px, py - 6, 68);
  text(ctx, 'YOU', px, py + 82, 17, INK, 'center', '800');
  statusLine(ctx, [
    c.block ? `🛡️ Block ${c.block}` : '',
    c.strength ? `💪 Str ${c.strength}` : '',
    c.vulnerable ? `💥 Vuln ${c.vulnerable}` : '',
    c.weak ? `🌀 Weak ${c.weak}` : '',
  ], px, py + 108);

  // Foes, centre-right, each with a telegraphed intent badge.
  const alive = c.foes;
  const spread = Math.min(300, 640 / Math.max(1, alive.length));
  const startX = 700 - (spread * (alive.length - 1)) / 2;
  c.foes.forEach((foe, i) => {
    const fx = startX + i * spread;
    const fy = 300 + Math.sin(time * 2 + i * 1.7) * 5;
    if (foe.dead) {
      text(ctx, '💨', fx, fy, 54);
      text(ctx, `${foe.name} — slain`, fx, fy + 70, 15, DIM);
      return;
    }
    // Intent badge: the plan you must answer.
    panel(ctx, fx - 108, fy - 158, 216, 40, 'rgba(90,25,18,0.95)', '#ff8c42');
    text(ctx, `INTENT ${intentLabel(foe.intent)}`, fx, fy - 138, 17, '#ffe3c2', 'center', '800');
    ctx.beginPath(); ctx.arc(fx, fy, 66, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(52,30,26,0.95)'; ctx.fill();
    ctx.strokeStyle = c.selected >= 0 ? GOLD : '#a34a2e';
    ctx.lineWidth = c.selected >= 0 ? 4 : 3; ctx.stroke();
    text(ctx, foe.icon, fx, fy - 4, 76);
    text(ctx, foe.name, fx, fy + 88, 19, INK, 'center', '800');
    // HP bar
    rr(ctx, fx - 80, fy + 102, 160, 14, 7);
    ctx.fillStyle = '#3a2018'; ctx.fill();
    rr(ctx, fx - 80, fy + 102, 160 * Math.max(0, foe.hp / foe.maxHp), 14, 7);
    ctx.fillStyle = '#e05252'; ctx.fill();
    text(ctx, `${foe.hp}/${foe.maxHp} HP`, fx, fy + 110, 13, '#fff', 'center', '800');
    statusLine(ctx, [
      foe.block ? `🛡️ ${foe.block}` : '',
      foe.strength ? `💪 ${foe.strength}` : '',
      foe.burn ? `🔥 Burn ${foe.burn}` : '',
      foe.vulnerable ? `💥 Vuln ${foe.vulnerable}` : '',
      foe.weak ? `🌀 Weak ${foe.weak}` : '',
    ], fx, fy + 134);
    buttons.push({ x: fx - 80, y: fy - 80, w: 160, h: 190, action: 'enemy', data: i });
  });

  // Energy orb + piles.
  ctx.beginPath(); ctx.arc(96, 560, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#e8a33d'; ctx.fill();
  ctx.strokeStyle = '#fff2d9'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, `${c.energy}/${c.maxEnergy}`, 96, 552, 30, '#2b1608', 'center', '800');
  text(ctx, 'ENERGY', 96, 582, 14, '#2b1608', 'center', '800');
  panel(ctx, 162, 512, 106, 96);
  text(ctx, '🂠', 215, 540, 36);
  text(ctx, `DRAW ${c.drawPile.length}`, 215, 580, 16, INK, 'center', '800');
  panel(ctx, 1012, 512, 112, 96);
  text(ctx, '🗑️', 1068, 540, 32);
  text(ctx, `DISCARD ${c.discard.length}`, 1068, 580, 15, INK, 'center', '800');
  if (c.exhaust.length) text(ctx, `Exhausted ${c.exhaust.length}`, 1065, 626, 14, DIM);

  // Hand of cards, fanned.
  text(ctx, 'YOUR HAND — click a card (keys 1–5), then click a foe to target', VIEW.w / 2, 470, 16, DIM);
  const n = c.hand.length;
  const cw = 140, ch = 198;
  const gap = n > 1 ? Math.min(148, 720 / (n - 1)) : 0;
  const hx = VIEW.w / 2 - (gap * (n - 1)) / 2 - cw / 2;
  c.hand.forEach((card, i) => {
    const d = cardStats(card);
    const angle = (i - (n - 1) / 2) * 0.035;
    const rect = drawCard(ctx, card, hx + i * gap, 492, cw, ch, {
      angle, key: i + 1, selected: c.selected === i, affordable: d.cost <= c.energy,
    });
    buttons.push({ x: hx + i * gap, y: rect.y, w: cw, h: ch, action: 'card', data: i });
  });

  button(ctx, 1140, 512, 124, 64, 'END TURN ⏭', 'endturn', null, { hot: true, size: 18 });
  text(ctx, '[E]', 1202, 596, 14, DIM);
}

function nodePos(node) {
  return { x: 340 + node.col * 150, y: 658 - node.row * 65 };
}

function drawMap(ctx, run, time) {
  text(ctx, '🗺️ MAP — choose your road to The Furnace Heart', VIEW.w / 2, 96, 28, EMBER, 'center', '800');
  text(ctx, run.current ? 'Pick a glowing room above you.' : 'Pick a starting room on the bottom row.',
    VIEW.w / 2, 128, 17, DIM);
  const reachable = new Set(reachableNodes(run));
  // Paths first, under the nodes.
  for (const row of run.map) {
    for (const node of row) {
      const a = nodePos(node);
      for (const next of node.next) {
        const b = nodePos(next);
        const live = reachable.has(next) && (node === run.current || !run.current);
        ctx.strokeStyle = live ? GOLD : 'rgba(201,184,166,0.35)';
        ctx.lineWidth = live ? 4 : 2;
        ctx.setLineDash(live ? [] : [6, 7]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  for (const row of run.map) {
    for (const node of row) {
      const { x, y } = nodePos(node);
      const meta = ROOM_META[node.type];
      const isReach = reachable.has(node);
      const pulse = isReach ? 3 + Math.sin(time * 4) * 2 : 0;
      if (isReach) {
        ctx.beginPath(); ctx.arc(x, y, 40 + pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,209,102,0.22)';
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(x, y, 30 + pulse, 0, Math.PI * 2);
      ctx.fillStyle = isReach ? '#6b3a1e' : node.visited ? '#57402e' : 'rgba(38,26,22,0.95)';
      ctx.fill();
      ctx.strokeStyle = isReach ? GOLD : meta.color;
      ctx.lineWidth = isReach ? 4 : 3;
      ctx.stroke();
      text(ctx, meta.icon, x, y + 1, 30);
      if (node === run.current) {
        panel(ctx, x - 142, y - 14, 104, 28, 'rgba(90,25,18,0.95)', GOLD);
        text(ctx, '🧑‍🚀 YOU HERE', x - 90, y, 14, GOLD, 'center', '800');
      }
      if (node.type === 'boss') text(ctx, 'BOSS — The Furnace Heart', x, y - 48, 17, '#ff8c7a', 'center', '800');
      if (isReach) buttons.push({ x: x - 38, y: y - 38, w: 76, h: 76, action: 'node', data: node });
    }
  }
  // Legend, left.
  panel(ctx, 28, 170, 230, 250);
  text(ctx, 'ROOMS', 143, 196, 18, EMBER, 'center', '800');
  Object.values(ROOM_META).forEach((meta, i) => {
    text(ctx, `${meta.icon} ${meta.label}`, 48, 232 + i * 32, 16, INK, 'left');
  });
  panel(ctx, 1022, 170, 230, 250);
  text(ctx, 'YOUR DECK', 1137, 196, 18, EMBER, 'center', '800');
  const counts = {};
  for (const card of run.deck) counts[cardStats(card).name] = (counts[cardStats(card).name] || 0) + 1;
  Object.entries(counts).slice(0, 7).forEach(([name, n], i) => {
    text(ctx, `${name} ×${n}`, 1042, 232 + i * 28, 15, INK, 'left');
  });
  if (Object.keys(counts).length > 7) text(ctx, `…and ${run.deck.length} cards in all`, 1042, 232 + 7 * 28, 14, DIM, 'left');
}

function drawReward(ctx, run) {
  const r = run.reward;
  text(ctx, r.elite ? '💀 ELITE SLAIN!' : '🏆 VICTORY!', VIEW.w / 2, 120, 40, GOLD, 'center', '800');
  text(ctx, `Spoils: +${r.gold} gold${r.relic ? ` · Relic: ${RELICS[r.relic].icon} ${RELICS[r.relic].name} — ${RELICS[r.relic].text}` : ''}`,
    VIEW.w / 2, 168, 20);
  text(ctx, 'Draft 1 card into your deck — or skip to keep it lean.', VIEW.w / 2, 206, 18, DIM);
  r.choices.forEach((id, i) => {
    const x = VIEW.w / 2 - 330 + i * 230;
    drawCard(ctx, { id, upgraded: false }, x, 250, 190, 262);
    buttons.push({ x, y: 250, w: 190, h: 262, action: 'reward', data: i });
  });
  button(ctx, VIEW.w / 2 - 110, 552, 220, 56, 'Skip draft →', 'reward-skip');
}

function drawRest(ctx, run) {
  text(ctx, '🔥 REST SITE', VIEW.w / 2, 150, 40, EMBER, 'center', '800');
  text(ctx, 'The kiln-fire is banked and kind. Choose one:', VIEW.w / 2, 205, 20, DIM);
  const healAmt = Math.floor(run.maxHp * 0.3);
  button(ctx, VIEW.w / 2 - 380, 280, 340, 110, `🛌 Rest — heal ${healAmt} HP`, 'rest-heal', null, { size: 22 });
  button(ctx, VIEW.w / 2 + 40, 280, 340, 110, '⚒️ Smith — upgrade a card', 'rest-upgrade', null, { size: 22 });
  text(ctx, `Current HP ${run.hp}/${run.maxHp} · Deck ${run.deck.length} cards`, VIEW.w / 2, 460, 18, DIM);
}

function drawShop(ctx, run) {
  const s = run.shop;
  text(ctx, '🛒 THE ASH MARKET', VIEW.w / 2, 110, 38, GOLD, 'center', '800');
  text(ctx, `You have 🪙 ${run.gold} gold. Click a card to buy it.`, VIEW.w / 2, 155, 19, DIM);
  s.cards.forEach((offer, i) => {
    const x = VIEW.w / 2 - 430 + i * 230;
    if (offer.sold) {
      panel(ctx, x, 200, 190, 262);
      text(ctx, 'SOLD', x + 95, 330, 26, DIM, 'center', '800');
    } else {
      drawCard(ctx, { id: offer.id, upgraded: false }, x, 200, 190, 262, { affordable: run.gold >= offer.price });
      button(ctx, x + 25, 478, 140, 44, `🪙 ${offer.price}`, 'shop-card', i, { size: 19 });
    }
  });
  button(ctx, VIEW.w / 2 + 280, 230, 220, 64, `🍖 Heal 20 — 🪙 ${s.healPrice}`, 'shop-heal', null, { size: 18 });
  button(ctx, VIEW.w / 2 + 280, 316, 220, 64, `✂️ Remove a card — 🪙 ${s.removePrice}`, 'shop-remove', null, { size: 17 });
  if (s.message) text(ctx, s.message, VIEW.w / 2, 560, 18, GOLD);
  button(ctx, VIEW.w / 2 - 110, 600, 220, 56, 'Leave shop →', 'leave');
}

function drawEvent(ctx, run) {
  const e = run.event;
  panel(ctx, VIEW.w / 2 - 420, 130, 840, 460);
  text(ctx, '❓ UNKNOWN ROOM', VIEW.w / 2, 180, 20, DIM, 'center', '800');
  text(ctx, e.title, VIEW.w / 2, 228, 34, EMBER, 'center', '800');
  wrap(ctx, e.body, VIEW.w / 2, 282, 720, 20, INK, 27);
  e.choices.forEach((choice, i) => {
    button(ctx, VIEW.w / 2 - 330, 360 + i * 74, 660, 60,
      `${choice.label} — ${choice.detail}`, 'event', i, { size: 19 });
  });
}

function drawTitle(ctx, run, time) {
  text(ctx, '🔥', VIEW.w / 2, 150 + Math.sin(time * 2) * 6, 84);
  text(ctx, 'EMBERFALL DECK', VIEW.w / 2, 248, 72, EMBER, 'center', '800');
  text(ctx, 'A roguelike deckbuilder — climb 8 floors of the kiln, draft your deck,', VIEW.w / 2, 308, 22);
  text(ctx, 'read every enemy intent, and quench The Furnace Heart.', VIEW.w / 2, 340, 22);
  panel(ctx, VIEW.w / 2 - 430, 380, 860, 132);
  text(ctx, 'HOW TO PLAY', VIEW.w / 2, 406, 18, GOLD, 'center', '800');
  text(ctx, '🗺️ Pick a room on the map each floor — battle, elite, rest, shop or unknown.', VIEW.w / 2, 438, 18);
  text(ctx, '🃏 In battle: 3 ENERGY, hand of 5. Click a card, click a foe. [1–5] play, [E] end turn.', VIEW.w / 2, 468, 18);
  text(ctx, '⚔️ Foes telegraph their INTENT — block the big hits, burn the rest. [M] mute · [R] restart.', VIEW.w / 2, 498, 18);
  button(ctx, VIEW.w / 2 - 150, 548, 300, 68, '▶  START THE CLIMB', 'start', null, { hot: true, size: 24 });
  text(ctx, `Seed ${run.seed} · Starter deck: 5 Ember Strike · 4 Ash Guard · 1 Kindle`, VIEW.w / 2, 652, 16, DIM);
}

function drawEnd(ctx, run) {
  text(ctx, run.won ? '🏆' : '💀', VIEW.w / 2, 190, 90);
  text(ctx, run.won ? 'THE FURNACE HEART IS QUENCHED!' : 'THE EMBERS CLAIM YOU',
    VIEW.w / 2, 290, 44, run.won ? GOLD : '#ff6b6b', 'center', '800');
  text(ctx, run.won
    ? 'Cold ash settles over the kiln. Your deck did this.'
    : `You fell on floor ${Math.min(run.floor + 1, 8)} of 8. The deck remembers.`,
  VIEW.w / 2, 345, 21, DIM);
  panel(ctx, VIEW.w / 2 - 260, 390, 520, 130);
  text(ctx, `⭐ Final score ${run.score}`, VIEW.w / 2, 428, 26, INK, 'center', '800');
  text(ctx, `Foes slain ${run.kills} · Deck ${run.deck.length} cards · Gold ${run.gold} · HP ${run.hp}/${run.maxHp}`,
    VIEW.w / 2, 470, 18, DIM);
  button(ctx, VIEW.w / 2 - 150, 560, 300, 64, '↻  NEW RUN [R]', 'restart', null, { hot: true, size: 22 });
}

export function draw(ctx, run, time) {
  buttons.length = 0;
  background(ctx, time);
  if (run.screen !== 'title') hud(ctx, run);
  if (run.screen === 'title') drawTitle(ctx, run, time);
  else if (run.screen === 'map') drawMap(ctx, run, time);
  else if (run.screen === 'combat') drawCombat(ctx, run, time);
  else if (run.screen === 'reward') drawReward(ctx, run);
  else if (run.screen === 'rest') drawRest(ctx, run);
  else if (run.screen === 'shop') drawShop(ctx, run);
  else if (run.screen === 'event') drawEvent(ctx, run);
  else if (run.screen === 'end') drawEnd(ctx, run);

  // Floating combat text.
  if (run.combat) {
    for (const f of run.combat.floats) {
      const alpha = Math.max(0, 1 - f.t / 1.2);
      ctx.globalAlpha = alpha;
      let x = 150;
      if (f.slot !== 'player') {
        const n = run.combat.foes.length;
        const spread = Math.min(300, 640 / Math.max(1, n));
        x = 700 - (spread * (n - 1)) / 2 + f.slot * spread;
      }
      text(ctx, f.text, x, 210 - f.t * 46, 26, f.color, 'center', '800');
      ctx.globalAlpha = 1;
    }
  }
  text(ctx, isMuted() ? '🔇 [M]' : '🔊 [M]', VIEW.w - 52, VIEW.h - 24, 16, DIM);
}
