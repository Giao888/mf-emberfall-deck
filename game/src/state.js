// Run state: the branching room map, the deck you carry between fights,
// gold, relics and score. Combat keeps its own transient state elsewhere.

import { CARDS, DRAFT_POOL, MAP_ROWS, RELICS, STARTER_DECK, START_HP } from './config.js';

let uidCounter = 1;
export function makeCard(id) {
  return { uid: uidCounter++, id, upgraded: false };
}

export function cardDef(card) {
  return CARDS[card.id];
}

// Effective numbers for a card instance (upgrades add +3 damage / +3 block).
export function cardStats(card) {
  const d = CARDS[card.id];
  const up = card.upgraded ? 3 : 0;
  return {
    ...d,
    dmg: d.dmg ? d.dmg + up : 0,
    block: d.block ? d.block + up : 0,
    burn: d.burn ? d.burn + (card.upgraded ? 2 : 0) : 0,
    name: d.name + (card.upgraded ? '+' : ''),
  };
}

function roomTypeFor(rng, row) {
  if (row === 0) return 'battle';
  if (row === MAP_ROWS - 2) return rng.chance(0.6) ? 'rest' : 'elite';
  const roll = rng.next();
  if (roll < 0.46) return 'battle';
  if (roll < 0.58) return 'elite';
  if (roll < 0.72) return 'event';
  if (roll < 0.86) return 'rest';
  return 'shop';
}

// Build an 8-row map. Row 0 is where the run starts, the last row is the
// single boss room in the centre column; every path can reach it.
export function buildMap(rng) {
  const rows = [];
  for (let row = 0; row < MAP_ROWS; row++) {
    if (row === MAP_ROWS - 1) {
      rows.push([{ row, col: 2, type: 'boss', next: [], visited: false }]);
      continue;
    }
    const count = row === 0 ? 3 : rng.range(3, 4);
    const cols = rng.sample([0, 1, 2, 3, 4], count).sort((a, b) => a - b);
    rows.push(cols.map((col) => ({
      row, col, type: roomTypeFor(rng, row), next: [], visited: false,
    })));
  }
  // Guarantee at least one shop and one rest before the boss approach.
  const flat = rows.slice(1, MAP_ROWS - 2).flat();
  if (!flat.some((n) => n.type === 'shop')) rng.pick(flat).type = 'shop';
  if (!flat.some((n) => n.type === 'rest')) rng.pick(flat).type = 'rest';

  for (let row = 0; row < MAP_ROWS - 1; row++) {
    const above = rows[row + 1];
    for (const node of rows[row]) {
      const sorted = above.slice().sort(
        (a, b) => Math.abs(a.col - node.col) - Math.abs(b.col - node.col),
      );
      node.next = [sorted[0]];
      // A second branch when a neighbour is close enough to walk to.
      const second = sorted.find((n) => n !== sorted[0] && Math.abs(n.col - node.col) <= 1);
      if (second && rng.chance(0.75)) node.next.push(second);
    }
    // No orphan rooms: anything unreachable gets an edge from its nearest below.
    for (const target of above) {
      if (!rows[row].some((n) => n.next.includes(target))) {
        const nearest = rows[row].slice().sort(
          (a, b) => Math.abs(a.col - target.col) - Math.abs(b.col - target.col),
        )[0];
        nearest.next.push(target);
      }
    }
  }
  return rows;
}

export function newRun(rng, seed) {
  return {
    seed,
    screen: 'title', // title | map | combat | reward | rest | shop | event | end
    hp: START_HP,
    maxHp: START_HP,
    gold: 60,
    deck: STARTER_DECK.map(makeCard),
    relics: [],
    map: buildMap(rng),
    current: null, // node the player stands on
    floor: 0,
    score: 0,
    kills: 0,
    won: false,
    message: '',
    combat: null,
    reward: null,
    shop: null,
    event: null,
  };
}

export function reachableNodes(run) {
  if (!run.current) return run.map[0];
  return run.current.next;
}

export function draftChoices(rng, n = 3) {
  return rng.sample(DRAFT_POOL, n);
}

export function gainRelic(run, rng) {
  const owned = new Set(run.relics);
  const pool = Object.keys(RELICS).filter((id) => !owned.has(id));
  if (!pool.length) {
    run.gold += 60;
    return null;
  }
  const id = rng.pick(pool);
  run.relics.push(id);
  if (id === 'heartstone') {
    run.maxHp += 12;
    run.hp = Math.min(run.maxHp, run.hp + 12);
  }
  return id;
}

export function upgradeRandomCard(run, rng) {
  const candidates = run.deck.filter((c) => !c.upgraded);
  if (!candidates.length) return null;
  const card = rng.pick(candidates);
  card.upgraded = true;
  return card;
}

export function heal(run, amount) {
  run.hp = Math.min(run.maxHp, run.hp + amount);
}
