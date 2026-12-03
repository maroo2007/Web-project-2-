import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

type Paint = Record<string, THREE.MeshStandardMaterialParameters>;

interface Props {
  url: string;
  /** Target height in world units; the model is scaled to it and stood on y = 0. */
  height: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** Material overrides by material name; '*' applies to every material. */
  paint?: Paint;
  castShadow?: boolean;
}

/** Scans come in different units; normalise them here and give them a stone material. */
export function Model({ url, height, position = [0, 0, 0], rotation = [0, 0, 0], paint, castShadow = true }: Props) {
  const { scene } = useGLTF(url);
  const obj = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      // scans can contain zero-area triangles whose normals come out NaN; one NaN pixel
      // spreads to the whole frame through the bloom pass, so replace them
      const n = mesh.geometry.getAttribute('normal');
      if (n) {
        const geo = mesh.geometry.clone();
        const nn = geo.getAttribute('normal') as THREE.BufferAttribute;
        const probe = new THREE.Vector3();
        let bad = false;
        for (let i = 0; i < nn.count && !bad; i++) {
          probe.fromBufferAttribute(nn, i);
          // zero-length normals (common in quantized scans) also turn into NaN in the shader
          if (!Number.isFinite(probe.x + probe.y + probe.z) || probe.lengthSq() < 1e-12) bad = true;
        }
        if (bad) {
          const fixed = new Float32Array(nn.count * 3);
          const v = new THREE.Vector3();
          for (let i = 0; i < nn.count; i++) {
            v.fromBufferAttribute(nn, i);
            if (!Number.isFinite(v.x + v.y + v.z) || v.lengthSq() < 1e-12) v.set(0, 1, 0);
            v.normalize();
            fixed.set([v.x, v.y, v.z], i * 3);
          }
          geo.setAttribute('normal', new THREE.BufferAttribute(fixed, 3));
          mesh.geometry = geo;
        }
      }
      if (!paint) return;
      const swap = (m: THREE.Material) => {
        const spec = paint[m.name] ?? paint['*'];
        return spec ? new THREE.MeshStandardMaterial(spec) : m;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    root.scale.setScalar(height / (size.y || 1));
    const box2 = new THREE.Box3().setFromObject(root);
    const c = box2.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -box2.min.y, -c.z);
    const holder = new THREE.Group();
    holder.add(root);
    return holder;
  }, [scene, height, paint, castShadow]);

  return <primitive object={obj} position={position} rotation={rotation} />;
}

/** Photogrammetry scans of real sculpture from Wikimedia Commons (see models/hq/CREDITS.md). */
export const MODELS = {
  thutmose: '/models/hq/pharaoh-seated.glb',
  ramesses: '/models/hq/ramesses-seated.glb',
  sekhmet: '/models/hq/sekhmet.glb',
  khonsu: '/models/hq/khonsu.glb',
  royalHead: '/models/hq/pharaoh-head.glb',
};

export function preloadModels() {
  Object.values(MODELS).forEach((u) => useGLTF.preload(u));
}
