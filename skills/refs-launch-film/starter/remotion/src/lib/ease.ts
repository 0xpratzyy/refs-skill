// The blueprint's ease names as cubic-beziers, and interpolate() wrappers that take those names.
// Names come as "ease_out" in the timeline and "ease-out" in the plates; both work, as do easeOut / in / out / inOut.
import { Easing, interpolate } from "remotion";

export type EaseName = "linear" | "ease_in" | "ease_out" | "ease_in_out" | "hold";

/** CSS's standard curves. For a snappier, more "designed" feel swap ease_out for [0.22, 1, 0.36, 1]. */
export const BEZIER: Record<Exclude<EaseName, "hold">, readonly [number, number, number, number]> = {
  linear: [0, 0, 1, 1],
  ease_in: [0.42, 0, 1, 1],
  ease_out: [0, 0, 0.58, 1],
  ease_in_out: [0.42, 0, 0.58, 1],
};

/** Normalise any spelling to a blueprint ease name. "irregular" means the measured speed curve is not a clean ease
 *  (motion.ts then follows the measured speed profile instead). */
export function easeName(name?: string | null): EaseName | "irregular" {
  const k = String(name ?? "linear")
    .trim()
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (k === "irregular" || k === "complex") return "irregular";
  if (k === "hold" || k === "static" || k === "none" || k === "step") return "hold";
  if (/^(ease_)?in_?out$/.test(k) || k === "ease") return "ease_in_out";
  if (/^(ease_)?in$/.test(k)) return "ease_in";
  if (/^(ease_)?out$/.test(k)) return "ease_out";
  return "linear";
}

/** An easing function for interpolate(). "hold" stays put, then lands at the end; "irregular" falls back to ease_in_out. */
export function easing(name?: string | null): (t: number) => number {
  const n = easeName(name);
  if (n === "hold") return (t: number) => (t >= 1 ? 1 : 0);
  const b = BEZIER[n === "irregular" ? "ease_in_out" : n];
  return Easing.bezier(b[0], b[1], b[2], b[3]);
}

/** The same curve for CSS (HTML route, or style transitions). */
export function cssEase(name?: string | null): string {
  const n = easeName(name);
  if (n === "hold") return "steps(1, end)";
  const b = BEZIER[n === "irregular" ? "ease_in_out" : n];
  return `cubic-bezier(${b.join(", ")})`;
}

/** 0 → 1 across [from, to] (frames or seconds, as long as both agree), eased and clamped. */
export function progress(x: number, range: readonly [number, number], ease?: string | null): number {
  const [a, b] = range;
  if (b <= a) return x >= b ? 1 : 0;
  return interpolate(x, [a, b], [0, 1], { easing: easing(ease), extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

/** interpolate() with a blueprint ease name: interp(frame, [10, 40], [0, 1], "ease_out"). */
export function interp(x: number, range: readonly [number, number], output: readonly [number, number], ease?: string | null): number {
  return output[0] + (output[1] - output[0]) * progress(x, range, ease);
}
