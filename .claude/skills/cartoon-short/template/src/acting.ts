// Shared acting helpers for every story: talking mouths, automatic life, takes and pop-ins. All times are frames at 30 fps.
import type { Pose } from "./atlantic/cast";

/** mouth.json from scripts/mouths.py: frame -> [open, wide, teeth, accent] */
export type MouthTrack = Record<string, number[]>;

const c01 = (x: number) => Math.min(1, Math.max(0, x));
/** zero speed and acceleration at both ends */
export const smoother = (x: number) => { const t = c01(x); return t * t * t * (t * (6 * t - 15) + 10); };
const rnd = (seed: number, k: number) => { const v = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Lip-synced mouth and a small nod while this character speaks, i.e. between frames a and b. */
export const talking = (p: Pose, track: MouthTrack, f: number, a: number, b: number): Pose => {
  if (f < a || f >= b) return p;
  const m = track[String(Math.floor(f))];
  if (!m) return { ...p, talk: { o: 0, w: 1, t: 0 } };
  return { ...p, talk: { o: m[0], w: m[1], t: m[2] }, tilt: (p.tilt ?? 0) + 2.5 * m[3], bob: (p.bob ?? 0) + 0.03 * m[3] };
};

/** true during a 5-frame blink; one blink in each 2.7 s slot, at a different moment for every seed */
export const blinking = (f: number, seed: number) => {
  const slot = 82, k = Math.floor(f / slot), at = k * slot + 6 + Math.floor(rnd(seed, k) * (slot - 16));
  return f >= at && f < at + 5;
};

/** Breathing, blinks and slow head drift on top of any pose. Give each character its own seed. */
export const alive = (p: Pose, f: number, seed: number, amount = 1): Pose => {
  const t = f / 30, ph = rnd(seed, 1) * 6.2832, breath = Math.sin((t / (2.6 + rnd(seed, 2))) * 6.2832 + ph);
  const drift = Math.sin((t / 2.7) * 6.2832 + ph) * 0.6 + Math.sin((t / 4.1) * 6.2832 + 2 * ph) * 0.4;
  return {
    ...p,
    squash: (p.squash ?? 0) + 0.008 * breath * amount,
    tilt: (p.tilt ?? 0) + 1.6 * drift * amount,
    look: (p.look ?? 0) + 0.12 * Math.sin((t / 4.1) * 6.2832 + 3 * ph) * amount,
    blink: p.blink || (p.eyes !== "wide" && blinking(f, seed)),
  };
};

/** A surprised "take" starting at frame `at`: squash 5, stretch 9 with huge eyes, settle 9, then hold the face. */
export const take = (p: Pose, f: number, at: number, after: Partial<Pose> = { eyes: "wide", mouth: "gasp" }): Pose => {
  const t = f - at; if (t < 0) return p;
  const q = t < 5 ? 0.16 * smoother(t / 5) : t < 14 ? 0.16 - 0.28 * smoother((t - 5) / 5) : -0.12 * (1 - smoother((t - 14) / 9));
  return { ...p, ...(t < 5 ? { eyes: "shut" as const } : after), squash: (p.squash ?? 0) + q };
};

/** Scale for a prop that appears on screen: 0 -> 115% -> 100% in 12 frames. Never switch a prop on in one frame. */
export const popIn = (f: number, at: number) => { const t = f - at; return t <= 0 ? 0 : t < 6 ? 1.15 * smoother(t / 6) : 1 + 0.15 * (1 - smoother((t - 6) / 6)); };

/** Move from 0 to 1 over n frames after a wind-up of w frames the other way, then overshoot and settle. */
export const windUp = (f: number, at: number, n = 10, w = 7, back = 0.18, over = 0.08) => {
  const t = f - at; if (t <= 0) return 0;
  if (t < w) return -back * smoother(t / w);
  if (t < w + n) return -back + (1 + over + back) * smoother((t - w) / n);
  return 1 + over * (1 - smoother((t - w - n) / 9));
};
