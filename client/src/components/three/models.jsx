import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Low-poly models built from primitives, in the MuseQuest palette.
const C = {
  sandstone: '#c9a66b',
  stoneDark: '#7a5a30',
  stoneShade: '#4a3a5e',
  faience: '#2bb3a3',
  faienceDeep: '#17766c',
  gold: '#e3b85c',
  lapis: '#1d3a75',
  sand: '#f1e4c8',
  skin: '#a8714a',
};

// A floating island: faceted rock tapering down, a turquoise faience top.
export function Island({ radius = 1.6, depth = 2.2, seed = 1, children, ...props }) {
  const rock = useMemo(() => {
    const g = new THREE.CylinderGeometry(radius, radius * 0.18, depth, 7, 3);
    const pos = g.attributes.position;
    let s = seed * 9301;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < depth / 2 - 0.01) {
        pos.setX(i, pos.getX(i) * (0.85 + rand() * 0.3));
        pos.setZ(i, pos.getZ(i) * (0.85 + rand() * 0.3));
        pos.setY(i, y + (rand() - 0.5) * 0.25);
      }
    }
    g.computeVertexNormals();
    return g;
  }, [radius, depth, seed]);

  return (
    <group {...props}>
      <mesh geometry={rock} position={[0, -depth / 2, 0]}>
        <meshStandardMaterial color={C.sandstone} flatShading roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[radius * 1.02, radius, 0.16, 7]} />
        <meshStandardMaterial color={C.faience} flatShading roughness={0.6} emissive={C.faienceDeep} emissiveIntensity={0.25} />
      </mesh>
      <group position={[0, 0.14, 0]}>{children}</group>
    </group>
  );
}

export function Pyramid({ size = 1, ...props }) {
  return (
    <mesh rotation={[0, Math.PI / 4, 0]} position={[0, (size * 1.3) / 2, 0]} {...props}>
      <coneGeometry args={[size, size * 1.3, 4]} />
      <meshStandardMaterial color={C.sandstone} flatShading roughness={0.85} />
    </mesh>
  );
}

export function Obelisk({ height = 2.4, ...props }) {
  return (
    <group {...props}>
      <mesh position={[0, height / 2, 0]}>
        <boxGeometry args={[0.32, height, 0.32]} />
        <meshStandardMaterial color={C.sand} flatShading roughness={0.8} />
      </mesh>
      <mesh position={[0, height + 0.17, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.23, 0.34, 4]} />
        <meshStandardMaterial color={C.gold} metalness={0.7} roughness={0.25} emissive={C.gold} emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

// A seated colossus reduced to blocks: throne, body, head and nemes headdress.
export function Colossus({ ...props }) {
  const stone = <meshStandardMaterial color={C.sandstone} flatShading roughness={0.85} />;
  return (
    <group {...props}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[1, 0.9, 0.9]} />
        {stone}
      </mesh>
      <mesh position={[0, 1.25, -0.05]}>
        <boxGeometry args={[0.7, 0.9, 0.5]} />
        {stone}
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <boxGeometry args={[0.36, 0.42, 0.36]} />
        {stone}
      </mesh>
      <mesh position={[0, 1.95, -0.05]}>
        <boxGeometry args={[0.6, 0.5, 0.3]} />
        <meshStandardMaterial color={C.lapis} flatShading roughness={0.6} />
      </mesh>
      <mesh position={[0, 2.25, 0]}>
        <boxGeometry args={[0.4, 0.14, 0.4]} />
        <meshStandardMaterial color={C.gold} metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

// The explorer: a small figure with a turquoise coat and a gold lantern.
export function Explorer(props) {
  const lantern = useRef();
  useFrame(({ clock }) => {
    if (lantern.current) lantern.current.intensity = 2.2 + Math.sin(clock.elapsedTime * 3) * 0.35;
  });
  return (
    <group {...props}>
      <mesh position={[-0.09, 0.3, 0]}>
        <capsuleGeometry args={[0.07, 0.4, 4, 8]} />
        <meshStandardMaterial color={C.sand} roughness={0.8} />
      </mesh>
      <mesh position={[0.09, 0.3, 0]}>
        <capsuleGeometry args={[0.07, 0.4, 4, 8]} />
        <meshStandardMaterial color={C.sand} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <capsuleGeometry args={[0.2, 0.42, 4, 10]} />
        <meshStandardMaterial color={C.faience} roughness={0.55} flatShading />
      </mesh>
      <mesh position={[0, 1.27, 0]}>
        <sphereGeometry args={[0.17, 16, 16]} />
        <meshStandardMaterial color={C.skin} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.38, 0]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.03, 20]} />
        <meshStandardMaterial color={C.sandstone} roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.45, 0]}>
        <cylinderGeometry args={[0.13, 0.16, 0.14, 16]} />
        <meshStandardMaterial color={C.sandstone} roughness={0.9} />
      </mesh>
      <group position={[0.32, 0.72, 0.08]}>
        <mesh>
          <boxGeometry args={[0.11, 0.15, 0.11]} />
          <meshStandardMaterial color={C.gold} emissive={C.gold} emissiveIntensity={1.4} />
        </mesh>
        <pointLight ref={lantern} color="#ffcf7a" intensity={2.2} distance={4} decay={2} />
      </group>
    </group>
  );
}

// A gold scarab: dome body, head, six legs, held over an island.
export function Scarab({ scale = 1, ...props }) {
  const legs = [-1, 1].flatMap((side) => [-0.22, 0, 0.22].map((z) => [side, z]));
  return (
    <group scale={scale} {...props}>
      <mesh scale={[1, 0.55, 1.3]}>
        <sphereGeometry args={[0.5, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={C.gold} metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.06, 0.72]} scale={[1, 0.6, 0.7]}>
        <sphereGeometry args={[0.22, 16, 12]} />
        <meshStandardMaterial color={C.gold} metalness={0.85} roughness={0.3} />
      </mesh>
      {legs.map(([side, z]) => (
        <mesh key={`${side}${z}`} position={[side * 0.55, -0.02, z * 1.6]} rotation={[0, 0, side * 0.9]}>
          <boxGeometry args={[0.32, 0.04, 0.05]} />
          <meshStandardMaterial color={C.stoneDark} />
        </mesh>
      ))}
      <mesh position={[0, 0.29, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.08, 0.025, 8, 20]} />
        <meshStandardMaterial color={C.faience} emissive={C.faience} emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

// A rock shard drifting in the sky, like debris in the reference scene.
export function Shard({ color = C.stoneShade, ...props }) {
  const ref = useRef();
  const spin = useMemo(() => 0.1 + Math.random() * 0.25, []);
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.x += dt * spin;
      ref.current.rotation.y += dt * spin * 0.7;
    }
  });
  return (
    <mesh ref={ref} {...props}>
      <dodecahedronGeometry args={[0.35, 0]} />
      <meshStandardMaterial color={color} flatShading roughness={0.8} />
    </mesh>
  );
}

// The sun-disc portal: a glowing gold disc ringed by thin orbits.
export function SunPortal(props) {
  const rings = useRef();
  useFrame((_, dt) => {
    if (rings.current) rings.current.children.forEach((r, i) => (r.rotation.z += dt * (0.12 + i * 0.05) * (i % 2 ? -1 : 1)));
  });
  return (
    <group {...props}>
      {/* The disc itself is the page's call to action (HTML); the scene adds its orbits. */}
      <group ref={rings}>
        {[3.4, 4.1, 4.9].map((r, i) => (
          <mesh key={r} rotation={[0.15 * i, 0.2 * i, 0]}>
            <torusGeometry args={[r, 0.018, 6, 160, Math.PI * (1.4 + i * 0.25)]} />
            <meshBasicMaterial color={i === 1 ? C.faience : '#f3d58b'} toneMapped={false} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// A glowing path between two islands (quadratic curve as a thin tube).
export function Path({ from, to, lift = 1.2, color = C.faience }) {
  const geometry = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= lift;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    return new THREE.TubeGeometry(curve, 48, 0.015, 6, false);
  }, [from, to, lift]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color={color} transparent opacity={0.7} toneMapped={false} />
    </mesh>
  );
}
