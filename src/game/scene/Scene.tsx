import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type * as THREE from "three";

import {
  roomBoxForSize,
  type AdminState,
  type EditorTool,
  type SelectedTarget,
  type StoreCartLine,
} from "../sim/admin";
import type { Box } from "../sim/movement";
import { START, EYE_HEIGHT } from "../sim/layout";
import { AdminEditorLayer } from "./AdminEditorLayer";
import { AdminObjects } from "./AdminObjects";
import { useStoreTextures } from "./assets";
import { Crew, type CrewProps } from "./Crew";
import { Player, type Goal, type Input } from "./Player";
import { Products, type Focus } from "./Products";
import { Room } from "./Room";
import { Trolley } from "./Trolley";

type SceneProps = {
  cart: StoreCartLine[];
  admin: AdminState;
  colliders: Box[];
  input: RefObject<Input>;
  active: boolean;
  onReady: () => void;
  onFocus: (id: string | null) => void;
  onPick: (id: string, meta?: { key?: string; looseId?: string }) => void;
  takenKeys: ReadonlySet<string>;
  takenLooseIds: ReadonlySet<string>;
  goal: Goal;
  crew: CrewProps;
  adminMode?: boolean;
  editorTool?: EditorTool;
  selectedTarget?: SelectedTarget;
  onSelectTarget?: (target: SelectedTarget) => void;
  onPlaceShelf?: (pos: { x: number; z: number; rot: number }) => void;
  onPlaceEquipment?: (pos: { x: number; z: number; rot: number }) => void;
  onPlaceBanner?: (pos: { x: number; y: number; z: number; rot: number }) => void;
  onPlaceLooseProduct?: (pos: { x: number; y: number; z: number; rot: number }) => void;
  onFillShelfLevel?: (hit: {
    shelfKind: "builtin" | "custom";
    shelfIndex?: number;
    shelfId?: string;
    level: number;
  }) => void;
  onCommitMove?: (pos: { x: number; y: number; z: number; rot: number }) => void;
};

/** Ikki kadr chizilgach tayyor deb belgilaydi va soyalarni muzlatadi. */
function Ready({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl);
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 3) {
      // Do‘kon qimirlamaydi: soyani bir marta hisoblash yetarli.
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
      onReady();
    }
  });
  return null;
}

function World({
  cart,
  admin,
  colliders,
  input,
  active,
  onReady,
  onFocus,
  onPick,
  takenKeys,
  takenLooseIds,
  goal,
  crew,
  adminMode = false,
  editorTool,
  selectedTarget = null,
  onSelectTarget,
  onPlaceShelf,
  onPlaceEquipment,
  onPlaceBanner,
  onPlaceLooseProduct,
  onFillShelfLevel,
  onCommitMove,
}: SceneProps) {
  const textures = useStoreTextures();
  const world = useRef<THREE.Group>(null);
  const focus = useRef<Focus>(null);
  const roomBox = useMemo(() => roomBoxForSize(admin.roomSize), [admin.roomSize]);

  return (
    <>
      <group ref={world}>
        <Room
          textures={textures}
          roomSize={admin.roomSize}
          wallSigns={admin.wallSigns}
          shelfOverrides={admin.shelfOverrides}
          fixtureOverrides={admin.builtinFixtureOverrides}
          customProducts={admin.products}
          priceOverrides={admin.priceOverrides}
          focus={focus}
          takenKeys={takenKeys}
        />
        <Products
          textures={textures}
          focus={focus}
          shelfOverrides={admin.shelfOverrides}
          fixtureOverrides={admin.builtinFixtureOverrides}
          takenKeys={takenKeys}
        />
        <AdminObjects
          admin={admin}
          textures={textures}
          focus={focus}
          selected={selectedTarget}
          takenKeys={takenKeys}
          takenLooseIds={takenLooseIds}
        />
      </group>
      {adminMode &&
        editorTool &&
        onSelectTarget &&
        onPlaceShelf &&
        onPlaceEquipment &&
        onPlaceBanner &&
        onPlaceLooseProduct &&
        onFillShelfLevel &&
        onCommitMove && (
          <AdminEditorLayer
            admin={admin}
            world={world}
            textures={textures}
            tool={editorTool}
            selected={selectedTarget}
            onSelect={onSelectTarget}
            onPlaceShelf={onPlaceShelf}
            onPlaceEquipment={onPlaceEquipment}
            onPlaceBanner={onPlaceBanner}
            onPlaceLooseProduct={onPlaceLooseProduct}
            onFillShelfLevel={onFillShelfLevel}
            onCommitMove={onCommitMove}
          />
        )}
      <Player
        input={input}
        world={world}
        focus={focus}
        active={active}
        adminMode={adminMode}
        onFocus={onFocus}
        onPick={onPick}
        pose={crew.customer}
        goal={goal}
        colliders={colliders}
        roomBox={roomBox}
      />
      {/* Player'dan keyin turishi shart: kamera bilan bir kadrda suriladi. */}
      <Trolley
        cart={cart}
        pose={crew.customer}
        checkout={crew.checkout}
        textures={textures}
        colliders={colliders}
        roomBox={roomBox}
        customProducts={admin.products}
      />
      <Crew {...crew} customShelves={admin.shelves} customStaffMembers={admin.staffMembers} />
      <Ready onReady={onReady} />
    </>
  );
}

function DynamicKeyLight({ halfW, halfD }: { halfW: number; halfD: number }) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const gl = useThree((s) => s.gl);
  const padX = halfW + 4;
  const padZ = halfD + 4;

  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.shadow.camera.left = -padX;
    light.shadow.camera.right = padX;
    light.shadow.camera.top = padZ;
    light.shadow.camera.bottom = -padZ;
    light.shadow.camera.updateProjectionMatrix();
    gl.shadowMap.needsUpdate = true;
  }, [gl, padX, padZ]);

  return (
    <directionalLight
      ref={lightRef}
      position={[3, 12, 6]}
      intensity={1.5}
      color="#fff1dc"
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-normalBias={0.03}
      shadow-camera-left={-padX}
      shadow-camera-right={padX}
      shadow-camera-top={padZ}
      shadow-camera-bottom={-padZ}
      shadow-camera-far={45}
    />
  );
}

export default function Scene(props: SceneProps) {
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      camera={{ fov: 66, near: 0.1, far: 90, position: [START.x, EYE_HEIGHT, START.z] }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={["#22272f"]} />
      <Environment resolution={256} environmentIntensity={0.9}>
        <color attach="background" args={["#2d333c"]} />
        {/* Long linear overhead LED strips reflected across the glossy tile floor */}
        {[-4.8, 0, 4.8].map((lx) => (
          <Lightformer
            key={lx}
            intensity={3.8}
            color="#fff9ee"
            position={[lx, 4.2, 0]}
            rotation-x={Math.PI / 2}
            scale={[0.45, 16, 1]}
          />
        ))}
        {/* Soft cross bounce lightformers */}
        <Lightformer
          intensity={1.5}
          color="#fff4e2"
          position={[0, 4.0, -3.5]}
          rotation-x={Math.PI / 2}
          scale={[14, 0.6, 1]}
        />
        <Lightformer
          intensity={1.4}
          color="#e4f0fb"
          position={[0, 2, 8]}
          rotation-y={Math.PI}
          scale={[16, 3.2, 1]}
        />
        <Lightformer
          intensity={0.9}
          color="#fff0d8"
          position={[-8, 2.2, 0]}
          rotation-y={Math.PI / 2}
          scale={[14, 2.8, 1]}
        />
        <Lightformer
          intensity={0.9}
          color="#fff0d8"
          position={[8, 2.2, 0]}
          rotation-y={-Math.PI / 2}
          scale={[14, 2.8, 1]}
        />
      </Environment>
      {/* Balanced bright neutral supermarket ambient fill so dark metal shelves & ducts stay crisp */}
      <hemisphereLight args={["#f7f5f0", "#7d776e", 0.72]} />
      <DynamicKeyLight halfW={props.admin.roomSize.halfW} halfD={props.admin.roomSize.halfD} />
      <pointLight position={[0, 3.1, -4.5]} intensity={8} color="#fff4e2" distance={12} />
      <pointLight position={[-4.5, 3.0, 0]} intensity={6} color="#e8f3ff" distance={11} />
      <pointLight position={[4.5, 3.0, 0]} intensity={6} color="#fff0d6" distance={11} />
      <Suspense fallback={null}>
        <World {...props} />
      </Suspense>
      <EffectComposer multisampling={touch ? 0 : 4}>
        {touch ? <></> : <N8AO aoRadius={0.55} intensity={1.8} distanceFalloff={0.55} halfRes />}
        <Bloom mipmapBlur luminanceThreshold={1.0} intensity={0.38} />
        <Vignette darkness={0.28} offset={0.32} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
}
