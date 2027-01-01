import type { CartLine } from "./cart";
import type { ProductId } from "./catalog";
import { step, type Box, type Point } from "./movement";

/** G‘ildirakli savat markazi o‘yinchidan shuncha oldinda turadi. */
export const CART_AHEAD = 1.05;
export const CART_RADIUS = 0.36;
/** Joy juda tor bo‘lsa, savat o‘yinchiga shungacha yaqinlashadi. */
const CART_MIN = 0.6;

export function cartCenter(player: Point, yaw: number, ahead = CART_AHEAD): Point {
  return { x: player.x - Math.sin(yaw) * ahead, z: player.z - Math.cos(yaw) * ahead };
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Savat devor yoki rastaga kirib qolsa, qancha surish kerakligi. */
function cartPush(center: Point, player: Point, boxes: readonly Box[], room: Box): Point {
  let x = clamp(center.x, room.minX + CART_RADIUS, room.maxX - CART_RADIUS) - center.x;
  let z = clamp(center.z, room.minZ + CART_RADIUS, room.maxZ - CART_RADIUS) - center.z;
  for (const b of boxes) {
    const dx = center.x - clamp(center.x, b.minX, b.maxX);
    const dz = center.z - clamp(center.z, b.minZ, b.maxZ);
    const distance = Math.hypot(dx, dz);
    if (distance >= CART_RADIUS) continue;
    if (distance > 1e-6) {
      x += (dx / distance) * (CART_RADIUS - distance);
      z += (dz / distance) * (CART_RADIUS - distance);
    } else if (player.x < b.minX) x += b.minX - CART_RADIUS - center.x;
    // Markaz ichkarida: o‘yinchi turgan tomonga chiqariladi.
    else if (player.x > b.maxX) x += b.maxX + CART_RADIUS - center.x;
    else if (player.z < b.minZ) z += b.minZ - CART_RADIUS - center.z;
    else z += b.maxZ + CART_RADIUS - center.z;
  }
  return { x, z };
}

/** O‘yinchi savat bilan birga yuradi va buriladi. */
export function stepWithCart(
  from: Point,
  delta: Point,
  yaw: number,
  boxes: readonly Box[],
  room: Box,
): Point {
  let at = step(from, delta, boxes, room);
  // Burchakda ikkita to‘siq bo‘lishi mumkin, shuning uchun ikki marta tekshiriladi.
  for (let i = 0; i < 2; i++) {
    const push = cartPush(cartCenter(at, yaw), at, boxes, room);
    if (!push.x && !push.z) break;
    at = step(at, push, boxes, room);
  }
  return at;
}

/** Savat chiziladigan joy: sig‘masa, o‘yinchiga yaqinroq tortiladi. */
export function cartSpot(player: Point, yaw: number, boxes: readonly Box[], room: Box): Point {
  for (let ahead = CART_AHEAD; ahead > CART_MIN; ahead -= 0.05) {
    const center = cartCenter(player, yaw, ahead);
    const push = cartPush(center, player, boxes, room);
    if (Math.hypot(push.x, push.z) < 0.01) return center;
  }
  return cartCenter(player, yaw, CART_MIN);
}

/** Savat ichidagi bitta dona; `n` — shu mahsulotning nechanchisi. */
export type TrolleyItem = { id: ProductId; n: number };

/** Savat tarkibini yangilaydi: borlari joyida qoladi, yangilari ustiga tushadi. */
export function loadTrolley(previous: TrolleyItem[], cart: CartLine[]): TrolleyItem[] {
  const wanted = new Map(cart.map((line) => [line.id, line.quantity]));
  const items = previous.filter((item) => item.n < (wanted.get(item.id) ?? 0));
  for (const line of cart) {
    const have = items.filter((item) => item.id === line.id).length;
    for (let n = have; n < line.quantity; n++) items.push({ id: line.id, n });
  }
  return items;
}
