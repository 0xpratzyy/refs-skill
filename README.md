# Refs for Claude Code (`refs` plugin)

Plan and build launch videos, product demos, teasers and UGC ads from [Refs](https://refs.video): a library of more than 12,000 films (launch videos, demos, explainers and UGC ads) taken apart shot by shot (cut timing, pacing, hook, palette, type, motion, sound, and a written blueprint).

The plugin adds three things:

- **The Refs MCP** (`https://refs.video/mcp`, in `.mcp.json`): search the library, read blueprints and frame sheets, plan a film from 1–5 references, check a storyboard, and score your render against the reference. Sign-in is OAuth; searching is free with a Refs account, and blueprints, frames, planning and render checks come with Refs Pro.
- **The `refs-launch-film` skill** (`skills/refs-launch-film/`: `SKILL.md`, `craft.md`, `review.md`): the full workflow from brief to reviewed film. It runs from these files; nothing is fetched to replace them.
- **The Refs starter kit v1.0.0** (`skills/refs-launch-film/starter/`): Remotion and HTML templates timed from a blueprint, encode and loudness scripts, and `scripts/measure.mjs` for `check_render`. It ships inside the plugin, with `package-lock.json` for both routes, so `npm ci` installs exactly the tested versions. Claude copies it into your project; it never downloads it.

## Install

In Claude Code:

```text
/plugin marketplace add 0xpratzyy/refs-skill
/plugin install refs@refs
```

Then sign in to Refs when Claude first calls a tool. Building and rendering need Node 20+ and ffmpeg.

## Use it

Ask for what you want to make, for example: *"Make a 30-second launch film for my changelog tool, in the style of Linear's launches."* Claude finds references, studies their blueprints and frames, plans and storyboards with you, builds with the starter kit, and checks the render against the reference before handing it over.

## Versions

Each release pins its skill text and its starter kit. The same kit is published once at `https://refs.video/starter/refs-starter-1.0.0.zip` (SHA-256 `37e24d1eb506f0e02b8954adae2e2594b570ad71d88351cf39e0dfdf77cd766e`) for people who use the MCP without this plugin; that copy never changes, and a new kit gets a new version and checksum.

## Links

- Setup and docs: https://refs.video/connect
- Privacy: https://refs.video/privacy
- Terms: https://refs.video/terms
- Support: support@refs.video

MIT licensed (the plugin, skill and starter kit). Films in the library stay their makers'.
