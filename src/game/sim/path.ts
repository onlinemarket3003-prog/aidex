import { COLLIDERS, ROOM_BOX } from "./layout";
import type { Point } from "./movement";

const CELL = 0.25;
const MARGIN = 0.3;
const COLS = Math.round((ROOM_BOX.maxX - ROOM_BOX.minX) / CELL) + 1;
const ROWS = Math.round((ROOM_BOX.maxZ - ROOM_BOX.minZ) / CELL) + 1;

export function isFree(p: Point): boolean {
  if (p.x < ROOM_BOX.minX + MARGIN || p.x > ROOM_BOX.maxX - MARGIN) return false;
  if (p.z < ROOM_BOX.minZ + MARGIN || p.z > ROOM_BOX.maxZ - MARGIN) return false;
  return !COLLIDERS.some(
    (b) =>
      p.x > b.minX - MARGIN &&
      p.x < b.maxX + MARGIN &&
      p.z > b.minZ - MARGIN &&
      p.z < b.maxZ + MARGIN,
  );
}

const toPoint = (i: number): Point => ({
  x: ROOM_BOX.minX + (i % COLS) * CELL,
  z: ROOM_BOX.minZ + Math.floor(i / COLS) * CELL,
});

const FREE = Array.from({ length: COLS * ROWS }, (_, i) => isFree(toPoint(i)));

function nearestCell(p: Point): number {
  let best = 0;
  let bestDistance = Infinity;
  FREE.forEach((free, i) => {
    if (!free) return;
    const c = toPoint(i);
    const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
    if (d < bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}

function clearLine(a: Point, b: Point): boolean {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!isFree({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
  }
  return true;
}

/** To‘siqlarni aylanib o‘tadigan yo‘l (A*). Birinchi nuqta boshlanish nuqtasi emas. */
export function findPath(from: Point, to: Point): Point[] {
  const start = nearestCell(from);
  const goal = nearestCell(to);
  const target = toPoint(goal);
  const cost = new Map<number, number>([[start, 0]]);
  const parent = new Map<number, number>();
  const open = new Map<number, number>([[start, 0]]);

  while (open.size) {
    let current = -1;
    let lowest = Infinity;
    for (const [node, score] of open) {
      if (score < lowest) {
        current = node;
        lowest = score;
      }
    }
    if (current === goal) break;
    open.delete(current);
    const cx = current % COLS;
    const cz = Math.floor(current / COLS);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const x = cx + dx;
        const z = cz + dz;
        if ((!dx && !dz) || x < 0 || z < 0 || x >= COLS || z >= ROWS) continue;
        const next = z * COLS + x;
        if (!FREE[next]) continue;
        const g = (cost.get(current) ?? 0) + Math.hypot(dx, dz);
        if (g >= (cost.get(next) ?? Infinity)) continue;
        cost.set(next, g);
        parent.set(next, current);
        const p = toPoint(next);
        open.set(next, g + Math.hypot(target.x - p.x, target.z - p.z) / CELL);
      }
    }
  }

  const cells: Point[] = [];
  for (let node: number | undefined = goal; node !== undefined; node = parent.get(node)) {
    cells.unshift(toPoint(node));
  }

  // Ortiqcha burilishlarni olib tashlaydi.
  const path: Point[] = [];
  let anchor = cells[0] ?? from;
  for (let i = 1; i < cells.length; i++) {
    const next = cells[i + 1];
    const here = cells[i];
    if (!here) continue;
    if (next && clearLine(anchor, next)) continue;
    path.push(here);
    anchor = here;
  }
  return path;
}

/** Yo‘l bo‘ylab `distance` metr yuradi; o‘tilgan nuqtalar ro‘yxatdan chiqariladi. */
export function follow(from: Point, path: Point[], distance: number): Point {
  let { x, z } = from;
  let left = distance;
  while (left > 0 && path[0]) {
    const [next] = path;
    const d = Math.hypot(next.x - x, next.z - z);
    if (d <= left) {
      x = next.x;
      z = next.z;
      left -= d;
      path.shift();
    } else {
      x += ((next.x - x) / d) * left;
      z += ((next.z - z) / d) * left;
      left = 0;
    }
  }
  return { x, z };
}

/** Obyekt `from` nuqtadan `to` ga qarashi uchun burilish burchagi (yuz +z tomonda). */
export function facing(from: Point, to: Point): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}
