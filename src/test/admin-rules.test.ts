import { describe, expect, it } from "vitest";

import {
  ADMIN_STORAGE_KEY,
  DEFAULT_STORE_SETS,
  DEFAULT_STORE_SIZE,
  DEFAULT_WALL_SIGNS,
  EMPTY_ADMIN_STATE,
  addToStoreCart,
  bannerColliders,
  boxesOverlap,
  builtinColliders,
  clampStorePosition,
  clampStoreSize,
  computeAdminProductPlacements,
  computeCustomShelfPlacements,
  customShelfCollider,
  dynamicColliders,
  emptyShelfLevels,
  formatShortPrice,
  getProductInfo,
  isPlacementClear,
  isSafeImageUrl,
  loadAdminState,
  normalizeShelfLevels,
  removeOneFromStoreCart,
  resolveBuiltinFixture,
  resolveShelfRailPrice,
  roomBoxForSize,
  shelfOverrideKey,
  snapCoord,
  spotInFrontOf,
  storeCartTotal,
  type AdminState,
  type CustomProduct,
} from "@/game/sim/admin";
import { backWallColliders, backWallProductSpots, placements, STAND } from "@/game/sim/layout";
import { restoreProductSlot, takeProductSlot } from "@/game/sim/stock";

const sampleProduct: CustomProduct = {
  id: "prod_cheese",
  name: "Pishloq",
  unit: "250 g",
  price: 25000,
  color: "#d99b26",
  imageUrl: "data:image/jpeg;base64,abc",
  shape: "box",
  createdAt: 1,
};

describe("admin qoidalari", () => {
  it("yangi mahsulot savatga qo‘shiladi va narxi hisoblanadi", () => {
    let cart = addToStoreCart([], "apple");
    cart = addToStoreCart(cart, sampleProduct.id);
    cart = addToStoreCart(cart, sampleProduct.id);
    expect(storeCartTotal(cart, [sampleProduct])).toBe(18000 + 2 * 25000);

    cart = removeOneFromStoreCart(cart, sampleProduct.id);
    expect(storeCartTotal(cart, [sampleProduct])).toBe(18000 + 25000);
  });

  it("xavfsiz rasm havolalari tekshiriladi", () => {
    expect(isSafeImageUrl("data:image/png;base64,xyz")).toBe(true);
    expect(isSafeImageUrl("https://example.com/a.jpg")).toBe(true);
    expect(isSafeImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeImageUrl("")).toBe(false);
  });

  it("qo‘shimcha javon va jihozlar to‘siq va joylashuv yaratadi", () => {
    const state: AdminState = {
      products: [sampleProduct],
      shelves: [
        {
          id: "s1",
          label: "Sutli",
          x: 0,
          z: 3,
          rot: 0,
          levels: normalizeShelfLevels([sampleProduct.id, "milk", sampleProduct.id]),
        },
      ],
      equipment: [
        {
          id: "e1",
          kind: "fridge",
          label: "Muzlatgich",
          x: -3,
          z: 4,
          rot: 0,
          color: "#2d3b38",
        },
      ],
      banners: [],
      looseProducts: [],
      shelfOverrides: {},
      priceOverrides: {},
      roomSize: DEFAULT_STORE_SIZE,
      staffMembers: [],
      wallSigns: DEFAULT_WALL_SIGNS,
      sets: DEFAULT_STORE_SETS,
    };

    expect(dynamicColliders(state)).toHaveLength(2);
    const spots = computeCustomShelfPlacements(state.shelves);
    expect((spots[sampleProduct.id] ?? []).length).toBeGreaterThan(0);
    expect((spots["milk"] ?? []).length).toBeGreaterThan(0);
  });

  it("bo‘sh javon mahsulotsiz yaratiladi", () => {
    const spots = computeCustomShelfPlacements([
      { id: "empty_1", label: "Bo‘sh", x: 0, z: 3, rot: 0, levels: emptyShelfLevels() },
    ]);
    expect(Object.keys(spots)).toHaveLength(0);
  });

  it("eski 3 polkali saqlangan javon 10 polkaga migratsiya qilinadi", () => {
    window.localStorage.setItem(
      ADMIN_STORAGE_KEY,
      JSON.stringify({
        shelves: [{ id: "legacy", label: "Eski", x: 1, z: 2, rot: 0, levels: ["milk", "", "tea"] }],
      }),
    );
    const loaded = loadAdminState();
    expect(loaded.shelves).toHaveLength(1);
    expect(loaded.shelves[0]?.levels).toHaveLength(10);
    expect(loaded.shelves[0]?.levels[0]).toBe("milk");
    expect(loaded.shelves[0]?.levels[2]).toBe("tea");
    window.localStorage.removeItem(ADMIN_STORAGE_KEY);
  });

  it("koordinatalar xona chegarasida qoladi", () => {
    expect(clampStorePosition(20, -20, 1)).toEqual({ x: 7, z: -7 });
    const front = spotInFrontOf({ x: 0, z: 6.4, yaw: 0 }, 2.4);
    expect(front.z).toBeCloseTo(4, 1);
  });

  it("do‘kon o‘lchami kengayganda yangi chegaralar ishlaydi", () => {
    expect(clampStoreSize({ halfW: 3, halfD: 50 })).toEqual({ halfW: 8, halfD: 20 });
    const bigBox = roomBoxForSize({ halfW: 14, halfD: 12 });
    expect(bigBox).toEqual({ minX: -14, maxX: 14, minZ: -12, maxZ: 12 });
    expect(isPlacementClear(customShelfCollider({ x: 11, z: 9, rot: 0 }), [])).toBe(false);
    expect(isPlacementClear(customShelfCollider({ x: 11, z: 9, rot: 0 }), [], bigBox)).toBe(true);
  });

  it("setka bo‘yicha tekislash va to‘siqlarni tekshirish ishlaydi", () => {
    expect(snapCoord(1.13)).toBe(1.25);
    expect(snapCoord(-0.61)).toBe(-0.5);
    const shelfA = customShelfCollider({ x: 0, z: 3, rot: 0 });
    const shelfB = customShelfCollider({ x: 0.4, z: 3, rot: 0 });
    const shelfFar = customShelfCollider({ x: 4, z: 4, rot: 0 });
    expect(isPlacementClear(shelfB, [shelfA])).toBe(false);
    expect(isPlacementClear(shelfFar, [shelfA])).toBe(true);
    expect(isPlacementClear(customShelfCollider({ x: 8, z: 0, rot: 0 }), [])).toBe(false);
  });

  it("standart javon qavatini almashtirish joylashuv yaratadi", () => {
    const state: AdminState = {
      products: [sampleProduct],
      shelves: [],
      equipment: [],
      banners: [],
      looseProducts: [],
      shelfOverrides: {
        [shelfOverrideKey(0, 9)]: sampleProduct.id,
      },
      priceOverrides: {},
      roomSize: DEFAULT_STORE_SIZE,
      staffMembers: [],
      wallSigns: DEFAULT_WALL_SIGNS,
      sets: DEFAULT_STORE_SETS,
    };
    const spots = computeAdminProductPlacements(state);
    expect((spots[sampleProduct.id] ?? []).length).toBeGreaterThan(0);
  });

  it("banner va aksiya arkasi to‘siqlari to‘g‘ri hisoblanadi", () => {
    expect(bannerColliders({ kind: "wall", x: 0, z: -7.9, rot: 0 })).toHaveLength(0);
    expect(bannerColliders({ kind: "hanging", x: 0, z: 0, rot: 0 })).toHaveLength(0);
    expect(bannerColliders({ kind: "garland", x: 0, z: 2, rot: 0 })).toHaveLength(0);
    expect(bannerColliders({ kind: "floor_stand", x: 1, z: 2, rot: 0 })).toHaveLength(1);
    const archBoxes = bannerColliders({ kind: "arch", x: 0, z: 4, rot: 0 });
    expect(archBoxes).toHaveLength(2);
    // Center of the arch stays walkable
    expect(archBoxes.some((b) => b.minX <= 0 && b.maxX >= 0)).toBe(false);
  });

  it("javon narxlari faqat egasi belgilaganda chiqadi va savatda ishlaydi", () => {
    expect(resolveShelfRailPrice("apple", [sampleProduct], {})).toBeNull();
    expect(resolveShelfRailPrice("apple", [sampleProduct], { apple: 14500 })).toBe(14500);
    expect(formatShortPrice(14500)).toBe("14 500");
    expect(resolveShelfRailPrice(sampleProduct.id, [sampleProduct], {})).toBe(25000);

    expect(getProductInfo("apple", [sampleProduct], { apple: 14500 })?.price).toBe(14500);
    const cart = addToStoreCart(addToStoreCart([], "apple"), sampleProduct.id);
    expect(storeCartTotal(cart, [sampleProduct], { apple: 14500 })).toBe(14500 + 25000);
  });

  it("avval o‘rnatilgan asosiy jihozni ko‘chirish va olib tashlash ishlaydi", () => {
    const moved = resolveBuiltinFixture("island", {
      island: { x: 2, z: 3, label: "Meva burchagi", color: "#334455" },
    });
    expect(moved.x).toBe(2);
    expect(moved.z).toBe(3);
    expect(moved.label).toBe("Meva burchagi");
    expect(moved.color).toBe("#334455");

    const allCount = builtinColliders({}).length;
    expect(builtinColliders({ island: { hidden: true } }).length).toBe(allCount - 1);

    const hiddenFruits = placements({}, { island: { hidden: true } });
    expect(hiddenFruits.apple).toHaveLength(0);
    expect(hiddenFruits.banana).toHaveLength(0);
    expect(hiddenFruits.grape).toHaveLength(0);
  });

  it("orqa devor javonlari to‘siqlari markaziy kitob stendiga tegmaydi", () => {
    const boxes = backWallColliders(8);
    expect(boxes).toHaveLength(4);
    const standBox = {
      minX: STAND.x - STAND.width / 2,
      maxX: STAND.x + STAND.width / 2,
      minZ: STAND.z - STAND.depth / 2,
      maxZ: STAND.z + STAND.depth / 2,
    };
    expect(boxes.some((b) => boxesOverlap(b, standBox))).toBe(false);
  });

  it("orqa devor mahsulotlari savatga tushadi, narxlanadi va javondan kamayadi", () => {
    const spots = backWallProductSpots();
    expect(spots.bw_detergent.length).toBe(36);
    expect(spots.bw_ramen_red.length).toBe(24);
    expect(resolveShelfRailPrice("bw_detergent", [], {})).toBeNull();
    expect(resolveShelfRailPrice("bw_detergent", [], { bw_detergent: 45000 })).toBe(45000);

    const info = getProductInfo("bw_detergent", [], { bw_detergent: 45000 });
    expect(info?.name).toBe("Kir yuvish kukuni");
    expect(info?.price).toBe(45000);

    const cart = addToStoreCart([], "bw_detergent");
    expect(storeCartTotal(cart, [], { bw_detergent: 45000 })).toBe(45000);

    const firstKey = spots.bw_detergent[0]!.key;
    const taken = takeProductSlot([], "bw_detergent", EMPTY_ADMIN_STATE, { key: firstKey });
    expect(taken.picked?.key).toBe(firstKey);
    expect(taken.next).toHaveLength(1);

    const restored = restoreProductSlot(taken.next, "bw_detergent");
    expect(restored).toHaveLength(0);
  });
});
