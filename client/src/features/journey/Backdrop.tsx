import { motion, useTransform, type MotionValue } from 'framer-motion';

/**
 * The scenery behind the papyrus: a sun that rises as the visitor scrolls, the Giza pyramids on
 * a far horizon, dunes, a carved band of signs drifting along the top, a few birds and some
 * floating sand. Everything moves by transform only, and the loops pause off screen.
 */

// a handful of signs, drawn as strokes in a 40 x 40 box
const SIGNS = [
  'M20 6a6 8 0 1 1 0.01 0M20 14v22M11 18h18', // ankh
  'M6 20q14-12 28 0q-14 10-28 0M20 20m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M17 24l-4 10', // eye
  'M20 36V10q9-4 4 10', // reed
  'M4 20l4-5 4 5 4-5 4 5 4-5 4 5 4-5 4 5', // water
  'M20 20m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M20 20m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0', // sun
  'M14 36V8M26 36V8M10 14h20M10 20h20M10 26h20', // djed
  'M8 26q6-14 14-10q8-6 12 4q-4 8-12 6q-8 6-14 0', // bird
  'M12 32q-2-16 8-20q10 4 8 20zM20 12v-4', // vessel
];

function Frieze() {
  const row = Array.from({ length: 28 }, (_, i) => SIGNS[(i * 5) % SIGNS.length]);
  const strip = (
    <svg viewBox={`0 0 ${row.length * 56} 40`} width={row.length * 56} height="40" aria-hidden="true">
      {row.map((d, i) => (
        <path key={i} d={d} transform={`translate(${i * 56 + 8} 0)`} />
      ))}
    </svg>
  );
  return (
    <div className="jx-bg__frieze">
      <div className="jx-bg__frieze-track">
        {strip}
        {strip}
      </div>
    </div>
  );
}

// each moving part is its own element (flight, size, wingbeat), so the browser only slides
// and squashes finished layers on the GPU and never repaints the drawing
function Bird({ delay, top, scale }: { delay: number; top: string; scale: number }) {
  return (
    <div className="jx-bg__bird" style={{ top, animationDelay: `${delay}s` }}>
      <div style={{ transform: `scale(${scale})` }}>
        <svg className="jx-bg__wing" viewBox="0 0 40 20" width="40" height="20">
          <path d="M2 12q9-9 18 0q9-9 18 0" />
        </svg>
      </div>
    </div>
  );
}

// fixed positions so the dust lands the same way on every visit
const DUST = [
  [8, 72, 14, 0],
  [17, 40, 19, 3],
  [26, 84, 16, 6],
  [34, 22, 21, 2],
  [43, 63, 17, 8],
  [52, 34, 23, 5],
  [61, 78, 15, 1],
  [69, 18, 20, 7],
  [77, 55, 18, 4],
  [85, 30, 22, 9],
  [92, 70, 16, 2],
  [12, 50, 24, 10],
  [57, 88, 19, 11],
  [81, 86, 17, 6],
];

export function Backdrop({ progress, paused }: { progress: MotionValue<number>; paused: boolean }) {
  // the sun climbs while the trail is walked; far layers drift less than near ones
  const sunY = useTransform(progress, [0, 1], ['18%', '-6%']);
  const farX = useTransform(progress, [0, 1], ['2%', '-3%']);
  const nearX = useTransform(progress, [0, 1], ['4%', '-7%']);
  return (
    <div className={`jx-bg ${paused ? 'is-paused' : ''}`} aria-hidden="true">
      <motion.div className="jx-bg__sun" style={{ y: sunY }}>
        <svg className="jx-bg__rays" viewBox="-100 -100 200 200">
          {Array.from({ length: 18 }, (_, i) => (
            <path key={i} d="M-3 -24 L0 -98 L3 -24 Z" transform={`rotate(${i * 20})`} />
          ))}
        </svg>
        <span className="jx-bg__disc" />
      </motion.div>
      <Frieze />
      <Bird delay={0} top="22%" scale={1} />
      <Bird delay={9} top="30%" scale={0.7} />
      <Bird delay={17} top="18%" scale={0.85} />
      <motion.svg className="jx-bg__far" viewBox="0 0 1600 260" preserveAspectRatio="xMidYMax slice" style={{ x: farX }}>
        <path className="jx-bg__dune-far" d="M0 200 Q200 170 420 190 T860 180 T1300 195 T1600 185 V260 H0Z" />
        {/* Khufu, Khafre and Menkaure, each with its lit and shaded face */}
        <path className="jx-bg__pyr" d="M980 196 L1090 92 L1200 196Z" />
        <path className="jx-bg__pyr-shade" d="M1090 92 L1200 196 L1110 196Z" />
        <path className="jx-bg__pyr" d="M1160 198 L1250 112 L1340 198Z" />
        <path className="jx-bg__pyr-shade" d="M1250 112 L1340 198 L1268 198Z" />
        <path className="jx-bg__pyr" d="M1320 200 L1372 150 L1424 200Z" />
        <path className="jx-bg__pyr-shade" d="M1372 150 L1424 200 L1383 200Z" />
      </motion.svg>
      <motion.svg className="jx-bg__near" viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice" style={{ x: nearX }}>
        <path className="jx-bg__dune" d="M0 140 Q260 96 520 126 T1040 120 T1600 132 V200 H0Z" />
      </motion.svg>
      {/* a palm at the left edge; the whole drawing sways as one layer */}
      <motion.div className="jx-bg__palm" style={{ x: nearX }}>
        <svg viewBox="-70 -160 140 170" width="140" height="170">
          <path className="jx-bg__trunk" d="M0 10 Q6 -40 -4 -92" />
          <g transform="translate(-4 -92)" className="jx-bg__fronds">
            <path d="M0 0 Q-30 -16 -58 4" />
            <path d="M0 0 Q-22 -30 -48 -26" />
            <path d="M0 0 Q4 -32 -6 -50" />
            <path d="M0 0 Q26 -28 50 -22" />
            <path d="M0 0 Q30 -12 56 8" />
          </g>
        </svg>
      </motion.div>
      <div className="jx-bg__dust">
        {DUST.map(([x, y, dur, delay], i) => (
          <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDuration: `${dur}s`, animationDelay: `-${delay}s` }} />
        ))}
      </div>
    </div>
  );
}
