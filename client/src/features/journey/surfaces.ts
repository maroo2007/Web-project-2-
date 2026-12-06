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
 * The museum's facade skin for the miniature: rows of triangular alabaster panels with
 * dark joints, a few lit from inside. Returns colour and emissive maps.
 */
export function facadePanels() {
  const W = 1024;
  const H = 256;
  const [cc, cg] = canvas(W, H);
  const [ec, eg] = canvas(W, H);
  eg.fillStyle = '#000';
  eg.fillRect(0, 0, W, H);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const w = 48;
  const h = 42;
  const tones = ['#f3ebdf', '#e6d6c0', '#faf4ea', '#dccab2', '#efe2cf'];
  for (let row = 0; row * h < H + h; row++) {
    for (let col = -1; col * (w / 2) < W + w; col++) {
      const up = (row + col) % 2 === 0;
      const x = col * (w / 2);
      const y = row * h;
      const path = new Path2D();
      if (up) {
        path.moveTo(x, y + h);
        path.lineTo(x + w / 2, y);
        path.lineTo(x + w, y + h);
      } else {
        path.moveTo(x, y);
        path.lineTo(x + w, y);
        path.lineTo(x + w / 2, y + h);
      }
      path.closePath();
      const lit = rnd() < 0.1;
      cg.fillStyle = lit ? '#f6c77f' : tones[Math.floor(rnd() * tones.length)];
      cg.fill(path);
      cg.strokeStyle = '#6f5c48';
      cg.lineWidth = 3;
      cg.stroke(path);
      if (lit) {
        eg.fillStyle = '#d7862c';
        eg.fill(path);
      }
    }
  }
  const map = tex(cc, true);
  const emissive = tex(ec, true);
  for (const t of [map, emissive]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  return { map, emissive };
}
