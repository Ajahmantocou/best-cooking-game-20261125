// Route finding only: a coarse grid over the kitchen floor, with every station grown by the
// chef's radius, so a walk from one side of a counter to the other goes around it instead of
// pushing into it. Breadth-first search on a 40 by 23 grid is far cheaper than a stuck chef.

import { CHEF, FIELD, STATIONS } from './config.js';

const CELL = 32;
const COLS = Math.ceil(FIELD.width / CELL);
const ROWS = Math.ceil(FIELD.height / CELL);
/** The floor the chef's centre may stand on: inside the walls, below the order board. */
const FLOOR = { x0: 182, x1: 1098, y0: 122, y1: 702 };
/** How much a station's rectangle grows when it is marked blocked. */
const MARGIN = CHEF.radius + 6;

const blocked = new Uint8Array(COLS * ROWS);
for (let row = 0; row < ROWS; row += 1) {
  for (let col = 0; col < COLS; col += 1) {
    const x = col * CELL + CELL / 2;
    const y = row * CELL + CELL / 2;
    let blockedCell = x < FLOOR.x0 || x > FLOOR.x1 || y < FLOOR.y0 || y > FLOOR.y1;
    if (!blockedCell) {
      for (const station of STATIONS) {
        if (x > station.x - MARGIN && x < station.x + station.w + MARGIN &&
            y > station.y - MARGIN && y < station.y + station.h + MARGIN) {
          blockedCell = true;
          break;
        }
      }
    }
    blocked[row * COLS + col] = blockedCell ? 1 : 0;
  }
}

function cellOf(x, y) {
  return {
    col: Math.min(COLS - 1, Math.max(0, Math.floor(x / CELL))),
    row: Math.min(ROWS - 1, Math.max(0, Math.floor(y / CELL))),
  };
}

/** The nearest walkable cell to a point (the point itself when it is walkable). */
function nearestOpen(col, row) {
  if (!blocked[row * COLS + col]) return { col, row };
  for (let radius = 1; radius <= 6; radius += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const nextCol = col + dx;
        const nextRow = row + dy;
        if (nextCol < 0 || nextCol >= COLS || nextRow < 0 || nextRow >= ROWS) continue;
        if (!blocked[nextRow * COLS + nextCol]) return { col: nextCol, row: nextRow };
      }
    }
  }
  return { col, row };
}

/**
 * A walkable route from (fromX, fromY) to (toX, toY) as a list of points to walk through,
 * the destination last. An empty list means the two points are already next to each other.
 */
export function findPath(fromX, fromY, toX, toY) {
  const start = nearestOpen(cellOf(fromX, fromY).col, cellOf(fromX, fromY).row);
  const goal = nearestOpen(cellOf(toX, toY).col, cellOf(toX, toY).row);
  if (start.col === goal.col && start.row === goal.row) return [{ x: toX, y: toY }];
  const cameFrom = new Int32Array(COLS * ROWS).fill(-1);
  const queue = [start.row * COLS + start.col];
  cameFrom[start.row * COLS + start.col] = start.row * COLS + start.col;
  const goalIndex = goal.row * COLS + goal.col;
  let found = false;
  for (let head = 0; head < queue.length && !found; head += 1) {
    const current = queue[head];
    const col = current % COLS;
    const row = Math.floor(current / COLS);
    const neighbours = [
      [col + 1, row], [col - 1, row], [col, row + 1], [col, row - 1],
      [col + 1, row + 1], [col - 1, row - 1], [col + 1, row - 1], [col - 1, row + 1],
    ];
    for (const [nextCol, nextRow] of neighbours) {
      if (nextCol < 0 || nextCol >= COLS || nextRow < 0 || nextRow >= ROWS) continue;
      const next = nextRow * COLS + nextCol;
      if (blocked[next] || cameFrom[next] !== -1) continue;
      // A diagonal step must not cut the corner of a blocked cell.
      if (nextCol !== col && nextRow !== row &&
          (blocked[row * COLS + nextCol] || blocked[nextRow * COLS + col])) continue;
      cameFrom[next] = current;
      if (next === goalIndex) {
        found = true;
        break;
      }
      queue.push(next);
    }
  }
  if (!found && cameFrom[goalIndex] === -1) return [{ x: toX, y: toY }];
  const cells = [];
  let current = goalIndex;
  while (current !== start.row * COLS + start.col) {
    cells.push(current);
    current = cameFrom[current];
  }
  cells.reverse();
  const points = cells.map((index) => ({
    x: (index % COLS) * CELL + CELL / 2,
    y: Math.floor(index / COLS) * CELL + CELL / 2,
  }));
  points.push({ x: toX, y: toY });
  // Drop middle points on a straight line so the chef walks in long strides.
  const slim = [points[0]];
  for (let index = 1; index < points.length - 1; index += 1) {
    const prev = slim[slim.length - 1];
    const next = points[index + 1];
    const here = points[index];
    const cross = (here.x - prev.x) * (next.y - here.y) - (here.y - prev.y) * (next.x - here.x);
    if (cross !== 0) slim.push(here);
  }
  slim.push(points[points.length - 1]);
  return slim;
}
