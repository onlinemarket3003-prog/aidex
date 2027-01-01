import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

import {
  BANNER_MAP,
  EQUIPMENT_MAP,
  bannerColliders,
  builtinColliders,
  builtinFixtureCollider,
  clampStorePosition,
  customShelfCollider,
  dynamicColliders,
  equipmentCollider,
  getAllColliders,
  isPlacementClear,
  resolveBuiltinFixture,
  roomBoxForSize,
  snapCoord,
  type AdminState,
  type BannerKind,
  type BuiltinFixtureId,
  type EditorTool,
  type SelectedTarget,
} from "../sim/admin";
import { ROOM, SHELF, SHELF_CLEAR_HEIGHT, SHELVES } from "../sim/layout";
import type { Box } from "../sim/movement";
import { BannerModel, CustomShelfMesh, EquipmentModel, SingleProductMesh } from "./AdminObjects";
import type { StoreTextures } from "./assets";
import { BuiltinFixtureGhost } from "./Room";

type FloorHit = { x: number; y: number; z: number; rot?: number; valid: boolean };
type ShelfLevelHit = {
  shelfKind: "builtin" | "custom";
  shelfIndex?: number;
  shelfId?: string;
  level: number;
  x: number;
  y: number;
  z: number;
  rot: number;
};

const FLOOR_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function findAdminTarget(object: THREE.Object3D | null): NonNullable<SelectedTarget> | null {
  let curr: THREE.Object3D | null = object;
  while (curr) {
    const t = curr.userData?.["adminTarget"] as NonNullable<SelectedTarget> | undefined;
    if (t && typeof t.kind === "string" && typeof t.id === "string") return t;
    curr = curr.parent;
  }
  return null;
}

export function AdminEditorLayer({
  admin,
  world,
  textures,
  tool,
  selected,
  onSelect,
  onPlaceShelf,
  onPlaceEquipment,
  onPlaceBanner,
  onPlaceLooseProduct,
  onFillShelfLevel,
  onCommitMove,
}: {
  admin: AdminState;
  world: RefObject<THREE.Group | null>;
  textures: StoreTextures;
  tool: EditorTool;
  selected: SelectedTarget;
  onSelect: (target: SelectedTarget) => void;
  onPlaceShelf: (pos: { x: number; z: number; rot: number }) => void;
  onPlaceEquipment: (pos: { x: number; z: number; rot: number }) => void;
  onPlaceBanner: (pos: { x: number; y: number; z: number; rot: number }) => void;
  onPlaceLooseProduct: (pos: { x: number; y: number; z: number; rot: number }) => void;
  onFillShelfLevel: (hit: {
    shelfKind: "builtin" | "custom";
    shelfIndex?: number;
    shelfId?: string;
    level: number;
  }) => void;
  onCommitMove: (pos: { x: number; y: number; z: number; rot: number }) => void;
}) {
  const { camera, gl } = useThree();
  const [cursorHit, setCursorHit] = useState<FloorHit | null>(null);
  const [shelfHit, setShelfHit] = useState<ShelfLevelHit | null>(null);
  const raycaster = useRef(new THREE.Raycaster());
  const pointer = useRef(new THREE.Vector2());
  const shelfPlaneRefs = useRef<(THREE.Mesh | null)[]>([]);
  const roomBox = useMemo(() => roomBoxForSize(admin.roomSize), [admin.roomSize]);

  const gridGeo = useMemo(() => {
    const pts: number[] = [];
    const { minX, maxX, minZ, maxZ } = roomBox;
    const step = 0.5;
    for (let x = minX; x <= maxX + 0.001; x += step) {
      pts.push(x, 0.012, minZ, x, 0.012, maxZ);
    }
    for (let z = minZ; z <= maxZ + 0.001; z += step) {
      pts.push(minX, 0.012, z, maxX, 0.012, z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, [roomBox]);

  useEffect(() => () => gridGeo.dispose(), [gridGeo]);

  const allShelfLevels = useMemo(() => {
    const list: {
      key: string;
      shelfKind: "builtin" | "custom";
      shelfIndex?: number;
      shelfId?: string;
      level: number;
      x: number;
      y: number;
      z: number;
      rot: number;
    }[] = [];
    SHELVES.forEach((_, idx) => {
      const f = resolveBuiltinFixture(
        `shelf_${idx}` as BuiltinFixtureId,
        admin.builtinFixtureOverrides,
      );
      if (f.hidden) return;
      SHELF.levels.forEach((ly, level) => {
        const lx = 0;
        const lz = SHELF.depth / 2 - 0.12;
        list.push({
          key: `b-${idx}-${level}`,
          shelfKind: "builtin",
          shelfIndex: idx,
          level,
          x: f.x + lx * Math.cos(f.rot) + lz * Math.sin(f.rot),
          y: ly + SHELF.board / 2 + SHELF_CLEAR_HEIGHT / 2,
          z: f.z - lx * Math.sin(f.rot) + lz * Math.cos(f.rot),
          rot: f.rot,
        });
      });
    });
    admin.shelves.forEach((s) => {
      SHELF.levels.forEach((ly, level) => {
        const lx = 0;
        const lz = SHELF.depth / 2 - 0.12;
        list.push({
          key: `c-${s.id}-${level}`,
          shelfKind: "custom",
          shelfId: s.id,
          level,
          x: s.x + lx * Math.cos(s.rot) + lz * Math.sin(s.rot),
          y: ly + SHELF.board / 2 + SHELF_CLEAR_HEIGHT / 2,
          z: s.z - lx * Math.sin(s.rot) + lz * Math.cos(s.rot),
          rot: s.rot,
        });
      });
    });
    return list;
  }, [admin.shelves, admin.builtinFixtureOverrides]);

  // Blockers list excluding the object currently being moved
  const blockers = useMemo<Box[]>(() => {
    if (tool.kind === "move") {
      const excludeBuiltin = tool.target.kind === "builtin" ? tool.target.id : undefined;
      const filtered: AdminState = {
        ...admin,
        shelves:
          tool.target.kind === "shelf"
            ? admin.shelves.filter((s) => s.id !== tool.target.id)
            : admin.shelves,
        equipment:
          tool.target.kind === "equipment"
            ? admin.equipment.filter((e) => e.id !== tool.target.id)
            : admin.equipment,
        banners:
          tool.target.kind === "banner"
            ? admin.banners.filter((b) => b.id !== tool.target.id)
            : admin.banners,
      };
      return [
        ...builtinColliders(admin.builtinFixtureOverrides, excludeBuiltin),
        ...dynamicColliders(filtered),
      ];
    }
    return getAllColliders(admin);
  }, [admin, tool]);

  const productById = useMemo(
    () => new Map(admin.products.map((p) => [p.id, p])),
    [admin.products],
  );

  const checkValid = (x: number, z: number): boolean => {
    if (tool.kind === "place_shelf") {
      return isPlacementClear(customShelfCollider({ x, z, rot: tool.rot }), blockers, roomBox);
    }
    if (tool.kind === "place_equipment") {
      return isPlacementClear(
        equipmentCollider({ kind: tool.eqKind, x, z, rot: tool.rot }),
        blockers,
        roomBox,
      );
    }
    if (tool.kind === "place_banner") {
      const boxes = bannerColliders({ kind: tool.bannerKind, x, z, rot: tool.rot });
      if (boxes.length === 0) return true;
      return boxes.every((b) => isPlacementClear(b, blockers, roomBox));
    }
    if (tool.kind === "move") {
      if (tool.target.kind === "shelf") {
        return isPlacementClear(customShelfCollider({ x, z, rot: tool.rot }), blockers, roomBox);
      }
      if (tool.target.kind === "equipment") {
        const eq = admin.equipment.find((e) => e.id === tool.target.id);
        if (!eq) return false;
        return isPlacementClear(
          equipmentCollider({ kind: eq.kind, x, z, rot: tool.rot }),
          blockers,
          roomBox,
        );
      }
      if (tool.target.kind === "banner") {
        const b = admin.banners.find((item) => item.id === tool.target.id);
        if (!b) return false;
        const boxes = bannerColliders({ kind: b.kind, x, z, rot: tool.rot });
        if (boxes.length === 0) return true;
        return boxes.every((bx) => isPlacementClear(bx, blockers, roomBox));
      }
      if (tool.target.kind === "builtin") {
        return isPlacementClear(
          builtinFixtureCollider(
            tool.target.id,
            { x, z, rot: tool.rot },
            admin.builtinFixtureOverrides,
          ),
          blockers,
          roomBox,
        );
      }
      return true;
    }
    return true;
  };

  useEffect(() => {
    const canvas = gl.domElement;
    let downPos: { x: number; y: number; button: number } | null = null;

    const toNdc = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.current.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.current.setFromCamera(pointer.current, camera);
    };

    const castFloor = (): FloorHit | null => {
      const pt = new THREE.Vector3();
      const hit = raycaster.current.ray.intersectPlane(FLOOR_PLANE, pt);
      if (!hit) return null;
      const clamped = clampStorePosition(snapCoord(pt.x), snapCoord(pt.z), 0.35, roomBox);
      return { x: clamped.x, y: 0, z: clamped.z, valid: checkValid(clamped.x, clamped.z) };
    };

    const castSurface = (): FloorHit | null => {
      const root = world.current;
      if (root) {
        const hits = raycaster.current.intersectObject(root, true);
        for (const h of hits) {
          if (h.object.userData?.["surface"] && (h.face?.normal.y ?? 1) > 0.5) {
            const clamped = clampStorePosition(h.point.x, h.point.z, 0.25, roomBox);
            return {
              x: Number(clamped.x.toFixed(2)),
              y: Number(Math.max(0, h.point.y).toFixed(3)),
              z: Number(clamped.z.toFixed(2)),
              valid: true,
            };
          }
        }
      }
      return castFloor();
    };

    const castShelfLevel = (): ShelfLevelHit | null => {
      const targets = shelfPlaneRefs.current.filter((m): m is THREE.Mesh => m !== null);
      if (!targets.length) return null;
      const hits = raycaster.current.intersectObjects(targets, false);
      const first = hits[0];
      if (!first) return null;
      const meta = first.object.userData?.["shelfHit"] as ShelfLevelHit | undefined;
      return meta ?? null;
    };

    const castWall = (): FloorHit | null => {
      const { minX, maxX, minZ, maxZ } = roomBox;
      const halfW = BANNER_MAP.wall.width / 2 + 0.15;
      const walls: { plane: THREE.Plane; rot: number; offsetX: number; offsetZ: number }[] = [
        {
          plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), -minZ),
          rot: 0,
          offsetX: 0,
          offsetZ: 0.055,
        },
        {
          plane: new THREE.Plane(new THREE.Vector3(0, 0, -1), maxZ),
          rot: Math.PI,
          offsetX: 0,
          offsetZ: -0.055,
        },
        {
          plane: new THREE.Plane(new THREE.Vector3(1, 0, 0), -minX),
          rot: Math.PI / 2,
          offsetX: 0.055,
          offsetZ: 0,
        },
        {
          plane: new THREE.Plane(new THREE.Vector3(-1, 0, 0), maxX),
          rot: -Math.PI / 2,
          offsetX: -0.055,
          offsetZ: 0,
        },
      ];
      let best: { dist: number; hit: FloorHit } | null = null;
      const pt = new THREE.Vector3();
      for (const w of walls) {
        const inter = raycaster.current.ray.intersectPlane(w.plane, pt);
        if (!inter) continue;
        // Only accept hits on the inner face of the wall the camera is looking at.
        if (w.plane.normal.dot(raycaster.current.ray.direction) >= -0.05) continue;
        if (pt.x < minX - 0.1 || pt.x > maxX + 0.1 || pt.z < minZ - 0.1 || pt.z > maxZ + 0.1)
          continue;
        if (pt.y < 0.5 || pt.y > ROOM.height + 0.2) continue;
        const dist = pt.distanceTo(camera.position);
        const y = Number(
          Math.max(1.0, Math.min(ROOM.height - 0.72, snapCoord(pt.y, 0.1))).toFixed(2),
        );
        const x =
          w.rot === 0 || w.rot === Math.PI
            ? Math.max(minX + halfW, Math.min(maxX - halfW, snapCoord(pt.x)))
            : snapCoord(pt.x) + w.offsetX;
        const z =
          w.rot === Math.PI / 2 || w.rot === -Math.PI / 2
            ? Math.max(minZ + halfW, Math.min(maxZ - halfW, snapCoord(pt.z)))
            : snapCoord(pt.z) + w.offsetZ;
        const finalX =
          w.rot === Math.PI / 2 ? minX + 0.055 : w.rot === -Math.PI / 2 ? maxX - 0.055 : x;
        const finalZ = w.rot === 0 ? minZ + 0.055 : w.rot === Math.PI ? maxZ - 0.055 : z;
        if (!best || dist < best.dist) {
          best = {
            dist,
            hit: {
              x: Number(finalX.toFixed(2)),
              y,
              z: Number(finalZ.toFixed(2)),
              rot: w.rot,
              valid: true,
            },
          };
        }
      }
      return best ? best.hit : null;
    };

    const castForBanner = (kind: BannerKind): FloorHit | null => {
      if (kind === "wall") return castWall();
      const base = castFloor();
      if (!base) return null;
      if (kind === "hanging" || kind === "garland") {
        return { ...base, y: BANNER_MAP[kind].defaultY, valid: true };
      }
      return { ...base, y: 0 };
    };

    const onMove = (e: PointerEvent) => {
      toNdc(e);
      if (tool.kind === "place_product_shelf") {
        setShelfHit(castShelfLevel());
        setCursorHit(null);
        return;
      }
      setShelfHit(null);
      if (tool.kind === "place_product_free") {
        setCursorHit(castSurface());
      } else if (tool.kind === "place_banner") {
        setCursorHit(castForBanner(tool.bannerKind));
      } else if (
        tool.kind === "place_shelf" ||
        tool.kind === "place_equipment" ||
        tool.kind === "move"
      ) {
        if (tool.kind === "move" && tool.target.kind === "loose") {
          setCursorHit(castSurface());
        } else if (tool.kind === "move" && tool.target.kind === "banner") {
          const b = admin.banners.find((item) => item.id === tool.target.id);
          setCursorHit(b ? castForBanner(b.kind) : castFloor());
        } else {
          setCursorHit(castFloor());
        }
      } else {
        setCursorHit(null);
      }
    };

    const onDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY, button: e.button };
    };

    const onUp = (e: PointerEvent) => {
      if (!downPos || downPos.button !== 0 || e.button !== 0) {
        downPos = null;
        return;
      }
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist >= 6) return; // Drag turned the camera, do not treat as click.

      toNdc(e);
      if (tool.kind === "place_product_shelf") {
        const hit = castShelfLevel();
        if (hit) {
          onFillShelfLevel({
            shelfKind: hit.shelfKind,
            ...(hit.shelfIndex !== undefined ? { shelfIndex: hit.shelfIndex } : {}),
            ...(hit.shelfId !== undefined ? { shelfId: hit.shelfId } : {}),
            level: hit.level,
          });
        }
        return;
      }
      if (tool.kind === "place_shelf") {
        const hit = castFloor();
        if (hit && hit.valid) onPlaceShelf({ x: hit.x, z: hit.z, rot: tool.rot });
        return;
      }
      if (tool.kind === "place_equipment") {
        const hit = castFloor();
        if (hit && hit.valid) onPlaceEquipment({ x: hit.x, z: hit.z, rot: tool.rot });
        return;
      }
      if (tool.kind === "place_banner") {
        const hit = castForBanner(tool.bannerKind);
        if (hit && hit.valid) {
          onPlaceBanner({ x: hit.x, y: hit.y, z: hit.z, rot: hit.rot ?? tool.rot });
        }
        return;
      }
      if (tool.kind === "place_product_free") {
        const hit = castSurface();
        if (hit) onPlaceLooseProduct({ x: hit.x, y: hit.y, z: hit.z, rot: tool.rot });
        return;
      }
      if (tool.kind === "move") {
        if (tool.target.kind === "loose") {
          const hit = castSurface();
          if (hit) onCommitMove({ x: hit.x, y: hit.y, z: hit.z, rot: tool.rot });
        } else if (tool.target.kind === "banner") {
          const b = admin.banners.find((item) => item.id === tool.target.id);
          const hit = b ? castForBanner(b.kind) : castFloor();
          if (hit && hit.valid) {
            onCommitMove({ x: hit.x, y: hit.y, z: hit.z, rot: hit.rot ?? tool.rot });
          }
        } else {
          const hit = castFloor();
          if (hit && hit.valid) onCommitMove({ x: hit.x, y: hit.y, z: hit.z, rot: tool.rot });
        }
        return;
      }

      // Select mode
      const root = world.current;
      if (!root) return;
      const hits = raycaster.current.intersectObject(root, true);
      for (const h of hits) {
        const target = findAdminTarget(h.object);
        if (target) {
          onSelect(target);
          return;
        }
        if (h.object.userData?.["occluder"]) break;
      }
      onSelect(null);
    };

    const onLeave = () => {
      setCursorHit(null);
      setShelfHit(null);
    };

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, camera, world, tool, blockers, admin, roomBox]);

  const showGrid =
    tool.kind === "place_shelf" ||
    tool.kind === "place_equipment" ||
    (tool.kind === "place_banner" && tool.bannerKind !== "wall") ||
    tool.kind === "place_product_free" ||
    tool.kind === "move";

  const movingShelf =
    tool.kind === "move" && tool.target.kind === "shelf"
      ? admin.shelves.find((s) => s.id === tool.target.id)
      : undefined;
  const movingEq =
    tool.kind === "move" && tool.target.kind === "equipment"
      ? admin.equipment.find((e) => e.id === tool.target.id)
      : undefined;
  const movingBanner =
    tool.kind === "move" && tool.target.kind === "banner"
      ? admin.banners.find((b) => b.id === tool.target.id)
      : undefined;
  const movingLoose =
    tool.kind === "move" && tool.target.kind === "loose"
      ? admin.looseProducts.find((l) => l.id === tool.target.id)
      : undefined;
  const movingBuiltin =
    tool.kind === "move" && tool.target.kind === "builtin"
      ? resolveBuiltinFixture(tool.target.id, admin.builtinFixtureOverrides)
      : undefined;

  return (
    <group>
      {showGrid && (
        <lineSegments geometry={gridGeo} raycast={() => null}>
          <lineBasicMaterial color="#1f4a3a" transparent opacity={0.28} depthWrite={false} />
        </lineSegments>
      )}

      {/* Invisible shelf-level hit targets when filling a shelf level with a product */}
      {tool.kind === "place_product_shelf" &&
        allShelfLevels.map((lvl, idx) => {
          const isHovered =
            shelfHit &&
            shelfHit.shelfKind === lvl.shelfKind &&
            shelfHit.shelfIndex === lvl.shelfIndex &&
            shelfHit.shelfId === lvl.shelfId &&
            shelfHit.level === lvl.level;
          return (
            <mesh
              key={lvl.key}
              ref={(node) => {
                shelfPlaneRefs.current[idx] = node;
              }}
              position={[lvl.x, lvl.y, lvl.z]}
              rotation-y={lvl.rot}
              userData={{ shelfHit: lvl }}
            >
              <boxGeometry
                args={[SHELF.width - 0.12, SHELF_CLEAR_HEIGHT - 0.01, SHELF.depth * 0.72]}
              />
              <meshBasicMaterial
                color={isHovered ? "#2f9e66" : "#e09a24"}
                transparent
                opacity={isHovered ? 0.55 : 0.14}
                depthWrite={false}
              />
            </mesh>
          );
        })}

      {/* Ghost Preview: new shelf */}
      {tool.kind === "place_shelf" && cursorHit && (
        <group raycast={() => null}>
          <CustomShelfMesh
            shelf={{ label: tool.label, x: cursorHit.x, z: cursorHit.z, rot: tool.rot }}
            textures={textures}
            ghost
          />
          <mesh position={[cursorHit.x, 0.02, cursorHit.z]} rotation={[-Math.PI / 2, 0, tool.rot]}>
            <planeGeometry args={[SHELF.width + 0.12, SHELF.depth + 0.12]} />
            <meshBasicMaterial
              color={cursorHit.valid ? "#2f9e66" : "#d94336"}
              transparent
              opacity={0.4}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* Ghost Preview: new equipment */}
      {tool.kind === "place_equipment" && cursorHit && (
        <group raycast={() => null}>
          <group position={[cursorHit.x, 0, cursorHit.z]} rotation-y={tool.rot}>
            <EquipmentModel item={{ kind: tool.eqKind, color: tool.color }} ghost />
          </group>
          <mesh position={[cursorHit.x, 0.02, cursorHit.z]} rotation={[-Math.PI / 2, 0, tool.rot]}>
            <planeGeometry
              args={[
                EQUIPMENT_MAP[tool.eqKind].width + 0.12,
                EQUIPMENT_MAP[tool.eqKind].depth + 0.12,
              ]}
            />
            <meshBasicMaterial
              color={cursorHit.valid ? "#2f9e66" : "#d94336"}
              transparent
              opacity={0.42}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* Ghost Preview: new banner */}
      {tool.kind === "place_banner" && cursorHit && (
        <group raycast={() => null}>
          <BannerModel
            banner={{
              kind: tool.bannerKind,
              title: tool.title,
              subtitle: tool.subtitle,
              badge: tool.badge,
              color: tool.color,
              imageUrl: tool.imageUrl,
              x: cursorHit.x,
              y: cursorHit.y,
              z: cursorHit.z,
              rot: cursorHit.rot ?? tool.rot,
            }}
            ghost
          />
        </group>
      )}

      {/* Ghost Preview: free product placement */}
      {tool.kind === "place_product_free" && cursorHit && (
        <group raycast={() => null}>
          <SingleProductMesh
            id={tool.productId}
            product={productById.get(tool.productId) ?? null}
            textures={textures}
            position={[cursorHit.x, cursorHit.y, cursorHit.z]}
            rotation={tool.rot}
            ghost
          />
          <mesh
            position={[cursorHit.x, cursorHit.y + 0.014, cursorHit.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.14, 0.21, 24]} />
            <meshBasicMaterial color="#2f9e66" transparent opacity={0.75} depthWrite={false} />
          </mesh>
        </group>
      )}

      {/* Ghost Preview: move existing item */}
      {tool.kind === "move" && cursorHit && movingShelf && (
        <group raycast={() => null}>
          <CustomShelfMesh
            shelf={{ label: movingShelf.label, x: cursorHit.x, z: cursorHit.z, rot: tool.rot }}
            textures={textures}
            ghost
          />
          <mesh position={[cursorHit.x, 0.02, cursorHit.z]} rotation={[-Math.PI / 2, 0, tool.rot]}>
            <planeGeometry args={[SHELF.width + 0.12, SHELF.depth + 0.12]} />
            <meshBasicMaterial
              color={cursorHit.valid ? "#2f9e66" : "#d94336"}
              transparent
              opacity={0.42}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
      {tool.kind === "move" && cursorHit && movingEq && (
        <group raycast={() => null}>
          <group position={[cursorHit.x, 0, cursorHit.z]} rotation-y={tool.rot}>
            <EquipmentModel item={{ kind: movingEq.kind, color: movingEq.color }} ghost />
          </group>
          <mesh position={[cursorHit.x, 0.02, cursorHit.z]} rotation={[-Math.PI / 2, 0, tool.rot]}>
            <planeGeometry
              args={[
                EQUIPMENT_MAP[movingEq.kind].width + 0.12,
                EQUIPMENT_MAP[movingEq.kind].depth + 0.12,
              ]}
            />
            <meshBasicMaterial
              color={cursorHit.valid ? "#2f9e66" : "#d94336"}
              transparent
              opacity={0.42}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
      {tool.kind === "move" && cursorHit && movingBanner && (
        <group raycast={() => null}>
          <BannerModel
            banner={{
              kind: movingBanner.kind,
              title: movingBanner.title,
              subtitle: movingBanner.subtitle,
              badge: movingBanner.badge,
              color: movingBanner.color,
              imageUrl: movingBanner.imageUrl,
              x: cursorHit.x,
              y: cursorHit.y,
              z: cursorHit.z,
              rot: cursorHit.rot ?? tool.rot,
            }}
            ghost
          />
        </group>
      )}
      {tool.kind === "move" && cursorHit && movingLoose && (
        <group raycast={() => null}>
          <SingleProductMesh
            id={movingLoose.productId}
            product={productById.get(movingLoose.productId) ?? null}
            textures={textures}
            position={[cursorHit.x, cursorHit.y, cursorHit.z]}
            rotation={tool.rot}
            ghost
          />
        </group>
      )}
      {tool.kind === "move" && cursorHit && movingBuiltin && (
        <BuiltinFixtureGhost
          width={movingBuiltin.width}
          depth={movingBuiltin.depth}
          height={
            movingBuiltin.kind === "shelf"
              ? SHELF.height
              : movingBuiltin.kind === "plant"
                ? 1.5
                : movingBuiltin.kind === "counter"
                  ? 1.0
                  : 0.9
          }
          x={cursorHit.x}
          z={cursorHit.z}
          rot={tool.rot}
          valid={cursorHit.valid}
        />
      )}

      {/* Suppress unused warning for selected while keeping prop wired for future highlights */}
      {selected ? null : null}
    </group>
  );
}
