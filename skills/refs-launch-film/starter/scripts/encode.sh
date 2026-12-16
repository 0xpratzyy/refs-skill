#!/usr/bin/env bash
# encode.sh: make the file you post.
#   PNG frames (html/capture.mjs) or a video (Remotion's render) + an optional WAV
#   → H.264 High, CRF 16, yuv420p, BT.709 tagged, x264 aq-mode=3 (keeps dark gradients from blocking), AAC 192k,
#     +faststart (plays before it has fully downloaded).
#
# Usage:
#   scripts/encode.sh <frames-dir | video.mp4> <out.mp4> [options]
#     scripts/encode.sh out/remotion.mp4 out/video.mp4 --audio audio/master.wav
#     scripts/encode.sh out/frames out/video.mp4 --audio audio/master.wav     (fps and blur read from capture.json)
# Options:
#   --audio FILE   mux this audio, padded or trimmed to the picture; without it the input video's audio is kept
#   --fps N        output frame rate (frames: capture.json, else 30; video: its own rate ÷ blur)
#   --blur N       motion-blur merge for frames captured at fps × N: average each run of N frames (tmix), keep one
#                  per run. Read from capture.json for captures made with `capture.mjs --blur N`.
#   --gamma        average blur samples in display gamma (default: linear light, which keeps bright trails bright)
#   --crf N        x264 quality, default 16 (lower = bigger, better)
#   --preset P     x264 preset, default slow
set -euo pipefail

usage() { sed -n '2,22p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }
[ $# -ge 1 ] && [[ "$1" == -h || "$1" == --help ]] && usage 0
[ $# -ge 2 ] || usage 1
IN=${1%/}; OUT=$2; shift 2
AUDIO=""; FPS=""; BLUR=""; CRF=16; PRESET=slow; LINEAR=1
while [ $# -gt 0 ]; do
  case $1 in
    --audio) AUDIO=$2; shift 2 ;;
    --fps) FPS=$2; shift 2 ;;
    --blur) BLUR=$2; shift 2 ;;
    --crf) CRF=$2; shift 2 ;;
    --preset) PRESET=$2; shift 2 ;;
    --gamma) LINEAR=0; shift ;;
    -h|--help) usage 0 ;;
    *) echo "encode.sh: unknown option $1" >&2; usage 1 ;;
  esac
done
command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null || { echo "encode.sh: needs ffmpeg and ffprobe (brew install ffmpeg)" >&2; exit 1; }
[ -e "$IN" ] || { echo "encode.sh: $IN not found" >&2; exit 1; }
[ -z "$AUDIO" ] || [ -f "$AUDIO" ] || { echo "encode.sh: audio $AUDIO not found" >&2; exit 1; }
calc() { awk "BEGIN { printf \"%.10g\", $1 }"; }
mkdir -p "$(dirname "$OUT")"

if [ -d "$IN" ]; then
  # frames from capture.mjs: f_000000.png … plus capture.json {fps, blur}
  if [ -f "$IN/capture.json" ]; then
    meta() { node -e 'const m = require(require("path").resolve(process.argv[1])); const v = m[process.argv[2]]; process.stdout.write(v == null ? "" : String(v));' "$IN/capture.json" "$1"; }
    [ -n "$FPS" ] || FPS=$(meta fps)
    [ -n "$BLUR" ] || BLUR=$(meta blur)
  fi
  FPS=${FPS:-30}; BLUR=${BLUR:-1}
  FIRST=$(ls "$IN" | grep -E '^f_[0-9]+\.png$' | sort | head -1 || true)
  [ -n "$FIRST" ] || { echo "encode.sh: no f_000000.png frames in $IN" >&2; exit 1; }
  DIGITS=$(( ${#FIRST} - 6 ))
  START=$(echo "$FIRST" | sed -E 's/^f_0*([0-9]+)\.png$/\1/'); START=${START:-0}
  COUNT=$(ls "$IN" | grep -cE '^f_[0-9]+\.png$')
  INPUT=(-framerate "$(calc "$FPS * $BLUR")" -start_number "$START" -i "$IN/f_%0${DIGITS}d.png")
  OUTFRAMES=$(( COUNT / BLUR ))
  HAS_AUDIO=0
else
  BLUR=${BLUR:-1}
  RATE=$(ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate -of csv=p=0 "$IN")
  [ -n "$FPS" ] || FPS=$(calc "$RATE / $BLUR")
  NB=$(ffprobe -v error -select_streams v:0 -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "$IN")
  OUTFRAMES=$(( NB / BLUR ))
  INPUT=(-i "$IN")
  HAS_AUDIO=$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$IN" | head -1 | grep -c . || true)
fi
DUR=$(calc "$OUTFRAMES / $FPS")

# picture: optional blur merge, then BT.709 limited-range 4:2:0
VF=""
if [ "$BLUR" -gt 1 ]; then
  if [ "$LINEAR" = 1 ]; then
    TO_LIN="'65535*pow(val/65535\,2.2)'"; TO_GAM="'65535*pow(val/65535\,1/2.2)'"
    VF="format=gbrp16le,lutrgb=r=$TO_LIN:g=$TO_LIN:b=$TO_LIN,tmix=frames=$BLUR,lutrgb=r=$TO_GAM:g=$TO_GAM:b=$TO_GAM,"
  else
    VF="tmix=frames=$BLUR,"
  fi
  VF="${VF}select='not(mod(n+1\,$BLUR))',setpts=N/($FPS*TB),"
fi
VF="${VF}scale=out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int,format=yuv420p"

AUDIO_ARGS=(-an)
if [ -n "$AUDIO" ]; then
  INPUT+=(-i "$AUDIO")
  AUDIO_ARGS=(-map 1:a:0 -af apad -c:a aac -b:a 192k -ar 48000)
elif [ "$HAS_AUDIO" = 1 ]; then
  AUDIO_ARGS=(-map 0:a:0 -af apad -c:a aac -b:a 192k -ar 48000)
fi

ffmpeg -hide_banner -loglevel error -stats -y "${INPUT[@]}" \
  -map 0:v:0 -vf "$VF" -r "$FPS" \
  -c:v libx264 -preset "$PRESET" -crf "$CRF" -profile:v high -pix_fmt yuv420p \
  -x264-params "aq-mode=3:colorprim=bt709:transfer=bt709:colormatrix=bt709" \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  "${AUDIO_ARGS[@]}" -t "$DUR" -movflags +faststart "$OUT"

echo
echo "encoded $OUT"
ffprobe -v error -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,color_space,color_primaries,color_transfer,sample_rate,bit_rate \
  -of compact=p=0 "$OUT" | sed 's/^/  /'
ffprobe -v error -show_entries format=duration,size -of compact=p=0 "$OUT" | sed 's/^/  /'
