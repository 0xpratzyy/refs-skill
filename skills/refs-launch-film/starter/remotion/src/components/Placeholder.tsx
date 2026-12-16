// The labelled stand-in for one picture of one shot. Replace it shot by shot (see src/shots/index.ts).
// What it draws, all from the timeline:
//   - a grid moved by the measured CAMERA move,
//   - an ELEMENT card moved by the measured element move (on twos/threes if the reference animates that way),
//   - the measured element track (dashed), the measured type boxes at their cap height, focus pulls as blur,
//   - an info panel: shot, part, times and frames, transition in, camera, element, changes, beat, cadence,
//   - on the last picture, an end card from brand.json (logo + CTA).
import React from "react";
import { AbsoluteFill, Img, getStaticFiles, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND, FONT, MONO, TIMELINE } from "../data";
import { cadenceStep, heldFrame } from "../lib/cadence";
import { beatAt, beatGrid } from "../lib/frames";
import { describeMove, motionAt, moveCss, segmentsOf, trackBoxAt } from "../lib/motion";
import type { Box, MotionSegment } from "../lib/timeline";
import { rgba } from "./color";
import type { ShotProps } from "./types";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const GRID = beatGrid(TIMELINE);

/** The element's typical box in a picture: the per-side median of its measured track (robust to dark or busy frames). */
function medianBox(track: { t: number; box: Box }[] | null | undefined, from: number, to: number): Box | null {
  const boxes = (track ?? []).filter((p) => p.t >= from - 1e-6 && p.t < to - 1e-6).map((p) => p.box);
  if (!boxes.length) return null;
  const med = (i: number) => {
    const v = boxes.map((b) => b[i]).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)];
  };
  return [med(0), med(1), med(2), med(3)];
}

export const Placeholder: React.FC<ShotProps> = ({ plan, shot, part }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  const s = shot.shot;
  const first = shot.from + part.from; // absolute frame of this picture's first frame
  const t = (first + frame) / fps; // film seconds (fractional between frames under motion blur: motion follows it)
  const tf = Math.floor(first + frame + 1e-6) / fps; // the frame's own time: text and labels follow it, so they never smear
  const step = cadenceStep(s.cadence ?? TIMELINE.video.cadence, fps, plan.srcFps);
  const tHeld = (first + heldFrame(frame, step)) / fps;
  const o = { width, height, shotStart: s.start, shotEnd: s.end, from: part.startS, to: part.endS };
  const picture = plan.shots.slice(0, plan.shots.indexOf(shot)).reduce((a, x) => a + x.parts.length, 0) + part.index;
  const flip = picture % 2 === 1; // every other picture mirrors the layout
  const cam = motionAt(s.camera, t, o);
  const el = motionAt(s.element_motion, tHeld, o);
  const box0: Box = medianBox(s.element_motion?.track, part.startS, part.endS) ?? s.element_motion?.region ?? (flip ? [0.5, 0.18, 0.34, 0.38] : [0.16, 0.18, 0.34, 0.38]);
  const live = trackBoxAt(s.element_motion, t, part.startS, part.endS);
  const accent = BRAND.accents[0];
  const accent2 = BRAND.accents[1] ?? accent;
  const isEnd = shot === plan.shots[plan.shots.length - 1] && part.index === part.count - 1;
  const px = (b: Box): React.CSSProperties => ({ position: "absolute", left: b[0] * width, top: b[1] * height, width: b[2] * width, height: b[3] * height });
  const inPart = (seg: MotionSegment) => seg.end > part.startS + 1e-6 && seg.start < part.endS - 1e-6;

  // focus pulls inside this picture: "comes into focus" starts blurred, "goes out of focus" ends blurred
  const blurMax = (s.focus?.blur_px_1080 ?? 6) * (height / 1080);
  const pulls = shot.markers.filter((m) => m.type === "focus_pull" && m.t >= part.startS && m.t < part.endS);
  const into = (what?: string) => /into focus/i.test(what ?? "");
  let blur = pulls.length && into(pulls[0].what) ? blurMax : 0;
  for (const m of pulls) {
    if (t < m.t) break;
    const k = clamp01((t - m.t) / Math.max(1 / plan.srcFps, (m.frames ?? 1) / plan.srcFps));
    blur = into(m.what) ? blurMax * (1 - k) : blurMax * k;
  }

  // type the reference shows during this picture, at its measured box and cap height
  const texts = (s.text ?? []).filter((x) => x.box && tf >= x.first && tf < x.last + 0.25 && tf >= part.startS);
  const endBox = isEnd ? [...(s.text ?? [])].filter((x) => x.box && x.last + 0.25 > part.startS).sort((a, b) => b.box![3] - a.box![3])[0] : undefined;

  // labels
  const ti = shot.transitionIn;
  const inLabel =
    part.index === 0
      ? ti
        ? `${ti.type}${ti.frames ? ` · ${ti.frames} f (${ti.seconds.toFixed(2)} s)` : ""}`
        : "—"
      : `${part.opener?.type ?? "cut"} inside shot ${shot.n}${part.opener?.what ? ` · ${part.opener.what}` : ""}`;
  const camSegs = segmentsOf(s.camera, s.start, s.end).filter(inPart);
  const elSegs = segmentsOf(s.element_motion, s.start, s.end).filter(inPart);
  const camLabel = camSegs.length ? camSegs.map((g) => describeMove(g.move, g.total, g.ease)).join("  →  ") : describeMove(s.camera?.move, s.camera?.total, s.camera?.ease);
  const elLabel = elSegs.length ? elSegs.map((g) => describeMove(g.move, g.total, g.ease)).join("  →  ") : s.element_motion ? "still in this picture" : "not measured";
  const changes = shot.markers.filter((m) => m.t >= part.startS && m.t < part.endS).map((m) => `${m.t.toFixed(2)} s ${m.type}${m.what ? `: ${m.what}` : ""}`);
  const b = beatAt(Math.floor(first + frame + 1e-6), fps, GRID);
  const beatLabel = s.beat
    ? s.beat
    : GRID.beats.length
      ? `${b ? `beat ${b.inBar + 1} of the bar` : "before the first beat"} · ${GRID.bpm?.toFixed(1)} bpm${GRID.confident ? "" : ` (loose grid, conf ${GRID.confidence.toFixed(2)})`}`
      : "no tempo measured";
  const cad = s.cadence ?? TIMELINE.video.cadence;
  const cadLabel = cad
    ? `${step === 1 ? "every frame" : `held ${step} frames`} · reference ${cad.label ?? "?"}, conf ${(cad.confidence ?? 0).toFixed(2)}${cad.optional ? ", optional" : ""}`
    : "every frame";
  const last = first + part.durationInFrames - 1;
  const refA = Math.round(part.startS * plan.srcFps);
  const refB = Math.round(part.endS * plan.srcFps) - 1;
  const rows: [string, string][] = [
    ["TIME", `${part.startS.toFixed(3)}–${part.endS.toFixed(3)} s · f${first}–${last} · ${part.durationInFrames} f @${fps} · ref f${refA}–${refB} @${plan.srcFps}`],
    ["IN", inLabel],
    ["CAMERA", camLabel],
    ["ELEMENT", elLabel],
    ...(changes.length ? ([["CHANGES", changes.join(" · ")]] as [string, string][]) : []),
    ["BEAT", beatLabel],
    ["CADENCE", cadLabel],
  ];

  const hasLogo = BRAND.logo !== null && getStaticFiles().some((f) => f.name === BRAND.logo);
  const endIn = clamp01((t - part.startS) / 0.5);
  const mono = (size: number, color = rgba(BRAND.ink, 0.86)): React.CSSProperties => ({ fontFamily: MONO, fontSize: size * u, color, letterSpacing: "0.02em", whiteSpace: "nowrap" });

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* CAMERA: an oversized grid carried by the measured camera move */}
      <AbsoluteFill style={{ transform: moveCss(cam), transformOrigin: "50% 50%" }}>
        <div
          style={{
            position: "absolute",
            left: -0.3 * width,
            top: -0.3 * height,
            width: 1.6 * width,
            height: 1.6 * height,
            backgroundImage: `linear-gradient(${rgba(BRAND.ink, 0.07)} ${u}px, transparent ${u}px), linear-gradient(90deg, ${rgba(BRAND.ink, 0.07)} ${u}px, transparent ${u}px)`,
            backgroundSize: `${120 * u}px ${120 * u}px`,
            backgroundPosition: `${((0.3 * width) % (120 * u)) + (flip ? 60 * u : 0)}px ${((0.3 * height) % (120 * u)) + (flip ? 60 * u : 0)}px`,
          }}
        />
        <div style={{ position: "absolute", left: width / 2 - 24 * u, top: height / 2, width: 48 * u, height: u, background: rgba(BRAND.ink, 0.35) }} />
        <div style={{ position: "absolute", left: width / 2, top: height / 2 - 24 * u, width: u, height: 48 * u, background: rgba(BRAND.ink, 0.35) }} />
      </AbsoluteFill>

      {/* the picture's number, large and faint: shot.part. Layout flips on every other picture, so a cut reads as
          a cut, to you and to measure.mjs (which looks for most of the old picture disappearing). */}
      <div
        style={{
          position: "absolute",
          [flip ? "left" : "right"]: 0.05 * width,
          top: "50%",
          transform: "translateY(-50%)",
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 0.42 * height,
          lineHeight: 1,
          letterSpacing: "-0.04em",
          color: rgba(BRAND.ink, 0.07),
        }}
      >
        {part.count > 1 ? `${shot.n}.${part.index + 1}` : shot.n}
      </div>

      {/* measured track of the moving element (dashed) */}
      {live && !isEnd && (
        <div style={{ ...px(live), border: `${1.5 * u}px dashed ${rgba(BRAND.ink, 0.32)}` }}>
          <div style={{ ...mono(14, rgba(BRAND.ink, 0.5)), position: "absolute", left: 0, top: -22 * u }}>measured track</div>
        </div>
      )}

      {/* ELEMENT: your moving thing, carried by the measured element move */}
      {!isEnd && (
        <div
          style={{
            ...px(box0),
            transform: moveCss(el),
            transformOrigin: "50% 50%",
            border: `${2 * u}px solid ${accent}`,
            background: rgba(accent, 0.1),
            borderRadius: 6 * u,
            filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined,
            padding: 14 * u,
            boxSizing: "border-box",
            overflow: "hidden",
          }}
        >
          <div style={{ ...mono(18, accent), fontWeight: 600 }}>ELEMENT</div>
          <div style={{ ...mono(14, rgba(BRAND.ink, 0.75)), whiteSpace: "normal", marginTop: 6 * u }}>{s.element_motion?.move ?? "your element"}</div>
        </div>
      )}

      {/* type: the reference's words at their measured box and size (swap in your copy) */}
      {texts
        .filter((x) => x !== endBox)
        .map((x, i) => {
          const cap = x.cap_h_px_1080 ?? x.box![3] * 1080 * 0.6;
          return (
            <div key={i} style={{ ...px(x.box!), border: `${u}px dashed ${rgba(accent2, 0.7)}`, display: "flex", alignItems: "center" }}>
              <div style={{ ...mono(13, accent2), position: "absolute", left: 0, top: -20 * u }}>
                TEXT · cap {Math.round(cap)} px@1080{x.angle_deg ? ` · tilt ${x.angle_deg.toFixed(0)}°` : ""}
              </div>
              <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: ((cap * height) / 1080) / 0.72, lineHeight: 1, color: BRAND.ink, whiteSpace: "nowrap" }}>{x.text}</span>
            </div>
          );
        })}

      {/* END CARD on the last picture: logo where the reference put its wordmark, CTA below */}
      {isEnd && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: endBox ? (endBox.box![1] + endBox.box![3] / 2) * height : height / 2,
            transform: `translateY(-50%) translateY(${(1 - endIn) * 12 * u}px)`,
            opacity: endIn,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 18 * u,
          }}
        >
          <div style={mono(14, accent)}>END CARD · logo and CTA from brand.json</div>
          {hasLogo ? (
            <Img src={staticFile(BRAND.logo!)} style={{ height: Math.max(64 * u, (endBox?.box![3] ?? 0.08) * height * 1.2) }} />
          ) : (
            <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 96 * u, color: BRAND.ink, letterSpacing: "-0.03em" }}>{BRAND.product}</div>
          )}
          {BRAND.ctaText && <div style={{ fontFamily: FONT, fontSize: 40 * u, fontWeight: 500, color: BRAND.ink }}>{BRAND.ctaText}</div>}
          {BRAND.ctaUrl && <div style={mono(26, rgba(BRAND.ink, 0.7))}>{BRAND.ctaUrl}</div>}
        </div>
      )}

      {/* info panel */}
      <div
        style={{
          position: "absolute",
          [flip ? "right" : "left"]: 48 * u,
          bottom: 104 * u,
          maxWidth: width - 96 * u,
          padding: `${18 * u}px ${22 * u}px`,
          background: rgba("#000000", 0.55),
          [flip ? "borderRight" : "borderLeft"]: `${3 * u}px solid ${accent}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 * u, marginBottom: 10 * u }}>
          <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 64 * u, lineHeight: 1, color: BRAND.ink, letterSpacing: "-0.02em" }}>Shot {shot.n}</span>
          <span style={mono(22, accent)}>{part.count > 1 ? `PART ${part.index + 1} OF ${part.count}` : "ONE PICTURE"}</span>
          {s.beat && <span style={mono(22, rgba(BRAND.ink, 0.7))}>“{s.beat}”</span>}
        </div>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: "flex", gap: 14 * u, lineHeight: 1.55 }}>
            <span style={{ ...mono(17, rgba(BRAND.ink, 0.5)), width: 110 * u, flexShrink: 0 }}>{k}</span>
            <span style={{ ...mono(17), whiteSpace: "normal" }}>{v}</span>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
