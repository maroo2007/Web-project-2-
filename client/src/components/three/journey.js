import { useEffect, useRef, useState } from 'react';

// Maps the real document scroll onto the camera stations: the station index
// is the section whose top has passed the middle of the viewport, and t is how
// far we are toward the next one. Sections stay normal, accessible HTML.
export function useJourney(sectionIds) {
  // index/t: where the scroll is between stations; go/introAt: the opening flight.
  const journey = useRef({ index: 0, t: 0, go: false, introAt: 0 });
  const [active, setActive] = useState(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const mid = window.scrollY + window.innerHeight * 0.5;
      const tops = sectionIds.map((id) => {
        const el = document.getElementById(id);
        return el ? el.offsetTop + el.offsetHeight * 0.5 : 0;
      });
      let index = 0;
      while (index < tops.length - 1 && mid >= tops[index + 1]) index++;
      const span = (tops[index + 1] ?? tops[index] + 1) - tops[index];
      const t = index === tops.length - 1 ? 0 : Math.min(1, Math.max(0, (mid - tops[index]) / span));
      journey.current.index = index;
      journey.current.t = t;
      setActive(t > 0.5 && index < tops.length - 1 ? index + 1 : index);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [sectionIds]);

  return { journey, active };
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export function canUseWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}
