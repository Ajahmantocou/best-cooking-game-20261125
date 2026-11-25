// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The kitchen is drawn from flat shapes: terracotta floor tiles, wooden counters,
// crates of ingredients, a grill with steam, and food drawn piece by piece so every dish
// looks worth serving. Text that holds a number is rebuilt only when the number changes.
import {
  FIELD, FONT, GRILL_COOK_SECONDS, GRILL_DONE_SECONDS, ITEMS, ORDER, PALETTE, SHIFT_SECONDS, STATIONS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 140, line: 32, bottom: 76 };
const TILE = 64;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Skor ');
  const coinsLabel = cachedLabel('Koin ');
  const comboLabel = cachedLabel('Kombo x');
  const finalLabel = cachedLabel('Skor ');
  const servedLabel = cachedLabel('Hidangan disajikan: ');
  const bestLabel = cachedLabel('Terbaik ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  /** One ingredient, drawn at (x, y) as its centre, about `size` pixels across. */
  function drawIngredient(item, x, y, size) {
    const s = size / 2;
    context.save();
    context.translate(x, y);
    if (item === 'bun') {
      context.fillStyle = '#e8a54b';
      roundRect(-s, -s * 0.55, size, s * 0.55, s * 0.4);
      context.fill();
      context.fillStyle = '#f7cf8a';
      context.beginPath();
      context.ellipse(0, -s * 0.55, s * 0.95, s * 0.6, 0, Math.PI, 0);
      context.fill();
      context.fillStyle = '#fff3d0';
      for (const [dx, dy] of [[-s * 0.4, -s * 0.9], [0, -s * 1.05], [s * 0.4, -s * 0.9], [-s * 0.15, -s * 0.75], [s * 0.2, -s * 0.7]]) {
        context.beginPath();
        context.ellipse(dx, dy, s * 0.1, s * 0.06, 0, 0, Math.PI * 2);
        context.fill();
      }
    } else if (item === 'tomato' || item === 'tomato_c') {
      context.fillStyle = '#e5484d';
      context.beginPath();
      context.arc(0, 0, s * 0.9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#f2827f';
      context.beginPath();
      context.arc(-s * 0.25, -s * 0.25, s * 0.4, 0, Math.PI * 2);
      context.fill();
      if (item === 'tomato_c') {
        context.strokeStyle = '#ffd9d0';
        context.lineWidth = size * 0.06;
        context.beginPath();
        context.arc(0, 0, s * 0.55, 0, Math.PI * 2);
        context.stroke();
      } else {
        context.fillStyle = '#4e9b47';
        context.beginPath();
        context.ellipse(0, -s * 0.9, s * 0.3, s * 0.15, 0, 0, Math.PI * 2);
        context.fill();
      }
    } else if (item === 'lettuce' || item === 'lettuce_c') {
      context.fillStyle = '#5fae4e';
      for (const [dx, dy] of [[-s * 0.45, 0], [s * 0.45, 0], [0, -s * 0.3], [0, s * 0.3]]) {
        context.beginPath();
        context.arc(dx, dy, s * 0.55, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#8fce6e';
      context.beginPath();
      context.arc(0, 0, s * 0.45, 0, Math.PI * 2);
      context.fill();
      if (item === 'lettuce_c') {
        context.strokeStyle = '#3f7d33';
        context.lineWidth = size * 0.05;
        for (const dy of [-s * 0.4, 0, s * 0.4]) {
          context.beginPath();
          context.moveTo(-s * 0.7, dy);
          context.lineTo(s * 0.7, dy);
          context.stroke();
        }
      }
    } else if (item === 'onion' || item === 'onion_c') {
      context.fillStyle = '#b678c4';
      context.beginPath();
      context.arc(0, 0, s * 0.9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#e8c8ef';
      context.lineWidth = size * 0.07;
      context.beginPath();
      context.arc(0, 0, s * 0.6, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.arc(0, 0, s * 0.3, 0, Math.PI * 2);
      context.stroke();
      if (item === 'onion') {
        context.fillStyle = '#7fb069';
        context.beginPath();
        context.ellipse(s * 0.3, -s * 0.95, s * 0.35, s * 0.12, 0.5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (item === 'cheese') {
      context.fillStyle = '#ffcf3f';
      context.beginPath();
      context.moveTo(-s, s * 0.7);
      context.lineTo(s, s * 0.7);
      context.lineTo(0, -s);
      context.closePath();
      context.fill();
      context.fillStyle = '#e8a90c';
      for (const [dx, dy] of [[-s * 0.25, s * 0.35], [s * 0.3, s * 0.4], [0, s * 0.05]]) {
        context.beginPath();
        context.arc(dx, dy, s * 0.12, 0, Math.PI * 2);
        context.fill();
      }
    } else if (item === 'patty' || item === 'patty_c' || item === 'patty_b') {
      context.fillStyle = item === 'patty' ? '#c97a6b' : item === 'patty_c' ? '#7a4a2b' : '#2b2b2b';
      roundRect(-s, -s * 0.5, size, s, s * 0.4);
      context.fill();
      if (item === 'patty_c') {
        context.strokeStyle = '#4a2c17';
        context.lineWidth = size * 0.06;
        for (const dx of [-s * 0.4, 0, s * 0.4]) {
          context.beginPath();
          context.moveTo(dx, -s * 0.4);
          context.lineTo(dx, s * 0.4);
          context.stroke();
        }
      } else if (item === 'patty') {
        context.fillStyle = '#e8a49a';
        for (const [dx, dy] of [[-s * 0.4, 0], [s * 0.3, -s * 0.15], [0, s * 0.2]]) {
          context.beginPath();
          context.arc(dx, dy, s * 0.12, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    context.restore();
  }

  function drawFloor() {
    context.fillStyle = PALETTE.wall;
    context.fillRect(0, 0, FIELD.width, 104);
    context.fillStyle = PALETTE.wallTrim;
    context.fillRect(0, 100, FIELD.width, 4);
    for (let y = 104; y < FIELD.height; y += TILE) {
      for (let x = 0; x < FIELD.width; x += TILE) {
        const even = ((x / TILE) + (y / TILE)) % 2 === 0;
        context.fillStyle = even ? PALETTE.floorA : PALETTE.floorB;
        context.fillRect(x, y, TILE, TILE);
        if (((x / TILE) * 7 + (y / TILE) * 3) % 11 === 0) {
          context.fillStyle = 'rgba(0,0,0,0.08)';
          context.fillRect(x + 8, y + 8, TILE - 16, TILE - 16);
        }
      }
    }
    // A woven rug under the assembly counter, where the chef does most of the work.
    context.fillStyle = '#9c4a3c';
    roundRect(410, 528, 460, 64, 12);
    context.fill();
    context.strokeStyle = '#d8b49a';
    context.lineWidth = 2;
    roundRect(420, 536, 440, 48, 8);
    context.stroke();
  }

  function drawCrate(station, time) {
    context.fillStyle = PALETTE.crate;
    roundRect(station.x, station.y, station.w, station.h, 8);
    context.fill();
    context.fillStyle = PALETTE.crateTop;
    roundRect(station.x + 6, station.y + 6, station.w - 12, station.h - 12, 6);
    context.fill();
    drawIngredient(station.item, station.x + 34, station.y + station.h / 2, 40);
    text(station.label, station.x + 62, station.y + station.h / 2 + 7, 20, PALETTE.text, 'left');
    void time;
  }

  function drawBoard(station, state) {
    context.fillStyle = '#7a5a34';
    roundRect(station.x - 4, station.y - 4, station.w + 8, station.h + 8, 10);
    context.fill();
    context.fillStyle = PALETTE.board;
    roundRect(station.x, station.y, station.w, station.h, 8);
    context.fill();
    context.strokeStyle = '#c9a86a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(station.x + 20, station.y + station.h / 2);
    context.lineTo(station.x + station.w - 20, station.y + station.h / 2);
    context.stroke();
    const chef = state.chef;
    if (chef.chopping && chef.holding !== null) {
      drawIngredient(chef.holding, station.x + station.w / 2, station.y + station.h / 2 - 6, 44);
    }
    text('Talenan', station.x + 14, station.y + 22, 18, '#7a5a34', 'left');
    text('tahan E untuk memotong', station.x + station.w - 14, station.y + station.h - 12, 15, '#7a5a34', 'right');
  }

  function drawGrill(station, state, time) {
    context.fillStyle = PALETTE.grill;
    roundRect(station.x, station.y, station.w, station.h, 10);
    context.fill();
    context.fillStyle = '#2b2b33';
    roundRect(station.x + 8, station.y + 8, station.w - 16, station.h - 16, 6);
    context.fill();
    const slots = state.grill;
    for (let index = 0; index < slots.length; index += 1) {
      const slot = slots[index];
      const cx = station.x + 90 + index * 190;
      const cy = station.y + station.h / 2;
      context.strokeStyle = '#565660';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(cx, cy, 34, 0, Math.PI * 2);
      context.stroke();
      if (slot.item === null) continue;
      const doneAt = GRILL_COOK_SECONDS + GRILL_DONE_SECONDS;
      const kind = slot.t < GRILL_COOK_SECONDS ? 'patty' : slot.t < doneAt ? 'patty_c' : 'patty_b';
      drawIngredient(kind, cx, cy, 52);
      const progress = Math.min(1, slot.t / GRILL_COOK_SECONDS);
      context.fillStyle = '#1b1b22';
      roundRect(cx - 30, cy + 40, 60, 6, 3);
      context.fill();
      context.fillStyle = slot.t < GRILL_COOK_SECONDS ? PALETTE.grillHot : slot.t < doneAt ? PALETTE.ok : PALETTE.danger;
      roundRect(cx - 30, cy + 40, 60 * progress, 6, 3);
      context.fill();
      if (slot.t >= GRILL_COOK_SECONDS && slot.t < doneAt) {
        text('MATANG!', cx, cy - 44, 16, PALETTE.ok, 'center');
      } else if (slot.t >= doneAt) {
        text('GOSONG!', cx, cy - 44, 16, PALETTE.danger, 'center');
        context.fillStyle = 'rgba(120,120,130,0.5)';
        context.beginPath();
        context.arc(cx + Math.sin(time * 2 + index) * 6, cy - 30 - ((time * 20 + index * 30) % 20), 6, 0, Math.PI * 2);
        context.fill();
      }
    }
    text('Panggangan', station.x + 14, station.y + 20, 18, '#9a9aa5', 'left');
    text('6 detik sampai matang', station.x + station.w - 14, station.y + 20, 15, '#9a9aa5', 'right');
  }

  function drawAssembly(station, state) {
    context.fillStyle = PALETTE.counter;
    roundRect(station.x, station.y, station.w, station.h, 10);
    context.fill();
    context.fillStyle = PALETTE.counterTop;
    roundRect(station.x + 6, station.y + 6, station.w - 12, station.h - 34, 8);
    context.fill();
    // The plate being built, with its ingredients stacked like a real dish: each layer
    // sits high enough that the one below still shows.
    const plate = state.plate;
    const cx = station.x + station.w / 2;
    const cy = station.y + station.h / 2 - 6;
    context.fillStyle = PALETTE.plate;
    context.beginPath();
    context.ellipse(cx, cy + 30, 110, 22, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ddd2b8';
    context.beginPath();
    context.ellipse(cx, cy + 30, 82, 15, 0, 0, Math.PI * 2);
    context.fill();
    let stackY = cy + 22;
    for (let index = 0; index < plate.length; index += 1) {
      drawIngredient(plate[index], cx, stackY, 48);
      stackY -= 22;
    }
    if (plate.length === 0) {
      text('Piring kosong — rakit hidangan di sini', cx, cy + 30, 16, '#8a7a5c', 'center');
    }
    text('Meja Rakit', station.x + 14, station.y + station.h - 10, 18, '#5d3d22', 'left');
    text(`${plate.length}/${5} bahan`, station.x + station.w - 14, station.y + station.h - 10, 16, '#5d3d22', 'right');
  }

  function drawServe(station, state) {
    const urgent = state.orders.some((order) => order.patience < 10);
    context.fillStyle = urgent ? '#a34a3f' : PALETTE.serve;
    roundRect(station.x, station.y, station.w, station.h, 10);
    context.fill();
    context.fillStyle = '#5d8a4e';
    roundRect(station.x + 8, station.y + 8, station.w - 16, 54, 8);
    context.fill();
    text('JENDELA SAJI', station.x + station.w / 2, station.y + 42, 20, '#fff3e2', 'center');
    // A service bell on the counter.
    context.fillStyle = '#ffd34d';
    context.beginPath();
    context.arc(station.x + station.w / 2, station.y + 110, 22, Math.PI, 0);
    context.fill();
    context.fillRect(station.x + station.w / 2 - 26, station.y + 108, 52, 6);
    context.fillStyle = '#e8a90c';
    context.beginPath();
    context.arc(station.x + station.w / 2, station.y + 84, 5, 0, Math.PI * 2);
    context.fill();
    text('Sajikan hidangan', station.x + station.w / 2, station.y + station.h - 16, 14, '#e8f2e2', 'center');
  }

  function drawTrash(station) {
    context.fillStyle = PALETTE.trash;
    roundRect(station.x, station.y, station.w, station.h, 10);
    context.fill();
    context.fillStyle = '#3f434e';
    roundRect(station.x + 34, station.y + 14, station.w - 68, station.h - 28, 6);
    context.fill();
    text('Sampah', station.x + station.w / 2, station.y + station.h - 12, 16, '#c9ccd4', 'center');
  }

  function drawStations(state, time) {
    for (const station of STATIONS) {
      if (station.kind === 'crate') drawCrate(station, time);
      else if (station.kind === 'board') drawBoard(station, state);
      else if (station.kind === 'grill') drawGrill(station, state, time);
      else if (station.kind === 'assembly') drawAssembly(station, state);
      else if (station.kind === 'serve') drawServe(station, state);
      else if (station.kind === 'trash') drawTrash(station);
    }
  }

  function drawChef(state, time) {
    const chef = state.chef;
    const bob = chef.chopping ? Math.sin(time * 24) * 2 : Math.sin(time * 3) * 1.5;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(chef.x, chef.y + 20, 20, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Body with an apron.
    context.fillStyle = PALETTE.apron;
    context.beginPath();
    context.arc(chef.x, chef.y + 2 + bob * 0.3, 19, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f5efe2';
    roundRect(chef.x - 12, chef.y - 6 + bob * 0.3, 24, 18, 5);
    context.fill();
    // Head and chef's hat.
    context.fillStyle = PALETTE.chef;
    context.beginPath();
    context.arc(chef.x, chef.y - 16 + bob * 0.3, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.chefHat;
    roundRect(chef.x - 14, chef.y - 32 + bob * 0.3, 28, 10, 5);
    context.fill();
    context.beginPath();
    context.arc(chef.x - 7, chef.y - 32 + bob * 0.3, 7, 0, Math.PI * 2);
    context.arc(chef.x + 7, chef.y - 32 + bob * 0.3, 7, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2b1d17';
    const look = chef.facing * 3;
    context.beginPath();
    context.arc(chef.x - 5 + look, chef.y - 17 + bob * 0.3, 1.8, 0, Math.PI * 2);
    context.arc(chef.x + 5 + look, chef.y - 17 + bob * 0.3, 1.8, 0, Math.PI * 2);
    context.fill();
    // The thing in hand, held up high.
    if (chef.holding !== null) {
      drawIngredient(chef.holding, chef.x, chef.y - 46 + bob * 0.3, 34);
    }
    // Chopping progress ring.
    if (chef.chopping) {
      const progress = chef.chopProgress / 1.2;
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(chef.x, chef.y - 46, 24, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = PALETTE.accent;
      context.beginPath();
      context.arc(chef.x, chef.y - 46, 24, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawFloats(state) {
    for (const float of state.floats) {
      context.globalAlpha = Math.max(0, 1 - float.life / float.maxLife);
      text(float.text, float.x, float.y, 26, float.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  function drawOrderTicket(order, x, y, time) {
    const urgent = order.patience < 10;
    const pulse = urgent ? 0.5 + 0.5 * Math.sin(time * 8) : 0;
    context.fillStyle = urgent ? `rgb(${120 + Math.round(pulse * 90)},58,48)` : PALETTE.panel;
    roundRect(x, y, 248, 88, 10);
    context.fill();
    context.strokeStyle = urgent ? PALETTE.danger : PALETTE.panelEdge;
    context.lineWidth = urgent ? 3 : 1.5;
    roundRect(x, y, 248, 88, 10);
    context.stroke();
    text(order.recipe.name, x + 12, y + 24, 19, PALETTE.text, 'left');
    text(`Rp${order.recipe.price}`, x + 236, y + 24, 17, PALETTE.coin, 'right');
    let iconX = x + 28;
    for (const item of order.recipe.needs) {
      drawIngredient(item, iconX, y + 52, 30);
      iconX += 36;
    }
    const ratio = Math.max(0, order.patience / order.maxPatience);
    context.fillStyle = '#1b120e';
    roundRect(x + 12, y + 76, 224, 6, 3);
    context.fill();
    context.fillStyle = ratio > 0.5 ? PALETTE.ok : ratio > 0.25 ? PALETTE.accent : PALETTE.danger;
    roundRect(x + 12, y + 76, 224 * ratio, 6, 3);
    context.fill();
  }

  function drawHud(state, time) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, 104);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, 100, FIELD.width, 4);
    text('PESANAN', 16, 20, 15, PALETTE.muted, 'left');
    for (let index = 0; index < ORDER.maxActive; index += 1) {
      const order = state.orders[index];
      if (order !== undefined) drawOrderTicket(order, 16 + index * 258, 8, time);
      else {
        context.fillStyle = 'rgba(255,255,255,0.05)';
        roundRect(16 + index * 258, 8, 248, 88, 10);
        context.fill();
        text('— menunggu pesanan —', 16 + index * 258 + 124, 56, 15, 'rgba(255,255,255,0.25)', 'center');
      }
    }
    const timerX = 800;
    const low = state.timeLeft < 30;
    text('SHIFT', timerX, 24, 15, PALETTE.muted, 'left');
    text(formatTime(state.timeLeft), timerX, 62, 40, low ? PALETTE.danger : PALETTE.text, 'left');
    context.fillStyle = '#1b120e';
    roundRect(timerX, 72, 180, 8, 4);
    context.fill();
    context.fillStyle = low ? PALETTE.danger : PALETTE.accent;
    roundRect(timerX, 72, 180 * (state.timeLeft / SHIFT_SECONDS), 8, 4);
    context.fill();
    text(scoreLabel(state.score), 1000, 36, 26, PALETTE.text, 'left');
    text(coinsLabel(state.coins), 1000, 66, 20, PALETTE.coin, 'left');
    text(state.combo > 1 ? comboLabel(state.combo) : '', 1000, 92, 18, PALETTE.accent, 'left');
    text('Dapur Senja', 1264, 36, 20, PALETTE.accent, 'right');
  }

  /** The one-line hint under the chef: what E does at the station in reach. */
  function hintText(state, near) {
    if (near === null) return '';
    const chef = state.chef;
    if (near.kind === 'crate') return chef.holding === null ? `E: Ambil ${ITEMS[near.item].label}` : 'Tangan penuh';
    if (near.kind === 'board') {
      if (chef.holding !== null && ITEMS[chef.holding].chop) return 'Tahan E: Potong';
      return 'Bawa sayur ke sini untuk dipotong';
    }
    if (near.kind === 'grill') {
      if (chef.holding === 'patty') return 'E: Letakkan daging di panggangan';
      if (chef.holding === null) {
        const ready = state.grill.some((slot) => slot.item !== null && slot.t >= 6);
        return ready ? 'E: Ambil daging' : 'Daging sedang dipanggang…';
      }
      return '';
    }
    if (near.kind === 'assembly') {
      if (chef.holding !== null) return state.plate.length < 5 ? 'E: Letakkan di piring' : 'Piring penuh';
      return state.plate.length > 0 ? 'E: Ambil kembali bahan' : 'Rakit hidangan di piring ini';
    }
    if (near.kind === 'serve') {
      if (state.plate.length === 0) return 'Rakit dulu hidangannya';
      return 'E: Sajikan hidangan';
    }
    if (near.kind === 'trash') return chef.holding !== null || state.plate.length > 0 ? 'E: Buang' : '';
    return '';
  }

  function drawHint(state, near) {
    const hint = hintText(state, near);
    if (hint === '') return;
    const width = hint.length * 9.5 + 28;
    const x = Math.min(Math.max(20, state.chef.x - width / 2), FIELD.width - width - 20);
    const y = state.chef.y + 44;
    context.fillStyle = 'rgba(27,18,14,0.85)';
    roundRect(x, y, width, 28, 14);
    context.fill();
    text(hint, x + width / 2, y + 19, 16, PALETTE.text, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20,12,9,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.coin, 'center');
  }

  const TITLE_LINES = [
    'Masak pesanan sebelum pelanggan kehabisan sabar.',
    'Ambil bahan dari peti · potong di talenan · panggang daging',
    'rakit di piring · sajikan lewat jendela saji.',
    'WASD / panah untuk bergerak, E untuk memakai, klik juga bisa.',
    '',
  ];
  const PAUSED_LINES = ['Dapur menunggu. Pesanan tidak ke mana-mana.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the kitchen, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, near, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawFloor();
    drawStations(state, time);
    drawChef(state, time);
    drawParticles(state);
    drawFloats(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('DAPUR SENJA', TITLE_LINES, 'Tekan Spasi atau klik untuk mulai memasak');
      return;
    }
    drawHud(state, time);
    if (screen === SCREEN_PLAY) drawHint(state, near);
    else if (screen === SCREEN_PAUSED) drawPanel('Jeda', PAUSED_LINES, 'Tekan P untuk lanjut memasak');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = servedLabel(state.served);
      OVER_LINES[2] = bestLabel(best);
      drawPanel('Shift Selesai!', OVER_LINES, 'Tekan Spasi atau klik untuk masak lagi');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert client (CSS) coordinates to playfield coordinates. */
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) / rect.width * FIELD.width,
        y: (clientY - rect.top) / rect.height * FIELD.height,
      };
    },
  };
}
