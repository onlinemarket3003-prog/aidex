export type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
export type Point = { x: number; z: number };

export const PLAYER_RADIUS = 0.35;

/** Kamera qarashiga nisbatan harakat yo‘nalishi (uzunligi 1 dan oshmaydi). */
export function moveVector(forward: number, strafe: number, yaw: number): Point {
  const length = Math.hypot(forward, strafe);
  const scale = length > 1 ? 1 / length : 1;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return {
    x: (-sin * forward + cos * strafe) * scale,
    z: (-cos * forward - sin * strafe) * scale,
  };
}

function blocked(x: number, z: number, boxes: readonly Box[]): boolean {
  return boxes.some(
    (b) =>
      x > b.minX - PLAYER_RADIUS &&
      x < b.maxX + PLAYER_RADIUS &&
      z > b.minZ - PLAYER_RADIUS &&
      z < b.maxZ + PLAYER_RADIUS,
  );
}

/** Har bir o‘q alohida tekshiriladi, shuning uchun o‘yinchi to‘siq bo‘ylab sirpanadi. */
export function step(from: Point, delta: Point, boxes: readonly Box[], room: Box): Point {
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  let { x, z } = from;
  const nx = clamp(x + delta.x, room.minX + PLAYER_RADIUS, room.maxX - PLAYER_RADIUS);
  if (!blocked(nx, z, boxes)) x = nx;
  const nz = clamp(z + delta.z, room.minZ + PLAYER_RADIUS, room.maxZ - PLAYER_RADIUS);
  if (!blocked(x, nz, boxes)) z = nz;
  return { x, z };
}
