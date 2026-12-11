import * as THREE from 'three';

/**
 * Surfaces drawn in code for the trail scene. Each returns textures made on a canvas,
 * so the scene needs no extra downloads for them.
 */

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function tex(c: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The face of the badge seal: the obelisk mark and a ring of lettering, as colour and bump. */
export function sealFace() {
  const S = 1024;
  const [cc, cg] = canvas(S, S);
  const [bc, bg] = canvas(S, S);
  const draw = (g: CanvasRenderingContext2D, fg: string, bgc: string) => {
    g.fillStyle = bgc;
    g.fillRect(0, 0, S, S);
    g.strokeStyle = fg;
    g.fillStyle = fg;
    g.lineWidth = 14;
    g.beginPath();
    g.arc(S / 2, S / 2, S * 0.46, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.arc(S / 2, S / 2, S * 0.33, 0, Math.PI * 2);
    g.stroke();
    // the obelisk mark
    g.beginPath();
    g.moveTo(S / 2, S * 0.27);
    g.lineTo(S / 2 + 46, S * 0.35);
    g.lineTo(S / 2 + 46, S * 0.69);
    g.lineTo(S / 2 - 46, S * 0.69);
    g.lineTo(S / 2 - 46, S * 0.35);
    g.closePath();
    g.fill();
    g.fillRect(S / 2 - 110, S * 0.7, 220, 22);
    // lettering around the rim
    g.font = 'bold 56px "Bricolage Grotesque Variable", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const text = 'MUSEQUEST  ·  TRAIL COMPLETE  ·  ';
    const r = S * 0.395;
    const full = text.repeat(2);
    const step = (Math.PI * 2) / full.length;
    for (let i = 0; i < full.length; i++) {
      const a = -Math.PI / 2 + i * step;
      g.save();
      g.translate(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
      g.rotate(a + Math.PI / 2);
      g.fillText(full[i], 0, 0);
      g.restore();
    }
  };
  draw(cg, '#8a5a18', '#e0ae55');
  draw(bg, '#000', '#fff');
  const map = tex(cc, true);
  const bump = tex(bc, false);
  map.wrapS = map.wrapT = bump.wrapS = bump.wrapT = THREE.ClampToEdgeWrapping;
  return { map, bump };
}

/**
 * A tapered square shaft with its own UVs on each face, so a carved-granite photo
 * can run up every side of the obelisk.
 */
export function obeliskShaft(baseW: number, topW: number, height: number): THREE.BufferGeometry {
  const b = baseW / 2;
  const t = topW / 2;
  const corners = (s: number): [number, number][] => [
    [-s, s],
    [s, s],
    [s, -s],
    [-s, -s],
  ];
  const bottom = corners(b);
  const top = corners(t);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let f = 0; f < 4; f++) {
    const n = (f + 1) % 4;
    const base = pos.length / 3;
    pos.push(bottom[f][0], 0, bottom[f][1], bottom[n][0], 0, bottom[n][1], top[n][0], height, top[n][1], top[f][0], height, top[f][1]);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * The paper map for the first scene: Giza and central Cairo with the Nile, a few roads,
 * the pyramids, and the two museums marked. Returns the colour map.
 */
export function cairoMap() {
  const W = 1024;
  const H = 720;
  const [c, g] = canvas(W, H);
  const X = (f: number) => f * W;
  const Y = (f: number) => f * H;
  const INK = '#4d4033';
  const FONT = '"Bricolage Grotesque Variable", sans-serif';

  // paper, warmer towards the desert in the west
  g.fillStyle = '#f5ecdc';
  g.fillRect(0, 0, W, H);
  const desert = g.createLinearGradient(0, 0, X(0.55), 0);
  desert.addColorStop(0, '#e8d0a6');
  desert.addColorStop(1, 'rgba(232,208,166,0)');
  g.fillStyle = desert;
  g.fillRect(0, 0, X(0.55), H);
  g.strokeStyle = 'rgba(120,95,60,0.1)';
  g.lineWidth = 1;
  for (let x = 32; x < W; x += 64) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 32; y < H; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }

  // a smooth line through points given as fractions of the sheet
  const curve = (pts: [number, number][]) => {
    const p = new Path2D();
    p.moveTo(X(pts[0][0]), Y(pts[0][1]));
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const my = Y((y0 + y1) / 2);
      p.bezierCurveTo(X(x0), my, X(x1), my, X(x1), Y(y1));
    }
    return p;
  };

  // the Nile and its green banks
  const nile = curve([
    [0.67, -0.05],
    [0.62, 0.18],
    [0.645, 0.4],
    [0.6, 0.62],
    [0.635, 0.82],
    [0.6, 1.05],
  ]);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(160,172,110,0.32)';
  g.lineWidth = 96;
  g.stroke(nile);
  g.strokeStyle = '#6f9ea5';
  g.lineWidth = 30;
  g.stroke(nile);
  g.fillStyle = '#dfe2bf';
  g.beginPath();
  g.ellipse(X(0.636), Y(0.31), 6, 34, -0.15, 0, Math.PI * 2);
  g.fill();

  // roads: the ring road, the pyramids road, and the way from the GEM into town
  const road = (p: Path2D, w: number) => {
    g.strokeStyle = '#c9ae82';
    g.lineWidth = w + 5;
    g.stroke(p);
    g.strokeStyle = '#fffaf0';
    g.lineWidth = w;
    g.stroke(p);
  };
  const ring = new Path2D();
  ring.ellipse(X(0.62), Y(0.46), X(0.34), Y(0.4), 0, Math.PI * 0.55, Math.PI * 1.6);
  road(ring, 5);
  road(curve([[0.2, 0.74], [0.42, 0.7], [0.6, 0.66]]), 5);
  road(curve([[0.0, 0.4], [0.2, 0.5], [0.36, 0.56]]), 4);
  road(curve([[0.36, 0.56], [0.5, 0.5], [0.64, 0.42], [0.71, 0.36]]), 6);

  // the three pyramids
  const pyr = (fx: number, fy: number, s: number) => {
    const x = X(fx);
    const y = Y(fy);
    g.fillStyle = '#d8b67c';
    g.beginPath();
    g.moveTo(x - s, y);
    g.lineTo(x, y - s * 1.05);
    g.lineTo(x + s, y);
    g.closePath();
    g.fill();
    g.fillStyle = '#b8915a';
    g.beginPath();
    g.moveTo(x, y - s * 1.05);
    g.lineTo(x + s, y);
    g.lineTo(x + s * 0.25, y);
    g.closePath();
    g.fill();
  };
  pyr(0.14, 0.78, 34);
  pyr(0.195, 0.8, 27);
  pyr(0.235, 0.83, 16);

  // place names
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(77,64,51,0.62)';
  g.font = `600 40px ${FONT}`;
  g.fillText('G I Z A', X(0.22), Y(0.92));
  g.fillText('C A I R O', X(0.86), Y(0.72));
  g.save();
  g.translate(X(0.575), Y(0.8));
  g.rotate(-Math.PI / 2 + 0.1);
  g.fillStyle = '#4f7f86';
  g.font = `italic 600 24px ${FONT}`;
  g.fillText('N I L E', 0, 0);
  g.restore();

  // the two museums
  const mark = (fx: number, fy: number, title: string, sub: string, size: number) => {
    const x = X(fx);
    const y = Y(fy);
    g.fillStyle = '#fffaf0';
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.font = `700 ${size}px ${FONT}`;
    g.fillText(title, x, y + 34);
    g.font = `500 ${size - 6}px ${FONT}`;
    g.fillText(sub, x, y + 34 + size);
  };
  mark(0.36, 0.56, 'Grand Egyptian Museum', 'Giza', 34);
  mark(0.79, 0.36, 'Egyptian Museum', 'Tahrir', 28);

  // a north arrow
  g.fillStyle = INK;
  g.beginPath();
  g.moveTo(X(0.07), Y(0.08));
  g.lineTo(X(0.07) + 12, Y(0.08) + 34);
  g.lineTo(X(0.07), Y(0.08) + 26);
  g.lineTo(X(0.07) - 12, Y(0.08) + 34);
  g.closePath();
  g.fill();
  g.font = `700 22px ${FONT}`;
  g.fillText('N', X(0.07), Y(0.08) + 54);

  // folds and the printed border
  g.strokeStyle = 'rgba(90,70,45,0.16)';
  g.lineWidth = 2;
  for (const f of [1 / 3, 2 / 3]) {
    g.beginPath();
    g.moveTo(X(f), 0);
    g.lineTo(X(f), H);
    g.stroke();
  }
  g.strokeStyle = '#b9a27f';
  g.strokeRect(14, 14, W - 28, H - 28);

  const map = tex(c, true);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  return map;
}

/** Where the trail's stops sit on the papyrus, as fractions of its width (u) and depth (v, 0 = far edge). */
export const TRAIL_STOPS: { u: number; v: number; label: string; small?: boolean }[] = [
  { u: 0.1, v: 0.55, label: 'Choose a museum' },
  { u: 0.3, v: 0.36, label: 'Read the riddle' },
  { u: 0.5, v: 0.6, label: 'The hanging obelisk', small: true },
  { u: 0.7, v: 0.36, label: 'Find the statue' },
  { u: 0.9, v: 0.55, label: 'Collect the badge' },
];

const INK = '#3b2414';

/** A few hieroglyph-like signs for the papyrus border, drawn as simple strokes. */
function glyph(g: CanvasRenderingContext2D, kind: number, x: number, y: number, s: number) {
  g.beginPath();
  switch (kind % 6) {
    case 0: // ankh
      g.ellipse(x, y - s * 0.55, s * 0.22, s * 0.3, 0, 0, Math.PI * 2);
      g.moveTo(x, y - s * 0.25);
      g.lineTo(x, y + s * 0.6);
      g.moveTo(x - s * 0.35, y - s * 0.12);
      g.lineTo(x + s * 0.35, y - s * 0.12);
      break;
    case 1: // sun disc
      g.arc(x, y, s * 0.36, 0, Math.PI * 2);
      g.moveTo(x + s * 0.06, y);
      g.arc(x, y, s * 0.06, 0, Math.PI * 2);
      break;
    case 2: // water ripple
      g.moveTo(x - s * 0.5, y);
      for (let i = 0; i <= 6; i++) g.lineTo(x - s * 0.5 + (i * s) / 6, y + (i % 2 ? -s * 0.16 : s * 0.16));
      break;
    case 3: // reed
      g.moveTo(x, y + s * 0.6);
      g.lineTo(x, y - s * 0.4);
      g.moveTo(x, y - s * 0.4);
      g.quadraticCurveTo(x + s * 0.35, y - s * 0.6, x + s * 0.12, y - s * 0.1);
      break;
    case 4: // eye
      g.moveTo(x - s * 0.5, y);
      g.quadraticCurveTo(x, y - s * 0.38, x + s * 0.5, y);
      g.quadraticCurveTo(x, y + s * 0.3, x - s * 0.5, y);
      g.moveTo(x + s * 0.1, y);
      g.arc(x, y, s * 0.1, 0, Math.PI * 2);
      g.moveTo(x - s * 0.1, y + s * 0.15);
      g.lineTo(x - s * 0.25, y + s * 0.55);
      break;
    default: // seated figure, very loosely
      g.arc(x, y - s * 0.45, s * 0.14, 0, Math.PI * 2);
      g.moveTo(x, y - s * 0.3);
      g.lineTo(x, y + s * 0.15);
      g.lineTo(x + s * 0.35, y + s * 0.15);
      g.lineTo(x + s * 0.35, y + s * 0.6);
      break;
  }
  g.stroke();
}

/**
 * The papyrus sheet for "How a visit works": cross-laid reed fibres, darker worn edges,
 * a border of signs top and bottom, and the trail's stops written in ink.
 */
export function papyrusSheet() {
  const W = 2048;
  const H = 968;
  const [c, g] = canvas(W, H);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  g.fillStyle = '#dcc393';
  g.fillRect(0, 0, W, H);
  // the two layers of reed strips: horizontal on top, vertical underneath
  for (let y = 0; y < H; y += 5 + rnd() * 6) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '120,88,44' : '250,236,200'},${0.05 + rnd() * 0.08})`;
    g.fillRect(0, y, W, 2 + rnd() * 4);
  }
  for (let x = 0; x < W; x += 6 + rnd() * 8) {
    g.fillStyle = `rgba(120,88,44,${0.025 + rnd() * 0.04})`;
    g.fillRect(x, 0, 2 + rnd() * 3, H);
  }
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(90,60,30,${0.05 + rnd() * 0.12})`;
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 2);
  }
  // worn, darker edges
  const edge = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(110,72,30,0.38)');
  g.fillStyle = edge;
  g.fillRect(0, 0, W, H);

  // border bands of signs
  g.strokeStyle = 'rgba(59,36,20,0.55)';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const y of [52, H - 52]) {
    g.lineWidth = 3;
    for (const dy of [-34, 34]) {
      g.beginPath();
      g.moveTo(40, y + dy);
      g.lineTo(W - 40, y + dy);
      g.stroke();
    }
    g.lineWidth = 3.5;
    for (let x = 90, k = 0; x < W - 60; x += 74, k++) glyph(g, k + (y > H / 2 ? 3 : 0), x, y, 40);
  }

  // the stops: a cartouche with the step number and the name under it
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let n = 0;
  for (const s of TRAIL_STOPS) {
    const x = s.u * W;
    const y = s.v * H + 112;
    g.fillStyle = INK;
    if (s.small) {
      g.font = `italic 600 38px "Bricolage Grotesque Variable", sans-serif`;
      g.globalAlpha = 0.75;
      g.fillText(s.label, x, y - 20);
      g.globalAlpha = 1;
      continue;
    }
    n++;
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(x, y - 52, 30, 22, 0, 0, Math.PI * 2);
    g.stroke();
    g.font = `700 32px "Bricolage Grotesque Variable", sans-serif`;
    g.fillText(String(n), x, y - 50);
    g.font = `700 46px "Bricolage Grotesque Variable", sans-serif`;
    g.fillText(s.label, x, y + 6);
  }

  const map = tex(c, true);
  map.anisotropy = 8;
  return map;
}

/** A small sheet with the first riddle written on it, for the "read the riddle" stop. */
export function riddleSheet() {
  const W = 1024;
  const H = 640;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#e4cfa2';
  g.fillRect(0, 0, W, H);
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < H; y += 4 + rnd() * 5) {
    g.fillStyle = `rgba(120,88,44,${0.04 + rnd() * 0.07})`;
    g.fillRect(0, y, W, 2 + rnd() * 3);
  }
  const edge = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.6);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(110,72,30,0.35)');
  g.fillStyle = edge;
  g.fillRect(0, 0, W, H);
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `italic 600 50px "Bricolage Grotesque Variable", sans-serif`;
  ['“Most of my kind stand', 'on the ground. I float above it', 'on four columns, and you can', 'walk right underneath me.”'].forEach((line, i) =>
    g.fillText(line, W / 2, 150 + i * 92),
  );
  g.font = `700 34px "Bricolage Grotesque Variable", sans-serif`;
  g.fillStyle = '#8a2d14';
  g.fillText('TRAIL 1 · STEP 1 · ENTRANCE PLAZA', W / 2, H - 70);
  return tex(c, true);
}
