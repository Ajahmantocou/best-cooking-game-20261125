// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over. Clicking the floor walks the
// chef there; clicking a station walks over and uses it.
//
// ?seed=N fixes the order pattern. ?shot=start|play|rush|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STATIONS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BURNT, EVENT_CHOP, EVENT_CHOP_DONE, EVENT_EXPIRE, EVENT_GRILL_DONE, EVENT_OVER,
  EVENT_PICKUP, EVENT_PLACE, EVENT_SERVE, EVENT_TRASH, EVENT_WRONG, createWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_INTERACT, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { findPath } from './route.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Chopping ticks this often at most, so the sound does not play every step. */
const CHOP_TICK_MS = 300;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.nearestStation(), performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastChopTick = 0;
  /** Where a click told the chef to walk, with the station to use on arrival, or null. */
  let walkTarget = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each serve.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    walkTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Memasak. Layani pesanan sebelum pelanggan kehabisan sabar.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.over();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Shift selesai. Skor ${world.state.score}. ${world.state.served} hidangan disajikan. Terbaik ${best}.`);
  }

  function playEvents(events) {
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_PLACE) audio.place();
    if (events & EVENT_CHOP_DONE) audio.chopDone();
    if (events & EVENT_GRILL_DONE) audio.grillDone();
    if (events & EVENT_BURNT) audio.burnt();
    if (events & EVENT_TRASH) audio.trash();
    if (events & EVENT_WRONG) audio.wrong();
    if (events & EVENT_EXPIRE) audio.expire();
    if (events & EVENT_SERVE) {
      audio.serve();
      announce(`Hidangan disajikan. Skor ${world.state.score}.`);
    }
    if (events & EVENT_CHOP) {
      const now = performance.now();
      if (now - lastChopTick >= CHOP_TICK_MS) {
        lastChopTick = now;
        audio.chop();
      }
    }
  }

  /** The station whose rectangle holds a playfield point, or null. */
  function stationAt(point) {
    for (const station of STATIONS) {
      if (point.x >= station.x - 8 && point.x <= station.x + station.w + 8 &&
          point.y >= station.y - 8 && point.y <= station.y + station.h + 8) return station;
    }
    return null;
  }

  /** A good place to stand to use a station: just outside its nearest edge. */
  function standPoint(station) {
    if (station.kind === 'crate') return { x: 202, y: station.y + station.h / 2 };
    if (station.kind === 'board') return { x: station.x + station.w / 2, y: station.y + station.h + 26 };
    if (station.kind === 'grill') return { x: station.x + station.w / 2, y: station.y + station.h + 26 };
    if (station.kind === 'assembly') return { x: station.x + station.w / 2, y: station.y + station.h + 26 };
    if (station.kind === 'serve') return { x: station.x - 24, y: station.y + station.h / 2 };
    return { x: station.x - 24, y: station.y + station.h / 2 };
  }

  function handleClick() {
    const click = input.takeClick();
    if (click === null || screen !== SCREEN_PLAY) return;
    audio.unlock();
    const point = renderer.toField(click.x, click.y);
    const station = stationAt(point);
    if (station !== null) {
      const stand = standPoint(station);
      walkTarget = {
        points: findPath(world.state.chef.x, world.state.chef.y, stand.x, stand.y),
        station,
      };
    } else {
      walkTarget = {
        points: findPath(world.state.chef.x, world.state.chef.y, point.x, point.y),
        station: null,
      };
    }
  }

  function steering() {
    const keys = input.direction();
    if (keys.x !== 0 || keys.y !== 0) {
      walkTarget = null;
      return keys;
    }
    if (walkTarget !== null) {
      const chef = world.state.chef;
      const point = walkTarget.points[0];
      if (point === undefined) {
        const arrived = walkTarget;
        walkTarget = null;
        if (arrived.station !== null) return { x: 0, y: 0, useStation: true };
        return { x: 0, y: 0 };
      }
      const dx = point.x - chef.x;
      const dy = point.y - chef.y;
      if (Math.hypot(dx, dy) <= 12) {
        walkTarget.points.shift();
        return { x: 0, y: 0 };
      }
      return { x: dx, y: dy };
    }
    return { x: 0, y: 0 };
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      // The title screen shows the kitchen alive behind the panel: orders drift in.
      if (world.state.over) world.reset();
      world.step(STEP, { mx: 0, my: 0, interactHeld: false, interactPressed: false });
      return;
    }
    const move = steering();
    const events = world.step(STEP, {
      mx: move.x,
      my: move.y,
      interactHeld: input.interactHeld(),
      interactPressed: Boolean(actions & ACTION_INTERACT) || Boolean(move.useStation),
    });
    playEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_PAUSED) {
      const actions = input.takeActions();
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Memasak.');
      }
      renderer.draw(world.state, screen, best, world.nearestStation(), now / 1000);
      accumulator = 0;
      return;
    }
    handleClick();
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.nearestStation(), now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting orders expire unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Dapur Senja. Tekan Spasi atau klik untuk mulai memasak.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
