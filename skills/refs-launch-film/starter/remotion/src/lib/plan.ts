// The timeline as <Sequence>s at your fps: one per shot, and one per picture inside a shot.
// Shot boundaries are converted through seconds and tile exactly (no gaps, no overlaps). A cut, dip or flash that the
// reference makes inside a shot (shots[].internal_changes) starts a new part; focus pulls stay as markers.
import { toFrame } from "./frames";
import { SPLIT_TYPES, type Change, type Shot, type Timeline, type Transition } from "./timeline";

export type TransitionPlan = { type: string; frames: number; seconds: number; confidence: number | null } | null;

export type PartPlan = {
  /** 0-based; count = parts in this shot. */
  index: number;
  count: number;
  /** Frames relative to the shot's <Sequence>. */
  from: number;
  durationInFrames: number;
  /** Film seconds, as measured. */
  startS: number;
  endS: number;
  /** The internal change that starts this part (null for the first). */
  opener: Change | null;
};

export type MarkerPlan = Change & { at: number };

export type ShotPlan = {
  n: number;
  shot: Shot;
  /** Absolute frames at your fps. */
  from: number;
  durationInFrames: number;
  startS: number;
  endS: number;
  parts: PartPlan[];
  /** Changes that don't start a new picture (focus pulls, unknown), at absolute frames. */
  markers: MarkerPlan[];
  /** Dips to dark and flashes inside the shot: absolute centre frame and length. */
  dips: { at: number; frames: number; type: string }[];
  transitionIn: TransitionPlan;
  transitionOut: TransitionPlan;
  /** Frames the shot stays mounted after its end, under the next shot's dissolve. */
  tail: number;
};

export type FilmPlan = {
  fps: number;
  srcFps: number;
  durationInFrames: number;
  shots: ShotPlan[];
  /** Absolute frames where a new picture starts (shot starts and internal cuts). */
  cuts: number[];
};

function transition(tr: Transition | null | undefined, srcFps: number, fps: number): TransitionPlan {
  if (!tr) return null;
  // the first shot reports {type: "start", fade: "from_black"} for a fade-in
  const type = tr.type === "start" && tr.fade ? `fade_${tr.fade}` : tr.type;
  const seconds = (tr.frames ?? 0) / srcFps;
  return { type, seconds, frames: toFrame(seconds, fps), confidence: tr.confidence ?? null };
}

export function planFilm(t: Timeline, fps: number, durationInFrames?: number): FilmPlan {
  const srcFps = t.video.fps;
  const total = durationInFrames ?? Math.max(1, toFrame(t.video.duration_s, fps));
  // shot starts at your fps, strictly increasing so a very short shot keeps at least one frame
  const starts: number[] = [];
  t.shots.forEach((s, i) => {
    const f = i === 0 ? 0 : toFrame(s.start, fps);
    starts.push(i === 0 ? 0 : Math.min(total - 1, Math.max(f, starts[i - 1] + 1)));
  });

  const shots: ShotPlan[] = t.shots.map((s, i) => {
    const from = starts[i];
    const to = i + 1 < t.shots.length ? starts[i + 1] : total;
    const dur = Math.max(1, to - from);
    const markers: MarkerPlan[] = [];
    const dips: ShotPlan["dips"] = [];
    const bounds: { rel: number; at: number; c: Change | null }[] = [{ rel: 0, at: s.start, c: null }];
    for (const c of s.internal_changes ?? []) {
      const len = (c.frames ?? 0) / srcFps;
      if (!SPLIT_TYPES.has(c.type)) {
        markers.push({ ...c, at: toFrame(c.t, fps) });
        continue;
      }
      // a dip or flash swaps the picture at its darkest / brightest point, half-way through
      const swap = c.type === "dip_to_dark" || c.type === "flash" ? c.t + len / 2 : c.t;
      if (c.type === "dip_to_dark" || c.type === "flash") dips.push({ at: toFrame(swap, fps), frames: Math.max(1, toFrame(len, fps)), type: c.type });
      const rel = toFrame(swap, fps) - from;
      if (rel > bounds[bounds.length - 1].rel && rel < dur) bounds.push({ rel, at: swap, c });
    }
    const parts: PartPlan[] = bounds.map((b, k) => ({
      index: k,
      count: bounds.length,
      from: b.rel,
      durationInFrames: (k + 1 < bounds.length ? bounds[k + 1].rel : dur) - b.rel,
      startS: b.at,
      endS: k + 1 < bounds.length ? bounds[k + 1].at : s.end,
      opener: b.c,
    }));
    return {
      n: s.n,
      shot: s,
      from,
      durationInFrames: dur,
      startS: s.start,
      endS: s.end,
      parts,
      markers,
      dips,
      transitionIn: transition(s.transition_in, srcFps, fps),
      transitionOut: transition(s.transition_out, srcFps, fps),
      tail: 0,
    };
  });
  // a dissolve into shot i+1 keeps shot i on screen underneath it
  shots.forEach((s, i) => {
    const next = shots[i + 1];
    if (next?.transitionIn?.type === "dissolve") s.tail = Math.min(next.transitionIn.frames, next.durationInFrames);
  });
  const cuts = shots.flatMap((s) => s.parts.map((p) => s.from + p.from)).filter((f) => f > 0);
  return { fps, srcFps, durationInFrames: total, shots, cuts };
}
