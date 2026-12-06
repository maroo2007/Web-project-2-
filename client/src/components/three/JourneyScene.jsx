import { Suspense, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Explorer, Model, MODELS, SkyIsland } from './Model.jsx';
import { Comets, FaienceWorld, LightPath, Pharos, SunGate } from './effects.jsx';
import { Sky } from './Sky.jsx';

// Camera stations, one per landing section. The camera glides between them
// as the page scrolls (see journey.js for how scroll maps to a station).
export const STATIONS = [
  { pos: [0, 0.9, 9.5], look: [0, 0.6, 0] },
  { pos: [0, -14.2, 9.5], look: [0, -15.4, -2] },
  { pos: [0.4, -30.6, 8.5], look: [1.6, -31.6, -3] },
  { pos: [0, -46, 10], look: [0, -47.8, -4] },
  { pos: [1.2, -62.2, 8.5], look: [-1.4, -63.4, -3] },
  { pos: [0, -79.8, 1.5], look: [0, -79.8, -9] },
];

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const lookNow = new THREE.Vector3(...STATIONS[0].look);

function CameraRig({ journey, reducedMotion }) {
  const { camera, size, pointer } = useThree();
  const sway = useRef(new THREE.Vector2());
  useFrame(({ clock }, dt) => {
    // The page says "go" once the loader has faded; the flight is timed from that frame.
    if (journey.current.go && !journey.current.introAt) journey.current.introAt = clock.elapsedTime || 0.001;
    const { index, t } = journey.current;
    const a = STATIONS[index];
    const b = STATIONS[Math.min(index + 1, STATIONS.length - 1)];
    const e = t * t * (3 - 2 * t); // smoothstep between stations
    // Narrow screens pull the camera back so the islands still fit beside the copy.
    const aspect = size.width / size.height;
    const back = aspect < 0.7 ? 7 : aspect < 1.1 ? 3.5 : 0;
    // Opening flight: the camera drops in from high above the first island.
    const start = journey.current.introAt;
    const intro = reducedMotion ? 1 : start ? Math.min(1, (clock.elapsedTime - start) / 2.6) : 0;
    const drop = (1 - intro) ** 3 * 10;

    v1.fromArray(a.pos).lerp(v2.fromArray(b.pos), e);
    v1.z += back + drop * 0.5;
    v1.y += drop;
    // The camera leans gently toward the pointer, like looking around the scene.
    if (!reducedMotion) {
      sway.current.lerp(pointer, 1 - Math.exp(-dt * 2.5));
      v1.x += sway.current.x * 0.9;
      v1.y += sway.current.y * 0.45;
    }
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
    camera.position.lerp(v1, k);
    v1.fromArray(a.look).lerp(v2.fromArray(b.look), e);
    lookNow.lerp(v1, k);
    camera.lookAt(lookNow);
  });
  return null;
}

// Islands rise into place when the journey opens, then keep bobbing slowly.
function Float({ children, speed = 0.6, amount = 0.18, offset = 0, delay = 0, spin = 0.05, journey, reducedMotion, ...props }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const time = clock.elapsedTime;
    let rise = 1;
    if (!reducedMotion) {
      const start = journey.current.introAt;
      rise = start ? Math.min(1, Math.max(0, (time - start - delay) / 1.7)) : 0;
    }
    const x = rise - 1;
    const back = 1 + 2.4 * x ** 3 + 1.4 * x ** 2; // ease-out-back
    g.position.y = (reducedMotion ? 0 : Math.sin(time * speed + offset) * amount) - (1 - back) * 7;
    g.scale.setScalar(Math.max(0.001, 0.3 + 0.7 * back));
    g.rotation.y = (reducedMotion ? 0 : Math.sin(time * 0.15 + offset) * spin) + (1 - rise) * 1.6;
  });
  return (
    <group {...props}>
      <group ref={ref}>{children}</group>
    </group>
  );
}

function World({ journey, reducedMotion }) {
  const f = (offset, delay = 0) => ({ journey, reducedMotion, offset, delay });
  const rm = { reducedMotion };
  return (
    <>
      <Sky reducedMotion={reducedMotion} />
      <Comets count={3} reducedMotion={reducedMotion} />
      <Sparkles count={240} scale={[34, 100, 22]} position={[0, -40, -6]} size={2.6} speed={reducedMotion ? 0 : 0.25} opacity={0.85} color="#f3d58b" />

      {/* 0 · Hero: the explorer on the central island, a pyramid and Anubis on either side */}
      <Float {...f(0, 0.15)} position={[0, -3.1, 0]}>
        <SkyIsland variant="a" width={4.6}>
          <Explorer size={2.1} position={[0.5, 0, 0.9]} rotation={[0, -0.2, 0]} />
          <Model url={MODELS.palm} size={2.3} position={[-1.5, 0, -0.9]} />
          <Model url={MODELS.lotus} size={0.45} position={[1.3, 0, 0.7]} />
        </SkyIsland>
      </Float>
      <Float {...f(1.4, 0.35)} position={[-6.2, -1.6, -3.4]}>
        <SkyIsland variant="b" width={3.2}>
          <Model url={MODELS.pyramid} size={1.5} rotation={[0, 0.6, 0]} />
        </SkyIsland>
      </Float>
      <Float {...f(2.2, 0.5)} position={[6.2, -1.1, -3.6]}>
        <SkyIsland variant="a" width={2.8}>
          <Model url={MODELS.anubis} size={2.3} rotation={[0, -0.5, 0]} />
        </SkyIsland>
      </Float>
      <Float {...f(3, 0.65)} position={[-3.4, -6, 1]}>
        <SkyIsland variant="b" width={1.5}>
          <Model url={MODELS.palm} size={1.2} />
        </SkyIsland>
      </Float>
      <LightPath from={[-2.1, -3.1, 0]} to={[-4.9, -1.6, -3.2]} lift={0.8} {...rm} />
      <LightPath from={[2.1, -3.1, 0]} to={[5, -1.1, -3.4]} lift={0.8} offset={0.5} {...rm} />
      <Float {...f(4, 0.8)} position={[7.4, 2.4, -5]} amount={0.4}>
        <Model url={MODELS.rocks} size={0.7} recolor />
      </Float>
      <Float {...f(5, 0.9)} position={[-7, 3.6, -4]} amount={0.4}>
        <Model url={MODELS.rocks} size={0.5} recolor rotation={[0.6, 1, 0]} />
      </Float>

      {/* 1 · How it works: scan (Anubis), solve (step pyramid), unlock (pyramid gate) */}
      <Float {...f(0.5)} position={[-5, -14.6, -3]}>
        <SkyIsland variant="a" width={3}>
          <Model url={MODELS.anubis} size={2} />
        </SkyIsland>
      </Float>
      <Float {...f(1.5)} position={[0, -13.8, -4.2]}>
        <SkyIsland variant="b" width={3.2}>
          <Model url={MODELS.stepPyramid} size={1.3} />
        </SkyIsland>
      </Float>
      <Float {...f(2.5)} position={[5, -14.6, -3]}>
        <SkyIsland variant="a" width={3}>
          <Model url={MODELS.pyramid} size={1.5} rotation={[0, -0.7, 0]} />
        </SkyIsland>
      </Float>
      <LightPath from={[-3.6, -14.6, -3]} to={[-1.4, -13.8, -4.2]} lift={0.6} {...rm} />
      <LightPath from={[1.4, -13.8, -4.2]} to={[3.6, -14.6, -3]} lift={0.6} offset={0.5} {...rm} />
      <Float {...f(6)} position={[-7.5, -11.5, -6]} amount={0.4}>
        <Model url={MODELS.rocks} size={0.6} recolor />
      </Float>

      {/* 2 · Live leaderboard: a faience world with gold orbits and moons */}
      <Float {...f(0.8)} position={[5.4, -31.8, -6]} amount={0.3}>
        <FaienceWorld {...rm} />
      </Float>
      <Float {...f(1.9)} position={[7.2, -35, -1.5]}>
        <SkyIsland variant="b" width={1.8}>
          <Explorer size={1} wave={false} rotation={[0, -1.1, 0]} />
        </SkyIsland>
      </Float>

      {/* 3 · Museums on the platform: Nile Valley, Pharos, Nubian Heritage */}
      <Float {...f(0.2)} position={[-5.6, -49.4, -4]}>
        <SkyIsland variant="a" width={3.4}>
          <Model url={MODELS.pyramids} size={3} fit="width" />
        </SkyIsland>
      </Float>
      {/* Order matches the museum list under the islands: Nile Valley, Nubian Heritage, Pharos */}
      <Float {...f(1.2)} position={[0, -49.6, -6]}>
        <SkyIsland variant="a" width={3.2}>
          <Model url={MODELS.camel} size={1.1} position={[-0.6, 0, 0.3]} rotation={[0, 0.9, 0]} />
          <Model url={MODELS.palm} size={1.8} position={[0.8, 0, -0.4]} />
        </SkyIsland>
      </Float>
      <Float {...f(2.2)} position={[5.6, -50, -4]}>
        <SkyIsland variant="b" width={3}>
          <Pharos scale={1} {...rm} />
        </SkyIsland>
      </Float>
      <LightPath from={[-3.9, -49.4, -4]} to={[-1.5, -49.6, -6]} lift={0.7} {...rm} />
      <LightPath from={[1.5, -49.6, -6]} to={[4.1, -50, -4]} lift={0.7} offset={0.5} {...rm} />

      {/* 4 · For museums: the floating city where curators work */}
      <Float {...f(0.7)} position={[-5.4, -66.4, -4.5]} amount={0.25}>
        <Model url={MODELS.floatingCity} size={5.6} recolor />
      </Float>
      <Float {...f(2)} position={[3.5, -60, -6]} amount={0.4}>
        <Model url={MODELS.rocks} size={0.8} recolor />
      </Float>

      {/* 5 · The sun-disc gate the camera flies through */}
      <SunGate position={[0, -79.8, -9]} {...rm} />
      <Sparkles count={90} scale={[9, 9, 3]} position={[0, -79.8, -9.5]} size={3.5} speed={reducedMotion ? 0 : 0.6} color="#f3d58b" />
      <Float {...f(1)} position={[-5.6, -83, -3]}>
        <SkyIsland variant="b" width={2.2}>
          <Explorer size={1.2} wave={false} rotation={[0, 0.8, 0]} />
        </SkyIsland>
      </Float>
    </>
  );
}

// Rendered inside Suspense: fires once every model has loaded.
function Ready({ onReady }) {
  const done = useRef(false);
  useFrame(() => {
    if (!done.current) {
      done.current = true;
      onReady?.();
    }
  });
  return null;
}

export default function JourneyScene({ journey, reducedMotion, onReady }) {
  return (
    <Canvas
      className="journey-canvas"
      dpr={[1, 1.6]}
      camera={{ position: STATIONS[0].pos, fov: 50, near: 0.1, far: 200 }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => gl.setClearColor('#06102a')}
      aria-hidden="true"
    >
      <fog attach="fog" args={['#06102a', 18, 46]} />
      <ambientLight intensity={0.7} color="#a9bbe8" />
      <directionalLight position={[-6, 10, 6]} intensity={2} color="#ffe2a8" />
      <directionalLight position={[8, -4, -4]} intensity={0.8} color="#2bb3a3" />
      {/* Faience rim light from behind so the island hulls read against the night */}
      <directionalLight position={[0, 2, -12]} intensity={1.4} color="#6fdccf" />
      <hemisphereLight args={['#e3b85c', '#081633', 0.45]} />
      <CameraRig journey={journey} reducedMotion={reducedMotion} />
      <Suspense fallback={null}>
        <World journey={journey} reducedMotion={reducedMotion} />
        <Ready onReady={onReady} />
      </Suspense>
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.85} />
        <Vignette eskil={false} offset={0.25} darkness={0.7} />
      </EffectComposer>
    </Canvas>
  );
}
