import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { MotionValue } from 'framer-motion';
import { Model, MODELS } from './Model';

/**
 * A dusk diorama of the GEM forecourt. The camera walks the same trail a visitor does:
 * the museum, the hanging obelisk (read the riddle), Anubis on his plinth (find the statue),
 * then up to a gold seal (the badge). Scroll drives the walk.
 */

const SUN = '#EA7200';
const STONE = '#e4cba6';
const BASALT = '#2b2622';
const GOLD = '#c99a3a';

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
          top: { value: new THREE.Color('#e9b98a') },
          mid: { value: new THREE.Color('#f6dcc0') },
          horizon: { value: new THREE.Color('#fbeee2') },
        },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; varying vec3 vP;
          void main(){ float h = max(vP.y, 0.0);
            vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
            c = mix(c, top, smoothstep(0.18, 0.75, h));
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

function Ground() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(260, 260, 90, 90);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const d = Math.hypot(x, y);
      // flat forecourt in the middle, dunes rising towards the edges
      const dunes = Math.sin(x * 0.07) * Math.cos(y * 0.05) * 1.6 + Math.sin(x * 0.19 + y * 0.11) * 0.4;
      p.setZ(i, d < 34 ? 0 : dunes * Math.min(1, (d - 34) / 30));
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={geo} rotation-x={-Math.PI / 2} receiveShadow>
        <meshStandardMaterial color="#e8cfae" roughness={1} flatShading />
      </mesh>
      {/* the paved forecourt */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 2]} receiveShadow>
        <planeGeometry args={[34, 26]} />
        <meshStandardMaterial color="#efe2d0" roughness={0.9} />
      </mesh>
    </group>
  );
}

/** The sloping facade, tiled in triangles like the real building's alabaster skin. */
function Facade() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const g = c.getContext('2d')!;
    const tones = ['#efe4d6', '#e8d9c6', '#f5ede3', '#e2d1bc', '#ece0cf'];
    const w = 64;
    const h = 56;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let row = 0; row < c.height / h + 1; row++) {
      for (let col = -1; col < c.width / (w / 2) + 1; col++) {
        const up = (row + col) % 2 === 0;
        const x = col * (w / 2);
        const y = row * h;
        g.beginPath();
        if (up) {
          g.moveTo(x, y + h);
          g.lineTo(x + w / 2, y);
          g.lineTo(x + w, y + h);
        } else {
          g.moveTo(x, y);
          g.lineTo(x + w, y);
          g.lineTo(x + w / 2, y + h);
        }
        g.closePath();
        const lit = rnd() < 0.07;
        g.fillStyle = lit ? '#f2b563' : tones[Math.floor(rnd() * tones.length)];
        g.fill();
        g.strokeStyle = '#cdbba9';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  return (
    <group position={[0, 0, -24]}>
      <mesh position={[0, 4.1, 0]} rotation-x={-0.22} receiveShadow castShadow>
        <boxGeometry args={[70, 8.4, 0.6]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      {/* the gold pyramid over the entrance */}
      <mesh position={[-6, 3.1, 3.4]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[4.4, 6.2, 4, 1]} />
        <meshStandardMaterial color="#e6a94a" emissive="#b8620a" emissiveIntensity={0.35} metalness={0.55} roughness={0.35} flatShading />
      </mesh>
    </group>
  );
}

/** Ramesses II's obelisk, hung on four columns above a glass base. */
function HangingObelisk() {
  const ob = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ob.current) ob.current.position.y = 3.15 + Math.sin(clock.elapsedTime * 0.9) * 0.05;
  });
  const cols: [number, number][] = [
    [-1.3, -1.3],
    [1.3, -1.3],
    [-1.3, 1.3],
    [1.3, 1.3],
  ];
  return (
    <group position={[-7.5, 0, 1.5]}>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.24, 4.4]} />
        <meshStandardMaterial color="#d8c4a8" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <boxGeometry args={[2.2, 0.04, 2.2]} />
        <meshStandardMaterial color="#a9d3db" transparent opacity={0.55} metalness={0.2} roughness={0.05} />
      </mesh>
      {cols.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 1.6, z]} castShadow>
          <cylinderGeometry args={[0.16, 0.2, 3.2, 10]} />
          <meshStandardMaterial color="#3a332d" roughness={0.6} />
        </mesh>
      ))}
      <group ref={ob} position={[0, 3.15, 0]}>
        <mesh position={[0, 3.6, 0]} castShadow>
          <boxGeometry args={[1.15, 7.2, 1.15]} />
          <meshStandardMaterial color="#b67c6b" roughness={0.75} flatShading />
        </mesh>
        <mesh position={[0, 7.75, 0]} rotation-y={Math.PI / 4} castShadow>
          <coneGeometry args={[0.81, 1.1, 4]} />
          <meshStandardMaterial color={GOLD} metalness={0.4} roughness={0.35} emissive="#6b4410" emissiveIntensity={0.3} flatShading />
        </mesh>
      </group>
    </group>
  );
}

function AnubisPlinth() {
  const paint = useMemo(
    () => ({
      AnubisMaterial: { color: BASALT, roughness: 0.55, metalness: 0.1 },
      AnhkMaterial: { color: GOLD, roughness: 0.35, metalness: 0.4, emissive: '#6b4410', emissiveIntensity: 0.3 },
      ScepterMaterial: { color: GOLD, roughness: 0.35, metalness: 0.4, emissive: '#6b4410', emissiveIntensity: 0.3 },
    }),
    [],
  );
  return (
    <group position={[7.4, 0, 0]}>
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 1.2, 2.4]} />
        <meshStandardMaterial color="#f3ebe0" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.22, 0]}>
        <boxGeometry args={[2.5, 0.05, 2.5]} />
        <meshStandardMaterial color={SUN} />
      </mesh>
      <Model url={MODELS.anubis} height={2.9} position={[0, 1.25, 0]} rotation={[0, -0.6, 0]} paint={paint} />
      <pointLight position={[-1.6, 3.8, 2.6]} intensity={14} distance={9} decay={2} color="#ffd29a" />
    </group>
  );
}

/** The badge: a gold seal with the obelisk mark, turning slowly in the sky. */
function Seal({ progress }: { progress: MotionValue<number> }) {
  const g = useRef<THREE.Group>(null);
  const holder = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    if (!g.current || !holder.current) return;
    g.current.rotation.y += dt * 0.5;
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
          <cylinderGeometry args={[1.7, 1.7, 0.26, 48]} />
          <meshStandardMaterial color="#e3ab4c" metalness={0.4} roughness={0.32} emissive="#8a4f0c" emissiveIntensity={0.35} />
        </mesh>
        <mesh>
          <torusGeometry args={[1.7, 0.09, 12, 64]} />
          <meshStandardMaterial color={SUN} metalness={0.3} roughness={0.4} emissive="#7a3a00" emissiveIntensity={0.3} />
        </mesh>
        {[0.14, -0.14].map((z) => (
          <group key={z} position={[0, 0, z]}>
            <mesh position={[0, -0.05, 0]}>
              <boxGeometry args={[0.36, 1.7, 0.06]} />
              <meshStandardMaterial color="#2e251c" />
            </mesh>
            <mesh position={[0, 0.98, 0]} rotation-z={Math.PI / 4}>
              <boxGeometry args={[0.26, 0.26, 0.06]} />
              <meshStandardMaterial color="#2e251c" />
            </mesh>
          </group>
        ))}
      </group>
      <Sparkles count={40} scale={[5, 4, 3]} size={4} speed={0.4} color="#ffd38f" />
    </group>
  );
}

function Scenery() {
  const stone = useMemo(() => ({ '*': { color: STONE, roughness: 0.95 } }), []);
  return (
    <group>
      <Model url={MODELS.pyramids} height={16} position={[30, 0, -72]} paint={stone} castShadow={false} />
      <Model url={MODELS.pyramid} height={9} position={[-34, 0, -58]} rotation={[0, 0.6, 0]} paint={stone} castShadow={false} />
      <Model url={MODELS.stepPyramid} height={5} position={[-52, 0, -40]} paint={stone} castShadow={false} />
      {[
        [-14, -4, 4.2],
        [-12.5, 6, 3.6],
        [14, -6, 4.4],
        [15.5, 5, 3.8],
        [-18, 12, 4],
        [19, 13, 4.6],
        [-4.5, -9, 3.4],
        [4.5, -9.5, 3.6],
      ].map(([x, z, h], i) => (
        <Model key={i} url={MODELS.palm} height={h} position={[x, 0, z]} rotation={[0, i * 1.3, 0]} />
      ))}
      <Model url={MODELS.rocks} height={0.8} position={[10.5, 0, 4.5]} />
      <Model url={MODELS.rocks} height={0.6} position={[-10.5, 0, 6]} rotation={[0, 2, 0]} />
      {/* low sun over the plateau */}
      <mesh position={[-60, 18, -150]}>
        <circleGeometry args={[9, 48]} />
        <meshBasicMaterial color="#f7b267" fog={false} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

export default function TrailScene({ progress, active }: { progress: MotionValue<number>; active: boolean }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.6]}
      frameloop={active ? 'always' : 'demand'}
      camera={{ fov: 42, near: 0.1, far: 900, position: STOPS[0].pos }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      aria-hidden="true"
    >
      <fog attach="fog" args={['#f6e3cf', 40, 190]} />
      <hemisphereLight args={['#fff1de', '#c89f74', 0.9]} />
      <directionalLight
        position={[-22, 30, 18]}
        intensity={2.2}
        color="#ffd9a8"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-bias={-0.0004}
      />
      <Sky />
      <Suspense fallback={null}>
        <Ground />
        <Facade />
        <HangingObelisk />
        <AnubisPlinth />
        <Seal progress={progress} />
        <Scenery />
        <Sparkles count={90} scale={[60, 10, 40]} position={[0, 4, 0]} size={2.2} speed={0.25} color="#fff3df" opacity={0.6} />
      </Suspense>
      <CameraRig progress={progress} />
    </Canvas>
  );
}
