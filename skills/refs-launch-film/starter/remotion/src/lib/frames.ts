// Seconds ↔ frames at any fps, the beat grid and the cue sheet in frames.
// The timeline is measured at the reference's fps; your film renders at its own. Convert through seconds, always
// rounding the same way, so a cut at 3.667 s lands on frame 110 at 30 fps and frame 220 at 60 fps.
import type { Cue, Timeline } from "./timeline";

/** Nearest frame for a time in seconds. */
export const toFrame = (seconds: number, fps: number): number => Math.round(seconds * fps + 1e-7);
export const toSeconds = (frame: number, fps: number): number => frame / fps;
/** A frame number at one fps → the same moment at another (e.g. a reference frame at 60 → your frame at 30). */
export const convertFrame = (frame: number, fromFps: number, toFps: number): number => toFrame(frame / fromFps, toFps);
/** A length in frames (at least 1) for a duration in seconds. */
export const framesFor = (seconds: number, fps: number): number => Math.max(1, toFrame(seconds, fps));

/** 00:04.20 style timecode for a frame. */
export function timecode(frame: number, fps: number): string {
  const s = Math.max(0, frame / fps);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${(s - m * 60).toFixed(2).padStart(5, "0")}`;
}

export type BeatGrid = {
  bpm: number | null;
  confidence: number;
  /** True when the measured pulse is trustworthy (confidence ≥ minConfidence). Below it, treat the grid as loose. */
  confident: boolean;
  period: number | null;
  /** Beat times in seconds over the whole film (tracked beats, extended both ways by the beat period). */
  beats: number[];
  /** 0 on downbeats, 1..3 after (4/4 assumed). */
  beatInBar: number[];
  downbeats: number[];
};

/** The reference's beat grid, extended to cover the whole film. Empty when the timeline has no tempo. */
export function beatGrid(t: Timeline, opts: { minConfidence?: number; bpm?: number } = {}): BeatGrid {
  const tempo = t.audio?.tempo ?? null;
  const dur = t.video.duration_s;
  const confidence = tempo?.confidence ?? 0;
  const bpm = opts.bpm ?? tempo?.bpm ?? null;
  const period = opts.bpm ? 60 / opts.bpm : tempo?.beat_period_s ?? (bpm ? 60 / bpm : null);
  const empty: BeatGrid = { bpm, confidence, confident: false, period, beats: [], beatInBar: [], downbeats: [] };
  if (!period || period <= 0.15) return empty;
  let beats = !opts.bpm && tempo?.beats?.length ? [...tempo.beats].sort((a, b) => a - b) : [];
  if (!beats.length) {
    const first = tempo?.first_downbeat_s ?? 0;
    beats = [first];
  }
  while (beats[0] - period >= -1e-6) beats.unshift(beats[0] - period);
  while (beats[beats.length - 1] + period < dur - 1e-6) beats.push(beats[beats.length - 1] + period);
  // bar phase from the first measured downbeat (or the first beat)
  const db0 = tempo?.downbeats?.[0] ?? tempo?.first_downbeat_s ?? beats[0];
  let i0 = 0;
  beats.forEach((b, i) => {
    if (Math.abs(b - db0) < Math.abs(beats[i0] - db0)) i0 = i;
  });
  const beatInBar = beats.map((_, i) => (((i - i0) % 4) + 4) % 4);
  return {
    bpm: bpm ?? 60 / period,
    confidence,
    confident: !!opts.bpm || confidence >= (opts.minConfidence ?? 0.5),
    period,
    beats: beats.map((b) => Math.max(0, b)),
    beatInBar,
    downbeats: beats.filter((_, i) => beatInBar[i] === 0).map((b) => Math.max(0, b)),
  };
}

export const beatFrames = (grid: BeatGrid, fps: number): number[] => grid.beats.map((s) => toFrame(s, fps));
export const downbeatFrames = (grid: BeatGrid, fps: number): number[] => grid.downbeats.map((s) => toFrame(s, fps));

/** Where a frame sits on the grid: the last beat at or before it, its place in the bar, and seconds since it. */
export function beatAt(frame: number, fps: number, grid: BeatGrid): { index: number; inBar: number; sinceS: number } | null {
  const t = frame / fps;
  let lo = -1;
  for (let i = 0; i < grid.beats.length && grid.beats[i] <= t + 1e-6; i++) lo = i;
  if (lo < 0) return null;
  return { index: lo, inBar: grid.beatInBar[lo], sinceS: t - grid.beats[lo] };
}

export type CueFrame = Cue & { frame: number };

/** The cue sheet at your fps, strongest first filtering optional: {minStrength: 0.5, kinds: ["hit", "whoosh"]}. */
export function cueFrames(t: Timeline, fps: number, opts: { minStrength?: number; kinds?: string[] } = {}): CueFrame[] {
  return (t.audio?.cues ?? [])
    .filter((c) => (c.strength ?? 1) >= (opts.minStrength ?? 0))
    .filter((c) => !opts.kinds || opts.kinds.includes(c.kind ?? "unknown"))
    .map((c) => ({ ...c, frame: toFrame(c.t, fps) }))
    .sort((a, b) => a.frame - b.frame);
}
