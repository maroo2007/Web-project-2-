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

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function tex(c: HTMLCanvasElement, srgb: boolean, repeat: [number, number] = [1, 1]) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Wind ripples and grain for the desert floor (used as a bump map). */
export function sandBump(): THREE.Texture {
  const [c, g] = canvas(512, 512);
  const img = g.createImageData(512, 512);
  const rnd = seeded(11);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const ripple = Math.sin((x * 0.11 + Math.sin(y * 0.031) * 6) * 1.0) * 0.5 + 0.5;
      const v = 110 + ripple * 70 + (rnd() - 0.5) * 60;
      const i = (y * 512 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return tex(c, false, [28, 28]);
}

/**
 * The museum's facade: a skin of triangles with recessed joints. Returns colour,
 * bump (joints carved in) and emissive (a few panels lit from inside at dusk).
 */
export function facadeMaps() {
  const W = 2048;
  const H = 512;
  const [cc, cg] = canvas(W, H);
  const [bc, bg] = canvas(W, H);
  const [ec, eg] = canvas(W, H);
  bg.fillStyle = '#fff';
  bg.fillRect(0, 0, W, H);
  eg.fillStyle = '#000';
  eg.fillRect(0, 0, W, H);
  const rnd = seeded(7);
  const w = 96;
  const h = 84;
  const tones = ['#ece2d3', '#e6d8c5', '#f2eadf', '#ddcdb8', '#e9dccb'];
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
      const lit = rnd() < 0.06;
      cg.fillStyle = lit ? '#f4c27a' : tones[Math.floor(rnd() * tones.length)];
      cg.fill(path);
      // fine stone speckle inside each panel
      cg.save();
      cg.clip(path);
      for (let k = 0; k < 40; k++) {
        cg.fillStyle = `rgba(90,70,50,${rnd() * 0.07})`;
        cg.fillRect(x + rnd() * w, y + rnd() * h, 2 + rnd() * 3, 1 + rnd() * 2);
      }
      cg.restore();
      if (lit) {
        eg.fillStyle = '#c87a20';
        eg.fill(path);
      }
      for (const [ctx, colr, lw] of [
        [cg, '#bfae98', 3],
        [bg, '#000', 5],
      ] as const) {
        ctx.strokeStyle = colr;
        ctx.lineWidth = lw;
        ctx.stroke(path);
      }
    }
  }
  return { map: tex(cc, true, [2, 1]), bump: tex(bc, false, [2, 1]), emissive: tex(ec, true, [2, 1]) };
}

/** Horizontal stone courses for the pyramids, with weathered breaks. */
export function coursesBump(): THREE.Texture {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#c8c8c8';
  g.fillRect(0, 0, 512, 512);
  const rnd = seeded(3);
  for (let y = 0; y < 512; y += 16) {
    g.fillStyle = '#3a3a3a';
    g.fillRect(0, y, 512, 3);
    for (let x = rnd() * 40; x < 512; x += 30 + rnd() * 50) {
      g.fillRect(x, y, 2, 16);
    }
    for (let k = 0; k < 20; k++) {
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.35})`;
      g.fillRect(rnd() * 512, y + 3 + rnd() * 12, 4 + rnd() * 20, 2 + rnd() * 4);
    }
  }
  return tex(c, false, [6, 6]);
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
  draw(cg, '#7a4c12', '#c8923e');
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
