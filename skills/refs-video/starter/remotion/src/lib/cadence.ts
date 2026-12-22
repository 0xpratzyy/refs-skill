// Animate on twos or threes when the reference does. The timeline measures cadence per shot (and film-wide):
//   cadence = {label: "ones" | "twos" | "threes", unique_fps, hold_share, confidence, optional}
// "optional" or a low confidence means the measurement saw too few moving frames: animate on ones (every frame).
import React from "react";
import { Freeze, useCurrentFrame } from "remotion";
import type { Cadence } from "./timeline";

const STEP: Record<string, number> = { ones: 1, twos: 2, threes: 3, fours: 4 };

/** How many output frames to hold each drawing for. 1 = animate every frame. */
export function cadenceStep(
  c: Cadence | null | undefined,
  outFps: number,
  refFps: number,
  opts: { minConfidence?: number; force?: boolean } = {},
): number {
  if (!c) return 1;
  const trusted = opts.force || ((c.confidence ?? 0) >= (opts.minConfidence ?? 0.4) && !c.optional);
  if (!trusted) return 1;
  const drawingsPerSecond = c.unique_fps ?? refFps / (STEP[c.label ?? "ones"] ?? 1);
  return Math.max(1, Math.round(outFps / Math.max(1, drawingsPerSecond)));
}

/** The frame a held drawing shows: heldFrame(7, 3) = 6. offset shifts the grid (e.g. the shot's first frame). */
export const heldFrame = (frame: number, step: number, offset = 0): number =>
  step <= 1 ? frame : offset + Math.floor((frame - offset + 1e-6) / step) * step;

/** Wrap anything that should move on twos/threes: <OnCadence step={2}><Title /></OnCadence>.
 *  Held drawings get no motion blur, which is what stop-motion and on-twos animation look like. */
export const OnCadence: React.FC<{ step: number; children: React.ReactNode }> = ({ step, children }) => {
  const frame = useCurrentFrame();
  if (step <= 1) return React.createElement(React.Fragment, null, children);
  return React.createElement(Freeze, { frame: heldFrame(frame, step), children });
};
