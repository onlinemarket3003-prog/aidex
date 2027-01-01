import { PRODUCTS, type ProductId } from "./catalog";
import {
  COUNTER,
  ISLAND,
  PLANTS,
  ROOM,
  ROOM_BOX,
  SHELF,
  SHELF_LEVEL_COUNT,
  SHELVES,
  STAND,
  backWallColliders,
  getShowcaseProduct,
  isShowcaseProductId,
  shelfItemScaleForBuiltin,
  shelfItemSpacing,
  shelfScaleForHeight,
  type Placement,
} from "./layout";
import type { Box } from "./movement";

export type ProductShape = "box" | "bottle" | "jar";

export type CustomProduct = {
  id: string;
  name: string;
  unit: string;
  /** So‘m */
  price: number;
  color: string;
  imageUrl: string | null;
  shape: ProductShape;
  promoBadge?: string;
  createdAt: number;
};

export type StaffRole = "Sotuvchi" | "Maslahatchi" | "Bosh sotuvchi" | "Kassir";

export type CustomStaffMember = {
  id: string;
  name: string;
  role: StaffRole;
  shirt: string;
  apron: string;
  skin: string;
  hair: string;
  longHair: boolean;
};

export type WallSignId =
  "main" | "dairy" | "bakery" | "breakfast" | "sweets" | "fruits" | "books" | "checkout";

export type WallSignConfig = {
  title: string;
  subtitle: string;
  color: string;
};

export type StoreWallSigns = Record<WallSignId, WallSignConfig>;

export type StoreSet = {
  id: string;
  name: string;
  items: string;
  price: number;
  oldPrice?: number;
};

export type CustomShelf = {
  id: string;
  label: string;
  x: number;
  z: number;
  rot: number;
  /** pastdan yuqoriga (10 ta polka): built-in ProductId yoki custom product id */
  levels: string[];
};

export type LooseProduct = {
  id: string;
  productId: string;
  x: number;
  y: number;
  z: number;
  rot: number;
};

export type EquipmentKind =
  | "fridge"
  | "plant"
  | "table"
  | "chair"
  | "bench"
  | "lamp"
  | "stand"
  | "basket_rack"
  | "balloons"
  | "chalkboard"
  | "flower_box";

export type StoreEquipment = {
  id: string;
  kind: EquipmentKind;
  label: string;
  x: number;
  z: number;
  rot: number;
  color: string;
};

export type BannerKind = "wall" | "hanging" | "floor_stand" | "arch" | "garland";

export type StoreBanner = {
  id: string;
  kind: BannerKind;
  title: string;
  subtitle: string;
  badge: string;
  color: string;
  imageUrl: string | null;
  x: number;
  y: number;
  z: number;
  rot: number;
};

/** Built-in shelf overrides keyed by `${shelfIndex}:${levelIndex}` -> productId */
export type BuiltinShelfOverrides = Record<string, string>;

export type StoreSize = {
  halfW: number;
  halfD: number;
};

export type BuiltinFixtureKind = "shelf" | "island" | "stand" | "counter" | "plant";

export type BuiltinFixtureId =
  | "island"
  | "stand"
  | "counter"
  | "plant_0"
  | "plant_1"
  | "plant_2"
  | "plant_3"
  | "shelf_0"
  | "shelf_1"
  | "shelf_2"
  | "shelf_3"
  | "shelf_4"
  | "shelf_5"
  | "shelf_6"
  | "shelf_7";

export type BuiltinFixtureOverride = {
  x?: number;
  z?: number;
  rot?: number;
  color?: string;
  label?: string;
  hidden?: boolean;
};

export type BuiltinFixtureMeta = {
  id: BuiltinFixtureId;
  name: string;
  kind: BuiltinFixtureKind;
  defaultX: number;
  defaultZ: number;
  defaultRot: number;
  width: number;
  depth: number;
  defaultColor: string;
};

export const BUILTIN_FIXTURES: BuiltinFixtureMeta[] = [
  ...SHELVES.map((s, i): BuiltinFixtureMeta => ({
    id: `shelf_${i}` as BuiltinFixtureId,
    name: `Asosiy javon ${i + 1}`,
    kind: "shelf",
    defaultX: s.x,
    defaultZ: s.z,
    defaultRot: s.rot,
    width: SHELF.width,
    depth: SHELF.depth,
    defaultColor: "#252a32",
  })),
  {
    id: "island",
    name: "Meva oroli",
    kind: "island",
    defaultX: ISLAND.x,
    defaultZ: ISLAND.z,
    defaultRot: 0,
    width: ISLAND.width,
    depth: ISLAND.depth,
    defaultColor: "#5c4632",
  },
  {
    id: "stand",
    name: "Kitob stendi",
    kind: "stand",
    defaultX: STAND.x,
    defaultZ: STAND.z,
    defaultRot: 0,
    width: STAND.width,
    depth: STAND.depth,
    defaultColor: "#5c4632",
  },
  {
    id: "counter",
    name: "Kassa peshtaxtasi",
    kind: "counter",
    defaultX: COUNTER.x,
    defaultZ: COUNTER.z,
    defaultRot: 0,
    width: COUNTER.width,
    depth: COUNTER.depth,
    defaultColor: "#5c4632",
  },
  ...PLANTS.map(([x, z], i): BuiltinFixtureMeta => ({
    id: `plant_${i}` as BuiltinFixtureId,
    name: `Burchak guli ${i + 1}`,
    kind: "plant",
    defaultX: x,
    defaultZ: z,
    defaultRot: 0,
    width: 0.7,
    depth: 0.7,
    defaultColor: "#3f8249",
  })),
];

export const BUILTIN_FIXTURE_MAP: Record<BuiltinFixtureId, BuiltinFixtureMeta> = Object.fromEntries(
  BUILTIN_FIXTURES.map((f) => [f.id, f]),
) as Record<BuiltinFixtureId, BuiltinFixtureMeta>;

export type AdminState = {
  products: CustomProduct[];
  shelves: CustomShelf[];
  equipment: StoreEquipment[];
  banners: StoreBanner[];
  looseProducts: LooseProduct[];
  shelfOverrides: BuiltinShelfOverrides;
  /** Built-in product prices set by the store owner (so'm). */
  priceOverrides: Record<string, number>;
  /** Overrides for original fixed store fixtures (move, rotate, recolor, hide). */
  builtinFixtureOverrides?: Partial<Record<BuiltinFixtureId, BuiltinFixtureOverride>>;
  roomSize: StoreSize;
  staffMembers: CustomStaffMember[];
  wallSigns: StoreWallSigns;
  sets: StoreSet[];
};

export type SelectedTarget =
  | { kind: "shelf"; id: string }
  | { kind: "equipment"; id: string }
  | { kind: "banner"; id: string }
  | { kind: "loose"; id: string }
  | { kind: "builtin"; id: BuiltinFixtureId }
  | null;

export type EditorTool =
  | { kind: "select" }
  | { kind: "place_shelf"; label: string; levels: string[]; rot: number }
  | { kind: "place_equipment"; eqKind: EquipmentKind; label: string; color: string; rot: number }
  | {
      kind: "place_banner";
      bannerKind: BannerKind;
      title: string;
      subtitle: string;
      badge: string;
      color: string;
      imageUrl: string | null;
      rot: number;
    }
  | { kind: "place_product_free"; productId: string; rot: number }
  | { kind: "place_product_shelf"; productId: string }
  | { kind: "move"; target: NonNullable<SelectedTarget>; rot: number };

export type ProductInfo = {
  id: string;
  name: string;
  unit: string;
  price: number;
  color: string;
  imageUrl: string | null;
  isCustom: boolean;
  shape: ProductShape;
  promoBadge?: string;
};

export type StoreCartLine = { id: string; quantity: number };

export const ADMIN_STORAGE_KEY = "aidex_admin_store_v1";
export const GRID_SNAP = 0.25;

export const DEFAULT_STORE_SIZE: StoreSize = { halfW: ROOM.halfW, halfD: ROOM.halfD };
export const MIN_STORE_SIZE: StoreSize = { halfW: 8, halfD: 8 };
export const MAX_STORE_SIZE: StoreSize = { halfW: 20, halfD: 20 };

export const DEFAULT_WALL_SIGNS: StoreWallSigns = {
  main: { title: "Aidex", subtitle: "Yangi mahsulotlar har kuni", color: "#1f4a3a" },
  dairy: { title: "Sut va suv", subtitle: "", color: "#1f4a3a" },
  bakery: { title: "Non va choy", subtitle: "", color: "#a8492c" },
  breakfast: { title: "Nonushta", subtitle: "", color: "#a8492c" },
  sweets: { title: "Shirinliklar", subtitle: "", color: "#1f4a3a" },
  fruits: { title: "Yangi mevalar", subtitle: "", color: "#a8492c" },
  books: { title: "Kitoblar", subtitle: "", color: "#1f4a3a" },
  checkout: { title: "Kassa", subtitle: "", color: "#1f4a3a" },
};

export const WALL_SIGN_LABELS: { id: WallSignId; label: string; hasSubtitle?: boolean }[] = [
  { id: "main", label: "Asosiy peshlavha", hasSubtitle: true },
  { id: "dairy", label: "Chap devor yozuvi" },
  { id: "bakery", label: "O‘ng devor yozuvi" },
  { id: "breakfast", label: "Nonushta javoni" },
  { id: "sweets", label: "Shirinliklar javoni" },
  { id: "fruits", label: "Meva oroli" },
  { id: "books", label: "Kitob stendi" },
  { id: "checkout", label: "Kassa peshtaxtasi" },
];

export const DEFAULT_STORE_SETS: StoreSet[] = [
  {
    id: "set_nonushta",
    name: "Nonushta seti",
    items: "Issiq non, sut, bo‘tqa yormasi va qahva",
    price: 89000,
    oldPrice: 107000,
  },
  {
    id: "set_oila",
    name: "Oila seti",
    items: "Qizil olma, banan, uzum va 2 ta issiq non",
    price: 69000,
    oldPrice: 82000,
  },
  {
    id: "set_choyxona",
    name: "Choyxona seti",
    items: "Ko‘k choy, 2 ta shokolad va gazsiz suv",
    price: 47000,
    oldPrice: 57000,
  },
];

export const STAFF_ROLES: StaffRole[] = ["Sotuvchi", "Maslahatchi", "Bosh sotuvchi", "Kassir"];

export const STORE_SIZE_PRESETS: { label: string; size: StoreSize }[] = [
  { label: "Standart", size: { halfW: 8, halfD: 8 } },
  { label: "Katta", size: { halfW: 11, halfD: 10 } },
  { label: "Juda katta", size: { halfW: 14, halfD: 12 } },
  { label: "Gipermarket", size: { halfW: 18, halfD: 15 } },
];

export const EMPTY_ADMIN_STATE: AdminState = {
  products: [],
  shelves: [],
  equipment: [],
  banners: [],
  looseProducts: [],
  shelfOverrides: {},
  priceOverrides: {},
  builtinFixtureOverrides: {},
  roomSize: DEFAULT_STORE_SIZE,
  staffMembers: [],
  wallSigns: DEFAULT_WALL_SIGNS,
  sets: DEFAULT_STORE_SETS,
};

export function clampStoreSize(size: StoreSize): StoreSize {
  const halfW = Math.round(
    Math.max(MIN_STORE_SIZE.halfW, Math.min(MAX_STORE_SIZE.halfW, Number(size.halfW) || 8)),
  );
  const halfD = Math.round(
    Math.max(MIN_STORE_SIZE.halfD, Math.min(MAX_STORE_SIZE.halfD, Number(size.halfD) || 8)),
  );
  return { halfW, halfD };
}

export function roomBoxForSize(size: StoreSize): Box {
  const s = clampStoreSize(size);
  return { minX: -s.halfW, maxX: s.halfW, minZ: -s.halfD, maxZ: s.halfD };
}

export type EquipmentMeta = {
  kind: EquipmentKind;
  name: string;
  defaultColor: string;
  width: number;
  depth: number;
};

export const EQUIPMENT_CATALOG: EquipmentMeta[] = [
  { kind: "fridge", name: "Muzlatgich", defaultColor: "#2d3b38", width: 1.4, depth: 0.78 },
  { kind: "plant", name: "Dekorativ gul", defaultColor: "#357042", width: 0.72, depth: 0.72 },
  { kind: "table", name: "Yog‘och stol", defaultColor: "#6e4a2f", width: 1.6, depth: 0.9 },
  { kind: "chair", name: "Kafe stuli", defaultColor: "#b98958", width: 0.54, depth: 0.54 },
  { kind: "bench", name: "Skameyka", defaultColor: "#a87749", width: 1.5, depth: 0.5 },
  { kind: "lamp", name: "Pol chirog‘i", defaultColor: "#e8d9be", width: 0.55, depth: 0.55 },
  { kind: "stand", name: "Promo stend", defaultColor: "#1f4a3a", width: 1.3, depth: 0.65 },
  {
    kind: "basket_rack",
    name: "Savatlar javoni",
    defaultColor: "#c9452f",
    width: 0.62,
    depth: 0.52,
  },
  {
    kind: "balloons",
    name: "Sharlar bezagi",
    defaultColor: "#c9452f",
    width: 0.62,
    depth: 0.62,
  },
  {
    kind: "chalkboard",
    name: "Menyu doska",
    defaultColor: "#1f4a3a",
    width: 0.72,
    depth: 0.62,
  },
  {
    kind: "flower_box",
    name: "Gul qutisi",
    defaultColor: "#357042",
    width: 1.32,
    depth: 0.52,
  },
];

export const EQUIPMENT_MAP: Record<EquipmentKind, EquipmentMeta> = Object.fromEntries(
  EQUIPMENT_CATALOG.map((item) => [item.kind, item]),
) as Record<EquipmentKind, EquipmentMeta>;

export type BannerMeta = {
  kind: BannerKind;
  name: string;
  hint: string;
  width: number;
  height: number;
  depth: number;
  defaultY: number;
};

export const BANNER_CATALOG: BannerMeta[] = [
  {
    kind: "wall",
    name: "Devor banneri",
    hint: "Devorga yopishadi",
    width: 2.6,
    height: 1.15,
    depth: 0.06,
    defaultY: 2.35,
  },
  {
    kind: "hanging",
    name: "Osilma banner",
    hint: "Shiftdan osiladi",
    width: 2.4,
    height: 0.85,
    depth: 0.05,
    defaultY: 3.15,
  },
  {
    kind: "floor_stand",
    name: "Roll-up stend",
    hint: "Polda turadi",
    width: 0.86,
    height: 1.72,
    depth: 0.38,
    defaultY: 0,
  },
  {
    kind: "arch",
    name: "Aksiya arkasi",
    hint: "Tagidan yuriladi",
    width: 2.9,
    height: 2.85,
    depth: 0.32,
    defaultY: 0,
  },
  {
    kind: "garland",
    name: "Bayroqchalar",
    hint: "Bayramona bezak",
    width: 3.2,
    height: 0.36,
    depth: 0.08,
    defaultY: 3.3,
  },
];

export const BANNER_MAP: Record<BannerKind, BannerMeta> = Object.fromEntries(
  BANNER_CATALOG.map((item) => [item.kind, item]),
) as Record<BannerKind, BannerMeta>;

export type BannerPreset = {
  label: string;
  title: string;
  subtitle: string;
  badge: string;
  color: string;
};

export const BANNER_PRESETS: BannerPreset[] = [
  {
    label: "Chegirma",
    title: "KATTA AKSIYA",
    subtitle: "Tanlangan mahsulotlarga",
    badge: "-30%",
    color: "#c9452f",
  },
  {
    label: "Yangi",
    title: "YANGI MAHSULOT",
    subtitle: "Har kuni yangi yetkazma",
    badge: "YANGI",
    color: "#1f4a3a",
  },
  {
    label: "Hafta xiti",
    title: "HAFTA TAKLIFI",
    subtitle: "Eng yaxshi narxlar shu yerda",
    badge: "XIT",
    color: "#b86b14",
  },
  {
    label: "1+1",
    title: "IKKITA OLING",
    subtitle: "Bittasi sovg‘a sifatida",
    badge: "1+1",
    color: "#6b2f5c",
  },
];

export function isBuiltinProductId(id: string): id is ProductId {
  return Object.prototype.hasOwnProperty.call(PRODUCTS, id);
}

export function shelfOverrideKey(shelfIndex: number, level: number): string {
  return `${shelfIndex}:${level}`;
}

export function isSafeImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  );
}

export function formatShortPrice(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Price shown on a shelf rail: user-entered custom product price, or explicitly set built-in price. */
export function resolveShelfRailPrice(
  productId: string | undefined,
  customProducts: CustomProduct[],
  priceOverrides: Record<string, number> = {},
): number | null {
  if (!productId) return null;
  if (isBuiltinProductId(productId) || isShowcaseProductId(productId)) {
    const overridden = priceOverrides[productId];
    return typeof overridden === "number" && Number.isFinite(overridden) && overridden > 0
      ? overridden
      : null;
  }
  const custom = customProducts.find((p) => p.id === productId);
  return custom && Number.isFinite(custom.price) && custom.price > 0 ? custom.price : null;
}

export function getProductInfo(
  id: string,
  customProducts: CustomProduct[],
  priceOverrides?: Record<string, number>,
): ProductInfo | null {
  if (isBuiltinProductId(id)) {
    const p = PRODUCTS[id];
    const shape: ProductShape =
      id === "water" ? "bottle" : id === "apple" || id === "grape" ? "jar" : "box";
    const overridden = priceOverrides?.[id];
    const price =
      typeof overridden === "number" && Number.isFinite(overridden) && overridden > 0
        ? overridden
        : p.price;
    return {
      id: p.id,
      name: p.name,
      unit: p.unit,
      price,
      color: p.color,
      imageUrl: null,
      isCustom: false,
      shape,
    };
  }
  const showcase = getShowcaseProduct(id);
  if (showcase) {
    const overridden = priceOverrides?.[id];
    const price =
      typeof overridden === "number" && Number.isFinite(overridden) && overridden > 0
        ? overridden
        : showcase.price;
    return {
      id: showcase.id,
      name: showcase.name,
      unit: showcase.unit,
      price,
      color: showcase.color,
      imageUrl: null,
      isCustom: false,
      shape: showcase.shape,
    };
  }
  const custom = customProducts.find((p) => p.id === id);
  if (!custom) return null;
  return {
    id: custom.id,
    name: custom.name,
    unit: custom.unit,
    price: custom.price,
    color: custom.color,
    imageUrl: isSafeImageUrl(custom.imageUrl) ? custom.imageUrl : null,
    isCustom: true,
    shape: custom.shape,
    ...(custom.promoBadge ? { promoBadge: custom.promoBadge } : {}),
  };
}

export function storeCartCount(cart: StoreCartLine[]): number {
  return cart.reduce((sum, line) => sum + line.quantity, 0);
}

export function storeCartTotal(
  cart: StoreCartLine[],
  customProducts: CustomProduct[],
  priceOverrides?: Record<string, number>,
): number {
  return cart.reduce((sum, line) => {
    const info = getProductInfo(line.id, customProducts, priceOverrides);
    return sum + line.quantity * (info?.price ?? 0);
  }, 0);
}

export function addToStoreCart(cart: StoreCartLine[], id: string): StoreCartLine[] {
  if (!cart.some((line) => line.id === id)) return [...cart, { id, quantity: 1 }];
  return cart.map((line) => (line.id === id ? { ...line, quantity: line.quantity + 1 } : line));
}

export function removeOneFromStoreCart(cart: StoreCartLine[], id: string): StoreCartLine[] {
  return cart
    .map((line) => (line.id === id ? { ...line, quantity: line.quantity - 1 } : line))
    .filter((line) => line.quantity > 0);
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function snapCoord(value: number, step = GRID_SNAP): number {
  return Number((Math.round(value / step) * step).toFixed(2));
}

export function clampStorePosition(
  x: number,
  z: number,
  margin = 0.85,
  box: Box = ROOM_BOX,
): { x: number; z: number } {
  return {
    x: Number(Math.max(box.minX + margin, Math.min(box.maxX - margin, x)).toFixed(2)),
    z: Number(Math.max(box.minZ + margin, Math.min(box.maxZ - margin, z)).toFixed(2)),
  };
}

export function spotInFrontOf(
  pose: { x: number; z: number; yaw: number },
  distance = 2.4,
  box: Box = ROOM_BOX,
): { x: number; z: number; rot: number } {
  const rawX = pose.x - Math.sin(pose.yaw) * distance;
  const rawZ = pose.z - Math.cos(pose.yaw) * distance;
  const clamped = clampStorePosition(rawX, rawZ, 1.0, box);
  const angle = Math.atan2(pose.x - clamped.x, pose.z - clamped.z);
  const snapped = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
  return {
    x: snapped === 0 ? snapCoord(clamped.x) : clamped.x,
    z: snapCoord(clamped.z),
    rot: snapped,
  };
}

function footprint(x: number, z: number, width: number, depth: number): Box {
  return { minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 };
}

export function boxesOverlap(a: Box, b: Box, pad = 0.05): boolean {
  return (
    a.minX + pad < b.maxX && a.maxX - pad > b.minX && a.minZ + pad < b.maxZ && a.maxZ - pad > b.minZ
  );
}

export function customShelfCollider(shelf: Pick<CustomShelf, "x" | "z" | "rot">): Box {
  const turned = Math.abs(Math.sin(shelf.rot)) > 0.5;
  return footprint(
    shelf.x,
    shelf.z,
    turned ? SHELF.depth : SHELF.width,
    turned ? SHELF.width : SHELF.depth,
  );
}

export function equipmentCollider(item: Pick<StoreEquipment, "kind" | "x" | "z" | "rot">): Box {
  const meta = EQUIPMENT_MAP[item.kind];
  const turned = Math.abs(Math.sin(item.rot)) > 0.5;
  return footprint(
    item.x,
    item.z,
    turned ? meta.depth : meta.width,
    turned ? meta.width : meta.depth,
  );
}

export function bannerColliders(banner: Pick<StoreBanner, "kind" | "x" | "z" | "rot">): Box[] {
  if (banner.kind === "floor_stand") {
    const meta = BANNER_MAP.floor_stand;
    const turned = Math.abs(Math.sin(banner.rot)) > 0.5;
    return [
      footprint(
        banner.x,
        banner.z,
        turned ? meta.depth : meta.width,
        turned ? meta.width : meta.depth,
      ),
    ];
  }
  if (banner.kind === "arch") {
    // Only the two side pillars block movement so shoppers walk freely through the center.
    const cos = Math.cos(banner.rot);
    const sin = Math.sin(banner.rot);
    const halfSpan = BANNER_MAP.arch.width / 2 - 0.14;
    return [-halfSpan, halfSpan].map((lx) => {
      const px = banner.x + lx * cos;
      const pz = banner.z - lx * sin;
      return footprint(px, pz, 0.28, 0.28);
    });
  }
  return [];
}

export function resolveBuiltinFixture(
  id: BuiltinFixtureId,
  overrides?: Partial<Record<BuiltinFixtureId, BuiltinFixtureOverride>>,
): BuiltinFixtureMeta & {
  x: number;
  z: number;
  rot: number;
  color: string;
  label: string;
  hidden: boolean;
} {
  const meta = BUILTIN_FIXTURE_MAP[id];
  const ov = overrides?.[id];
  return {
    ...meta,
    x: typeof ov?.x === "number" ? ov.x : meta.defaultX,
    z: typeof ov?.z === "number" ? ov.z : meta.defaultZ,
    rot: typeof ov?.rot === "number" ? ov.rot : meta.defaultRot,
    color: typeof ov?.color === "string" && ov.color ? ov.color : meta.defaultColor,
    label: typeof ov?.label === "string" && ov.label.trim() ? ov.label.trim() : meta.name,
    hidden: Boolean(ov?.hidden),
  };
}

export function builtinFixtureCollider(
  id: BuiltinFixtureId,
  pos?: { x: number; z: number; rot: number },
  overrides?: Partial<Record<BuiltinFixtureId, BuiltinFixtureOverride>>,
): Box {
  const resolved = resolveBuiltinFixture(id, overrides);
  const x = pos?.x ?? resolved.x;
  const z = pos?.z ?? resolved.z;
  const rot = pos?.rot ?? resolved.rot;
  const turned = Math.abs(Math.sin(rot)) > 0.5;
  return footprint(
    x,
    z,
    turned ? resolved.depth : resolved.width,
    turned ? resolved.width : resolved.depth,
  );
}

export function builtinColliders(
  overrides?: Partial<Record<BuiltinFixtureId, BuiltinFixtureOverride>>,
  excludeId?: BuiltinFixtureId,
): Box[] {
  const out: Box[] = [];
  for (const f of BUILTIN_FIXTURES) {
    if (f.id === excludeId) continue;
    const resolved = resolveBuiltinFixture(f.id, overrides);
    if (resolved.hidden) continue;
    out.push(builtinFixtureCollider(f.id, undefined, overrides));
  }
  return out;
}

export function dynamicColliders(state: AdminState): Box[] {
  return [
    ...state.shelves.map(customShelfCollider),
    ...state.equipment.map(equipmentCollider),
    ...state.banners.flatMap(bannerColliders),
  ];
}

export function getAllColliders(state: AdminState): Box[] {
  return [
    ...builtinColliders(state.builtinFixtureOverrides),
    ...backWallColliders(state.roomSize.halfD),
    ...dynamicColliders(state),
  ];
}

/** O‘rnatilayotgan javon/jihoz boshqa to‘siq bilan ustma-ust tushadimi? */
export function isPlacementClear(candidate: Box, blockers: Box[], box: Box = ROOM_BOX): boolean {
  if (
    candidate.minX < box.minX + 0.05 ||
    candidate.maxX > box.maxX - 0.05 ||
    candidate.minZ < box.minZ + 0.05 ||
    candidate.maxZ > box.maxZ - 0.05
  ) {
    return false;
  }
  return !blockers.some((b) => boxesOverlap(candidate, b, 0.04));
}

export function emptyShelfLevels(): string[] {
  return Array.from({ length: SHELF_LEVEL_COUNT }, () => "");
}

export function normalizeShelfLevels(levels: readonly unknown[]): string[] {
  const clean = levels.map((v) => (typeof v === "string" ? v : ""));
  if (clean.length === SHELF_LEVEL_COUNT) return clean;
  if (clean.length === 0) return emptyShelfLevels();
  const out = emptyShelfLevels();
  for (let i = 0; i < SHELF_LEVEL_COUNT; i++) {
    out[i] = clean[i] ?? clean[Math.floor((i * clean.length) / SHELF_LEVEL_COUNT)] ?? "";
  }
  return out;
}

function customModelHeightForShape(shape: ProductShape): number {
  if (shape === "bottle") return 0.42;
  if (shape === "jar") return 0.28;
  return 0.36;
}

function shelfLevelPlacements(
  unit: { x: number; z: number; rot: number },
  level: number,
  productId: string,
  keyPrefix: string,
  customProduct?: CustomProduct,
): Placement[] {
  const cos = Math.cos(unit.rot);
  const sin = Math.sin(unit.rot);
  const scale = isBuiltinProductId(productId)
    ? shelfItemScaleForBuiltin(productId)
    : shelfScaleForHeight(customModelHeightForShape(customProduct?.shape ?? "box"));
  const baseSpacing = isBuiltinProductId(productId) ? 0.38 : 0.42;
  const spacing = shelfItemSpacing(baseSpacing, scale);
  const count = Math.max(1, Math.floor((SHELF.width - 0.24) / spacing));
  const y = (SHELF.levels[level] ?? 0) + SHELF.board / 2;
  const list: Placement[] = [];
  for (let i = 0; i < count; i++) {
    const lx = (i - (count - 1) / 2) * spacing;
    const lz = SHELF.depth / 2 - 0.19;
    list.push({
      x: unit.x + lx * cos + lz * sin,
      y,
      z: unit.z - lx * sin + lz * cos,
      rot: unit.rot + Math.sin(i * 7.3 + level) * 0.06,
      key: `${keyPrefix}:${i}`,
      scale,
    });
  }
  return list;
}

/** Qo‘shimcha javonlar, standart javon almashtirishlari va erkin mahsulotlar joylashuvini birlashtiradi. */
export function computeAdminProductPlacements(admin: AdminState): Record<string, Placement[]> {
  const out: Record<string, Placement[]> = {};
  const byId = new Map(admin.products.map((p) => [p.id, p]));
  const pushAll = (id: string, spots: Placement[]) => {
    const list = (out[id] ??= []);
    list.push(...spots);
  };

  for (const unit of admin.shelves) {
    unit.levels.forEach((id, level) => {
      if (!id || level >= SHELF_LEVEL_COUNT) return;
      pushAll(id, shelfLevelPlacements(unit, level, id, `cs:${unit.id}:${level}`, byId.get(id)));
    });
  }

  for (const [key, productId] of Object.entries(admin.shelfOverrides)) {
    if (!productId) continue;
    const [shelfIdxStr, levelStr] = key.split(":");
    const shelfIdx = Number(shelfIdxStr);
    const level = Number(levelStr);
    const unit = SHELVES[shelfIdx];
    if (!unit || !Number.isInteger(level) || level < 0 || level >= SHELF_LEVEL_COUNT) continue;
    const fid = `shelf_${shelfIdx}` as BuiltinFixtureId;
    const ov = admin.builtinFixtureOverrides?.[fid];
    if (ov?.hidden) continue;
    const transformed = {
      x: typeof ov?.x === "number" ? ov.x : unit.x,
      z: typeof ov?.z === "number" ? ov.z : unit.z,
      rot: typeof ov?.rot === "number" ? ov.rot : unit.rot,
    };
    pushAll(
      productId,
      shelfLevelPlacements(
        transformed,
        level,
        productId,
        `ov:${shelfIdx}:${level}`,
        byId.get(productId),
      ),
    );
  }

  return out;
}

/** Standart javonlardan faqat almashtirilmagan qavatlarni olish uchun. */
export function computeCustomShelfPlacements(shelves: CustomShelf[]): Record<string, Placement[]> {
  return computeAdminProductPlacements({
    products: [],
    shelves,
    equipment: [],
    banners: [],
    looseProducts: [],
    shelfOverrides: {},
    priceOverrides: {},
    roomSize: DEFAULT_STORE_SIZE,
    staffMembers: [],
    wallSigns: DEFAULT_WALL_SIGNS,
    sets: DEFAULT_STORE_SETS,
  });
}

export function loadAdminState(): AdminState {
  if (typeof window === "undefined") return EMPTY_ADMIN_STATE;
  try {
    const raw = window.localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return EMPTY_ADMIN_STATE;
    const parsed = JSON.parse(raw) as Partial<AdminState>;
    const products = Array.isArray(parsed.products)
      ? parsed.products.filter(
          (p): p is CustomProduct =>
            Boolean(p) &&
            typeof p.id === "string" &&
            typeof p.name === "string" &&
            typeof p.price === "number" &&
            typeof p.unit === "string" &&
            typeof p.color === "string",
        )
      : [];
    const shelves: CustomShelf[] = Array.isArray(parsed.shelves)
      ? parsed.shelves
          .filter(
            (s): s is CustomShelf =>
              Boolean(s) &&
              typeof s.id === "string" &&
              typeof s.x === "number" &&
              typeof s.z === "number" &&
              typeof s.rot === "number" &&
              Array.isArray(s.levels),
          )
          .map((s) => ({
            ...s,
            levels: normalizeShelfLevels(s.levels),
          }))
      : [];
    const equipment = Array.isArray(parsed.equipment)
      ? parsed.equipment.filter(
          (e): e is StoreEquipment =>
            Boolean(e) &&
            typeof e.id === "string" &&
            typeof e.x === "number" &&
            typeof e.z === "number" &&
            typeof e.rot === "number" &&
            typeof e.kind === "string" &&
            Object.prototype.hasOwnProperty.call(EQUIPMENT_MAP, e.kind),
        )
      : [];
    const banners = Array.isArray(parsed.banners)
      ? parsed.banners.filter(
          (b): b is StoreBanner =>
            Boolean(b) &&
            typeof b.id === "string" &&
            typeof b.kind === "string" &&
            Object.prototype.hasOwnProperty.call(BANNER_MAP, b.kind) &&
            typeof b.title === "string" &&
            typeof b.x === "number" &&
            typeof b.y === "number" &&
            typeof b.z === "number" &&
            typeof b.rot === "number",
        )
      : [];
    const looseProducts = Array.isArray(parsed.looseProducts)
      ? parsed.looseProducts.filter(
          (lp): lp is LooseProduct =>
            Boolean(lp) &&
            typeof lp.id === "string" &&
            typeof lp.productId === "string" &&
            typeof lp.x === "number" &&
            typeof lp.y === "number" &&
            typeof lp.z === "number" &&
            typeof lp.rot === "number",
        )
      : [];
    const shelfOverrides: BuiltinShelfOverrides = {};
    if (parsed.shelfOverrides && typeof parsed.shelfOverrides === "object") {
      for (const [k, v] of Object.entries(parsed.shelfOverrides)) {
        if (typeof v === "string") shelfOverrides[k] = v;
      }
    }
    const priceOverrides: Record<string, number> = {};
    if (parsed.priceOverrides && typeof parsed.priceOverrides === "object") {
      for (const [k, v] of Object.entries(parsed.priceOverrides)) {
        if (typeof v === "number" && Number.isFinite(v) && v > 0) {
          priceOverrides[k] = Math.round(v);
        }
      }
    }
    const roomSize =
      parsed.roomSize &&
      typeof parsed.roomSize === "object" &&
      typeof parsed.roomSize.halfW === "number" &&
      typeof parsed.roomSize.halfD === "number"
        ? clampStoreSize(parsed.roomSize)
        : DEFAULT_STORE_SIZE;
    const staffMembers = Array.isArray(parsed.staffMembers)
      ? parsed.staffMembers.filter(
          (m): m is CustomStaffMember =>
            Boolean(m) &&
            typeof m.id === "string" &&
            typeof m.name === "string" &&
            typeof m.role === "string" &&
            typeof m.shirt === "string" &&
            typeof m.apron === "string" &&
            typeof m.skin === "string" &&
            typeof m.hair === "string" &&
            typeof m.longHair === "boolean",
        )
      : [];
    const wallSigns: StoreWallSigns = { ...DEFAULT_WALL_SIGNS };
    if (parsed.wallSigns && typeof parsed.wallSigns === "object") {
      (Object.keys(DEFAULT_WALL_SIGNS) as WallSignId[]).forEach((key) => {
        const candidate = (parsed.wallSigns as Partial<Record<WallSignId, WallSignConfig>>)[key];
        if (candidate && typeof candidate === "object" && typeof candidate.title === "string") {
          wallSigns[key] = {
            title: candidate.title,
            subtitle: typeof candidate.subtitle === "string" ? candidate.subtitle : "",
            color:
              typeof candidate.color === "string" ? candidate.color : DEFAULT_WALL_SIGNS[key].color,
          };
        }
      });
    }
    const sets = Array.isArray(parsed.sets)
      ? parsed.sets.filter(
          (s): s is StoreSet =>
            Boolean(s) &&
            typeof s.id === "string" &&
            typeof s.name === "string" &&
            typeof s.items === "string" &&
            typeof s.price === "number",
        )
      : DEFAULT_STORE_SETS;
    const builtinFixtureOverrides: Partial<Record<BuiltinFixtureId, BuiltinFixtureOverride>> = {};
    if (parsed.builtinFixtureOverrides && typeof parsed.builtinFixtureOverrides === "object") {
      for (const [k, raw] of Object.entries(parsed.builtinFixtureOverrides)) {
        if (!Object.prototype.hasOwnProperty.call(BUILTIN_FIXTURE_MAP, k)) continue;
        if (!raw || typeof raw !== "object") continue;
        const ov = raw as BuiltinFixtureOverride;
        const clean: BuiltinFixtureOverride = {};
        if (typeof ov.x === "number" && Number.isFinite(ov.x)) clean.x = ov.x;
        if (typeof ov.z === "number" && Number.isFinite(ov.z)) clean.z = ov.z;
        if (typeof ov.rot === "number" && Number.isFinite(ov.rot)) clean.rot = ov.rot;
        if (typeof ov.color === "string" && ov.color.trim()) clean.color = ov.color.trim();
        if (typeof ov.label === "string" && ov.label.trim()) clean.label = ov.label.trim();
        if (ov.hidden === true) clean.hidden = true;
        if (Object.keys(clean).length > 0) {
          builtinFixtureOverrides[k as BuiltinFixtureId] = clean;
        }
      }
    }
    return {
      products,
      shelves,
      equipment,
      banners,
      looseProducts,
      shelfOverrides,
      priceOverrides,
      builtinFixtureOverrides,
      roomSize,
      staffMembers,
      wallSigns,
      sets,
    };
  } catch {
    return EMPTY_ADMIN_STATE;
  }
}

export function saveAdminState(state: AdminState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
