# Refs Skill (`refs-launch-film`)

Lightweight trigger skill and Claude Code plugin for [Refs](https://refs.video) — a library of 5,400+ launch videos taken apart shot by shot.

## How it works

This package installs a thin local trigger (`skills/refs-launch-film/SKILL.md`) so Claude Code, Codex, Cursor, and Claude Desktop automatically activate the Refs workflow whenever you ask to plan, storyboard, or build a launch video, demo, teaser, or UGC ad.

On activation, your agent reads the live workflow directly from the Refs MCP server (`skill://refs-launch-film/SKILL.md`, `craft.md`, and `review.md`), so updates on `refs.video/mcp` apply immediately with no reinstall.

## Install

### Claude Code, Codex, or Cursor (skills CLI)

```sh
npx skills add 0xpratzyy/refs-skill
```

Make sure the Refs MCP is connected as well (`https://refs.video/connect`).

### Claude Code plugin (MCP + skill together)

```text
/plugin marketplace add 0xpratzyy/refs-skill
/plugin install refs@refs
```

### Claude Desktop / Cowork

Download `refs-launch-film.zip` from `https://refs.video/skills/refs-launch-film.zip` and upload it under **Customize → Skills**.
