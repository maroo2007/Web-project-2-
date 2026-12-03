import { useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Colossus, Explorer, Island, Obelisk, Path, Pyramid, Scarab, Shard, SunPortal } from './models.jsx';
import { Sky } from './Sky.jsx';

// Camera stations, one per landing section. The camera glides between them
// as the page scrolls (see journey.js for how scroll maps to a station).
export const STATIONS = [
  { pos: [0, 0.9, 9.5], look: [0, 0.6, 0] },
  { pos: [0, -14.2, 9], look: [0, -15.6, -2] },
  { pos: [0.4, -30.6, 8.5], look: [1.6, -31.6, -3] },
  { pos: [0, -46, 9.5], look: [0, -47.6, -4] },
  { pos: [0.6, -62.4, 8.5], look: [-1, -63.6, -3] },
  { pos: [0, -79.6, 7.5], look: [0, -79.8, -8] },
];

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const lookNow = new THREE.Vector3(...STATIONS[0].look);

function CameraRig({ journey, reducedMotion }) {
  const { camera, size } = useThree();
  useFrame((_, dt) => {
    // Narrow screens pull the camera back so the islands still fit beside the copy.
    const aspect = size.width / size.height;
    const back = aspect < 0.7 ? 7 : aspect < 1.1 ? 3.5 : 0;
    const { index, t } = journey.current;
    const a = STATIONS[index];
    const b = STATIONS[Math.min(index + 1, STATIONS.length - 1)];
    const e = t * t * (3 - 2 * t); // smoothstep between stations
    v1.fromArray(a.pos).lerp(v2.fromArray(b.pos), e);
    v1.z += back;
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 6);
    camera.position.lerp(v1, k);
    v1.fromArray(a.look).lerp(v2.fromArray(b.look), e);
    lookNow.lerp(v1, k);
    camera.lookAt(lookNow);
  });
  return null;
}

// Gentle bobbing for the floating pieces, disabled for reduced motion.
function Float({ children, speed = 0.6, amount = 0.18, offset = 0, reducedMotion, ...props }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current && !reducedMotion) ref.current.position.y = Math.sin(clock.elapsedTime * speed + offset) * amount;
  });
  return (
    <group {...props}>
      <group ref={ref}>{children}</group>
    </group>
  );
}

function Lighthouse(props) {
  return (
    <group {...props}>
      {[
        [1.1, 0.9, 0.9],
        [0.8, 0.8, 0.65],
        [0.55, 0.7, 0.45],
      ].reduce(
        (acc, [w, h, top]) => {
          acc.nodes.push(
            <mesh key={acc.y} position={[0, acc.y + h / 2, 0]}>
              <cylinderGeometry args={[top * 0.7, w * 0.7, h, acc.nodes.length === 0 ? 4 : 8]} />
              <meshStandardMaterial color="#f1e4c8" flatShading roughness={0.8} />
            </mesh>,
          );
          acc.y += h;
          return acc;
        },
        { y: 0, nodes: [] },
      ).nodes}
      <mesh position={[0, 2.55, 0]}>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshBasicMaterial color="#ffcf7a" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 2.6, 0]} color="#ffcf7a" intensity={6} distance={7} />
    </group>
  );
}

function Temple(props) {
  return (
    <group {...props}>
      {/* Pylon gateway */}
      {[-0.75, 0.75].map((x) => (
        <mesh key={x} position={[x, 0.85, -0.4]}>
          <boxGeometry args={[1, 1.7, 0.5]} />
          <meshStandardMaterial color="#c9a66b" flatShading roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 0.6, -0.4]}>
        <boxGeometry args={[0.5, 1.2, 0.35]} />
        <meshStandardMaterial color="#8c6a3a" flatShading />
      </mesh>
      {/* Colonnade */}
      {[-1.2, -0.6, 0, 0.6, 1.2].map((x) => (
        <mesh key={x} position={[x, 0.55, 0.55]}>
          <cylinderGeometry args={[0.13, 0.15, 1.1, 8]} />
          <meshStandardMaterial color="#f1e4c8" flatShading />
        </mesh>
      ))}
      <mesh position={[0, 1.15, 0.55]}>
        <boxGeometry args={[2.8, 0.14, 0.42]} />
        <meshStandardMaterial color="#2bb3a3" flatShading emissive="#17766c" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

function FaienceWorld(props) {
  const ref = useRef();
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.08;
  });
  return (
    <group {...props}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[2.6, 2]} />
        <meshStandardMaterial color="#2bb3a3" flatShading roughness={0.35} metalness={0.1} emissive="#0c4f49" emissiveIntensity={0.5} />
      </mesh>
      {[3.3, 3.9].map((r, i) => (
        <mesh key={r} rotation={[1.2 + i * 0.25, 0.3, 0]}>
          <torusGeometry args={[r, 0.02, 6, 140]} />
          <meshBasicMaterial color="#f3d58b" toneMapped={false} transparent opacity={0.75} />
        </mesh>
      ))}
    </group>
  );
}

function World({ reducedMotion }) {
  const f = (o) => ({ reducedMotion, offset: o });
  return (
    <>
      <Sky reducedMotion={reducedMotion} />

      {/* 0 · Hero: the explorer on the central island, a pyramid and an obelisk on either side */}
      <Float {...f(0)} position={[0, -3.1, 0]}>
        <Island radius={1.9} depth={2.6} seed={3}>
          <Explorer position={[0.2, 0, 0.3]} rotation={[0, -0.35, 0]} scale={1.25} />
          <Obelisk height={1.3} position={[-1.15, 0, -0.6]} />
        </Island>
      </Float>
      <Float {...f(1.4)} position={[-6.2, -1.7, -3.2]}>
        <Island radius={1.3} depth={1.9} seed={5}>
          <Pyramid size={0.9} />
        </Island>
      </Float>
      <Float {...f(2.2)} position={[6.2, -1.2, -3.4]}>
        <Island radius={1.2} depth={1.8} seed={8}>
          <Obelisk height={2} />
        </Island>
      </Float>
      <Float {...f(3)} position={[-3.4, -5.8, 1]}>
        <Island radius={0.7} depth={1} seed={11} />
      </Float>
      <Path from={[-1.8, -3.1, 0]} to={[-5, -1.8, -3]} lift={0.8} />
      <Path from={[1.8, -3.1, 0]} to={[5.1, -1.3, -3.2]} lift={0.8} />
      <Shard position={[-3.6, 2.6, -2]} />
      <Shard position={[3.8, 3.2, -4]} color="#702b26" />
      <Shard position={[6.5, -3.5, -1]} />

      {/* 1 · How it works: scan, solve, unlock */}
      <Float {...f(0.5)} position={[-4.8, -14.7, -3]}>
        <Island radius={1.4} depth={2} seed={13}>
          <Colossus scale={0.7} />
        </Island>
      </Float>
      <Float {...f(1.5)} position={[0, -13.9, -4.2]}>
        <Island radius={1.3} depth={2} seed={17}>
          <Scarab scale={1.1} position={[0, 0.25, 0]} />
        </Island>
      </Float>
      <Float {...f(2.5)} position={[4.8, -14.7, -3]}>
        <Island radius={1.4} depth={2} seed={19}>
          <Pyramid size={0.8} position={[-0.4, 0, 0]} />
          <Pyramid size={0.55} position={[0.55, 0, 0.3]} />
        </Island>
      </Float>
      <Path from={[-3.4, -14.7, -3]} to={[-1.2, -13.9, -4.2]} lift={0.6} />
      <Path from={[1.2, -13.9, -4.2]} to={[3.4, -14.7, -3]} lift={0.6} />
      <Shard position={[-7, -12, -5]} color="#702b26" />
      <Shard position={[6.8, -20.5, -3]} />

      {/* 2 · Live leaderboard: a faience world with gold orbits */}
      <Float {...f(0.8)} position={[3.6, -31.8, -6]} amount={0.3}>
        <FaienceWorld />
      </Float>
      <Float {...f(1.9)} position={[6.4, -34.5, -1.5]}>
        <Island radius={0.8} depth={1.2} seed={23}>
          <Explorer scale={0.6} rotation={[0, -1, 0]} />
        </Island>
      </Float>
      <Shard position={[-6, -28, -4]} />
      <Shard position={[-3.5, -36.5, -2]} color="#702b26" />

      {/* 3 · Museums on the platform */}
      <Float {...f(0.2)} position={[-5.4, -49.4, -4]}>
        <Island radius={1.5} depth={2.2} seed={29}>
          <Pyramid size={0.9} position={[-0.4, 0, -0.2]} />
          <Pyramid size={0.6} position={[0.6, 0, 0.3]} />
        </Island>
      </Float>
      <Float {...f(1.2)} position={[0, -49.2, -6]}>
        <Island radius={1.4} depth={2.2} seed={31}>
          <Lighthouse scale={0.85} />
        </Island>
      </Float>
      <Float {...f(2.2)} position={[5.4, -49.4, -4]}>
        <Island radius={1.5} depth={2.2} seed={37}>
          <Colossus scale={0.45} position={[-0.5, 0, 0]} />
          <Colossus scale={0.45} position={[0.5, 0, 0]} />
        </Island>
      </Float>

      {/* 4 · For museums: the temple where curators work */}
      <Float {...f(0.7)} position={[-3.8, -64.4, -3.5]}>
        <Island radius={2} depth={2.8} seed={41}>
          <Temple scale={0.9} />
        </Island>
      </Float>
      <Shard position={[4.5, -60, -5]} />
      <Shard position={[6.5, -67, -2]} color="#702b26" />

      {/* 5 · The sun-disc portal */}
      <SunPortal position={[0, -79.8, -9]} />
      <Float {...f(1)} position={[-5.4, -82.6, -3]}>
        <Island radius={1.1} depth={1.6} seed={43}>
          <Explorer scale={0.7} rotation={[0, 0.8, 0]} />
        </Island>
      </Float>
    </>
  );
}

export default function JourneyScene({ journey, reducedMotion, onReady }) {
  return (
    <Canvas
      className="journey-canvas"
      dpr={[1, 1.6]}
      camera={{ position: STATIONS[0].pos, fov: 50, near: 0.1, far: 200 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor('#06102a');
        onReady?.();
      }}
      aria-hidden="true"
    >
      <fog attach="fog" args={['#06102a', 16, 42]} />
      <ambientLight intensity={0.55} color="#9fb3e6" />
      <directionalLight position={[-6, 10, 6]} intensity={1.7} color="#ffe2a8" />
      <directionalLight position={[8, -4, -4]} intensity={0.7} color="#2bb3a3" />
      <hemisphereLight args={['#e3b85c', '#081633', 0.35]} />
      <CameraRig journey={journey} reducedMotion={reducedMotion} />
      <World reducedMotion={reducedMotion} />
    </Canvas>
  );
}
