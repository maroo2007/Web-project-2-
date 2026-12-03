import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Sparkles, useTexture } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { MotionValue } from 'framer-motion';
import { Model, MODELS, preloadModels } from './Model';
import { coursesBump, facadeMaps, obeliskShaft, sealFace } from './surfaces';

/**
 * A dusk view of the GEM forecourt. The camera walks the same trail a visitor does:
 * the museum, the hanging obelisk (read the riddle), Anubis on his plinth (find the statue),
 * then up to a gold seal (the badge). Scroll drives the walk.
 */

const GOLD = '#b98a3c';

// camera stops and what each one looks at
const STOPS: { pos: [number, number, number]; look: [number, number, number]; subject: [number, number, number] }[] = [
  // on wide screens the caption covers the left of the frame, so each subject is framed right of centre;
  // on portrait screens the camera looks straight at the subject instead
  { pos: [0, 8.5, 33], look: [-9, 3.4, -12], subject: [-3, 3.4, -12] },
  { pos: [-3, 5.6, 17], look: [-10.8, 5.9, 1.5], subject: [-7.5, 6.2, 1.5] },
  { pos: [4.4, 3.1, 8.2], look: [5.0, 2.5, 0], subject: [7.4, 2.9, 0] },
  { pos: [-2.4, 9.1, 4.2], look: [-2.9, 9.5, -4], subject: [0, 9.6, -4] },
];

const posCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => new THREE.Vector3(...s.pos)), false, 'centripetal');
const lookCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => new THREE.Vector3(...s.look)), false, 'centripetal');
const subjectCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => new THREE.Vector3(...s.subject)), false, 'centripetal');

/** Ease the scroll so each stop holds for a moment instead of sliding through. */
function holdAtStops(p: number) {
  const n = STOPS.length - 1;
  const x = p * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const eased = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2;
  return (i + eased) / n;
}

function CameraRig({ progress }: { progress: MotionValue<number> }) {
  const { camera, pointer, size } = useThree();
  const t = useRef(0);
  const look = useMemo(() => new THREE.Vector3(), []);
  const subject = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const target = holdAtStops(THREE.MathUtils.clamp(progress.get(), 0, 1));
    t.current = THREE.MathUtils.damp(t.current, target, 4, Math.min(dt, 0.05));
    posCurve.getPoint(t.current, pos);
    lookCurve.getPoint(t.current, look);
    const portrait = size.width / size.height < 1;
    if (portrait) {
      // narrow screens: aim at the subject and step back so it fits the width
      subjectCurve.getPoint(t.current, subject);
      // the caption sits low on phones, so aim below the subject to lift it into the upper half
      look.copy(subject);
      look.y -= 2.4;
      pos.sub(subject).multiplyScalar(1.45).add(subject);
      pos.y += 0.6;
    }
    // a little parallax from the pointer so the scene feels inhabited while you read
    pos.x += pointer.x * 0.35;
    pos.y += pointer.y * 0.2;
    camera.position.copy(pos);
    camera.lookAt(look);
  });
  return null;
}

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color('#d99a62') },
          mid: { value: new THREE.Color('#f1cfa6') },
          horizon: { value: new THREE.Color('#fbe9d6') },
        },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; varying vec3 vP;
          void main(){ float h = max(vP.y, 0.0);
            vec3 c = mix(horizon, mid, smoothstep(0.0, 0.16, h));
            c = mix(c, top, smoothstep(0.16, 0.8, h));
            gl_FragColor = vec4(c, 1.0); }`,
      }),
    [],
  );
  return (
    <mesh material={mat} scale={400}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  );
}

type MapSet = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };

/** A CC0 PBR texture set from /textures/<name>/, tiled `repeat` times. */
function useStone(name: 'sand' | 'sandstone-blocks' | 'red-granite' | 'black-granite', repeat: [number, number]): MapSet {
  const raw = useTexture({
    map: `/textures/${name}/color.jpg`,
    normalMap: `/textures/${name}/normal.jpg`,
    roughnessMap: `/textures/${name}/roughness.jpg`,
  });
  return useMemo(() => {
    const out = {} as MapSet;
    for (const key of ['map', 'normalMap', 'roughnessMap'] as const) {
      const t = raw[key].clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(...repeat);
      t.anisotropy = 8;
      t.colorSpace = key === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.needsUpdate = true;
      out[key] = t;
    }
    return out;
  }, [raw, repeat[0], repeat[1]]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** A sandstone plinth, the way the museum shows its statues outdoors. */
function Plinth({ w, h, d, position }: { w: number; h: number; d: number; position: [number, number, number] }) {
  const stone = useStone('sandstone-blocks', [w / 3, h / 3]);
  return (
    <mesh position={[position[0], position[1] + h / 2, position[2]]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial {...stone} color="#f1e3d0" />
    </mesh>
  );
}

function Ground() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(320, 320, 120, 120);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const d = Math.hypot(x, y);
      // flat forecourt in the middle, dunes rising towards the edges
      const dunes = Math.sin(x * 0.05) * Math.cos(y * 0.04) * 2.2 + Math.sin(x * 0.13 + y * 0.07) * 0.6;
      p.setZ(i, d < 40 ? 0 : dunes * Math.min(1, (d - 40) / 40));
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const sand = useStone('sand', [90, 90]);
  const paving = useStone('sandstone-blocks', [12, 9.3]);
  return (
    <group>
      <mesh geometry={geo} rotation-x={-Math.PI / 2} receiveShadow>
        <meshStandardMaterial {...sand} color="#f0d9b8" normalScale={new THREE.Vector2(1.2, 1.2)} />
      </mesh>
      {/* the paved forecourt in pale sandstone slabs */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 2]} receiveShadow>
        <planeGeometry args={[36, 28]} />
        <meshStandardMaterial {...paving} color="#f6ece0" />
      </mesh>
    </group>
  );
}

/** The sloping facade: a skin of triangular panels with carved joints, a few lit from inside. */
function Facade() {
  const { map, bump, emissive } = useMemo(facadeMaps, []);
  return (
    <group position={[0, 0, -24]}>
      <mesh position={[0, 4.1, 0]} rotation-x={-0.22} receiveShadow castShadow>
        <boxGeometry args={[70, 8.4, 0.6]} />
        <meshStandardMaterial map={map} bumpMap={bump} bumpScale={1.2} emissiveMap={emissive} emissive="#ffd9a6" emissiveIntensity={0.22} roughness={0.6} color="#e9ddcc" />
      </mesh>
      {/* the gold pyramid over the entrance */}
      <mesh position={[-6, 3.1, 3.4]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[4.4, 6.2, 4, 1]} />
        <meshStandardMaterial color="#e9b45a" metalness={0.85} roughness={0.22} emissive="#7a4206" emissiveIntensity={0.25} flatShading />
      </mesh>
    </group>
  );
}

/** Ramesses II's obelisk in pink granite, its faces carved with cartouches, raised on four columns. */
function HangingObelisk() {
  const ob = useRef<THREE.Group>(null);
  const granite = useTexture('/images/textures/granite-cartouches.jpg');
  const [faceMap, faceBump, capMap] = useMemo(() => {
    const face = granite.clone();
    face.wrapS = face.wrapT = THREE.RepeatWrapping;
    // the middle of the photo holds the two cartouches; repeat them up the shaft
    face.repeat.set(0.5, 3.2);
    face.offset.set(0.33, 0);
    face.colorSpace = THREE.SRGBColorSpace;
    face.anisotropy = 8;
    face.needsUpdate = true;
    const bump = face.clone();
    bump.colorSpace = THREE.NoColorSpace;
    bump.needsUpdate = true;
    const cap = granite.clone();
    cap.repeat.set(0.25, 0.25);
    cap.colorSpace = THREE.SRGBColorSpace;
    cap.needsUpdate = true;
    return [face, bump, cap];
  }, [granite]);
  const shaft = useMemo(() => obeliskShaft(1.15, 0.78, 7.6), []);
  useFrame(({ clock }) => {
    if (ob.current) ob.current.position.y = 3.45 + Math.sin(clock.elapsedTime * 0.8) * 0.03;
  });
  const cols: [number, number][] = [
    [-1.25, -1.25],
    [1.25, -1.25],
    [-1.25, 1.25],
    [1.25, 1.25],
  ];
  return (
    <group position={[-7.5, 0, 1.5]}>
      {/* polished dark granite podium with a glass window over the base */}
      <mesh position={[0, 0.15, 0]} receiveShadow castShadow>
        <boxGeometry args={[4.6, 0.3, 4.6]} />
        <meshStandardMaterial color="#2c2724" roughness={0.25} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.31, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.3, 2.3]} />
        <meshStandardMaterial color="#9fc6cc" roughness={0.05} metalness={0.2} transparent opacity={0.55} />
      </mesh>
      {cols.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 1.85, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.13, 3.1, 24]} />
            <meshStandardMaterial color="#3b3430" metalness={0.85} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.22, 0.24, 0.12, 24]} />
            <meshStandardMaterial color="#3b3430" metalness={0.85} roughness={0.35} />
          </mesh>
        </group>
      ))}
      {/* the steel cradle the shaft sits in */}
      <mesh position={[0, 3.38, 0]} castShadow>
        <boxGeometry args={[2.9, 0.14, 2.9]} />
        <meshStandardMaterial color="#3b3430" metalness={0.85} roughness={0.32} />
      </mesh>
      <group ref={ob} position={[0, 3.45, 0]}>
        <mesh geometry={shaft} castShadow receiveShadow>
          <meshStandardMaterial map={faceMap} bumpMap={faceBump} bumpScale={2.5} roughness={0.62} color="#f2d7cc" />
        </mesh>
        <mesh position={[0, 7.6 + 0.36, 0]} rotation-y={Math.PI / 4} castShadow>
          <coneGeometry args={[0.78 / Math.SQRT2 + 0.001, 0.72, 4, 1]} />
          <meshStandardMaterial map={capMap} roughness={0.55} color="#f2d7cc" flatShading />
        </mesh>
      </group>
    </group>
  );
}

// stone finishes for the scans (STL scans carry no colour of their own)
const STONE = {
  black: { '*': { color: '#2a2624', roughness: 0.34, metalness: 0.05 } },
  red: { '*': { color: '#9c6556', roughness: 0.5, metalness: 0.02 } },
  limestone: { '*': { color: '#dccab0', roughness: 0.75 } },
};

/** The statue the visitor finds: Thutmose III seated, in black granite, on a lit plinth. */
function FoundStatue() {
  return (
    <group position={[7.4, 0, 0]}>
      <Plinth w={2.2} h={1.2} d={2.2} position={[0, 0, 0]} />
      <mesh position={[0, 1.215, 0]}>
        <boxGeometry args={[2.26, 0.03, 2.26]} />
        <meshStandardMaterial color="#ea7200" roughness={0.5} />
      </mesh>
      <Model url={MODELS.thutmose} height={2.9} position={[0, 1.23, 0]} rotation={[0, -0.35, 0]} paint={STONE.black} />
      <pointLight position={[-1.8, 4.2, 2.8]} intensity={14} distance={10} decay={2} color="#ffd8a8" />
    </group>
  );
}

/** Statues lining the back of the forecourt, each on its plinth, facing the visitor. */
function Avenue() {
  const pieces: { url: string; x: number; z: number; h: number; plinth: number; paint: (typeof STONE)[keyof typeof STONE]; ry: number }[] = [
    { url: MODELS.khonsu, x: -15, z: -7, h: 3.2, plinth: 0.9, paint: STONE.black, ry: 0.25 },
    { url: MODELS.ramesses, x: -2.2, z: -9, h: 3.8, plinth: 1.0, paint: STONE.red, ry: 0.05 },
    { url: MODELS.sekhmet, x: 2.6, z: -8.5, h: 3.1, plinth: 1.0, paint: STONE.black, ry: -0.1 },
    { url: MODELS.royalHead, x: 13.5, z: -6, h: 1.35, plinth: 1.9, paint: STONE.limestone, ry: -0.45 },
  ];
  return (
    <group>
      {pieces.map((p) => (
        <group key={p.url} position={[p.x, 0, p.z]}>
          <Plinth w={p.h * 0.55 + 0.6} h={p.plinth} d={p.h * 0.55 + 0.6} position={[0, 0, 0]} />
          <Model url={p.url} height={p.h} position={[0, p.plinth, 0]} rotation={[0, p.ry, 0]} paint={p.paint} />
        </group>
      ))}
    </group>
  );
}

/** The badge: a struck gold seal with the obelisk mark, turning slowly in the sky. */
function Seal({ progress }: { progress: MotionValue<number> }) {
  const g = useRef<THREE.Group>(null);
  const holder = useRef<THREE.Group>(null);
  const face = useMemo(sealFace, []);
  useFrame(({ clock }, dt) => {
    if (!g.current || !holder.current) return;
    g.current.rotation.y += dt * 0.45;
    g.current.position.y = Math.sin(clock.elapsedTime * 1.2) * 0.12;
    // the seal is struck only as the walk reaches the last scene
    const show = THREE.MathUtils.smoothstep(progress.get(), 0.6, 0.85);
    holder.current.scale.setScalar(THREE.MathUtils.damp(holder.current.scale.x, show, 6, Math.min(dt, 0.05)) || 0.0001);
    holder.current.visible = holder.current.scale.x > 0.01;
  });
  return (
    <group ref={holder} position={[0, 9.6, -4]} scale={0.0001}>
      <group ref={g}>
        <mesh rotation-x={Math.PI / 2} castShadow>
          <cylinderGeometry args={[1.7, 1.7, 0.24, 96]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.3} envMapIntensity={0.35} />
        </mesh>
        <mesh>
          <torusGeometry args={[1.7, 0.1, 24, 128]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.22} envMapIntensity={0.4} />
        </mesh>
        {[0.121, -0.121].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation-y={z < 0 ? Math.PI : 0}>
            <circleGeometry args={[1.66, 96]} />
            <meshStandardMaterial map={face.map} bumpMap={face.bump} bumpScale={3} metalness={1} roughness={0.32} envMapIntensity={0.35} />
          </mesh>
        ))}
      </group>
      <Sparkles count={50} scale={[5, 4, 3]} size={3.5} speed={0.35} color="#ffd38f" />
    </group>
  );
}

/** The Giza pyramids on the horizon, built in stone courses. */
function Pyramids() {
  const bump = useMemo(coursesBump, []);
  const list: [number, number, number, number][] = [
    // x, z, base, height
    [36, -95, 30, 19],
    [6, -110, 28, 18],
    [-20, -100, 14, 9],
  ];
  return (
    <group>
      {list.map(([x, z, b, h]) => (
        <mesh key={x} position={[x, h / 2, z]} rotation-y={Math.PI / 4 + 0.12}>
          <coneGeometry args={[b / Math.SQRT2, h, 4, 1]} />
          <meshStandardMaterial color="#d9bf98" roughness={0.95} bumpMap={bump} bumpScale={0.8} flatShading />
        </mesh>
      ))}
      {/* low sun over the plateau */}
      <mesh position={[-60, 16, -170]}>
        <circleGeometry args={[9, 64]} />
        <meshBasicMaterial color="#ffc27a" fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Reflections and soft fill light from a real low-sun desert sky (Poly Haven, CC0). */
function Reflections() {
  return <Environment files="/hdri/rogland_sunset_1k.hdr" environmentIntensity={0.75} />;
}

/** Start fetching the scene's files early (called while the visitor is still on the hero). */
export function preloadScene() {
  preloadModels();
  useTexture.preload('/images/textures/granite-cartouches.jpg');
  for (const n of ['sand', 'sandstone-blocks']) for (const m of ['color', 'normal', 'roughness']) useTexture.preload(`/textures/${n}/${m}.jpg`);
}

export default function TrailScene({ progress, active }: { progress: MotionValue<number>; active: boolean }) {
  // ambient occlusion and bloom cost GPU time, so phones and small screens skip them
  const rich = typeof window !== 'undefined' && window.innerWidth >= 900;
  return (
    <Canvas
      shadows="soft"
      dpr={[1, rich ? 1.5 : 1.25]}
      frameloop={active ? 'always' : 'demand'}
      camera={{ fov: 42, near: 0.1, far: 900, position: STOPS[0].pos }}
      gl={{ antialias: !rich, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.92 }}
      aria-hidden="true"
    >
      <fog attach="fog" args={['#efd3b4', 70, 280]} />
      <hemisphereLight args={['#ffe9cf', '#9a7550', 0.35]} />
      <directionalLight
        position={[-26, 24, 16]}
        intensity={3.4}
        color="#ffd6a0"
        castShadow
        shadow-mapSize={rich ? [2048, 2048] : [1024, 1024]}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-bias={-0.0003}
        shadow-normalBias={0.04}
      />
      <Sky />
      {/* each piece loads on its own, so the sky and ground show at once and the statues arrive as they finish */}
      <Suspense fallback={null}>
        <Reflections />
      </Suspense>
      <Suspense fallback={null}>
        <Ground />
      </Suspense>
      <Facade />
      <Pyramids />
      <Seal progress={progress} />
      <Suspense fallback={null}>
        <HangingObelisk />
      </Suspense>
      <Suspense fallback={null}>
        <FoundStatue />
      </Suspense>
      <Suspense fallback={null}>
        <Avenue />
      </Suspense>
      <ContactShadows position={[0, 0.03, 2]} opacity={0.45} scale={40} blur={2.2} far={6} resolution={rich ? 1024 : 512} color="#5a3d22" />
      <Sparkles count={70} scale={[60, 10, 40]} position={[0, 4, 0]} size={2} speed={0.2} color="#fff3df" opacity={0.5} />
      <CameraRig progress={progress} />
      {rich ? (
        <EffectComposer multisampling={4}>
          <N8AO aoRadius={1.6} intensity={2.2} distanceFalloff={0.6} color="#3a2410" />
          <Bloom mipmapBlur luminanceThreshold={0.92} intensity={0.45} />
          <Vignette offset={0.28} darkness={0.42} />
        </EffectComposer>
      ) : null}
    </Canvas>
  );
}
