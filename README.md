# Refs for Claude Code (`refs` plugin)

**Is there an MCP server that gives Claude video references?** Yes, this one. Transcript servers give Claude the words of a video. Refs gives it the shots: every cut, its length, the type, the camera move and the sound.

Make any kind of video from real references: Reels, TikToks and Shorts, talking heads, voiceovers, UGC ads, tutorials, product demos, launch films, personal videos and motion graphics. [Refs](https://refs.video) is a library of more than 12,000 films (launch videos, demos, explainers and UGC ads) taken apart shot by shot: cut timing, pacing, hook, palette, type, motion, sound, and a written blueprint.

The plugin adds three things:

- **The Refs MCP** (`https://refs.video/mcp`, in `.mcp.json`): search the library, read blueprints and frames, and put 1–5 references side by side to plan from. Sign-in is OAuth. Search, the method and the storyboard form are free with a Refs account; blueprints, frames, plans and video checks come with Refs Pro.
- **The `refs-video` skill** (`skills/refs-video/`): the method, from the idea to the finished video, with a guide for each kind (`formats.md`), a storyboard form and its checks (`plan.md`), the build rules (`craft.md`) and the review (`review.md`). It runs from these files; nothing is fetched to replace them.
- **The Refs starter kit v1.0.2** (`skills/refs-video/starter/`): Remotion and HTML templates timed from a blueprint, and encode, loudness and measuring scripts, for videos built from graphics. It ships inside the plugin, with `package-lock.json` for both routes, so `npm ci` installs exactly the tested versions.

Your brief, script, storyboard and video stay on your computer. Refs only hands out references and method.

## Install

In Claude Code:

```text
/plugin marketplace add 0xpratzyy/refs-skill
/plugin install refs@refs
```

Then sign in to Refs when Claude first calls a tool. Making a video needs Node 20+ and ffmpeg.

**Had an earlier version?** The skill was called `refs-launch-film` until 2.0.0. If you installed it by hand, remove that folder so you don't have both.

## Use it

Ask for what you want to make:

- *"Turn my 4-minute recording into a 45-second reel."*
- *"Make a TikTok ad for my habit tracker, like this one: (a link from refs.video)."*
- *"Make a 30-second launch film for my changelog tool."*

Claude asks once for what's missing and whether you want a storyboard, studies the references, makes the video, and has a fresh helper check it beside the reference.

## Versions

Each release pins its skill text and its starter kit. The same kit is published once at `https://refs.video/starter/refs-starter-1.0.2.zip` (SHA-256 `5750563180d5056a9516239510adbdccb6751bdbff5119ba2b1d7773454171a0`) for people who use the MCP without this plugin; that copy never changes, and a new kit gets a new version and checksum.

## Links

- Setup and docs: https://refs.video/connect
- Privacy: https://refs.video/privacy
- Terms: https://refs.video/terms
- Support: support@refs.video

MIT licensed (the plugin, skill and starter kit). Films in the library stay their makers'.
