import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// A five-pointed star sprite, the star painted on Egyptian tomb ceilings.
function starTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? size * 0.46 : size * 0.18;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function dotTexture() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function scatter(count, spread, yRange, seed) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = (rand() - 0.5) * spread;
    arr[i * 3 + 1] = yRange[0] + rand() * (yRange[1] - yRange[0]);
    arr[i * 3 + 2] = -6 - rand() * spread * 0.6;
  }
  return arr;
}

const GOLD_GLOW = new THREE.Color('#e3b85c').multiplyScalar(1.6);

export function Sky({ reducedMotion }) {
  const gold = useRef();
  const textures = useMemo(() => ({ star: starTexture(), dot: dotTexture() }), []);
  const goldStars = useMemo(() => scatter(260, 70, [-95, 18], 7), []);
  const dust = useMemo(() => scatter(900, 90, [-100, 22], 13), []);
  const glows = useMemo(() => scatter(14, 60, [-90, 10], 29), []);

  useFrame(({ clock }) => {
    if (!reducedMotion && gold.current) gold.current.material.opacity = 0.75 + Math.sin(clock.elapsedTime * 1.3) * 0.15;
  });

  return (
    <group>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dust, 3]} />
        </bufferGeometry>
        <pointsMaterial map={textures.dot} size={0.16} color="#c4cde3" transparent opacity={0.8} depthWrite={false} sizeAttenuation />
      </points>
      <points ref={gold}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[goldStars, 3]} />
        </bufferGeometry>
        <pointsMaterial map={textures.star} size={0.55} color={GOLD_GLOW} transparent opacity={0.85} depthWrite={false} sizeAttenuation toneMapped={false} />
      </points>
      {/* Soft faience and gold glows, the dust clouds of the night sky */}
      {Array.from({ length: glows.length / 3 }, (_, i) => (
        <sprite key={i} position={[glows[i * 3], glows[i * 3 + 1], glows[i * 3 + 2] - 10]} scale={[14, 14, 1]}>
          <spriteMaterial map={textures.dot} color={i % 3 ? '#1d3a75' : '#17766c'} transparent opacity={0.35} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}
