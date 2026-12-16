// Copies the files the film reads into public/, where Remotion's staticFile() finds them. Paths keep their place
// relative to the kit root, so both routes use the same names:
//   assets/**          → public/assets/**          (logo, fonts, your product captures)
//   brand.json font_file and logo, wherever they live
//   audio/master.wav   → public/audio/master.wav   (removed again when the source is gone)
// Runs before `npm run dev`, `npm run render` and `npm run still`. Only copies what changed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = path.resolve(here, "..");
const pub = path.join(here, "public");
const brand = JSON.parse(fs.readFileSync(path.join(kit, "brand.json"), "utf8"));

const files = new Set();
const walk = (rel) => {
  const abs = path.join(kit, rel);
  if (!fs.existsSync(abs)) return;
  if (fs.statSync(abs).isDirectory()) for (const f of fs.readdirSync(abs)) walk(path.join(rel, f));
  else if (!path.basename(rel).startsWith(".")) files.add(rel);
};
walk("assets");
for (const rel of [brand.logo, brand.font_file, "audio/master.wav"]) if (typeof rel === "string" && rel) walk(rel);

let copied = 0;
for (const rel of files) {
  const src = path.join(kit, rel);
  const dst = path.join(pub, rel);
  if (!dst.startsWith(pub + path.sep)) continue; // ignore paths outside the kit
  const a = fs.statSync(src);
  const b = fs.existsSync(dst) ? fs.statSync(dst) : null;
  if (b && b.size === a.size && b.mtimeMs >= a.mtimeMs) continue;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  copied++;
}
const staleAudio = path.join(pub, "audio", "master.wav");
if (!files.has(path.join("audio", "master.wav")) && fs.existsSync(staleAudio)) fs.rmSync(staleAudio);
fs.mkdirSync(pub, { recursive: true });
const audio = files.has(path.join("audio", "master.wav")) ? "with audio/master.wav" : "no audio/master.wav yet (silent render)";
console.log(`sync-assets: ${files.size} file(s), ${copied} copied, ${audio}`);
