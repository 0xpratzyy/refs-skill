// A worked example of a real shot, using the helpers. Register it in ./index.ts ({ 1: ExampleShot }) to see it.
// It sets your headline in the brand font, lands it on the first beat of the picture, and carries it with the
// reference's measured element move. Times are film seconds; frames count from the picture's first frame.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { ShotProps } from "../components/types";
import { BRAND, FONT, TIMELINE } from "../data";
import { interp } from "../lib/ease";
import { beatFrames, beatGrid } from "../lib/frames";
import { motionAt, moveCss } from "../lib/motion";

const GRID = beatGrid(TIMELINE);

export const ExampleShot: React.FC<ShotProps> = ({ shot, part }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const first = shot.from + part.from;
  const t = (first + frame) / fps;
  // the measured element move, from this picture's start
  const move = motionAt(shot.shot.element_motion, t, { width, height, shotStart: shot.startS, shotEnd: shot.endS, from: part.startS, to: part.endS });
  // the first beat inside this picture (or its first frame when there is no grid)
  const land = (beatFrames(GRID, fps).find((f) => f >= first + 6) ?? first + 6) - first;
  const opacity = interp(frame, [land - 6, land + 2], [0, 1], "ease_out");
  const rise = interp(frame, [land - 6, land + 12], [height * 0.04, 0], "ease_out");
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          transform: `${moveCss(move)} translateY(${rise}px)`,
          opacity,
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: height * 0.09,
          letterSpacing: "-0.03em",
          color: BRAND.ink,
        }}
      >
        {BRAND.product}, said in one line.
      </div>
    </AbsoluteFill>
  );
};
