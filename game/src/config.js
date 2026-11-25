// Every tuning number, colour, recipe and station layout in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. "Dapur Senja" (Sunset Kitchen) is an original kitchen of our own: warm
// terracotta tiles, a wooden counter, and dishes invented for this game.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One shift: how long the kitchen stays open, in seconds. */
export const SHIFT_SECONDS = 150;

export const CHEF = { radius: 18, speed: 330 };

/** The chef can carry one thing at a time; the plate holds at most this many. */
export const PLATE_MAX = 5;

/** Chopping one vegetable, and how long a patty cooks before it is done, then burnt. */
export const CHOP_SECONDS = 1.2;
export const GRILL_COOK_SECONDS = 6;
export const GRILL_DONE_SECONDS = 7;

/** Orders: how often a new ticket arrives, and how long a customer waits. */
export const ORDER = {
  firstAfter: 2,
  intervalStart: 12,
  intervalEnd: 8,
  patienceStart: 52,
  patienceEnd: 36,
  maxActive: 3,
};

/** Points for a served dish, before the patience bonus and the combo bonus. */
export const SCORE = { serveBase: 100, patiencePerSecond: 2, comboPerStreak: 15, wrongServe: -25, expired: -15 };

/** Every ingredient the kitchen stocks, with its label and the colour its drawing uses. */
export const ITEMS = {
  bun: { label: 'Roti', chop: false },
  tomato: { label: 'Tomat', chop: true, chopped: 'tomato_c' },
  lettuce: { label: 'Selada', chop: true, chopped: 'lettuce_c' },
  onion: { label: 'Bawang', chop: true, chopped: 'onion_c' },
  cheese: { label: 'Keju', chop: false },
  patty: { label: 'Daging', chop: false, cook: true, cooked: 'patty_c' },
  tomato_c: { label: 'Tomat iris', chop: false },
  lettuce_c: { label: 'Selada iris', chop: false },
  onion_c: { label: 'Bawang iris', chop: false },
  patty_c: { label: 'Daging matang', chop: false },
  patty_b: { label: 'Daging gosong', chop: false },
};

/** The menu: six original dishes, each a combination of ingredients. */
export const RECIPES = [
  { id: 'burger-senja', name: 'Burger Senja', price: 120, needs: ['bun', 'patty_c', 'tomato_c', 'lettuce_c'] },
  { id: 'salad-senja', name: 'Salad Senja', price: 90, needs: ['lettuce_c', 'tomato_c', 'onion_c'] },
  { id: 'roti-keju', name: 'Roti Keju Leleh', price: 100, needs: ['bun', 'patty_c', 'cheese'] },
  { id: 'sandwich-keju', name: 'Sandwich Keju', price: 80, needs: ['bun', 'cheese', 'tomato_c'] },
  { id: 'burger-keju', name: 'Burger Keju', price: 140, needs: ['bun', 'patty_c', 'cheese', 'lettuce_c'] },
  { id: 'burger-bawang', name: 'Burger Bawang', price: 130, needs: ['bun', 'patty_c', 'onion_c', 'cheese'] },
];

/**
 * Stations of the kitchen. Crates stock ingredients (infinite supply), the board chops, the
 * grill cooks patties (two slots), the assembly counter holds the plate being built, the serve
 * window hands dishes to customers, and the bin throws things away.
 */
export const STATIONS = [
  { id: 'crate-bun', kind: 'crate', item: 'bun', label: 'Roti', x: 16, y: 116, w: 148, h: 76 },
  { id: 'crate-tomato', kind: 'crate', item: 'tomato', label: 'Tomat', x: 16, y: 200, w: 148, h: 76 },
  { id: 'crate-lettuce', kind: 'crate', item: 'lettuce', label: 'Selada', x: 16, y: 284, w: 148, h: 76 },
  { id: 'crate-onion', kind: 'crate', item: 'onion', label: 'Bawang', x: 16, y: 368, w: 148, h: 76 },
  { id: 'crate-cheese', kind: 'crate', item: 'cheese', label: 'Keju', x: 16, y: 452, w: 148, h: 76 },
  { id: 'crate-patty', kind: 'crate', item: 'patty', label: 'Daging', x: 16, y: 536, w: 148, h: 76 },
  { id: 'board', kind: 'board', label: 'Talenan', x: 300, y: 116, w: 260, h: 84 },
  { id: 'grill', kind: 'grill', label: 'Panggangan', x: 700, y: 116, w: 380, h: 84 },
  { id: 'assembly', kind: 'assembly', label: 'Meja Rakit', x: 420, y: 400, w: 440, h: 120 },
  { id: 'serve', kind: 'serve', label: 'Jendela Saji', x: 1116, y: 300, w: 148, h: 180 },
  { id: 'trash', kind: 'trash', label: 'Tempat Sampah', x: 1116, y: 520, w: 148, h: 92 },
];

/** How close the chef must stand to a station to use it. */
export const INTERACT_RANGE = 60;

export const PALETTE = {
  backdrop: '#241a16',
  floorA: '#c98a5a',
  floorB: '#bd7f52',
  wall: '#7a4a35',
  wallTrim: '#5d3627',
  hud: '#2b1d17',
  hudEdge: '#4a2f24',
  text: '#fff3e2',
  muted: '#d8b49a',
  accent: '#ffb347',
  coin: '#ffd34d',
  panel: '#3a241b',
  panelEdge: '#6b4530',
  crate: '#8a5a34',
  crateTop: '#a9743f',
  board: '#e8c890',
  grill: '#3d3d46',
  grillHot: '#e2603f',
  counter: '#9c6b3f',
  counterTop: '#c08a4e',
  serve: '#7fb069',
  trash: '#5a5f6b',
  plate: '#f5efe2',
  chef: '#ffe0b8',
  chefHat: '#fdf6ec',
  apron: '#e2603f',
  danger: '#e5534b',
  ok: '#7fb069',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'dapur-senja.best';
