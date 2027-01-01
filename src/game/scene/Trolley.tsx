import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

import { isBuiltinProductId, type CustomProduct, type StoreCartLine } from "../sim/admin";
import type { CartLine } from "../sim/cart";
import { PRODUCTS, type ProductId } from "../sim/catalog";
import type { Checkout } from "../sim/checkout";
import { COLLIDERS, getShowcaseProduct, ROOM_BOX } from "../sim/layout";
import type { Box } from "../sim/movement";
import { cartSpot, loadTrolley, type TrolleyItem } from "../sim/trolley";
import type { StoreTextures } from "./assets";
import { GEOMETRY, box, merge, paint } from "./geometry";
import type { PlayerPose } from "./Player";
import { productMap } from "./Products";
import { customCutoutHeight, loadProductCutoutTexture } from "./textures";

type V = [number, number, number];

const UP = new THREE.Vector3(0, 1, 0);

/** Ikki nuqta orasidagi sim. Savatning old tomoni -z da. */
function rod(a: V, b: V, radius: number, color: string) {
  const from = new THREE.Vector3(...a);
  const along = new THREE.Vector3(...b).sub(from);
  const geometry = new THREE.CylinderGeometry(radius, radius, along.length(), 6);
  geometry.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize()),
  );
  const middle = along.multiplyScalar(0.5).add(from);
  return paint(geometry.translate(middle.x, middle.y, middle.z), color);
}

const STEEL = "#d5dcdf";
const FLOOR_Y = 0.6;
const RIM_Y = 0.95;
const TOP = { w: 0.28, near: 0.34, far: -0.38 };
const BOTTOM = { w: 0.23, near: 0.3, far: -0.32 };

function frameGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const corners = (size: typeof TOP, y: number): V[] => [
    [-size.w, y, size.near],
    [size.w, y, size.near],
    [size.w, y, size.far],
    [-size.w, y, size.far],
  ];
  const top = corners(TOP, RIM_Y);
  const bottom = corners(BOTTOM, FLOOR_Y);
  const lerp = (a: V, b: V, t: number): V => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  for (let side = 0; side < 4; side++) {
    const [t0, t1] = [top[side] as V, top[(side + 1) % 4] as V];
    const [b0, b1] = [bottom[side] as V, bottom[(side + 1) % 4] as V];
    parts.push(rod(t0, t1, 0.016, STEEL), rod(b0, b1, 0.009, STEEL));
    parts.push(rod(lerp(b0, t0, 0.55), lerp(b1, t1, 0.55), 0.006, STEEL));
    // Devor simlari
    const count = side % 2 ? 9 : 7;
    for (let i = 0; i < count; i++) {
      parts.push(rod(lerp(b0, b1, i / count), lerp(t0, t1, i / count), 0.0055, STEEL));
    }
  }
  // Tag simlari
  for (let i = 1; i < 6; i++) {
    const x = -BOTTOM.w + (i * BOTTOM.w) / 3;
    parts.push(rod([x, FLOOR_Y, BOTTOM.near], [x, FLOOR_Y, BOTTOM.far], 0.0055, STEEL));
  }
  // Oyoqlar va pastki rama
  for (const s of [-1, 1]) {
    const x = s * 0.22;
    parts.push(rod([x, FLOOR_Y, 0.3], [x, 0.1, 0.28], 0.014, STEEL));
    parts.push(rod([x, 0.2, 0.28], [x, 0.2, -0.3], 0.014, STEEL));
    parts.push(rod([x, 0.2, -0.3], [x, 0.1, -0.3], 0.014, STEEL));
    parts.push(rod([x, FLOOR_Y, -0.2], [x, 0.2, -0.3], 0.012, STEEL));
    // Dastak ushlagichi
    parts.push(rod([s * TOP.w, RIM_Y, TOP.near], [s * TOP.w, 1.02, 0.44], 0.014, STEEL));
  }
  parts.push(rod([-0.22, 0.2, 0.28], [0.22, 0.2, 0.28], 0.012, STEEL));
  parts.push(rod([-0.22, 0.2, -0.3], [0.22, 0.2, -0.3], 0.012, STEEL));
  return merge(parts);
}

function trimGeometry() {
  const parts: THREE.BufferGeometry[] = [
    rod([-0.3, 1.02, 0.44], [0.3, 1.02, 0.44], 0.024, "#c9452f"),
    box([0.2, 0.1, 0.012], [0, 0.82, TOP.far - 0.008], "#1f4a3a"),
  ];
  for (const x of [-0.22, 0.22]) {
    for (const z of [0.28, -0.3]) {
      parts.push(
        paint(
          new THREE.CylinderGeometry(0.07, 0.07, 0.045, 18)
            .rotateZ(Math.PI / 2)
            .translate(x, 0.07, z),
          "#20242a",
        ),
        paint(
          new THREE.CylinderGeometry(0.028, 0.028, 0.052, 12)
            .rotateZ(Math.PI / 2)
            .translate(x, 0.07, z),
          STEEL,
        ),
      );
    }
  }
  return merge(parts);
}

/** Savatda mahsulotlar kichraytirib teriladi. */
const SCALE: Record<ProductId, number> = {
  apple: 0.72,
  banana: 0.45,
  grape: 0.6,
  bread: 0.38,
  milk: 0.55,
  coffee: 0.55,
  tea: 0.5,
  cereal: 0.48,
  water: 0.55,
  chocolate: 0.5,
  gita: 0.46,
};
const COLUMNS = 3;
const ROWS = 4;
const SHOWN = 36;
/** Kassada stolga chiqarilgan mahsulotlar savatda ko‘rinmaydi. */
const ON_COUNTER = 6;

function slot(index: number): V {
  const layer = Math.floor(index / (COLUMNS * ROWS));
  // Avval qarama-qarshi tomondan to‘ldiriladi.
  const row = Math.floor((index % (COLUMNS * ROWS)) / COLUMNS);
  const column = [1, 0, 2][index % COLUMNS] ?? 1;
  return [(column - 1) * 0.15, FLOOR_Y + 0.008 + layer * 0.12, -0.23 + row * 0.155];
}

function loadDisplayItems(prev: { id: string; n: number }[], cart: StoreCartLine[]) {
  const builtinPrev = prev.filter((item): item is TrolleyItem => isBuiltinProductId(item.id));
  const builtinCart: CartLine[] = cart.filter((line): line is CartLine =>
    isBuiltinProductId(line.id),
  );
  const builtinItems: { id: string; n: number }[] = loadTrolley(builtinPrev, builtinCart);
  const customItems: { id: string; n: number }[] = [];
  for (const line of cart) {
    if (isBuiltinProductId(line.id)) continue;
    for (let n = 0; n < line.quantity; n++) customItems.push({ id: line.id, n });
  }
  return [...builtinItems, ...customItems];
}

function CustomTrolleyMesh({ product }: { product: CustomProduct }) {
  const imageUrl = product.imageUrl ?? "";
  const [cutout, setCutout] = useState<{
    url: string;
    texture: THREE.CanvasTexture;
    aspect: number;
  } | null>(null);

  useEffect(() => {
    if (!imageUrl) return;
    let activeTex: THREE.CanvasTexture | null = null;
    const cancel = loadProductCutoutTexture(imageUrl, (tex, aspect) => {
      activeTex = tex;
      setCutout({ url: imageUrl, texture: tex, aspect });
    });
    return () => {
      cancel();
      activeTex?.dispose();
    };
  }, [imageUrl]);

  const active = cutout && cutout.url === imageUrl ? cutout : null;
  const h = customCutoutHeight(product.shape);
  const w = Math.max(0.11, Math.min(0.36, h * (active?.aspect ?? 0.36)));
  const geo = useMemo(() => new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), [w, h]);
  useEffect(() => () => geo.dispose(), [geo]);

  if (!active) return null;

  return (
    <mesh geometry={geo}>
      <meshStandardMaterial
        key={active.texture.uuid}
        map={active.texture}
        alphaTest={0.25}
        side={THREE.DoubleSide}
        roughness={0.35}
      />
    </mesh>
  );
}

export function Trolley({
  cart,
  pose,
  checkout,
  textures,
  colliders = COLLIDERS,
  roomBox = ROOM_BOX,
  customProducts = [],
}: {
  cart: StoreCartLine[];
  pose: RefObject<PlayerPose>;
  checkout: RefObject<Checkout | null>;
  textures: StoreTextures;
  colliders?: Box[];
  roomBox?: Box;
  customProducts?: CustomProduct[];
}) {
  const [load, setLoad] = useState(() => ({ cart, items: loadDisplayItems([], cart) }));
  if (load.cart !== cart) setLoad({ cart, items: loadDisplayItems(load.items, cart) });

  const root = useRef<THREE.Group>(null);
  const nodes = useRef(new Map<string, THREE.Group>());
  const frame = useMemo(frameGeometry, []);
  const trim = useMemo(trimGeometry, []);
  const customBox = useMemo(() => new THREE.BoxGeometry(0.22, 0.3, 0.14).translate(0, 0.15, 0), []);
  const customById = useMemo(() => new Map(customProducts.map((p) => [p.id, p])), [customProducts]);
  const products = useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(PRODUCTS) as ProductId[]).map((id) => [
          id,
          { geometry: GEOMETRY[id](), map: productMap(id, textures) },
        ]),
      ) as Record<ProductId, { geometry: THREE.BufferGeometry; map: THREE.Texture | null }>,
    [textures],
  );

  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    const at = cartSpot(pose.current, pose.current.yaw, colliders, roomBox);
    group.position.set(at.x, 0, at.z);
    group.rotation.y = pose.current.yaw;

    // Kassaga yetib borilgach, mahsulotlar savatdan peshtaxtaga o‘tadi.
    const current = pose.current.arrived ? checkout.current : null;
    const left = new Map<ProductId, number>();
    if (current) {
      for (const id of current.units.slice(current.scanned + ON_COUNTER)) {
        left.set(id, (left.get(id) ?? 0) + 1);
      }
    }
    const ease = Math.min(1, delta * 8);
    load.items.forEach((item, i) => {
      const node = nodes.current.get(`${item.id}-${item.n}`);
      if (!node) return;
      node.visible = !current || item.n < (left.get(item.id) ?? 0);
      const [x, y, z] = slot(i);
      node.position.x += (x - node.position.x) * ease;
      node.position.y += (y - node.position.y) * ease;
      node.position.z += (z - node.position.z) * ease;
    });
  });

  const keep = (item: { id: string; n: number }, index: number) => (node: THREE.Group | null) => {
    const key = `${item.id}-${item.n}`;
    if (!node) {
      nodes.current.delete(key);
      return;
    }
    nodes.current.set(key, node);
    if (node.userData["placed"]) return;
    // Yangi mahsulot yuqoridan savatga tushadi.
    const [x, y, z] = slot(index);
    node.position.set(x, y + 0.5, z);
    node.userData["placed"] = true;
  };

  return (
    <group ref={root}>
      {/* Soya xaritasi qotirilgan, shuning uchun savat ostiga alohida soya */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.008} scale={[0.34, 0.46, 1]}>
        <circleGeometry args={[1, 28]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <mesh geometry={frame}>
        <meshStandardMaterial vertexColors metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh geometry={trim}>
        <meshStandardMaterial vertexColors roughness={0.45} />
      </mesh>
      {load.items.slice(0, SHOWN).map((item, i) => {
        if (isBuiltinProductId(item.id)) {
          const { geometry, map } = products[item.id];
          return (
            <group
              key={`${item.id}-${item.n}`}
              ref={keep(item, i)}
              scale={SCALE[item.id]}
              rotation-y={((item.n * 2.3) % 0.7) - 0.35}
            >
              <mesh geometry={geometry}>
                <meshStandardMaterial map={map} vertexColors={map === null} roughness={0.5} />
              </mesh>
            </group>
          );
        }
        const custom = customById.get(item.id);
        const showcase = custom ? null : getShowcaseProduct(item.id);
        return (
          <group
            key={`${item.id}-${item.n}`}
            ref={keep(item, i)}
            scale={0.62}
            rotation-y={((item.n * 2.3) % 0.7) - 0.35}
          >
            {custom?.imageUrl ? (
              <CustomTrolleyMesh product={custom} />
            ) : (
              <mesh geometry={customBox}>
                <meshStandardMaterial
                  color={custom?.color ?? showcase?.color ?? "#1f4a3a"}
                  roughness={0.5}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}
