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
