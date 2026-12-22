# Craft: making it look, move and sound right

Read this before building. Numbers are defaults; where the spine measured something different, follow the spine.
Contents: real footage · make it look expensive · words · the product on screen · motion · check the motion · cuts · sound ·
build and render. Videos made of real footage need the first section and *Words*, *Cuts* and *Sound*; built films need the
rest too.

## Real footage
- Look at everything first: a sheet of one frame a second per clip, and the transcript with word times.
- Straighten, crop to the subject, match exposure and white balance between clips, then stop. Skin should look like skin.
- Keep the source's frame rate. Never stretch, never upscale past 130%, never add fake camera shake.
- Cut on movement, on a look or on a word. Let sound lead the picture by a few frames into a new scene.
- Clean the voice before anything else: even level, less rumble and hiss, no pumping. A bad voice sinks a good picture.
- Graphics over footage take their colour and light from it and sit still relative to something real.

## Make it look expensive (built films)
Flat shapes on a plain background are why most generated films look cheap. Every shot needs at least three of these:
- **Light with a direction.** One key light, a soft falloff across surfaces, a lit side and a dark side, shadows that all
  agree. A gradient is not light unless it says where the light comes from.
- **Depth.** Something near, something far, something overlapping, something cropped by the frame. Use real perspective,
  thickness on cards and devices, and blur on what isn't the subject.
- **Material.** Paper, glass, metal, ceramic, fabric, ink. Decide what each thing is made of and draw how it takes light.
- **Scale.** One element far bigger than is comfortable. Crop it. Leave real empty space around the next one.
- **Texture.** Fine grain over the whole frame, moving every frame, so gradients don't band and nothing looks like a
  web page.
- **Restraint in colour.** A dark, a light and one saturated colour saved for the moment that matters, in the user's
  own brand hues. Colour everywhere means colour nowhere.

How, in Remotion or HTML:
- Real objects: `@remotion/three` with physical materials, one strong area or spot light, a dim fill and soft shadows.
  Average several slightly shifted passes a frame for true soft shadows, depth of field and motion blur when the
  machine can take it.
- Flat elements: CSS perspective with real `translateZ` thickness; two shadows, a tight dark one for contact and a wide
  soft one for distance, both moving with the tilt.
- Grain: a noise canvas or SVG `feTurbulence` seeded by the frame number, at low opacity, over everything.
- Motion blur on anything fast: draw 3–8 sub-frames and average them, never a smear filter on a still.
- Never: emoji, font glyphs as icons, stock particles, glows standing in for light, purple-to-blue gradients by
  reflex, grey boxes where pictures belong.

## Words
- 1–5 words a line (7 at most), one claim, words a customer would say. If the picture already says it, cut the line.
- A line stays up for at least (words ÷ 3 + 0.5) seconds, never under 1.2. In a built film at least 15% of the frames carry no text. Two text blocks at most at once.
- Never: hype words (unleash, reimagine, seamless, elevate, unlock, supercharge, revolutionize, magic, "the future of"),
  slogan shapes ("X, reimagined", "Less X. More Y."), "Introducing…", small labels above headlines, invented numbers.
- One typeface, plus a mono for code or data. Capitals of a lone line about 7–9% of the frame height; check it at phone
  width. Contrast at least 3:1 without a grey glow behind the words.
- Captions for speech are different, and the reading-time rule doesn't apply to them: 2–5 words at a time, exactly on the word, one style all through, in the language
  spoken, checked for names and numbers.
- Lines arrive whole or in 2–3 chunks, not word by word, and not all the same way. Give the film one type moment.

## The product on screen
- Real screens, captured or rebuilt exactly, at film size, with their real strings. A stand-in is for when there are none:
  one or two plain screens, readable words, no logo that isn't theirs. Fill the frame with the part
  that matters, not the whole window. No account names, emails or other tabs.
- The product *does* something in every product shot: input becomes output in steps. Never cut from the request to the
  finished result.
- Data agrees when paused: counts add up, newest first, a value keeps its label.
- Other products' logos: current official marks only. Real people and places are real photos, never drawn.

## Motion
- Everything eases. Arrive fast and land long; reposition with ease in and out; zooms even on a log scale.
- **Alive, not busy.** Every shot has one move that matters and lands before the cut. Under it, let the camera or the
  light keep travelling very slowly so no shot freezes. Full stillness is a choice you make once, before the biggest
  moment.
- Overlap: the next move starts before the last one ends, and parts of one object arrive a few frames apart.
- Objects have weight: they lean into a move, pass the mark slightly and settle. Text doesn't bounce.
- **Things become other things.** Turn, unroll, fold, melt, split, pour, close. A fade or a slide standing in for a
  transformation is the most common way a film goes flat.
- Attach things to each other (words to the object that brings them, a shadow to its object), so nothing floats alone.
- Animating on twos (12 drawings a second) looks hand-made; use it for the whole film or not at all.
- Nothing pops in within one frame or grows from nothing.

## Check the motion
A sheet of stills hides bad motion. For every cut, entrance and hand-over, look at consecutive frames:
- `ffmpeg -v error -y -ss <cut − 0.5> -t 1 -i video.mp4 -vf "fps=30,scale=320:-2,tile=6x5" -frames:v 1 join.png`: nothing jumps,
  doubles, flashes empty or stops dead, and words are never half drawn.
- `ffmpeg -hide_banner -i video.mp4 -vf "freezedetect=n=0.001:d=0.5,blackdetect=d=0.05" -an -f null -`: every freeze or
  black frame it lists is one you chose.

## Cuts
- Hand one element across each scene change: it grows, flies through or becomes the next thing. Hide hard cuts in a fast
  move, behind an object, or on a matching shape. Two or three kinds of transition in a film. No cross-fades of two
  scenes.
- The first frame already shows the subject, and something changes by 0.5 s.
- Vary shot length. A film where every shot lasts 3 seconds has no rhythm.
- End card: built from the last element, the name once, one fact or action under it, held 1.5–2.5 s, still moving
  slightly while the music ends.

## Sound
- Choose the track before the final timing, cut on its beats and bars, and end on its own ending. Stereo. A short stop
  before the biggest moment sells it.
- Licensed for the use: the user's track, a connected music tool, a paid library or CC0. Never a commercial song.
- Each visible action gets one real effect, within a frame of its picture. Few and good beats many.
- Voice about 2.8 words a second, with the music 4–9 dB lower under each line. Speech has captions.
- Master to −14 LUFS and −1 dBTP. Scan the mix for dropouts and gaps. You can't hear: say which audio no person has
  listened to.

## Build and render
- One timeline file holds every time; picture, sound and checks read it.
- Every frame is a pure function of its number: no CSS transitions, no `Math.random` or clock (use a seed). Load fonts
  before measuring text.
- Render the whole draft early, at half size and 30 fps, and look at a sheet of its frames, not one frame at a time.
- Remotion: write every time in seconds and register a second 30 fps composition for drafts, rendered with
  `--scale=0.5`; `--frames=120-240` renders only the part that changed. If a frame takes
  over half a second at half size, make the scene cheaper (fewer passes, baked grain, still backgrounds) before going on.
- To change only the sound, remux instead of rendering again. Tag BT.709. Never upscale the final.
- Remotion: `background-clip: text` renders as a solid bar, use a mask; very heavy films can crash in one pass, so
  render sections and join them; setting `ctx.font` resets `fontStretch`.
- AI-generated footage: use only the first 2–3 stable seconds, at its own frame rate, with no added camera move.
