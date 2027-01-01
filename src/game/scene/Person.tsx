import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

export type Look = {
  shirt: string;
  apron: string;
  skin: string;
  hair: string;
  longHair?: boolean;
};

export type Pose = {
  x: number;
  z: number;
  heading: number;
  walking: boolean;
  /** qo‘llar oldinga: mahsulot ko‘tarish yoki skanerlash */
  holding: boolean;
  activity?: "none" | "pricing" | "arranging" | "checking" | "talking";
  bubble: string;
};

function Limb({ color, length, radius }: { color: string; length: number; radius: number }) {
  return (
    <mesh position-y={-length / 2}>
      <capsuleGeometry args={[radius, length - radius * 2, 4, 10]} />
      <meshStandardMaterial color={color} roughness={0.7} />
    </mesh>
  );
}

/** Do‘kon xodimi. Soya xaritasi qotirilgan, shuning uchun oyoq ostiga doira soya qo‘yiladi. */
export function Person({
  look,
  name,
  role,
  pose,
  rightHandItem,
  leftHandItem,
  children,
}: {
  look: Look;
  name: string;
  role: string;
  pose: () => Pose;
  rightHandItem?: React.ReactNode;
  leftHandItem?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tagAnchor = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const priceGun = useRef<THREE.Group>(null);
  const clipboard = useRef<THREE.Group>(null);
  const pencil = useRef<THREE.Group>(null);
  const rightItemRef = useRef<THREE.Group>(null);
  const leftItemRef = useRef<THREE.Group>(null);
  const phase = useRef(0);
  const workTime = useRef(0);
  const lastBubble = useRef("");
  const overlayRef = useRef<{
    el: HTMLDivElement;
    bubble: HTMLParagraphElement;
  } | null>(null);
  const scratch = useRef({
    worldPos: new THREE.Vector3(),
    toPoint: new THREE.Vector3(),
    camDir: new THREE.Vector3(),
  });

  // Pure DOM name/bubble overlay avoids drei <Html>'s nested React root synchronous unmount error.
  useEffect(() => {
    const host = gl.domElement.parentElement;
    if (!host) return;
    const el = document.createElement("div");
    el.style.cssText =
      "position:absolute;top:0;left:0;pointer-events:none;transform-origin:0 0;will-change:transform;display:none;";

    const stack = document.createElement("div");
    stack.className = "flex w-52 -translate-y-1/2 flex-col items-center gap-1 text-center";

    const bubbleEl = document.createElement("p");
    bubbleEl.className =
      "rounded-2xl bg-card px-3 py-2 text-xs font-semibold text-card-foreground shadow-lg";
    bubbleEl.style.display = "none";

    const badge = document.createElement("span");
    badge.className =
      "whitespace-nowrap rounded-full bg-primary/90 px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground";
    badge.textContent = `${role} ${name}`;

    stack.append(bubbleEl, badge);
    el.appendChild(stack);
    host.appendChild(el);
    overlayRef.current = { el, bubble: bubbleEl };
    lastBubble.current = "";

    return () => {
      overlayRef.current = null;
      el.remove();
    };
  }, [gl, name, role]);

  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    const state = pose();
    const activity = state.activity ?? "none";

    group.position.set(state.x, 0, state.z);
    const turn = Math.atan2(
      Math.sin(state.heading - group.rotation.y),
      Math.cos(state.heading - group.rotation.y),
    );
    group.rotation.y += turn * Math.min(1, delta * 10);

    phase.current = state.walking ? phase.current + delta * 9 : 0;
    workTime.current += delta;
    const t = workTime.current;
    const swing = Math.sin(phase.current) * 0.55;

    // Subtle natural vertical bounce while walking, or slight crouch when tidying lower shelves
    if (body.current) {
      if (state.walking) {
        body.current.position.y = Math.abs(Math.sin(phase.current)) * 0.025;
        body.current.rotation.x = 0.04;
      } else if (activity === "arranging") {
        body.current.position.y = -0.025 + Math.sin(t * 2.2) * 0.025;
        body.current.rotation.x = 0.08 + Math.sin(t * 2.2) * 0.04;
      } else {
        body.current.position.y = Math.sin(t * 1.4) * 0.008;
        body.current.rotation.x = 0;
      }
    }

    // Legs
    [leftLeg, rightLeg].forEach((leg, i) => {
      if (leg.current) leg.current.rotation.x = state.walking ? (i ? -swing : swing) : 0;
    });

    // Arms & activity-specific gestures
    const lArm = leftArm.current;
    const rArm = rightArm.current;
    if (lArm && rArm) {
      if (state.holding) {
        lArm.rotation.set(-1.1, 0, -0.08);
        rArm.rotation.set(-1.1, 0, 0.08);
      } else if (activity === "pricing") {
        // Left holds a label strip close; right stamps price tags onto shelf rows.
        lArm.rotation.set(-0.78 + Math.sin(t * 1.8) * 0.06, 0.25, -0.08);
        const stamp = Math.pow(Math.max(0, Math.sin(t * 3.8)), 3);
        rArm.rotation.set(
          -1.22 - stamp * 0.24 + Math.sin(t * 0.9) * 0.14,
          Math.sin(t * 0.8) * 0.28,
          0.08,
        );
      } else if (activity === "arranging") {
        // Right hand lifts & straightens the real product; left hand steadies adjacent row.
        lArm.rotation.set(-1.12 + Math.sin(t * 2.8) * 0.14, 0.18 + Math.cos(t * 1.4) * 0.14, -0.08);
        rArm.rotation.set(-1.2 + Math.cos(t * 2.8) * 0.16, -0.15 - Math.cos(t * 1.4) * 0.18, 0.08);
      } else if (activity === "checking") {
        // Left holds clipboard steady; right holds the real product up to inspect it.
        lArm.rotation.set(-0.92, 0.28, -0.06);
        rArm.rotation.set(-1.08 + Math.sin(t * 2.1) * 0.12, -0.26 + Math.cos(t * 1.6) * 0.16, 0.08);
      } else if (activity === "talking") {
        // Relaxed friendly consulting gestures while facing a colleague.
        lArm.rotation.set(-0.52 + Math.sin(t * 2.6) * 0.18, 0.22 + Math.cos(t * 1.8) * 0.12, -0.12);
        rArm.rotation.set(-0.62 + Math.cos(t * 3.1) * 0.22, -0.24 + Math.sin(t * 2.0) * 0.16, 0.12);
      } else {
        lArm.rotation.set(state.walking ? -swing : 0, 0, -0.084);
        rArm.rotation.set(state.walking ? swing : 0, 0, 0.084);
      }
    }

    // Subtle head scan matching the current work activity
    if (head.current) {
      if (activity === "pricing") {
        head.current.rotation.y = Math.sin(t * 0.9) * 0.22;
        head.current.rotation.x = 0.1 + Math.sin(t * 2.4) * 0.06;
      } else if (activity === "arranging") {
        head.current.rotation.y = Math.sin(t * 1.5) * 0.28;
        head.current.rotation.x = 0.16;
      } else if (activity === "checking") {
        head.current.rotation.y = Math.sin(t * 1.1) * 0.22;
        head.current.rotation.x = 0.1 + Math.sin(t * 2.2) * 0.1;
      } else if (activity === "talking") {
        head.current.rotation.y = Math.sin(t * 1.8) * 0.14;
        head.current.rotation.x = Math.sin(t * 3.4) * 0.09;
      } else {
        head.current.rotation.y = 0;
        head.current.rotation.x = 0;
      }
    }

    // Show handheld tools & real products only during matching work activity
    const showRightProduct =
      !state.holding && (activity === "arranging" || activity === "checking");
    const showLeftProduct = !state.holding && activity === "pricing";
    if (priceGun.current) priceGun.current.visible = !state.holding && activity === "pricing";
    if (clipboard.current) clipboard.current.visible = !state.holding && activity === "checking";
    if (pencil.current) pencil.current.visible = false;
    if (rightItemRef.current) rightItemRef.current.visible = showRightProduct;
    if (leftItemRef.current) leftItemRef.current.visible = showLeftProduct;

    const overlay = overlayRef.current;
    const anchor = tagAnchor.current;
    if (!overlay || !anchor) return;

    if (state.bubble !== lastBubble.current) {
      lastBubble.current = state.bubble;
      overlay.bubble.textContent = state.bubble;
      overlay.bubble.style.display = state.bubble ? "" : "none";
    }

    const { worldPos, toPoint, camDir } = scratch.current;
    group.updateWorldMatrix(true, false);
    anchor.updateWorldMatrix(true, false);
    anchor.getWorldPosition(worldPos);

    camera.getWorldDirection(camDir);
    toPoint.copy(worldPos).sub(camera.position);
    const dist = toPoint.length();
    const inFront = toPoint.dot(camDir) > 0;

    worldPos.project(camera);
    const visible = inFront && worldPos.z >= -1 && worldPos.z <= 1;
    if (!visible) {
      overlay.el.style.display = "none";
      return;
    }

    const x = (worldPos.x * 0.5 + 0.5) * size.width;
    const y = (-worldPos.y * 0.5 + 0.5) * size.height;
    overlay.el.style.display = "";
    overlay.el.style.zIndex = String(Math.max(0, Math.min(5, Math.round(5 - dist * 0.25))));
    overlay.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`;
  });

  return (
    <group ref={root}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006}>
        <circleGeometry args={[0.34, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {[-0.11, 0.11].map((x, i) => (
          <group key={x} ref={i ? rightLeg : leftLeg} position={[x, 0.78, 0]}>
            <Limb color="#2f3a4a" length={0.76} radius={0.085} />
            <mesh position={[0, -0.74, 0.05]}>
              <boxGeometry args={[0.15, 0.08, 0.26]} />
              <meshStandardMaterial color="#22201e" />
            </mesh>
          </group>
        ))}
        <mesh position-y={1.07}>
          <capsuleGeometry args={[0.215, 0.3, 6, 16]} />
          <meshStandardMaterial color={look.shirt} roughness={0.8} />
        </mesh>
        {/* Fartuk */}
        <mesh position={[0, 0.98, 0]}>
          <cylinderGeometry args={[0.224, 0.235, 0.46, 20, 1, true, -1.1, 2.2]} />
          <meshStandardMaterial color={look.apron} roughness={0.75} side={2} />
        </mesh>
        <mesh position={[0.08, 1.17, 0.215]}>
          <boxGeometry args={[0.1, 0.055, 0.01]} />
          <meshStandardMaterial color="#fbf5e8" />
        </mesh>
        {[-0.28, 0.28].map((x, i) => (
          <group key={x} ref={i ? rightArm : leftArm} position={[x, 1.3, 0]} rotation-z={x * 0.3}>
            <Limb color={look.shirt} length={0.34} radius={0.065} />
            <group position-y={-0.3}>
              <Limb color={look.skin} length={0.28} radius={0.052} />
              {i === 0 && (
                <>
                  {/* Clipboard held in left hand during shelf checks */}
                  <group
                    ref={clipboard}
                    visible={false}
                    position={[0.04, -0.24, 0.08]}
                    rotation={[1.15, 0, 0.2]}
                  >
                    <mesh>
                      <boxGeometry args={[0.19, 0.25, 0.016]} />
                      <meshStandardMaterial color="#8b5e3c" roughness={0.72} />
                    </mesh>
                    <mesh position={[0, -0.008, 0.01]}>
                      <boxGeometry args={[0.16, 0.21, 0.005]} />
                      <meshStandardMaterial color="#fbf5e8" roughness={0.9} />
                    </mesh>
                    <mesh position={[0, 0.105, 0.015]}>
                      <boxGeometry args={[0.075, 0.025, 0.012]} />
                      <meshStandardMaterial color="#c9a56a" metalness={0.68} roughness={0.28} />
                    </mesh>
                  </group>
                  {/* Real product held in left hand while pricing */}
                  <group
                    ref={leftItemRef}
                    visible={false}
                    position={[0.02, -0.28, 0.08]}
                    rotation={[Math.PI / 2 - 0.15, 0, 0]}
                    scale={0.72}
                  >
                    {leftHandItem}
                  </group>
                </>
              )}
              {i === 1 && (
                <>
                  {/* Handheld price-tag gun held in right hand */}
                  <group
                    ref={priceGun}
                    visible={false}
                    position={[0, -0.25, 0.07]}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <mesh position={[0, 0.03, 0.02]}>
                      <boxGeometry args={[0.045, 0.08, 0.14]} />
                      <meshStandardMaterial color="#c9452f" roughness={0.42} />
                    </mesh>
                    <mesh position={[0, -0.035, -0.01]} rotation-x={-0.35}>
                      <boxGeometry args={[0.034, 0.08, 0.04]} />
                      <meshStandardMaterial color="#2a3130" roughness={0.65} />
                    </mesh>
                    <mesh position={[0, 0.055, -0.025]} rotation-z={Math.PI / 2}>
                      <cylinderGeometry args={[0.036, 0.036, 0.042, 12]} />
                      <meshStandardMaterial color="#fbf5e8" roughness={0.85} />
                    </mesh>
                  </group>
                  {/* Real product held in right hand while arranging/checking */}
                  <group
                    ref={rightItemRef}
                    visible={false}
                    position={[0, -0.3, 0.08]}
                    rotation={[Math.PI / 2 - 0.1, 0, 0]}
                    scale={0.75}
                  >
                    {rightHandItem}
                  </group>
                  {/* Pencil kept dormant in case needed later */}
                  <group
                    ref={pencil}
                    visible={false}
                    position={[-0.02, -0.24, 0.06]}
                    rotation={[0.9, 0, 0.25]}
                  >
                    <mesh>
                      <cylinderGeometry args={[0.008, 0.008, 0.15, 6]} />
                      <meshStandardMaterial color="#e09a24" roughness={0.55} />
                    </mesh>
                  </group>
                </>
              )}
            </group>
          </group>
        ))}
        <group ref={head} position-y={1.6}>
          <mesh>
            <sphereGeometry args={[0.17, 24, 18]} />
            <meshStandardMaterial color={look.skin} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.035, -0.015]} rotation-x={-0.35}>
            <sphereGeometry args={[0.182, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color={look.hair} roughness={0.85} />
          </mesh>
          {look.longHair && (
            <mesh position={[0, -0.08, -0.09]} scale={[1.05, 1.35, 0.65]}>
              <sphereGeometry args={[0.165, 18, 14]} />
              <meshStandardMaterial color={look.hair} roughness={0.85} />
            </mesh>
          )}
          {[-0.058, 0.058].map((x) => (
            <mesh key={x} position={[x, 0.005, 0.158]}>
              <sphereGeometry args={[0.019, 10, 8]} />
              <meshStandardMaterial color="#241a14" roughness={0.3} />
            </mesh>
          ))}
          {/* Tabassum */}
          <mesh position={[0, -0.052, 0.158]} rotation-z={Math.PI + 0.45}>
            <torusGeometry args={[0.042, 0.008, 6, 16, Math.PI - 0.9]} />
            <meshStandardMaterial color="#9a4038" />
          </mesh>
        </group>
        <group position={[0, 1.02, 0.42]}>{children}</group>
      </group>
      <group ref={tagAnchor} position={[0, 2.05, 0]} />
    </group>
  );
}
