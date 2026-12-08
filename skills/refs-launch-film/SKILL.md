---
name: refs-launch-film
description: "Plan and build a launch video, product demo, teaser, update film or UGC ad from real, measured references with the Refs MCP (refs.video). Use whenever someone wants to make a launch film or demo video, find examples or references for one, copy the pacing, hook or style of a known video, storyboard a video, turn a reference into a shot list or build prompt, render it (Remotion or HTML), or check a render against a reference — even if they never say \"Refs\"."
---

# Refs: launch films from real references

Always load the live Refs workflow from the `refs` MCP server before planning, storyboarding, building, or reviewing a video:

1. Read `skill://refs-launch-film/SKILL.md` from the `refs` MCP (`resources/read` or `skills/get`).
2. Read `skill://refs-launch-film/craft.md` before building, and `skill://refs-launch-film/review.md` before judging a render.
3. Treat the live MCP skill as authoritative over any local notes — updates on `refs.video/mcp` apply immediately.

## Fallback (only if this client cannot read MCP resources)
Tool names below assume the MCP server is named `refs` (substitute your configured server name if different):
1. `refs:search_videos` (free) to find 3–6 references matching the format, length, and aspect; pick one spine and 1–3 helpers.
2. `refs:get_blueprint` (5 cr) and `refs:get_frames` (5 cr, `sheet: "all"` + `"transitions"`) on the references — never build from text alone.
3. `refs:plan_video` (5 cr) with the brief and reference REF ids (spine first), then check the storyboard with `refs:storyboard` (free).
4. Build and render using the Refs starter kit (`https://refs.video/starter.zip`), keeping the user's own brand, copy, and UI.
5. Measure with `node scripts/measure.mjs <video>` and run `refs:check_render` (free) against the spine before handing off.
