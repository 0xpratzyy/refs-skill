# Craft: building the film

Read this before building. The numbers are defaults: where the spine measured something different, follow the spine.

## Words
- 1–5 words a line (7 at most), one claim, the words a customer would use. A line its picture already says is cut.
- Read at a glance: a lone line about 1.2 s on screen; about 0.3–1.5 headline words a second. Plain narrated launch
  voice runs about 2.8 words a second; check text-to-speech speed against that.
- At least 15% of the frames carry no text. At most two text blocks on screen at once outside a product shot.
- **Never:** hype words (unleash, reimagine, seamless, elevate, unlock, supercharge, revolutionize, "the future of",
  magic), slogan shapes ("X, reimagined", "Less X. More Y."), "Introducing…", eyebrow labels, stacked taglines,
  keyword piles, filler or placeholder text, invented metrics.

## Type
- One typeface for the film (plus a mono for code), unless the brand says otherwise.
- Big: a line alone at roughly 7–9% of the frame height for its capitals, never tiny print; check it at phone width.
- Lines arrive whole or in 2–3 chunks, never word by word. Vary how lines enter (build, blur-in, slide) so no two in
  a row match, and give the film one type moment (a giant word with the product behind it, a line pushed apart).
- Emphasis is quiet: the key word in the accent colour on at most two lines. Statements sit centred in the middle
  band of the frame unless they sit over a full picture.
- Contrast at least 3:1 against what is behind the words, without a grey glow propping them up.

## Picture and UI
- **Mandatory real product assets before building:** require the real logo + product URL/screenshots (or live
  Playwright/Dolly captures) before building any scene.
- **Polarity preservation:** match the spine's light/dark act structure (if Act 1 is crisp light and Act 2 turns dark,
  keep that polarity turn using your brand's light and dark surfaces — don't collapse the whole film into one uniform
  dark tint).
- **Zero wireframe/mockup slop:** never invent fake placeholder UI boxes, synthetic icons, or made-up telemetry cards
  where real film stills, product captures, or real imagery belong.
- Show the product's real screens, built or captured at film size, with its real strings. No "Lorem", no bracket
  slots, no stand-in numbers, no grey boxes where pictures belong.
- Crop captures so no account name, email, sidebar or other tab shows.
- Fill the frame. Give sizes in px or % of the frame. Small cards centred on an empty background read as a slideshow.
- Data must agree when paused: counts that add up, newest first, a face with its own name.
- Real people, places and objects are real photos or footage, never drawn stand-ins.
- Logos of other products: current official marks only, shown one consistent way. Never put another film's footage,
  logo or music in the user's film.
- **AI-generated footage:** use only the stable start (clips tend to drift after about 3 s); lock the camera for
  plates that will hold a screen; keep the clip's native frame rate (frame-blended resampling ghosts faces); don't add
  synthetic camera moves on top of AI motion.

## Motion and cuts
- **Preserve act polarity turns:** keep the spine's light/dark act transitions and lighting contrast across cuts — don't
  flatten a light→dark turn into one uniform dark grade.
- **Hidden cuts are still cuts.** Keep a scene change at each of the spine's cut frames and hide it with a whip, blur
  or match. Don't remove it.
- **A floor for motion:** at most about 40% still frames, and each shot within about 2x of the spine's motion.
- **The opening moves:** frame 0 shows the subject, and something changes by 0.5 s.
- **Labels stay with their values:** in a UI crop or push-in, a value never leaves the frame without its label, and
  no text is cut by the frame edge unless it is passing by for less than 0.5 s.
- **Build a full screen:** if the product's UI is thin, build or capture a dense, real-looking screen before cutting
  into it. The spine's richness usually comes from its screen.
- Never linear: every move eases (fast out, long landing to arrive; ease in-out to reposition). Zooms feel even on a
  log scale.
- One camera move per shot with a job, landing before the cut; otherwise hold still (no idle float or drift). Something
  purposeful moves in every shot; a hold is the tail of a landing, rarely over a second.
- Nothing changes state in a single frame; nothing scales up from zero; no bounce or overshoot on text.
- Hand one element across each scene change (it grows, flies, becomes the next thing). Hide hard cuts inside a blur,
  behind an element held in place, or in a fast whip with motion blur. Use 2–3 transition kinds in a film, none over
  about 40% of the changes. Never a cross-fade of two scenes.
- Land acts, the reveal and the end card on the music's beats or bars; a short stop or dip (0.2–0.5 s) before the
  biggest reveal sells it.
- End card: built from the last element, centred, slowly creeping in about its centre to the last frame (never sliding
  off) while the music rings out. The name once, one fact or action under it.

## Sound
- **Audio fallback:** ask the user for a licensed track or ElevenLabs first; if none is available, deliver clean video
  + optional `scripts/bed.py` placeholder track clearly marked **"swap music before posting"** — never ship
  synthesized audio as final. Source order when choosing real audio: the user's own track, then a connected music or
  SFX tool (e.g. ElevenLabs), then CC0 libraries with a licence log. The bed must be stereo.
- Choose the track before you time the picture, and cut the picture to it. Never a silent film.
- Music must be licensed for the use: CC0, CC-BY with credit, a paid library, or the user's own. Never rip a
  commercial song, least of all for a paid ad.
- Cut music on bar lines and end on its own ending, never chopped. Measure tempo by autocorrelation across 1–8 beat
  lags (a first peak can be a harmonic: 96 or 160 for a 120 BPM track). At 30 fps, one beat of 120 BPM is 15 frames.
- Give each visible action a real recorded effect (a line landing, a click, a result, the end hit). Before placing a
  file, measure its onset and peak: some start with silence or peak late. Thin dense events (keystrokes faster than
  about 15 a second sound like a rattle). Pan effects with the motion on screen. Reject effects that sound synthetic.
- Place hits on measured onsets or downbeats, not transcript word starts (those run early on sung vowels); every hit
  within one frame of its picture.
- Voice over music: duck the music per line by about 4–9 dB (aim for roughly 10 dB of voice over music), not one
  deep fixed duck. In a narrated film, speech carries most of the runtime.
- Master to −14 LUFS integrated and −1 dBTP unless the platform needs otherwise. Bring the premix near −15 LUFS before
  the limiter so a linear loudness pass doesn't fall back to dynamic mode. Scan the final mix for dropouts and gaps.
- You can't hear: run an audio check (earshot or similar) on every mix, and tell the user which audio no person has
  listened to yet.

## Build and render
- **Render engine routing:** pick the route by visual style before coding:
  - **HTML/Canvas/WebGL2 (`starter html/` + `capture.mjs` + 3× shutter blur)** for shader & heavy kinetic motion
    graphics.
  - **Remotion (`starter remotion/`)** for structured UI/SaaS/caption edits.
- One timeline file is the only source of timing; picture, sound cues and checks read it.
- Every frame is a pure function of time: no CSS transitions or keyframes, no `Math.random`, `Date.now` or
  `performance.now` (use a seeded random). Load fonts before measuring text.
- Render a whole draft early; take stills from the draft instead of re-rendering one frame at a time.
- To change only the audio, remux (`ffmpeg -i film.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy …`) instead of
  re-rendering. Check the platform's upload limit before picking a bitrate.
- Tag BT.709, dither gradients so they don't band, never upscale a final.

### Remotion pitfalls
- `background-clip: text` loses its clip in renders (a solid bar over the words): use a mask instead.
- Very canvas-heavy films can crash in one pass: render each section, join with `ffmpeg -f concat -c copy`, then mux
  the mix.
- Setting `ctx.font` resets `fontStretch`: put the width (e.g. `expanded`) inside the font string.
- Some packaged variable fonts ship one width only: bundle the full variable woff2 when you need others.

### Building a long film in parallel
Build the shared kit and 2–3 style frames first, then one builder per section, each in its own folder. Share one
scene clock so nothing jumps at a seam, give every seam a reference frame both sides must match, and have each section
report the frames of its sound cues.
