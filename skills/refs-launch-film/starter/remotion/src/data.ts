// timeline.json and brand.json live at the kit root and are shared with the HTML route.
// Edit them while `npm run dev` runs and the Studio reloads.
import timelineJson from "../../timeline.json";
import brandJson from "../../brand.json";
import { toFrame } from "./lib/frames";
import { normalizeTimeline, type Timeline } from "./lib/timeline";

export const TIMELINE: Timeline = normalizeTimeline(timelineJson);

export type Brand = {
  product: string;
  font: string;
  fontFile: string | null;
  bg: string;
  ink: string;
  accents: string[];
  logo: string | null;
  ctaText: string;
  ctaUrl: string;
  output: { size: string | null; fps: number | null; motionBlur: boolean; blurSamples: number; shutterAngle: number };
};

function normalizeBrand(raw: unknown): Brand {
  const b = (raw ?? {}) as Record<string, unknown>;
  const o = (b.output ?? {}) as Record<string, unknown>;
  const str = (v: unknown, d: string) => (typeof v === "string" && v.trim() ? v : d);
  const accents = Array.isArray(b.accents) ? b.accents.filter((a): a is string => typeof a === "string") : [];
  return {
    product: str(b.product, "Your product"),
    font: str(b.font, "Inter"),
    fontFile: typeof b.font_file === "string" && b.font_file ? b.font_file : null,
    bg: str(b.bg, "#0B0B0D"),
    ink: str(b.ink, "#F2EFE8"),
    accents: accents.length ? accents : ["#FF7A45"],
    logo: typeof b.logo === "string" && b.logo ? b.logo : null,
    ctaText: str(b.cta_text, ""),
    ctaUrl: str(b.cta_url, ""),
    output: {
      size: typeof o.size === "string" && o.size ? o.size : null,
      fps: typeof o.fps === "number" && o.fps > 0 ? o.fps : null,
      motionBlur: o.motion_blur !== false,
      blurSamples: typeof o.blur_samples === "number" ? Math.max(1, Math.round(o.blur_samples)) : 8,
      shutterAngle: typeof o.shutter_angle === "number" ? o.shutter_angle : 180,
    },
  };
}

export const BRAND: Brand = normalizeBrand(brandJson);
export const FONT = `"${BRAND.font}", system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`;
export const MONO = `"SF Mono", "JetBrains Mono", "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace`;

const STANDARD_FPS = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60];
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export type Output = { width: number; height: number; fps: number; durationInFrames: number };

/** Output size, fps and length.
 *  size: "1920x1080" (pixels), "9:16" (an aspect at 1080p) or null (the reference's aspect at 1080p).
 *  fps: a number, or null for the reference's fps. Length is always the reference's, converted to your fps. */
export function resolveOutput(t: Timeline, size: string | null | undefined, fps: number | null | undefined): Output {
  let width: number;
  let height: number;
  const px = /^\s*(\d+)\s*[x×]\s*(\d+)\s*$/i.exec(size ?? "");
  const ar = /^\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*$/.exec(size ?? "");
  const aspect = px ? +px[1] / +px[2] : ar ? +ar[1] / +ar[2] : t.video.width / t.video.height;
  if (px) {
    width = even(+px[1]);
    height = even(+px[2]);
  } else if (aspect >= 1) {
    height = 1080;
    width = even(1080 * aspect);
  } else {
    width = 1080;
    height = even(1080 / aspect);
  }
  const ref = STANDARD_FPS.find((f) => Math.abs(f - t.video.fps) < 0.02) ?? Math.round(t.video.fps * 1000) / 1000;
  const outFps = fps && fps > 0 ? fps : ref;
  return { width, height, fps: outFps, durationInFrames: Math.max(1, toFrame(t.video.duration_s, outFps)) };
}
