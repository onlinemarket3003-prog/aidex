import { describe, expect, it } from "vitest";

import { COLLIDERS, ISLAND, ROOM_BOX, START } from "@/game/sim/layout";
import { CART_RADIUS, cartCenter, loadTrolley, stepWithCart } from "@/game/sim/trolley";

describe("g‘ildirakli savat", () => {
  it("olingan va sotuvchi olib kelgan mahsulot savat ichida turadi", () => {
    const first = loadTrolley([], [{ id: "apple", quantity: 2 }]);
    const next = loadTrolley(first, [
      { id: "apple", quantity: 2 },
      { id: "bread", quantity: 1 },
    ]);
    expect(next.map((item) => item.id)).toEqual(["apple", "apple", "bread"]);
    expect(loadTrolley(next, [{ id: "bread", quantity: 1 }]).map((item) => item.id)).toEqual([
      "bread",
    ]);
  });

  it("siz bilan yuradi va rastaning ichiga kirib ketmaydi", () => {
    let at: { x: number; z: number } = START;
    for (let i = 0; i < 200; i++) at = stepWithCart(at, { x: 0, z: -0.1 }, 0, COLLIDERS, ROOM_BOX);
    const cart = cartCenter(at, 0);
    expect(cart.z).toBeGreaterThanOrEqual(ISLAND.z + ISLAND.depth / 2 + CART_RADIUS - 0.001);
    expect(at.z).toBeGreaterThan(cart.z);
  });
});
