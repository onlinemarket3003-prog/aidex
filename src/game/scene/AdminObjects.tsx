import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

import {
  BANNER_MAP,
  EQUIPMENT_MAP,
  computeAdminProductPlacements,
  formatShortPrice,
  isBuiltinProductId,
  resolveBuiltinFixture,
  resolveShelfRailPrice,
  type AdminState,
  type CustomProduct,
  type CustomShelf,
  type LooseProduct,
  type SelectedTarget,
  type StoreBanner,
  type StoreEquipment,
} from "../sim/admin";
import type { Placement } from "../sim/layout";
import { ROOM, SHELF } from "../sim/layout";
import { filterRemainingLooseProducts, filterRemainingPlacements } from "../sim/stock";
import type { StoreTextures } from "./assets";
import { GEOMETRY } from "./geometry";
import type { Focus } from "./Products";
import { productMap } from "./Products";
import { PRICE_RAIL_HEIGHT, PRICE_RAIL_OFFSET_Y, PRICE_RAIL_OFFSET_Z } from "./Room";
import {
  bannerTexture,
  chalkboardTexture,
  customCutoutHeight,
  customProductTexture,
  loadBannerTexture,
  loadProductCutoutTexture,
  priceRailTexture,
  signTexture,
} from "./textures";

const GREEN = "#1f4a3a";
const dummy = new THREE.Object3D();

export function customGeometryForShape(shape: CustomProduct["shape"]): THREE.BufferGeometry {
  if (shape === "bottle") {
    const profile = [
      [0, 0],
      [0.09, 0.005],
      [0.095, 0.06],
      [0.095, 0.28],
      [0.042, 0.36],
      [0.038, 0.42],
      [0, 0.42],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(profile, 18);
  }
  if (shape === "jar") {
    const profile = [
      [0, 0],
      [0.11, 0.005],
      [0.118, 0.04],
      [0.118, 0.2],
      [0.095, 0.24],
      [0.095, 0.28],
      [0, 0.28],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(profile, 18);
  }
  return new THREE.BoxGeometry(0.26, 0.36, 0.16).translate(0, 0.18, 0);
}

function ShelfSign({ title, width }: { title: string; width: number }) {
  const map = useMemo(() => signTexture(title, "", GREEN), [title]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[0, SHELF.height + 0.24, 0.02]}>
      <planeGeometry args={[width, width / 4]} />
      <meshStandardMaterial map={map} roughness={0.7} />
    </mesh>
  );
}

const EMPTY_CUSTOM_PRODUCTS: CustomProduct[] = [];
const EMPTY_PRICE_OVERRIDES: Record<string, number> = {};

export function CustomShelfMesh({
  shelf,
  textures: _textures,
  ghost = false,
  customProducts = EMPTY_CUSTOM_PRODUCTS,
  priceOverrides = EMPTY_PRICE_OVERRIDES,
}: {
  shelf: Pick<CustomShelf, "label" | "x" | "z" | "rot"> & { id?: string; levels?: string[] };
  textures: StoreTextures;
  ghost?: boolean;
  customProducts?: CustomProduct[];
  priceOverrides?: Record<string, number>;
}) {
  const targetData = shelf.id ? { kind: "shelf" as const, id: shelf.id } : undefined;
  const tierLabels = useMemo(
    () =>
      SHELF.levels.map((_, idx) => {
        if (ghost) return "";
        const price = resolveShelfRailPrice(shelf.levels?.[idx], customProducts, priceOverrides);
        return price !== null ? formatShortPrice(price) : "";
      }),
    [ghost, shelf.levels, customProducts, priceOverrides],
  );
  const railMaps = useMemo(() => {
    if (ghost) return null;
    const map = new Map<string, THREE.CanvasTexture>();
    tierLabels.forEach((lbl) => {
      if (!map.has(lbl)) map.set(lbl, priceRailTexture(lbl || null));
    });
    return map;
  }, [ghost, tierLabels]);
  useEffect(() => {
    if (!railMaps) return;
    return () => {
      railMaps.forEach((t) => t.dispose());
    };
  }, [railMaps]);

  return (
    <group
      position={[shelf.x, 0, shelf.z]}
      rotation-y={shelf.rot}
      userData={ghost ? undefined : { occluder: true, adminTarget: targetData }}
    >
      {[...SHELF.levels, SHELF.height - SHELF.board / 2].map((y) => (
        <mesh
          key={y}
          position={[0, y, 0]}
          castShadow={!ghost}
          receiveShadow={!ghost}
          userData={ghost ? undefined : { occluder: true, adminTarget: targetData }}
        >
          <boxGeometry args={[SHELF.width, SHELF.board, SHELF.depth]} />
          <meshStandardMaterial
            color={ghost ? "#9aa3ad" : "#252a32"}
            roughness={0.48}
            metalness={0.28}
            transparent={ghost}
            opacity={ghost ? 0.58 : 1}
          />
        </mesh>
      ))}
      {!ghost &&
        railMaps &&
        SHELF.levels.map((y, idx) => {
          const lbl = tierLabels[idx] ?? "";
          const map = railMaps.get(lbl) ?? null;
          return (
            <mesh
              key={`rail-${y}`}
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
      {/* Top canopy overhang + LED valance */}
      <mesh
        position={[0, SHELF.height - 0.02, SHELF.depth / 2 + 0.02]}
        userData={ghost ? undefined : { occluder: true, adminTarget: targetData }}
      >
        <boxGeometry args={[SHELF.width + 0.04, 0.075, 0.08]} />
        <meshStandardMaterial
          color="#1e2229"
          roughness={0.48}
          metalness={0.28}
          transparent={ghost}
          opacity={ghost ? 0.58 : 1}
        />
      </mesh>
      {!ghost && (
        <mesh position={[0, SHELF.height - 0.055, SHELF.depth / 2 - 0.03]} raycast={() => null}>
          <boxGeometry args={[SHELF.width - 0.14, 0.022, 0.038]} />
          <meshBasicMaterial color={[2.0, 1.75, 1.25]} toneMapped={false} />
        </mesh>
      )}
      {/* Kickplate */}
      <mesh
        position={[0, 0.042, -0.02]}
        userData={ghost ? undefined : { occluder: true, adminTarget: targetData }}
      >
        <boxGeometry args={[SHELF.width, 0.085, SHELF.depth - 0.04]} />
        <meshStandardMaterial
          color="#1e2229"
          roughness={0.5}
          metalness={0.25}
          transparent={ghost}
          opacity={ghost ? 0.58 : 1}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[(side * SHELF.width) / 2, SHELF.height / 2, 0]}
          castShadow={!ghost}
          receiveShadow={!ghost}
          userData={ghost ? undefined : { occluder: true, adminTarget: targetData }}
        >
          <boxGeometry args={[0.055, SHELF.height, SHELF.depth]} />
          <meshStandardMaterial
            color={ghost ? "#9aa3ad" : "#1e2229"}
            roughness={0.48}
            metalness={0.28}
            transparent={ghost}
            opacity={ghost ? 0.58 : 1}
          />
        </mesh>
      ))}
      <mesh
        position={[0, SHELF.height / 2, -SHELF.depth / 2]}
        castShadow={!ghost}
        receiveShadow={!ghost}
        userData={ghost ? undefined : { occluder: true, adminTarget: targetData }}
      >
        <boxGeometry args={[SHELF.width, SHELF.height, 0.045]} />
        <meshStandardMaterial
          color="#2e343e"
          roughness={0.55}
          metalness={0.2}
          transparent={ghost}
          opacity={ghost ? 0.55 : 1}
        />
      </mesh>
      {!ghost && shelf.label.trim() && <ShelfSign title={shelf.label.trim()} width={1.85} />}
    </group>
  );
}

export function EquipmentModel({
  item,
  ghost = false,
}: {
  item: Pick<StoreEquipment, "kind" | "color"> & { id?: string };
  ghost?: boolean;
}) {
  const accent = item.color;
  const adminData = !ghost && item.id ? { kind: "equipment" as const, id: item.id } : undefined;
  const matProps = ghost ? { transparent: true, opacity: 0.58, depthWrite: false } : {};

  switch (item.kind) {
    case "fridge":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          <mesh
            position={[0, 1.02, -0.05]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={ghost ? undefined : { occluder: true, adminTarget: adminData }}
          >
            <boxGeometry args={[1.38, 2.04, 0.66]} />
            <meshStandardMaterial color={accent} roughness={0.42} metalness={0.35} {...matProps} />
          </mesh>
          <mesh position={[0, 0.98, 0.12]} userData={{ adminTarget: adminData }}>
            <planeGeometry args={[1.18, 1.66]} />
            <meshStandardMaterial
              color="#eaf5ff"
              emissive="#cce8ff"
              emissiveIntensity={0.9}
              roughness={0.3}
              {...matProps}
            />
          </mesh>
          {[0.46, 0.96, 1.46].map((y) => (
            <mesh
              key={y}
              position={[0, y, 0.22]}
              userData={ghost ? undefined : { surface: true, adminTarget: adminData }}
            >
              <boxGeometry args={[1.2, 0.025, 0.36]} />
              <meshStandardMaterial
                color="#dce6eb"
                metalness={0.6}
                roughness={0.25}
                {...matProps}
              />
            </mesh>
          ))}
          <mesh
            position={[0, 0.98, 0.34]}
            raycast={() => null}
            userData={{ adminTarget: adminData }}
          >
            <boxGeometry args={[1.24, 1.72, 0.02]} />
            <meshStandardMaterial
              color="#d8f0ff"
              transparent
              opacity={ghost ? 0.18 : 0.22}
              roughness={0.08}
              metalness={0.1}
            />
          </mesh>
          <mesh position={[0.56, 0.98, 0.39]}>
            <cylinderGeometry args={[0.015, 0.015, 0.55, 8]} />
            <meshStandardMaterial color="#d4dcde" metalness={0.8} roughness={0.22} {...matProps} />
          </mesh>
          <mesh position={[0, 1.94, 0.32]} userData={{ adminTarget: adminData }}>
            <boxGeometry args={[1.38, 0.18, 0.06]} />
            <meshStandardMaterial color="#1f4a3a" roughness={0.55} {...matProps} />
          </mesh>
        </group>
      );

    case "plant":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          <mesh
            position={[0, 0.27, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <cylinderGeometry args={[0.29, 0.21, 0.54, 16]} />
            <meshStandardMaterial color="#b5603c" roughness={0.82} {...matProps} />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <cylinderGeometry args={[0.26, 0.26, 0.05, 14]} />
            <meshStandardMaterial color="#3d2b1f" roughness={0.95} {...matProps} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.03, 0.045, 0.45, 8]} />
            <meshStandardMaterial color="#5b3e26" roughness={0.9} {...matProps} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
            const a = i * 2.1;
            const r = i === 8 ? 0 : 0.12 + (i % 3) * 0.06;
            const y = 0.85 + (i % 4) * 0.14;
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * r, y, Math.sin(a) * r]}
                scale={[1, 1.25, 1]}
                castShadow={!ghost}
                userData={adminData ? { adminTarget: adminData } : undefined}
              >
                <sphereGeometry args={[0.17 - (i % 3) * 0.025, 10, 8]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? accent : "#2c6238"}
                  roughness={0.78}
                  {...matProps}
                />
              </mesh>
            );
          })}
        </group>
      );

    case "table":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          <mesh
            position={[0, 0.74, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={ghost ? undefined : { occluder: true, surface: true, adminTarget: adminData }}
          >
            <boxGeometry args={[1.56, 0.07, 0.86]} />
            <meshStandardMaterial color={accent} roughness={0.48} {...matProps} />
          </mesh>
          {[
            [-0.68, -0.34],
            [0.68, -0.34],
            [-0.68, 0.34],
            [0.68, 0.34],
          ].map(([x, z], i) => (
            <mesh
              key={i}
              position={[x ?? 0, 0.36, z ?? 0]}
              castShadow={!ghost}
              userData={adminData ? { adminTarget: adminData } : undefined}
            >
              <boxGeometry args={[0.07, 0.72, 0.07]} />
              <meshStandardMaterial
                color="#2c3330"
                roughness={0.5}
                metalness={0.45}
                {...matProps}
              />
            </mesh>
          ))}
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[1.3, 0.04, 0.05]} />
            <meshStandardMaterial color="#2c3330" roughness={0.5} metalness={0.45} {...matProps} />
          </mesh>
        </group>
      );

    case "chair":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          <mesh
            position={[0, 0.45, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={ghost ? undefined : { surface: true, adminTarget: adminData }}
          >
            <boxGeometry args={[0.44, 0.045, 0.44]} />
            <meshStandardMaterial color={accent} roughness={0.55} {...matProps} />
          </mesh>
          <mesh
            position={[0, 0.76, -0.2]}
            rotation-x={-0.08}
            castShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <boxGeometry args={[0.44, 0.34, 0.04]} />
            <meshStandardMaterial color={accent} roughness={0.55} {...matProps} />
          </mesh>
          {[
            [-0.18, -0.18],
            [0.18, -0.18],
            [-0.18, 0.18],
            [0.18, 0.18],
          ].map(([x, z], i) => (
            <mesh key={i} position={[x ?? 0, 0.22, z ?? 0]} castShadow={!ghost}>
              <cylinderGeometry args={[0.018, 0.016, 0.44, 8]} />
              <meshStandardMaterial
                color="#242927"
                metalness={0.65}
                roughness={0.35}
                {...matProps}
              />
            </mesh>
          ))}
        </group>
      );

    case "bench":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          {[-0.13, 0, 0.13].map((z) => (
            <mesh
              key={z}
              position={[0, 0.45, z]}
              castShadow={!ghost}
              receiveShadow={!ghost}
              userData={ghost ? undefined : { surface: true, adminTarget: adminData }}
            >
              <boxGeometry args={[1.48, 0.05, 0.11]} />
              <meshStandardMaterial color={accent} roughness={0.58} {...matProps} />
            </mesh>
          ))}
          {[-0.58, 0.58].map((x) => (
            <mesh
              key={x}
              position={[x, 0.22, 0]}
              castShadow={!ghost}
              userData={adminData ? { adminTarget: adminData } : undefined}
            >
              <boxGeometry args={[0.06, 0.44, 0.42]} />
              <meshStandardMaterial
                color="#262c2a"
                metalness={0.6}
                roughness={0.38}
                {...matProps}
              />
            </mesh>
          ))}
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[1.18, 0.04, 0.04]} />
            <meshStandardMaterial color="#262c2a" metalness={0.6} roughness={0.38} {...matProps} />
          </mesh>
        </group>
      );

    case "lamp":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          <mesh
            position={[0, 0.03, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <cylinderGeometry args={[0.24, 0.26, 0.06, 20]} />
            <meshStandardMaterial color="#2b312e" metalness={0.6} roughness={0.35} {...matProps} />
          </mesh>
          <mesh
            position={[0, 0.9, 0]}
            castShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <cylinderGeometry args={[0.018, 0.022, 1.72, 10]} />
            <meshStandardMaterial color="#c9a56a" metalness={0.7} roughness={0.28} {...matProps} />
          </mesh>
          <mesh
            position={[0, 1.72, 0]}
            castShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <cylinderGeometry args={[0.16, 0.27, 0.34, 24, 1, true]} />
            <meshStandardMaterial
              color={accent}
              roughness={0.85}
              side={THREE.DoubleSide}
              {...matProps}
            />
          </mesh>
          <mesh position={[0, 1.67, 0]}>
            <sphereGeometry args={[0.075, 12, 10]} />
            <meshStandardMaterial
              color="#fff4da"
              emissive="#ffd28a"
              emissiveIntensity={2.6}
              {...matProps}
            />
          </mesh>
        </group>
      );

    case "stand":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          <mesh
            position={[0, 0.42, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={ghost ? undefined : { occluder: true, surface: true, adminTarget: adminData }}
          >
            <boxGeometry args={[1.24, 0.84, 0.56]} />
            <meshStandardMaterial color={accent} roughness={0.62} {...matProps} />
          </mesh>
          {[0.88, 1.15].map((y, idx) => (
            <mesh
              key={y}
              position={[0, y, -0.06 - idx * 0.08]}
              castShadow={!ghost}
              userData={ghost ? undefined : { surface: true, adminTarget: adminData }}
            >
              <boxGeometry args={[1.26, 0.05, 0.44 - idx * 0.08]} />
              <meshStandardMaterial color="#d2ac7c" roughness={0.55} {...matProps} />
            </mesh>
          ))}
          <mesh
            position={[0, 1.48, -0.24]}
            castShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <boxGeometry args={[1.24, 0.34, 0.04]} />
            <meshStandardMaterial color="#c9a56a" roughness={0.42} metalness={0.35} {...matProps} />
          </mesh>
        </group>
      );

    case "basket_rack":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          <mesh
            position={[0, 0.03, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <boxGeometry args={[0.56, 0.06, 0.44]} />
            <meshStandardMaterial color="#2a3130" metalness={0.65} roughness={0.35} {...matProps} />
          </mesh>
          {[-0.22, 0.22].map((x) => (
            <mesh key={x} position={[x, 0.62, -0.15]} castShadow={!ghost}>
              <cylinderGeometry args={[0.016, 0.016, 1.18, 8]} />
              <meshStandardMaterial
                color="#cfd7db"
                metalness={0.75}
                roughness={0.25}
                {...matProps}
              />
            </mesh>
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh
              key={i}
              position={[0, 0.16 + i * 0.11, 0]}
              castShadow={!ghost}
              userData={adminData ? { adminTarget: adminData } : undefined}
            >
              <boxGeometry args={[0.42, 0.16, 0.3]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? accent : "#1f4a3a"}
                roughness={0.48}
                {...matProps}
              />
            </mesh>
          ))}
        </group>
      );

    case "balloons": {
      const palette = [accent, "#e9c98a", "#fbf5e8", "#1f4a3a", accent];
      const offsets: [number, number, number][] = [
        [0, 1.92, 0],
        [-0.22, 1.66, 0.14],
        [0.23, 1.72, -0.12],
        [-0.14, 1.44, -0.18],
        [0.18, 1.48, 0.19],
      ];
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          {/* Weighted brass stand base */}
          <mesh
            position={[0, 0.04, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <cylinderGeometry args={[0.16, 0.19, 0.08, 20]} />
            <meshStandardMaterial color="#c9a56a" metalness={0.72} roughness={0.28} {...matProps} />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.04, 0.06, 0.06, 12]} />
            <meshStandardMaterial color="#2a3130" metalness={0.6} roughness={0.35} {...matProps} />
          </mesh>
          {offsets.map(([bx, by, bz], i) => {
            const len = Math.hypot(bx, by - 0.12, bz);
            const rotZ = Math.atan2(-bx, by - 0.12);
            const rotX = Math.atan2(bz, by - 0.12);
            return (
              <group key={i}>
                <mesh
                  position={[bx / 2, (by + 0.12) / 2, bz / 2]}
                  rotation={[rotX, 0, rotZ]}
                  userData={adminData ? { adminTarget: adminData } : undefined}
                >
                  <cylinderGeometry args={[0.005, 0.005, len, 6]} />
                  <meshStandardMaterial color="#d8d1c2" roughness={0.7} {...matProps} />
                </mesh>
                <mesh
                  position={[bx, by, bz]}
                  scale={[1, 1.18, 1]}
                  castShadow={!ghost}
                  userData={adminData ? { adminTarget: adminData } : undefined}
                >
                  <sphereGeometry args={[0.165, 16, 14]} />
                  <meshStandardMaterial
                    color={palette[i] ?? accent}
                    roughness={0.22}
                    metalness={0.08}
                    {...matProps}
                  />
                </mesh>
                <mesh position={[bx, by - 0.2, bz]}>
                  <coneGeometry args={[0.024, 0.045, 8]} />
                  <meshStandardMaterial
                    color={palette[i] ?? accent}
                    roughness={0.35}
                    {...matProps}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      );
    }

    case "chalkboard":
      return <ChalkboardModel accent={accent} ghost={ghost} adminData={adminData} />;

    case "flower_box":
      return (
        <group userData={adminData ? { adminTarget: adminData } : undefined}>
          {/* Wooden planter trough */}
          <mesh
            position={[0, 0.26, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={ghost ? undefined : { occluder: true, adminTarget: adminData }}
          >
            <boxGeometry args={[1.28, 0.52, 0.48]} />
            <meshStandardMaterial color="#7d5536" roughness={0.78} {...matProps} />
          </mesh>
          {/* Top rim trim */}
          <mesh position={[0, 0.52, 0]} castShadow={!ghost}>
            <boxGeometry args={[1.34, 0.05, 0.54]} />
            <meshStandardMaterial color="#5e3e26" roughness={0.68} {...matProps} />
          </mesh>
          {/* Soil bed */}
          <mesh position={[0, 0.49, 0]}>
            <boxGeometry args={[1.18, 0.04, 0.38]} />
            <meshStandardMaterial color="#38291d" roughness={0.95} {...matProps} />
          </mesh>
          {/* Foliage puffs */}
          {[-0.4, -0.18, 0.05, 0.28, 0.46].map((x, i) => (
            <mesh
              key={x}
              position={[x, 0.68 + (i % 2) * 0.06, (i % 2 === 0 ? 1 : -1) * 0.06]}
              scale={[1.05, 0.9, 1]}
              castShadow={!ghost}
              userData={adminData ? { adminTarget: adminData } : undefined}
            >
              <sphereGeometry args={[0.17 + (i % 3) * 0.025, 10, 8]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? accent : "#2c6238"}
                roughness={0.82}
                {...matProps}
              />
            </mesh>
          ))}
          {/* Warm floral blooms */}
          {[
            [-0.42, 0.85, 0.08, "#e9c98a"],
            [-0.12, 0.88, -0.06, "#c9452f"],
            [0.18, 0.84, 0.1, "#fbf5e8"],
            [0.44, 0.87, -0.04, "#c9452f"],
            [-0.26, 0.82, -0.12, "#fbf5e8"],
          ].map(([x, y, z, col], i) => (
            <mesh key={i} position={[x as number, y as number, z as number]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshStandardMaterial color={col as string} roughness={0.62} {...matProps} />
            </mesh>
          ))}
        </group>
      );
  }
}

function ChalkboardModel({
  accent,
  ghost,
  adminData,
}: {
  accent: string;
  ghost: boolean;
  adminData?: { kind: "equipment"; id: string } | undefined;
}) {
  const map = useMemo(() => (ghost ? null : chalkboardTexture(accent)), [accent, ghost]);
  useEffect(() => () => map?.dispose(), [map]);
  const matProps = ghost ? { transparent: true, opacity: 0.58, depthWrite: false } : {};

  return (
    <group userData={adminData ? { adminTarget: adminData } : undefined}>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[0, 0.54, side * 0.13]}
          rotation-x={side * -0.19}
          userData={adminData ? { adminTarget: adminData } : undefined}
        >
          {/* Wooden board frame */}
          <mesh castShadow={!ghost} receiveShadow={!ghost}>
            <boxGeometry args={[0.68, 1.06, 0.045]} />
            <meshStandardMaterial color={accent} roughness={0.68} {...matProps} />
          </mesh>
          {/* Chalk slate face */}
          <mesh position={[0, 0.05, side * 0.025]} rotation-y={side === 1 ? 0 : Math.PI}>
            <planeGeometry args={[0.56, 0.72]} />
            <meshStandardMaterial
              map={map}
              color={ghost ? "#2a3330" : "#ffffff"}
              roughness={0.88}
              {...matProps}
            />
          </mesh>
        </group>
      ))}
      {/* Brass spreader rod */}
      <mesh position={[0, 0.34, 0]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.01, 0.01, 0.36, 8]} />
        <meshStandardMaterial color="#c9a56a" metalness={0.7} roughness={0.3} {...matProps} />
      </mesh>
    </group>
  );
}

function useBannerTexture(
  banner: Pick<StoreBanner, "kind" | "title" | "subtitle" | "badge" | "color" | "imageUrl">,
  enabled: boolean,
) {
  const baseTex = useMemo(
    () => (enabled && banner.kind !== "garland" ? bannerTexture(banner) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, banner.kind, banner.title, banner.subtitle, banner.badge, banner.color],
  );

  useEffect(() => () => baseTex?.dispose(), [baseTex]);

  const [photoTex, setPhotoTex] = useState<{ key: string; texture: THREE.CanvasTexture } | null>(
    null,
  );
  const photoKey = `${banner.kind}|${banner.title}|${banner.subtitle}|${banner.badge}|${banner.color}|${banner.imageUrl ?? ""}`;

  useEffect(() => {
    if (!enabled || !banner.imageUrl || banner.kind === "garland") return;
    let activeTex: THREE.CanvasTexture | null = null;
    const cancel = loadBannerTexture(banner, (tex) => {
      activeTex = tex;
      setPhotoTex({ key: photoKey, texture: tex });
    });
    return () => {
      cancel();
      activeTex?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, photoKey]);

  return photoTex && photoTex.key === photoKey ? photoTex.texture : baseTex;
}

function GarlandModel({
  banner,
  ghost,
  adminData,
}: {
  banner: Omit<StoreBanner, "id"> & { id?: string };
  ghost: boolean;
  adminData?: { kind: "banner"; id: string } | undefined;
}) {
  const meta = BANNER_MAP.garland;
  const matProps = ghost ? { transparent: true, opacity: 0.58, depthWrite: false } : {};
  const ropeGeo = useMemo(() => {
    const half = meta.width / 2;
    const pts = [
      new THREE.Vector3(-half, 0.16, 0),
      new THREE.Vector3(-half * 0.5, -0.02, 0),
      new THREE.Vector3(0, -0.1, 0),
      new THREE.Vector3(half * 0.5, -0.02, 0),
      new THREE.Vector3(half, 0.16, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 24, 0.01, 6, false);
  }, [meta.width]);

  const flagGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array([-0.11, 0, 0, 0.11, 0, 0, 0, -0.28, 0]);
    geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => () => ropeGeo.dispose(), [ropeGeo]);
  useEffect(() => () => flagGeo.dispose(), [flagGeo]);

  const flagColors = [banner.color, "#e9c98a", "#fbf5e8"];
  const wireLen = Math.max(0.12, ROOM.height - (banner.y + 0.16));
  const count = 11;

  return (
    <group
      position={[banner.x, banner.y, banner.z]}
      rotation-y={banner.rot}
      userData={adminData ? { adminTarget: adminData } : undefined}
    >
      {/* Two vertical suspension wires */}
      {[-meta.width / 2, meta.width / 2].map((wx) => (
        <mesh key={wx} position={[wx, 0.16 + wireLen / 2, 0]}>
          <cylinderGeometry args={[0.006, 0.006, wireLen, 6]} />
          <meshStandardMaterial color="#3c4441" metalness={0.65} roughness={0.35} {...matProps} />
        </mesh>
      ))}
      {/* Draped rope */}
      <mesh geometry={ropeGeo} userData={adminData ? { adminTarget: adminData } : undefined}>
        <meshStandardMaterial color="#e9c98a" roughness={0.75} {...matProps} />
      </mesh>
      {/* Festive triangular pennants */}
      {Array.from({ length: count }).map((_, i) => {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const fx = (t - 0.5) * (meta.width - 0.34);
        const sag = -0.1 + Math.pow((t - 0.5) * 2, 2) * 0.24;
        return (
          <mesh
            key={i}
            geometry={flagGeo}
            position={[fx, sag, 0]}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <meshStandardMaterial
              color={flagColors[i % flagColors.length]}
              roughness={0.72}
              side={THREE.DoubleSide}
              {...matProps}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export function BannerModel({
  banner,
  ghost = false,
}: {
  banner: Omit<StoreBanner, "id"> & { id?: string };
  ghost?: boolean;
}) {
  const adminData = !ghost && banner.id ? { kind: "banner" as const, id: banner.id } : undefined;
  const matProps = ghost ? { transparent: true, opacity: 0.58, depthWrite: false } : {};
  const map = useBannerTexture(banner, !ghost);
  const meta = BANNER_MAP[banner.kind];

  switch (banner.kind) {
    case "wall":
      return (
        <group
          position={[banner.x, banner.y, banner.z]}
          rotation-y={banner.rot}
          userData={adminData ? { adminTarget: adminData } : undefined}
        >
          {/* Brass frame backing */}
          <mesh
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <boxGeometry args={[meta.width + 0.08, meta.height + 0.08, 0.045]} />
            <meshStandardMaterial color="#c9a56a" metalness={0.55} roughness={0.35} {...matProps} />
          </mesh>
          {/* Graphic face */}
          <mesh
            position={[0, 0, 0.025]}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <planeGeometry args={[meta.width, meta.height]} />
            <meshStandardMaterial
              key={map?.uuid ?? "ghost-wall"}
              map={map}
              color={ghost ? banner.color : "#ffffff"}
              roughness={0.62}
              {...matProps}
            />
          </mesh>
        </group>
      );

    case "hanging": {
      const wireLen = Math.max(0.15, ROOM.height - (banner.y + meta.height / 2));
      return (
        <group
          position={[banner.x, banner.y, banner.z]}
          rotation-y={banner.rot}
          userData={adminData ? { adminTarget: adminData } : undefined}
        >
          {/* Slim steel wires up to ceiling */}
          {[-meta.width * 0.38, meta.width * 0.38].map((wx) => (
            <mesh key={wx} position={[wx, meta.height / 2 + wireLen / 2, 0]}>
              <cylinderGeometry args={[0.008, 0.008, wireLen, 6]} />
              <meshStandardMaterial
                color="#3c4441"
                metalness={0.75}
                roughness={0.3}
                {...matProps}
              />
            </mesh>
          ))}
          {/* Frame core */}
          <mesh castShadow={!ghost} userData={adminData ? { adminTarget: adminData } : undefined}>
            <boxGeometry args={[meta.width + 0.06, meta.height + 0.06, 0.04]} />
            <meshStandardMaterial color="#2a312e" metalness={0.45} roughness={0.4} {...matProps} />
          </mesh>
          {/* Double-sided banner artwork */}
          {[1, -1].map((side) => (
            <mesh
              key={side}
              position={[0, 0, side * 0.023]}
              rotation-y={side === 1 ? 0 : Math.PI}
              userData={adminData ? { adminTarget: adminData } : undefined}
            >
              <planeGeometry args={[meta.width, meta.height]} />
              <meshStandardMaterial
                key={map?.uuid ?? `ghost-hang-${side}`}
                map={map}
                color={ghost ? banner.color : "#ffffff"}
                roughness={0.58}
                {...matProps}
              />
            </mesh>
          ))}
        </group>
      );
    }

    case "floor_stand":
      return (
        <group
          position={[banner.x, 0, banner.z]}
          rotation-y={banner.rot}
          userData={adminData ? { adminTarget: adminData } : undefined}
        >
          {/* Roll-up aluminum cassette base */}
          <mesh
            position={[0, 0.045, 0]}
            castShadow={!ghost}
            receiveShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <boxGeometry args={[meta.width + 0.06, 0.09, 0.24]} />
            <meshStandardMaterial color="#c9d1d4" metalness={0.72} roughness={0.28} {...matProps} />
          </mesh>
          {/* Stabilizer feet */}
          {[-0.28, 0.28].map((fx) => (
            <mesh key={fx} position={[fx, 0.015, 0]}>
              <boxGeometry args={[0.06, 0.03, 0.36]} />
              <meshStandardMaterial
                color="#2d3532"
                metalness={0.55}
                roughness={0.38}
                {...matProps}
              />
            </mesh>
          ))}
          {/* Rear support pole */}
          <mesh position={[0, meta.height / 2 + 0.04, -0.045]}>
            <cylinderGeometry args={[0.014, 0.014, meta.height - 0.02, 8]} />
            <meshStandardMaterial color="#c9d1d4" metalness={0.78} roughness={0.25} {...matProps} />
          </mesh>
          {/* Top grip bar */}
          <mesh position={[0, meta.height + 0.06, 0]} castShadow={!ghost}>
            <boxGeometry args={[meta.width + 0.04, 0.04, 0.04]} />
            <meshStandardMaterial color="#c9a56a" metalness={0.62} roughness={0.32} {...matProps} />
          </mesh>
          {/* Banner body backing */}
          <mesh
            position={[0, meta.height / 2 + 0.07, 0]}
            castShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <boxGeometry args={[meta.width, meta.height - 0.02, 0.016]} />
            <meshStandardMaterial color="#1f2c27" roughness={0.72} {...matProps} />
          </mesh>
          {/* Front graphic */}
          <mesh
            position={[0, meta.height / 2 + 0.07, 0.011]}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <planeGeometry args={[meta.width, meta.height - 0.02]} />
            <meshStandardMaterial
              key={map?.uuid ?? "ghost-stand"}
              map={map}
              color={ghost ? banner.color : "#ffffff"}
              roughness={0.55}
              {...matProps}
            />
          </mesh>
        </group>
      );

    case "arch": {
      const halfSpan = meta.width / 2 - 0.12;
      const signY = 2.42;
      const signH = 0.64;
      return (
        <group
          position={[banner.x, 0, banner.z]}
          rotation-y={banner.rot}
          userData={adminData ? { adminTarget: adminData } : undefined}
        >
          {/* Left & right walkable pillars */}
          {[-halfSpan, halfSpan].map((px) => (
            <group key={px} position={[px, 0, 0]}>
              <mesh
                position={[0, 0.06, 0]}
                castShadow={!ghost}
                receiveShadow={!ghost}
                userData={adminData ? { adminTarget: adminData } : undefined}
              >
                <boxGeometry args={[0.3, 0.12, 0.3]} />
                <meshStandardMaterial
                  color="#c9a56a"
                  metalness={0.52}
                  roughness={0.35}
                  {...matProps}
                />
              </mesh>
              <mesh
                position={[0, 1.42, 0]}
                castShadow={!ghost}
                receiveShadow={!ghost}
                userData={ghost ? undefined : { occluder: true, adminTarget: adminData }}
              >
                <boxGeometry args={[0.22, 2.72, 0.22]} />
                <meshStandardMaterial color={banner.color} roughness={0.58} {...matProps} />
              </mesh>
              <mesh position={[0, 2.8, 0]}>
                <boxGeometry args={[0.3, 0.08, 0.3]} />
                <meshStandardMaterial
                  color="#c9a56a"
                  metalness={0.58}
                  roughness={0.32}
                  {...matProps}
                />
              </mesh>
            </group>
          ))}
          {/* Top header beam */}
          <mesh
            position={[0, signY, 0]}
            castShadow={!ghost}
            userData={adminData ? { adminTarget: adminData } : undefined}
          >
            <boxGeometry args={[meta.width, signH + 0.08, 0.2]} />
            <meshStandardMaterial color="#1f4a3a" roughness={0.55} {...matProps} />
          </mesh>
          {/* Double-sided overhead promo banner */}
          {[1, -1].map((side) => (
            <mesh
              key={side}
              position={[0, signY, side * 0.105]}
              rotation-y={side === 1 ? 0 : Math.PI}
              userData={adminData ? { adminTarget: adminData } : undefined}
            >
              <planeGeometry args={[meta.width - 0.16, signH]} />
              <meshStandardMaterial
                key={map?.uuid ?? `ghost-arch-${side}`}
                map={map}
                color={ghost ? banner.color : "#ffffff"}
                roughness={0.55}
                {...matProps}
              />
            </mesh>
          ))}
        </group>
      );
    }

    case "garland":
      return <GarlandModel banner={banner} ghost={ghost} adminData={adminData} />;
  }
}

function useProductVisual(id: string, product: CustomProduct | null, textures: StoreTextures) {
  const gl = useThree((s) => s.gl);
  const imageUrl = product?.imageUrl ?? null;
  const shape = product?.shape ?? "box";

  const [cutout, setCutout] = useState<{
    url: string;
    texture: THREE.CanvasTexture;
    aspect: number;
  } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!imageUrl) return;
    let activeTex: THREE.CanvasTexture | null = null;
    const cancel = loadProductCutoutTexture(
      imageUrl,
      (tex, aspect) => {
        activeTex = tex;
        setFailedUrl((prev) => (prev === imageUrl ? null : prev));
        setCutout({ url: imageUrl, texture: tex, aspect });
        gl.shadowMap.needsUpdate = true;
      },
      () => {
        setFailedUrl(imageUrl);
      },
    );
    return () => {
      cancel();
      activeTex?.dispose();
    };
  }, [imageUrl, gl]);

  const activeCutout = cutout && cutout.url === imageUrl ? cutout : null;
  const useFallbackCard = Boolean(product && (!imageUrl || failedUrl === imageUrl));
  const isCutout = Boolean(product && imageUrl && activeCutout && failedUrl !== imageUrl);

  const cardMap = useMemo(() => {
    if (useFallbackCard && product) {
      return customProductTexture({
        name: product.name,
        unit: product.unit,
        color: product.color,
        imageUrl: null,
      });
    }
    if (!product && isBuiltinProductId(id)) return productMap(id, textures);
    return null;
  }, [id, product, useFallbackCard, textures]);

  useEffect(() => {
    if (!product || !cardMap) return;
    return () => cardMap.dispose();
  }, [product, cardMap]);

  const geometry = useMemo(() => {
    if (isCutout && activeCutout) {
      const h = customCutoutHeight(shape);
      const w = Math.max(0.11, Math.min(0.42, h * activeCutout.aspect));
      return new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
    }
    if (product) return customGeometryForShape(shape);
    if (isBuiltinProductId(id)) return GEOMETRY[id]();
    return customGeometryForShape("box");
  }, [id, product, isCutout, activeCutout, shape]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  const ready = !product || useFallbackCard || isCutout;

  return {
    ready,
    isCutout,
    geometry,
    map: isCutout ? (activeCutout?.texture ?? null) : cardMap,
  };
}

export function SingleProductMesh({
  id,
  product,
  textures,
  position,
  rotation = 0,
  ghost = false,
  looseId,
}: {
  id: string;
  product: CustomProduct | null;
  textures: StoreTextures;
  position: [number, number, number];
  rotation?: number;
  ghost?: boolean;
  looseId?: string;
}) {
  const { ready, isCutout, geometry, map } = useProductVisual(id, product, textures);
  if (!ready) return null;

  return (
    <mesh
      geometry={geometry}
      position={position}
      rotation-y={rotation}
      castShadow={!ghost}
      receiveShadow={!ghost && !isCutout}
      userData={
        ghost
          ? undefined
          : {
              productId: id,
              ...(looseId ? { looseId, adminTarget: { kind: "loose" as const, id: looseId } } : {}),
            }
      }
    >
      <meshStandardMaterial
        key={map?.uuid ?? "nomap"}
        map={map}
        vertexColors={!product && map === null}
        color={product ? "#ffffff" : undefined}
        roughness={product?.shape === "bottle" || product?.shape === "jar" ? 0.28 : 0.5}
        alphaTest={isCutout ? 0.25 : 0}
        side={isCutout ? THREE.DoubleSide : THREE.FrontSide}
        transparent={ghost}
        opacity={ghost ? 0.65 : 1}
        depthWrite={!ghost}
      />
    </mesh>
  );
}

const EMPTY_SET: ReadonlySet<string> = new Set();

function CustomProductInstances({
  id,
  product,
  capacity,
  spots,
  textures,
  focus,
}: {
  id: string;
  product: CustomProduct | null;
  capacity: number;
  spots: Placement[];
  textures: StoreTextures;
  focus: RefObject<Focus>;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const lifted = useRef<number | null>(null);
  const { ready, isCutout, geometry, map } = useProductVisual(id, product, textures);
  const slotKeys = useMemo(() => spots.map((s) => s.key ?? ""), [spots]);

  useLayoutEffect(() => {
    const target = mesh.current;
    if (!target) return;
    target.count = spots.length;
    target.userData["slotKeys"] = slotKeys;
    spots.forEach((spot, i) => {
      dummy.position.set(spot.x, spot.y, spot.z);
      dummy.rotation.set(0, spot.rot, 0);
      dummy.scale.setScalar(spot.scale ?? 1);
      dummy.updateMatrix();
      target.setMatrixAt(i, dummy.matrix);
    });
    target.instanceMatrix.needsUpdate = true;
    target.computeBoundingSphere();
    lifted.current = null;
  }, [spots, slotKeys, geometry, ready]);

  useFrame(() => {
    const target = mesh.current;
    if (!target) return;
    const next = focus.current?.id === id && !focus.current.looseId ? focus.current.instance : null;
    if (next === lifted.current) return;
    const previous = lifted.current === null ? undefined : spots[lifted.current];
    if (previous && lifted.current !== null && lifted.current < spots.length) {
      dummy.position.set(previous.x, previous.y, previous.z);
      dummy.rotation.set(0, previous.rot, 0);
      dummy.scale.setScalar(previous.scale ?? 1);
      dummy.updateMatrix();
      target.setMatrixAt(lifted.current, dummy.matrix);
      target.instanceMatrix.needsUpdate = true;
    }
    const spot = next === null ? undefined : spots[next];
    if (spot && next !== null && next < spots.length) {
      dummy.position.set(spot.x, spot.y, spot.z);
      dummy.rotation.set(0, spot.rot, 0);
      dummy.scale.setScalar((spot.scale ?? 1) * 1.18);
      dummy.updateMatrix();
      target.setMatrixAt(next, dummy.matrix);
      target.instanceMatrix.needsUpdate = true;
    }
    lifted.current = next;
  });

  if (!ready || capacity === 0) return null;

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, capacity]}
      userData={{ productId: id, slotKeys }}
      castShadow
      receiveShadow={!isCutout}
    >
      <meshStandardMaterial
        key={map?.uuid ?? "nomap"}
        map={map}
        vertexColors={!product && map === null}
        color={product ? "#ffffff" : undefined}
        roughness={product?.shape === "bottle" || product?.shape === "jar" ? 0.28 : 0.5}
        alphaTest={isCutout ? 0.25 : 0}
        side={isCutout ? THREE.DoubleSide : THREE.FrontSide}
      />
    </instancedMesh>
  );
}

function SelectionOutline({ admin, selected }: { admin: AdminState; selected: SelectedTarget }) {
  if (!selected) return null;

  if (selected.kind === "shelf") {
    const shelf = admin.shelves.find((s) => s.id === selected.id);
    if (!shelf) return null;
    return (
      <mesh
        position={[shelf.x, 0.015, shelf.z]}
        rotation={[-Math.PI / 2, 0, shelf.rot]}
        raycast={() => null}
      >
        <planeGeometry args={[SHELF.width + 0.26, SHELF.depth + 0.26]} />
        <meshBasicMaterial color="#e09a24" transparent opacity={0.45} depthWrite={false} />
      </mesh>
    );
  }

  if (selected.kind === "equipment") {
    const eq = admin.equipment.find((e) => e.id === selected.id);
    if (!eq) return null;
    const meta = EQUIPMENT_MAP[eq.kind];
    return (
      <mesh
        position={[eq.x, 0.015, eq.z]}
        rotation={[-Math.PI / 2, 0, eq.rot]}
        raycast={() => null}
      >
        <planeGeometry args={[meta.width + 0.24, meta.depth + 0.24]} />
        <meshBasicMaterial color="#e09a24" transparent opacity={0.45} depthWrite={false} />
      </mesh>
    );
  }

  if (selected.kind === "builtin") {
    const f = resolveBuiltinFixture(selected.id, admin.builtinFixtureOverrides);
    if (f.hidden) return null;
    return (
      <mesh position={[f.x, 0.018, f.z]} rotation={[-Math.PI / 2, 0, f.rot]} raycast={() => null}>
        <planeGeometry args={[f.width + 0.28, f.depth + 0.28]} />
        <meshBasicMaterial color="#e09a24" transparent opacity={0.48} depthWrite={false} />
      </mesh>
    );
  }

  if (selected.kind === "banner") {
    const b = admin.banners.find((x) => x.id === selected.id);
    if (!b) return null;
    const meta = BANNER_MAP[b.kind];
    if (b.kind === "wall") {
      return (
        <mesh position={[b.x, b.y, b.z]} rotation-y={b.rot} raycast={() => null}>
          <planeGeometry args={[meta.width + 0.22, meta.height + 0.22]} />
          <meshBasicMaterial color="#e09a24" transparent opacity={0.42} depthWrite={false} />
        </mesh>
      );
    }
    return (
      <mesh
        position={[b.x, b.kind === "floor_stand" || b.kind === "arch" ? 0.02 : b.y, b.z]}
        rotation={
          b.kind === "floor_stand" || b.kind === "arch" ? [-Math.PI / 2, 0, b.rot] : [0, b.rot, 0]
        }
        raycast={() => null}
      >
        <planeGeometry
          args={[
            meta.width + 0.22,
            b.kind === "floor_stand" || b.kind === "arch" ? meta.depth + 0.26 : meta.height + 0.2,
          ]}
        />
        <meshBasicMaterial
          color="#e09a24"
          transparent
          opacity={0.4}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    );
  }

  const loose = admin.looseProducts.find((lp) => lp.id === selected.id);
  if (!loose) return null;
  return (
    <mesh
      position={[loose.x, loose.y + 0.015, loose.z]}
      rotation={[-Math.PI / 2, 0, 0]}
      raycast={() => null}
    >
      <ringGeometry args={[0.18, 0.26, 32]} />
      <meshBasicMaterial color="#e09a24" transparent opacity={0.85} depthWrite={false} />
    </mesh>
  );
}

export function AdminObjects({
  admin,
  textures,
  focus,
  selected = null,
  takenKeys = EMPTY_SET,
  takenLooseIds = EMPTY_SET,
}: {
  admin: AdminState;
  textures: StoreTextures;
  focus: RefObject<Focus>;
  selected?: SelectedTarget;
  takenKeys?: ReadonlySet<string>;
  takenLooseIds?: ReadonlySet<string>;
}) {
  const gl = useThree((s) => s.gl);
  const placements = useMemo(() => computeAdminProductPlacements(admin), [admin]);
  const visibleLoose = useMemo(
    () => filterRemainingLooseProducts(admin.looseProducts, takenLooseIds),
    [admin.looseProducts, takenLooseIds],
  );
  const productById = useMemo(
    () => new Map(admin.products.map((p) => [p.id, p])),
    [admin.products],
  );

  // Re-bake the frozen shadow map once whenever custom shelves, equipment, banners, overrides, loose items, or roomSize change.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [
    gl,
    admin.shelves,
    admin.equipment,
    admin.banners,
    admin.looseProducts,
    admin.shelfOverrides,
    admin.builtinFixtureOverrides,
    admin.roomSize,
  ]);

  return (
    <group>
      {admin.shelves.map((shelf) => (
        <CustomShelfMesh
          key={shelf.id}
          shelf={shelf}
          textures={textures}
          customProducts={admin.products}
          priceOverrides={admin.priceOverrides}
        />
      ))}
      {admin.equipment.map((item) => (
        <group
          key={item.id}
          position={[item.x, 0, item.z]}
          rotation-y={item.rot}
          userData={{ adminTarget: { kind: "equipment" as const, id: item.id } }}
        >
          <EquipmentModel item={item} />
        </group>
      ))}
      {admin.banners.map((banner) => (
        <BannerModel key={banner.id} banner={banner} />
      ))}
      {Object.entries(placements).map(([id, spots]) => {
        const custom = productById.get(id) ?? null;
        if (!custom && !isBuiltinProductId(id)) return null;
        const visibleSpots = filterRemainingPlacements(spots, takenKeys);
        return (
          <CustomProductInstances
            key={`${id}-${custom?.imageUrl ?? ""}-${custom?.shape ?? ""}-${custom?.color ?? ""}-${spots.length}`}
            id={id}
            product={custom}
            capacity={spots.length}
            spots={visibleSpots}
            textures={textures}
            focus={focus}
          />
        );
      })}
      {visibleLoose.map((lp: LooseProduct) => {
        const custom = productById.get(lp.productId) ?? null;
        if (!custom && !isBuiltinProductId(lp.productId)) return null;
        return (
          <SingleProductMesh
            key={`${lp.id}-${custom?.imageUrl ?? ""}-${custom?.shape ?? ""}-${custom?.color ?? ""}`}
            id={lp.productId}
            product={custom}
            textures={textures}
            position={[lp.x, lp.y, lp.z]}
            rotation={lp.rot}
            looseId={lp.id}
          />
        );
      })}
      <SelectionOutline admin={admin} selected={selected} />
    </group>
  );
}
