#!/usr/bin/env node
/**
 * Measure a rendered film: cuts, brightness, motion, loudness and format, as JSON for you to read.
 *
 *   node scripts/measure.mjs out/video.mp4 > render.json
 *
 * To have the film judged beside its reference, ask your agent for check_render(id: "REF-####"). Needs Node 20+ and ffmpeg + ffprobe on PATH, nothing
 * else. The picture is decoded once at 256 px (cuts, brightness, motion) while a second ffmpeg reads the audio
 * (EBU R128 loudness): a 60 s 1080p film takes seconds, not minutes.
 *
 * Prints one line of JSON:
 *   {"kind":"refs-render-measure","version":1,"file","duration_s","fps","width","height",
 *    "cuts":[{"t","frame","score"}],"luma":{"step_s","mean","p95"},"motion":{"step_s","diff"},
 *    "audio":{"has_audio","integrated_lufs","true_peak_dbtp","range_lu"}}
 *
 * - cuts: hard cuts, flashes, dips to dark and dissolves. ffmpeg's scene score above 0.3 is a cut. Dark films hide
 *   cuts from plain scene scores, so a luma-normalised step counts too: the frame-to-frame difference relative to the
 *   frame's own brightness, or the change of structure with brightness and contrast removed, standing far above the
 *   local level (the moving neighbours, so animation on twos or threes doesn't read as cutting), confirmed when
 *   little of the old picture survives. Short valleys and peaks of the brightness curve (dips, flashes) and frames
 *   that blend two pictures (dissolves) count as well. Detections closer than 0.25 s are one cut, on the frame where
 *   the picture changes most: frame = first frame of the new picture at the file's frame rate (t = frame / fps);
 *   score 0-1 = how strong the change is.
 * - luma: mean and 95th-percentile luma (0-1, Rec.709 as ffmpeg's grey) per 0.25 s; sample i is centred on i x 0.25 s.
 * - motion: mean absolute frame-to-frame difference (0-1) per 0.25 s, same bins.
 * - motion.cadence: how often the picture changes where it moves (ones, twos, threes or ~N fps), so check_render
 *   can tell whether held drawings already match the reference.
 * - motion.density: how much of the film is in motion, on the scale Refs measures its library with: grey 160x90 at
 *   24 fps, d = mean absolute difference between consecutive frames (0-255); cuts (d > 40) are left out; moving_pct =
 *   share of frame pairs with d > 1.5, still_pct = share of non-cut pairs with d < 0.6, median_change = median d.
 * - audio: integrated loudness (LUFS), true peak (dBTP) and loudness range (LU); null when there is no audio stream.
 */
import { spawn, spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";

const STEP_S = 0.25; // luma and motion bins
const MERGE_S = 0.25; // detections closer than this are one cut
const SCENE_MIN = 0.3; // ffmpeg scene score that counts as a cut
const LONG = 256; // analysis frame, long side (px), grey
const SCENE_LONG = 320; // the copy ffmpeg scores scenes on, long side (px)

const round = (x, d = 3) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const clip01 = (x) => Math.max(0, Math.min(1, x));
const mult4 = (x) => Math.max(4, 4 * Math.round(x / 4));

class Fail extends Error {
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}

function needTools() {
  for (const tool of ["ffmpeg", "ffprobe"]) {
    const p = spawnSync(tool, ["-version"], { stdio: "ignore" });
    if (p.error) {
      throw new Fail(
        `${tool} isn't on your PATH. measure.mjs needs ffmpeg and ffprobe: brew install ffmpeg (macOS), ` +
          "sudo apt install ffmpeg (Debian/Ubuntu) or winget install ffmpeg (Windows), then run it again.",
        2,
      );
    }
  }
}

/** Runs a command; streams stdout to onStdout when given, collects stderr. */
function run(cmd, args, onStdout) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", onStdout ? "pipe" : "ignore", "pipe"] });
    const err = [];
    let out = "";
    p.stderr.on("data", (b) => err.push(b));
    if (onStdout) p.stdout.on("data", onStdout);
    else if (p.stdout) p.stdout.on("data", (b) => (out += b));
    p.on("error", reject);
    p.on("close", (code) => resolve({ code, stderr: Buffer.concat(err).toString("utf8"), stdout: out }));
  });
}

const rate = (s) => {
  const [a, b] = String(s ?? "").split("/").map(Number);
  return b ? a / b : a;
};
const sane = (x) => Number.isFinite(x) && x > 1 && x <= 240;

async function probe(file) {
  const p = spawnSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], {
    encoding: "utf8",
    maxBuffer: 32 << 20,
  });
  if (p.status !== 0) {
    const why = (p.stderr || "").trim().split("\n").pop() || `ffprobe exited with ${p.status}`;
    throw new Fail(`ffprobe can't read ${file}: ${why}`, 3);
  }
  const info = JSON.parse(p.stdout || "{}");
  const streams = info.streams ?? [];
  const v = streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  if (!v) throw new Fail(`${file} has no video stream (is it a video file?)`, 3);
  // frame rate: the stream's own rate, unless it's a VFR placeholder (90000/1) and the average is sane
  const r = rate(v.r_frame_rate);
  const avg = rate(v.avg_frame_rate);
  const useR = sane(r) && (!sane(avg) || Math.abs(r - avg) / avg < 0.02);
  const fps = useR ? r : sane(avg) ? avg : 30;
  const fpsArg = useR ? v.r_frame_rate : sane(avg) ? v.avg_frame_rate : "30";
  // display size: rotated phone footage swaps sides; non-square pixels stretch the width
  const rot = Math.abs(Number(v.side_data_list?.find((d) => d.rotation != null)?.rotation ?? v.tags?.rotate ?? 0)) % 180;
  const sar = rate(v.sample_aspect_ratio);
  let width = Number(v.width) || 0;
  let height = Number(v.height) || 0;
  if (sane(sar * 100) && Math.abs(sar - 1) > 0.01) width = Math.round(width * sar);
  if (rot === 90) [width, height] = [height, width];
  if (!width || !height) throw new Fail(`${file}: ffprobe found no picture size`, 3);
  const duration = Number(v.duration) || Number(info.format?.duration) || 0;
  return { fps, fpsArg, width, height, duration, hasAudio: streams.some((s) => s.codec_type === "audio") };
}

/** Per-frame numbers from 8-bit grey frames: luma, frame difference, structure change, and a small thumbnail. */
function analyser(aw, ah) {
  const N = aw * ah;
  const hw = aw >> 1, hh = ah >> 1, HN = hw * hh; // half size: structure (luma-normalised correlation)
  const qw = aw >> 2, qh = ah >> 2, QN = qw * qh; // quarter size: kept for every frame to confirm cuts
  const s = { Y: [], P95: [], D: [], S: [], thumbs: [], qw, qh };
  const hist = new Uint32Array(256);
  let prev = null, prevHalf = null, prevMean = 0, prevSd = 0;
  return {
    s,
    push(f) {
      hist.fill(0);
      let sum = 0, diff = 0;
      for (let i = 0; i < N; i++) hist[f[i]]++, (sum += f[i]);
      if (prev) for (let i = 0; i < N; i++) diff += Math.abs(f[i] - prev[i]);
      let c = 0, p95 = 255;
      for (let v = 0, lim = 0.95 * N; v < 256; v++) if ((c += hist[v]) >= lim) { p95 = v; break; }
      const half = new Float32Array(HN);
      let hs = 0, hss = 0;
      for (let y = 0; y < hh; y++) {
        for (let x = 0; x < hw; x++) {
          const i = 2 * y * aw + 2 * x;
          const v = (f[i] + f[i + 1] + f[i + aw] + f[i + aw + 1]) / 4;
          half[y * hw + x] = v;
          hs += v;
          hss += v * v;
        }
      }
      const mean = hs / HN, sd = Math.sqrt(Math.max(0, hss / HN - mean * mean));
      let struct = 0;
      if (prevHalf) {
        // 1 - correlation after removing each frame's own brightness and contrast: 0 = same picture, ~1 = new one
        const floor = 0.004 * 255;
        if (sd < floor && prevSd < floor) struct = 0;
        else if (sd < floor || prevSd < floor) struct = Math.abs(mean - prevMean) > 0.003 * 255 ? 1 : 0;
        else {
          let ab = 0;
          for (let i = 0; i < HN; i++) ab += half[i] * prevHalf[i];
          struct = Math.max(0, Math.min(2, 1 - (ab / HN - mean * prevMean) / (sd * prevSd)));
        }
      }
      const q = new Uint8Array(QN);
      for (let y = 0; y < qh; y++) {
        for (let x = 0; x < qw; x++) {
          const i = 2 * y * hw + 2 * x;
          q[y * qw + x] = Math.round((half[i] + half[i + 1] + half[i + hw] + half[i + hw + 1]) / 4);
        }
      }
      s.Y.push(sum / N / 255);
      s.P95.push(p95 / 255);
      s.D.push(prev ? diff / N / 255 : 0);
      s.S.push(struct);
      s.thumbs.push(q);
      prev = Uint8Array.from(f);
      prevHalf = half;
      prevMean = mean;
      prevSd = sd;
    },
  };
}

const pct = (arr, p) => {
  if (!arr.length) return 0;
  const a = Float64Array.from(arr).sort();
  return a[Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1))))];
};

function stats(t) {
  let s = 0, ss = 0;
  for (let i = 0; i < t.length; i++) (s += t[i]), (ss += t[i] * t[i]);
  const m = s / t.length;
  return { m, sd: Math.sqrt(Math.max(0, ss / t.length - m * m)) };
}

/** Of the thumbnail blocks with detail in frame a, the share whose pattern survives into frame b (each block's own
 *  brightness and contrast removed, allowing a 1 px shift). A cut leaves little of the old picture; an element
 *  popping on, a fade or a glint leaves most of it. */
function persistence(a, b, qw, qh) {
  const [gw, gh] = qw >= qh ? [8, 5] : [5, 8];
  let active = 0, kept = 0;
  for (let by = 0; by < gh; by++) {
    for (let bx = 0; bx < gw; bx++) {
      const y0 = Math.floor((by * qh) / gh), y1 = Math.floor(((by + 1) * qh) / gh);
      const x0 = Math.floor((bx * qw) / gw), x1 = Math.floor(((bx + 1) * qw) / gw);
      const n = (y1 - y0) * (x1 - x0);
      if (!n) continue;
      let sa = 0, saa = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) (sa += a[y * qw + x]), (saa += a[y * qw + x] ** 2);
      const ma = sa / n, sda = Math.sqrt(Math.max(0, saa / n - ma * ma));
      if (sda < 2) continue; // no detail here in a: nothing to keep
      active++;
      let best = -1;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          let sb = 0, sbb = 0, sab = 0;
          for (let y = y0; y < y1; y++) {
            const yb = Math.min(qh - 1, Math.max(0, y + dy));
            for (let x = x0; x < x1; x++) {
              const v = b[yb * qw + Math.min(qw - 1, Math.max(0, x + dx))];
              (sb += v), (sbb += v * v), (sab += v * a[y * qw + x]);
            }
          }
          const mb = sb / n, sdb = Math.sqrt(Math.max(0, sbb / n - mb * mb));
          if (sdb < 1) continue;
          best = Math.max(best, (sab / n - ma * mb) / (sda * sdb));
        }
      }
      if (best >= 0.5) kept++;
    }
  }
  return { share: kept / Math.max(1, active), active };
}

/** Is frame m a blend of frames a and b (a dissolve or fade between two pictures)? Returns the blend weight and how
 *  much of the a→b change it leaves unexplained. */
function blendFit(a, m, b) {
  let ab = 0, am = 0;
  for (let i = 0; i < a.length; i++) {
    const d = b[i] - a[i];
    ab += d * d;
    am += (m[i] - a[i]) * d;
  }
  if (ab / a.length < 4) return null; // a and b are nearly the same picture
  const alpha = am / ab;
  let res = 0;
  for (let i = 0; i < a.length; i++) {
    const e = m[i] - a[i] - alpha * (b[i] - a[i]);
    res += e * e;
  }
  return { alpha, residual: Math.sqrt(res / ab) };
}

function corrDistance(a, b) {
  const A = stats(a), B = stats(b);
  if (A.sd < 2 || B.sd < 2) return null;
  let ab = 0;
  for (let i = 0; i < a.length; i++) ab += a[i] * b[i];
  return 1 - (ab / a.length - A.m * B.m) / (A.sd * B.sd);
}

/** Cuts from the per-frame series. Each detector gives events with a span [a, b] of frames; events closer than
 *  0.25 s (or overlapping) are one cut, placed on the frame where the picture changes most. */
function findCuts(s, scene, fps) {
  const n = s.Y.length;
  const { Y, S } = s;
  const W = Math.max(6, Math.round(0.4 * fps));
  const ev = [];
  const hard = new Set();
  const local = (arr, k, p) => {
    const nb = [];
    for (let j = Math.max(1, k - W); j <= Math.min(n - 1, k + W); j++) if (Math.abs(j - k) >= 2) nb.push(arr[j]);
    return pct(nb, p);
  };
  const addHard = (k, score, kind) => {
    if (k >= n - 2 || Math.max(Y[k], Y[k - 1]) < 0.005) return; // the last frames, or noise in black
    ev.push({ k, a: k, b: k, score: clip01(score), kind, hard: true });
    hard.add(k);
  };
  // the film's own fade out: from frame k the light never comes back
  const fadesOut = (k, level) => {
    let rest = 0;
    for (let j = k; j < n; j++) rest = Math.max(rest, Y[j]);
    return Y[n - 1] < 0.3 * level && rest < 0.5 * level;
  };

  // (1) ffmpeg's scene score
  for (let k = 1; k < n; k++) if ((scene[k] ?? 0) > SCENE_MIN) addHard(k, Math.max(scene[k], S[k]), "scene");

  // (2) luma-normalised steps: the difference relative to the frame's own brightness (rel), or the change of
  // structure with brightness and contrast removed (S), far above the local level; the old picture must not survive
  const rel = new Float64Array(n);
  for (let k = 1; k < n; k++) rel[k] = s.D[k] / Math.max(0.02, (Y[k] + Y[k - 1]) / 2);
  for (let k = 1; k < n; k++) {
    if (hard.has(k) || S[k] < 0.25 || k >= n - 2) continue;
    const relSpike = rel[k] >= 0.08 ? rel[k] / (local(rel, k, 0.8) + 0.01) : 0;
    const structSpike = S[k] >= 0.3 ? S[k] / (local(S, k, 0.9) + 0.02) : 0;
    if (relSpike < 5 && structSpike < 3) continue;
    const spike = Math.max(relSpike, structSpike);
    const p = persistence(s.thumbs[k - 1], s.thumbs[k], s.qw, s.qh);
    // sparse dark frames have detail in only a block or two: then none of it may survive
    const confirmed = p.active >= 3
      ? p.share < 0.4 || (S[k] >= 0.7 && p.share < 0.6) || (spike >= 20 && p.share < 0.65)
      : p.active >= 1 && p.share === 0 && S[k] >= 0.9 && spike >= 10;
    if (confirmed) {
      addHard(k, S[k], relSpike >= 5 ? "step" : "struct");
    }
  }

  // (3) dips to dark and flashes: short valleys and peaks of the brightness curve between two pictures
  const V = Math.max(2, Math.round(0.1 * fps));
  const side = Math.max(4, Math.round(0.5 * fps));
  for (let k = 1; k < n - 1; k++) {
    let isMin = true, isMax = true;
    for (let j = Math.max(0, k - V); j <= Math.min(n - 1, k + V); j++) {
      if (Y[j] < Y[k]) isMin = false;
      if (Y[j] > Y[k]) isMax = false;
    }
    if (!isMin && !isMax) continue;
    // the levels either side: the bright (dips) or dark (flashes) end of the half second past the edge
    const before = Y.slice(Math.max(0, k - side - V), Math.max(0, k - V));
    const after = Y.slice(Math.min(n, k + V + 1), Math.min(n, k + V + 1 + side));
    if (before.length < 2 || after.length < 2) continue; // the film's own fade in or out
    if (isMin) {
      const pre = pct(before, 0.8), post = pct(after, 0.8), low = Math.min(pre, post);
      if (!(Y[k] <= 0.5 * low && low - Y[k] >= 0.01)) continue;
      const mid = (Y[k] + low) / 2;
      let a = k, b = k;
      while (a - 1 >= 0 && Y[a - 1] < mid) a--;
      while (b + 1 < n && Y[b + 1] < mid) b++;
      if (b - a + 1 > Math.round(1.0 * fps) || fadesOut(k, pre)) continue;
      while (a - 1 >= Math.max(0, k - side) && Y[a - 1] < pre - 0.1 * (pre - Y[k])) a--;
      while (b + 1 < Math.min(n, k + side) && Y[b + 1] < post - 0.1 * (post - Y[k])) b++;
      ev.push({ k, a: Math.max(1, a), b, score: clip01(1 - Y[k] / Math.max(low, 1e-4)), kind: "dip" });
    } else {
      const pre = pct(before, 0.2), post = pct(after, 0.2), high = Math.max(pre, post);
      const rise = Y[k] - high;
      if (!(rise >= 0.05 && (rise / Math.max(0.05, 1 - high) >= 0.4 || Y[k] >= 2.5 * high))) continue;
      const mid = high + rise / 2;
      let a = k, b = k;
      while (a - 1 >= 0 && Y[a - 1] > mid) a--;
      while (b + 1 < n && Y[b + 1] > mid) b++;
      if (b - a + 1 > Math.max(3, Math.round(0.3 * fps))) continue; // a bright stretch, not a flash
      while (a - 1 >= Math.max(0, k - side) && Y[a - 1] > high + 0.1 * rise) a--;
      while (b + 1 < Math.min(n, k + side) && Y[b + 1] > high + 0.1 * rise) b++;
      ev.push({ k, a: Math.max(1, a), b, score: clip01(rise / Math.max(0.05, 1 - high)), kind: "flash" });
    }
  }

  // (4) dissolves: the frames between two different pictures are blends of them; one event per run of hits
  const halves = [...new Set([2, 4, 8, 16].map((h) => Math.max(2, Math.min(h, Math.round(0.6 * fps)))))];
  const hits = [];
  for (let k = 2; k < n - 2; k++) {
    for (const h of halves) {
      if (k - h < 1 || k + h >= n) continue;
      let cut = false;
      for (let j = k - h + 1; j <= k + h && !cut; j++) cut = hard.has(j);
      if (cut) continue;
      const A = s.thumbs[k - h], B = s.thumbs[k + h];
      const dist = corrDistance(A, B);
      if (dist == null || dist < 0.5) continue;
      const kept = persistence(A, B, s.qw, s.qh); // most of the picture must change, not a glint or one element
      if (kept.active < 3 || kept.share >= 0.4) continue;
      const fits = [k - (h >> 1), k, k + (h >> 1)].map((j) => blendFit(A, s.thumbs[j], B));
      if (fits.some((f) => !f || f.residual > 0.35)) continue;
      const [f0, f1, f2] = fits;
      if (!(f0.alpha < f1.alpha && f1.alpha < f2.alpha && f1.alpha > 0.25 && f1.alpha < 0.75)) continue;
      if (fadesOut(k, Y[k - h])) continue;
      hits.push({ k, h, score: clip01(1 - (f0.residual + f1.residual + f2.residual) / 3) });
      break;
    }
  }
  const others = ev.slice();
  for (let i = 0; i < hits.length; ) {
    let j = i;
    while (j + 1 < hits.length && hits[j + 1].k - hits[j].k <= 2) j++;
    const run = hits.slice(i, j + 1);
    const a = run[0].k - run[0].h, b = run[run.length - 1].k + run[run.length - 1].h;
    i = j + 1;
    // a blend next to another change is that change's fade (a flash's fade from white, a dip's fade up)
    if (others.some((e) => e.a - b < 0.5 * fps && a - e.b < 0.5 * fps)) continue;
    ev.push({ k: run[Math.floor(run.length / 2)].k, a, b, score: Math.max(...run.map((h) => h.score)), kind: "blend" });
  }

  // merge. Hard cuts closer than 0.25 s to a group's first cut are one cut. A dip, flash or dissolve joins the
  // nearest hard cut inside its span (or within 0.25 s of it), else it is a cut of its own (overlapping ones merge).
  const near = MERGE_S * fps;
  const groups = [];
  for (const e of ev.filter((x) => x.hard).sort((x, y) => x.k - y.k)) {
    const g = groups[groups.length - 1];
    if (g && e.k - g.first < near) g.list.push(e), (g.b = Math.max(g.b, e.b));
    else groups.push({ first: e.k, a: e.a, b: e.b, hard: true, list: [e] });
  }
  const hardGroups = groups.slice();
  const softGroups = [];
  for (const e of ev.filter((x) => !x.hard).sort((x, y) => x.a - y.a || x.k - y.k)) {
    let best = null, bd = Infinity;
    for (const g of hardGroups) {
      const d = g.first < e.a ? e.a - g.first : g.first > e.b ? g.first - e.b : 0;
      if (d < near && d < bd) (best = g), (bd = d);
    }
    if (best) {
      best.list.push(e);
      continue;
    }
    const g = softGroups[softGroups.length - 1];
    if (g && (e.a - g.a < near || e.a <= g.b)) g.list.push(e), (g.b = Math.max(g.b, e.b));
    else softGroups.push({ first: e.k, a: e.a, b: e.b, hard: false, list: [e] });
  }
  return [...hardGroups, ...softGroups]
    .map((g) => {
      let at;
      if (g.hard) at = g.list.filter((e) => e.hard).reduce((x, y) => (S[y.k] > S[x.k] ? y : x)).k;
      else {
        // where the picture changes most inside the transition; else the darkest/brightest frame or a dissolve's middle
        let m = g.a;
        for (let j = g.a; j <= g.b; j++) if (S[j] > S[m]) m = j;
        at = S[m] >= 0.3 ? m : g.list[0].k;
      }
      const cut = { t: round(at / fps, 3), frame: at, score: round(Math.max(...g.list.map((e) => e.score)), 2) };
      const why = g.list.map((e) => `${e.kind}@${e.k}[${e.a}-${e.b}]`).join(" ");
      return Object.defineProperty(cut, "why", { value: why, enumerable: false });
    })
    .sort((x, y) => x.frame - y.frame)
    .filter((c, i, all) => !i || c.frame - all[i - 1].frame >= near); // a soft cut right next to a hard one
}

/** Per-0.25 s bins centred on i x 0.25 s: the mean of a per-frame series. */
function bins(series, fps, nFrames, digits) {
  const nb = Math.max(1, Math.round(nFrames / fps / STEP_S));
  const sum = new Float64Array(nb), cnt = new Uint32Array(nb);
  for (let k = 0; k < nFrames; k++) {
    const i = Math.min(nb - 1, Math.floor((k / fps + STEP_S / 2) / STEP_S));
    sum[i] += series[k];
    cnt[i]++;
  }
  const out = [];
  let last = 0;
  for (let i = 0; i < nb; i++) out.push((last = cnt[i] ? round(sum[i] / cnt[i], digits) : last));
  return out;
}

async function audioLoudness(file) {
  const meter = (af) => run("ffmpeg", ["-nostdin", "-hide_banner", "-nostats", "-v", "info", "-i", file, "-map", "0:a:0", "-vn", "-sn", "-dn", "-af", af, "-f", "null", "-"]);
  let { code, stderr } = await meter("ebur128=peak=true:framelog=verbose");
  if (code !== 0) ({ code, stderr } = await meter("ebur128=peak=true")); // ffmpeg builds without the framelog option
  const summary = stderr.slice(stderr.lastIndexOf("Summary:"));
  const num = (re) => {
    const m = summary.match(re);
    if (!m) return null;
    const v = Number(m[1]);
    return Number.isFinite(v) ? v : null;
  };
  if (code !== 0 || !stderr.includes("Summary:")) return { integrated_lufs: null, true_peak_dbtp: null, range_lu: null };
  return {
    integrated_lufs: round(num(/I:\s+(-?[\d.]+|-?inf)\s+LUFS/), 1),
    true_peak_dbtp: round(num(/Peak:\s+(-?[\d.]+|-?inf)\s+dBFS/), 1),
    range_lu: round(num(/LRA:\s+(-?[\d.]+)\s+LU/), 1),
  };
}

/** Animation cadence of the render: in stretches that move, how many frames show a new picture. On ones every frame
 *  changes; on twos every other one; a held 20 fps inside 60 fps changes one frame in three. Cuts and the frames next
 *  to them are left out. null when under half a second moves (nothing to judge). */
function renderCadence(D, cutFrames, fps) {
  const n = D.length;
  const nearCut = new Set();
  for (const c of cutFrames) for (let k = c - 1; k <= c + 1; k++) nearCut.add(k);
  const R = Math.max(2, Math.round(fps / 12));
  let changed = 0, total = 0;
  for (let k = 1; k < n; k++) {
    if (nearCut.has(k)) continue;
    let peak = 0;
    for (let j = Math.max(1, k - R); j <= Math.min(n - 1, k + R); j++) if (!nearCut.has(j)) peak = Math.max(peak, D[j]);
    if (peak < 0.004) continue; // a still stretch: says nothing about cadence
    total++;
    if (D[k] > Math.max(0.0012, 0.2 * peak)) changed++;
  }
  if (total < fps / 2) return null;
  const r = changed / total;
  const unique = fps * r;
  const step = Math.round(1 / Math.max(r, 1e-6));
  const label = r >= 0.85 ? "ones" : Math.abs(1 / r - step) < 0.2 && step >= 2 && step <= 4 ? ["", "", "twos", "threes", "fours"][step] : `~${Math.round(unique)} fps`;
  return { label, unique_fps: round(unique, 2), hold_share: round(1 - r, 3), moving_frames: total };
}

/** Motion density exactly as Refs measures its films (grey 160x90 at 24 fps, frame-to-frame mean absolute difference
 *  0-255; cut > 40, moving > 1.5, still < 0.6), so check_render compares like with like. Null if it can't decode. */
async function motionDensity(file) {
  const W = 160, H = 90, N = W * H;
  const ds = [];
  let prev = null, cur = Buffer.alloc(N), have = 0;
  const onFrames = (chunk) => {
    let off = 0;
    while (off < chunk.length) {
      const take = Math.min(N - have, chunk.length - off);
      chunk.copy(cur, have, off, off + take);
      have += take;
      off += take;
      if (have < N) continue;
      if (prev) {
        let sum = 0;
        for (let i = 0; i < N; i++) sum += Math.abs(cur[i] - prev[i]);
        ds.push(sum / N);
      }
      [prev, cur] = [cur, prev ?? Buffer.alloc(N)];
      have = 0;
    }
  };
  const r = await run("ffmpeg", ["-nostdin", "-hide_banner", "-nostats", "-v", "error", "-i", file,
    "-vf", `fps=24,scale=${W}:${H},format=gray`, "-an", "-sn", "-dn", "-f", "rawvideo", "-pix_fmt", "gray", "pipe:1"], onFrames);
  if (r.code !== 0 || ds.length < 2) return null;
  const calm = ds.filter((d) => d <= 40).sort((a, b) => a - b);
  if (!calm.length) return null;
  const m = calm.length >> 1;
  return {
    method: "grey160x90@24fps",
    moving_pct: round((100 * ds.filter((d) => d > 1.5 && d <= 40).length) / ds.length, 1),
    still_pct: round((100 * calm.filter((d) => d < 0.6).length) / calm.length, 1),
    median_change: round(calm.length % 2 ? calm[m] : (calm[m - 1] + calm[m]) / 2, 2),
  };
}

/** Measures one film. Returns the render JSON (and, with { debug: true }, the per-frame series as `debug`). */
export async function measure(file, { debug = false } = {}) {
  needTools();
  let st;
  try {
    st = statSync(file);
  } catch {
    throw new Fail(`Can't read ${file}: no such file.`, 3);
  }
  if (!st.isFile()) throw new Fail(`${file} is not a file.`, 3);
  const info = await probe(file);
  const landscape = info.width >= info.height;
  const aw = landscape ? LONG : mult4((LONG * info.width) / info.height);
  const ah = landscape ? mult4((LONG * info.height) / info.width) : LONG;
  const sw = landscape ? SCENE_LONG : 2 * Math.round((SCENE_LONG * info.width) / info.height / 2);
  const sh = landscape ? 2 * Math.round((SCENE_LONG * info.height) / info.width / 2) : SCENE_LONG;
  const graph =
    `[0:v:0]fps=${info.fpsArg},split=2[sc][an];` +
    `[sc]scale=${sw}:${sh}:flags=area,select='gte(scene,0)',metadata=print:key=lavfi.scene_score,nullsink;` +
    `[an]scale=${aw}:${ah}:flags=area,format=gray[g]`;
  const an = analyser(aw, ah);
  const size = aw * ah;
  const frame = Buffer.alloc(size);
  let have = 0;
  const onFrames = (chunk) => {
    let off = 0;
    while (off < chunk.length) {
      const take = Math.min(size - have, chunk.length - off);
      chunk.copy(frame, have, off, off + take);
      have += take;
      off += take;
      if (have === size) an.push(frame), (have = 0);
    }
  };
  const [vid, audio, density] = await Promise.all([
    run("ffmpeg", ["-nostdin", "-hide_banner", "-nostats", "-v", "info", "-i", file, "-filter_complex", graph,
      "-map", "[g]", "-an", "-sn", "-dn", "-f", "rawvideo", "-pix_fmt", "gray", "pipe:1"], onFrames),
    info.hasAudio ? audioLoudness(file) : Promise.resolve({ integrated_lufs: null, true_peak_dbtp: null, range_lu: null }),
    motionDensity(file).catch(() => null),
  ]);
  const s = an.s;
  const nFrames = s.Y.length;
  if (vid.code !== 0 || nFrames < 2) {
    const why = vid.stderr.split("\n").filter((l) => /error|invalid|failed/i.test(l)).slice(-2).join(" ").trim();
    throw new Fail(`ffmpeg couldn't decode the picture of ${file}${why ? `: ${why}` : ""}`, 3);
  }
  // scene scores by frame: both branches of the graph see the same frames, numbered from the first one's time
  const scored = [...vid.stderr.matchAll(/pts_time:([\d.]+)[^\n]*\n[^\n]*lavfi\.scene_score=([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const scene = new Array(nFrames).fill(0);
  for (const [t, v] of scored) {
    const k = Math.round((t - (scored[0]?.[0] ?? 0)) * info.fps);
    if (k >= 0 && k < nFrames) scene[k] = v;
  }
  const fps = info.fps;
  const cuts = findCuts(s, scene, fps);
  const cadence = renderCadence(s.D, cuts.map((c) => c.frame), fps);
  const out = {
    kind: "refs-render-measure",
    version: 1,
    file: basename(file),
    duration_s: round(nFrames / fps, 3),
    fps: round(fps, 3),
    width: info.width,
    height: info.height,
    cuts,
    luma: { step_s: STEP_S, mean: bins(s.Y, fps, nFrames, 3), p95: bins(s.P95, fps, nFrames, 3) },
    motion: { step_s: STEP_S, diff: bins(s.D, fps, nFrames, 4), ...(density ? { density } : {}), ...(cadence ? { cadence } : {}) },
    audio: { has_audio: info.hasAudio, ...audio },
  };
  if (debug) Object.defineProperty(out, "debug", { value: { ...s, thumbs: undefined, scene, aw, ah }, enumerable: false });
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("-h") || args.includes("--help")) {
    process.stderr.write(
      "Usage: node scripts/measure.mjs <video> > render.json\n" +
        "Measures cuts, brightness, motion and loudness of a rendered film.\n" +
        "Needs ffmpeg and ffprobe on PATH.\n",
    );
    process.exit(args.length ? 0 : 1);
  }
  try {
    const out = await measure(args[0]);
    process.stdout.write(JSON.stringify(out) + "\n");
  } catch (e) {
    process.stderr.write(`measure.mjs: ${e instanceof Fail ? e.message : e?.stack ?? e}\n`);
    process.exit(e instanceof Fail ? e.code : 1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
