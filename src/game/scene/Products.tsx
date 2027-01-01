import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

import {
  isBuiltinProductId,
  type BuiltinFixtureId,
  type BuiltinFixtureOverride,
  type BuiltinShelfOverrides,
} from "../sim/admin";
import { PRODUCTS, type ProductId } from "../sim/catalog";
import { placements, type Placement } from "../sim/layout";
import { filterRemainingPlacements } from "../sim/stock";
import type { StoreTextures } from "./assets";
import { GEOMETRY } from "./geometry";
import { labelTexture } from "./textures";

export type Focus = { id: string; instance: number; slotKey?: string; looseId?: string } | null;

const EMPTY_SET: ReadonlySet<string> = new Set();

const PACKAGED: Partial<Record<ProductId, [title: string, note: string, ink: string]>> = {
  milk: ["SUT", "tabiiy · 1 l", "#1d4f86"],
  coffee: ["Qahva", "arabika", "#4a2a17"],
  tea: ["Choy", "ko‘k choy", "#1f5a3d"],
  cereal: ["Yorma", "nonushta uchun", "#a3480f"],
  chocolate: ["Shokolad", "sutli", "#5a2a18"],
};

/** Mahsulot yorlig‘i; meva, non va suv rangli geometriyaning o‘zi. */
export function productMap(id: ProductId, textures: StoreTextures): THREE.Texture | null {
  if (id === "gita") return textures.cover;
  const label = PACKAGED[id];
  return label ? labelTexture(label[0], label[1], PRODUCTS[id].color, label[2]) : null;
}

const dummy = new THREE.Object3D();

function place(mesh: THREE.InstancedMesh, index: number, spot: Placement, lift = 1) {
  dummy.position.set(spot.x, spot.y, spot.z);
  dummy.rotation.set(0, spot.rot, 0);
  dummy.scale.setScalar((spot.scale ?? 1) * lift);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

function ProductRow({
  id,
  capacity,
  spots,
  textures,
  focus,
}: {
  id: ProductId;
  capacity: number;
  spots: Placement[];
  textures: StoreTextures;
  focus: RefObject<Focus>;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const lifted = useRef<number | null>(null);
  const geometry = useMemo(() => GEOMETRY[id](), [id]);
  const map = useMemo(() => productMap(id, textures), [id, textures]);
  const slotKeys = useMemo(() => spots.map((s) => s.key ?? ""), [spots]);

  useLayoutEffect(() => {
    const target = mesh.current;
    if (!target) return;
    target.count = spots.length;
    target.userData["slotKeys"] = slotKeys;
    spots.forEach((spot, i) => place(target, i, spot, 1));
    target.instanceMatrix.needsUpdate = true;
    target.computeBoundingSphere();
    lifted.current = null;
  }, [spots, slotKeys]);

  useFrame(() => {
    const target = mesh.current;
    if (!target) return;
    const next = focus.current?.id === id ? focus.current.instance : null;
    if (next === lifted.current) return;
    const previous = lifted.current === null ? undefined : spots[lifted.current];
    if (previous && lifted.current !== null && lifted.current < spots.length) {
      place(target, lifted.current, previous, 1);
    }
    const spot = next === null ? undefined : spots[next];
    if (spot && next !== null && next < spots.length) place(target, next, spot, 1.18);
    lifted.current = next;
  });

  const glossy = id === "apple" || id === "grape" || id === "water";

  if (capacity === 0) return null;

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, capacity]}
      userData={{ productId: id, slotKeys }}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        map={map}
        vertexColors={map === null}
        roughness={glossy ? 0.22 : 0.55}
      />
    </instancedMesh>
  );
}

export function Products({
  textures,
  focus,
  shelfOverrides,
  fixtureOverrides,
  takenKeys = EMPTY_SET,
}: {
  textures: StoreTextures;
  focus: RefObject<Focus>;
  shelfOverrides?: BuiltinShelfOverrides;
  fixtureOverrides?: Partial<Record<BuiltinFixtureId, BuiltinFixtureOverride>> | undefined;
  takenKeys?: ReadonlySet<string>;
}) {
  const all = useMemo(
    () => placements(shelfOverrides, fixtureOverrides),
    [shelfOverrides, fixtureOverrides],
  );
  const visible = useMemo(() => {
    const out = {} as Record<ProductId, Placement[]>;
    (Object.keys(all) as ProductId[]).forEach((id) => {
      out[id] = filterRemainingPlacements(all[id], takenKeys);
    });
    return out;
  }, [all, takenKeys]);
  const ring = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const target = ring.current;
    if (!target) return;
    const spot =
      focus.current && isBuiltinProductId(focus.current.id) && !focus.current.looseId
        ? visible[focus.current.id][focus.current.instance]
        : undefined;
    target.visible = Boolean(spot);
    if (!spot) return;
    const baseScale = spot.scale ?? 1;
    target.position.set(spot.x, spot.y + 0.012, spot.z);
    target.scale.setScalar(
      Math.max(0.48, baseScale) * (1 + Math.sin(clock.elapsedTime * 5) * 0.06),
    );
  });

  return (
    <group>
      {(Object.keys(all) as ProductId[]).map((id) => (
        <ProductRow
          key={`${id}-${all[id].length}`}
          id={id}
          capacity={all[id].length}
          spots={visible[id]}
          textures={textures}
          focus={focus}
        />
      ))}
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false} raycast={() => null}>
        <ringGeometry args={[0.17, 0.22, 40]} />
        <meshBasicMaterial color={[3, 2, 0.6]} toneMapped={false} />
      </mesh>
    </group>
  );
}
