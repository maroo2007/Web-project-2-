import { memo, Suspense, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Preload, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { MotionValue } from 'framer-motion';
import { Model, MODELS, preloadModels } from './Model';
import { obeliskShaft, sealFace } from './surfaces';

/**
 * "How a visit works" as a turntable: one object per scene, turning slowly on a plain
 * sand-coloured ground. Scrolling hands over from one object to the next:
 * the gold entrance pyramid, the hanging obelisk, a statue to find, then the badge.
 */

const GOLD = '#d9a748';
const COUNT = 4;

/** How present object `i` is at scroll position `x` (0..COUNT-1): 1 on its own scene, 0 two halves away. */
function presence(x: number, i: number) {
  const d = Math.abs(x - i);
  const v = THREE.MathUtils.clamp(1 - d * 1.7, 0, 1);
  return v * v * (3 - 2 * v);
}

/** A soft round shadow drawn once on a canvas, laid under each object. */
function useSoftShadow() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(70,45,20,0.42)');
    grad.addColorStop(0.55, 'rgba(70,45,20,0.16)');
    grad.addColorStop(1, 'rgba(70,45,20,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

/**
 * One slot on the turntable. It rises into place, turns, and sinks away as the visitor
 * scrolls past its scene. `turn` is how fast it spins (radians per second).
 */
function Slot({ index, progress, children, turn = 0.35 }: { index: number; progress: MotionValue<number>; children: ReactNode; turn?: number }) {
  const g = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const smooth = useRef(0);
  const shadowTex = useSoftShadow();
  const { size } = useThree();
  useFrame((_, dt) => {
    if (!g.current || !spin.current) return;
    const step = Math.min(dt, 0.05);
    smooth.current = THREE.MathUtils.damp(smooth.current, progress.get() * (COUNT - 1), 6, step);
    const x = smooth.current;
    const v = presence(x, index);
    const d = x - index; // negative: still to come, positive: already passed
    g.current.visible = v > 0.002;
    if (!g.current.visible) return;
    // wide screens: the caption sits on the left, so the object stands right of centre
    const wide = size.width / size.height >= 1;
    g.current.position.set(wide ? 2.3 : 0, (wide ? 0 : 1.5) - d * 1.4, 0);
    g.current.scale.setScalar((wide ? 1 : 0.62) * (0.72 + 0.28 * v));
    spin.current.rotation.y += step * turn;
    if (shadow.current) (shadow.current.material as THREE.MeshBasicMaterial).opacity = v;
  });
  return (
    <group ref={g} visible={false}>
      <group ref={spin}>{children}</group>
      <mesh ref={shadow} rotation-x={-Math.PI / 2} position={[0, -1.62, 0]}>
        <planeGeometry args={[3.6, 3.6]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0} />
      </mesh>
    </group>
  );
}

/** The gold pyramid over the museum's entrance. */
function EntrancePyramid() {
  return (
    <group position={[0, -1.62, 0]}>
      <mesh position={[0, 1.45, 0]} rotation-y={Math.PI / 4}>
        <coneGeometry args={[1.9, 2.9, 4, 1]} />
        <meshStandardMaterial color="#e2a948" metalness={0.9} roughness={0.25} flatShading />
      </mesh>
      {/* the glass lattice: thin dark lines over each face */}
      <mesh position={[0, 1.45, 0]} rotation-y={Math.PI / 4} scale={1.002}>
        <coneGeometry args={[1.9, 2.9, 4, 6]} />
        <meshBasicMaterial color="#5a3a12" wireframe transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

/** Ramesses II's obelisk in carved pink granite, hung on four columns. */
function HangingObelisk() {
  const granite = useTexture('/images/textures/granite-cartouches.jpg');
  const [faceMap, capMap] = useMemo(() => {
    const face = granite.clone();
    face.wrapS = face.wrapT = THREE.RepeatWrapping;
    // the middle of the photo holds the two cartouches; repeat them up the shaft
    face.repeat.set(0.5, 3.2);
    face.offset.set(0.33, 0);
    face.colorSpace = THREE.SRGBColorSpace;
    face.anisotropy = 4;
    face.needsUpdate = true;
    const cap = granite.clone();
    cap.repeat.set(0.25, 0.25);
    cap.colorSpace = THREE.SRGBColorSpace;
    cap.needsUpdate = true;
    return [face, cap];
  }, [granite]);
  const shaft = useMemo(() => obeliskShaft(0.4, 0.27, 2.25), []);
  const cols: [number, number][] = [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42],
  ];
  const steel = <meshStandardMaterial color="#3b3430" metalness={0.85} roughness={0.3} />;
  return (
    <group position={[0, -1.62, 0]}>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[1.4, 0.1, 1.4]} />
        <meshStandardMaterial color="#2c2724" roughness={0.3} />
      </mesh>
      {cols.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.5, z]}>
          <cylinderGeometry args={[0.04, 0.04, 0.8, 16]} />
          {steel}
        </mesh>
      ))}
      <mesh position={[0, 0.92, 0]}>
        <boxGeometry args={[0.98, 0.05, 0.98]} />
        {steel}
      </mesh>
      <group position={[0, 0.95, 0]}>
        <mesh geometry={shaft}>
          <meshStandardMaterial map={faceMap} bumpMap={faceMap} bumpScale={2} roughness={0.6} color="#f2d7cc" />
        </mesh>
        <mesh position={[0, 2.25 + 0.13, 0]} rotation-y={Math.PI / 4}>
          <coneGeometry args={[0.27 / Math.SQRT2 + 0.001, 0.26, 4, 1]} />
          <meshStandardMaterial map={capMap} roughness={0.55} color="#f2d7cc" flatShading />
        </mesh>
      </group>
    </group>
  );
}

// the scan carries no colour of its own: polished black granite
const BLACK_GRANITE = { '*': { color: '#3a332e', roughness: 0.28, metalness: 0.1, envMapIntensity: 1.2 } };

/** The statue the visitor finds: Thutmose III seated, a photogrammetry scan. */
function Statue() {
  return <Model url={MODELS.thutmose} height={3.2} position={[0, -1.62, 0]} paint={BLACK_GRANITE} castShadow={false} />;
}

/** The badge: a struck gold seal with the obelisk mark. */
function Seal() {
  const face = useMemo(sealFace, []);
  return (
    <group position={[0, 0.1, 0]}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[1.45, 1.45, 0.2, 96]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.24} envMapIntensity={1.4} />
      </mesh>
      <mesh>
        <torusGeometry args={[1.45, 0.085, 20, 112]} />
        <meshStandardMaterial color={GOLD} metalness={1} roughness={0.18} envMapIntensity={1.5} />
      </mesh>
      {[0.101, -0.101].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation-y={z < 0 ? Math.PI : 0}>
          <circleGeometry args={[1.42, 96]} />
          <meshStandardMaterial map={face.map} bumpMap={face.bump} bumpScale={3} metalness={1} roughness={0.26} envMapIntensity={1.4} />
        </mesh>
      ))}
    </group>
  );
}

/** Soft studio reflections, generated once from a few light panels (no download). */
function Studio() {
  return (
    <Environment resolution={128} frames={1}>
      <Lightformer form="rect" intensity={2.4} color="#fff1dc" position={[0, 5, -6]} scale={[12, 4, 1]} />
      <Lightformer form="rect" intensity={1.8} color="#ffc98a" position={[-6, 2, 2]} rotation-y={Math.PI / 2.5} scale={[6, 4, 1]} />
      <Lightformer form="rect" intensity={1.2} color="#fff6ea" position={[6, 3, 3]} rotation-y={-Math.PI / 2.5} scale={[6, 4, 1]} />
      <Lightformer form="rect" intensity={0.5} color="#a07a52" position={[0, -4, 0]} rotation-x={Math.PI / 2} scale={[14, 14, 1]} />
      {/* a broad soft panel in front, so faces turned toward the viewer (the coin) catch light */}
      <Lightformer form="rect" intensity={1.6} color="#fff0d8" position={[0, 1.5, 9]} rotation-y={Math.PI} scale={[12, 6, 1]} />
    </Environment>
  );
}

/** Start fetching the scene's files early (called while the visitor is still on the hero). */
export function preloadScene() {
  preloadModels();
  useTexture.preload('/images/textures/granite-cartouches.jpg');
}

function TrailScene({ progress, active }: { progress: MotionValue<number>; active: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={active ? 'always' : 'never'}
      camera={{ fov: 32, near: 0.1, far: 60, position: [0, 0.6, 11] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}
      aria-hidden="true"
      onCreated={({ camera }) => camera.lookAt(0, 0.2, 0)}
    >
      <ambientLight intensity={0.55} color="#fff3e4" />
      <directionalLight position={[4, 6, 5]} intensity={2.2} color="#ffe2bd" />
      <directionalLight position={[-5, 3, -4]} intensity={0.9} color="#cfe0ff" />
      <Studio />
      <Slot index={0} progress={progress} turn={0.3}>
        <EntrancePyramid />
      </Slot>
      <Suspense fallback={null}>
        <Slot index={1} progress={progress} turn={0.3}>
          <HangingObelisk />
        </Slot>
        <Preload all />
      </Suspense>
      <Suspense fallback={null}>
        <Slot index={2} progress={progress} turn={0.32}>
          <Statue />
        </Slot>
        <Preload all />
      </Suspense>
      <Slot index={3} progress={progress} turn={0.55}>
        <Seal />
      </Slot>
      <Preload all />
    </Canvas>
  );
}

// the caption above changes on scroll; it must not re-render the scene
export default memo(TrailScene);
