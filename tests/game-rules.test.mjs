// Deterministic tests for the pure game modules (random, config, route, world).
// No browser, no dependencies: `node --test` (see package.json).
import test from 'node:test';
import assert from 'node:assert/strict';

import { createRandom } from '../game/src/random.js';
import {
  FIELD, ITEMS, ORDER, PLATE_MAX, RECIPES, SHIFT_SECONDS, STATIONS,
} from '../game/src/config.js';
import { findPath } from '../game/src/route.js';
import {
  createWorld, EVENT_BURNT, EVENT_CHOP_DONE, EVENT_EXPIRE, EVENT_GRILL_DONE,
  EVENT_OVER, EVENT_SERVE, EVENT_WRONG,
} from '../game/src/world.js';

const IDLE = { mx: 0, my: 0, interactHeld: false, interactPressed: false };

function stepSeconds(world, seconds, input = IDLE) {
  let events = 0;
  for (let i = 0; i < Math.round(seconds * 60); i += 1) events |= world.step(1 / 60, input);
  return events;
}

test('seeded random is deterministic and stays in [0, 1)', () => {
  const a = createRandom(42);
  const b = createRandom(42);
  const seqA = Array.from({ length: 100 }, () => a());
  const seqB = Array.from({ length: 100 }, () => b());
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((v) => v >= 0 && v < 1));
  const other = createRandom(43);
  assert.notDeepEqual(seqA.slice(0, 5), Array.from({ length: 5 }, () => other()));
});

test('menu and stations are internally consistent', () => {
  assert.equal(RECIPES.length, 6);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  for (const recipe of RECIPES) {
    assert.ok(recipe.price > 0, recipe.id);
    assert.ok(recipe.needs.length <= PLATE_MAX, recipe.id);
    assert.equal(new Set(recipe.needs).size, recipe.needs.length, recipe.id);
    for (const need of recipe.needs) assert.ok(ITEMS[need], `${recipe.id} needs ${need}`);
  }
  // Every raw ingredient a recipe ultimately needs is stocked by a crate.
  const stocked = new Set(STATIONS.filter((s) => s.kind === 'crate').map((s) => s.item));
  for (const item of ['bun', 'tomato', 'lettuce', 'onion', 'cheese', 'patty']) {
    assert.ok(stocked.has(item), `crate for ${item}`);
  }
  assert.equal(new Set(STATIONS.map((s) => s.id)).size, STATIONS.length);
  for (const s of STATIONS) {
    assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= FIELD.width && s.y + s.h <= FIELD.height, s.id);
  }
  assert.ok(ORDER.intervalEnd < ORDER.intervalStart);
  assert.ok(ORDER.patienceEnd < ORDER.patienceStart);
});

test('route finding ends at the destination and goes around the assembly counter', () => {
  assert.deepEqual(findPath(640, 640, 650, 645), [{ x: 650, y: 645 }]);
  const assembly = STATIONS.find((s) => s.id === 'assembly');
  const path = findPath(640, 640, 640, 300); // straight line would cross the counter
  assert.deepEqual(path[path.length - 1], { x: 640, y: 300 });
  assert.ok(path.length > 2);
  for (const point of path.slice(0, -1)) {
    const inside = point.x > assembly.x && point.x < assembly.x + assembly.w
      && point.y > assembly.y && point.y < assembly.y + assembly.h;
    assert.equal(inside, false, `waypoint ${JSON.stringify(point)} inside assembly counter`);
  }
});

test('first order spawns deterministically after the opening delay', () => {
  const run = () => {
    const world = createWorld(createRandom(7));
    stepSeconds(world, 2.2);
    return world.state.orders.map((o) => [o.id, o.recipe.id]);
  };
  assert.deepEqual(run(), [[1, 'burger-senja']]);
  assert.deepEqual(run(), run());
});

test('chopping turns a vegetable into its chopped form', () => {
  const world = createWorld(createRandom(1));
  world.state.chef.x = 430;
  world.state.chef.y = 260;
  world.state.chef.holding = 'tomato';
  assert.equal(world.nearestStation().id, 'board');
  const events = stepSeconds(world, 1.4, { ...IDLE, interactHeld: true });
  assert.ok(events & EVENT_CHOP_DONE);
  assert.equal(world.state.chef.holding, 'tomato_c');
});

test('a patty cooks, then burns, and can be picked up burnt', () => {
  const world = createWorld(createRandom(1));
  world.state.chef.x = 890;
  world.state.chef.y = 260;
  world.state.chef.holding = 'patty';
  assert.equal(world.nearestStation().id, 'grill');
  world.interact();
  assert.equal(world.state.chef.holding, null);
  assert.ok(stepSeconds(world, 6.1) & EVENT_GRILL_DONE);
  assert.equal(world.grillState(world.state.grill[0]), 'done');
  assert.ok(stepSeconds(world, 7.1) & EVENT_BURNT);
  assert.equal(world.grillState(world.state.grill[0]), 'burnt');
  world.interact();
  assert.equal(world.state.chef.holding, 'patty_b');
});

test('serving the ordered dish scores price plus patience bonus; a wrong dish penalises', () => {
  const world = createWorld(createRandom(7));
  stepSeconds(world, 2.2);
  const order = world.state.orders[0];
  order.patience = 10;
  world.state.plate.push(...[...order.recipe.needs].reverse()); // order on the plate must not matter
  world.state.chef.x = 1070;
  world.state.chef.y = 390;
  assert.equal(world.nearestStation().id, 'serve');
  assert.ok(world.interact() & EVENT_SERVE);
  assert.equal(world.state.score, order.recipe.price + 20); // 10s patience x 2 points
  assert.equal(world.state.combo, 1);
  assert.equal(world.state.served, 1);
  assert.equal(world.state.plate.length, 0);

  world.state.plate.push('bun');
  assert.ok(world.interact() & EVENT_WRONG);
  assert.equal(world.state.score, order.recipe.price + 20 - 25);
  assert.equal(world.state.combo, 0);
  assert.equal(world.state.wrong, 1);
  assert.deepEqual(world.state.plate, ['bun']); // wrong dish stays on the plate
});

test('an expired order penalises and resets the combo, never below zero score', () => {
  const world = createWorld(createRandom(3));
  stepSeconds(world, 2.2);
  world.state.orders[0].patience = 0.01;
  world.state.score = 100;
  world.state.combo = 3;
  assert.ok(world.step(1 / 60, IDLE) & EVENT_EXPIRE);
  assert.equal(world.state.score, 85);
  assert.equal(world.state.combo, 0);
  assert.equal(world.state.expired, 1);

  const broke = createWorld(createRandom(3));
  stepSeconds(broke, 2.2);
  broke.state.orders[0].patience = 0.01;
  broke.state.score = 10; // less than the 15-point penalty
  broke.step(1 / 60, IDLE);
  assert.equal(broke.state.score, 0);
});

test('the shift ends after SHIFT_SECONDS', () => {
  const world = createWorld(createRandom(3));
  const events = stepSeconds(world, SHIFT_SECONDS + 1);
  assert.ok(events & EVENT_OVER);
  assert.equal(world.state.over, true);
  assert.equal(world.state.timeLeft, 0);
});
