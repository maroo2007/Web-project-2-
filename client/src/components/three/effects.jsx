import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Trail } from '@react-three/drei';
import * as THREE from 'three';

// Colours pushed past 1.0 so the bloom pass picks them up as light.
export const glow = (hex, k = 2) => new THREE.Color(hex).multiplyScalar(k);

// A shooting star that streaks across the sky near wherever the camera is.
function Comet({ seed, reducedMotion }) {
  const head = useRef();
  const state = useRef({ t: 99, life: 1, from: new THREE.Vector3(), dir: new THREE.Vector3() });
  const { camera } = useThree();
  let s = seed * 7919;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  useFrame((_, dt) => {
    const st = state.current;
    st.t += dt;
    if (st.t > st.life + 2 + rand() * 5) {
      st.t = 0;
      st.life = 1.1 + rand() * 0.8;
      const side = rand() > 0.5 ? 1 : -1;
      st.from.set(-side * (8 + rand() * 6), camera.position.y + 4 + rand() * 5, -12 - rand() * 10);
      st.dir.set(side * (14 + rand() * 8), -(5 + rand() * 4), 0);
    }
    if (!head.current) return;
    const k = Math.min(1, st.t / st.life);
    head.current.position.copy(st.from).addScaledVector(st.dir, k);
    head.current.visible = st.t < st.life;
  });
  if (reducedMotion) return null;
  return (
    <Trail width={0.9} length={5} decay={1.4} color={glow('#f3d58b', 3)} attenuation={(w) => w * w}>
      <mesh ref={head}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshBasicMaterial color={glow('#fff4d6', 4)} toneMapped={false} />
      </mesh>
    </Trail>
  );
}

export function Comets({ count = 3, reducedMotion }) {
  return Array.from({ length: count }, (_, i) => <Comet key={i} seed={i + 3} reducedMotion={reducedMotion} />);
}

// A glowing curve between two islands with a pulse of light running along it.
export function LightPath({ from, to, lift = 1.2, color = '#2bb3a3', speed = 0.35, offset = 0, reducedMotion }) {
  const pulse = useRef();
  const { curve, geometry } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= lift;
    const c = new THREE.QuadraticBezierCurve3(a, mid, b);
    return { curve: c, geometry: new THREE.TubeGeometry(c, 64, 0.018, 6, false) };
  }, [from, to, lift]);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: glow(color, 1.6), toneMapped: false, transparent: true, opacity: 0.8 }), [color]);
  useFrame(({ clock }) => {
    if (!pulse.current) return;
    const t = reducedMotion ? 0.5 : (clock.elapsedTime * speed + offset) % 1;
    pulse.current.position.copy(curve.getPointAt(t));
    pulse.current.scale.setScalar(0.6 + Math.sin(t * Math.PI) * 0.8);
  });
  return (
    <group>
      <mesh geometry={geometry} material={material} />
      <mesh ref={pulse}>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshBasicMaterial color={glow('#a7fff3', 4)} toneMapped={false} />
      </mesh>
    </group>
  );
}

// The Pharos lamp: a bright core with a halo ring that sweeps like a beam.
export function Beacon({ reducedMotion, ...props }) {
  const ref = useRef();
  useFrame((_, dt) => {
    if (ref.current && !reducedMotion) ref.current.rotation.y += dt * 1.2;
  });
  return (
    <group {...props}>
      <mesh>
        <sphereGeometry args={[0.17, 16, 16]} />
        <meshBasicMaterial color={glow('#ffe2a0', 6)} toneMapped={false} />
      </mesh>
      <pointLight color="#ffcf7a" intensity={10} distance={9} />
      <group ref={ref}>
        {[0, Math.PI].map((r) => (
          <mesh key={r} rotation={[0, r, Math.PI / 2]} position={[Math.cos(r) * 0.9, 0, -Math.sin(r) * 0.9]}>
            <cylinderGeometry args={[0.015, 0.09, 1.6, 8, 1, true]} />
            <meshBasicMaterial color={glow('#ffd889', 2.2)} toneMapped={false} transparent opacity={0.55} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// The Pharos tower: stacked tiers in the old lighthouse's square, octagonal, round order.
export function Pharos({ reducedMotion, ...props }) {
  const tiers = [
    { r: [0.55, 0.62], h: 1.1, seg: 4, color: '#e6d3a6' },
    { r: [0.36, 0.42], h: 0.8, seg: 8, color: '#d8c08c' },
    { r: [0.22, 0.26], h: 0.5, seg: 16, color: '#c9a66b' },
  ];
  let y = 0;
  return (
    <group {...props}>
      {tiers.map((t) => {
        const node = (
          <mesh key={t.seg} position={[0, y + t.h / 2, 0]} rotation={[0, t.seg === 4 ? Math.PI / 4 : 0, 0]}>
            <cylinderGeometry args={[t.r[0], t.r[1], t.h, t.seg]} />
            <meshStandardMaterial color={t.color} flatShading roughness={0.8} />
          </mesh>
        );
        y += t.h;
        return node;
      })}
      <Beacon position={[0, y + 0.18, 0]} reducedMotion={reducedMotion} />
    </group>
  );
}

// The sun-disc gate: counter-rotating glowing orbits the camera flies through.
export function SunGate({ reducedMotion, ...props }) {
  const rings = useRef();
  useFrame((_, dt) => {
    if (!rings.current || reducedMotion) return;
    rings.current.children.forEach((r, i) => (r.rotation.z += dt * (0.15 + i * 0.07) * (i % 2 ? -1 : 1)));
  });
  return (
    <group {...props}>
      <group ref={rings}>
        {[3.4, 4.1, 4.9, 5.8].map((r, i) => (
          <mesh key={r} rotation={[0.12 * i, 0.18 * i, 0]}>
            <torusGeometry args={[r, i === 0 ? 0.035 : 0.022, 8, 200, Math.PI * (1.35 + i * 0.2)]} />
            <meshBasicMaterial color={glow(i % 2 ? '#2bb3a3' : '#f3d58b', 2.4)} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// Faience planet with gold orbits and two small moons.
export function FaienceWorld({ reducedMotion, ...props }) {
  const body = useRef();
  const moons = useRef();
  useFrame((_, dt) => {
    if (reducedMotion) return;
    if (body.current) body.current.rotation.y += dt * 0.08;
    if (moons.current) moons.current.rotation.y += dt * 0.35;
  });
  return (
    <group {...props}>
      <mesh ref={body}>
        <icosahedronGeometry args={[2.4, 3]} />
        <meshStandardMaterial color="#2bb3a3" flatShading roughness={0.4} emissive="#0d5a52" emissiveIntensity={0.6} />
      </mesh>
      <mesh scale={1.06}>
        <icosahedronGeometry args={[2.4, 3]} />
        <meshBasicMaterial color={glow('#6fdccf', 1.2)} transparent opacity={0.08} side={THREE.BackSide} toneMapped={false} />
      </mesh>
      <mesh rotation={[1.25, 0.3, 0]}>
        <torusGeometry args={[3.3, 0.025, 8, 200]} />
        <meshBasicMaterial color={glow('#f3d58b', 2.2)} toneMapped={false} />
      </mesh>
      <group ref={moons} rotation={[0.35, 0, 0.2]}>
        <mesh position={[3.9, 0, 0]}>
          <icosahedronGeometry args={[0.28, 1]} />
          <meshStandardMaterial color="#e6d3a6" flatShading />
        </mesh>
        <mesh position={[-4.4, 0.3, 0.6]}>
          <icosahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color="#c9a66b" flatShading />
        </mesh>
      </group>
    </group>
  );
}
