import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

interface Slide {
  bg: string;
  bgAlt: string;
  riddle: string;
  answer: string;
  zone: string;
  photo: string;
  photoAlt: string;
}

const SLIDES: Slide[] = [
  {
    bg: '/images/hero/gem-1.jpg',
    bgAlt: '',
    riddle: 'I was found in six pieces at Memphis in 1820. In 2006 I crossed Cairo standing up on two trucks, and this museum was built around me. Who am I?',
    answer: 'Ramesses II',
    zone: 'Grand Hall',
    photo: '/images/artifacts/ramesses-ii-colossus.jpg',
    photoAlt: 'The colossal granite statue of Ramesses II.',
  },
  {
    bg: '/images/hero/gem-2.jpg',
    bgAlt: '',
    riddle: 'Most of my kind stand on the ground. I float above it on four columns, and you can walk right underneath me. What am I?',
    answer: 'The Hanging Obelisk',
    zone: 'Entrance plaza',
    photo: '/images/artifacts/hanging-obelisk.jpg',
    photoAlt: 'The obelisk of Ramesses II raised on columns above the museum plaza.',
  },
  {
    bg: '/images/hero/gem-3.jpg',
    bgAlt: '',
    riddle: 'Long face, long chin, full lips. I pushed aside Egypt’s many gods for a single sun disk. Only my giant head is here, lit from below. Who am I?',
    answer: 'Akhenaten',
    zone: 'Grand Staircase',
    photo: '/images/artifacts/akhenaten-head.jpg',
    photoAlt: 'A colossal sandstone head of Akhenaten with a long face and full lips.',
  },
  {
    bg: '/images/museums/grand-egyptian-museum.jpg',
    bgAlt: '',
    riddle: 'Woman’s body, lioness’s head. When Ra got angry with people, he sent me to punish them. Who am I?',
    answer: 'Sekhmet',
    zone: 'Grand Staircase, upper landing',
    photo: '/images/artifacts/sekhmet.jpg',
    photoAlt: 'A seated granite statue of the lioness-headed goddess Sekhmet.',
  },
];

const HOLD = 3600; // riddle alone
const SHOW = 3800; // answer revealed

export function HeroRiddles() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hoverPause, setHoverPause] = useState(false);
  const timer = useRef<number>();
  // off screen the slideshow stops: swapping photos there repainted the whole page mid-scroll
  const section = useRef<HTMLElement>(null);
  const onScreen = useInView(section, { margin: '0px 0px -10% 0px' });
  const stopped = paused || hoverPause || !onScreen;

  const swap = useRef<number>();
  // drop the cloth over the old object first, so the next photo is never seen before its riddle
  const go = useCallback(
    (n: number) => {
      window.clearTimeout(swap.current);
      const next = (n + SLIDES.length) % SLIDES.length;
      if (!revealed) return setI(next);
      setRevealed(false);
      swap.current = window.setTimeout(() => setI(next), reduce ? 0 : 700);
    },
    [revealed, reduce],
  );
  useEffect(() => () => window.clearTimeout(swap.current), []);

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (stopped) return;
    timer.current = window.setTimeout(
      () => {
        if (!revealed) setRevealed(true);
        else go(i + 1);
      },
      revealed ? SHOW : HOLD,
    );
    return () => window.clearTimeout(timer.current);
  }, [i, revealed, stopped, go]);

  const s = SLIDES[i];

  return (
    <section ref={section} className="hero" aria-labelledby="hero-title" aria-roledescription="carousel">
      <div className="hero__bg" aria-hidden="true">
        <AnimatePresence initial={false}>
          <motion.img
            key={s.bg}
            src={s.bg}
            alt=""
            className="hero__img"
            initial={{ opacity: 0, scale: reduce ? 1 : 1.08 }}
            animate={{ opacity: 1, scale: reduce ? 1 : 1.0 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1.2, ease: 'easeInOut' }, scale: { duration: 9, ease: 'linear' } }}
            onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
          />
        </AnimatePresence>
        <div className="hero__scrim" />
      </div>

      <div className="hero__inner wrap">
        <div className="hero__copy">
          <motion.h1
            id="hero-title"
            initial={reduce ? false : { opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          >
            Read the riddle. Find&nbsp;the&nbsp;statue. <span>Discover the museum.</span>
          </motion.h1>
          <motion.p
            className="hero__lede"
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          >
            MuseQuest turns a museum visit into a trail of riddles. Each answer is an object standing in front of you, and solving it
            tells you where to walk next.
          </motion.p>
          <motion.div
            className="hero__ctas"
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <Link to="/museums/grand-egyptian-museum" className="btn btn--lg">
              Start at the GEM <ArrowRight aria-hidden="true" />
            </Link>
            <a href="#how-it-works" className="btn btn--lg hero__ghost">
              How it works
            </a>
          </motion.div>
        </div>

        <div className="hero__card-wrap" onMouseEnter={() => setHoverPause(true)} onMouseLeave={() => setHoverPause(false)}>
          <div
            className="riddle-card"
            role="group"
            aria-roledescription="slide"
            aria-label={`Sample riddle ${i + 1} of ${SLIDES.length}`}
          >
            <div className="riddle-card__media">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.img
                  key={s.photo}
                  src={s.photo}
                  alt={revealed ? s.photoAlt : ''}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, scale: revealed && !reduce ? 1.04 : 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ opacity: { duration: 0.4 }, scale: { duration: 4, ease: 'linear' } }}
                  onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
                />
              </AnimatePresence>
              {/* the cloth: the riddle covers the object until it is "found" */}
              <motion.div
                className="riddle-card__cloth"
                initial={false}
                animate={{ y: revealed ? '-101%' : '0%' }}
                transition={{ duration: reduce ? 0.01 : 0.9, ease: [0.76, 0, 0.24, 1] }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={i}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {s.riddle}
                  </motion.p>
                </AnimatePresence>
              </motion.div>
            </div>
            <div className="riddle-card__foot" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {revealed ? (
                  <motion.div
                    key={`a${i}`}
                    className="riddle-card__answer"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <strong>{s.answer}</strong>
                    <span>{s.zone}</span>
                  </motion.div>
                ) : (
                  <motion.div key={`q${i}`} className="riddle-card__answer is-q" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <strong>Who is it?</strong>
                    <span>Head to: {s.zone}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="riddle-card__bars" aria-hidden="true">
              {SLIDES.map((_, n) => (
                <span key={n} className={n < i ? 'is-done' : n === i ? (stopped ? 'is-now is-paused' : 'is-now') : ''} style={n === i ? { animationDuration: `${HOLD + SHOW}ms` } : undefined} />
              ))}
            </div>
          </div>
          <div className="hero__controls">
            <button type="button" className="hero__ctl" onClick={() => go(i - 1)} aria-label="Previous riddle">
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="hero__ctl" onClick={() => setPaused((v) => !v)} aria-label={paused ? 'Play riddles' : 'Pause riddles'}>
              {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            </button>
            <button type="button" className="hero__ctl" onClick={() => go(i + 1)} aria-label="Next riddle">
              <ChevronRight aria-hidden="true" />
            </button>
            {!revealed ? (
              <button type="button" className="hero__reveal" onClick={() => setRevealed(true)}>
                Show the answer
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <a href="#explorers" className="hero__skip">
        Skip intro <ArrowDown aria-hidden="true" />
      </a>
    </section>
  );
}
