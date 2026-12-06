import { memo, Suspense, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Preload, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { MotionValue } from 'framer-motion';
import { Model, MODELS, preloadModels } from './Model';
import { facadePanels, obeliskShaft, sealFace } from './surfaces';

/**
 * "How a visit works" as a turntable: one object per scene, turning slowly on a plain
 * sand-coloured ground. Scrolling hands over from one object to the next:
 * the gold entrance pyramid, the hanging obelisk, a statue to find, then the badge.
 */

const GOLD = '#d9a748';
const COUNT = 4;

/**
 * The hand-off between scenes is a short, timed collision rather than a scrub:
 * when the scroll crosses into a new scene, the new object slides in, strikes the one
 * on stage and knocks it away, then settles with a small bounce.
 */
interface Show {
  from: number; // the object being knocked away (-1 for none)
  to: number; // the object on stage
  t0: number; // when the hand-off started (clock seconds)
  dir: 1 | -1; // 1 scrolling down: newcomer enters from the right; -1 from the left
}

const T_HIT = 0.42; // seconds until contact
const T_SETTLE = 0.75; // seconds from contact to rest
const T_FLY = 0.95; // seconds the knocked object stays visible

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeIn = (u: number) => u * u * u;
// overshoots slightly, then comes back: the newcomer's bump settling
const easeOutBack = (u: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
};

/** Watches the scroll and starts a hand-off whenever the scene changes. */
function Director({ progress, show }: { progress: MotionValue<number>; show: React.MutableRefObject<Show> }) {
  useFrame(({ clock }) => {
    const target = Math.round(THREE.MathUtils.clamp(progress.get(), 0, 1) * (COUNT - 1));
    const cur = show.current;
    if (target === cur.to) return;
    show.current = { from: cur.to, to: target, t0: clock.elapsedTime, dir: target > cur.to ? 1 : -1 };
  });
  return null;
}

/** Sets every material under `root` to `alpha` of its own opacity (marked transparent once). */
function fade(root: THREE.Object3D, alpha: number) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m.userData.baseOpacity === undefined) {
        m.userData.baseOpacity = m.opacity;
        if (!m.transparent) {
          m.transparent = true;
          m.needsUpdate = true;
        }
      }
      m.opacity = m.userData.baseOpacity * alpha;
    }
  });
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

/** One object on the stage. It turns slowly while it holds; its moves come from the hand-off. */
function Slot({
  index,
  show,
  children,
  turn = 0.35,
  sway,
}: {
  index: number;
  show: React.MutableRefObject<Show>;
  children: ReactNode;
  turn?: number;
  /** For objects with a front (the building): rock gently either side of this yaw instead of spinning. */
  sway?: { yaw: number; amount: number };
}) {
  const g = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const yaw = useRef(0);
  const shadowTex = useSoftShadow();
  const { size } = useThree();
  useFrame(({ clock }, dt) => {
    if (!g.current || !spin.current) return;
    const { from, to, t0, dir } = show.current;
    const t = clock.elapsedTime - t0;
    const onStage = index === to;
    const knocked = index === from && t < T_FLY;
    g.current.visible = onStage || knocked;
    yaw.current += Math.min(dt, 0.05) * turn;
    if (!g.current.visible) return;

    const wide = size.width / size.height >= 1;
    const k = wide ? 1 : 0.62; // phones: smaller objects, centred above the caption
    const baseX = wide ? 2.3 : 0;
    const baseY = wide ? 0 : 1.5;
    const halfW = (wide ? 5.4 : 1.7) + 2; // just past the edge of the frame
    const contact = 2 * k; // centre distance at which the two touch
    let x = baseX;
    let y = baseY;
    let sx = 1;
    let sy = 1;
    let tilt = 0;
    let alpha = 1;
    let extraYaw = 0;

    if (onStage && from >= 0 && t < T_HIT + T_SETTLE) {
      if (t < T_HIT) {
        // sliding in, picking up speed, leaning into the hit
        const u = easeIn(t / T_HIT);
        x = baseX + dir * (halfW + contact - (halfW) * u);
        tilt = -dir * 0.12 * u;
      } else {
        // the hit: a quick squash, then carried on to rest with a small overshoot
        const u = (t - T_HIT) / T_SETTLE;
        x = baseX + dir * contact * (1 - easeOutBack(u));
        const squash = Math.exp(-Math.pow((t - T_HIT) / 0.09, 2));
        sx = 1 - 0.1 * squash;
        sy = 1 + 0.07 * squash;
        tilt = -dir * 0.12 * (1 - clamp01(u * 2.5));
      }
      extraYaw = -dir * 0.6 * (1 - clamp01(t / (T_HIT + T_SETTLE)));
    } else if (knocked) {
      if (t < T_HIT) {
        // waiting on stage, unaware
      } else {
        // struck: thrown away, tumbling up and out while it fades
        const s2 = t - T_HIT;
        x = baseX - dir * k * 7 * (1 - Math.exp(-3.2 * s2));
        y = baseY + k * (2.6 * s2 - 2.2 * s2 * s2);
        tilt = dir * 2.4 * s2;
        extraYaw = dir * 3 * s2;
        const squash = Math.exp(-Math.pow(s2 / 0.09, 2));
        sx = 1 - 0.12 * squash;
        sy = 1 + 0.06 * squash;
        alpha = 1 - clamp01((s2 - 0.18) / (T_FLY - T_HIT - 0.18));
      }
    }

    g.current.position.set(x, y, 0);
    g.current.scale.set(k * sx, k * sy, k * sx);
    g.current.rotation.set(0, 0, tilt);
    const base = sway ? sway.yaw + Math.sin(clock.elapsedTime * 0.45) * sway.amount : yaw.current;
    spin.current.rotation.set(0, base + extraYaw, 0);
    fade(spin.current, alpha);
    if (shadow.current) {
      // the shadow stays on the ground: it thins as the object leaves the floor
      const lift = Math.max(0, y - baseY);
      (shadow.current.material as THREE.MeshBasicMaterial).opacity = alpha * Math.max(0, 1 - lift / (1.5 * k));
    }
  });
  return (
    <group ref={g} visible={false}>
      <group ref={spin}>{children}</group>
      <mesh ref={shadow} rotation-x={-Math.PI / 2} position={[0, -1.62, 0]}>
        <planeGeometry args={[3.6, 3.6]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={1} />
      </mesh>
    </group>
  );
}

/**
 * A miniature of the Grand Egyptian Museum: the long block with its sloping facade of
 * triangular alabaster panels, the gold glass pyramid at the entrance, and the hanging
 * obelisk on the plaza in front. Built in code, so it costs no download.
 */
function GemMiniature() {
  const skin = useMemo(facadePanels, []);
  // side profile (x forward, y up) of the block: the facade rises from the plaza to the roof
  const FRONT = 0.75;
  const TOP_Z = -0.3;
  const HEIGHT = 1.15;
  const LENGTH = 2.9;
  const body = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(FRONT, 0);
    shape.lineTo(TOP_Z, HEIGHT);
    shape.lineTo(-0.85, HEIGHT);
    shape.lineTo(-0.85, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: LENGTH, bevelEnabled: false });
    geo.translate(0, 0, -LENGTH / 2);
    geo.rotateY(-Math.PI / 2); // length along x, the facade facing the viewer (+z)
    return geo;
  }, []);
  const facade = useMemo(() => {
    const run = FRONT - TOP_Z;
    const len = Math.hypot(run, HEIGHT);
    const lean = Math.PI / 2 - Math.atan2(HEIGHT, run); // how far the facade leans back from vertical
    const map = skin.map.clone();
    // keep the panels equilateral: the texture tile is 4:1 and the facade is about 2.9 x 1.5
    map.repeat.set(0.7, 1.45);
    map.needsUpdate = true;
    const emissive = skin.emissive.clone();
    emissive.repeat.set(0.7, 1.45);
    emissive.needsUpdate = true;
    return { len, lean, mid: [(FRONT + TOP_Z) / 2, HEIGHT / 2] as const, map, emissive };
  }, [skin]);
  const tinyObelisk = useMemo(() => obeliskShaft(0.1, 0.068, 0.78), []);
  const legs: [number, number][] = [
    [-0.12, -0.12],
    [0.12, -0.12],
    [-0.12, 0.12],
    [0.12, 0.12],
  ];
  return (
    <group position={[0, -1.62, -0.15]} scale={1.12}>
      {/* the plaza */}
      <mesh position={[0, 0.04, 0.45]}>
        <boxGeometry args={[3.7, 0.08, 2.5]} />
        <meshStandardMaterial transparent color="#efe4d4" roughness={0.85} />
      </mesh>
      {/* the building block in pale stone */}
      <mesh geometry={body} position={[0, 0.08, 0]}>
        <meshStandardMaterial transparent color="#e6d8c4" roughness={0.8} />
      </mesh>
      {/* the facade skin of triangular alabaster panels, a few lit from inside */}
      <mesh position={[0, 0.08 + facade.mid[1], facade.mid[0] + 0.006]} rotation-x={-facade.lean}>
        <planeGeometry args={[LENGTH, facade.len]} />
        <meshStandardMaterial
          transparent
          map={facade.map}
          emissiveMap={facade.emissive}
          emissive="#ffffff"
          emissiveIntensity={0.9}
          roughness={0.45}
        />
      </mesh>
      {/* the gold glass pyramid over the entrance, standing proud of the facade */}
      <mesh position={[-0.35, 0.08 + 0.42, 0.55]} rotation-y={Math.PI / 4}>
        <coneGeometry args={[0.62, 0.84, 4, 1]} />
        <meshStandardMaterial transparent color="#f4c062" metalness={0.6} roughness={0.15} emissive="#c06a12" emissiveIntensity={0.55} flatShading />
      </mesh>
      <mesh position={[-0.35, 0.08 + 0.42, 0.55]} rotation-y={Math.PI / 4} scale={1.004}>
        <coneGeometry args={[0.62, 0.84, 4, 5]} />
        <meshBasicMaterial color="#6a4210" wireframe transparent opacity={0.45} />
      </mesh>
      {/* the hanging obelisk on its four legs in the plaza */}
      <group position={[0.9, 0.08, 1.15]}>
        {legs.map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, 0.12, z]}>
            <cylinderGeometry args={[0.014, 0.014, 0.24, 6]} />
            <meshStandardMaterial transparent color="#3b3430" metalness={0.8} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 0.245, 0]}>
          <boxGeometry args={[0.3, 0.015, 0.3]} />
          <meshStandardMaterial transparent color="#3b3430" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh geometry={tinyObelisk} position={[0, 0.25, 0]}>
          <meshStandardMaterial transparent color="#c99482" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.25 + 0.78 + 0.035, 0]} rotation-y={Math.PI / 4}>
          <coneGeometry args={[0.068 / Math.SQRT2 + 0.001, 0.07, 4, 1]} />
          <meshStandardMaterial transparent color="#c99482" roughness={0.55} flatShading />
        </mesh>
      </group>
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
  const steel = <meshStandardMaterial transparent color="#3b3430" metalness={0.85} roughness={0.3} />;
  return (
    <group position={[0, -1.62, 0]}>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[1.4, 0.1, 1.4]} />
        <meshStandardMaterial transparent color="#2c2724" roughness={0.3} />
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
          <meshStandardMaterial transparent map={faceMap} bumpMap={faceMap} bumpScale={2} roughness={0.6} color="#f2d7cc" />
        </mesh>
        <mesh position={[0, 2.25 + 0.13, 0]} rotation-y={Math.PI / 4}>
          <coneGeometry args={[0.27 / Math.SQRT2 + 0.001, 0.26, 4, 1]} />
          <meshStandardMaterial transparent map={capMap} roughness={0.55} color="#f2d7cc" flatShading />
        </mesh>
      </group>
    </group>
  );
}

// the scan carries no colour of its own: polished black granite
const BLACK_GRANITE = { '*': { color: '#3a332e', roughness: 0.28, metalness: 0.1, envMapIntensity: 1.2, transparent: true } };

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
        <meshStandardMaterial transparent color={GOLD} metalness={1} roughness={0.24} envMapIntensity={1.4} />
      </mesh>
      <mesh>
        <torusGeometry args={[1.45, 0.085, 20, 112]} />
        <meshStandardMaterial transparent color={GOLD} metalness={1} roughness={0.18} envMapIntensity={1.5} />
      </mesh>
      {[0.101, -0.101].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation-y={z < 0 ? Math.PI : 0}>
          <circleGeometry args={[1.42, 96]} />
          <meshStandardMaterial transparent map={face.map} bumpMap={face.bump} bumpScale={3} metalness={1} roughness={0.26} envMapIntensity={1.4} />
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
  const show = useRef<Show>({ from: -1, to: 0, t0: -10, dir: 1 });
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
      <Director progress={progress} show={show} />
      <Slot index={0} show={show} sway={{ yaw: -0.45, amount: 0.38 }}>
        <GemMiniature />
      </Slot>
      <Suspense fallback={null}>
        <Slot index={1} show={show} turn={0.3}>
          <HangingObelisk />
        </Slot>
        <Preload all />
      </Suspense>
      <Suspense fallback={null}>
        <Slot index={2} show={show} turn={0.32}>
          <Statue />
        </Slot>
        <Preload all />
      </Suspense>
      <Slot index={3} show={show} turn={0.55}>
        <Seal />
      </Slot>
      <Preload all />
    </Canvas>
  );
}

// the caption above changes on scroll; it must not re-render the scene
export default memo(TrailScene);
