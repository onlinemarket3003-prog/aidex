import type { ProductId } from "./catalog";
import type { Box } from "./movement";

export const ROOM = { halfW: 8, halfD: 8, height: 4.2 };
export const ROOM_BOX: Box = { minX: -8, maxX: 8, minZ: -8, maxZ: 8 };
export const START = { x: 0, z: 6.4 };
export const EYE_HEIGHT = 1.65;

export const SHELF_LEVEL_COUNT = 10;
const SHELF_HEIGHT = 2.95;
const SHELF_BOARD = 0.026;
const SHELF_LEVEL_START = 0.12;
const SHELF_LEVEL_STEP = 0.282;
export const SHELF_CLEAR_HEIGHT = SHELF_LEVEL_STEP - SHELF_BOARD;

export const SHELF = {
  width: 3.1,
  depth: 0.84,
  height: SHELF_HEIGHT,
  board: SHELF_BOARD,
  levels: Array.from({ length: SHELF_LEVEL_COUNT }, (_, i) =>
    Number((SHELF_LEVEL_START + i * SHELF_LEVEL_STEP).toFixed(3)),
  ),
};

export const ISLAND = { x: 0, z: 1.2, width: 3.6, depth: 1.4, top: 0.78 };
export const STAND = { x: 0, z: -6.9, width: 1.8, depth: 0.7, top: 0.9 };
export const COUNTER = { x: 5, z: 5.2, width: 2, depth: 0.8, top: 1.0 };
export const PLANTS: [number, number][] = [
  [-7.3, -7.3],
  [7.3, -7.3],
  [-7.3, 7.3],
  [7.3, 7.3],
];

/** Orqa devordagi suratdagidek zich javonlar va «Yanada arzon narx!» aksiya stendlari. */
export const BACK_WALL_SHOWCASE = {
  ramenLeft: { x: -5.25, offsetZ: 0.44, width: 3.0, depth: 0.72, height: 2.62 },
  redPromo: { x: -2.65, offsetZ: 0.56, width: 1.56, depth: 0.78, height: 2.26 },
  tealPromo: { x: 2.65, offsetZ: 0.56, width: 1.56, depth: 0.78, height: 2.26 },
  snackRight: { x: 5.25, offsetZ: 0.44, width: 3.0, depth: 0.72, height: 2.62 },
} as const;

export function backWallColliders(halfD: number = ROOM.halfD): Box[] {
  return Object.values(BACK_WALL_SHOWCASE).map((u) => {
    const z = -halfD + u.offsetZ;
    return {
      minX: u.x - u.width / 2,
      maxX: u.x + u.width / 2,
      minZ: z - u.depth / 2,
      maxZ: z + u.depth / 2,
    };
  });
}

export const BACK_WALL_LEVELS = {
  promo: [0.1, 0.44, 0.78, 1.12, 1.46, 1.82] as readonly number[],
  gondola: [0.1, 0.45, 0.8, 1.15, 1.5, 1.85, 2.2] as readonly number[],
} as const;

export type ShowcaseProductId =
  | "bw_detergent"
  | "bw_paste_tub"
  | "bw_paper_towel"
  | "bw_toilet_paper"
  | "bw_tea_box"
  | "bw_cocoa_box"
  | "bw_care_box"
  | "bw_ramen_red"
  | "bw_ramen_gold"
  | "bw_noodle_orange"
  | "bw_noodle_green"
  | "bw_biscuit"
  | "bw_wafer"
  | "bw_chips"
  | "bw_cookie";

export type ShowcaseProductMeta = {
  id: ShowcaseProductId;
  name: string;
  unit: string;
  price: number;
  color: string;
  shape: "box" | "bottle" | "jar";
  rack: "ramenLeft" | "redPromo" | "tealPromo" | "snackRight";
};

export const SHOWCASE_PRODUCTS: Record<ShowcaseProductId, ShowcaseProductMeta> = {
  bw_detergent: {
    id: "bw_detergent",
    name: "Kir yuvish kukuni",
    unit: "3 kg",
    price: 42000,
    color: "#2ea44f",
    shape: "box",
    rack: "redPromo",
  },
  bw_paste_tub: {
    id: "bw_paste_tub",
    name: "Tozalash pastasi",
    unit: "500 g",
    price: 18000,
    color: "#66b33e",
    shape: "jar",
    rack: "redPromo",
  },
  bw_paper_towel: {
    id: "bw_paper_towel",
    name: "Qog‘oz sochiq",
    unit: "2 dona",
    price: 19000,
    color: "#2a6bb5",
    shape: "box",
    rack: "redPromo",
  },
  bw_toilet_paper: {
    id: "bw_toilet_paper",
    name: "Tualet qog‘ozi",
    unit: "8 dona",
    price: 28000,
    color: "#e6e0d8",
    shape: "box",
    rack: "redPromo",
  },
  bw_tea_box: {
    id: "bw_tea_box",
    name: "Qora choy qutisi",
    unit: "250 g",
    price: 26000,
    color: "#8c5a2b",
    shape: "box",
    rack: "tealPromo",
  },
  bw_cocoa_box: {
    id: "bw_cocoa_box",
    name: "Kakao kukuni",
    unit: "200 g",
    price: 24000,
    color: "#d69f2f",
    shape: "box",
    rack: "tealPromo",
  },
  bw_care_box: {
    id: "bw_care_box",
    name: "Parvarish to‘plami",
    unit: "1 quti",
    price: 39000,
    color: "#2d3c47",
    shape: "box",
    rack: "tealPromo",
  },
  bw_ramen_red: {
    id: "bw_ramen_red",
    name: "Achchiq ramen",
    unit: "1 kosa",
    price: 16000,
    color: "#d92b27",
    shape: "jar",
    rack: "ramenLeft",
  },
  bw_ramen_gold: {
    id: "bw_ramen_gold",
    name: "Katta ramen",
    unit: "1 kosa",
    price: 18500,
    color: "#f2be35",
    shape: "jar",
    rack: "ramenLeft",
  },
  bw_noodle_orange: {
    id: "bw_noodle_orange",
    name: "Tez lapsha (achchiq)",
    unit: "1 paket",
    price: 9500,
    color: "#eb6d23",
    shape: "box",
    rack: "ramenLeft",
  },
  bw_noodle_green: {
    id: "bw_noodle_green",
    name: "Lag‘mon lapsha",
    unit: "1 paket",
    price: 10500,
    color: "#1c8a47",
    shape: "box",
    rack: "ramenLeft",
  },
  bw_biscuit: {
    id: "bw_biscuit",
    name: "Biskvit qutisi",
    unit: "220 g",
    price: 17000,
    color: "#d63a2f",
    shape: "box",
    rack: "snackRight",
  },
  bw_wafer: {
    id: "bw_wafer",
    name: "Vafli",
    unit: "200 g",
    price: 14500,
    color: "#f2be35",
    shape: "box",
    rack: "snackRight",
  },
  bw_chips: {
    id: "bw_chips",
    name: "Chips qutisi",
    unit: "150 g",
    price: 15500,
    color: "#235da6",
    shape: "box",
    rack: "snackRight",
  },
  bw_cookie: {
    id: "bw_cookie",
    name: "Pechenye",
    unit: "300 g",
    price: 19500,
    color: "#2b944f",
    shape: "box",
    rack: "snackRight",
  },
};

export function isShowcaseProductId(id: string): id is ShowcaseProductId {
  return Object.prototype.hasOwnProperty.call(SHOWCASE_PRODUCTS, id);
}

export function getShowcaseProduct(id: string): ShowcaseProductMeta | null {
  return isShowcaseProductId(id) ? SHOWCASE_PRODUCTS[id] : null;
}

export type ShowcaseSpot = {
  key: string;
  x: number;
  y: number;
  z: number;
  sx?: number;
  sy?: number;
  sz?: number;
  ry?: number;
};

/** Orqa devor vitrinalaridagi har bir mahsulot uchun barqaror joylashuv va slot kalitlari. */
export function backWallProductSpots(): Record<ShowcaseProductId, ShowcaseSpot[]> {
  const out = {} as Record<ShowcaseProductId, ShowcaseSpot[]>;
  (Object.keys(SHOWCASE_PRODUCTS) as ShowcaseProductId[]).forEach((id) => {
    out[id] = [];
  });
  const push = (id: ShowcaseProductId, spot: Omit<ShowcaseSpot, "key">) => {
    out[id].push({ key: `bw:${id}:${out[id].length}`, ...spot });
  };

  // Red promo endcap
  {
    const innerW = BACK_WALL_SHOWCASE.redPromo.width - 0.1;
    const levels = BACK_WALL_LEVELS.promo;
    for (const lvlIdx of [4, 5]) {
      const y = levels[lvlIdx]! + 0.15;
      for (const rz of [0.18, 0.04, -0.1]) {
        for (let i = 0; i < 6; i++) {
          const lx = -innerW / 2 + 0.14 + i * ((innerW - 0.28) / 5);
          push("bw_detergent", { x: lx, y, z: rz, ry: Math.sin(i * 2.1 + lvlIdx) * 0.05 });
        }
      }
    }
    {
      const y = levels[3]! + 0.095;
      for (const rz of [0.22, 0.02]) {
        for (let i = 0; i < 6; i++) {
          const lx = -innerW / 2 + 0.14 + i * ((innerW - 0.28) / 5);
          push("bw_paste_tub", { x: lx, y, z: rz });
        }
      }
    }
    for (const lvlIdx of [1, 2]) {
      const y = levels[lvlIdx]! + 0.14;
      for (const rz of [0.16, -0.05]) {
        for (let i = 0; i < 5; i++) {
          const lx = -innerW / 2 + 0.17 + i * ((innerW - 0.34) / 4);
          push("bw_paper_towel", { x: lx, y, z: rz });
        }
      }
    }
    {
      const y = levels[0]! + 0.115;
      for (const rz of [0.14, -0.12]) {
        for (let i = 0; i < 4; i++) {
          const lx = -innerW / 2 + 0.2 + i * ((innerW - 0.4) / 3);
          push("bw_toilet_paper", { x: lx, y, z: rz });
        }
      }
    }
  }

  // Teal promo endcap
  {
    const innerW = BACK_WALL_SHOWCASE.tealPromo.width - 0.12;
    BACK_WALL_LEVELS.promo.forEach((ly, idx) => {
      const id: ShowcaseProductId =
        idx % 3 === 0 ? "bw_tea_box" : idx % 3 === 1 ? "bw_cocoa_box" : "bw_care_box";
      for (const rz of [0.18, 0.02]) {
        for (let i = 0; i < 7; i++) {
          const lx = -innerW / 2 + 0.12 + i * ((innerW - 0.24) / 6);
          push(id, { x: lx, y: ly + 0.135, z: rz, ry: Math.sin(i + idx) * 0.04 });
        }
      }
    });
  }

  // Ramen left wall gondola
  {
    const innerW = BACK_WALL_SHOWCASE.ramenLeft.width - 0.12;
    const levels = BACK_WALL_LEVELS.gondola;
    for (const lvlIdx of [5, 6]) {
      const y = levels[lvlIdx]! + 0.088;
      for (const rz of [0.22, 0.02]) {
        for (let i = 0; i < 12; i++) {
          const lx = -innerW / 2 + 0.14 + i * ((innerW - 0.28) / 11);
          push(i < 6 ? "bw_ramen_red" : "bw_ramen_gold", { x: lx, y, z: rz });
        }
      }
    }
    for (const lvlIdx of [0, 1, 2, 3, 4]) {
      const y = levels[lvlIdx]! + 0.12;
      for (const rz of [0.2, 0.05]) {
        for (let i = 0; i < 13; i++) {
          const lx = -innerW / 2 + 0.13 + i * ((innerW - 0.26) / 12);
          const pick = (i + lvlIdx) % 3;
          const ry = Math.sin(i * 1.9 + lvlIdx) * 0.04;
          if (pick === 1) push("bw_noodle_green", { x: lx, y, z: rz, ry });
          else if (pick === 0) push("bw_noodle_orange", { x: lx, y, z: rz, ry });
          else push("bw_noodle_orange", { x: lx, y, z: rz, ry, sx: 0.96 });
        }
      }
    }
  }

  // Snack right wall gondola
  {
    const innerW = BACK_WALL_SHOWCASE.snackRight.width - 0.12;
    BACK_WALL_LEVELS.gondola.forEach((ly, lvlIdx) => {
      const y = ly + 0.135;
      for (const rz of [0.19, 0.04]) {
        for (let i = 0; i < 12; i++) {
          const lx = -innerW / 2 + 0.14 + i * ((innerW - 0.28) / 11);
          const pick = (i + lvlIdx * 2) % 4;
          const id: ShowcaseProductId =
            pick === 0
              ? "bw_biscuit"
              : pick === 1
                ? "bw_wafer"
                : pick === 2
                  ? "bw_chips"
                  : "bw_cookie";
          push(id, { x: lx, y, z: rz, ry: Math.sin(i * 1.3 + lvlIdx) * 0.04 });
        }
      }
    });
  }

  return out;
}

export type ShelfUnit = {
  x: number;
  z: number;
  rot: number;
  /** pastdan yuqoriga (10 ta polka) */
  levels: ProductId[];
};

const fillLevels = (id: ProductId): ProductId[] =>
  Array.from({ length: SHELF_LEVEL_COUNT }, () => id);

const LEFT = Math.PI / 2;
const RIGHT = -Math.PI / 2;

export const SHELVES: ShelfUnit[] = [
  { x: -7.5, z: -3.6, rot: LEFT, levels: fillLevels("milk") },
  { x: -7.5, z: -0.3, rot: LEFT, levels: fillLevels("water") },
  {
    x: -7.5,
    z: 3,
    rot: LEFT,
    levels: ["water", "water", "water", "water", "water", "milk", "milk", "milk", "milk", "milk"],
  },
  { x: 7.5, z: -3.6, rot: RIGHT, levels: fillLevels("bread") },
  { x: 7.5, z: -0.3, rot: RIGHT, levels: fillLevels("coffee") },
  { x: 7.5, z: 3, rot: RIGHT, levels: fillLevels("tea") },
  { x: -2.5, z: -3.2, rot: 0, levels: fillLevels("cereal") },
  {
    x: 2.5,
    z: -3.2,
    rot: 0,
    levels: [
      "chocolate",
      "chocolate",
      "tea",
      "tea",
      "chocolate",
      "chocolate",
      "tea",
      "tea",
      "chocolate",
      "chocolate",
    ],
  },
];

export type Placement = {
  x: number;
  y: number;
  z: number;
  rot: number;
  /** Barqaror slot kaliti: olingan mahsulotni aniq o‘sha javondan kamaytirish uchun. */
  key?: string;
  /** Javon polkasiga mos kichiklashtirish koeffitsiyenti (orol/stendda 1). */
  scale?: number;
};

/** Har bir mahsulot modelining taxminiy balandligi (m). */
export const MODEL_HEIGHT: Record<ProductId, number> = {
  apple: 0.215,
  banana: 0.17,
  grape: 0.24,
  bread: 0.28,
  water: 0.465,
  milk: 0.43,
  coffee: 0.36,
  tea: 0.26,
  cereal: 0.46,
  chocolate: 0.36,
  gita: 0.5,
};

/** 10 polkali javonga sig‘ishi uchun mahsulot balandligiga qarab masshtabni hisoblaydi. */
export function shelfScaleForHeight(modelHeight: number): number {
  const maxItemHeight = SHELF_CLEAR_HEIGHT - 0.015;
  return Number(Math.min(1.16, maxItemHeight / Math.max(0.05, modelHeight)).toFixed(3));
}

export function shelfItemScaleForBuiltin(id: ProductId): number {
  return shelfScaleForHeight(MODEL_HEIGHT[id]);
}

const SPACING: Record<ProductId, number> = {
  apple: 0.2,
  banana: 0.44,
  grape: 0.3,
  bread: 0.6,
  milk: 0.32,
  coffee: 0.36,
  tea: 0.4,
  cereal: 0.42,
  water: 0.28,
  chocolate: 0.4,
  gita: 0.46,
};

export function shelfItemSpacing(baseSpacing: number, scale: number): number {
  return Math.max(0.22, Math.min(0.36, baseSpacing * Math.max(0.55, scale)));
}

export type FixtureTransform = {
  x?: number;
  z?: number;
  rot?: number;
  hidden?: boolean;
};

export type BuiltinFixtureTransforms = Record<string, FixtureTransform>;

function transformPoint(
  px: number,
  pz: number,
  prot: number,
  base: { x: number; z: number; rot?: number },
  override?: FixtureTransform,
): { x: number; z: number; rot: number } {
  const bx = override?.x ?? base.x;
  const bz = override?.z ?? base.z;
  const bRot = override?.rot ?? base.rot ?? 0;
  const origRot = base.rot ?? 0;
  const dRot = bRot - origRot;
  const dx = px - base.x;
  const dz = pz - base.z;
  if (Math.abs(dRot) < 1e-6) {
    return { x: bx + dx, z: bz + dz, rot: prot };
  }
  const cos = Math.cos(dRot);
  const sin = Math.sin(dRot);
  return {
    x: bx + dx * cos + dz * sin,
    z: bz - dx * sin + dz * cos,
    rot: prot + dRot,
  };
}

/** Har bir mahsulot do‘konning qayerida turishini hisoblaydi. */
export function placements(
  skipShelfLevels?: Record<string, string>,
  fixtureOverrides?: BuiltinFixtureTransforms,
): Record<ProductId, Placement[]> {
  const out: Record<ProductId, Placement[]> = {
    apple: [],
    banana: [],
    grape: [],
    bread: [],
    milk: [],
    coffee: [],
    tea: [],
    cereal: [],
    water: [],
    chocolate: [],
    gita: [],
  };

  SHELVES.forEach((unit, unitIndex) => {
    const ov = fixtureOverrides?.[`shelf_${unitIndex}`];
    if (ov?.hidden) return;
    const sx = ov?.x ?? unit.x;
    const sz = ov?.z ?? unit.z;
    const srot = ov?.rot ?? unit.rot;
    const cos = Math.cos(srot);
    const sin = Math.sin(srot);
    unit.levels.forEach((id, level) => {
      if (skipShelfLevels?.[`${unitIndex}:${level}`]) return;
      const scale = shelfItemScaleForBuiltin(id);
      const spacing = shelfItemSpacing(SPACING[id], scale);
      const count = Math.max(1, Math.floor((SHELF.width - 0.24) / spacing));
      const y = (SHELF.levels[level] ?? 0) + SHELF.board / 2;
      for (let i = 0; i < count; i++) {
        const lx = (i - (count - 1) / 2) * spacing;
        const lz = SHELF.depth / 2 - 0.19;
        out[id].push({
          x: sx + lx * cos + lz * sin,
          y,
          z: sz - lx * sin + lz * cos,
          rot: srot + Math.sin(i * 7.3 + level) * 0.06,
          key: `s:${unitIndex}:${level}:${i}`,
          scale,
        });
      }
    });
  });

  const islandOv = fixtureOverrides?.["island"];
  if (!islandOv?.hidden) {
    const crate = (
      id: ProductId,
      cx: number,
      cols: number,
      rows: number,
      dx: number,
      dz: number,
    ) => {
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const p = transformPoint(
            cx + (c - (cols - 1) / 2) * dx,
            ISLAND.z + (r - (rows - 1) / 2) * dz,
            (c * 2.1 + r * 1.3) % 6.28,
            ISLAND,
            islandOv,
          );
          out[id].push({
            x: p.x,
            y: ISLAND.top + 0.03,
            z: p.z,
            rot: p.rot,
            key: `island:${id}:${c}:${r}`,
            scale: 1.16,
          });
        }
      }
    };
    crate("apple", ISLAND.x - 1.18, 4, 5, 0.24, 0.24);
    crate("banana", ISLAND.x, 2, 4, 0.48, 0.3);
    crate("grape", ISLAND.x + 1.18, 3, 4, 0.32, 0.3);
    // Olmalar uyumining ustki qavati
    for (let c = 0; c < 3; c++) {
      for (let r = 0; r < 4; r++) {
        const p = transformPoint(
          ISLAND.x - 1.18 + (c - 1) * 0.24,
          ISLAND.z + (r - 1.5) * 0.24,
          (c + r * 2.4) % 6.28,
          ISLAND,
          islandOv,
        );
        out.apple.push({
          x: p.x,
          y: ISLAND.top + 0.22,
          z: p.z,
          rot: p.rot,
          key: `island_top:apple:${c}:${r}`,
          scale: 1.16,
        });
      }
    }
  }

  const standOv = fixtureOverrides?.["stand"];
  if (!standOv?.hidden) {
    for (let i = 0; i < 3; i++) {
      const p = transformPoint(STAND.x + (i - 1) * 0.56, STAND.z + 0.1, 0, STAND, standOv);
      out.gita.push({
        x: p.x,
        y: STAND.top,
        z: p.z,
        rot: p.rot,
        key: `stand:gita:${i}`,
        scale: 1.16,
      });
    }
  }

  return out;
}

function footprint(x: number, z: number, width: number, depth: number): Box {
  return { minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 };
}

export const COLLIDERS: Box[] = [
  ...SHELVES.map((s) => {
    const turned = Math.abs(Math.sin(s.rot)) > 0.5;
    return footprint(
      s.x,
      s.z,
      turned ? SHELF.depth : SHELF.width,
      turned ? SHELF.width : SHELF.depth,
    );
  }),
  footprint(ISLAND.x, ISLAND.z, ISLAND.width, ISLAND.depth),
  footprint(STAND.x, STAND.z, STAND.width, STAND.depth),
  footprint(COUNTER.x, COUNTER.z, COUNTER.width, COUNTER.depth),
  ...PLANTS.map(([x, z]) => footprint(x, z, 0.7, 0.7)),
];
