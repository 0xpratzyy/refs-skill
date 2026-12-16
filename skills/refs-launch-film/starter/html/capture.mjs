#!/usr/bin/env node
// capture.mjs: deterministic PNG frames from index.html's renderFrame(t), with Playwright.
//   node capture.mjs                       every frame → ../out/frames (size, fps and blur from brand.json)
//   node capture.mjs --from 0 --to 2 --blur 4
//   node capture.mjs --serve               preview and scrub in your browser
// Options:
//   --fps N          frame rate (default: brand.json output.fps, else the reference's)
//   --size WxH       e.g. 1080x1920, or an aspect like 9:16 (default: brand.json output.size)
//   --blur N         motion-blur samples per frame (default: brand.json blur_samples when motion_blur is on; 1 = off)
//   --shutter DEG    shutter angle, default brand.json shutter_angle or 180 (half the frame interval)
//   --from S --to S  capture only this stretch (seconds)
//   --out DIR        default ../out/frames
//   --jobs N         parallel browser pages, default 4
//   --no-hud         hide the timing overlay (timecode, beats, strip) for a clean render
//   --chrome PATH    a Chromium/Chrome to use (else Playwright's, a cached one, or Remotion's)
// Motion blur: with --blur N each frame is rendered N times across the shutter, centred on the frame's time, and
// written as one flat run (f_000000.png …). scripts/encode.sh blends each run of N in linear light (ffmpeg tmix) and
// keeps one frame per run; it reads fps and blur from capture.json, so you don't repeat them.
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = path.resolve(here, "..");
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const opt = (name, d) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d;
};
if (flag("-h") || flag("--help")) {
  const lines = fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1);
  console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith("//"))).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
  process.exit(0);
}

// ------------------------------------------------------------------------------ a tiny static server for the kit
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf", ".mp4": "video/mp4", ".webm": "video/webm", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".css": "text/css" };
function serve(port = 0) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(kit, url.endsWith("/") ? url + "index.html" : url);
    if (!file.startsWith(kit + path.sep) && file !== kit) return res.writeHead(403).end();
    fs.stat(file, (err, st) => {
      if (!err && st.isDirectory()) file = path.join(file, "index.html");
      fs.readFile(file, (e, buf) => {
        if (e) return res.writeHead(404).end("not found");
        res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "no-store" });
        res.end(buf);
      });
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (flag("--serve")) {
  const server = await serve(Number(opt("--port", 5178)));
  console.log(`Preview: http://127.0.0.1:${server.address().port}/html/   (Ctrl-C to stop; edits to timeline.json and brand.json show on reload)`);
  await new Promise(() => {});
}

// ------------------------------------------------------------------------------ a browser
function findChromes() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(os.homedir(), "Library", "Caches", "ms-playwright"),
    path.join(os.homedir(), ".cache", "ms-playwright"),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "ms-playwright"),
    path.join(kit, "remotion", "node_modules", ".remotion"),
  ].filter(Boolean);
  const names = new Set(["chrome-headless-shell", "chrome-headless-shell.exe", "headless_shell", "headless_shell.exe", "Chromium", "chrome", "chrome.exe", "Google Chrome for Testing"]);
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 6 || !fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isFile() && names.has(e.name)) found.push(p);
      else if (e.isDirectory() && !e.name.startsWith(".") || e.name === ".remotion") walk(p, depth + 1);
    }
  };
  roots.forEach((r) => walk(r, 0));
  // headless shells first, newest build first
  return found.sort((a, b) => Number(/headless/i.test(b)) - Number(/headless/i.test(a)) || b.localeCompare(a, undefined, { numeric: true }));
}
async function launch() {
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    throw new Error("Playwright isn't installed: cd html && npm install");
  }
  const args = ["--force-color-profile=srgb", "--disable-lcd-text", "--font-render-hinting=none", "--hide-scrollbars", "--mute-audio"];
  const tries = [];
  const chrome = opt("--chrome", process.env.CHROME_PATH);
  if (chrome) tries.push({ executablePath: chrome });
  tries.push({});
  for (const p of findChromes()) tries.push({ executablePath: p });
  let last;
  for (const t of tries) {
    try {
      const browser = await chromium.launch({ ...t, args });
      return { browser, label: t.executablePath ?? "Playwright's Chromium" };
    } catch (e) {
      last = e;
    }
  }
  throw new Error(`No Chromium to drive. Run: npx playwright install chromium   (or pass --chrome /path/to/chrome)\n${String(last?.message ?? "").split("\n")[0]}`);
}

// ------------------------------------------------------------------------------ capture
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}/html/index.html?capture=1`;
const { browser, label } = await launch();
const query = new URLSearchParams({ capture: "1" });
if (opt("--size")) query.set("size", opt("--size"));
if (opt("--fps")) query.set("fps", opt("--fps"));
if (flag("--no-hud")) query.set("hud", "0");
const url = `${base.split("?")[0]}?${query}`;

async function openPage(width = 1920, height = 1080) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("[page error]", e.message));
  page.on("console", (m) => m.type() === "error" && console.error("[page]", m.text()));
  await page.goto(url);
  await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 60000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(`index.html failed:\n${err}`);
  return page;
}

const t0 = Date.now();
const probe = await openPage();
const film = await probe.evaluate(() => window.film);
await probe.close();
const fps = film.fps;
const blur = Math.max(1, Math.round(Number(opt("--blur", film.blur.on ? film.blur.samples : 1))));
const shutter = Math.min(360, Math.max(0, Number(opt("--shutter", film.blur.shutter ?? 180))));
const from = Math.max(0, Number(opt("--from", 0)));
const to = Math.min(film.duration, Number(opt("--to", film.duration)));
const first = Math.round(from * fps);
const last = Math.min(film.frames, Math.round(to * fps)) - 1;
const count = last - first + 1;
if (count <= 0) throw new Error(`nothing to capture between ${from} s and ${to} s`);
const out = path.resolve(opt("--out", path.join(kit, "out", "frames")));
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (/^f_\d+\.png$/.test(f) || f === "capture.json") fs.rmSync(path.join(out, f));

const jobs = Math.max(1, Math.min(Number(opt("--jobs", 4)), count));
console.log(`capture ${film.ref} · ${film.width}×${film.height} @${fps} · frames ${first}–${last} (${count}) × ${blur} sample${blur > 1 ? `s, ${shutter}° shutter` : ""} · ${jobs} pages`);
console.log(`  browser: ${label.replace(os.homedir(), "~")}`);
const pages = await Promise.all(Array.from({ length: jobs }, () => openPage(film.width, film.height)));
let done = 0;
await Promise.all(
  pages.map(async (page, j) => {
    for (let i = first + j; i <= last; i += jobs) {
      const frameT = i / fps;
      for (let k = 0; k < blur; k++) {
        // sub-frames spread over the shutter, centred on the frame's own time
        const off = blur > 1 ? ((k + 0.5) / blur - 0.5) * (shutter / 360) / fps : 0;
        const t = Math.min(film.duration - 1e-4, Math.max(0, frameT + off));
        await page.evaluate(([a, b]) => window.renderFrame(a, b), [t, frameT]);
        await page.screenshot({ path: path.join(out, `f_${String((i - first) * blur + k).padStart(6, "0")}.png`), type: "png", caret: "hide" });
      }
      if (++done % Math.max(1, Math.round(fps)) === 0) console.log(`  ${done}/${count} frames · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    }
  }),
);
fs.writeFileSync(
  path.join(out, "capture.json"),
  JSON.stringify({ fps, blur, shutter, from: first / fps, to: (last + 1) / fps, first_frame: first, frames: count, width: film.width, height: film.height, pattern: "f_%06d.png" }, null, 2),
);
await browser.close();
server.close();
const next = `scripts/encode.sh ${path.relative(kit, out)} out/video.mp4 --audio audio/master.wav`;
console.log(`done: ${count * blur} PNGs in ${path.relative(process.cwd(), out) || out} · ${((Date.now() - t0) / 1000).toFixed(1)} s\nnext (from the kit root): ${next}`);
