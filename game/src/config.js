// Emberfall Deck — static game data: cards, foes, relics and room flavours.
// Every name here is original to this game; effects are plain data so the
// combat module can resolve any card without special-case code per card.

export const VIEW = { w: 1280, h: 720 };
export const HAND_SIZE = 5;
export const BASE_ENERGY = 3;
export const START_HP = 74;
export const MAP_ROWS = 8;

// Card fields: cost, kind (attack/skill/power), and any of
// dmg (per hit), hits, block, draw, energy, strength, vulnerable, weak,
// burn (damage over time on the foe), heal, all (hits every foe),
// exhaust (leaves the fight after use), selfBurn (hurt yourself).
export const CARDS = {
  strike:    { name: 'Ember Strike', cost: 1, kind: 'attack', dmg: 6,  icon: '🗡️', text: 'Deal 6 damage.' },
  guard:     { name: 'Ash Guard',    cost: 1, kind: 'skill',  block: 5, icon: '🛡️', text: 'Gain 5 Block.' },
  kindle:    { name: 'Kindle',       cost: 1, kind: 'skill',  burn: 4, icon: '🔥', text: 'Apply 4 Burn.' },
  cleave:    { name: 'Cinder Arc',   cost: 1, kind: 'attack', dmg: 5, all: true, icon: '🌋', text: 'Deal 5 damage to ALL foes.' },
  twin:      { name: 'Twin Sparks',  cost: 1, kind: 'attack', dmg: 4, hits: 2, icon: '✨', text: 'Deal 4 damage twice.' },
  heavy:     { name: 'Furnace Slam', cost: 2, kind: 'attack', dmg: 14, icon: '🔨', text: 'Deal 14 damage.' },
  bulwark:   { name: 'Obsidian Wall',cost: 2, kind: 'skill',  block: 13, icon: '🧱', text: 'Gain 13 Block.' },
  insight:   { name: 'Smoke Reading',cost: 0, kind: 'skill',  draw: 2, exhaust: true, icon: '👁️', text: 'Draw 2 cards. Exhaust.' },
  surge:     { name: 'Bellows',      cost: 0, kind: 'skill',  energy: 1, exhaust: true, icon: '💨', text: 'Gain 1 Energy. Exhaust.' },
  temper:    { name: 'Temper',       cost: 1, kind: 'power',  strength: 2, icon: '⚒️', text: 'Gain 2 Strength.' },
  expose:    { name: 'Crack the Shell', cost: 1, kind: 'skill', vulnerable: 2, icon: '💥', text: 'Apply 2 Vulnerable.' },
  douse:     { name: 'Douse',        cost: 1, kind: 'skill',  weak: 2, block: 4, icon: '💧', text: 'Apply 2 Weak. Gain 4 Block.' },
  pyre:      { name: 'Pyre Offering',cost: 1, kind: 'attack', dmg: 9, burn: 3, icon: '🕯️', text: 'Deal 9 damage. Apply 3 Burn.' },
  dance:     { name: 'Flame Dance',  cost: 2, kind: 'attack', dmg: 3, hits: 4, icon: '💃', text: 'Deal 3 damage 4 times.' },
  ward:      { name: 'Ember Ward',   cost: 1, kind: 'skill',  block: 7, draw: 1, icon: '🔶', text: 'Gain 7 Block. Draw 1 card.' },
  feast:     { name: 'Coal Feast',   cost: 1, kind: 'skill',  heal: 6, exhaust: true, icon: '🍖', text: 'Heal 6 HP. Exhaust.' },
  reckon:    { name: 'Reckoning',    cost: 2, kind: 'attack', dmg: 8, draw: 1, icon: '⚖️', text: 'Deal 8 damage. Draw 1 card.' },
  wildfire:  { name: 'Wildfire',     cost: 2, kind: 'skill',  burn: 6, all: true, icon: '☄️', text: 'Apply 6 Burn to ALL foes.' },
  glass:     { name: 'Glass Cannon', cost: 0, kind: 'attack', dmg: 11, selfBurn: 3, icon: '🔮', text: 'Deal 11 damage. Take 3 damage.' },
  anvil:     { name: 'Anvil Drop',   cost: 3, kind: 'attack', dmg: 24, icon: '⚓', text: 'Deal 24 damage.' },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard', 'kindle',
];

// Draft pool: everything except the two starter-only basics.
export const DRAFT_POOL = Object.keys(CARDS).filter((id) => id !== 'strike' && id !== 'guard');

// Foe templates. intent weights: atk / def / buff / debuff.
export const FOES = {
  sootling: { name: 'Sootling',     icon: '👺', hp: [16, 20], atk: [5, 7],  weights: [70, 15, 15, 0] },
  cindermaw:{ name: 'Cindermaw',    icon: '🐺', hp: [24, 30], atk: [7, 10], weights: [65, 10, 10, 15] },
  ashpriest:{ name: 'Ash Priest',   icon: '🧙', hp: [22, 27], atk: [6, 8],  weights: [40, 20, 20, 20] },
  slagbrute:{ name: 'Slag Brute',   icon: '🦍', hp: [40, 48], atk: [10, 14], weights: [60, 25, 15, 0] },
  emberbat: { name: 'Ember Bat',    icon: '🦇', hp: [13, 17], atk: [4, 6],  weights: [75, 0, 25, 0] },
  kilnknight:{ name: 'Kiln Knight', icon: '♞',  hp: [40, 48], atk: [10, 14], weights: [55, 30, 15, 0] },
  furnaceheart: { name: 'The Furnace Heart', icon: '🫀', hp: [148, 148], atk: [15, 20], weights: [60, 15, 15, 10] },
};

export const RELICS = {
  heartstone: { name: 'Heartstone', icon: '❤️', text: '+12 max HP, heal 12 now.' },
  bellowsheart: { name: 'Bellows Heart', icon: '🫁', text: '+1 Energy on turn 1 of each fight.' },
  whetstone: { name: 'Ember Whetstone', icon: '🪨', text: 'Start each fight with 1 Strength.' },
  cinderchalice: { name: 'Cinder Chalice', icon: '🏆', text: 'Heal 4 HP after each fight won.' },
};

export const ROOM_META = {
  battle: { icon: '⚔️', label: 'Battle', color: '#e0653a' },
  elite:  { icon: '💀', label: 'Elite — relic!', color: '#c0392b' },
  rest:   { icon: '🔥', label: 'Rest site', color: '#e8a33d' },
  shop:   { icon: '🛒', label: 'Shop', color: '#d9b23c' },
  event:  { icon: '❓', label: 'Unknown', color: '#7d6fb8' },
  boss:   { icon: '🫀', label: 'The Furnace Heart', color: '#ff3b30' },
};

export const EVENTS = [
  {
    title: 'A Shrine of Cold Ash',
    body: 'Grey ash fills a stone bowl. Something glints at the bottom, and the air smells faintly of rain.',
    choices: [
      { label: 'Dig for the glint', detail: 'Gain 45 gold, take 6 damage', gold: 45, hurt: 6 },
      { label: 'Kneel and breathe', detail: 'Heal 14 HP', heal: 14 },
      { label: 'Walk away', detail: 'Nothing happens' },
    ],
  },
  {
    title: 'The Wandering Tinker',
    body: 'A tinker with a cart of cards offers to sharpen one of yours — for a price, or for a story.',
    choices: [
      { label: 'Pay 40 gold', detail: 'Upgrade a random card', gold: -40, upgrade: true },
      { label: 'Trade a tale', detail: 'Take a random card, lose 5 HP', card: true, hurt: 5 },
      { label: 'Decline politely', detail: 'Nothing happens' },
    ],
  },
  {
    title: 'A Crack in the Kiln',
    body: 'Heat pours from a crack in the wall. Inside, embers pulse like a slow heartbeat.',
    choices: [
      { label: 'Reach in', detail: 'Gain a relic, take 10 damage', relic: true, hurt: 10 },
      { label: 'Warm your hands', detail: 'Heal 10 HP', heal: 10 },
      { label: 'Seal it with ash', detail: 'Gain 25 gold', gold: 25 },
    ],
  },
];
