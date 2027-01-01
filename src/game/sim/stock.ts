import type { AdminState, LooseProduct } from "./admin";
import { computeAdminProductPlacements, isBuiltinProductId } from "./admin";
import { backWallProductSpots, isShowcaseProductId, placements, type Placement } from "./layout";

export type PickedSlot = {
  productId: string;
  key: string;
  looseId?: string;
};

/** Mahsulot bo‘yicha do‘kondagi barcha mavjud slot kalitlarini yig‘adi. */
export function availableSlotsForProduct(
  productId: string,
  admin: AdminState,
  takenKeys: ReadonlySet<string>,
): { key: string; looseId?: string }[] {
  const result: { key: string; looseId?: string }[] = [];

  if (isBuiltinProductId(productId)) {
    const builtin =
      placements(admin.shelfOverrides, admin.builtinFixtureOverrides)[productId] ?? [];
    for (const spot of builtin) {
      if (spot.key && !takenKeys.has(spot.key)) result.push({ key: spot.key });
    }
  }

  if (isShowcaseProductId(productId)) {
    const showcase = backWallProductSpots()[productId] ?? [];
    for (const spot of showcase) {
      if (!takenKeys.has(spot.key)) result.push({ key: spot.key });
    }
  }

  const adminSpots = computeAdminProductPlacements(admin)[productId] ?? [];
  for (const spot of adminSpots) {
    if (spot.key && !takenKeys.has(spot.key)) result.push({ key: spot.key });
  }

  for (const lp of admin.looseProducts) {
    if (lp.productId !== productId) continue;
    const key = looseSlotKey(lp.id);
    if (!takenKeys.has(key)) result.push({ key, looseId: lp.id });
  }

  return result;
}

export function looseSlotKey(looseId: string): string {
  return `loose:${looseId}`;
}

export function takenKeySet(slots: readonly PickedSlot[]): Set<string> {
  return new Set(slots.map((s) => s.key));
}

export function takenLooseIdSet(slots: readonly PickedSlot[]): Set<string> {
  const set = new Set<string>();
  for (const s of slots) {
    if (s.looseId) set.add(s.looseId);
  }
  return set;
}

/** Olingan slotni ro‘yxatga qo‘shadi; agar aniq slot berilmagan bo‘lsa, birinchi bo‘sh slotni oladi. */
export function takeProductSlot(
  slots: readonly PickedSlot[],
  productId: string,
  admin: AdminState,
  preferred?: { key?: string; looseId?: string },
): { next: PickedSlot[]; picked: PickedSlot | null } {
  const taken = takenKeySet(slots);

  if (preferred?.looseId) {
    const key = looseSlotKey(preferred.looseId);
    if (!taken.has(key)) {
      const picked: PickedSlot = { productId, key, looseId: preferred.looseId };
      return { next: [...slots, picked], picked };
    }
  }

  if (preferred?.key && !taken.has(preferred.key)) {
    const picked: PickedSlot = { productId, key: preferred.key };
    return { next: [...slots, picked], picked };
  }

  const available = availableSlotsForProduct(productId, admin, taken);
  const first = available[0];
  if (!first) return { next: [...slots], picked: null };
  const picked: PickedSlot = first.looseId
    ? { productId, key: first.key, looseId: first.looseId }
    : { productId, key: first.key };
  return { next: [...slots, picked], picked };
}

/** Savatdan 1 dona mahsulot olib tashlanganda oxirgi olingan slotni javonga qaytaradi. */
export function restoreProductSlot(slots: readonly PickedSlot[], productId: string): PickedSlot[] {
  for (let i = slots.length - 1; i >= 0; i--) {
    if (slots[i]?.productId === productId) {
      return [...slots.slice(0, i), ...slots.slice(i + 1)];
    }
  }
  return [...slots];
}

/** Savat tozalanganda savatda turgan barcha mahsulotlarni javonga qaytaradi. */
export function restoreSlotsForCart(
  slots: readonly PickedSlot[],
  cart: readonly { id: string; quantity: number }[],
): PickedSlot[] {
  let next = [...slots];
  for (const line of cart) {
    for (let i = 0; i < line.quantity; i++) {
      next = restoreProductSlot(next, line.id);
    }
  }
  return next;
}

/** Chizish uchun faqat hali olinmagan slotlarni qoldiradi. */
export function filterRemainingPlacements(
  spots: readonly Placement[],
  takenKeys: ReadonlySet<string>,
): Placement[] {
  if (takenKeys.size === 0) return spots as Placement[];
  return spots.filter((spot) => !spot.key || !takenKeys.has(spot.key));
}

export function filterRemainingLooseProducts(
  items: readonly LooseProduct[],
  takenLooseIds: ReadonlySet<string>,
): LooseProduct[] {
  if (takenLooseIds.size === 0) return items as LooseProduct[];
  return items.filter((item) => !takenLooseIds.has(item.id));
}
