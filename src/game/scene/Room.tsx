import { useEffect, useMemo, type RefObject } from "react";
import * as THREE from "three";

import {
  DEFAULT_STORE_SIZE,
  DEFAULT_WALL_SIGNS,
  formatShortPrice,
  resolveBuiltinFixture,
  resolveShelfRailPrice,
  type BuiltinFixtureId,
  type BuiltinFixtureOverride,
  type BuiltinShelfOverrides,
  type CustomProduct,
  type StoreSize,
  type StoreWallSigns,
} from "../sim/admin";
import { COUNTER, ISLAND, PLANTS, ROOM, SHELF, SHELVES, STAND } from "../sim/layout";
import type { StoreTextures } from "./assets";
import { BackWallShowcase } from "./BackWallShowcase";
import { box, merge, paint } from "./geometry";
import type { Focus } from "./Products";
import {
  aisleStopperTexture,
  pricePlacardTexture,
  priceRailTexture,
  promoBoxTexture,
  signTexture,
  superNarxBannerTexture,
  superNarxWobblerTexture,
} from "./textures";

const H = ROOM.height;
const ANTHRACITE = "#252a32";
const ANTHRACITE_DARK = "#1e2229";
const CEILING_DARK = "#22272f";
const DUCT_METAL = "#9aa3ad";
const WALL_LIGHT = "#ebe8e1";
const PROMO_RED = "#e54126";

export const PRICE_RAIL_HEIGHT = 0.086;
export const PRICE_RAIL_OFFSET_Y = -0.022;
export const PRICE_RAIL_OFFSET_Z = SHELF.depth / 2 + 0.014;

/** Industrial supermarket ceiling linear LED bar X coordinates */
function ledStripXsForSize(W: number): number[] {
  if (W <= ROOM.halfW) return [-4.8, 0, 4.8];
  const list: number[] = [];
  const step = 4.8;
  const count = Math.max(3, Math.floor((W * 2 - 2) / step) + 1);
  for (let i = 0; i < count; i++) {
    list.push(-((count - 1) * step) / 2 + i * step);
  }
  return list;
}

function ductZsForSize(D: number): number[] {
  const list: number[] = [];
  const span = D * 2;
  const count = Math.max(3, Math.round(span / 5.2));
  for (let i = 1; i < count; i++) {
    list.push(-D + (span * i) / count);
  }
  return list;
}

function windowXsForSize(W: number): number[] {
  if (W <= ROOM.halfW) return [-5, -1.9, 1.9, 5];
  const list: number[] = [];
  const usable = W * 2 - 3.6;
  const count = Math.max(4, Math.floor(usable / 3.2) + 1);
  for (let i = 0; i < count; i++) {
    list.push(-usable / 2 + (usable * i) / Math.max(1, count - 1));
  }
  return list;
}

/** Single selectable built-in 10-tier gondola shelf with big crisp price-tag rails. */
function BuiltinShelfUnit({
  index,
  id,
  x,
  z,
  rot,
  color,
  shelfOverrides,
  customProducts,
  priceOverrides,
  wobblerMap,
  stopperMap,
}: {
  index: number;
  id: BuiltinFixtureId;
  x: number;
  z: number;
  rot: number;
  color: string;
  shelfOverrides?: BuiltinShelfOverrides | undefined;
  customProducts: CustomProduct[];
  priceOverrides: Record<string, number>;
  wobblerMap: THREE.CanvasTexture;
  stopperMap: THREE.CanvasTexture;
}) {
  const unit = SHELVES[index]!;
  const isCool = index < 3;
  const adminTarget = useMemo(() => ({ kind: "builtin" as const, id }), [id]);

  const tierLabels = useMemo(
    () =>
      SHELF.levels.map((_, level) => {
        const productId = shelfOverrides?.[`${index}:${level}`] ?? unit.levels[level];
        const price = resolveShelfRailPrice(productId, customProducts, priceOverrides);
        return price !== null ? formatShortPrice(price) : "";
      }),
    [index, unit.levels, shelfOverrides, customProducts, priceOverrides],
  );

  const railMaps = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    tierLabels.forEach((lbl) => {
      if (!map.has(lbl)) map.set(lbl, priceRailTexture(lbl || null));
    });
    return map;
  }, [tierLabels]);

  useEffect(() => {
    return () => {
      railMaps.forEach((t) => t.dispose());
    };
  }, [railMaps]);

  const wobblerPicks: [number, number][] =
    index % 2 === 0
      ? [
          [-0.85, 4],
          [0.35, 6],
          [0.95, 2],
        ]
      : [
          [-0.65, 5],
          [0.55, 7],
          [-0.1, 3],
        ];
  const hasStopper = index === 0 || index === 3 || index === 6 || index === 7;
  const stopperX = unit.x < 0 ? 0.45 : -0.45;

  return (
    <group position={[x, 0, z]} rotation-y={rot} userData={{ occluder: true, adminTarget }}>
      {/* 10 shelf decks + top lid */}
      {[...SHELF.levels, SHELF.height - SHELF.board / 2].map((y) => (
        <mesh
          key={`deck-${y}`}
          position={[0, y, 0]}
          castShadow
          receiveShadow
          userData={{ occluder: true, adminTarget }}
        >
          <boxGeometry args={[SHELF.width, SHELF.board, SHELF.depth]} />
          <meshStandardMaterial color={color} roughness={0.48} metalness={0.28} />
        </mesh>
      ))}
      {/* Big crisp price-tag rails */}
      {SHELF.levels.map((y, level) => {
        const lbl = tierLabels[level] ?? "";
        const map = railMaps.get(lbl) ?? null;
        return (
          <mesh
            key={`rail-${level}`}
            position={[0, y + PRICE_RAIL_OFFSET_Y, PRICE_RAIL_OFFSET_Z]}
            raycast={() => null}
          >
            <planeGeometry args={[SHELF.width - 0.08, PRICE_RAIL_HEIGHT]} />
            <meshStandardMaterial
              key={map?.uuid ?? lbl}
              map={map}
              emissive={lbl ? "#ffffff" : "#000000"}
              emissiveMap={lbl ? map : null}
              emissiveIntensity={lbl ? 0.24 : 0}
              roughness={0.36}
              metalness={lbl ? 0.08 : 0.25}
            />
          </mesh>
        );
      })}
      {/* Top canopy overhang */}
      <mesh
        position={[0, SHELF.height - 0.02, SHELF.depth / 2 + 0.02]}
        castShadow
        userData={{ occluder: true, adminTarget }}
      >
        <boxGeometry args={[SHELF.width + 0.04, 0.075, 0.08]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.48} metalness={0.28} />
      </mesh>
      {/* Integrated LED valance under top canopy */}
      <mesh position={[0, SHELF.height - 0.055, SHELF.depth / 2 - 0.03]} raycast={() => null}>
        <boxGeometry args={[SHELF.width - 0.14, 0.022, 0.038]} />
        <meshBasicMaterial
          color={isCool ? [1.5, 1.85, 2.2] : [2.1, 1.8, 1.25]}
          toneMapped={false}
        />
      </mesh>
      {/* Side uprights */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[(side * SHELF.width) / 2, SHELF.height / 2, 0]}
          castShadow
          receiveShadow
          userData={{ occluder: true, adminTarget }}
        >
          <boxGeometry args={[0.055, SHELF.height, SHELF.depth]} />
          <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.48} metalness={0.28} />
        </mesh>
      ))}
      {/* Back panel */}
      <mesh
        position={[0, SHELF.height / 2, -SHELF.depth / 2]}
        castShadow
        receiveShadow
        userData={{ occluder: true, adminTarget }}
      >
        <boxGeometry args={[SHELF.width, SHELF.height, 0.045]} />
        <meshStandardMaterial color="#2e343e" roughness={0.55} metalness={0.2} />
      </mesh>
      {/* Kickplate base */}
      <mesh position={[0, 0.042, -0.02]} userData={{ occluder: true, adminTarget }}>
        <boxGeometry args={[SHELF.width, 0.085, SHELF.depth - 0.04]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.5} metalness={0.25} />
      </mesh>
      {/* Promo wobblers clipped to shelf edge */}
      {wobblerPicks.map(([lx, level], idx) => {
        const ly = SHELF.levels[level] ?? 1.0;
        return (
          <mesh
            key={`w-${idx}`}
            position={[lx, ly - 0.015, SHELF.depth / 2 + 0.046]}
            raycast={() => null}
          >
            <planeGeometry args={[0.19, 0.115]} />
            <meshStandardMaterial
              map={wobblerMap}
              alphaTest={0.2}
              roughness={0.45}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}
      {/* Side aisle stopper */}
      {hasStopper && (
        <mesh
          position={[stopperX, 1.88, SHELF.depth / 2 + 0.14]}
          rotation-y={Math.PI / 2}
          raycast={() => null}
        >
          <planeGeometry args={[0.24, 0.56]} />
          <meshStandardMaterial map={stopperMap} roughness={0.45} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

function PricePlacard({
  title,
  price,
  position,
  rotationY = 0,
  width = 0.52,
}: {
  title: string;
  price: number;
  position: [number, number, number];
  rotationY?: number;
  width?: number;
}) {
  const label = formatShortPrice(price);
  const map = useMemo(() => pricePlacardTexture(title, label), [title, label]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[width + 0.03, width * 0.5 + 0.03, 0.018]} />
        <meshStandardMaterial color="#1f252b" roughness={0.5} />
      </mesh>
      <mesh>
        <planeGeometry args={[width, width * 0.5]} />
        <meshStandardMaterial
          map={map}
          emissive="#ffffff"
          emissiveMap={map}
          emissiveIntensity={0.2}
          roughness={0.35}
        />
      </mesh>
    </group>
  );
}

/** Fruit island, movable/rotatable/recolorable/hidable in Admin mode. */
function BuiltinIsland({
  x,
  z,
  rot,
  color,
  textures,
  promoBoxMap,
  wallSigns,
  priceOverrides,
}: {
  x: number;
  z: number;
  rot: number;
  color: string;
  textures: StoreTextures;
  promoBoxMap: THREE.CanvasTexture;
  wallSigns: StoreWallSigns;
  priceOverrides: Record<string, number>;
}) {
  const adminTarget = useMemo(() => ({ kind: "builtin" as const, id: "island" as const }), []);
  const tinted = color.toLowerCase() !== "#5c4632";
  const applePrice = priceOverrides["apple"];
  const bananaPrice = priceOverrides["banana"];
  const grapePrice = priceOverrides["grape"];

  return (
    <group position={[x, 0, z]} rotation-y={rot} userData={{ occluder: true, adminTarget }}>
      {/* Cardboard promo base */}
      <mesh
        position={[0, ISLAND.top / 2 + 0.02, 0]}
        castShadow
        receiveShadow
        userData={{ occluder: true, adminTarget }}
      >
        <boxGeometry args={[ISLAND.width - 0.14, ISLAND.top - 0.12, ISLAND.depth - 0.14]} />
        <meshStandardMaterial map={promoBoxMap} roughness={0.88} />
      </mesh>
      {/* Tabletop */}
      <mesh
        position={[0, ISLAND.top - 0.03, 0]}
        castShadow
        receiveShadow
        userData={{ occluder: true, surface: true, adminTarget }}
      >
        <boxGeometry args={[ISLAND.width, 0.06, ISLAND.depth]} />
        <meshStandardMaterial
          map={tinted ? null : textures.darkWood}
          color={tinted ? color : "#ffffff"}
          roughness={0.5}
        />
      </mesh>
      {/* Fruit crate rims */}
      {[-1.18, 0, 1.18].map((cx) => (
        <group key={cx} position={[cx, ISLAND.top + 0.07, 0]}>
          {[-1, 1].map((s) => (
            <mesh key={`z-${s}`} position={[0, 0, s * 0.63]} castShadow userData={{ adminTarget }}>
              <boxGeometry args={[1.08, 0.14, 0.05]} />
              <meshStandardMaterial
                map={tinted ? null : textures.darkWood}
                color={tinted ? color : "#ffffff"}
                roughness={0.5}
              />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`x-${s}`} position={[s * 0.53, 0, 0]} castShadow userData={{ adminTarget }}>
              <boxGeometry args={[0.05, 0.14, 1.26]} />
              <meshStandardMaterial
                map={tinted ? null : textures.darkWood}
                color={tinted ? color : "#ffffff"}
                roughness={0.5}
              />
            </mesh>
          ))}
        </group>
      ))}
      {/* Kickplate */}
      <mesh position={[0, 0.05, 0]} userData={{ adminTarget }}>
        <boxGeometry args={[ISLAND.width - 0.08, 0.1, ISLAND.depth - 0.08]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.55} metalness={0.18} />
      </mesh>
      {/* Red promo rim trim */}
      <mesh position={[0, ISLAND.top - 0.065, 0]} userData={{ adminTarget }}>
        <boxGeometry args={[ISLAND.width + 0.02, 0.035, ISLAND.depth + 0.02]} />
        <meshStandardMaterial color={PROMO_RED} roughness={0.5} metalness={0.15} />
      </mesh>
      <Sign
        title={wallSigns.fruits.title}
        subtitle={wallSigns.fruits.subtitle}
        color={wallSigns.fruits.color}
        width={1.6}
        position={[0, 0.45, ISLAND.depth / 2 + 0.008]}
      />
      {/* Price placards (only shown when store owner sets prices) */}
      {typeof applePrice === "number" && applePrice > 0 && (
        <PricePlacard
          title="Olma"
          price={applePrice}
          position={[-1.18, ISLAND.top + 0.12, ISLAND.depth / 2 + 0.04]}
        />
      )}
      {typeof bananaPrice === "number" && bananaPrice > 0 && (
        <PricePlacard
          title="Banan"
          price={bananaPrice}
          position={[0, ISLAND.top + 0.12, ISLAND.depth / 2 + 0.04]}
        />
      )}
      {typeof grapePrice === "number" && grapePrice > 0 && (
        <PricePlacard
          title="Uzum"
          price={grapePrice}
          position={[1.18, ISLAND.top + 0.12, ISLAND.depth / 2 + 0.04]}
        />
      )}
    </group>
  );
}

/** Book stand, movable/rotatable/recolorable/hidable in Admin mode. */
function BuiltinStand({
  x,
  z,
  rot,
  color,
  textures,
  wallSigns,
  priceOverrides,
}: {
  x: number;
  z: number;
  rot: number;
  color: string;
  textures: StoreTextures;
  wallSigns: StoreWallSigns;
  priceOverrides: Record<string, number>;
}) {
  const adminTarget = useMemo(() => ({ kind: "builtin" as const, id: "stand" as const }), []);
  const tinted = color.toLowerCase() !== "#5c4632";
  const gitaPrice = priceOverrides["gita"];

  return (
    <group position={[x, 0, z]} rotation-y={rot} userData={{ occluder: true, adminTarget }}>
      <mesh
        position={[0, STAND.top - 0.035, 0]}
        castShadow
        receiveShadow
        userData={{ occluder: true, surface: true, adminTarget }}
      >
        <boxGeometry args={[STAND.width, 0.07, STAND.depth]} />
        <meshStandardMaterial
          map={tinted ? null : textures.darkWood}
          color={tinted ? color : "#ffffff"}
          roughness={0.5}
        />
      </mesh>
      <mesh
        position={[0, (STAND.top - 0.18) / 2 + 0.08, 0]}
        castShadow
        receiveShadow
        userData={{ occluder: true, adminTarget }}
      >
        <boxGeometry args={[STAND.width - 0.16, STAND.top - 0.18, STAND.depth - 0.16]} />
        <meshStandardMaterial
          map={tinted ? null : textures.darkWood}
          color={tinted ? color : "#ffffff"}
          roughness={0.5}
        />
      </mesh>
      <mesh position={[0, 0.05, 0]} userData={{ adminTarget }}>
        <boxGeometry args={[STAND.width - 0.1, 0.1, STAND.depth - 0.1]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.55} metalness={0.18} />
      </mesh>
      <Sign
        title={wallSigns.books.title}
        subtitle={wallSigns.books.subtitle}
        color={wallSigns.books.color}
        width={1.2}
        position={[0, 0.55, STAND.depth / 2 - 0.06]}
      />
      {typeof gitaPrice === "number" && gitaPrice > 0 && (
        <PricePlacard
          title="Kitob"
          price={gitaPrice}
          position={[0, STAND.top - 0.18, STAND.depth / 2 + 0.04]}
          width={0.48}
        />
      )}
    </group>
  );
}

/** Checkout counter with POS terminal & radio, movable/rotatable/recolorable/hidable in Admin mode. */
function BuiltinCounter({
  x,
  z,
  rot,
  color,
  textures,
  wallSigns,
}: {
  x: number;
  z: number;
  rot: number;
  color: string;
  textures: StoreTextures;
  wallSigns: StoreWallSigns;
}) {
  const adminTarget = useMemo(() => ({ kind: "builtin" as const, id: "counter" as const }), []);
  const tinted = color.toLowerCase() !== "#5c4632";

  return (
    <group position={[x, 0, z]} rotation-y={rot} userData={{ occluder: true, adminTarget }}>
      <mesh
        position={[0, COUNTER.top - 0.035, 0]}
        castShadow
        receiveShadow
        userData={{ occluder: true, surface: true, adminTarget }}
      >
        <boxGeometry args={[COUNTER.width, 0.07, COUNTER.depth]} />
        <meshStandardMaterial
          map={tinted ? null : textures.darkWood}
          color={tinted ? color : "#ffffff"}
          roughness={0.5}
        />
      </mesh>
      <mesh
        position={[0, (COUNTER.top - 0.18) / 2 + 0.08, 0]}
        castShadow
        receiveShadow
        userData={{ occluder: true, adminTarget }}
      >
        <boxGeometry args={[COUNTER.width - 0.16, COUNTER.top - 0.18, COUNTER.depth - 0.16]} />
        <meshStandardMaterial
          map={tinted ? null : textures.darkWood}
          color={tinted ? color : "#ffffff"}
          roughness={0.5}
        />
      </mesh>
      <mesh position={[0, 0.05, 0]} userData={{ adminTarget }}>
        <boxGeometry args={[COUNTER.width - 0.1, 0.1, COUNTER.depth - 0.1]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.55} metalness={0.18} />
      </mesh>
      {/* Checkout POS terminal */}
      <mesh position={[0.72, COUNTER.top + 0.03, 0]} userData={{ adminTarget }}>
        <boxGeometry args={[0.3, 0.06, 0.26]} />
        <meshStandardMaterial color="#1f252b" roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh position={[0.72, COUNTER.top + 0.18, 0.06]} userData={{ adminTarget }}>
        <boxGeometry args={[0.28, 0.2, 0.04]} />
        <meshStandardMaterial color="#1f252b" roughness={0.5} metalness={0.25} />
      </mesh>
      {/* Counter radio */}
      <group position={[-0.78, COUNTER.top + 0.11, 0.12]} userData={{ adminTarget }}>
        <mesh castShadow>
          <boxGeometry args={[0.32, 0.2, 0.16]} />
          <meshStandardMaterial color="#252a32" roughness={0.42} metalness={0.25} />
        </mesh>
        <mesh position={[-0.06, 0, 0.084]}>
          <boxGeometry args={[0.14, 0.13, 0.01]} />
          <meshStandardMaterial color="#d2a85f" metalness={0.45} roughness={0.5} />
        </mesh>
        <mesh position={[0.09, 0.025, 0.084]}>
          <planeGeometry args={[0.1, 0.045]} />
          <meshBasicMaterial color="#e8b84b" />
        </mesh>
      </group>
      <Sign
        title={wallSigns.checkout.title}
        subtitle={wallSigns.checkout.subtitle}
        color={wallSigns.checkout.color}
        width={1.4}
        position={[0, 0.6, -COUNTER.depth / 2 + 0.06]}
        rotation={Math.PI}
      />
    </group>
  );
}

/** Built-in corner plant, movable/rotatable/recolorable/hidable in Admin mode. */
function BuiltinPlant({
  id,
  x,
  z,
  rot,
  color,
}: {
  id: BuiltinFixtureId;
  x: number;
  z: number;
  rot: number;
  color: string;
}) {
  const adminTarget = useMemo(() => ({ kind: "builtin" as const, id }), [id]);
  const foliageGeo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const r = 0.08 + (i % 4) * 0.075;
      parts.push(
        paint(
          new THREE.SphereGeometry(0.2 - (i % 3) * 0.035, 10, 8)
            .scale(1, 1.35, 1)
            .translate(Math.cos(a) * r, 0.75 + (i % 6) * 0.14, Math.sin(a) * r),
          i % 2 ? color : "#2f6a3b",
        ),
      );
    }
    return merge(parts);
  }, [color]);
  useEffect(() => () => foliageGeo.dispose(), [foliageGeo]);

  return (
    <group position={[x, 0, z]} rotation-y={rot} userData={{ occluder: true, adminTarget }}>
      <mesh
        position={[0, 0.28, 0]}
        castShadow
        receiveShadow
        userData={{ occluder: true, adminTarget }}
      >
        <cylinderGeometry args={[0.32, 0.24, 0.56, 16]} />
        <meshStandardMaterial color="#2f353d" roughness={0.62} metalness={0.18} />
      </mesh>
      <mesh geometry={foliageGeo} castShadow userData={{ adminTarget }}>
        <meshStandardMaterial vertexColors roughness={0.78} />
      </mesh>
    </group>
  );
}

/** Ghost preview box when moving a built-in fixture in Admin mode. */
export function BuiltinFixtureGhost({
  width,
  depth,
  height,
  x,
  z,
  rot,
  valid,
}: {
  width: number;
  depth: number;
  height: number;
  x: number;
  z: number;
  rot: number;
  valid: boolean;
}) {
  return (
    <group position={[x, 0, z]} rotation-y={rot} raycast={() => null}>
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[width, height, depth]} />
        <meshBasicMaterial
          color={valid ? "#2f9e66" : "#d94336"}
          transparent
          opacity={0.32}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width + 0.14, depth + 0.14]} />
        <meshBasicMaterial
          color={valid ? "#2f9e66" : "#d94336"}
          transparent
          opacity={0.48}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Industrial ceiling galvanized HVAC ducts, ceiling steel hangers, and black light tracks. */
function ceilingDuctsGeometry(W: number, D: number) {
  const parts: THREE.BufferGeometry[] = [];
  const ductY = H - 0.34;
  for (const z of ductZsForSize(D)) {
    parts.push(box([W * 2 - 0.6, 0.38, 0.56], [0, ductY, z], DUCT_METAL));
    for (let x = -W + 1.8; x <= W - 1.8; x += 2.6) {
      parts.push(box([0.05, 0.44, 0.62], [x, ductY, z], "#7d8791"));
      parts.push(box([0.03, 0.38, 0.03], [x, H - 0.19, z - 0.29], "#4b525c"));
      parts.push(box([0.03, 0.38, 0.03], [x, H - 0.19, z + 0.29], "#4b525c"));
    }
  }
  for (const x of [-W + 1.15, W - 1.15]) {
    parts.push(
      paint(
        new THREE.CylinderGeometry(0.14, 0.14, D * 2 - 0.8, 14)
          .rotateX(Math.PI / 2)
          .translate(x, H - 0.32, 0),
        "#aeb7c0",
      ),
    );
  }
  return merge(parts);
}

/** Suspended dark aluminum LED fixture housings & track spotlight heads. */
function fixtureHousingGeometry(W: number, D: number) {
  const parts: THREE.BufferGeometry[] = [];
  const ledY = H - 0.72;
  for (const x of ledStripXsForSize(W)) {
    parts.push(box([0.14, 0.06, D * 2 - 1.8], [x, ledY + 0.035, 0], "#1c2026"));
    for (let z = -D + 2; z <= D - 2; z += 3.5) {
      parts.push(box([0.018, 0.72, 0.018], [x, H - 0.36, z], "#3a404a"));
    }
  }
  for (const z of [-2.4, 2.2]) {
    parts.push(box([W * 2 - 2.4, 0.04, 0.05], [0, H - 0.82, z], "#1a1e24"));
    for (const sx of [-4.2, -1.6, 1.6, 4.2]) {
      if (Math.abs(sx) > W - 1.2) continue;
      parts.push(
        paint(
          new THREE.CylinderGeometry(0.055, 0.07, 0.16, 12)
            .rotateX(0.35)
            .translate(sx, H - 0.94, z),
          "#1f242b",
        ),
      );
    }
  }
  return merge(parts);
}

/** Glowing continuous linear LED diffuser bars. */
function ledBarsGeometry(W: number, D: number) {
  const parts: THREE.BufferGeometry[] = [];
  const ledY = H - 0.72;
  for (const x of ledStripXsForSize(W)) {
    parts.push(box([0.085, 0.025, D * 2 - 2.0], [x, ledY, 0]));
  }
  for (const z of [-4.2, 0, 4.2]) {
    if (Math.abs(z) > D - 1.4) continue;
    parts.push(box([W * 2 - 3.6, 0.02, 0.06], [0, ledY, z]));
  }
  return merge(parts);
}

function paintedTrimGeometry(W: number, D: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(box([0.07, 0.9, D * 2], [s * (W - 0.035), H - 0.45, 0], ANTHRACITE_DARK));
    parts.push(box([0.08, 0.14, D * 2], [s * (W - 0.04), 0.07, 0], ANTHRACITE_DARK));
    parts.push(box([0.09, 0.06, D * 2], [s * (W - 0.045), H - 0.92, 0], PROMO_RED));
  }
  parts.push(box([W * 2, 0.95, 0.08], [0, H - 0.475, -D + 0.04], ANTHRACITE_DARK));
  parts.push(box([W * 2, 0.06, 0.09], [0, H - 0.95, -D + 0.045], PROMO_RED));
  parts.push(box([W * 2, 0.14, 0.08], [0, 0.07, -D + 0.04], ANTHRACITE_DARK));
  parts.push(box([W * 2, 0.85, 0.08], [0, H - 0.425, D - 0.04], ANTHRACITE_DARK));
  parts.push(box([W * 2, 0.14, 0.08], [0, 0.07, D - 0.04], ANTHRACITE_DARK));
  return merge(parts);
}

/** Suspended bold red-orange promo banners ("SUPER NARX / Hafta taklifi") hanging from the ceiling. */
function HangingPromoBanners({ W }: { W: number }) {
  const banners = useMemo(
    () => [
      {
        key: "promo-left",
        pos: [-Math.min(2.6, W * 0.36), 3.34, -0.5] as [number, number, number],
        rotY: 0,
        headline: "Hafta taklifi",
        ovalTop: "SUPER",
        ovalBottom: "NARX",
        bg: "#ef4326",
        h: 0.86,
      },
      {
        key: "promo-center",
        pos: [0, 3.44, -3.1] as [number, number, number],
        rotY: 0,
        headline: "Super narx",
        ovalTop: "ENG ZO‘R",
        ovalBottom: "AKSIYA",
        bg: "#f04926",
        h: 0.78,
      },
      {
        key: "promo-right",
        pos: [Math.min(2.6, W * 0.36), 3.34, -0.5] as [number, number, number],
        rotY: 0,
        headline: "Yangi hosil",
        ovalTop: "HAR",
        ovalBottom: "KUNI",
        bg: "#e93e24",
        h: 0.86,
      },
    ],
    [W],
  );

  const maps = useMemo(
    () =>
      banners.map((b) => ({
        key: b.key,
        tex: superNarxBannerTexture(b.headline, b.ovalTop, b.ovalBottom, b.bg),
      })),
    [banners],
  );

  useEffect(() => () => maps.forEach((m) => m.tex.dispose()), [maps]);

  const mapByKey = useMemo(() => new Map(maps.map((m) => [m.key, m.tex])), [maps]);

  return (
    <group>
      {banners.map((b) => {
        const w = 0.72;
        const h = b.h;
        const wireLen = Math.max(0.1, H - (b.pos[1] + h / 2));
        return (
          <group key={b.key} position={b.pos} rotation-y={b.rotY}>
            <mesh>
              <planeGeometry args={[w, h]} />
              <meshStandardMaterial
                map={mapByKey.get(b.key) ?? null}
                roughness={0.45}
                side={THREE.DoubleSide}
              />
            </mesh>
            {[-w * 0.38, w * 0.38].map((wx) => (
              <mesh key={wx} position={[wx, h / 2 + wireLen / 2, 0]}>
                <cylinderGeometry args={[0.005, 0.005, wireLen, 6]} />
                <meshStandardMaterial color="#b9c0c7" metalness={0.7} roughness={0.35} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function Sign({
  title,
  subtitle = "",
  color = ANTHRACITE,
  width,
  position,
  rotation = 0,
}: {
  title: string;
  subtitle?: string;
  color?: string;
  width: number;
  position: [number, number, number];
  rotation?: number;
}) {
  const map = useMemo(() => signTexture(title, subtitle, color), [title, subtitle, color]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={position} rotation-y={rotation}>
      <planeGeometry args={[width, width / 4]} />
      <meshStandardMaterial map={map} roughness={0.55} />
    </mesh>
  );
}

function Windows({ W, D }: { W: number; D: number }) {
  const xs = useMemo(() => windowXsForSize(W), [W]);
  return (
    <group position={[0, 0, D - 0.02]} rotation-y={Math.PI}>
      {xs.map((x) => (
        <group key={x} position={[x, 1.9, 0]}>
          <mesh>
            <planeGeometry args={[2.3, 2.5]} />
            <meshBasicMaterial color="#e8f3fa" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.07, 2.5, 0.04]} />
            <meshStandardMaterial color={ANTHRACITE_DARK} />
          </mesh>
          <mesh position={[0, 0.4, 0.02]}>
            <boxGeometry args={[2.36, 0.07, 0.04]} />
            <meshStandardMaterial color={ANTHRACITE_DARK} />
          </mesh>
          <mesh position={[0, -1.3, 0.05]}>
            <boxGeometry args={[2.5, 0.12, 0.14]} />
            <meshStandardMaterial color={ANTHRACITE_DARK} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function WallSpeaker({
  position,
  rotationY,
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh>
        <boxGeometry args={[0.26, 0.36, 0.16]} />
        <meshStandardMaterial color="#1f252b" roughness={0.45} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.04, 0.084]}>
        <cylinderGeometry args={[0.075, 0.075, 0.015, 18]} />
        <meshStandardMaterial color="#3c444d" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.09, 0.084]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.032, 0.032, 0.015, 14]} />
        <meshStandardMaterial color="#d2a85f" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0.085, 0.135, 0.082]}>
        <sphereGeometry args={[0.01, 8, 8]} />
        <meshBasicMaterial color="#e9b949" />
      </mesh>
    </group>
  );
}

const EMPTY_PRODUCTS: CustomProduct[] = [];
const EMPTY_PRICES: Record<string, number> = {};
const EMPTY_KEYS: ReadonlySet<string> = new Set();

export function Room({
  textures,
  roomSize = DEFAULT_STORE_SIZE,
  wallSigns = DEFAULT_WALL_SIGNS,
  shelfOverrides,
  fixtureOverrides,
  customProducts = EMPTY_PRODUCTS,
  priceOverrides = EMPTY_PRICES,
  focus,
  takenKeys = EMPTY_KEYS,
}: {
  textures: StoreTextures;
  roomSize?: StoreSize;
  wallSigns?: StoreWallSigns;
  shelfOverrides?: BuiltinShelfOverrides | undefined;
  fixtureOverrides?: Partial<Record<BuiltinFixtureId, BuiltinFixtureOverride>> | undefined;
  customProducts?: CustomProduct[];
  priceOverrides?: Record<string, number>;
  focus: RefObject<Focus>;
  takenKeys?: ReadonlySet<string>;
}) {
  const W = roomSize.halfW;
  const D = roomSize.halfD;

  const painted = useMemo(() => paintedTrimGeometry(W, D), [W, D]);
  const ducts = useMemo(() => ceilingDuctsGeometry(W, D), [W, D]);
  const housings = useMemo(() => fixtureHousingGeometry(W, D), [W, D]);
  const ledBars = useMemo(() => ledBarsGeometry(W, D), [W, D]);
  const promoBoxMap = useMemo(() => promoBoxTexture("YANGI HOSIL", "004"), []);
  const wobblerMap = useMemo(() => superNarxWobblerTexture("Super Narx"), []);
  const stopperMap = useMemo(() => aisleStopperTexture("SUPER NARX", "Har kuni yangi"), []);

  const floorMap = useMemo(() => {
    const t = textures.floor.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(
      (textures.floor.repeat.x * W) / ROOM.halfW,
      (textures.floor.repeat.y * D) / ROOM.halfD,
    );
    t.needsUpdate = true;
    return t;
  }, [textures.floor, W, D]);

  const floorRoughMap = useMemo(() => {
    const t = textures.floorRoughness.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(
      (textures.floorRoughness.repeat.x * W) / ROOM.halfW,
      (textures.floorRoughness.repeat.y * D) / ROOM.halfD,
    );
    t.needsUpdate = true;
    return t;
  }, [textures.floorRoughness, W, D]);

  useEffect(() => () => painted.dispose(), [painted]);
  useEffect(() => () => ducts.dispose(), [ducts]);
  useEffect(() => () => housings.dispose(), [housings]);
  useEffect(() => () => ledBars.dispose(), [ledBars]);
  useEffect(() => () => promoBoxMap.dispose(), [promoBoxMap]);
  useEffect(() => () => wobblerMap.dispose(), [wobblerMap]);
  useEffect(() => () => stopperMap.dispose(), [stopperMap]);
  useEffect(() => () => floorMap.dispose(), [floorMap]);
  useEffect(() => () => floorRoughMap.dispose(), [floorRoughMap]);

  const island = resolveBuiltinFixture("island", fixtureOverrides);
  const stand = resolveBuiltinFixture("stand", fixtureOverrides);
  const counter = resolveBuiltinFixture("counter", fixtureOverrides);

  return (
    <group>
      {/* Glossy warm-cream supermarket porcelain tile floor reflecting overhead LED bars */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow userData={{ floor: true, surface: true }}>
        <planeGeometry args={[W * 2, D * 2]} />
        <meshStandardMaterial
          map={floorMap}
          roughnessMap={floorRoughMap}
          roughness={1}
          metalness={0.05}
          envMapIntensity={1.25}
        />
      </mesh>

      {/* Exposed dark charcoal industrial ceiling */}
      <mesh rotation-x={Math.PI / 2} position-y={H}>
        <planeGeometry args={[W * 2, D * 2]} />
        <meshStandardMaterial color={CEILING_DARK} roughness={0.92} metalness={0.08} />
      </mesh>

      {/* Crisp bright modern supermarket walls */}
      <mesh position={[0, H / 2, -D]} receiveShadow>
        <planeGeometry args={[W * 2, H]} />
        <meshStandardMaterial color={WALL_LIGHT} roughness={0.86} />
      </mesh>
      <mesh position={[0, H / 2, D]} rotation-y={Math.PI}>
        <planeGeometry args={[W * 2, H]} />
        <meshStandardMaterial color={WALL_LIGHT} roughness={0.86} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * W, H / 2, 0]} rotation-y={(-s * Math.PI) / 2} receiveShadow>
          <planeGeometry args={[D * 2, H]} />
          <meshStandardMaterial color={WALL_LIGHT} roughness={0.86} />
        </mesh>
      ))}

      {/* Individually selectable/editable built-in 10-tier gondola shelves */}
      {SHELVES.map((_, idx) => {
        const id = `shelf_${idx}` as BuiltinFixtureId;
        const f = resolveBuiltinFixture(id, fixtureOverrides);
        if (f.hidden) return null;
        return (
          <BuiltinShelfUnit
            key={id}
            index={idx}
            id={id}
            x={f.x}
            z={f.z}
            rot={f.rot}
            color={f.color}
            shelfOverrides={shelfOverrides}
            customProducts={customProducts}
            priceOverrides={priceOverrides}
            wobblerMap={wobblerMap}
            stopperMap={stopperMap}
          />
        );
      })}

      {/* Individually selectable/editable built-in fruit island */}
      {!island.hidden && (
        <BuiltinIsland
          x={island.x}
          z={island.z}
          rot={island.rot}
          color={island.color}
          textures={textures}
          promoBoxMap={promoBoxMap}
          wallSigns={wallSigns}
          priceOverrides={priceOverrides}
        />
      )}

      {/* Individually selectable/editable built-in book stand */}
      {!stand.hidden && (
        <BuiltinStand
          x={stand.x}
          z={stand.z}
          rot={stand.rot}
          color={stand.color}
          textures={textures}
          wallSigns={wallSigns}
          priceOverrides={priceOverrides}
        />
      )}

      {/* Individually selectable/editable built-in checkout counter */}
      {!counter.hidden && (
        <BuiltinCounter
          x={counter.x}
          z={counter.z}
          rot={counter.rot}
          color={counter.color}
          textures={textures}
          wallSigns={wallSigns}
        />
      )}

      {/* Individually selectable/editable built-in corner plants */}
      {PLANTS.map((_, idx) => {
        const id = `plant_${idx}` as BuiltinFixtureId;
        const f = resolveBuiltinFixture(id, fixtureOverrides);
        if (f.hidden) return null;
        return <BuiltinPlant key={id} id={id} x={f.x} z={f.z} rot={f.rot} color={f.color} />;
      })}

      {/* Room architectural wall bands & baseboards */}
      <mesh geometry={painted} castShadow receiveShadow userData={{ occluder: true }}>
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.18} />
      </mesh>

      {/* Exposed galvanized HVAC ducts + suspended dark LED fixtures + glowing linear light bars */}
      <mesh geometry={ducts}>
        <meshStandardMaterial vertexColors roughness={0.42} metalness={0.62} />
      </mesh>
      <mesh geometry={housings}>
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.45} />
      </mesh>
      <mesh geometry={ledBars}>
        <meshBasicMaterial color={[2.1, 2.02, 1.88]} toneMapped={false} />
      </mesh>

      {/* Hanging red-orange "SUPER NARX / Hafta taklifi" banners */}
      <HangingPromoBanners W={W} />

      <Windows W={W} D={D} />

      {/* Photo-matched back-wall showcase: Ramen gondola, Red "Yanada arzon narx!" rack, Teal endcap & Snack gondola */}
      <BackWallShowcase
        halfD={D}
        focus={focus}
        takenKeys={takenKeys}
        priceOverrides={priceOverrides}
      />

      {/* Back wall main fascia header */}
      <Sign
        title={wallSigns.main.title}
        subtitle={wallSigns.main.subtitle}
        color={wallSigns.main.color}
        width={5.6}
        position={[0, 3.68, -D + 0.09]}
      />
      {/* Framed back wall art */}
      <mesh position={[0, 1.92, -D + 0.03]}>
        <boxGeometry args={[2.06, 1.48, 0.04]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} metalness={0.45} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.92, -D + 0.06]}>
        <planeGeometry args={[1.9, 1.34]} />
        <meshStandardMaterial map={textures.painting} roughness={0.55} />
      </mesh>

      {/* Store radio wall speakers */}
      <WallSpeaker position={[-W + 0.1, 2.95, -D + 1.5]} rotationY={Math.PI / 2} />
      <WallSpeaker position={[W - 0.1, 2.95, -D + 1.5]} rotationY={-Math.PI / 2} />

      {/* Wall aisle header signs */}
      <Sign
        title={wallSigns.dairy.title}
        subtitle={wallSigns.dairy.subtitle}
        color={wallSigns.dairy.color}
        width={3.2}
        position={[-W + 0.08, SHELF.height + 0.48, -0.3]}
        rotation={Math.PI / 2}
      />
      <Sign
        title={wallSigns.bakery.title}
        subtitle={wallSigns.bakery.subtitle}
        color={wallSigns.bakery.color}
        width={3.2}
        position={[W - 0.08, SHELF.height + 0.48, -0.3]}
        rotation={-Math.PI / 2}
      />
      <Sign
        title={wallSigns.breakfast.title}
        subtitle={wallSigns.breakfast.subtitle}
        color={wallSigns.breakfast.color}
        width={2.2}
        position={[-2.5, SHELF.height + 0.42, -3.2]}
      />
      <Sign
        title={wallSigns.sweets.title}
        subtitle={wallSigns.sweets.subtitle}
        color={wallSigns.sweets.color}
        width={2.2}
        position={[2.5, SHELF.height + 0.42, -3.2]}
      />
    </group>
  );
}
