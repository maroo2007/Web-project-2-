// The papyrus story's timeline, shared by the 3D scene and the captions beside it.
// Kept free of three.js so the captions don't pull it in.

export const DROP_AT = 0.004; // a first nudge of the scroll drops the rolled papyrus onto the table
export const UNROLL_FROM = 0.015; // then it unrolls until UNROLL
export const UNROLL = 0.1;
export const BEATS = 5; // stops on the trail: map, riddle, obelisk, statue, badge

/** Which caption each beat belongs to: the riddle and the obelisk it describes share one. */
export const BEAT_SCENE = [0, 1, 1, 2, 3];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Where the story is for a scroll position. `t` runs from 0 to BEATS: the ink reaches stop i
 * at t = i and keeps moving toward the next one, so every bit of scrolling moves the line.
 * `beat` is the last stop reached, whose object is standing on the sheet.
 */
export function storyAt(p: number) {
  const open = smooth(clamp01((p - UNROLL_FROM) / (UNROLL - UNROLL_FROM)));
  const t = clamp01((p - UNROLL) / (1 - UNROLL)) * BEATS;
  const beat = Math.min(BEATS - 1, Math.floor(t));
  return { open, t, beat };
}
