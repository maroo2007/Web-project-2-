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

/** Low-poly models come in wildly different units; normalise them here. */
export function Model({ url, height, position = [0, 0, 0], rotation = [0, 0, 0], paint, castShadow = true }: Props) {
  const { scene } = useGLTF(url);
  const obj = useMemo(() => {
    const root = scene.clone(true);
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      if (!paint) return;
      const swap = (m: THREE.Material) => {
        const spec = paint[m.name] ?? paint['*'];
        if (!spec) return m;
        return new THREE.MeshStandardMaterial({ flatShading: true, ...spec });
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const s = height / (size.y || 1);
    root.scale.setScalar(s);
    const box2 = new THREE.Box3().setFromObject(root);
    const c = box2.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -box2.min.y, -c.z);
    const holder = new THREE.Group();
    holder.add(root);
    return holder;
  }, [scene, height, paint, castShadow]);

  return <primitive object={obj} position={position} rotation={rotation} />;
}

export const MODELS = {
  anubis: '/models/anubis.glb',
  pyramids: '/models/pyramids.glb',
  pyramid: '/models/pyramid.glb',
  stepPyramid: '/models/step-pyramid.glb',
  palm: '/models/palm.glb',
  rocks: '/models/rocks.glb',
  camel: '/models/camel.glb',
};

export function preloadModels() {
  Object.values(MODELS).forEach((u) => useGLTF.preload(u));
}
