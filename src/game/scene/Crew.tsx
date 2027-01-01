import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

import { isBuiltinProductId, type CustomProduct, type CustomStaffMember } from "../sim/admin";
import { PRODUCTS, type ProductId } from "../sim/catalog";
import { CASHIER_SPOT, scan, type Checkout } from "../sim/checkout";
import { COUNTER } from "../sim/layout";
import { facing } from "../sim/path";
import {
  advance,
  syncStaffRoster,
  type CustomShelfInput,
  type Delivery,
  type Staff,
} from "../sim/staff";
import { customGeometryForShape } from "./AdminObjects";
import { GEOMETRY } from "./geometry";
import { Person, type Look, type Pose } from "./Person";
import type { PlayerPose } from "./Player";
import { customCutoutHeight, loadProductCutoutTexture } from "./textures";

const SELLER_LOOKS: Record<string, Look> = {
  builtin_jasur: { shirt: "#f2eadb", apron: "#1f4a3a", skin: "#d9a577", hair: "#231712" },
  builtin_dilnoza: {
    shirt: "#c65a37",
    apron: "#1f4a3a",
    skin: "#e7b98d",
    hair: "#3a2015",
    longHair: true,
  },
};

const CASHIER_LOOK: Look = {
  shirt: "#f2eadb",
  apron: "#a8492c",
  skin: "#e2ad82",
  hair: "#1c120d",
  longHair: true,
};

const EMPTY_PRODUCTS: CustomProduct[] = [];
const EMPTY_SHELVES: CustomShelfInput[] = [];
const EMPTY_STAFF: CustomStaffMember[] = [];

export type CrewProps = {
  staff: RefObject<Staff>;
  customer: RefObject<PlayerPose>;
  checkout: RefObject<Checkout | null>;
  onDelivery: (delivery: Delivery) => void;
  onTake: (job: Delivery) => void;
  onScan: (scanned: number) => void;
  customProducts?: CustomProduct[];
  customShelves?: CustomShelfInput[];
  customStaffMembers?: CustomStaffMember[];
};

function CutoutHandItem({ imageUrl, shape }: { imageUrl: string; shape: CustomProduct["shape"] }) {
  const [cutout, setCutout] = useState<{
    map: THREE.CanvasTexture;
    aspect: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    let currentMap: THREE.CanvasTexture | null = null;
    const cancel = loadProductCutoutTexture(imageUrl, (map, aspect) => {
      if (!active) {
        map.dispose();
        return;
      }
      currentMap?.dispose();
      currentMap = map;
      setCutout({ map, aspect });
    });
    return () => {
      active = false;
      cancel();
      currentMap?.dispose();
    };
  }, [imageUrl]);

  if (!cutout) return null;
  const h = customCutoutHeight(shape);
  const w = Math.max(0.14, Math.min(0.36, h * cutout.aspect));

  return (
    <mesh position-y={0}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial
        map={cutout.map}
        transparent
        alphaTest={0.28}
        roughness={0.45}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function Item({
  id,
  customProduct,
  customColor,
}: {
  id: string;
  customProduct?: CustomProduct | undefined;
  customColor?: string | undefined;
}) {
  const geometry = useMemo(() => {
    if (isBuiltinProductId(id)) return GEOMETRY[id]();
    if (customProduct) return customGeometryForShape(customProduct.shape);
    return undefined;
  }, [id, customProduct]);

  useEffect(() => {
    if (geometry && !isBuiltinProductId(id)) {
      return () => geometry.dispose();
    }
    return undefined;
  }, [geometry, id]);

  if (customProduct?.imageUrl) {
    return <CutoutHandItem imageUrl={customProduct.imageUrl} shape={customProduct.shape} />;
  }

  if (!geometry) {
    return (
      <mesh>
        <boxGeometry args={[0.24, 0.34, 0.14]} />
        <meshStandardMaterial color={customColor ?? "#1f4a3a"} roughness={0.6} />
      </mesh>
    );
  }
  const boxed = ["milk", "coffee", "tea", "cereal", "chocolate", "gita"].includes(id);
  return (
    <mesh geometry={geometry}>
      {isBuiltinProductId(id) ? (
        boxed ? (
          <meshStandardMaterial color={PRODUCTS[id].color} roughness={0.6} />
        ) : (
          <meshStandardMaterial vertexColors roughness={0.4} />
        )
      ) : (
        <meshStandardMaterial
          color={customProduct?.color ?? customColor ?? "#1f4a3a"}
          roughness={0.5}
        />
      )}
    </mesh>
  );
}

function Carried({ staff, sellerId }: { staff: RefObject<Staff>; sellerId: string }) {
  const [id, setId] = useState<ProductId | null>(null);
  useFrame(() => {
    const s = staff.current.sellers.find((item) => item.id === sellerId);
    const next = s && (s.state === "toCustomer" || s.state === "giving") ? s.job?.id : null;
    if ((next ?? null) !== id) setId(next ?? null);
  });
  return id ? <Item id={id} /> : null;
}

function HandHeldWorkItem({
  staff,
  sellerId,
  customProducts,
}: {
  staff: RefObject<Staff>;
  sellerId: string;
  customProducts: CustomProduct[];
}) {
  const [productId, setProductId] = useState<string | null>(null);
  useFrame(() => {
    const s = staff.current.sellers.find((item) => item.id === sellerId);
    const next = s && s.state === "working" ? s.heldProduct : null;
    if ((next ?? null) !== productId) setProductId(next ?? null);
  });
  if (!productId) return null;
  const customProduct = customProducts.find((p) => p.id === productId);
  if (!isBuiltinProductId(productId) && !customProduct) return null;
  return <Item id={productId} customProduct={customProduct} />;
}

/** Kassa stolidagi mahsulotlar: navbatdagisi skaner ustiga suriladi, keyin xaltaga tushadi. */
function Belt({
  checkout,
  customer,
  customProducts,
}: {
  checkout: RefObject<Checkout | null>;
  customer: RefObject<PlayerPose>;
  customProducts: CustomProduct[];
}) {
  const [units, setUnits] = useState<string[]>([]);
  const items = useRef<(THREE.Group | null)[]>([]);
  const customMap = useMemo(() => new Map(customProducts.map((p) => [p.id, p])), [customProducts]);

  useFrame((_, delta) => {
    // Xaridor yetib kelmaguncha mahsulotlar savatda turadi.
    const current = customer.current.arrived ? checkout.current : null;
    const next = current?.units.slice(0, 40) ?? [];
    if (next.length !== units.length) setUnits(next);
    if (!current) return;
    const ease = Math.min(1, delta * 9);
    items.current.forEach((item, i) => {
      if (!item) return;
      const slot = i - current.scanned;
      item.visible = slot >= -1 && slot < 6;
      const x = slot < 0 ? COUNTER.x - 0.65 : COUNTER.x + slot * 0.16;
      const y = slot < 0 ? COUNTER.top - 0.25 : COUNTER.top + (slot === 0 ? 0.04 : 0);
      item.position.x += (x - item.position.x) * ease;
      item.position.y += (y - item.position.y) * ease;
    });
  });

  return (
    <group>
      {units.map((id, i) => (
        <group
          key={`${id}-${i}`}
          ref={(node) => {
            items.current[i] = node;
          }}
          position={[COUNTER.x + Math.min(i, 5) * 0.16, COUNTER.top, COUNTER.z - 0.12]}
          scale={0.55}
        >
          <Item id={id} customProduct={customMap.get(id)} customColor={customMap.get(id)?.color} />
        </group>
      ))}
      {/* Skaner va xarid xaltasi */}
      <mesh position={[COUNTER.x, COUNTER.top + 0.012, COUNTER.z - 0.12]}>
        <boxGeometry args={[0.2, 0.024, 0.28]} />
        <meshStandardMaterial color="#1d2322" roughness={0.3} />
      </mesh>
      <mesh position={[COUNTER.x, COUNTER.top + 0.027, COUNTER.z - 0.12]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.018, 0.24]} />
        <meshBasicMaterial color={[4, 0.3, 0.2]} toneMapped={false} />
      </mesh>
      <mesh position={[COUNTER.x - 0.65, COUNTER.top + 0.17, COUNTER.z - 0.05]}>
        <cylinderGeometry args={[0.2, 0.16, 0.34, 4, 1, true]} />
        <meshStandardMaterial color="#c49a6c" roughness={0.9} side={2} />
      </mesh>
    </group>
  );
}

export function Crew({
  staff,
  customer,
  checkout,
  onDelivery,
  onTake,
  onScan,
  customProducts = EMPTY_PRODUCTS,
  customShelves = EMPTY_SHELVES,
  customStaffMembers = EMPTY_STAFF,
}: CrewProps) {
  const [sellerIds, setSellerIds] = useState<string[]>(() =>
    staff.current.sellers.map((s) => s.id),
  );

  // Sync admin-added staff members into the live simulation without resetting active sellers.
  useEffect(() => {
    syncStaffRoster(staff.current, customStaffMembers);
    const next = staff.current.sellers.map((s) => s.id);
    setSellerIds((prev) =>
      prev.length === next.length && prev.every((id, i) => id === next[i]) ? prev : next,
    );
  }, [staff, customStaffMembers]);

  const customLooks = useMemo(
    () =>
      new Map<string, Look>(
        customStaffMembers.map((m) => [
          m.id,
          {
            shirt: m.shirt,
            apron: m.apron,
            skin: m.skin,
            hair: m.hair,
            longHair: m.longHair,
          },
        ]),
      ),
    [customStaffMembers],
  );

  const extraCashiers = useMemo(
    () => customStaffMembers.filter((m) => m.role === "Kassir"),
    [customStaffMembers],
  );

  // Har kadrda bitta joyda: sotuvchilar javonlarni aylanib, mahsulot ushlab ishlaydi va gaplashadi.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const delivered = advance(staff.current, dt, customer.current, onTake, customShelves);
    for (const delivery of delivered) onDelivery(delivery);
    const current = checkout.current;
    if (current && customer.current.arrived && scan(current, dt)) onScan(current.scanned);
  });

  const sellerPose = (sellerId: string) => (): Pose => {
    const s = staff.current.sellers.find((item) => item.id === sellerId);
    return {
      x: s?.position.x ?? 0,
      z: s?.position.z ?? 0,
      heading: s?.heading ?? 0,
      walking: s?.walking ?? false,
      holding: s?.state === "toCustomer" || s?.state === "giving" || s?.state === "taking",
      activity: s?.state === "working" || s?.state === "talking" ? s.activity : "none",
      bubble: s?.notice || s?.bubble || "",
    };
  };

  const cashierPose =
    (offsetX = 0) =>
    (): Pose => {
      const current = checkout.current;
      const spot = { x: CASHIER_SPOT.x + offsetX, z: CASHIER_SPOT.z };
      return {
        ...spot,
        heading: facing(spot, customer.current),
        walking: false,
        holding: Boolean(offsetX === 0 && current && current.scanned < current.units.length),
        bubble: "",
      };
    };

  return (
    <group>
      {sellerIds.map((id) => {
        const s = staff.current.sellers.find((item) => item.id === id);
        if (!s) return null;
        const look = customLooks.get(id) ??
          SELLER_LOOKS[id] ?? {
            shirt: "#f2eadb",
            apron: "#1f4a3a",
            skin: "#d9a577",
            hair: "#231712",
          };
        return (
          <Person
            key={id}
            name={s.name}
            role={s.role}
            look={look}
            pose={sellerPose(id)}
            rightHandItem={
              <HandHeldWorkItem staff={staff} sellerId={id} customProducts={customProducts} />
            }
            leftHandItem={
              <HandHeldWorkItem staff={staff} sellerId={id} customProducts={customProducts} />
            }
          >
            <group scale={0.8}>
              <Carried staff={staff} sellerId={id} />
            </group>
          </Person>
        );
      })}
      <Person name="Malika" role="Kassir" look={CASHIER_LOOK} pose={cashierPose(0)} />
      {extraCashiers.map((m, idx) => (
        <Person
          key={m.id}
          name={m.name}
          role={m.role}
          look={{
            shirt: m.shirt,
            apron: m.apron,
            skin: m.skin,
            hair: m.hair,
            longHair: m.longHair,
          }}
          pose={cashierPose((idx + 1) * 0.95)}
        />
      ))}
      <Belt checkout={checkout} customer={customer} customProducts={customProducts} />
    </group>
  );
}
