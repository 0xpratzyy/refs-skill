// The measured transitions, at your fps.
//   ShotIn wraps a shot: dissolve (crossfade with the shot before), whip, zoom and wipe play over its first frames.
//   TransitionLayer sits above the picture: fades from/to black or white, flashes, and dips inside shots.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { easing } from "../lib/ease";
import type { FilmPlan, ShotPlan } from "../lib/plan";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const ShotIn: React.FC<{ shot: ShotPlan; children: React.ReactNode }> = ({ shot, children }) => {
  const frame = useCurrentFrame(); // relative to the shot
  const { width } = useVideoConfig();
  const ti = shot.transitionIn;
  const style: React.CSSProperties = {};
  if (ti && ti.frames > 0 && frame < ti.frames) {
    const p = easing("ease_out")(clamp01(frame / ti.frames));
    if (ti.type === "dissolve") style.opacity = p;
    if (ti.type === "whip") {
      style.transform = `translateX(${((1 - p) * 0.35 * width).toFixed(1)}px)`;
      style.filter = `blur(${((1 - p) * 24).toFixed(1)}px)`;
    }
    if (ti.type === "zoom") style.transform = `scale(${(1 + 0.25 * (1 - p)).toFixed(4)})`;
    if (ti.type === "wipe") style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)`;
  }
  // under the next shot's dissolve
  if (shot.tail > 0 && frame >= shot.durationInFrames) style.opacity = 1 - clamp01((frame - shot.durationInFrames + 1) / shot.tail);
  return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
};

export const TransitionLayer: React.FC<{ plan: FilmPlan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  let black = 0;
  let white = 0;
  for (const s of plan.shots) {
    const ti = s.transitionIn;
    if (ti && ti.frames > 0) {
      const k = (frame - s.from) / ti.frames;
      if (k >= 0 && k < 1) {
        if (ti.type === "fade_from_black") black = Math.max(black, 1 - k);
        if (ti.type === "fade_from_white" || ti.type === "flash") white = Math.max(white, 1 - k);
      }
    }
    const to = s.transitionOut;
    if (to && to.frames > 0) {
      const end = s.from + s.durationInFrames;
      const k = (frame - (end - to.frames) + 1) / to.frames;
      if (k > 0 && k <= 1) {
        if (to.type === "fade_to_black") black = Math.max(black, k);
        if (to.type === "fade_to_white") white = Math.max(white, k);
      }
    }
    for (const d of s.dips) {
      const k = Math.abs(frame - d.at) / Math.max(1, d.frames / 2);
      if (k < 1) {
        if (d.type === "dip_to_dark") black = Math.max(black, 1 - k);
        else white = Math.max(white, 1 - k);
      }
    }
  }
  return (
    <>
      {black > 0 && <AbsoluteFill style={{ backgroundColor: "#000", opacity: black }} />}
      {white > 0 && <AbsoluteFill style={{ backgroundColor: "#fff", opacity: white }} />}
    </>
  );
};
