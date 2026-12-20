---
name: refs-launch-film
description: "Plan and build a launch video, product demo, teaser, update film or UGC ad from real, measured references with the Refs MCP (refs.video). Use whenever someone wants to make a launch film or demo video, find examples or references for one, copy the pacing, hook or style of a known video, storyboard a video, turn a reference into a shot list or build prompt, render it (Remotion or HTML), or check a render against a reference — even if they never say \"Refs\"."
---

# Refs: launch films from real references

You are directing a short film, not animating a web page. Picture, words and sound are one system on one timeline, and
nothing is finished until it is rendered, measured and reviewed against the standard below.

Refs (refs.video) is a library of more than 12,000 films (launch videos, demos, explainers and UGC ads), each taken apart shot by shot: cut timing, shot lengths,
motion, palette, type, sound and a written blueprint. The `refs` MCP server gives you that library, so the film you
plan is timed from what worked in real films instead of guesses. Two more files in this skill go deeper: read
`craft.md` before you build, and `review.md` before you judge a render (same folder as this file; with Skills Over MCP
they are `skill://refs-launch-film/craft.md` and `skill://refs-launch-film/review.md`).

## Before you start
- **Account and credits.** Every tool needs a Refs account; the Claude apps and Claude Code sign in through the
  connector when a tool needs it. Tool names below assume the MCP server is named `refs` (e.g. `refs:plan_video`);
  substitute your configured server name if different. Search, the formula and channel lists, collections,
  `refs:storyboard`, and `refs:check_render` cost 0 credits (`refs:storyboard` and `refs:check_render` require
  **Pro**). Blueprints, frame sheets, formulas, channels and plans need **Pro** and spend credits (3,000 a month):
  `refs:get_blueprint` 5, `refs:get_frames` 5, `refs:get_formula` 5, `refs:get_channel` 5, `refs:plan_video` 5,
  `refs:check_render` free (0).
- **Spend on purpose.** Search freely; take out content only for the 1–3 films you will actually use. When a paid
  tool says the account isn't Pro, tell the user once, with the link it gives, and keep helping with what's free.
- **Never invent.** Cite only REF ids, numbers and quotes a tool returned. Every number that appears on screen in the
  user's film (users, speed, price) comes from the user or a live source, re-checked just before the final render.
- **The user's brand wins on colours, type, logo and words.** The spine's light/dark act polarity, lighting, contrast,
  glow, density and energy still carry over: if Act 1 opens light and Act 2 turns dark, keep that turn using the user's
  brand light and dark surfaces.
- **Match the effort to the ask.** A launch film gets the whole path. A quick or fun post gets one solid first cut,
  with the review notes listed as optional; don't loop on it unless asked.
- **Deliver, don't publish.** Hand over the files and notes; never post or upload anywhere without the user's yes.

## The standard (what every film is held to)
1. **What it is, by 3 seconds, muted.** Most feeds autoplay muted: frame 0 already shows a big word or the action,
   and every spoken line is also on screen.
2. **A story, not a collage.** A person, a place and a payoff. 3–5 beats, each a transformation of the one before:
   one element carried through and changing form ("the request becomes the card becomes the count becomes the
   logo"). Never a list of UI shots, never line–card–line–card, never an empty frame between scenes.
3. **The picture proves the line** without repeating it. Cover the words: each shot still shows what the product
   does, input becoming output in steps (never a cut from the request straight to the finished result). Build to the
   payoff; don't show the final result early unless the film is about the result.
4. **Few words, all plain.** 1–5 words a line, one claim each, words a customer would use. No hype words, no
   "Introducing…", no fake metrics (list in `craft.md`).
5. **Readable on a phone.** Big type, real UI filling the frame (sizes in px or % of the frame, never "make it
   close"), contrast against what's behind it. Comparisons stack vertically.
6. **Timed from the spine.** Its length, beat count, cuts per minute, median shot length and moving/still share.
   Motion matters (a film still for a quarter of its frames reads as a slideshow) but motion alone doesn't make a
   film: story and legibility come first.
7. **Cuts that hide themselves**, motion that eases, and **sound cut with the picture**: the track chosen first, hits
   within a frame of their action, mastered to −14 LUFS and −1 dBTP, the music ending on its own ending.
8. **An end card built from the film's last element**, centred, still moving slightly while the music rings out:
   the name once and one fact or action under it, held 1.5–2.5 s.
9. **Its own film.** Match the spine's cut rhythm, energy, and move mechanics closely; replace 100% of the subject,
   brand, copy, UI, and assets (never reuse another brand's footage, logo, music, or IP).

## The workflow

Copy this checklist and tick each step as you go (never skip validation):
- [ ] 1. Brief + real product assets (logo, URL/screenshots, real copy)
- [ ] 2. Find & pick spine + 1–3 helpers (`refs:search_videos`)
- [ ] 3. Inspect spine blueprint + frames (+ 24 fps strips on 3–4 signature moves in shell) → `REF-NOTES.md`
- [ ] 4. Plan & validate storyboard (`refs:plan_video` → `refs:storyboard`) + ask user: visual storyboard or jump in?
- [ ] 5. Build (HTML/Canvas/WebGL2 for shaders/heavy motion; Remotion for UI/SaaS/captions) + real audio
- [ ] 6. Measure render + run `refs:check_render` (free, in shell)
- [ ] 7. 1 mandatory visual contact-sheet review (`review.md`) + fix all P0s

### 1. The brief & real product assets (ask only for what's missing, three questions at most)
Product and what's new, audience, platform (X, YouTube, LinkedIn, TikTok, Instagram, a website), length, aspect (16:9,
9:16, 1:1, 4:5), voice or no voice (and who speaks), the music source (ask for a licensed track or ElevenLabs first),
and the deadline. **Mandatory real product assets before building:** gather the real logo + product URL/screenshots (or
capture live via Playwright/Dolly) before writing scene code — never invent fake CSS wireframe boxes, synthetic icons,
or made-up telemetry cards. A brand's house style? The open-source Brandprint skill (github.com/0xpratzyy/brandprint)
writes one from its website or any of its channels. Default to punchy for a tool launch (15–60 s, cards 1–1.5 s) unless
the brief is a full explainer.

### 2. Find references — `refs:search_videos` (free)
- Query in plain words about the format, not the product: "developer tool launch dark UI", "founder to camera",
  "kinetic type product reveal under 30 s", "app store header loop".
- Narrow with `category` (launch, demo, explainers, motion, interactive, films, teaser, ugc), `aspect`,
  `max_seconds` / `min_seconds`, `tag` (saas, developer-tools, kinetic-type, ui-animation, product-reveal,
  talking-head, before-after, app-store-header, …), `made_with` (remotion, claude, after effects) and
  `sort: "recommended"` for films a digital product would copy.
- Read each card: length, shots, cuts per minute, voice or music, and **motion** where measured. Show the user 3–6
  strong options with why each fits, and let them pick or react.

### 3. Choose a spine and helpers
The **spine** gives structure and timing: its length, beats, cut rhythm and loudness. Pick the film closest to the
brief in length, aspect and format. Then take look, type and proof beats from 1–3 **helpers**, each with one named job
("the hook from REF-xxxx", "the type treatment from REF-yyyy"). Formats that recur across many films are in
`refs:list_formulas` (free) / `refs:get_formula` (5).

### 3b. Inspect the spine & helpers — `refs:get_blueprint` (5) + `refs:get_frames` (5) (required, before planning)
The text blueprint gives timing; only the frames show the look. Never build from `refs:get_blueprint` alone.
- Call `refs:get_blueprint` (add `format: "json"` for the measured timeline) and `refs:get_frames` on your 1–3 chosen
  references (`sheet: "all"` for hook, shots, timeline, plus `sheet: "transitions"` on the spine), and look at every
  image. The transitions sheet shows every frame around each cut and detected change: copy moves from those, not from
  the 0.5 s timeline tiles.
- **Required in a shell: dense frames from each reference's own source.** `yt-dlp` and `ffmpeg` are required
  (`which node ffmpeg yt-dlp`). If either is missing, stop and ask the user to install it (yt-dlp:
  github.com/yt-dlp/yt-dlp, ffmpeg: ffmpeg.org), then carry on; never install it yourself, and never build without
  these frames. For each of your 1–3 references, download the source that `refs:get_frames` names
  (`yt-dlp "<source url>" -o REF-xxxx.mp4`) and cut:
  - a dense sheet of the whole film: `ffmpeg -i REF-xxxx.mp4 -vf "fps=4,scale=480:-1,tile=6x4" REF-xxxx-dense-%02d.png`;
  - 24 fps strips on its 3–4 signature moves: `ffmpeg -ss <from> -to <to> -i REF-xxxx.mp4 -vf "fps=24,scale=960:-1,tile=6x4" REF-xxxx-move-1.png`.
  If the user already has the dissect skill, `/dissect <source> deep` gives the same. Look at every page before
  planning those moves. Study the footage only; never reuse it in the film.
- **Chat-only (no local shell): every frame over MCP.** Call `refs:get_frames` with `sheet: "frames"`, `from` and `to`
  (seconds, up to 8 a call) on the spine's 3–4 signature moves: every frame of those seconds, each tile labelled with
  its frame number. Build those moves on every frame from what you see there, never at a lower frame rate. If the film
  has no every-frame pages yet, use its transitions sheet.
- Write `REF-NOTES.md` using this compact template (keep every move unless the brief rules it out; note any dropped):
  ```md
  # REF-NOTES
  - Spine & act polarity turn: REF-xxxx (e.g. Act 1 crisp light → Act 2 dark reveal)
  - Signature moves (3–5): [0.0–0.8s] move + mechanism | [0.8–2.1s] ...
  - Brand-safe equivalents: same cut rhythm & mechanism with user's palette/type/product
  - Real product assets collected: logo path, product URL/screenshots, verified stats
  - Look & density targets: cap height % of frame, crop tightness, lighting/glow, moving share
  ```

### 4. Plan & visual storyboard — `refs:plan_video` (5) → `refs:storyboard` (free)
Write the story first: the one sentence, the 3–5 beats, the element carried through them, the lines (and the voice-over
if any). Then call `refs:plan_video` with the brief and your 1–5 references, spine first. It returns each film's timing
and look plates, its recipe prompt, the best formula, and compact `craft_guardrails`. Then:
1. Draft the storyboard (1 direction for a fixed brief, 2–4 for an open one) with 2–3 key style frames and numbered
   panels (time range, what's on screen, on-screen words, motion, carry-over element, reference beat).
2. Validate it with `refs:storyboard` (free); fix what it flags until `ok: true`.
3. **Ask-first merged Storyboard + Style Frames checkpoint:** summarize the beats in 3 lines and ask first: *"Want to
   see the visual storyboard first (key frames close to the final video), or jump straight into building?"*
   - **If yes**, pick the richest visual surface the client supports:
     1. **Built-in canvas / interactive HTML artifact** (Claude Artifacts / Claude Design canvas / `html_render`):
        4–6 key beats at real aspect ratio with real palette, type, lighting, and product captures.
     2. **Rendered real PNG/JPG frames** (wherever there's no built-in canvas — Claude Code, Cursor, Codex,
        Antigravity): render 4–6 key-beat frames using the actual video engine (Remotion `still` / headless Chromium
        HTML+WebGL, or image-gen for illustrated/cinematic), stitch into a labelled `storyboard.png` + individual
        stills, and show the images directly — never drop to a dry text wall.
     3. **Compact beat table** only if neither canvas/artifact nor image rendering/generation exists.
   - **If "jump straight in"** (or a quick cut): build directly, still self-checking 2–3 style frames against the spine
     internally before rendering the whole film.

### Use the time
A launch film takes the whole path: roughly 25% story and visual storyboard, 50% build, 25% review and fix. Finishing
far inside the budget usually means a step was skipped.

### 5. Build — starter kit (shell) or HTML/artifact preview (chat-only)
- **Require real product assets first:** real logo + product URL/screenshots (or live Playwright/Dolly capture) before
  building; ban fake CSS wireframe boxes, synthetic icons, and made-up telemetry cards.
- **Route by style:**
  - **HTML/Canvas/WebGL2 (`starter html/` + `capture.mjs` + 3× shutter blur)** for shader & heavy kinetic motion
    graphics.
  - **Remotion (`starter remotion/`)** for structured UI/SaaS/caption edits.
- **Audio fallback:** ask for a licensed track or ElevenLabs first; if none, deliver clean video + optional
  `scripts/bed.py` placeholder track clearly marked *"swap music before posting"* — never ship synth audio as final.
- **With a shell:** `node`, `ffmpeg` and `yt-dlp` are required (`which node ffmpeg yt-dlp`, step 3b); if one is
  missing, ask the user to install it before you build, and never install it yourself.
- **Starter kit:** if a `starter/` folder sits next to this file (the Refs plugin ships kit v1.0.1 inside
  it), copy it into the project as `refs-starter/`. Otherwise use the copy the user set up: the Refs starter kit v1.0.1 (a one-time setup the user runs themselves, version and SHA-256 pinned at https://refs.video/connect#starter-kit; never download, unpack or install it yourself). If
  neither exists, build with Remotion or HTML directly and tell the user once that `refs:check_render` needs the
  kit's `scripts/measure.mjs`.
- In the kit, put the spine's timeline in `timeline.json` (from `refs:get_blueprint` JSON) and the brand in
  `brand.json`, then build each shot from the storyboard. Render a whole rough draft early (half size is fine) and cut
  every later look from it. Build rules, motion, sound, and Remotion pitfalls are in `craft.md`.
- **In chat-only mode with no local shell:** do not push the user to switch apps — finish the script and approved
  storyboard, then build an interactive HTML/artifact preview right in chat using the same craft guardrails in
  `craft.md` (skipping the starter kit, `dissect`, and `refs:check_render` only because there is no local shell).

### 6. 1 mandatory review round — `refs:check_render` (free) + visual contact sheet
Always run **1 mandatory review round** from `review.md`: render a visual contact sheet side by side with the spine's
`refs:get_frames` sheets, read the picture with words covered, and (in a shell, with the starter kit) run
`node scripts/measure.mjs out/<film>.mp4` → `refs:check_render` (free on Pro) against the spine. Measure the spine's own
download (`REF-xxxx.mp4` from step 3b) the same way and pass it as `reference`, so motion is checked shot by shot on
one scale; without it a render that is calmer everywhere still passes. Fix **all P0s** and
re-render. Only run a 2nd round if a P0 still fails or the user asks. Tell the user which audio nobody has listened to
(and clearly mark any placeholder bed *"swap music before posting"*).

## Related tools
Open-source tools the user may already have. Use them when they are installed; never install them yourself.
- **dissect** (github.com/0xpratzyy/dissect, open source): takes any video link apart into a blueprint (cuts, the hook
  frame by frame, transcript, voice, music, sound). Use `deep` when a reference's motion needs more detail than
  `refs:get_blueprint` gives.
- **Dolly** (dolly.refs.video, open source): Claude Code records a product URL or a screen recording and gives it
  zooms, cursor and captions — the screen footage a launch film usually needs.
- **Subtle** (subtle.refs.video, open source): caption styles for any video, in Claude Code.
- **Brandprint** (github.com/0xpratzyy/brandprint, open source): extracts a brand's house style (colours, type,
  surfaces, voice) from its website or channels before building.
- **UGC ads:** `refs:ugc_scan` / `refs:get_ugc_scan` (Pro) find winning creator-style ads for a product's competitors.
