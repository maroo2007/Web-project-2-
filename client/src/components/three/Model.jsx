import { useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

// Third-party low-poly models (credits in README and the page footer).
export const MODELS = {
  astronaut: '/models/astronaut.glb',
  anubis: '/models/anubis.glb',
  pyramid: '/models/pyramid.glb',
  pyramids: '/models/pyramids.glb',
  stepPyramid: '/models/step-pyramid.glb',
  camel: '/models/camel.glb',
  palm: '/models/palm.glb',
  floatingCity: '/models/floating-city.glb',
  islandA: '/models/island-a.glb',
  islandB: '/models/island-b.glb',
  rocks: '/models/rocks.glb',
  lotus: '/models/lotus.glb',
};
Object.values(MODELS).forEach((url) => useGLTF.preload(url));

// Repaint a model in the MuseQuest palette by the hue of each original material:
// grass becomes faience, earth becomes sandstone, greys become sand or dark stone.
const PALETTE = { faience: '#27a596', sandstone: '#b0844c', stone: '#5c4630', sand: '#e6d3a6' };
function toWorld(material) {
  const m = material.clone();
  if (!m.color) return m;
  const hsl = {};
  m.color.getHSL(hsl);
  const hue = hsl.h * 360;
  if (hsl.s > 0.18 && hue > 65 && hue < 175) m.color.set(PALETTE.faience);
  else if (hsl.s > 0.18 && hue >= 10 && hue <= 50) m.color.set(hsl.l > 0.55 ? PALETTE.sand : PALETTE.sandstone);
  else if (hsl.s <= 0.18) m.color.set(hsl.l > 0.5 ? PALETTE.sand : PALETTE.stone);
  m.flatShading = true;
  m.needsUpdate = true;
  return m;
}

// Scales a model so its height (or width) matches `size` and stands its base on y = 0.
function normalize(object, size, fit) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const dims = box.getSize(new THREE.Vector3());
  const s = size / (fit === 'width' ? Math.max(dims.x, dims.z) : dims.y || 1);
  object.scale.multiplyScalar(s);
  object.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(object);
  const c = b2.getCenter(new THREE.Vector3());
  object.position.x -= c.x;
  object.position.z -= c.z;
  object.position.y -= b2.min.y;
  return b2.getSize(new THREE.Vector3());
}

export function Model({ url, size = 1, fit = 'height', recolor = false, ...props }) {
  const { scene } = useGLTF(url);
  const object = useMemo(() => {
    const root = new THREE.Group();
    const inner = scene.clone(true);
    inner.traverse((o) => {
      if (o.isMesh) o.material = recolor ? toWorld(o.material) : o.material.clone();
    });
    root.add(inner);
    normalize(inner, size, fit);
    return root;
  }, [scene, size, fit, recolor]);
  return <primitive object={object} {...props} />;
}

// A floating rock island (model) with things standing on its top surface.
export function SkyIsland({ variant = 'a', width = 3, children, ...props }) {
  const { scene } = useGLTF(variant === 'a' ? MODELS.islandA : MODELS.islandB);
  const { object, top } = useMemo(() => {
    const root = new THREE.Group();
    const inner = scene.clone(true);
    inner.traverse((o) => {
      if (o.isMesh) o.material = toWorld(o.material);
    });
    root.add(inner);
    const dims = normalize(inner, width, 'width');
    // Hang the island below its top so children sit on y = 0.
    inner.position.y -= dims.y;
    return { object: root, top: 0 };
  }, [scene, width]);
  return (
    <group {...props}>
      <primitive object={object} />
      <group position={[0, top - 0.02, 0]}>{children}</group>
    </group>
  );
}

// The explorer: an animated astronaut who waves when the journey opens, then idles.
export function Explorer({ size = 1.6, wave = true, ...props }) {
  const group = useRef();
  const { scene, animations } = useGLTF(MODELS.astronaut);
  const object = useMemo(() => {
    const c = cloneSkinned(scene);
    const root = new THREE.Group();
    root.add(c);
    normalize(c, size, 'height');
    return root;
  }, [scene, size]);
  const { actions } = useAnimations(animations, group);

  useEffect(() => {
    const idle = actions['CharacterArmature|Idle'];
    const hello = actions['CharacterArmature|Wave'];
    if (!idle) return undefined;
    if (!wave || !hello) {
      idle.reset().fadeIn(0.4).play();
      return () => idle.fadeOut(0.3);
    }
    hello.reset().setLoop(THREE.LoopRepeat, 2).play();
    hello.clampWhenFinished = true;
    const mixer = hello.getMixer();
    const toIdle = (e) => {
      if (e.action !== hello) return;
      idle.reset().play();
      hello.crossFadeTo(idle, 0.5, false);
    };
    mixer.addEventListener('finished', toIdle);
    return () => mixer.removeEventListener('finished', toIdle);
  }, [actions, wave]);

  return (
    <group ref={group} {...props}>
      <primitive object={object} />
    </group>
  );
}
