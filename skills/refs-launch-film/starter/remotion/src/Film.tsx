// The film: one <Sequence> per shot, one nested <Sequence> per picture inside it, all timed from timeline.json at
// your fps. Each picture renders your component for that shot (src/shots/index.ts) or a labelled placeholder.
import { CameraMotionBlur } from "@remotion/motion-blur";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Html5Audio, Sequence, continueRender, delayRender, getStaticFiles, staticFile, useVideoConfig } from "remotion";
import { Hud } from "./components/Hud";
import { Placeholder } from "./components/Placeholder";
import { ShotIn, TransitionLayer } from "./components/Transitions";
import { BRAND, FONT, TIMELINE } from "./data";
import { planFilm, type FilmPlan, type ShotPlan } from "./lib/plan";
import { SHOTS } from "./shots";

export type FilmProps = {
  /** "1920x1080", "9:16" or null (the reference's aspect at 1080p). */
  size: string | null;
  /** null = the reference's fps. */
  fps: number | null;
  /** The one motion-blur switch. Samples = renders per frame; shutterAngle 180 = film look. */
  motionBlur: boolean;
  blurSamples: number;
  shutterAngle: number;
  /** Timing overlay (timecode, beats, cues, strip). */
  hud: boolean;
};

const hasStatic = (name: string | null) => !!name && getStaticFiles().some((f) => f.name === name);

/** Loads brand.json's font_file (copied into public/ by sync-assets.mjs) before any frame renders. */
function useBrandFont() {
  const [handle] = useState(() => (hasStatic(BRAND.fontFile) ? delayRender(`Loading font ${BRAND.font}`) : null));
  useEffect(() => {
    if (handle === null || !BRAND.fontFile) return;
    const face = new FontFace(BRAND.font, `url("${staticFile(BRAND.fontFile)}")`);
    face
      .load()
      .then((f) => document.fonts.add(f))
      .catch((e) => console.error(`Could not load ${BRAND.fontFile}:`, e))
      .finally(() => continueRender(handle));
  }, [handle]);
}

const Shot: React.FC<{ plan: FilmPlan; shot: ShotPlan }> = ({ plan, shot }) => {
  const Custom = SHOTS[shot.n];
  return (
    <Sequence from={shot.from} durationInFrames={shot.durationInFrames + shot.tail} name={`Shot ${shot.n}`}>
      <ShotIn shot={shot}>
        {shot.parts.map((part) => (
          <Sequence
            key={part.index}
            from={part.from}
            durationInFrames={part.durationInFrames + (part.index === part.count - 1 ? shot.tail : 0)}
            name={part.count > 1 ? `Shot ${shot.n} · part ${part.index + 1}/${part.count}` : `Shot ${shot.n}`}
          >
            {Custom ? <Custom plan={plan} shot={shot} part={part} /> : <Placeholder plan={plan} shot={shot} part={part} />}
          </Sequence>
        ))}
      </ShotIn>
    </Sequence>
  );
};

export const Film: React.FC<FilmProps> = ({ motionBlur, blurSamples, shutterAngle, hud }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const plan = useMemo(() => planFilm(TIMELINE, fps, durationInFrames), [fps, durationInFrames]);
  useBrandFont();
  const picture = (
    <AbsoluteFill>
      {plan.shots.map((s) => (
        <Shot key={s.n} plan={plan} shot={s} />
      ))}
    </AbsoluteFill>
  );
  return (
    // the background stays outside the blur: it doesn't move, and summing it per sample would band dark colours
    <AbsoluteFill style={{ backgroundColor: BRAND.bg, color: BRAND.ink, fontFamily: FONT }}>
      {motionBlur && blurSamples > 1 ? (
        <CameraMotionBlur samples={blurSamples} shutterAngle={shutterAngle}>
          {picture}
        </CameraMotionBlur>
      ) : (
        picture
      )}
      <TransitionLayer plan={plan} />
      {hud && <Hud plan={plan} />}
      {hasStatic("audio/master.wav") && <Html5Audio src={staticFile("audio/master.wav")} />}
    </AbsoluteFill>
  );
};
