// Apply a measured camera or element move. The timeline gives each move as a total over a segment:
//   total = {dx_pct, dy_pct, scale, roll_deg, seconds}
// dx/dy are % of frame width/height and describe how the IMAGE moves (+x = content moves right, +y = down), so
// applying them to your content layer reproduces the move. Scale is a factor (>1 = content grows) interpolated in
// log space, so a zoom reads at a constant rate. Roll is applied like CSS rotate() (positive = clockwise on screen).
import type { Box, Motion, MotionSegment, Total } from "./timeline";
import { easeName, easing } from "./ease";

export type Move = { x: number; y: number; scale: number; rotate: number };
export const IDENTITY: Move = { x: 0, y: 0, scale: 1, rotate: 0 };

/** The share p (0..1) of a total, in px for a frame of width × height. */
export function partOfTotal(total: Total | null | undefined, p: number, width: number, height: number): Move {
  if (!total) return IDENTITY;
  return {
    x: ((total.dx_pct ?? 0) / 100) * width * p,
    y: ((total.dy_pct ?? 0) / 100) * height * p,
    scale: Math.pow(Math.max(1e-3, total.scale ?? 1), p),
    rotate: (total.roll_deg ?? 0) * p,
  };
}

/** Segment totals add (scales multiply), as in the timeline. */
export const compose = (a: Move, b: Move): Move => ({ x: a.x + b.x, y: a.y + b.y, scale: a.scale * b.scale, rotate: a.rotate + b.rotate });

/** CSS transform for a Move. Use transform-origin at the element's centre (the camera layer: the frame centre). */
export const moveCss = (m: Move): string =>
  `translate(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px) rotate(${m.rotate.toFixed(3)}deg) scale(${m.scale.toFixed(5)})`;

/** A progress curve that follows the measured speed profile (0.1 s bins from the shot start) between two times:
 *  the exact shape of an "irregular" move. Null when the profile is missing or flat. */
export function speedCurve(speed: number[] | null | undefined, shotStart: number, segStart: number, segEnd: number, stepS = 0.1): ((tS: number) => number) | null {
  if (!speed?.length || segEnd <= segStart) return null;
  const a = (segStart - shotStart) / stepS;
  const b = (segEnd - shotStart) / stepS;
  const integral = (x: number) => {
    let sum = 0;
    for (let i = Math.max(0, Math.floor(a)); i < Math.min(speed.length, Math.ceil(x)); i++) {
      const l = Math.max(i, a);
      const r = Math.min(i + 1, x);
      if (r > l) sum += Math.max(0, speed[i]) * (r - l);
    }
    return sum;
  };
  const whole = integral(b);
  if (whole <= 1e-9) return null;
  return (tS: number) => Math.min(1, Math.max(0, integral((tS - shotStart) / stepS) / whole));
}

/** The segments of a move: the measured list, or one segment over the shot built from the total. */
export function segmentsOf(m: Motion | null | undefined, shotStart: number, shotEnd: number): MotionSegment[] {
  if (!m) return [];
  if (m.segments?.length) return m.segments;
  if (!m.total) return [];
  return [{ start: shotStart, end: shotStart + (m.total.seconds ?? shotEnd - shotStart), ease: m.ease, total: m.total, move: m.move }];
}

export type MotionOptions = {
  width: number;
  height: number;
  shotStart: number;
  shotEnd: number;
  /** Only count segments inside [from, to) seconds, e.g. the part after a cut starts from rest. */
  from?: number;
  to?: number;
  /** "auto": named eases as beziers, "irregular" from the measured speed. "speed": always the measured speed. */
  curve?: "auto" | "ease" | "speed";
};

/** Where a measured move has got to at time tS (film seconds). Segments play in order; gaps between them hold. */
export function motionAt(m: Motion | null | undefined, tS: number, o: MotionOptions): Move {
  let out = IDENTITY;
  for (const s of segmentsOf(m, o.shotStart, o.shotEnd)) {
    if (!s.total) continue;
    if (o.from !== undefined && s.end <= o.from + 1e-6) continue;
    if (o.to !== undefined && s.start >= o.to - 1e-6) continue;
    if (tS <= s.start) break;
    const name = easeName(s.ease ?? m?.ease);
    const useSpeed = o.curve === "speed" || ((o.curve ?? "auto") === "auto" && name === "irregular");
    const curve = useSpeed ? speedCurve(m?.speed, o.shotStart, s.start, s.end) : null;
    const p = tS >= s.end ? 1 : curve ? curve(tS) : easing(name)((tS - s.start) / Math.max(1e-6, s.end - s.start));
    out = compose(out, partOfTotal(s.total, p, o.width, o.height));
  }
  return out;
}

/** The measured element box (track) at tS, linearly interpolated, never across [from, to). */
export function trackBoxAt(m: Motion | null | undefined, tS: number, from = -Infinity, to = Infinity): Box | null {
  const pts = (m?.track ?? []).filter((p) => p.t >= from - 1e-6 && p.t < to - 1e-6);
  if (!pts.length) return null;
  if (tS <= pts[0].t) return pts[0].box;
  for (let i = 1; i < pts.length; i++) {
    if (tS <= pts[i].t) {
      const k = (tS - pts[i - 1].t) / (pts[i].t - pts[i - 1].t);
      return pts[i - 1].box.map((v, j) => v + (pts[i].box[j] - v) * k) as Box;
    }
  }
  return pts[pts.length - 1].box;
}

const sign = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}`;

/** One-line label for a move, e.g. "scale_up · dx +1.7% dy −5.8% ×1.131 roll −1.0° · linear". */
export function describeMove(move: string | undefined, total: Total | null | undefined, ease?: string | null): string {
  if (!total) return move ?? "not measured";
  const still = Math.abs(total.dx_pct) < 0.05 && Math.abs(total.dy_pct) < 0.05 && Math.abs(total.scale - 1) < 0.002 && Math.abs(total.roll_deg) < 0.05;
  if (still) return `${move ?? "static"} · hold`;
  return `${move ?? "move"} · dx ${sign(total.dx_pct)}% dy ${sign(total.dy_pct)}% ×${total.scale.toFixed(3)} roll ${sign(total.roll_deg)}° · ${easeName(ease)}`;
}
