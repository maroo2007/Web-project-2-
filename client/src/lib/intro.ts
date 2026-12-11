// Drives the opening screen in index.html: loads what the first screens need while it plays,
// moves its progress bar, and closes it once the page is ready.
//
// On the home page that means the 3D intro too: its code, the statue scan, the granite photo,
// and every shader compiled (TrailScene fires `mq:scene-ready` after its warm-up). Scrolling
// into it then never waits on anything. Other pages only wait for the fonts.

declare global {
  interface Window {
    __mqIntro?: { progress: (p: number) => void; done: () => void };
  }
}

export const SCENE_READY = 'mq:scene-ready';
const STATUE = '/models/hq/pharaoh-seated.glb';
const GRANITE = '/images/textures/granite-cartouches.jpg';
const HERO = '/images/hero/gem-1.jpg';

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Fetches a file into the HTTP cache, reporting its download progress from 0 to 1. */
async function fetchWithProgress(url: string, onProgress: (f: number) => void) {
  const res = await fetch(url);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !total) {
    await res.arrayBuffer();
    onProgress(1);
    return;
  }
  const reader = res.body.getReader();
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    onProgress(got / total);
  }
}

const waitFor = (event: string, ms: number) =>
  new Promise<void>((resolve) => {
    const t = window.setTimeout(resolve, ms);
    window.addEventListener(
      event,
      () => {
        window.clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });

export async function runIntro() {
  const intro = window.__mqIntro;
  if (!intro) return;
  // how far along each part is; the bar shows their weighted sum
  const parts: Record<string, [weight: number, done: number]> = { fonts: [0.15, 0] };
  const report = () => intro.progress(Object.values(parts).reduce((sum, [w, d]) => sum + w * d, 0));
  const mark = (key: string, f: number) => {
    parts[key][1] = f;
    report();
  };

  const jobs: Promise<unknown>[] = [document.fonts.ready.then(() => mark('fonts', 1))];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (location.pathname === '/') {
    parts.hero = [0.1, 0];
    jobs.push(fetchWithProgress(HERO, (f) => mark('hero', f)).catch(() => mark('hero', 1)));
    if (!reduce && hasWebGL()) {
      Object.assign(parts, { statue: [0.4, 0], granite: [0.1, 0], scene: [0.25, 0] });
      jobs.push(fetchWithProgress(STATUE, (f) => mark('statue', f)).catch(() => mark('statue', 1)));
      jobs.push(fetchWithProgress(GRANITE, (f) => mark('granite', f)).catch(() => mark('granite', 1)));
      // the scene mounts on its own (features/journey/Journey.tsx) and says when it is on the GPU
      // not for long, though: the scene keeps warming up in the background without blocking the
      // page, and the visitor is still on the hero; it is ready well before they scroll to it
      jobs.push(waitFor(SCENE_READY, 3200).then(() => mark('scene', 1)));
    }
  }
  report();
  await Promise.all(jobs);
  intro.progress(1);
  intro.done();
}
