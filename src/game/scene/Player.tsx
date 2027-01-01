import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";

import { COLLIDERS, EYE_HEIGHT, ROOM_BOX, START } from "../sim/layout";
import { moveVector, type Box, type Point } from "../sim/movement";
import { findPath, follow } from "../sim/path";
import { stepWithCart } from "../sim/trolley";
import type { Focus } from "./Products";

const WALK_SPEED = 3.4;
const SPRINT_SPEED = 5.8;
const MOUSE_TURN = 0.0024;
const DRAG_TURN = 0.0055;
const MAX_PITCH = 1.2;
const REACH = 3.6;
const TAP_REACH = 6;
const TAP_SLOP = 10;
/** Avval nishonning o‘zi, keyin uning atrofi tekshiriladi. */
const AIM: [number, number][] = [
  [0, 0],
  [0, -0.14],
  [-0.22, -0.1],
  [0.22, -0.1],
  [0, -0.28],
  [-0.22, -0.28],
  [0.22, -0.28],
];

export type Input = { keys: Set<string>; stick: { x: number; y: number } };
/** O‘yinchining joyi; xodimlar shunga qarab yuradi. */
export type PlayerPose = { x: number; z: number; yaw: number; arrived: boolean };
/** Belgilansa, o‘yinchi shu joyga o‘zi yurib boradi (kassa). */
export type Goal = { x: number; z: number; yaw: number } | null;

export function Player({
  input,
  world,
  focus,
  active,
  adminMode = false,
  onFocus,
  onPick,
  pose,
  goal,
  colliders = COLLIDERS,
  roomBox = ROOM_BOX,
}: {
  input: RefObject<Input>;
  world: RefObject<THREE.Group | null>;
  focus: RefObject<Focus>;
  active: boolean;
  adminMode?: boolean;
  onFocus: (id: string | null) => void;
  onPick: (id: string, meta?: { key?: string; looseId?: string }) => void;
  pose: RefObject<PlayerPose>;
  goal: Goal;
  colliders?: Box[];
  roomBox?: Box;
}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const position = useRef({ ...START });
  const look = useRef({ yaw: 0, pitch: -0.2 });
  const raycaster = useRef(new THREE.Raycaster());
  const pointer = useRef(new THREE.Vector2());
  const tick = useRef(0);
  const activeRef = useRef(active);
  const adminModeRef = useRef(adminMode);
  const route = useRef<Point[]>([]);
  const callbacks = useRef({ onFocus, onPick });

  useEffect(() => {
    activeRef.current = active;
    adminModeRef.current = adminMode;
    callbacks.current = { onFocus, onPick };
  }, [active, adminMode, onFocus, onPick]);

  useEffect(() => {
    if (adminMode) {
      if (document.pointerLockElement === gl.domElement) document.exitPointerLock();
      focus.current = null;
      callbacks.current.onFocus(null);
    }
  }, [adminMode, gl, focus]);

  useEffect(() => {
    route.current = goal ? findPath(position.current, goal) : [];
    pose.current.arrived = false;
  }, [goal, pose]);

  // Telefonning tik holatida ko‘rish burchagi kengaytiriladi.
  useEffect(() => {
    camera.fov = size.width < size.height ? 82 : 66;
    camera.updateProjectionMatrix();
  }, [camera, size]);

  const cast = (x: number, y: number, reach: number): Focus => {
    const root = world.current;
    if (!root) return null;
    pointer.current.set(x, y);
    raycaster.current.setFromCamera(pointer.current, camera);
    raycaster.current.far = reach;
    for (const hit of raycaster.current.intersectObject(root, true)) {
      const id = hit.object.userData["productId"] as string | undefined;
      if (id) {
        const instance = hit.instanceId ?? -1;
        const slotKeys = hit.object.userData["slotKeys"] as string[] | undefined;
        const slotKey = instance >= 0 ? slotKeys?.[instance] : undefined;
        const looseId = hit.object.userData["looseId"] as string | undefined;
        return {
          id,
          instance,
          ...(slotKey ? { slotKey } : {}),
          ...(looseId ? { looseId } : {}),
        };
      }
      if (hit.object.userData["occluder"]) return null;
    }
    return null;
  };

  useEffect(() => {
    const canvas = gl.domElement;
    let drag: { id: number; x: number; y: number; travelled: number } | null = null;
    const locked = () => document.pointerLockElement === canvas;
    const canLook = () => activeRef.current || adminModeRef.current;
    const turn = (dx: number, dy: number, speed: number) => {
      look.current.yaw -= dx * speed;
      look.current.pitch = THREE.MathUtils.clamp(
        look.current.pitch - dy * speed,
        -MAX_PITCH,
        MAX_PITCH,
      );
    };

    const down = (e: PointerEvent) => {
      if (!canLook()) return;
      if (locked() && activeRef.current && !adminModeRef.current) {
        if (focus.current) {
          const picked = focus.current;
          focus.current = null;
          callbacks.current.onPick(picked.id, {
            ...(picked.slotKey ? { key: picked.slotKey } : {}),
            ...(picked.looseId ? { looseId: picked.looseId } : {}),
          });
        }
        return;
      }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, travelled: 0 };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!canLook()) return;
      if (locked()) {
        turn(e.movementX, e.movementY, MOUSE_TURN);
        return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.travelled += Math.hypot(dx, dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
      turn(dx, dy, DRAG_TURN);
    };
    const up = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const tapped = drag.travelled < TAP_SLOP;
      drag = null;
      if (!tapped || !activeRef.current || adminModeRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const hit = cast(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
        TAP_REACH,
      );
      if (hit) {
        callbacks.current.onPick(hit.id, {
          ...(hit.slotKey ? { key: hit.slotKey } : {}),
          ...(hit.looseId ? { looseId: hit.looseId } : {}),
        });
        focus.current = null;
      } else if (e.pointerType === "mouse") {
        // Sichqoncha bilan bo‘sh joyga bosilsa, erkin qarash rejimi yoqiladi.
        const request = canvas.requestPointerLock?.() as unknown;
        if (request instanceof Promise) request.catch(() => undefined);
      }
    };
    const cancel = () => (drag = null);
    const contextMenu = (e: MouseEvent) => {
      if (adminModeRef.current) e.preventDefault();
    };

    const keyDown = (e: KeyboardEvent) => {
      if (!canLook()) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code.startsWith("Arrow")) e.preventDefault();
      input.current.keys.add(e.code);
      if (
        e.code === "KeyE" &&
        !e.repeat &&
        activeRef.current &&
        !adminModeRef.current &&
        focus.current
      ) {
        const picked = focus.current;
        focus.current = null;
        callbacks.current.onPick(picked.id, {
          ...(picked.slotKey ? { key: picked.slotKey } : {}),
          ...(picked.looseId ? { looseId: picked.looseId } : {}),
        });
      }
    };
    const keyUp = (e: KeyboardEvent) => input.current.keys.delete(e.code);
    const blur = () => input.current.keys.clear();

    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", cancel);
    canvas.addEventListener("contextmenu", contextMenu);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("contextmenu", contextMenu);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
      if (locked()) document.exitPointerLock();
    };
    // cast faqat ref va barqaror obyektlardan foydalanadi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, camera, input, focus, world]);

  useFrame((_, delta) => {
    const { keys, stick } = input.current;
    const held = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);
    if (activeRef.current || adminModeRef.current) {
      const forward = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown") + stick.y;
      const strafe = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft") + stick.x;
      const direction = moveVector(forward, strafe, look.current.yaw);
      const speed = held("ShiftLeft", "ShiftRight") ? SPRINT_SPEED : WALK_SPEED;
      const distance = speed * Math.min(delta, 0.1);
      const delta2d = { x: direction.x * distance, z: direction.z * distance };
      // Kassaga o‘zi borayotganda yo‘lni avtopilot boshqaradi.
      if (!goal) {
        position.current = stepWithCart(
          position.current,
          delta2d,
          look.current.yaw,
          colliders,
          roomBox,
        );
      }
    }
    if (goal) {
      const dt = Math.min(delta, 0.1);
      position.current = follow(position.current, route.current, 5 * dt);
      const ease = Math.min(1, dt * 5);
      const turn = goal.yaw - look.current.yaw;
      look.current.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
      const pitch = size.width < size.height ? -0.48 : -0.32;
      look.current.pitch += (pitch - look.current.pitch) * ease;
      if (!route.current.length && Math.abs(Math.sin(turn / 2)) < 0.05) pose.current.arrived = true;
    }
    pose.current.x = position.current.x;
    pose.current.z = position.current.z;
    pose.current.yaw = look.current.yaw;
    camera.position.set(position.current.x, EYE_HEIGHT, position.current.z);
    camera.rotation.set(look.current.pitch, look.current.yaw, 0, "YXZ");
    camera.updateMatrixWorld();

    if (tick.current++ % 4 !== 0) return;
    // Nishondan biroz pastdagi mahsulot ham tanlanadi, aniq mo‘ljal shart emas.
    let next: Focus = null;
    if (activeRef.current && !adminModeRef.current) {
      for (const [x, y] of AIM) {
        next = cast(x, y, REACH);
        if (next) break;
      }
    }
    const changed = next?.id !== focus.current?.id;
    focus.current = next;
    if (changed) callbacks.current.onFocus(next?.id ?? null);
  });

  return null;
}
