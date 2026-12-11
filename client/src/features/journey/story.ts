// The papyrus story's timeline, shared by the 3D scene and the captions beside it.
// Kept free of three.js so the captions don't pull it in.

export const UNROLL = 0.1; // share of the scroll spent unrolling the papyrus
export const BEATS = 5; // stops on the trail: map, riddle, obelisk, statue, badge

/** Which caption each beat belongs to: the riddle and the obelisk it describes share one. */
export const BEAT_SCENE = [0, 1, 1, 2, 3];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** Where the story is for a scroll position: how open the papyrus is, which beat, and how far into it. */
export function storyAt(p: number) {
  const open = smooth(clamp01(p / UNROLL));
  const t = clamp01((p - UNROLL) / (1 - UNROLL)) * BEATS;
  const beat = Math.min(BEATS - 1, Math.floor(t));
  return { open, beat, s: Math.min(1, t - beat) };
}
