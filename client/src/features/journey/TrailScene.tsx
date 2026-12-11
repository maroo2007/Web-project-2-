import {
  memo,
  Suspense,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  useProgress,
  useTexture,
} from "@react-three/drei";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";
import { Model, MODELS, preloadModels } from "./Model";
import {
  cairoMap,
  obeliskShaft,
  papyrusSheet,
  riddleSheet,
  sealFace,
  TRAIL_STOPS,
} from "./surfaces";
import { DROP_AT, storyAt } from "./story";
import { SCENE_READY } from "../../lib/intro";

/**
 * "How a visit works" as a papyrus on a table. Scrolling first unrolls it, then an ink
 * line walks the trail written on it. At each stop something rises off the sheet like a
 * pop-up book: the map, the riddle, the obelisk it describes, the statue, the badge.
 */

const GOLD = "#d9a748";
const BEATS = TRAIL_STOPS.length;

// the papyrus in its own frame: lying flat, x across, z toward the viewer
const SHEET_W = 7.2;
const SHEET_D = 3.4;
const ROLL_R = 0.29; // roller radius the geometry is built at

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
// overshoots slightly, then comes back: the pop of a pop-up page
const easeOutBack = (u: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
};
const damp = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * Math.min(dt, 0.05)));

const stopPoint = (i: number) =>
  new THREE.Vector3(
    (TRAIL_STOPS[i].u - 0.5) * SHEET_W,
    0.02,
    (TRAIL_STOPS[i].v - 0.5) * SHEET_D,
  );

/** The trail's path across the sheet and where each stop falls along it (0..1 by length). */
function useTrail() {
  return useMemo(() => {
    const pts = TRAIL_STOPS.map((_, i) => stopPoint(i));
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.5);
    const at = pts.map((p) => {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i <= 500; i++) {
        const d = curve.getPointAt(i / 500).distanceToSquared(p);
        if (d < bestD) {
          bestD = d;
          best = i / 500;
        }
      }
      return best;
    });
    return { curve, at };
  }, []);
}

/** A soft round shadow drawn once on a canvas, laid under each object. */
function useSoftShadow() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(70,45,20,0.42)");
    grad.addColorStop(0.55, "rgba(70,45,20,0.16)");
    grad.addColorStop(1, "rgba(70,45,20,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

interface Story {
  drop: number; // 0 out of sight above, 1 landed on the table (runs on the clock, not the scroll)
  open: number; // 0 rolled up, 1 fully open
  line: number; // how much of the trail is inked, 0..1 along its length
  pops: number[]; // per stop, how far its object has risen, 0..1
}

/** Turns the scroll into the story's state, eased so a fast flick still reads as a smooth stroke. */
function Director({
  progress,
  story,
  at,
}: {
  progress: MotionValue<number>;
  story: React.MutableRefObject<Story>;
  at: number[];
}) {
  useFrame((_, dt) => {
    const p = THREE.MathUtils.clamp(progress.get(), 0, 1);
    const { open, t, beat } = storyAt(p);
    const st = story.current;
    const step = Math.min(dt, 0.05);
    // the drop plays on its own clock once the visitor starts scrolling, and reverses at the top
    st.drop = clamp01(st.drop + (p > DROP_AT ? step / 1.3 : -step / 0.7));
    st.open = damp(st.open, st.drop >= 1 ? open : 0, 9, dt);
    // the ink moves with every bit of scrolling: stop i at t = i, then on toward the next
    const i = Math.min(BEATS - 1, Math.floor(t));
    const target =
      st.open < 0.97
        ? 0
        : i >= BEATS - 1
          ? 1
          : THREE.MathUtils.lerp(at[i], at[i + 1], t - i);
    st.line = damp(st.line, target, 10, dt);
    for (let k = 0; k < BEATS; k++) {
      const up = st.open > 0.97 && k === beat && st.line >= at[k] - 0.01;
      st.pops[k] = damp(st.pops[k], up ? 1 : 0, up ? 2.1 : 5, dt);
    }
  });
  return null;
}

// the landing: falls with gravity, hits the table, one small bounce
const landing = (u: number) => {
  if (u < 0.62) return 1 - (u / 0.62) ** 2;
  const b = (u - 0.62) / 0.38;
  return 0.12 * Math.sin(b * Math.PI) * (1 - b);
};

/** The sheet, its two rollers and the trail inked on it. The sheet widens as it unrolls, its drawing revealed from the middle out. */
function Papyrus({
  story,
  curve,
  at,
}: {
  story: React.MutableRefObject<Story>;
  curve: THREE.CatmullRomCurve3;
  at: number[];
}) {
  const sheet = useMemo(papyrusSheet, []);
  const root = useRef<THREE.Group>(null);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const pen = useRef<THREE.Mesh>(null);
  const marks = useRef<(THREE.Mesh | null)[]>([]);
  const paperMesh = useRef<THREE.Mesh>(null);
  const trail = useRef<THREE.Group>(null);
  // the sheet's own copy of the drawing, so revealing it does not touch the rollers' wrap
  const paperTex = useMemo(() => {
    const t = sheet.clone();
    t.needsUpdate = true;
    return t;
  }, [sheet]);

  // the paper is not quite flat: a gentle ripple across it
  const paper = useMemo(() => {
    const geo = new THREE.PlaneGeometry(SHEET_W, SHEET_D, 72, 18);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, 0.016 * Math.sin(x * 2.1) + 0.01 * Math.sin(z * 3.3 + x));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
  const tube = useMemo(
    () => new THREE.TubeGeometry(curve, 480, 0.026, 8, false),
    [curve],
  );
  const tubeIndex = tube.index!.count;

  const mats = useMemo(
    () => ({
      paper: new THREE.MeshStandardMaterial({
        map: paperTex,
        roughness: 0.92,
        side: THREE.DoubleSide,
      }),
      ink: new THREE.MeshStandardMaterial({ color: "#7d2a12", roughness: 0.5 }),
      off: new THREE.MeshStandardMaterial({ color: "#a8875a", roughness: 0.8 }),
      on: new THREE.MeshStandardMaterial({
        color: "#7d2a12",
        emissive: "#c2410c",
        emissiveIntensity: 0.35,
        roughness: 0.5,
      }),
    }),
    [paperTex],
  );
  const stops = useMemo(() => TRAIL_STOPS.map((_, i) => stopPoint(i)), []);
  const tip = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const st = story.current;
    // the rolled scroll falls in from above, turning as it comes, and settles square to the viewer
    if (root.current) {
      root.current.visible = st.drop > 0.001;
      const u = st.drop;
      root.current.position.y = landing(u) * 6.5;
      root.current.rotation.set(
        0.35 * (1 - smooth(u)),
        (1 - smooth(u)) * Math.PI * 2.5,
        0.18 * Math.sin(u * 9) * (1 - u),
      );
    }
    const half = 0.12 + (SHEET_W / 2 - 0.12) * st.open;
    // reveal rather than stretch: the sheet widens and shows the matching middle part of its
    // drawing (no clipping planes, so its shader is built in the background like the others)
    const w = (2 * half) / SHEET_W;
    if (paperMesh.current) paperMesh.current.scale.x = w;
    paperTex.repeat.x = w;
    paperTex.offset.x = (1 - w) / 2;
    if (trail.current) trail.current.visible = st.open > 0.97;
    // the rollers carry the paper not yet read: fatter while closed, and they roll as they travel
    const r = 0.13 + 0.16 * (1 - st.open);
    const sides: [THREE.Group | null, number][] = [
      [left.current, -1],
      [right.current, 1],
    ];
    for (const [g, side] of sides) {
      if (!g) continue;
      g.position.set(side * (half + r * 0.55), r, 0);
      g.scale.set(r / ROLL_R, r / ROLL_R, 1);
      g.rotation.z = -(side * half) / r;
    }
    tube.setDrawRange(0, Math.floor((tubeIndex * st.line) / 6) * 6);
    if (pen.current) {
      pen.current.visible =
        st.line > 0.003 && st.line < 0.997 && st.open > 0.97;
      curve.getPointAt(Math.min(1, st.line), tip);
      pen.current.position.set(tip.x, 0.07, tip.z);
    }
    marks.current.forEach((m, i) => {
      if (m)
        m.material =
          st.open > 0.97 && st.line >= at[i] - 0.006 ? mats.on : mats.off;
    });
  });

  return (
    <group ref={root}>
      <mesh ref={paperMesh} geometry={paper} material={mats.paper} />
      <group ref={trail} visible={false}>
        <mesh geometry={tube} material={mats.ink} />
        {stops.map((p, i) => (
          <mesh
            key={i}
            ref={(m) => {
              marks.current[i] = m;
            }}
            position={[p.x, 0.035, p.z]}
            material={mats.off}
          >
            <cylinderGeometry
              args={[
                TRAIL_STOPS[i].small ? 0.06 : 0.1,
                TRAIL_STOPS[i].small ? 0.06 : 0.1,
                0.03,
                28,
              ]}
            />
          </mesh>
        ))}
      </group>
      {/* never shown: puts the "reached" material in the scene so it is compiled up front, not mid-scroll */}
      <mesh visible={false} material={mats.on} position={[0, -1, 0]}>
        <boxGeometry args={[0.01, 0.01, 0.01]} />
      </mesh>
      <mesh ref={pen} visible={false}>
        <sphereGeometry args={[0.055, 16, 12]} />
        <meshStandardMaterial
          color="#ffb066"
          emissive="#ff7a12"
          emissiveIntensity={2}
        />
      </mesh>
      {[left, right].map((ref, k) => (
        <group key={k} ref={ref}>
          {/* the wound paper, then the wooden rod with turned knobs at each end (axis along z) */}
          <mesh rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[ROLL_R, ROLL_R, SHEET_D * 0.99, 40, 1]} />
            <meshStandardMaterial map={sheet} color="#efdcb4" roughness={0.9} />
          </mesh>
          {[-1, 1].map((e) => (
            <mesh
              key={e}
              position={[0, 0, e * (SHEET_D / 2 + 0.13)]}
              rotation-x={Math.PI / 2}
            >
              <cylinderGeometry
                args={[ROLL_R * 0.55, ROLL_R * 0.7, 0.28, 24]}
              />
              <meshStandardMaterial color="#6b4528" roughness={0.5} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * One object standing on a stop. It rises out of the sheet, spinning and growing until it
 * stands full size, and sinks back the same way when the trail moves on.
 */
function Pop({
  index,
  story,
  children,
  height,
  lift = 0,
  turn = 0,
}: {
  index: number;
  story: React.MutableRefObject<Story>;
  children: ReactNode;
  /** the object's own height, so every pop-up stands about the same size */
  height: number;
  /** how far to raise the object so its base sits on the sheet */
  lift?: number;
  /** spin speed for round objects once standing; others sway */
  turn?: number;
}) {
  const rise = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const shadowTex = useSoftShadow();
  const p = stopPoint(index);
  const k = 1.5 / height;
  useFrame(({ clock }) => {
    const v = clamp01(story.current.pops[index]);
    const g = rise.current;
    if (!g) return;
    g.visible = v > 0.01;
    if (shadow.current) {
      shadow.current.visible = g.visible;
      (shadow.current.material as THREE.MeshBasicMaterial).opacity = smooth(v);
    }
    if (!g.visible) return;
    const e = easeOutBack(v);
    // from below the sheet (hidden under the paper) up to standing on it
    g.position.y = (e - 1) * 1.7;
    g.scale.setScalar(k * (0.25 + 0.75 * e));
    // one and a half turns on the way up, unwinding as it settles
    const idle = turn
      ? clock.elapsedTime * turn
      : Math.sin(clock.elapsedTime * 0.6) * 0.28;
    g.rotation.y = idle + (1 - smooth(v)) * Math.PI * 3;
  });
  return (
    <group position={[p.x, 0.03, p.z - 0.2]}>
      <mesh
        ref={shadow}
        rotation-x={-Math.PI / 2}
        position={[0, 0.01, 0.1]}
        visible={false}
      >
        <planeGeometry args={[1.7, 1.2]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group ref={rise} visible={false}>
        <group position={[0, lift, 0]}>{children}</group>
      </group>
    </group>
  );
}

/** The riddle, on a small sheet held between two short rods. */
function RiddleSheet() {
  const face = useMemo(riddleSheet, []);
  return (
    <group>
      <mesh position={[0, 1.05, 0]}>
        <planeGeometry args={[2.6, 1.62]} />
        <meshStandardMaterial
          map={face}
          roughness={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>
      {[1.05 + 0.86, 1.05 - 0.86].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.07, 0.07, 2.9, 16]} />
          <meshStandardMaterial color="#6b4528" roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * The camera. While the papyrus unrolls it takes in the whole sheet; once it is open it
 * moves in and follows the ink along the trail, so each stop and its object fill the view.
 * The picture is slid sideways with the lens's film offset (not by turning the camera), so
 * the sheet stays square to the viewer: right of the caption on wide screens, above it on phones.
 */
function Rig({
  story,
  curve,
}: {
  story: React.MutableRefObject<Story>;
  curve: THREE.CatmullRomCurve3;
}) {
  const { size, camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const aspect = size.width / size.height;
  const view = useRef({ x: 0, near: 0 });
  const pen = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const st = story.current;
    const v = view.current;
    const wide = aspect >= 1;
    curve.getPointAt(Math.min(1, st.line), pen);
    const following = st.open > 0.97 ? 1 : 0;
    v.near = damp(v.near, following, 3, dt);
    v.x = damp(v.x, following ? pen.x * 0.85 : 0, 4, dt);
    // far: the whole closed or opening scroll; near: about two stops wide
    const far = wide ? 13 + Math.max(0, 1.7 - aspect) * 8 : 23;
    const near = wide ? 7.4 + Math.max(0, 1.7 - aspect) * 4 : 12.5;
    const d = THREE.MathUtils.lerp(far, near, smooth(v.near));
    const x = v.x * smooth(v.near);
    cam.position.set(x, d * 0.62, d);
    cam.lookAt(x, wide ? 0.55 : -0.9 * (1 - 0.4 * v.near), 0);
    cam.filmOffset = wide ? -cam.getFilmWidth() * 0.2 : 0;
    cam.updateProjectionMatrix();
  });
  return null;
}

/** A map marker: a round head tapering to a point at the bottom (the point sits at y = 0). */
function usePinGeometry(height: number, radius: number) {
  return useMemo(() => {
    const d = height - radius; // tip to the centre of the head
    const a0 = -Math.asin(radius / d); // where the taper meets the head
    const pts = [new THREE.Vector2(0, 0)];
    for (let i = 0; i <= 24; i++) {
      const a = a0 + ((Math.PI / 2 - a0) * i) / 24;
      pts.push(
        new THREE.Vector2(
          Math.max(1e-4, radius * Math.cos(a)),
          d + radius * Math.sin(a),
        ),
      );
    }
    return new THREE.LatheGeometry(pts, 32);
  }, [height, radius]);
}

/**
 * "Choose a museum": a folded paper map of Giza and central Cairo on a small easel,
 * with an orange pin hovering over the Grand Egyptian Museum and a dark one on Tahrir.
 */
function MuseumMap() {
  const paper = useMemo(cairoMap, []);
  const W = 3; // flat width of the sheet
  const H = 2.1;
  const FOLD = 0.2; // how deep each fold of the sheet is
  const LEAN = 0.55; // the easel leans back this far from upright
  const SHELF = 0.42; // the sheet's bottom edge, measured up the easel
  const panelW = W / 3;
  const dx = Math.sqrt(panelW * panelW - FOLD * FOLD);
  const sheet = useMemo(() => {
    // four columns of vertices, every other one pushed forward: a sheet folded in three
    const geo = new THREE.PlaneGeometry(W, H, 3, 1);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const col = Math.round((pos.getX(i) / W + 0.5) * 3);
      pos.setX(i, (col - 1.5) * dx);
      pos.setZ(i, col % 2 ? FOLD : 0);
    }
    geo.computeVertexNormals();
    return geo;
  }, [dx]);

  // a point on the sheet (fractions from the top left, like the drawing) in the easel's frame
  const onSheet = (u: number, v: number) => {
    const c = u * 3;
    const i = Math.min(2, Math.floor(c));
    const z = THREE.MathUtils.lerp(
      i % 2 ? FOLD : 0,
      (i + 1) % 2 ? FOLD : 0,
      c - i,
    );
    return new THREE.Vector3((c - 1.5) * dx, SHELF + (1 - v) * H, z + 0.01);
  };
  const toWorld = (p: THREE.Vector3) =>
    p.clone().applyEuler(new THREE.Euler(-LEAN, 0, 0));
  const gemAt = useMemo(() => onSheet(0.36, 0.56), []);
  const gem = useMemo(() => toWorld(gemAt), [gemAt]);
  const tahrir = useMemo(() => toWorld(onSheet(0.79, 0.36)), []);
  // the GEM sits on the middle panel, which runs back from the fold at x = -dx/2
  const panelYaw = Math.atan2(FOLD, dx);

  const bigPin = usePinGeometry(0.78, 0.22);
  const smallPin = usePinGeometry(0.5, 0.14);
  const pin = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (pin.current)
      pin.current.position.y = gem.y + 0.1 + Math.sin(t * 2.2) * 0.07;
    if (ring.current) {
      // a ring spreading out from the marked spot, once every 1.6 s
      const u = (t % 1.6) / 1.6;
      ring.current.scale.setScalar(0.4 + u * 1.6);
      (ring.current.material as THREE.MeshBasicMaterial).opacity =
        0.75 * (1 - u);
    }
  });

  const wood = <meshStandardMaterial color="#5b4330" roughness={0.7} />;
  const rearTop = toWorld(new THREE.Vector3(0, SHELF + H + 0.05, -0.08));
  const rearFoot = new THREE.Vector3(0, 0, rearTop.z - 0.9);
  const rearLen = rearTop.distanceTo(rearFoot);
  const rearMid = rearTop.clone().add(rearFoot).multiplyScalar(0.5);
  const rearTilt = Math.atan2(rearTop.z - rearFoot.z, rearTop.y - rearFoot.y);

  return (
    <group position={[0, -1.62, 0.7]}>
      <group rotation-x={-LEAN}>
        {/* the easel: two uprights and the shelf the sheet rests on */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 1.15, (SHELF + H + 0.2) / 2, -0.08]}>
            <boxGeometry args={[0.07, SHELF + H + 0.2, 0.06]} />
            {wood}
          </mesh>
        ))}
        <mesh position={[0, SHELF - 0.03, 0.08]}>
          <boxGeometry args={[W * 0.98, 0.06, 0.36]} />
          {wood}
        </mesh>
        <mesh geometry={sheet} position={[0, SHELF + H / 2, 0]}>
          <meshStandardMaterial
            map={paper}
            emissiveMap={paper}
            emissive="#ffffff"
            emissiveIntensity={0.28}
            roughness={0.92}
            flatShading
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh ref={ring} position={gemAt} rotation-y={panelYaw}>
          <ringGeometry args={[0.12, 0.17, 40]} />
          <meshBasicMaterial transparent color="#EA7200" depthWrite={false} />
        </mesh>
      </group>
      <mesh position={rearMid} rotation-x={rearTilt}>
        <boxGeometry args={[0.07, rearLen, 0.06]} />
        {wood}
      </mesh>

      {/* the pins stand upright, their points on the two museums */}
      <group ref={pin} position={[gem.x, gem.y + 0.1, gem.z]}>
        <mesh geometry={bigPin}>
          <meshStandardMaterial
            color="#EA7200"
            roughness={0.32}
            emissive="#7a3200"
            emissiveIntensity={0.25}
          />
        </mesh>
        <mesh position={[0, 0.56, 0.222]}>
          <circleGeometry args={[0.085, 32]} />
          <meshBasicMaterial color="#fff8ec" />
        </mesh>
      </group>
      <group position={tahrir}>
        <mesh geometry={smallPin}>
          <meshStandardMaterial color="#4d4033" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.36, 0.142]}>
          <circleGeometry args={[0.055, 32]} />
          <meshBasicMaterial color="#f5ecdc" />
        </mesh>
      </group>
    </group>
  );
}

/** Ramesses II's obelisk in carved pink granite, hung on four columns. */
function HangingObelisk() {
  const granite = useTexture("/images/textures/granite-cartouches.jpg");
  const [faceMap, capMap] = useMemo(() => {
    const face = granite.clone();
    face.wrapS = face.wrapT = THREE.RepeatWrapping;
    // the middle of the photo holds the two cartouches; repeat them up the shaft
    face.repeat.set(0.5, 3.2);
    face.offset.set(0.33, 0);
    face.colorSpace = THREE.SRGBColorSpace;
    face.anisotropy = 4;
    face.needsUpdate = true;
    const cap = granite.clone();
    cap.repeat.set(0.25, 0.25);
    cap.colorSpace = THREE.SRGBColorSpace;
    cap.needsUpdate = true;
    return [face, cap];
  }, [granite]);
  const shaft = useMemo(() => obeliskShaft(0.4, 0.27, 2.25), []);
  const cols: [number, number][] = [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42],
  ];
  const steel = (
    <meshStandardMaterial color="#3b3430" metalness={0.85} roughness={0.3} />
  );
  return (
    <group position={[0, -1.62, 0]}>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[1.4, 0.1, 1.4]} />
        <meshStandardMaterial color="#2c2724" roughness={0.3} />
      </mesh>
      {cols.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.5, z]}>
          <cylinderGeometry args={[0.04, 0.04, 0.8, 16]} />
          {steel}
        </mesh>
      ))}
      <mesh position={[0, 0.92, 0]}>
        <boxGeometry args={[0.98, 0.05, 0.98]} />
        {steel}
      </mesh>
      <group position={[0, 0.95, 0]}>
        <mesh geometry={shaft}>
          <meshStandardMaterial
            map={faceMap}
            bumpMap={faceMap}
            bumpScale={2}
            roughness={0.6}
            color="#f2d7cc"
          />
        </mesh>
        <mesh position={[0, 2.25 + 0.13, 0]} rotation-y={Math.PI / 4}>
          <coneGeometry args={[0.27 / Math.SQRT2 + 0.001, 0.26, 4, 1]} />
          <meshStandardMaterial
            map={capMap}
            roughness={0.55}
            color="#f2d7cc"
            flatShading
          />
        </mesh>
      </group>
    </group>
  );
}

// the scan carries no colour of its own: polished black granite
const BLACK_GRANITE = {
  "*": {
    color: "#5b524a",
    roughness: 0.32,
    metalness: 0.1,
    envMapIntensity: 1.6,
  },
};

/** The statue the visitor finds: Thutmose III seated, a photogrammetry scan. */
function Statue() {
  return (
    <Model
      url={MODELS.thutmose}
      height={3.2}
      position={[0, -1.62, 0]}
      paint={BLACK_GRANITE}
      castShadow={false}
    />
  );
}

/** The badge: a struck gold seal with the obelisk mark. */
function Seal() {
  const face = useMemo(sealFace, []);
  return (
    <group position={[0, 0.1, 0]}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[1.45, 1.45, 0.2, 96]} />
        <meshStandardMaterial
          color={GOLD}
          metalness={0.9}
          roughness={0.26}
          envMapIntensity={1.9}
          emissive="#6a4410"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh>
        <torusGeometry args={[1.45, 0.085, 20, 112]} />
        <meshStandardMaterial
          color={GOLD}
          metalness={0.9}
          roughness={0.2}
          envMapIntensity={2}
          emissive="#6a4410"
          emissiveIntensity={0.35}
        />
      </mesh>
      {[0.101, -0.101].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation-y={z < 0 ? Math.PI : 0}>
          <circleGeometry args={[1.42, 96]} />
          <meshStandardMaterial
            map={face.map}
            bumpMap={face.bump}
            bumpScale={3}
            metalness={0.85}
            roughness={0.28}
            envMapIntensity={1.9}
            emissive="#6a4410"
            emissiveIntensity={0.3}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Soft studio reflections, generated once from a few light panels (no download). */
function Studio() {
  return (
    <Environment resolution={128} frames={1}>
      <Lightformer
        form="rect"
        intensity={2.4}
        color="#fff1dc"
        position={[0, 5, -6]}
        scale={[12, 4, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.8}
        color="#ffc98a"
        position={[-6, 2, 2]}
        rotation-y={Math.PI / 2.5}
        scale={[6, 4, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.2}
        color="#fff6ea"
        position={[6, 3, 3]}
        rotation-y={-Math.PI / 2.5}
        scale={[6, 4, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.5}
        color="#a07a52"
        position={[0, -4, 0]}
        rotation-x={Math.PI / 2}
        scale={[14, 14, 1]}
      />
      {/* a broad soft panel in front, so faces turned toward the viewer (the coin) catch light */}
      <Lightformer
        form="rect"
        intensity={1.6}
        color="#fff0d8"
        position={[0, 1.5, 9]}
        rotation-y={Math.PI}
        scale={[12, 6, 1]}
      />
    </Environment>
  );
}

/** Start fetching the scene's files early (called while the visitor is still on the hero). */
export function preloadScene() {
  preloadModels();
  useTexture.preload("/images/textures/granite-cartouches.jpg");
}

/**
 * Gets the scene fully onto the GPU before the visitor reaches it, without freezing the page.
 * It waits until files have stopped loading (the statue arrives on its own time) and the
 * reflections exist, since both change the shaders. Then:
 *   1. compileAsync builds every shader in the background (the page keeps running);
 *   2. the textures are uploaded one per frame instead of all at once;
 *   3. one real draw of everything, scissored to a single pixel, catches anything left.
 * Finally it tells the opening screen the scene is ready.
 */
function Warmup({ onDone }: { onDone: () => void }) {
  const quiet = useRef(0);
  const stage = useRef<'wait' | 'compiling' | 'textures' | 'draw' | 'done'>('wait');
  const queue = useRef<THREE.Texture[]>([]);
  const loading = useProgress((s) => s.active);
  useFrame(({ gl, scene, camera }) => {
    quiet.current = loading ? 0 : quiet.current + 1;
    if (stage.current === 'wait' && quiet.current >= 6) {
      stage.current = 'compiling';
      gl.compileAsync(scene, camera)
        .catch(() => undefined)
        .then(() => {
          const found = new Set<THREE.Texture>();
          scene.traverse((o) => {
            const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
            for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
              for (const v of Object.values(mat)) if (v instanceof THREE.Texture) found.add(v);
            }
          });
          queue.current = [...found];
          stage.current = 'textures';
        });
    }
    if (stage.current === 'textures') {
      const t = queue.current.shift();
      if (t) gl.initTexture(t);
      else stage.current = 'draw';
      return;
    }
    if (stage.current === 'draw') {
      stage.current = 'done';
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) {
          hidden.push(o);
          o.visible = true;
        }
      });
      gl.setScissorTest(true);
      gl.setScissor(0, 0, 1, 1);
      gl.render(scene, camera);
      gl.setScissorTest(false);
      for (const o of hidden) o.visible = false;
      window.dispatchEvent(new Event(SCENE_READY));
      onDone();
    }
  });
  return null;
}

function TrailScene({
  progress,
  active,
}: {
  progress: MotionValue<number>;
  active: boolean;
}) {
  const story = useRef<Story>({
    drop: 0,
    open: 0,
    line: 0,
    pops: Array(BEATS).fill(0),
  });
  const { curve, at } = useTrail();
  // render a handful of frames right after mounting (off screen, while the visitor reads the hero)
  const [warm, setWarm] = useState(true);
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={active || warm ? "always" : "never"}
      camera={{ fov: 32, near: 0.1, far: 60, position: [0, 6, 9] }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1,
        localClippingEnabled: true,
      }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.6} color="#fff3e4" />
      <directionalLight position={[3, 7, 5]} intensity={2.1} color="#ffe2bd" />
      <directionalLight
        position={[-5, 3, -4]}
        intensity={0.8}
        color="#cfe0ff"
      />
      <Studio />
      {warm ? <Warmup onDone={() => setWarm(false)} /> : null}
      <Director progress={progress} story={story} at={at} />
      {/* the table top: invisible, but it hides whatever is below it, so objects rising out of the
          sheet come from "inside" it. (A clipping plane did the same but doubled every shader.) */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, 0]} renderOrder={-1}>
        <planeGeometry args={[200, 200]} />
        <meshBasicMaterial colorWrite={false} />
      </mesh>
      <Rig story={story} curve={curve} />
      <group>
        <Papyrus story={story} curve={curve} at={at} />
        <Pop index={0} story={story} height={3.1} lift={1.62}>
          <MuseumMap />
        </Pop>
        <Pop index={1} story={story} height={2.2}>
          <RiddleSheet />
        </Pop>
        <Suspense fallback={null}>
          <Pop index={2} story={story} height={3.46} lift={1.62} turn={0.35}>
            <HangingObelisk />
          </Pop>
        </Suspense>
        <Suspense fallback={null}>
          <Pop index={3} story={story} height={3.2} lift={1.62} turn={0.3}>
            <Statue />
          </Pop>
        </Suspense>
        <Pop index={4} story={story} height={3.1} lift={1.44} turn={0.55}>
          <Seal />
        </Pop>
      </group>
    </Canvas>
  );
}

// the caption beside it changes on scroll; it must not re-render the scene
export default memo(TrailScene);
