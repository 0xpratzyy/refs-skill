# Refs starter kit

Rebuild a Refs blueprint as your own film without rebuilding the plumbing. The kit gives you:

- frame-exact timing from the measured timeline
- motion blur
- a correct H.264 encode
- loudness mastering
- a placeholder tempo guide (`scripts/bed.py`, for rough timing only — replace with a licensed track before final encode)
- a score against the reference

**Needs:** Node 20+ and ffmpeg (with ffprobe), in a macOS or Linux shell (on Windows, use WSL). Python 3 with numpy is needed only for the optional placeholder tempo guide (`scripts/bed.py`). If you have [uv](https://docs.astral.sh/uv/), it fetches numpy itself.

## Version

This is **v1.0.1** of the kit. Each version is published once and never changed, at
`https://refs.video/starter/refs-starter-<version>.zip`, with its SHA-256 next to it on https://refs.video/connect#starter-kit.
Both routes ship a `package-lock.json`, so `npm ci` installs exactly the versions the kit was tested with.

## What's here

| Path | What it is |
|---|---|
| `timeline.json` | The reference's measured timeline. The sample is a reduced real one, so everything renders out of the box. Replace it with yours. |
| `brand.json` | Your font, colours, logo and CTA, plus the output size, fps and motion blur. Both routes read it. |
| `remotion/` | The Remotion 4 route: one `<Sequence>` per shot at your fps and a labelled placeholder per picture. Helpers are in `src/lib/`. |
| `html/` | The no-framework route: `index.html` draws every frame from `renderFrame(t)`, and `capture.mjs` steps it with Playwright. |
| `scripts/` | `encode.sh`, `master.sh`, `bed.py` (placeholder tempo guide only), `timeline-to-frames.mjs` and `measure.mjs` |
| `assets/` | Your logo, font files and product captures. Both routes read from here. |

Run every command from this folder. Renders go to `out/`, audio to `audio/`.

## The loop

### 1. Get the timeline

Ask your agent, with the Refs MCP connected:

> Call get_blueprint("REF-####", format: "json") for my reference and save its `timeline` field as timeline.json in refs-starter.

Saving the whole answer works too: the kit unwraps `timeline`. Then see the film in frames at your fps:

```sh
node scripts/timeline-to-frames.mjs
node scripts/timeline-to-frames.mjs --fps 24 --json > frames.json
```

### 2. Fill brand.json

- `font`: add `font_file` (in `assets/`) if the font isn't installed.
- `bg`, `ink` and `accents`.
- `logo`, `cta_text` and `cta_url`.
- `output`:
  - `size`: `"1920x1080"`, an aspect like `"9:16"`, or `null` for the reference's aspect at 1080p.
  - `fps`: `null` uses the reference's.
  - `motion_blur`, `blur_samples` and `shutter_angle`.

### 3. Build in Remotion or HTML (route by style)

Pick the route by style: **HTML/Canvas/WebGL2 (`html/` + `capture.mjs` + 3× shutter blur)** for shader & heavy kinetic motion graphics; **Remotion (`remotion/`)** for structured UI/SaaS/caption edits. Gather real logo + product URL/screenshots (or live Playwright/Dolly captures) in `assets/` before building — never fake CSS wireframe boxes.

**Remotion**

```sh
cd remotion && npm ci      # installs the exact versions in package-lock.json
npm run dev        # Studio: scrub the placeholders against the timing overlay
npm run render     # → out/remotion.mp4 (the first render downloads Chrome Headless Shell)
npm run still -- --frame=120    # one frame → out/still.png, to check a moment quickly
cd ..
```

To replace a placeholder, copy `src/shots/ExampleShot.tsx` and register it in `src/shots/index.ts`. The helpers in `src/lib/`:

- `frames.ts`: seconds ↔ frames, the beat grid and cues.
- `ease.ts`: the blueprint's eases.
- `motion.ts`: applies a measured camera or element move.
- `cadence.ts`: holds drawings on twos or threes.

For the final render, turn off the timing overlay: `npm run render -- --props='{"hud": false}'`. The same props override `size`, `fps` and `motionBlur` for a single render.

**HTML**

```sh
cd html && npm ci && npx playwright install chromium   # npm ci installs the exact versions in package-lock.json
npm run preview                        # scrub at http://127.0.0.1:5178/html/
node capture.mjs                       # → out/frames: PNGs with motion-blur sub-frames
node capture.mjs --from 0 --to 2       # just a stretch
node capture.mjs --no-hud              # without the timing overlay, for the final render
cd ..
```

To replace a placeholder, register a renderer in `SHOTS` at the top of `index.html`. Keep every motion a function of `t`.

### 4. Music, master, encode

Ask for a licensed track or ElevenLabs first (or CC0 with a licence log) for the final mix. If none is available yet, deliver clean video + optional `scripts/bed.py` placeholder track clearly marked **"swap music before posting"** — never ship synthesized audio as final:

```sh
# Optional rough-cut placeholder tempo guide only — replace with a licensed track before final encode
uv run scripts/bed.py                                   # → audio/bed.wav   (or: python3 scripts/bed.py)
scripts/master.sh audio/track.wav audio/master.wav x    # x/youtube −14 · tiktok −12 · web −16 LUFS, −1 dBTP
scripts/encode.sh out/remotion.mp4 out/video.mp4 --audio audio/master.wav    # Remotion route
scripts/encode.sh out/frames out/video.mp4 --audio audio/master.wav          # HTML route: blur merge from capture.json
```

`out/video.mp4` is the file you post: H.264 High, CRF 16, yuv420p, BT.709 tags, aq-mode=3, AAC 192k and +faststart.

Once `audio/master.wav` exists, the Remotion Studio and render play it too.

### 5. Check it against the reference

```sh
node scripts/measure.mjs out/video.mp4 > render.json
```

Then ask your agent to call `check_render` (free on Pro) with your reference id, that JSON as `render`, and `target` set to where you'll post it (`x`, `youtube`, `tiktok` or `web`: the same names as the master.sh presets). It scores cut timing, brightness, motion, loudness and format, and gives frame-exact fixes. Fix, re-render, measure, repeat.

## Good to know

- **Timing.** Every frame number goes through seconds with one rounding rule. A cut at 3.667 s lands on f110 at 30 fps and f220 at 60 fps, in both routes and in the frame table.
- **Pictures.** Cuts, dips and flashes the reference makes inside a shot (`internal_changes`) become their own sub-sequence ("part 2 of 4"). Focus pulls stay as markers.
- **Motion blur.** It is on by default and matters most at 24–30 fps:
  - Remotion uses `CameraMotionBlur`.
  - The HTML route captures sub-frames, and `encode.sh` blends them in linear light with ffmpeg `tmix`.
- **The placeholder tempo guide (`scripts/bed.py`)** is a placeholder tempo guide only (do not post synthesized audio — replace with a licensed track before final encode). It follows the reference's grid only when the measured tempo confidence is at least 0.5; below that it plays pulse-free, with chords moving on the cuts. Force a tempo with `--bpm 96` or change the key with `--key "E minor"`. Nobody can judge taste from numbers, so listen once before you post.
- **Type.** Outlined (stroked) text shows seams on variable fonts. Use a static instance.
- **Measured values.** Boxes are fractions of the frame and cap heights are px at 1080p. They describe the reference, not your brand: keep its timing and layout, and use your own look.
