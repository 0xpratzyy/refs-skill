// Timing overlay: timecode, frame, the beat (dots flash on each beat), cue flashes, and a strip with every shot,
// picture change, cue and beat against the playhead. Turn it off for a clean render: --props='{"hud": false}'.
import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND, MONO, TIMELINE } from "../data";
import { beatAt, beatFrames, beatGrid, cueFrames, timecode } from "../lib/frames";
import type { FilmPlan } from "../lib/plan";
import { rgba } from "./color";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const Hud: React.FC<{ plan: FilmPlan }> = ({ plan }) => {
  const frame = Math.floor(useCurrentFrame());
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  const grid = useMemo(() => beatGrid(TIMELINE), []);
  const beats = useMemo(() => beatFrames(grid, fps), [grid, fps]);
  const cues = useMemo(() => cueFrames(TIMELINE, fps), [fps]);
  const b = beatAt(frame, fps, grid);
  const flash = b ? clamp01(1 - b.sinceS / 0.22) : 0;
  const cue = [...cues].reverse().find((c) => c.frame <= frame && frame - c.frame < fps * 0.6);
  const accent = BRAND.accents[0];
  const x0 = 48 * u;
  const w = width - 96 * u;
  const X = (f: number) => x0 + (f / durationInFrames) * w;
  const barY = height - 58 * u;
  const text = (size: number, color = rgba(BRAND.ink, 0.8)): React.CSSProperties => ({ fontFamily: MONO, fontSize: size * u, color, letterSpacing: "0.02em", whiteSpace: "nowrap" });

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 48 * u, top: 36 * u }}>
        <div style={text(20)}>
          {TIMELINE.ref} · {width}×{height} · {fps} fps · ref {TIMELINE.video.width}×{TIMELINE.video.height} @{plan.srcFps}
        </div>
        <div style={{ ...text(16, rgba(BRAND.ink, 0.5)), marginTop: 6 * u }}>
          {plan.shots.length} shot{plan.shots.length === 1 ? "" : "s"} · {plan.cuts.length + 1} pictures ·{" "}
          {grid.beats.length ? `${grid.bpm?.toFixed(1)} bpm ${grid.confident ? "" : "(loose)"}` : "no tempo"} · {cues.length} cues
        </div>
      </div>

      <div style={{ position: "absolute", right: 48 * u, top: 30 * u, textAlign: "right" }}>
        <div style={{ ...text(40, BRAND.ink), fontWeight: 600 }}>{timecode(frame, fps)}</div>
        <div style={text(18, rgba(BRAND.ink, 0.6))}>
          f{frame} / {durationInFrames}
        </div>
        {grid.beats.length > 0 && (
          <div style={{ display: "flex", gap: 10 * u, justifyContent: "flex-end", marginTop: 12 * u }}>
            {[0, 1, 2, 3].map((i) => {
              const on = b?.inBar === i;
              return (
                <div
                  key={i}
                  style={{
                    width: 14 * u,
                    height: 14 * u,
                    borderRadius: 7 * u,
                    background: on ? accent : rgba(BRAND.ink, 0.18),
                    transform: `scale(${on ? 1 + 0.6 * flash : 1})`,
                    opacity: grid.confident ? 1 : 0.6,
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      {cue && (
        <div style={{ position: "absolute", right: 48 * u, bottom: 96 * u, opacity: 1 - (frame - cue.frame) / (fps * 0.6), ...text(24, accent) }}>
          CUE {cue.kind ?? "?"} · {(cue.strength ?? 0).toFixed(2)} · f{cue.frame}
        </div>
      )}

      {/* the strip: shots alternate tone, picture changes tick, cues above, beats below */}
      {plan.shots.map((s, i) => (
        <div key={s.n} style={{ position: "absolute", left: X(s.from), width: X(s.from + s.durationInFrames) - X(s.from), top: barY, height: 8 * u, background: rgba(BRAND.ink, i % 2 ? 0.14 : 0.24) }} />
      ))}
      {plan.cuts.map((f) => (
        <div key={`c${f}`} style={{ position: "absolute", left: X(f) - u, top: barY - 6 * u, width: 2 * u, height: 20 * u, background: BRAND.ink }} />
      ))}
      {plan.shots.flatMap((s) => s.markers).map((m, i) => (
        <div key={`m${i}`} style={{ position: "absolute", left: X(m.at) - 4 * u, top: barY - 14 * u, width: 8 * u, height: 8 * u, transform: "rotate(45deg)", border: `${u}px solid ${rgba(BRAND.ink, 0.7)}` }} />
      ))}
      {cues.map((c, i) => (
        <div key={`q${i}`} style={{ position: "absolute", left: X(c.frame) - u, top: barY - 18 * u, width: 2 * u, height: 12 * u * (0.5 + 0.5 * (c.strength ?? 1)), background: accent }} />
      ))}
      {beats.map((f, i) => (
        <div key={`b${i}`} style={{ position: "absolute", left: X(f) - 0.5 * u, top: barY + 12 * u, width: u, height: grid.beatInBar[i] === 0 ? 10 * u : 5 * u, background: rgba(BRAND.ink, grid.confident ? 0.6 : 0.3) }} />
      ))}
      <div style={{ position: "absolute", left: X(frame) - u, top: barY - 22 * u, width: 2 * u, height: 48 * u, background: accent }} />
    </AbsoluteFill>
  );
};
