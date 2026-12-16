#!/usr/bin/env node
// timeline-to-frames.mjs: the timeline as a frame table at your fps, for planning (shots, pictures, cuts, cues, beats).
//   node scripts/timeline-to-frames.mjs                    (timeline.json, at brand.json's output fps)
//   node scripts/timeline-to-frames.mjs --fps 24
//   node scripts/timeline-to-frames.mjs path/to/timeline.json --fps 60 --json > frames.json
// Frames are converted through seconds with the same rounding as the Remotion template (src/lib/frames.ts), so the
// table matches the <Sequence>s it renders. "first–last" are inclusive; count is durationInFrames.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
if (args.includes("-h") || args.includes("--help")) {
  const lines = fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1);
  console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith("//"))).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
  process.exit(0);
}
const json = args.includes("--json");
const fpsArg = opt("--fps");
const file = args.find((a) => !a.startsWith("--")) ?? path.join(kit, "timeline.json");

let t = JSON.parse(fs.readFileSync(file, "utf8"));
if (!Array.isArray(t.shots) && t.timeline) t = t.timeline;
if (!t || !Array.isArray(t.shots) || !t.shots.length) {
  console.error(`${file}: no shots. If get_blueprint returned "timeline": null, the film isn't measured yet.`);
  process.exit(1);
}
let brandFps = null;
try {
  brandFps = JSON.parse(fs.readFileSync(path.join(kit, "brand.json"), "utf8")).output?.fps ?? null;
} catch {}
const v = t.video ?? {};
const src = v.fps ?? 30;
const fps = Number(fpsArg ?? brandFps ?? src);
const F = (s) => Math.round(s * fps + 1e-7);
const dur = v.frames ? v.frames / src : v.duration_s ?? Math.max(...t.shots.map((s) => s.end));
const total = Math.max(1, F(dur));
const SPLIT = new Set(["cut", "dip_to_dark", "flash", "reframe"]);
const sec = (s) => (s.start_frame != null ? s.start_frame / src : s.start ?? 0);
const secEnd = (s) => (s.end_frame != null ? s.end_frame / src : s.end ?? 0);
const tr = (x) => {
  if (!x) return null;
  const type = x.type === "start" && x.fade ? `fade_${x.fade}` : x.type;
  return { type, frames: F((x.frames ?? 0) / src), ref_frames: x.frames ?? 0, confidence: x.confidence ?? null };
};

// shots → sequences (strictly increasing starts, tiled to the end)
const starts = [];
t.shots.forEach((s, i) => starts.push(i === 0 ? 0 : Math.min(total - 1, Math.max(F(sec(s)), starts[i - 1] + 1))));
const shots = t.shots.map((s, i) => {
  const from = starts[i];
  const to = i + 1 < t.shots.length ? starts[i + 1] : total;
  const bounds = [{ rel: 0, at: sec(s), change: null }];
  const markers = [];
  for (const c of [...(s.internal_changes ?? [])].sort((a, b) => a.t - b.t)) {
    const len = (c.frames ?? 0) / src;
    const swap = c.type === "dip_to_dark" || c.type === "flash" ? c.t + len / 2 : c.t;
    const row = { t: c.t, frame: F(c.t), type: c.type, frames: F(len), what: c.what ?? null, confidence: c.confidence ?? null };
    if (!SPLIT.has(c.type)) markers.push(row);
    else if (F(swap) - from > bounds[bounds.length - 1].rel && F(swap) - from < to - from) bounds.push({ rel: F(swap) - from, at: swap, change: row });
    else markers.push(row);
  }
  const pictures = bounds.map((b, k) => {
    const first = from + b.rel;
    const next = k + 1 < bounds.length ? from + bounds[k + 1].rel : to;
    return { part: k + 1, start: +b.at.toFixed(3), end: +(k + 1 < bounds.length ? bounds[k + 1].at : secEnd(s)).toFixed(3), first, last: next - 1, count: next - first, opened_by: b.change?.type ?? null };
  });
  return { n: s.n ?? i + 1, start: +sec(s).toFixed(3), end: +secEnd(s).toFixed(3), first: from, last: to - 1, count: to - from, transition_in: tr(s.transition_in), transition_out: tr(s.transition_out), pictures, markers };
});

// beats (extended over the film) and cues
const tempo = t.audio?.tempo ?? null;
let beats = [];
let downbeats = new Set();
if (tempo?.bpm) {
  const period = tempo.beat_period_s ?? 60 / tempo.bpm;
  beats = [...(tempo.beats?.length ? tempo.beats : [tempo.first_downbeat_s ?? 0])].sort((a, b) => a - b);
  while (beats[0] - period >= -1e-6) beats.unshift(beats[0] - period);
  while (beats[beats.length - 1] + period < dur - 1e-6) beats.push(beats[beats.length - 1] + period);
  const db0 = tempo.downbeats?.[0] ?? tempo.first_downbeat_s ?? beats[0];
  const i0 = beats.reduce((best, b, i) => (Math.abs(b - db0) < Math.abs(beats[best] - db0) ? i : best), 0);
  downbeats = new Set(beats.map((_, i) => i).filter((i) => (((i - i0) % 4) + 4) % 4 === 0));
}
const cues = (t.audio?.cues ?? []).map((c) => ({ t: c.t, frame: F(c.t), kind: c.kind ?? "unknown", strength: c.strength ?? null, shot: c.shot ?? null, near_cut: !!c.near_cut, on_beat: !!c.on_beat }));

const out = {
  ref: t.ref ?? null,
  fps,
  reference_fps: src,
  duration_s: +dur.toFixed(3),
  frames: total,
  shots,
  cuts: shots.flatMap((s) => s.pictures.map((p) => p.first)).filter((f) => f > 0),
  tempo: tempo ? { bpm: tempo.bpm, confidence: tempo.confidence ?? 0, confident: (tempo.confidence ?? 0) >= 0.5 } : null,
  beats: beats.map((b, i) => ({ t: +Math.max(0, b).toFixed(3), frame: F(Math.max(0, b)), downbeat: downbeats.has(i) })),
  cues,
};
if (json) {
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
}

const pad = (x, n) => String(x).padEnd(n);
const lp = (x, n) => String(x).padStart(n);
const range = (a, b) => `f${a}–${b}`;
console.log(`${out.ref ?? "timeline"} · ${dur.toFixed(3)} s · reference ${v.width ?? "?"}×${v.height ?? "?"} @${src} → frames @${fps} (${total} frames, 0–${total - 1})`);
console.log(`\nSHOTS  first–last inclusive; in Remotion: <Sequence from={first} durationInFrames={count}>`);
console.log(`  ${pad("#", 4)}${pad("in s", 9)}${pad("out s", 9)}${pad(`frames @${fps}`, 14)}${pad("count", 7)}transition in`);
for (const s of shots) {
  const ti = s.transition_in;
  console.log(`  ${pad(s.n, 4)}${pad(s.start.toFixed(3), 9)}${pad(s.end.toFixed(3), 9)}${pad(range(s.first, s.last), 14)}${pad(s.count, 7)}${ti ? `${ti.type}${ti.frames ? ` ${ti.frames} f` : ""}` : ""}${s.transition_out ? `   out: ${s.transition_out.type} ${s.transition_out.frames} f` : ""}`);
  if (s.pictures.length > 1)
    for (const p of s.pictures)
      console.log(`      ${pad(`${s.n}.${p.part}`, 6)}${pad(p.start.toFixed(3), 9)}${pad(p.end.toFixed(3), 9)}${pad(range(p.first, p.last), 14)}${pad(p.count, 7)}${p.opened_by ?? "(shot start)"}`);
  for (const m of s.markers) console.log(`      ·     ${pad(m.t.toFixed(3), 9)}f${pad(m.frame, 21)}${m.type}${m.frames ? ` ${m.frames} f` : ""}${m.what ? `: ${m.what}` : ""}`);
}
console.log(`\nPICTURE CHANGES @${fps}: ${out.cuts.length ? out.cuts.map((f) => `f${f}`).join(" ") : "none (one continuous picture)"}`);
if (cues.length) {
  console.log(`\nCUES  (where the reference's sound events land)`);
  console.log(`  ${pad("t s", 9)}${pad("frame", 8)}${pad("kind", 9)}${pad("strength", 10)}${pad("shot", 6)}notes`);
  for (const c of cues) console.log(`  ${pad(c.t.toFixed(3), 9)}${pad(`f${c.frame}`, 8)}${pad(c.kind, 9)}${pad(c.strength ?? "?", 10)}${pad(c.shot ?? "?", 6)}${[c.near_cut && "near cut", c.on_beat && "on beat"].filter(Boolean).join(", ")}`);
}
if (out.tempo) {
  const conf = out.tempo.confidence;
  console.log(`\nBEATS  ${out.tempo.bpm.toFixed(2)} bpm · confidence ${conf.toFixed(2)}${out.tempo.confident ? "" : " (below 0.5: a loose guide, not a grid to cut on)"}`);
  let line = "  ";
  out.beats.forEach((b, i) => {
    if (b.downbeat && i > 0) {
      console.log(line);
      line = "  ";
    }
    line += `${b.downbeat ? "|" : " "}${lp(`f${b.frame}`, 5)} `;
  });
  console.log(line);
} else console.log("\nBEATS  no tempo measured");
