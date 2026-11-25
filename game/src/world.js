// The game's rules and state, with no drawing and no browser in it: the chef, the stations,
// the plate being assembled, the grill slots, the order tickets and the shift clock. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns, except the small particle and floating-text pools.
import {
  CHEF, CHOP_SECONDS, FIELD, GRILL_COOK_SECONDS, GRILL_DONE_SECONDS, INTERACT_RANGE,
  ITEMS, ORDER, PLATE_MAX, RECIPES, SCORE, SHIFT_SECONDS, STATIONS,
} from './config.js';

export const EVENT_PICKUP = 1;
export const EVENT_PLACE = 2;
export const EVENT_CHOP = 4;
export const EVENT_CHOP_DONE = 8;
export const EVENT_GRILL_DONE = 16;
export const EVENT_BURNT = 32;
export const EVENT_SERVE = 64;
export const EVENT_WRONG = 128;
export const EVENT_EXPIRE = 256;
export const EVENT_TRASH = 512;
export const EVENT_OVER = 1024;

const GRILL_SLOTS = 2;
/** The floor the chef can walk on: inside the walls, below the order board, clear of the edges. */
const FLOOR = { x0: 182, x1: 1098, y0: 122, y1: 702 };

function stationById(id) {
  for (const station of STATIONS) if (station.id === id) return station;
  return null;
}

/** Distance from a point to a rectangle (0 when the point is inside it). */
function distanceToRect(x, y, rect) {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.w));
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.h));
  return Math.hypot(dx, dy);
}

function sameMultiset(a, b) {
  if (a.length !== b.length) return false;
  const counts = new Map();
  for (const item of a) counts.set(item, (counts.get(item) ?? 0) + 1);
  for (const item of b) {
    const left = counts.get(item) ?? 0;
    if (left === 0) return false;
    counts.set(item, left - 1);
  }
  return true;
}

export function createWorld(random) {
  const chef = { x: 640, y: 640, holding: null, chopProgress: 0, chopping: false, facing: -1 };
  const grill = [];
  for (let index = 0; index < GRILL_SLOTS; index += 1) grill.push({ item: null, t: 0, announced: false });
  const plate = [];
  const orders = [];
  const particles = [];
  const floats = [];
  const state = {
    chef, grill, plate, orders, particles, floats,
    elapsed: 0, timeLeft: SHIFT_SECONDS, score: 0, coins: 0, combo: 0,
    served: 0, expired: 0, wrong: 0, orderTimer: ORDER.firstAfter, orderSeq: 0, over: false,
  };

  function reset() {
    chef.x = 640;
    chef.y = 640;
    chef.holding = null;
    chef.chopProgress = 0;
    chef.chopping = false;
    chef.facing = -1;
    for (const slot of grill) {
      slot.item = null;
      slot.t = 0;
      slot.announced = false;
    }
    plate.length = 0;
    orders.length = 0;
    particles.length = 0;
    floats.length = 0;
    state.elapsed = 0;
    state.timeLeft = SHIFT_SECONDS;
    state.score = 0;
    state.coins = 0;
    state.combo = 0;
    state.served = 0;
    state.expired = 0;
    state.wrong = 0;
    state.orderTimer = ORDER.firstAfter;
    state.orderSeq = 0;
    state.over = false;
  }

  function burst(x, y, color, count) {
    for (let index = 0; index < count; index += 1) {
      if (particles.length >= 120) return;
      const angle = random() * Math.PI * 2;
      const speed = 40 + random() * 120;
      particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
        life: 0.5 + random() * 0.4, maxLife: 0.9, color, size: 3 + random() * 4,
      });
    }
  }

  function addFloat(x, y, text, color) {
    if (floats.length >= 12) floats.shift();
    floats.push({ x, y, text, color, life: 0, maxLife: 1.2 });
  }

  /** The station the chef can reach right now, or null. */
  function nearestStation() {
    let best = null;
    let bestDistance = INTERACT_RANGE;
    for (const station of STATIONS) {
      const distance = distanceToRect(chef.x, chef.y, station);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = station;
      }
    }
    return best;
  }

  function orderPatience() {
    const progress = Math.min(1, state.elapsed / SHIFT_SECONDS);
    return ORDER.patienceStart + (ORDER.patienceEnd - ORDER.patienceStart) * progress;
  }

  function orderInterval() {
    const progress = Math.min(1, state.elapsed / SHIFT_SECONDS);
    return ORDER.intervalStart + (ORDER.intervalEnd - ORDER.intervalStart) * progress;
  }

  function spawnOrder() {
    let recipe = RECIPES[Math.floor(random() * RECIPES.length)];
    const last = orders.length > 0 ? orders[orders.length - 1].recipe : null;
    if (last !== null && recipe.id === last.id) recipe = RECIPES[Math.floor(random() * RECIPES.length)];
    const patience = orderPatience();
    orders.push({ id: state.orderSeq + 1, recipe, patience, maxPatience: patience });
    state.orderSeq += 1;
  }

  function grillState(slot) {
    if (slot.item === null) return 'empty';
    if (slot.t < GRILL_COOK_SECONDS) return 'cooking';
    if (slot.t < GRILL_COOK_SECONDS + GRILL_DONE_SECONDS) return 'done';
    return 'burnt';
  }

  /** What pressing E (or tapping) does at the station in reach. */
  function interact() {
    const station = nearestStation();
    if (station === null) return 0;
    let events = 0;
    if (station.kind === 'crate') {
      if (chef.holding === null) {
        chef.holding = station.item;
        chef.chopProgress = 0;
        events |= EVENT_PICKUP;
      }
    } else if (station.kind === 'grill') {
      if (chef.holding === 'patty') {
        for (const slot of grill) {
          if (slot.item === null) {
            slot.item = 'patty';
            slot.t = 0;
            slot.announced = false;
            chef.holding = null;
            events |= EVENT_PLACE;
            break;
          }
        }
      } else if (chef.holding === null) {
        for (const slot of grill) {
          const kind = grillState(slot);
          if (kind === 'done' || kind === 'burnt') {
            chef.holding = kind === 'done' ? 'patty_c' : 'patty_b';
            slot.item = null;
            slot.t = 0;
            events |= EVENT_PICKUP;
            break;
          }
        }
      }
    } else if (station.kind === 'assembly') {
      if (chef.holding !== null && plate.length < PLATE_MAX) {
        plate.push(chef.holding);
        chef.holding = null;
        chef.chopProgress = 0;
        events |= EVENT_PLACE;
      } else if (chef.holding === null && plate.length > 0) {
        chef.holding = plate.pop();
        events |= EVENT_PICKUP;
      }
    } else if (station.kind === 'serve') {
      if (plate.length === 0) return 0;
      let match = null;
      for (const order of orders) {
        if (sameMultiset(plate, order.recipe.needs)) {
          match = order;
          break;
        }
      }
      if (match !== null) {
        const bonus = Math.round(match.patience) * SCORE.patiencePerSecond + state.combo * SCORE.comboPerStreak;
        const gained = match.recipe.price + bonus;
        state.score += gained;
        state.coins += Math.round(match.recipe.price / 10);
        state.combo += 1;
        state.served += 1;
        const serve = stationById('serve');
        addFloat(serve.x + serve.w / 2, serve.y + 20, `+${gained}`, '#ffd34d');
        burst(serve.x + serve.w / 2, serve.y + serve.h / 2, '#ffd34d', 18);
        orders.splice(orders.indexOf(match), 1);
        plate.length = 0;
        events |= EVENT_SERVE;
      } else {
        state.score = Math.max(0, state.score + SCORE.wrongServe);
        state.combo = 0;
        state.wrong += 1;
        const serve = stationById('serve');
        addFloat(serve.x + serve.w / 2, serve.y + 20, 'Bukan pesanan!', '#e5534b');
        events |= EVENT_WRONG;
      }
    } else if (station.kind === 'trash') {
      if (chef.holding !== null) {
        chef.holding = null;
        chef.chopProgress = 0;
        events |= EVENT_TRASH;
      } else if (plate.length > 0) {
        plate.length = 0;
        events |= EVENT_TRASH;
      }
    }
    return events;
  }

  function moveChef(dt, mx, my) {
    if (mx === 0 && my === 0) return;
    const length = Math.hypot(mx, my);
    const nx = mx / length;
    const ny = my / length;
    if (nx !== 0) chef.facing = nx;
    // Move one axis at a time so the chef slides along counters instead of sticking.
    chef.x += nx * CHEF.speed * dt;
    chef.x = Math.min(FLOOR.x1, Math.max(FLOOR.x0, chef.x));
    for (const station of STATIONS) {
      if (chef.x + CHEF.radius > station.x && chef.x - CHEF.radius < station.x + station.w &&
          chef.y + CHEF.radius > station.y && chef.y - CHEF.radius < station.y + station.h) {
        chef.x = nx > 0 ? station.x - CHEF.radius : station.x + station.w + CHEF.radius;
      }
    }
    chef.y += ny * CHEF.speed * dt;
    chef.y = Math.min(FLOOR.y1, Math.max(FLOOR.y0, chef.y));
    for (const station of STATIONS) {
      if (chef.x + CHEF.radius > station.x && chef.x - CHEF.radius < station.x + station.w &&
          chef.y + CHEF.radius > station.y && chef.y - CHEF.radius < station.y + station.h) {
        chef.y = ny > 0 ? station.y - CHEF.radius : station.y + station.h + CHEF.radius;
      }
    }
  }

  /**
   * One fixed step. `input` is { mx, my, interactHeld, interactPressed }: the steering
   * direction, whether E is held (chopping), and whether E was just pressed. Returns event flags.
   */
  function step(dt, input) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.timeLeft = Math.max(0, SHIFT_SECONDS - state.elapsed);

    moveChef(dt, input.mx, input.my);

    // Chopping: hold E at the board with a choppable vegetable in hand.
    const station = nearestStation();
    chef.chopping = false;
    if (input.interactHeld && station !== null && station.kind === 'board' &&
        chef.holding !== null && ITEMS[chef.holding] && ITEMS[chef.holding].chop) {
      chef.chopping = true;
      chef.chopProgress += dt;
      events |= EVENT_CHOP;
      if (random() < 0.25) {
        const board = stationById('board');
        burst(board.x + board.w / 2, board.y + board.h / 2, '#8fce6e', 1);
      }
      if (chef.chopProgress >= CHOP_SECONDS) {
        chef.holding = ITEMS[chef.holding].chopped;
        chef.chopProgress = 0;
        events |= EVENT_CHOP_DONE;
        const board = stationById('board');
        burst(board.x + board.w / 2, board.y + board.h / 2, '#8fce6e', 10);
      }
    }

    if (input.interactPressed) events |= interact();

    // The grill cooks on its own; a patty left too long burns.
    for (const slot of grill) {
      if (slot.item === null) continue;
      slot.t += dt;
      if (!slot.announced && slot.t >= GRILL_COOK_SECONDS) {
        slot.announced = true;
        events |= EVENT_GRILL_DONE;
      } else if (slot.announced && slot.t >= GRILL_COOK_SECONDS + GRILL_DONE_SECONDS &&
          grillState(slot) === 'burnt') {
        slot.announced = 'burnt';
        events |= EVENT_BURNT;
      }
    }

    // New orders arrive faster as the shift goes on.
    state.orderTimer -= dt;
    if (state.orderTimer <= 0) {
      if (orders.length < ORDER.maxActive) spawnOrder();
      state.orderTimer += orderInterval();
    }
    for (let index = orders.length - 1; index >= 0; index -= 1) {
      const order = orders[index];
      order.patience -= dt;
      if (order.patience <= 0) {
        orders.splice(index, 1);
        state.score = Math.max(0, state.score + SCORE.expired);
        state.combo = 0;
        state.expired += 1;
        events |= EVENT_EXPIRE;
      }
    }

    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 160 * dt;
      if (particle.life <= 0) particles.splice(index, 1);
    }
    for (let index = floats.length - 1; index >= 0; index -= 1) {
      const float = floats[index];
      float.life += dt;
      float.y -= 30 * dt;
      if (float.life >= float.maxLife) floats.splice(index, 1);
    }

    if (state.timeLeft <= 0) {
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestStation, grillState, interact };
}
