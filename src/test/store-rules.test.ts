import { describe, expect, it } from "vitest";

import { addToCart, cartTotal, type CartLine } from "@/game/sim/cart";
import { paymentLabel, validateDeliveryDetails } from "@/game/sim/checkout";
import {
  COLLIDERS,
  ISLAND,
  ROOM_BOX,
  SHELF,
  SHELF_CLEAR_HEIGHT,
  SHELF_LEVEL_COUNT,
  START,
  placements,
} from "@/game/sim/layout";
import { moveVector, step } from "@/game/sim/movement";
import {
  filterRemainingPlacements,
  restoreProductSlot,
  restoreSlotsForCart,
  takeProductSlot,
  takenKeySet,
} from "@/game/sim/stock";
import { EMPTY_ADMIN_STATE } from "@/game/sim/admin";

describe("do‘kon qoidalari", () => {
  it("bir mahsulot qayta tanlansa, savatdagi soni oshadi", () => {
    const cart = addToCart(addToCart([], "apple"), "apple");
    expect(cart).toEqual([{ id: "apple", quantity: 2 }]);
  });

  it("jami summa narx va songa qarab hisoblanadi", () => {
    const cart: CartLine[] = [
      { id: "apple", quantity: 2 },
      { id: "bread", quantity: 1 },
    ];
    expect(cartTotal(cart)).toBe(2 * 18000 + 6000);
  });

  it("oldinga yurish kamera qaragan tomonga olib boradi", () => {
    const turnedLeft = moveVector(1, 0, Math.PI / 2);
    expect(turnedLeft.x).toBeCloseTo(-1);
    expect(turnedLeft.z).toBeCloseTo(0);
  });

  it("xaridor rastadan o‘tib ketolmaydi", () => {
    let at = { x: ISLAND.x, z: START.z };
    for (let i = 0; i < 200; i++) at = step(at, { x: 0, z: -0.1 }, COLLIDERS, ROOM_BOX);
    expect(at.z).toBeGreaterThan(ISLAND.z + ISLAND.depth / 2);
  });

  it("har bir mahsulot do‘konda ko‘rinadi", () => {
    for (const spots of Object.values(placements())) expect(spots.length).toBeGreaterThan(0);
  });

  it("har bir javon 10 polkali, kattaroq va shiftdan pastda joylashadi", () => {
    expect(SHELF_LEVEL_COUNT).toBe(10);
    expect(SHELF.levels).toHaveLength(10);
    expect(SHELF.height).toBeGreaterThan(2.15);
    expect(SHELF.height).toBeLessThan(3.5);
    expect(SHELF_CLEAR_HEIGHT).toBeGreaterThan(0.2);
    const topShelf = SHELF.levels[SHELF.levels.length - 1] ?? 0;
    expect(topShelf + SHELF.board / 2).toBeLessThan(SHELF.height - SHELF.board);
  });

  it("mahsulot javondan olinganda kamayadi va savatdan qaytarilganda tiklanadi", () => {
    const initialMilk = placements().milk;
    const targetKey = initialMilk[0]?.key;
    expect(targetKey).toBeTruthy();

    const first = takeProductSlot([], "milk", EMPTY_ADMIN_STATE, { key: targetKey });
    expect(first.picked?.key).toBe(targetKey);

    const remainingAfterPick = filterRemainingPlacements(initialMilk, takenKeySet(first.next));
    expect(remainingAfterPick).toHaveLength(initialMilk.length - 1);
    expect(remainingAfterPick.some((s) => s.key === targetKey)).toBe(false);

    const second = takeProductSlot(first.next, "milk", EMPTY_ADMIN_STATE);
    expect(second.picked).not.toBeNull();
    expect(filterRemainingPlacements(initialMilk, takenKeySet(second.next))).toHaveLength(
      initialMilk.length - 2,
    );

    const afterRemoveOne = restoreProductSlot(second.next, "milk");
    expect(filterRemainingPlacements(initialMilk, takenKeySet(afterRemoveOne))).toHaveLength(
      initialMilk.length - 1,
    );

    const afterClear = restoreSlotsForCart(afterRemoveOne, [{ id: "milk", quantity: 1 }]);
    expect(afterClear).toHaveLength(0);
  });

  it("buyurtma ma’lumotlari tekshiriladi", () => {
    const emptyErrors = validateDeliveryDetails({
      name: "",
      phone: "123",
      address: "",
      payment: "cash",
    });
    expect(emptyErrors.name).toBeTruthy();
    expect(emptyErrors.phone).toBeTruthy();
    expect(emptyErrors.address).toBeTruthy();

    const validErrors = validateDeliveryDetails({
      name: "Aziz",
      phone: "+998 90 123 45 67",
      address: "Toshkent, Chilonzor 5",
      payment: "card",
    });
    expect(validErrors).toEqual({});
    expect(paymentLabel("card")).toBe("Karta");
    expect(paymentLabel("cash")).toBe("Naqd");
  });
});
