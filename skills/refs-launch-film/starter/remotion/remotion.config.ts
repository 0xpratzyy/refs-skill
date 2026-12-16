// Settings for `npm run render` and for renders started from the Studio.
// This render is the master for scripts/encode.sh, which makes the file you post (H.264 High, yuv420p, BT.709,
// aq-mode=3, AAC, +faststart), so it keeps as much as it can: PNG frames, near-lossless, full-resolution colour.
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("png"); // no JPEG artefacts on type, thin lines and dark gradients
Config.setCodec("h264");
Config.setCrf(12);
Config.setPixelFormat("yuv444p"); // chroma is subsampled once, in encode.sh
Config.setColorSpace("bt709"); // Remotion 4 defaults to untagged BT.601
Config.setOverwriteOutput(true);
