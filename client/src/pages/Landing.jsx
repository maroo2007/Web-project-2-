import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, MapPin, QrCode, Puzzle, KeyRound, ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import { homeFor, useAuth } from '../auth/AuthContext.jsx';
import { Wordmark, ScarabMark } from '../components/Logo.jsx';
import { SectionDots } from '../components/SectionDots.jsx';
import { Leaderboard } from '../components/Leaderboard.jsx';
import { canUseWebGL, useJourney, usePrefersReducedMotion } from '../components/three/journey.js';

const JourneyScene = lazy(() => import('../components/three/JourneyScene.jsx'));

const SECTIONS = [
  { id: 'begin', label: 'Begin' },
  { id: 'how', label: 'How it works' },
  { id: 'live', label: 'Live leaderboard' },
  { id: 'museums', label: 'Museums' },
  { id: 'curators', label: 'For museums' },
  { id: 'start', label: 'Start' },
];
const SECTION_IDS = SECTIONS.map((s) => s.id);

// The loader shows real progress: page code, fonts, then the 3D scene.
function Loader({ steps, done }) {
  const progress = steps.filter(Boolean).length / steps.length;
  return (
    <div className={`journey-loader ${done ? 'is-done' : ''}`} aria-hidden={done ? 'true' : undefined} role="status" aria-label="Loading MuseQuest">
      <ScarabMark className="loader-scarab" />
      <div className="loader-track">
        <div className="loader-bar" style={{ transform: `scaleX(${progress})` }} />
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const reducedMotion = usePrefersReducedMotion();
  const [webgl] = useState(canUseWebGL);
  const { journey, active } = useJourney(SECTION_IDS);
  const [fontsReady, setFontsReady] = useState(false);
  const [sceneReady, setSceneReady] = useState(!webgl);
  const museums = useQuery({ queryKey: ['museums', 'landing'], queryFn: () => api.get('/museums', { pageSize: 6 }) });
  const [timedOut, setTimedOut] = useState(false);
  // The scene and the type gate the reveal; live data fills in behind it. Never wait more than 4 s.
  const loaded = (fontsReady && sceneReady) || timedOut;
  const [loaderGone, setLoaderGone] = useState(false);

  useEffect(() => {
    document.fonts?.ready.then(() => setFontsReady(true)) ?? setFontsReady(true);
    const id = setTimeout(() => setTimedOut(true), 4000);
    return () => clearTimeout(id);
  }, []);
  // Deep links such as /#live land on their section once the page has rendered.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  useEffect(() => {
    if (!loaded) return undefined;
    const id = setTimeout(() => setLoaderGone(true), reducedMotion ? 0 : 700);
    return () => clearTimeout(id);
  }, [loaded, reducedMotion]);

  const startHref = user ? homeFor(user) : '/register';

  return (
    <div className={`landing ${loaded ? 'is-loaded' : ''}`}>
      {!loaderGone && <Loader steps={[true, fontsReady, sceneReady]} done={loaded} />}
      {webgl ? (
        <Suspense fallback={null}>
          <JourneyScene journey={journey} reducedMotion={reducedMotion} onReady={() => setSceneReady(true)} />
        </Suspense>
      ) : (
        <div className="journey-fallback" aria-hidden="true" />
      )}

      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="landing-top">
        <Link to="/" className="landing-brand" aria-label="MuseQuest home">
          <Wordmark />
        </Link>
        <nav className="landing-nav" aria-label="Main">
          <Link to="/museums">Museums</Link>
          {user ? (
            <Link to={homeFor(user)} className="btn btn-secondary btn-sm">
              Open MuseQuest
            </Link>
          ) : (
            <Link to="/login" className="btn btn-secondary btn-sm">
              Sign in
            </Link>
          )}
        </nav>
      </header>
      <SectionDots sections={SECTIONS} active={active} />

      <main id="main" className="journey">
        <section id="begin" className="journey-section section-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">Every artifact holds a secret.</h1>
            <p className="lede">
              MuseQuest turns a museum visit into a trail of riddles. Scan the code beside an artifact, solve what it asks, and the next one opens.
            </p>
            <div className="hero-actions">
              <Link to={startHref} className="btn btn-primary">
                Start your quest <ArrowRight aria-hidden="true" />
              </Link>
              <Link to="/museums" className="btn btn-ghost">
                Browse museums
              </Link>
            </div>
          </div>
          <a href="#how" className="scroll-cue">
            Scroll to begin
            <ChevronDown aria-hidden="true" />
          </a>
        </section>

        <section id="how" className="journey-section section-how" aria-labelledby="how-title">
          <h2 id="how-title">Scan. Solve. Discover.</h2>
          <ol className="how-steps">
            <li>
              <QrCode aria-hidden="true" />
              <h3>Scan the code</h3>
              <p>Every artifact on the trail has a small code beside it. Point your phone at it, or type the code if you have no camera.</p>
            </li>
            <li>
              <Puzzle aria-hidden="true" />
              <h3>Solve its riddle</h3>
              <p>The riddle is about the object in front of you, so the answer is in what you see. A hint costs you a bonus.</p>
            </li>
            <li>
              <KeyRound aria-hidden="true" />
              <h3>Unlock the next</h3>
              <p>A correct answer reveals where to go next. Finish the trail to earn its badge and your certificate.</p>
            </li>
          </ol>
          <figure className="riddle-sample">
            <figcaption>A riddle from the Nile Valley Museum trail</figcaption>
            <p className="riddle-q">“Ramesses II belonged to which dynasty?”</p>
            <p className="riddle-a">18th · 19th · 20th · 26th</p>
          </figure>
        </section>

        <section id="live" className="journey-section section-live" aria-labelledby="live-title">
          <div className="live-copy">
            <h2 id="live-title">The leaderboard is live.</h2>
            <p>Scores change the moment anyone, in any museum on MuseQuest, solves a riddle. No refresh needed.</p>
          </div>
          <Leaderboard />
        </section>

        <section id="museums" className="journey-section section-museums" aria-labelledby="museums-title">
          <h2 id="museums-title">One platform, many museums.</h2>
          <p className="section-sub">Each museum writes its own trails. These three are demo museums with real history in their riddles.</p>
          {museums.data && (
            <ul className="museum-row">
              {museums.data.data.slice(0, 3).map((m) => (
                <li key={m.id}>
                  <Link to={`/museums/${m.slug}`} className="museum-link">
                    <span className="museum-name">{m.name}</span>
                    <span className="museum-meta">
                      <MapPin aria-hidden="true" /> {m.city} · {m.questCount} {m.questCount === 1 ? 'quest' : 'quests'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {museums.isError && <p className="muted">Museums did not load. Refresh to try again.</p>}
        </section>

        <section id="curators" className="journey-section section-curators" aria-labelledby="curators-title">
          <div className="curators-copy">
            <h2 id="curators-title">Built for the people who run the galleries.</h2>
            <ul className="curator-points">
              <li>Write trails from your own artifacts, with riddles, hints and the order they unlock in.</li>
              <li>Print a QR code for every object straight from the dashboard.</li>
              <li>See which artifacts draw people and which riddles stop them, live as visitors play.</li>
              <li>Get an engagement report every morning, or generate one for any dates.</li>
            </ul>
            <Link to="/login" className="btn btn-secondary">
              Sign in as museum staff
            </Link>
          </div>
        </section>

        <section id="start" className="journey-section section-start" aria-labelledby="start-title">
          <div className="portal-copy">
            <h2 id="start-title">Your quest starts at the first artifact.</h2>
            <Link to={startHref} className="btn btn-dark">
              Start your quest <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <footer className="landing-footer">
            <p>
              MuseQuest is a Web Engineering capstone by Marwan, Sherif, Haneen and Salma. Museums, visitors and scores shown here are demo data.
            </p>
          </footer>
        </section>
      </main>
    </div>
  );
}
