import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

import { formatShortPrice } from "../sim/admin";
import {
  BACK_WALL_LEVELS,
  BACK_WALL_SHOWCASE,
  backWallProductSpots,
  type ShowcaseProductId,
  type ShowcaseSpot,
} from "../sim/layout";
import type { Focus } from "./Products";
import {
  detergentBagTexture,
  paperTowelPackTexture,
  priceRailTexture,
  promoHeaderBoardTexture,
  promoPillTexture,
  promoSidePanelTexture,
  ramenPackageTexture,
  ramenStopperTexture,
  snackBoxTexture,
  superNarxWobblerTexture,
  tealSideStripTexture,
  toiletPaperPackTexture,
} from "./textures";

const ANTHRACITE = "#20242b";
const ANTHRACITE_DARK = "#171a20";
const CREAM_SHELF = "#ece6da";
const PROMO_RED = "#c92028";
const TEAL_DARK = "#1c4a46";

const RAIL_HEIGHT = 0.068;
const RAIL_OFFSET_Y = -0.016;

const dummy = new THREE.Object3D();

function placeSpot(mesh: THREE.InstancedMesh, index: number, it: ShowcaseSpot, lift = 1) {
  dummy.position.set(it.x, it.y, it.z);
  dummy.rotation.set(0, it.ry ?? 0, 0);
  dummy.scale.set((it.sx ?? 1) * lift, (it.sy ?? 1) * lift, (it.sz ?? 1) * lift);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

function PickableShowcaseInstanced({
  productId,
  geometry,
  texture,
  spots,
  takenKeys,
  focus,
  roughness = 0.42,
  metalness = 0.05,
  color = "#ffffff",
}: {
  productId: ShowcaseProductId;
  geometry: THREE.BufferGeometry;
  texture?: THREE.Texture | null;
  spots: ShowcaseSpot[];
  takenKeys: ReadonlySet<string>;
  focus: RefObject<Focus>;
  roughness?: number;
  metalness?: number;
  color?: string;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const lifted = useRef<number | null>(null);

  const visible = useMemo(() => {
    if (takenKeys.size === 0) return spots;
    return spots.filter((s) => !takenKeys.has(s.key));
  }, [spots, takenKeys]);

  const slotKeys = useMemo(() => visible.map((s) => s.key), [visible]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.count = visible.length;
    mesh.userData["slotKeys"] = slotKeys;
    visible.forEach((it, i) => placeSpot(mesh, i, it, 1));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    lifted.current = null;
  }, [visible, slotKeys]);

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const next = focus.current?.id === productId ? focus.current.instance : null;
    if (next === lifted.current) return;
    if (lifted.current !== null && lifted.current < visible.length) {
      const prev = visible[lifted.current];
      if (prev) placeSpot(mesh, lifted.current, prev, 1);
    }
    if (next !== null && next < visible.length) {
      const curr = visible[next];
      if (curr) placeSpot(mesh, next, curr, 1.16);
    }
    lifted.current = next;
  });

  if (spots.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, spots.length]}
      userData={{ productId, slotKeys }}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        map={texture ?? null}
        color={color}
        roughness={roughness}
        metalness={metalness}
      />
    </instancedMesh>
  );
}

function useShelfRailMaps(
  productIds: readonly ShowcaseProductId[],
  priceOverrides: Record<string, number>,
) {
  const labels = useMemo(
    () =>
      productIds.map((id) => {
        const price = priceOverrides[id];
        return typeof price === "number" && Number.isFinite(price) && price > 0
          ? formatShortPrice(price)
          : "";
      }),
    [productIds, priceOverrides],
  );

  const maps = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    labels.forEach((lbl) => {
      if (!map.has(lbl)) map.set(lbl, priceRailTexture(lbl || null));
    });
    return map;
  }, [labels]);

  useEffect(() => {
    return () => {
      maps.forEach((t) => t.dispose());
    };
  }, [maps]);

  return { labels, maps };
}

function ShowcasePriceRail({
  width,
  y,
  z,
  label,
  map,
}: {
  width: number;
  y: number;
  z: number;
  label: string;
  map: THREE.CanvasTexture | null;
}) {
  return (
    <mesh position={[0, y, z]} raycast={() => null}>
      <planeGeometry args={[width, RAIL_HEIGHT]} />
      <meshStandardMaterial
        key={map?.uuid ?? label}
        map={map}
        emissive={label ? "#ffffff" : "#000000"}
        emissiveMap={label ? map : null}
        emissiveIntensity={label ? 0.24 : 0}
        roughness={0.36}
        metalness={label ? 0.08 : 0.25}
      />
    </mesh>
  );
}

const RED_TIER_PRODUCTS: readonly ShowcaseProductId[] = [
  "bw_toilet_paper",
  "bw_paper_towel",
  "bw_paper_towel",
  "bw_paste_tub",
  "bw_detergent",
  "bw_detergent",
];

const TEAL_TIER_PRODUCTS: readonly ShowcaseProductId[] = [
  "bw_tea_box",
  "bw_cocoa_box",
  "bw_care_box",
  "bw_tea_box",
  "bw_cocoa_box",
  "bw_care_box",
];

const RAMEN_TIER_PRODUCTS: readonly ShowcaseProductId[] = [
  "bw_noodle_orange",
  "bw_noodle_green",
  "bw_noodle_orange",
  "bw_noodle_green",
  "bw_noodle_orange",
  "bw_ramen_red",
  "bw_ramen_gold",
];

const SNACK_TIER_PRODUCTS: readonly ShowcaseProductId[] = [
  "bw_biscuit",
  "bw_wafer",
  "bw_chips",
  "bw_cookie",
  "bw_biscuit",
  "bw_wafer",
  "bw_chips",
];

function RedPromoEndcap({
  x,
  z,
  width,
  depth,
  height,
  spots,
  takenKeys,
  focus,
  priceOverrides,
}: {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  spots: Record<ShowcaseProductId, ShowcaseSpot[]>;
  takenKeys: ReadonlySet<string>;
  focus: RefObject<Focus>;
  priceOverrides: Record<string, number>;
}) {
  const headerTex = useMemo(promoHeaderBoardTexture, []);
  const sideTex = useMemo(promoSidePanelTexture, []);
  const pillLeftTex = useMemo(() => promoPillTexture("Uy va ro‘zg‘or", "Kundalik tovarlar"), []);
  const pillRightTex = useMemo(() => promoPillTexture("Super chegirma", "Hafta taklifi"), []);
  const detergentTex = useMemo(detergentBagTexture, []);
  const towelTex = useMemo(paperTowelPackTexture, []);
  const toiletTex = useMemo(toiletPaperPackTexture, []);

  const bagGeo = useMemo(() => new THREE.BoxGeometry(0.185, 0.27, 0.095), []);
  const tubGeo = useMemo(() => new THREE.CylinderGeometry(0.088, 0.082, 0.16, 16), []);
  const towelGeo = useMemo(() => new THREE.BoxGeometry(0.225, 0.25, 0.18), []);
  const tissueGeo = useMemo(() => new THREE.BoxGeometry(0.27, 0.2, 0.22), []);

  useEffect(
    () => () => {
      headerTex.dispose();
      sideTex.dispose();
      pillLeftTex.dispose();
      pillRightTex.dispose();
      detergentTex.dispose();
      towelTex.dispose();
      toiletTex.dispose();
      bagGeo.dispose();
      tubGeo.dispose();
      towelGeo.dispose();
      tissueGeo.dispose();
    },
    [
      headerTex,
      sideTex,
      pillLeftTex,
      pillRightTex,
      detergentTex,
      towelTex,
      toiletTex,
      bagGeo,
      tubGeo,
      towelGeo,
      tissueGeo,
    ],
  );

  const levels = BACK_WALL_LEVELS.promo;
  const innerW = width - 0.1;
  const { labels, maps } = useShelfRailMaps(RED_TIER_PRODUCTS, priceOverrides);

  return (
    <group position={[x, 0, z]} userData={{ occluder: true }}>
      <mesh position={[0, height / 2, -depth / 2 + 0.03]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.05]} />
        <meshStandardMaterial color={PROMO_RED} roughness={0.42} metalness={0.12} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (width / 2 - 0.025), height / 2, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.05, height, depth]} />
            <meshStandardMaterial color={PROMO_RED} roughness={0.42} metalness={0.12} />
          </mesh>
          <mesh position={[s * 0.027, 0, 0]} rotation-y={(s * Math.PI) / 2}>
            <planeGeometry args={[depth - 0.02, height - 0.04]} />
            <meshStandardMaterial map={sideTex} roughness={0.4} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[width, 0.1, depth - 0.02]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.55} />
      </mesh>
      {levels.map((y, idx) => {
        const lbl = labels[idx] ?? "";
        return (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[innerW, 0.032, depth - 0.06]} />
              <meshStandardMaterial color={PROMO_RED} roughness={0.4} metalness={0.15} />
            </mesh>
            <ShowcasePriceRail
              width={innerW}
              y={RAIL_OFFSET_Y}
              z={depth / 2 - 0.021}
              label={lbl}
              map={maps.get(lbl) ?? null}
            />
          </group>
        );
      })}

      {[-width / 2 + 0.04, width / 2 - 0.04].map((px) => (
        <mesh key={px} position={[px, height + 0.36, -depth / 2 + 0.06]} castShadow>
          <boxGeometry args={[0.045, 0.72, 0.045]} />
          <meshStandardMaterial color={ANTHRACITE_DARK} metalness={0.65} roughness={0.32} />
        </mesh>
      ))}
      <mesh position={[0, height + 0.72, -depth / 2 + 0.06]}>
        <boxGeometry args={[width, 0.045, 0.045]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} metalness={0.65} roughness={0.32} />
      </mesh>
      {[-width / 2 + 0.04, width / 2 - 0.04].map((px) => (
        <mesh key={`arm-${px}`} position={[px, height + 0.72, 0]}>
          <boxGeometry args={[0.04, 0.04, depth - 0.08]} />
          <meshStandardMaterial color={ANTHRACITE_DARK} metalness={0.65} roughness={0.32} />
        </mesh>
      ))}
      <mesh position={[0, height + 0.62, 0.14]} castShadow>
        <boxGeometry args={[width * 0.92, 0.72, 0.04]} />
        <meshStandardMaterial color={PROMO_RED} roughness={0.42} />
      </mesh>
      <mesh position={[0, height + 0.62, 0.163]}>
        <planeGeometry args={[width * 0.9, 0.7]} />
        <meshStandardMaterial
          map={headerTex}
          emissive="#ff4030"
          emissiveMap={headerTex}
          emissiveIntensity={0.14}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[-width * 0.3, height + 0.16, depth / 2 - 0.06]}>
        <planeGeometry args={[0.56, 0.18]} />
        <meshStandardMaterial map={pillLeftTex} roughness={0.42} />
      </mesh>
      <mesh position={[width * 0.3, height + 0.16, depth / 2 - 0.06]}>
        <planeGeometry args={[0.56, 0.18]} />
        <meshStandardMaterial map={pillRightTex} roughness={0.42} />
      </mesh>

      <PickableShowcaseInstanced
        productId="bw_detergent"
        geometry={bagGeo}
        texture={detergentTex}
        spots={spots.bw_detergent}
        takenKeys={takenKeys}
        focus={focus}
      />
      <PickableShowcaseInstanced
        productId="bw_paste_tub"
        geometry={tubGeo}
        spots={spots.bw_paste_tub}
        takenKeys={takenKeys}
        focus={focus}
        color="#66b33e"
        roughness={0.32}
        metalness={0.08}
      />
      <PickableShowcaseInstanced
        productId="bw_paper_towel"
        geometry={towelGeo}
        texture={towelTex}
        spots={spots.bw_paper_towel}
        takenKeys={takenKeys}
        focus={focus}
        roughness={0.38}
      />
      <PickableShowcaseInstanced
        productId="bw_toilet_paper"
        geometry={tissueGeo}
        texture={toiletTex}
        spots={spots.bw_toilet_paper}
        takenKeys={takenKeys}
        focus={focus}
        roughness={0.75}
      />
    </group>
  );
}

function TealPromoEndcap({
  x,
  z,
  width,
  depth,
  height,
  spots,
  takenKeys,
  focus,
  priceOverrides,
}: {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  spots: Record<ShowcaseProductId, ShowcaseSpot[]>;
  takenKeys: ReadonlySet<string>;
  focus: RefObject<Focus>;
  priceOverrides: Record<string, number>;
}) {
  const tealTex = useMemo(tealSideStripTexture, []);
  const pillTex = useMemo(() => promoPillTexture("Yutuqli aksiya", "Sovg‘alar bor"), []);
  const boxTexA = useMemo(() => snackBoxTexture("#8c5a2b", "#2a1f16", "CHOY"), []);
  const boxTexB = useMemo(() => snackBoxTexture("#d69f2f", "#1f4a3a", "KAKAO"), []);
  const boxTexC = useMemo(() => snackBoxTexture("#2d3c47", "#d94d2c", "CARE"), []);
  const packGeo = useMemo(() => new THREE.BoxGeometry(0.16, 0.24, 0.14), []);

  useEffect(
    () => () => {
      tealTex.dispose();
      pillTex.dispose();
      boxTexA.dispose();
      boxTexB.dispose();
      boxTexC.dispose();
      packGeo.dispose();
    },
    [tealTex, pillTex, boxTexA, boxTexB, boxTexC, packGeo],
  );

  const levels = BACK_WALL_LEVELS.promo;
  const innerW = width - 0.12;
  const { labels, maps } = useShelfRailMaps(TEAL_TIER_PRODUCTS, priceOverrides);

  return (
    <group position={[x, 0, z]} userData={{ occluder: true }}>
      <mesh position={[0, height / 2, -depth / 2 + 0.03]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.05]} />
        <meshStandardMaterial color={ANTHRACITE} roughness={0.5} metalness={0.28} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (width / 2 - 0.03), height / 2, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.06, height, depth]} />
            <meshStandardMaterial color={TEAL_DARK} roughness={0.48} />
          </mesh>
          <mesh position={[s * 0.032, 0, 0.12]} rotation-y={(s * Math.PI) / 2}>
            <planeGeometry args={[0.38, height - 0.08]} />
            <meshStandardMaterial map={tealTex} roughness={0.45} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[width, 0.1, depth - 0.02]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.55} />
      </mesh>
      {levels.map((y, idx) => {
        const lbl = labels[idx] ?? "";
        return (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[innerW, 0.03, depth - 0.06]} />
              <meshStandardMaterial color={ANTHRACITE} roughness={0.46} metalness={0.26} />
            </mesh>
            <ShowcasePriceRail
              width={innerW}
              y={RAIL_OFFSET_Y}
              z={depth / 2 - 0.021}
              label={lbl}
              map={maps.get(lbl) ?? null}
            />
          </group>
        );
      })}
      <mesh position={[0, height + 0.18, 0.08]}>
        <planeGeometry args={[0.92, 0.28]} />
        <meshStandardMaterial map={pillTex} roughness={0.42} />
      </mesh>
      <mesh position={[0, height - 0.04, depth / 2 - 0.04]} raycast={() => null}>
        <boxGeometry args={[innerW, 0.022, 0.035]} />
        <meshBasicMaterial color={[2.1, 1.85, 1.3]} toneMapped={false} />
      </mesh>
      <PickableShowcaseInstanced
        productId="bw_tea_box"
        geometry={packGeo}
        texture={boxTexA}
        spots={spots.bw_tea_box}
        takenKeys={takenKeys}
        focus={focus}
      />
      <PickableShowcaseInstanced
        productId="bw_cocoa_box"
        geometry={packGeo}
        texture={boxTexB}
        spots={spots.bw_cocoa_box}
        takenKeys={takenKeys}
        focus={focus}
      />
      <PickableShowcaseInstanced
        productId="bw_care_box"
        geometry={packGeo}
        texture={boxTexC}
        spots={spots.bw_care_box}
        takenKeys={takenKeys}
        focus={focus}
      />
    </group>
  );
}

function RamenWallGondola({
  x,
  z,
  width,
  depth,
  height,
  spots,
  takenKeys,
  focus,
  priceOverrides,
}: {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  spots: Record<ShowcaseProductId, ShowcaseSpot[]>;
  takenKeys: ReadonlySet<string>;
  focus: RefObject<Focus>;
  priceOverrides: Record<string, number>;
}) {
  const wobblerMap = useMemo(() => superNarxWobblerTexture("Super Narx"), []);
  const stopperMap = useMemo(ramenStopperTexture, []);
  const cupRedTex = useMemo(
    () => ramenPackageTexture("#222024", "#d92b27", "#f5c542", "RAMEN"),
    [],
  );
  const cupGoldTex = useMemo(() => ramenPackageTexture("#f2be35", "#242428", "#e54126", "BIG"), []);
  const packOrangeTex = useMemo(
    () => ramenPackageTexture("#eb6d23", "#261b12", "#ffe066", "NOODLE"),
    [],
  );
  const packGreenTex = useMemo(
    () => ramenPackageTexture("#1c8a47", "#f2c12e", "#125c2f", "LAG‘MON"),
    [],
  );

  const cupGeo = useMemo(() => new THREE.CylinderGeometry(0.088, 0.068, 0.145, 16), []);
  const pouchGeo = useMemo(() => new THREE.BoxGeometry(0.18, 0.21, 0.09), []);

  useEffect(
    () => () => {
      wobblerMap.dispose();
      stopperMap.dispose();
      cupRedTex.dispose();
      cupGoldTex.dispose();
      packOrangeTex.dispose();
      packGreenTex.dispose();
      cupGeo.dispose();
      pouchGeo.dispose();
    },
    [wobblerMap, stopperMap, cupRedTex, cupGoldTex, packOrangeTex, packGreenTex, cupGeo, pouchGeo],
  );

  const levels = BACK_WALL_LEVELS.gondola;
  const innerW = width - 0.12;
  const { labels, maps } = useShelfRailMaps(RAMEN_TIER_PRODUCTS, priceOverrides);

  const wobblers: [number, number][] = [
    [-1.12, 5],
    [-0.52, 4],
    [0.08, 5],
    [0.64, 3],
    [1.1, 4],
    [-0.86, 2],
    [-0.18, 2],
    [0.42, 1],
    [0.98, 2],
    [-0.45, 1],
  ];

  return (
    <group position={[x, 0, z]} userData={{ occluder: true }}>
      <mesh position={[0, height / 2, -depth / 2 + 0.03]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.05]} />
        <meshStandardMaterial color={ANTHRACITE} roughness={0.5} metalness={0.28} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 - 0.03), height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.06, height, depth]} />
          <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.48} metalness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, height - 0.03, 0.04]} castShadow>
        <boxGeometry args={[width + 0.04, 0.08, depth + 0.08]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.45} metalness={0.3} />
      </mesh>
      <mesh position={[0, height - 0.075, depth / 2 - 0.02]} raycast={() => null}>
        <boxGeometry args={[innerW, 0.024, 0.04]} />
        <meshBasicMaterial color={[2.2, 1.95, 1.4]} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[width, 0.1, depth - 0.02]} />
        <meshStandardMaterial color={ANTHRACITE_DARK} roughness={0.55} />
      </mesh>

      {levels.map((y, idx) => {
        const lbl = labels[idx] ?? "";
        return (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[innerW, 0.03, depth - 0.06]} />
              <meshStandardMaterial color={ANTHRACITE} roughness={0.46} metalness={0.28} />
            </mesh>
            <ShowcasePriceRail
              width={innerW}
              y={RAIL_OFFSET_Y}
              z={depth / 2 - 0.021}
              label={lbl}
              map={maps.get(lbl) ?? null}
            />
          </group>
        );
      })}

      {wobblers.map(([wx, lvl], i) => (
        <mesh
          key={`rw-${i}`}
          position={[wx, levels[lvl]! - 0.02, depth / 2 + 0.01]}
          raycast={() => null}
        >
          <planeGeometry args={[0.17, 0.105]} />
          <meshStandardMaterial
            map={wobblerMap}
            alphaTest={0.2}
            roughness={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      <mesh position={[-0.3, 1.82, depth / 2 + 0.16]} rotation-y={0.18} raycast={() => null}>
        <planeGeometry args={[0.28, 0.64]} />
        <meshStandardMaterial map={stopperMap} roughness={0.42} side={THREE.DoubleSide} />
      </mesh>

      <PickableShowcaseInstanced
        productId="bw_ramen_red"
        geometry={cupGeo}
        texture={cupRedTex}
        spots={spots.bw_ramen_red}
        takenKeys={takenKeys}
        focus={focus}
        roughness={0.35}
      />
      <PickableShowcaseInstanced
        productId="bw_ramen_gold"
        geometry={cupGeo}
        texture={cupGoldTex}
        spots={spots.bw_ramen_gold}
        takenKeys={takenKeys}
        focus={focus}
        roughness={0.35}
      />
      <PickableShowcaseInstanced
        productId="bw_noodle_orange"
        geometry={pouchGeo}
        texture={packOrangeTex}
        spots={spots.bw_noodle_orange}
        takenKeys={takenKeys}
        focus={focus}
      />
      <PickableShowcaseInstanced
        productId="bw_noodle_green"
        geometry={pouchGeo}
        texture={packGreenTex}
        spots={spots.bw_noodle_green}
        takenKeys={takenKeys}
        focus={focus}
      />
    </group>
  );
}

function SnackWallGondola({
  x,
  z,
  width,
  depth,
  height,
  spots,
  takenKeys,
  focus,
  priceOverrides,
}: {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  spots: Record<ShowcaseProductId, ShowcaseSpot[]>;
  takenKeys: ReadonlySet<string>;
  focus: RefObject<Focus>;
  priceOverrides: Record<string, number>;
}) {
  const wobblerMap = useMemo(() => superNarxWobblerTexture("Super Narx"), []);
  const boxRed = useMemo(() => snackBoxTexture("#d63a2f", "#f2b824", "BISKVIT"), []);
  const boxYellow = useMemo(() => snackBoxTexture("#f2be35", "#c9382b", "VAFLI"), []);
  const boxBlue = useMemo(() => snackBoxTexture("#235da6", "#e63b2e", "CHIPS"), []);
  const boxGreen = useMemo(() => snackBoxTexture("#2b944f", "#f2c12e", "PECHENYE"), []);
  const boxGeo = useMemo(() => new THREE.BoxGeometry(0.19, 0.24, 0.12), []);

  useEffect(
    () => () => {
      wobblerMap.dispose();
      boxRed.dispose();
      boxYellow.dispose();
      boxBlue.dispose();
      boxGreen.dispose();
      boxGeo.dispose();
    },
    [wobblerMap, boxRed, boxYellow, boxBlue, boxGreen, boxGeo],
  );

  const levels = BACK_WALL_LEVELS.gondola;
  const innerW = width - 0.12;
  const { labels, maps } = useShelfRailMaps(SNACK_TIER_PRODUCTS, priceOverrides);

  return (
    <group position={[x, 0, z]} userData={{ occluder: true }}>
      <mesh position={[0, height / 2, -depth / 2 + 0.03]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.05]} />
        <meshStandardMaterial color={CREAM_SHELF} roughness={0.55} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 - 0.03), height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.06, height, depth]} />
          <meshStandardMaterial color="#d8cfc0" roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, height - 0.03, 0.06]} castShadow>
        <boxGeometry args={[width + 0.04, 0.11, depth + 0.12]} />
        <meshStandardMaterial color={CREAM_SHELF} roughness={0.45} />
      </mesh>
      <mesh position={[0, height - 0.09, depth / 2 + 0.02]} raycast={() => null}>
        <boxGeometry args={[innerW, 0.028, 0.045]} />
        <meshBasicMaterial color={[2.4, 2.0, 1.55]} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[width, 0.1, depth - 0.02]} />
        <meshStandardMaterial color="#2a2f36" roughness={0.55} />
      </mesh>
      {levels.map((y, idx) => {
        const lbl = labels[idx] ?? "";
        return (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[innerW, 0.03, depth - 0.06]} />
              <meshStandardMaterial color={CREAM_SHELF} roughness={0.48} />
            </mesh>
            <ShowcasePriceRail
              width={innerW}
              y={RAIL_OFFSET_Y}
              z={depth / 2 - 0.021}
              label={lbl}
              map={maps.get(lbl) ?? null}
            />
          </group>
        );
      })}
      {[-0.9, -0.1, 0.65].map((wx, i) => (
        <mesh
          key={`sw-${i}`}
          position={[wx, levels[i + 2]! - 0.02, depth / 2 + 0.01]}
          raycast={() => null}
        >
          <planeGeometry args={[0.17, 0.105]} />
          <meshStandardMaterial
            map={wobblerMap}
            alphaTest={0.2}
            roughness={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      <PickableShowcaseInstanced
        productId="bw_biscuit"
        geometry={boxGeo}
        texture={boxRed}
        spots={spots.bw_biscuit}
        takenKeys={takenKeys}
        focus={focus}
      />
      <PickableShowcaseInstanced
        productId="bw_wafer"
        geometry={boxGeo}
        texture={boxYellow}
        spots={spots.bw_wafer}
        takenKeys={takenKeys}
        focus={focus}
      />
      <PickableShowcaseInstanced
        productId="bw_chips"
        geometry={boxGeo}
        texture={boxBlue}
        spots={spots.bw_chips}
        takenKeys={takenKeys}
        focus={focus}
      />
      <PickableShowcaseInstanced
        productId="bw_cookie"
        geometry={boxGeo}
        texture={boxGreen}
        spots={spots.bw_cookie}
        takenKeys={takenKeys}
        focus={focus}
      />
    </group>
  );
}

const EMPTY_SET: ReadonlySet<string> = new Set();
const EMPTY_PRICES: Record<string, number> = {};

/** Complete supermarket back-wall showcase with fully pickable, priced, cart-synced products. */
export function BackWallShowcase({
  halfD,
  focus,
  takenKeys = EMPTY_SET,
  priceOverrides = EMPTY_PRICES,
}: {
  halfD: number;
  focus: RefObject<Focus>;
  takenKeys?: ReadonlySet<string>;
  priceOverrides?: Record<string, number>;
}) {
  const { ramenLeft, redPromo, tealPromo, snackRight } = BACK_WALL_SHOWCASE;
  const spots = useMemo(backWallProductSpots, []);

  return (
    <group>
      <RamenWallGondola
        x={ramenLeft.x}
        z={-halfD + ramenLeft.offsetZ}
        width={ramenLeft.width}
        depth={ramenLeft.depth}
        height={ramenLeft.height}
        spots={spots}
        takenKeys={takenKeys}
        focus={focus}
        priceOverrides={priceOverrides}
      />
      <RedPromoEndcap
        x={redPromo.x}
        z={-halfD + redPromo.offsetZ}
        width={redPromo.width}
        depth={redPromo.depth}
        height={redPromo.height}
        spots={spots}
        takenKeys={takenKeys}
        focus={focus}
        priceOverrides={priceOverrides}
      />
      <TealPromoEndcap
        x={tealPromo.x}
        z={-halfD + tealPromo.offsetZ}
        width={tealPromo.width}
        depth={tealPromo.depth}
        height={tealPromo.height}
        spots={spots}
        takenKeys={takenKeys}
        focus={focus}
        priceOverrides={priceOverrides}
      />
      <SnackWallGondola
        x={snackRight.x}
        z={-halfD + snackRight.offsetZ}
        width={snackRight.width}
        depth={snackRight.depth}
        height={snackRight.height}
        spots={spots}
        takenKeys={takenKeys}
        focus={focus}
        priceOverrides={priceOverrides}
      />
    </group>
  );
}
