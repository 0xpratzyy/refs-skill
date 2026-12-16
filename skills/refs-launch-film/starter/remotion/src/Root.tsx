import React from "react";
import { Composition } from "remotion";
import { BRAND, TIMELINE, resolveOutput } from "./data";
import { Film, type FilmProps } from "./Film";

// Size, fps and length come from timeline.json + brand.json "output". Override per render without editing files:
//   npx remotion render Film ../out/remotion.mp4 --props='{"size": "1080x1920", "fps": 60, "motionBlur": false, "hud": false}'
const defaults: FilmProps = {
  size: BRAND.output.size,
  fps: BRAND.output.fps,
  motionBlur: BRAND.output.motionBlur,
  blurSamples: BRAND.output.blurSamples,
  shutterAngle: BRAND.output.shutterAngle,
  hud: true,
};
const out = resolveOutput(TIMELINE, defaults.size, defaults.fps);

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Film"
    component={Film}
    width={out.width}
    height={out.height}
    fps={out.fps}
    durationInFrames={out.durationInFrames}
    defaultProps={defaults}
    calculateMetadata={({ props }) => resolveOutput(TIMELINE, props.size, props.fps)}
  />
);
