# The plan: storyboard it, check it, hand it over

Contents: the storyboard form · the checks · the handover. Everything here is filled in on the user's side; none of it is
sent to Refs.

## The storyboard form
For when the user wants to see the video before it's made. Fill in every line, then show it: a canvas if your app has one,
else one HTML page with a drawn frame per panel, else a table. Draw each frame simply but in the real shape (9:16, 16:9…),
with the real words, the real colours, and an arrow for what moves. Mark any frame that needs something you don't have.

```text
Title:                     Size and length:
The idea in one sentence:
The first three seconds:   (seen / said / on screen)
Look:                      (3–5 colours, typeface, light)
Sound:                     (voice, music, effects)
References:                (REF id: its one job)
Open questions for you:

Panel 1    0–2.5 s
  Picture:        what is in the frame, how close, what is near and far
  Moves:          what moves, from where to where; the camera
  On screen:      "the exact words"
  Said:           "the exact words"
  Sound:
  Into the next:  what carries across, and how (cut / match cut / push / morph …)
  Made from:      have it / will build it / stand-in / you need to film it
Panel 2 …
```

Then ask one question: "Make it like this, or change something?" Change only what they name, and keep the rest.

## The checks
Run them on the storyboard, or on a plain shot list (shot, in and out, seen, moves, on screen, said, sound, into the
next). Fix before you build:
1. The first shot starts at 0, each shot starts where the last one ended, and the last ends at the video's length.
2. No shot has an end before its start. With a recorded voice, no cut falls inside a word.
3. Every shot changes something from the one before. Cut the ones that don't.
4. Every handover says what carries across it: an object, a movement, a sound, a word. Nothing carries? Then it's a hard
   cut on a beat or a word, not a fade.
5. Words on screen stay up for at least (words ÷ 3 + 0.5) seconds, and never compete with other words. Captions of
   speech are the exception: they follow the voice.
6. Shot lengths vary. One moment is allowed to breathe.
7. What the first three seconds promise is paid off, and you can point to the shot.
8. Everything shown is marked *have it*, *will build it*, *stand-in* or *user must film it*, and the product is seen doing
   its job in at least one shot.
9. Every second of the spine has been opened, up to its last frame; fetch what you skipped. Each reference has one named
   job, and nothing in the plan belongs to it.

## The handover
For a chat that can't build, or to continue in another app. Fill in every line and give it whole, in one code block. Say:
"Paste this into Claude Code (or another app that can run code) with Refs connected; it carries on from here."

```text
Make this video with Refs. The idea and the plan are done; carry on from the first look.
First check you have the Refs tools (https://refs.video/connect shows how to add them), then read get_skill and its
formats.md, craft.md and review.md.

Title:
Kind, size, length:            (e.g. voiceover video, 9:16, 40 s, 30 fps)
Where it's posted, language:
Who it's for, and the one thing they should remember:
The idea in one sentence:
The first three seconds:       (seen / said / on screen)
Look:                          (colours, type, light)
Sound:                         (voice, music, effects)
References:                    (REF id: its one job)
What I have:                   (files, links, recordings)
What's assumed or still missing:

Shots
1. 0–2.5 s: seen; moves; on screen "…"; said "…"; sound; then →
2. …

Before you build
1. Ask me for whatever is missing, real footage first. Don't invent people, features or numbers; if you have to stand in
   for a screen, tell me.
2. Look at every second of the first reference (get_frames, sheet "frames", or its sheets if it has none; over 3 minutes,
   its opening, its end and the moments we use).
3. Show me 3–4 finished frames, or a rough cut if there's a voice or footage, within about 10 minutes.
4. Build it all, review it with review.md, run check_render and fix the weakest parts.
```
