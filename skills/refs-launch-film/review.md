# Review: 1 mandatory honest round

Always run **1 mandatory review round** on the draft (visual contact sheet next to the spine's `refs:get_frames` sheets
+ free `refs:check_render` in a shell), fix **all P0s**, and render again. Only run a 2nd round if a P0 still fails or
the user asks.

## 1. Look at it
- Make a contact sheet of the render (about 16–30 labelled frames across the film, e.g. with ffmpeg `tile`) and put
  the spine's frame sheets from `refs:get_frames` beside it: same length, platform and format, like for like.
- Look at the frames yourself. Metrics alone never pass a film.

## 2. The picture alone
Cover the words and read only the pictures. For each beat write one line: what does the product do here? A beat that
reads "nothing happens" or "a screen sits there" gets the product acting (a click, a result appearing, an object
changing) before any word is added.

## 3. The checklist (yes or no, with frame numbers)
A no is **P0** on the hook, a beat's core action, the end card or a "never" from `craft.md`; **P1** elsewhere.
1. What it is reads by 3 s with the sound off; frame 0 already shows a word or the action.
2. A story: each beat transforms the one before, one element carried through; no slideshow of cards.
3. Every picture shows the product doing what its line says, without repeating the line; the payoff isn't given
   away early.
4. Lines short and plain, none of the banned words; every on-screen number checked against its source.
5. Type big enough at phone width, one face, quiet emphasis, 3:1 contrast; UI fills the frame with real strings and
   nothing private in captures.
6. Timing close to the spine (`check_render`): cuts per minute, median shot length, moving/still share.
7. Cuts hidden or carried; no cross-fades of two scenes; no linear moves; nothing pops in one frame.
8. Sound: licensed track, hits within a frame (count how many picture cues have a sound within a frame, versus chance),
   −14 LUFS / −1 dBTP, no dropouts, music ends on its ending; say which audio nobody has heard.
9. End card from the last element, centred, still moving, name once plus one fact, held 1.5–2.5 s.
10. Its own film: match the spine's cut rhythm, energy, and move mechanics closely; replace 100% of the subject,
    brand, copy, UI, and assets (never reuse another brand's footage, logo, music, or IP).
11. Its feel: side by side with the spine at the same beats, the film looks as rich, as lit and as busy as the spine;
    its motion is within about 2x of the spine's in every shot (`check_render` with `reference` measures both files
    the same way: per-shot motion and the moving/still share). Plainer or stiller
    than the spine is P0.

## 4. Rate it honestly
Out of 10, where 10 is the best reference film in the same format: hook 2, craft 2, pacing 2, story 2, sound 1,
distinctiveness 1. Judge against the reference sheets, not in a vacuum. Below 8 is not ready to post: say what would
raise it. Don't round up; a self-score of 9 on a first cut is almost always wrong.

## 5. Report to the user
The rating with one line per category, the P0s fixed, the P1s left, what nobody has listened to, and the files.
Posting is the user's call.

## Testing this skill
To compare a film made with and without this skill, run the "without" from an empty folder with no MCP servers or
plugins, or it will reach for the same tools anyway.
