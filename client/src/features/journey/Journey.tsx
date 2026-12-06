import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';
import { ArrowDown, Check } from 'lucide-react';

const TrailScene = lazy(() => import('./TrailScene'));

interface Scene {
  title: string;
  body: string;
  extra: 'museum' | 'riddle' | 'answer' | 'badge';
  photo: string;
  photoAlt: string;
}

export const SCENES: Scene[] = [
  {
    title: 'Choose a museum',
    body: 'Pick a museum and one of its trails. At the Grand Egyptian Museum the first trail starts outside, under an obelisk that hangs in the air.',
    extra: 'museum',
    photo: '/images/museums/grand-egyptian-museum.jpg',
    photoAlt: 'The Grand Egyptian Museum seen from its forecourt.',
  },
  {
    title: 'Read the riddle',
    body: 'Each riddle describes one object in the galleries and names the zone to head for. Nothing to scan and nothing to install.',
    extra: 'riddle',
    photo: '/images/artifacts/hanging-obelisk.jpg',
    photoAlt: 'The hanging obelisk of Ramesses II at the museum entrance.',
  },
  {
    title: 'Find the statue, type its name',
    body: 'Walk there, look closely and type what you think it is. Type Ramesses II on the Ramesses III step and you get a nudge instead of a miss.',
    extra: 'answer',
    photo: '/images/artifacts/thutmose-iii.jpg',
    photoAlt: 'A statue of King Thutmose III.',
  },
  {
    title: 'Collect the badge',
    body: 'A solved step is worth 100 points, or 150 if you never opened the hint. Finish the trail for its badge and a certificate with your name on it.',
    extra: 'badge',
    photo: '/images/artifacts/tutankhamun.jpg',
    photoAlt: 'The gold funerary mask of Tutankhamun.',
  },
];

function Extra({ kind }: { kind: Scene['extra'] }) {
  if (kind === 'riddle')
    return (
      <blockquote className="jx-riddle">
        “Most of my kind stand on the ground. I float above it on four columns, and you can walk right underneath me.”
        <cite>Trail 1, step 1 · Entrance plaza</cite>
      </blockquote>
    );
  if (kind === 'answer')
    return (
      <div className="jx-answer" aria-hidden="true">
        <span className="jx-answer__input">
          <span className="jx-type">Thutmose III</span>
        </span>
        <span className="jx-answer__ok">
          <Check /> Correct, +150
        </span>
      </div>
    );
  if (kind === 'badge')
    return (
      <div className="jx-badge">
        <strong>+150</strong>
        <span>Galleries and the Boy King · badge earned</span>
      </div>
    );
  return (
    <ul className="jx-museums">
      <li>Grand Egyptian Museum, Giza</li>
      <li>Egyptian Museum, Tahrir</li>
    </ul>
  );
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Reduced motion or no WebGL: the same four scenes as a still, illustrated sequence. */
export function StaticJourney() {
  return (
    <ol className="jx-static">
      {SCENES.map((s, i) => (
        <li key={s.title} className="jx-static__item">
          <div className="jx-static__photo">
            <img src={s.photo} alt={s.photoAlt} loading="lazy" decoding="async" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
            <span className="jx-static__n" aria-hidden="true">
              {i + 1}
            </span>
          </div>
          <h3>{s.title}</h3>
          <p>{s.body}</p>
          <Extra kind={s.extra} />
        </li>
      ))}
    </ol>
  );
}

export function Journey() {
  const reduce = useReducedMotion();
  const [webgl] = useState(() => (typeof window === 'undefined' ? false : hasWebGL()));
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);
  // three.js is fetched and the canvas created only once the section comes near
  const [mounted, setMounted] = useState(false);
  const [scene, setScene] = useState(0);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    setScene(Math.min(SCENES.length - 1, Math.max(0, Math.round(p * (SCENES.length - 1)))));
  });

  // While the visitor reads the hero, fetch three.js and the scene's files in the background.
  useEffect(() => {
    if (reduce || !webgl) return;
    // create the canvas now too: compiling the scene's shaders mid-scroll is what caused the freeze
    const start = () =>
      import('./TrailScene').then((m) => {
        m.preloadScene();
        setMounted(true);
      });
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const id = w.requestIdleCallback ? w.requestIdleCallback(start) : window.setTimeout(start, 1500);
    return () => {
      if (!w.requestIdleCallback) window.clearTimeout(id);
    };
  }, [reduce, webgl]);

  // Render the WebGL scene only while the section is on screen.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setActive(e.isIntersecting);
        if (e.isIntersecting) setMounted(true);
      },
      { rootMargin: '300px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const still = reduce || !webgl;

  return (
    <section id="how-it-works" className={`journey ${still ? 'journey--still' : ''}`} ref={section} aria-labelledby="journey-title">
      {still ? (
        <div className="wrap journey__still">
          <div className="section-head">
            <div className="section-title">
              <h2 id="journey-title">How a visit works</h2>
            </div>
          </div>
          <StaticJourney />
        </div>
      ) : (
        <div className="journey__stage">
          <div className="journey__canvas">
            {mounted ? (
              <Suspense fallback={<div className="journey__loading" />}>
                <TrailScene progress={scrollYProgress} active={active} />
              </Suspense>
            ) : (
              <div className="journey__loading" />
            )}
          </div>
          <div className="journey__ui wrap">
            <div className="journey__top">
              <div className="section-title">
                <h2 id="journey-title">How a visit works</h2>
              </div>
              <a className="journey__skip" href="#explorers">
                Skip intro <ArrowDown aria-hidden="true" />
              </a>
            </div>
            <div className="journey__caption" aria-hidden="true">
              <AnimatePresence mode="wait">
                <motion.div
                  key={scene}
                  className="jx-card"
                  initial={{ opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14, transition: { duration: 0.18 } }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h3>{SCENES[scene].title}</h3>
                  <p>{SCENES[scene].body}</p>
                  <Extra kind={SCENES[scene].extra} />
                </motion.div>
              </AnimatePresence>
            </div>
            <ol className="journey__rail" aria-label="Scenes">
              {SCENES.map((s, i) => (
                <li key={s.title} className={i <= scene ? 'is-on' : ''} aria-current={i === scene ? 'step' : undefined}>
                  <span className="journey__dot" aria-hidden="true" />
                  <span className="journey__label">{s.title}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
      {/* all four scenes stay readable to screen readers, whatever the scroll position */}
      {!still ? (
        <ol className="sr-only">
          {SCENES.map((s) => (
            <li key={s.title}>
              {s.title}. {s.body}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
