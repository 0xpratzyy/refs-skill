// The Refs timeline (get_blueprint(REF, format: "json") → timeline), typed, plus a normaliser that accepts:
//   - the bare timeline object (what timeline.json should hold),
//   - the whole get_blueprint JSON answer (it unwraps .timeline),
//   - a hand-written minimal one: {"video": {"width", "height", "fps", "duration_s"}, "shots": [{"start", "end"}]}.
// Every field except shots[].start/end is optional. Units: seconds, % of frame width (x) / height (y), boxes as
// [x, y, w, h] fractions of the frame, frames at video.fps with end_frame exclusive.

export type Box = [number, number, number, number];

/** A measured move over a stretch of time: dx/dy in % of frame width/height, scale multiplies, roll in degrees. */
export type Total = { dx_pct: number; dy_pct: number; scale: number; roll_deg: number; seconds?: number };

export type MotionSegment = {
  start: number;
  end: number;
  move?: string;
  ease?: string | null;
  total?: Total | null;
};

export type Motion = {
  move?: string;
  ease?: string | null;
  confidence?: number | null;
  pan_x_pct_s?: number | null;
  pan_y_pct_s?: number | null;
  zoom_per_s?: number | null;
  roll_deg_s?: number | null;
  /** Speed in 0.1 s bins from the shot start, normalised to the shot's peak. */
  speed?: number[] | null;
  peak_speed_pct_s?: number | null;
  total?: Total | null;
  segments?: MotionSegment[] | null;
  /** element_motion only: where the moving thing is. */
  region?: Box | null;
  track?: { t: number; box: Box; moving?: boolean }[] | null;
};

export type Transition = { type: string; frames?: number | null; confidence?: number | null; fade?: string | null };
export type Change = { t: number; frame?: number; type: string; frames?: number | null; confidence?: number | null; what?: string };
export type TextItem = {
  text: string;
  first: number;
  last: number;
  box?: Box | null;
  cap_h_px_1080?: number | null;
  line_h_pct?: number | null;
  angle_deg?: number | null;
};
export type Cadence = { label?: string | null; unique_fps?: number | null; hold_share?: number | null; confidence?: number | null; optional?: boolean | null };
export type Focus = { box?: Box | null; blur_px_1080?: number | null; in_focus_share?: number | null; confidence?: number | null };

export type Shot = {
  n: number;
  start: number;
  end: number;
  start_frame?: number;
  end_frame?: number;
  transition_in?: Transition | null;
  transition_out?: Transition | null;
  camera?: Motion | null;
  element_motion?: Motion | null;
  internal_changes?: Change[] | null;
  text?: TextItem[] | null;
  cadence?: Cadence | null;
  focus?: Focus | null;
  luma?: { mean?: number; p95?: number } | null;
  /** Optional, yours: the story beat from the blueprint's beat sheet (plate 4), e.g. "Promise". Shown on the placeholder. */
  beat?: string;
};

export type Cue = { t: number; kind?: string; strength?: number; near_cut?: boolean; on_beat?: boolean; shot?: number; dur_s?: number };
export type Tempo = {
  bpm?: number | null;
  confidence?: number | null;
  first_downbeat_s?: number | null;
  beats?: number[] | null;
  downbeats?: number[] | null;
  beat_period_s?: number | null;
};

export type Timeline = {
  ref: string;
  video: { width: number; height: number; fps: number; duration_s: number; aspect?: string; cadence?: Cadence | null };
  shots: Shot[];
  brightness?: { step_s: number; mean: number[]; p95?: number[] } | null;
  audio?: {
    has_audio?: boolean;
    tempo?: Tempo | null;
    key?: { name?: string; confidence?: number } | null;
    loudness?: { integrated_lufs?: number; true_peak_dbfs?: number; range_lu?: number } | null;
    cues?: Cue[] | null;
  } | null;
  notes?: string[];
};

/** Picture changes inside a shot that start a new picture (a sub-sequence). Other kinds (focus_pull, unknown) are markers. */
export const SPLIT_TYPES = new Set(["cut", "dip_to_dark", "flash", "reframe"]);

const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);

/** Fill a missing total from the per-second rates (v2.0 timelines carry rates only). */
function withTotal(m: Motion | null | undefined, seconds: number): Motion | null {
  if (!m) return null;
  if (m.total || seconds <= 0) return m;
  const has = [m.pan_x_pct_s, m.pan_y_pct_s, m.zoom_per_s, m.roll_deg_s].some((v) => typeof v === "number");
  if (!has) return m;
  return {
    ...m,
    total: {
      dx_pct: num(m.pan_x_pct_s, 0) * seconds,
      dy_pct: num(m.pan_y_pct_s, 0) * seconds,
      scale: Math.pow(num(m.zoom_per_s, 1), seconds),
      roll_deg: num(m.roll_deg_s, 0) * seconds,
      seconds,
    },
  };
}

export function normalizeTimeline(input: unknown): Timeline {
  let t = input as any;
  if (t && !Array.isArray(t.shots) && "timeline" in t) {
    if (!t.timeline) {
      throw new Error(
        'timeline.json is a get_blueprint answer whose "timeline" is null: this film is not measured yet. ' +
          'Write a minimal one by hand from the beat sheet: {"video": {"width": 1920, "height": 1080, "fps": 30, "duration_s": 15}, "shots": [{"start": 0, "end": 2.4}, ...]}',
      );
    }
    t = t.timeline;
  }
  if (!t || !Array.isArray(t.shots) || t.shots.length === 0) {
    throw new Error('timeline.json needs a "shots" array, e.g. [{"start": 0, "end": 2.4}, {"start": 2.4, "end": 5}]');
  }
  const v = t.video ?? {};
  const fps = num(v.fps, 30);
  const shots: Shot[] = (t.shots as any[])
    .map((s, i) => {
      const start = typeof s.start_frame === "number" ? s.start_frame / fps : num(s.start, 0);
      const end = typeof s.end_frame === "number" ? s.end_frame / fps : num(s.end, start);
      const dur = Math.max(0, end - start);
      return {
        ...s,
        n: num(s.n, i + 1),
        start,
        end,
        camera: withTotal(s.camera, dur),
        element_motion: withTotal(s.element_motion, dur),
        internal_changes: [...(s.internal_changes ?? [])].sort((a: Change, b: Change) => a.t - b.t),
      } as Shot;
    })
    .sort((a, b) => a.start - b.start);
  const lastEnd = Math.max(...shots.map((s) => s.end));
  const duration = typeof v.frames === "number" ? v.frames / fps : num(v.duration_s, lastEnd);
  return {
    ...t,
    ref: String(t.ref ?? "REF"),
    video: {
      ...v,
      width: num(v.width, 1920),
      height: num(v.height, 1080),
      fps,
      duration_s: Math.max(duration, 1 / fps),
    },
    shots,
  } as Timeline;
}
