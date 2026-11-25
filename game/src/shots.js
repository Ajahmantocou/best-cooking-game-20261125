// The screenshot scenes behind ?shot=start|play|rush|end. Each one plays the real rules
// forward from a fresh world, steered by a scripted chef: walk to a station, use it, chop,
// grill and assemble a real dish from the first order ticket, so the frame is what a real
// game looks like and the same seed always gives the same frame.
import { CHOP_SECONDS, FIELD, GRILL_COOK_SECONDS, ITEMS, SHIFT_SECONDS, STATIONS, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { findPath } from './route.js';

const LEG_MAX_STEPS = 1800;
const ARRIVE = 14;

function stationById(id) {
  for (const station of STATIONS) if (station.id === id) return station;
  return null;
}

function crateStand(item) {
  for (const station of STATIONS) {
    if (station.kind === 'crate' && station.item === item) return { x: 202, y: station.y + station.h / 2 };
  }
  return { x: 202, y: 154 };
}

/** Walk the chef along a routed path to a point, until close or out of steps. */
function drive(world, x, y, maxSteps) {
  const path = findPath(world.state.chef.x, world.state.chef.y, x, y);
  let budget = maxSteps ?? LEG_MAX_STEPS;
  for (const point of path) {
    for (let index = 0; index < budget; index += 1) {
      budget -= 1;
      const chef = world.state.chef;
      const dx = point.x - chef.x;
      const dy = point.y - chef.y;
      if (Math.hypot(dx, dy) <= ARRIVE) break;
      world.step(STEP, { mx: dx, my: dy, interactHeld: false, interactPressed: false });
    }
    if (budget <= 0) return;
  }
}

/** One fixed step with the interact key pressed. */
function press(world) {
  world.step(STEP, { mx: 0, my: 0, interactHeld: false, interactPressed: true });
}

/** Idle steps, letting orders arrive and patties cook. */
function wait(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    world.step(STEP, { mx: 0, my: 0, interactHeld: false, interactPressed: false });
  }
}

/** Wait until at least one order ticket is on the board. */
function waitForOrder(world) {
  for (let index = 0; index < 1200 && world.state.orders.length === 0; index += 1) {
    world.step(STEP, { mx: 0, my: 0, interactHeld: false, interactPressed: false });
  }
}

function takeFromCrate(world, item) {
  const stand = crateStand(item);
  drive(world, stand.x, stand.y);
  press(world);
}

function chopInHand(world) {
  drive(world, 430, 226);
  const steps = Math.round((CHOP_SECONDS + 0.2) / STEP);
  for (let index = 0; index < steps; index += 1) {
    world.step(STEP, { mx: 0, my: 0, interactHeld: true, interactPressed: false });
  }
}

function grillPatty(world) {
  drive(world, 890, 226);
  press(world);
  for (let index = 0; index < 900; index += 1) {
    world.step(STEP, { mx: 0, my: 0, interactHeld: false, interactPressed: false });
    const slot = world.state.grill[0];
    if (slot !== null && slot.item !== null && slot.t >= GRILL_COOK_SECONDS + 0.5) break;
  }
  press(world);
}

function putOnPlate(world) {
  drive(world, 640, 546);
  press(world);
}

/** Fetch one ingredient and put it on the plate, following the real rules for it. */
function fetchIngredient(world, need) {
  if (need === 'patty_c') {
    takeFromCrate(world, 'patty');
    grillPatty(world);
    putOnPlate(world);
    return;
  }
  const raw = Object.keys(ITEMS).find((key) => ITEMS[key].chopped === need);
  if (raw !== undefined) {
    takeFromCrate(world, raw);
    chopInHand(world);
    putOnPlate(world);
    return;
  }
  takeFromCrate(world, need);
  putOnPlate(world);
}

/** Build the whole dish of the first order ticket onto the plate. */
function buildFirstOrder(world) {
  waitForOrder(world);
  const order = world.state.orders[0];
  if (order === undefined) return;
  for (const need of order.recipe.needs) fetchIngredient(world, need);
}

/** Walk to the serve window and hand the plate over. */
function servePlate(world) {
  drive(world, 1092, 390);
  press(world);
}

/** Play on, serving the first ticket whenever it is built, until the shift ends. */
function playUntilOver(world) {
  const cap = Math.round(SHIFT_SECONDS / STEP) + 600;
  for (let index = 0; index < cap && !world.state.over; index += 1) {
    if (world.state.orders.length === 0) {
      wait(world, 1);
      continue;
    }
    buildFirstOrder(world);
    servePlate(world);
  }
}

/**
 * Set `world` to the named scene (start, play, rush or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    buildFirstOrder(world);
    takeFromCrate(world, 'patty');
    drive(world, 890, 226);
    press(world);
    wait(world, 3);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'rush') {
    for (let round = 0; round < 3 && !world.state.over; round += 1) {
      buildFirstOrder(world);
      servePlate(world);
    }
    waitForOrder(world);
    const order = world.state.orders[0];
    if (order !== undefined) {
      const needs = order.recipe.needs.slice(0, 2);
      for (const need of needs) fetchIngredient(world, need);
    }
    takeFromCrate(world, 'patty');
    drive(world, 890, 226);
    press(world);
    wait(world, 4);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    playUntilOver(world);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  wait(world, 5);
  waitForOrder(world);
  const order = world.state.orders[0];
  if (order !== undefined) {
    const needs = order.recipe.needs.slice(0, 2);
    for (const need of needs) fetchIngredient(world, need);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
