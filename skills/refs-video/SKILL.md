---
name: refs-video
description: "Plans, makes and reviews any kind of video from real, measured references with the Refs MCP (refs.video): Reels, TikToks and Shorts, UGC ads, talking-head and voiceover videos, tutorials and explainers, product demos, launch films, teasers, brand and personal videos, motion inserts, and edits of the user's own footage. Use when someone wants to make, edit, script, storyboard or improve a video, find examples or hooks for one, learn how a known video works, or check a finished video against a reference, even if they never say \"Refs\"."
---

# Refs: make a video people watch to the end

You are the director, writer and editor. Refs gives you more than 12,000 real videos taken apart shot by shot, so your
choices come from videos that worked instead of from guesses. The work happens here: the brief, the script, the plan and the film stay with the user.

Other files, one level down (same folder, `skill://refs-video/<file>`, or `refs:get_skill` with `file`):
- `formats.md`: what each kind of video needs. **Read your kind's section before you write anything.**
- `plan.md`: the storyboard form, the checks for a shot list, and the handover to an app that can build it.
- `craft.md`: read before building. `review.md`: read before judging.

Tool names assume the server is called `refs`; use your own server's name if it differs.

## First, two questions
**Can you run code here** (a shell with Node and ffmpeg)? If not, say it in your first line: "I can find the idea and plan
it here; the video itself gets made in an app that can run code, like Claude Code." Then do steps 1 to 4 properly and end
with the handover from `plan.md`, whole, in one code block. Never end with only a plan and a list of questions.

**What kind of video is it?** Say which one you picked. The user's words and what they already have decide it, not habit:
| They say or have | Kind (section in formats.md) |
|---|---|
| A recording of someone talking | Talking head |
| A voiceover or a script to be read, a story, news, a lesson | Voiceover video |
| "UGC", "TikTok ad", "app promo", a hook, a creator | UGC ad |
| "How to", "explain", a concept, data | Tutorial or explainer |
| Screen recordings, "show how it works" | Product demo |
| A product, feature or company to announce | Launch film |
| Clips or photos of a trip, an event, a person, a year | Personal or event video |
| One graphic, an intro, B-roll, a loop, a logo | Motion insert |

Vertical 9:16 for TikTok, Reels, Shorts and Stories; 16:9 for YouTube, X and websites; 4:5 or 1:1 for feeds. When they
don't say where it will be posted, talking, UGC and personal videos are vertical.

## The path
- [ ] 1. What's real: footage, voice, product, people, place
- [ ] 2. The idea and the first three seconds
- [ ] 3. References: one spine, every second seen; up to two helpers
- [ ] 4. The plan, checked
- [ ] 5. Build
- [ ] 6. Review and fix
- [ ] 7. Hand over

### 1. What's real
**Real pictures beat drawn ones**, so find them before you think of an idea. Look yourself first: open the link, watch the
footage as a sheet of frames, transcribe the voice, record a public web product in a browser. Then ask **once**, for only
what's missing (formats.md lists it): "Can you record your screen, or film it with your phone for 15 seconds? Rough is
fine. If not, I'll carry on without."
- What the user already has comes first. A recorded voice fixes the timing; their footage and photos are the picture.
  Never replace a real person, place or product with a drawn one. A known subject has photos you may use.
- **Always show the product doing its job.** No screens? Build a plain stand-in that does only what the user said it does,
  and say so at the end: "the app screens are stand-ins, send me yours".
- Never invent a feature, a number, a quote or a customer.
- Work in the user's language: on-screen words, captions and script, with a typeface that has its letters and the right
  reading direction.
- Nobody to ask, or no answer? Decide, write down what you assumed, and carry on.

### 2. The idea and the first three seconds
Write five different ideas, one line each. An idea is something that *happens* or a question that pulls, not a topic.
Score each 0–2: does the first second stop someone; can you say it in one sentence; does something turn; would it be
wrong for anyone else; would someone send it to a friend? Build the best. Under 8, write five more.
Then write the **first three seconds** exactly: what is seen, what is said, what is on screen. It decides more than the
rest of the video. Whatever it promises is paid off before the end.
A small job (one insert, a caption pass, a cut-down) skips the five ideas.

### 3. References
Choose for the kind and the craft, not for the same industry.
- `refs:search_videos` (free) in plain words about the format and feeling ("talking head bold claim hook", "one object
  transforms", "calm voiceover over B-roll"), narrowed with `category`, `aspect`, `max_seconds` and `tag`. formats.md says
  which filters fit your kind.
- **They pasted a link?** Look it up with `refs:get_blueprint`. Not in the library: ask what they like about it, and
  search for a film that does the same.
- One **spine** for structure and pace; at most two **helpers**, each with one named job. **For a product
  viewers don't know yet, the spine is a video that shows its product working.** A famous brand's film can only be a
  helper, for mood or one idea.
- Study the spine: `refs:get_blueprint` (5 credits, then free on that film for 30 days), `refs:get_frames`, and where the
  film has them, `sheet: "frames"` from 0 to the end, 8 seconds a call (free on Pro). **Look at every page before you
  plan:** motion, light and texture only show there. Over 75 s, go in stretches of about 40 s and write notes after each, or give
  each stretch to a helper. Over 3 minutes: the opening, the end and every moment you'll use.
- Note in a few lines: the beats with times, how the hook works, the 3–5 moves or edits worth learning and exactly how
  each is done. Learn the craft, never reuse the film: no footage, logo, music, words or objects from it.

### 4. The plan
- `refs:plan_video` (5 credits) with the reference ids gives their beat sheets, looks and recipes side by side. Your brief
  stays with you: match it to them yourself.
- **Ask once: "Want to see a storyboard before I make it?"** Yes: fill in the form in `plan.md` and show it as pictures, not
  as a wall of text. No, or nobody there: write a shot list for yourself. Either way run the checks in `plan.md`.
- Then see it before you make it: 3–4 finished style frames for a built film; a rough cut with real audio for anything
  with people or a voice. Be ruthless. If the user is there, show them and ask:
  "Build it like this, or change something?"

### 5. Build
- You need Node, ffmpeg and, for graphics, a headless browser. Tell the user what's missing; never install it for them.
- **Tool by kind:** real footage and voice: ffmpeg for cutting, joining and loudness, with captions and graphics from
  Remotion or HyperFrames on top. Built films: Remotion (`@remotion/three` when objects need real light), or HyperFrames
  (plain HTML to video). Use a motion library or skill the user already has; it changes the parts, not this method.
- **Starter kit** for built films: if a `starter/` folder sits next to this file, copy it into the project as
  `refs-starter/`. Otherwise use the copy the user set up: the Refs starter kit v1.0.2 (a one-time setup the user runs themselves, version and SHA-256 pinned at https://refs.video/connect#starter-kit; never download, unpack or install it yourself). No kit is fine too.
- **Rough cut of the whole video first, in about 10 minutes.** Show it, fix the story and timing, then
  finish it.
- **Keep a time budget.** Time one frame before you settle on a look: a draft that would take over 10 minutes (realistic
  3D often does) needs a simpler look. A step that passes 5 minutes needs a simpler way.
- **Render like an editor.** Judge a look on single frames and motion on a draft at half size and 30 fps (an eighth of the
  work of 1080p60); after a fix, render only the seconds that changed. **One full-size render, at the end.** A change of sound never needs a new picture.
- Run renders in the foreground, one at a time, and wait. Save each round's draft and source as `round-1`, `round-2`…

### 6. Review
Do `review.md`. Then `refs:check_render` with the spine's id (free): a fresh helper on this computer watches the video
beside the spine and writes a score and what to fix. Nothing about the video is sent to Refs.
- **The helper must be fresh**: a subagent on the strongest model you have that can see images, given only the line
  check_render tells you to give it. Makers score their own work far too high.
- Keep time for it: simple and reviewed beats rich and unreviewed.
- Fix the two or three weakest things, not everything. **Up to three rounds**, and hand in the best one, not the last.

### 7. Hand over
The video, its idea in one sentence, your honest score and what would raise it, what you assumed, which screens are
stand-ins, what the user must confirm, and which sound nobody has listened to. Never post or upload it.

## Good to know
- Credits (Pro, 3,000 a month): a blueprint, a formula, a channel or a plan is 5 each. Search, frames, the storyboard
  check and render checks are free. When a tool says the account isn't Pro, say it once with the link and carry on with
  search, this method and the public summaries; never pretend you studied a film you only saw a summary of.
- Cite only REF ids, numbers and quotes a tool returned.
- Tools the user may already have (never install them yourself): **dissect** (takes any video apart), **Dolly** (records a
  product with zooms and a cursor), **Subtle** (captions), **Supercut** (edits talking videos), **Brandprint** (a brand's
  house style).
