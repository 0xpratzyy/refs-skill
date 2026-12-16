#!/usr/bin/env bash
# master.sh: two-pass loudness mastering with ffmpeg loudnorm (linear gain, so nothing pumps).
#   scripts/master.sh <in.wav | in.mp4> <out.wav> [preset | LUFS] [true-peak dBTP]
#     scripts/master.sh audio/bed.wav audio/master.wav x
# Presets: x | youtube = -14 LUFS, -1 dBTP · tiktok = -12 / -1 · web = -16 / -1   (default x)
# If reaching the target would push peaks past the ceiling, a lookahead limiter takes the peaks first. The result is
# checked with ffmpeg's ebur128 meter, the one measure.mjs and check_render read, and trimmed if the meters disagree.
# Prints the measurement before and after. Writes a 48 kHz 24-bit WAV.
set -euo pipefail

usage() { sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-0}"; }
[ $# -ge 1 ] && [[ "$1" == -h || "$1" == --help ]] && usage 0
[ $# -ge 2 ] || usage 1
IN=$1; OUT=$2; PRESET=${3:-x}; TP=${4:-}
case "$PRESET" in
  x|twitter|youtube|yt) I=-14; TP_DEFAULT=-1 ;;
  tiktok|reels|instagram|ig) I=-12; TP_DEFAULT=-1 ;;
  web|site) I=-16; TP_DEFAULT=-1 ;;
  -[0-9]*) I=$PRESET; TP_DEFAULT=-1 ;;
  *) echo "master.sh: unknown preset '$PRESET' (x | youtube | tiktok | web | a LUFS value like -14)" >&2; exit 2 ;;
esac
TP=${TP:-$TP_DEFAULT}
command -v ffmpeg >/dev/null || { echo "master.sh: needs ffmpeg (brew install ffmpeg)" >&2; exit 1; }
[ -f "$IN" ] || { echo "master.sh: $IN not found" >&2; exit 1; }
mkdir -p "$(dirname "$OUT")"
calc() { awk "BEGIN { printf \"%.2f\", $1 }"; }
is() { awk "BEGIN { exit !($1) }"; }

# loudnorm's own measurement (pass 1): sets M_I M_TP M_LRA M_TH M_OFF
measure() {
  local json
  json=$(ffmpeg -hide_banner -nostats -i "$1" -vn -af "${2}loudnorm=I=$I:TP=$TP:LRA=11:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
  field() { printf '%s\n' "$json" | sed -n "s/.*\"$1\" : \"\([^\"]*\)\".*/\1/p"; }
  M_I=$(field input_i); M_TP=$(field input_tp); M_LRA=$(field input_lra); M_TH=$(field input_thresh); M_OFF=$(field target_offset)
  if [ -z "$M_I" ] || [[ "$M_I" == *inf* ]]; then echo "master.sh: no measurable audio in $1 (silent?)" >&2; exit 1; fi
}
# the EBU R128 meter check_render reads: sets E_I E_TP E_LRA
meter() {
  local s
  s=$(ffmpeg -hide_banner -nostats -i "$1" -vn -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | sed -n '/Summary:/,$p')
  E_I=$(printf '%s\n' "$s" | sed -n 's/^ *I: *\([-0-9.inf]*\) LUFS.*/\1/p' | head -1)
  E_LRA=$(printf '%s\n' "$s" | sed -n 's/^ *LRA: *\([-0-9.]*\) LU.*/\1/p' | head -1)
  E_TP=$(printf '%s\n' "$s" | sed -n 's/^ *Peak: *\([-0-9.inf]*\) dBFS.*/\1/p' | head -1)
}

meter "$IN"
B_I=$E_I; B_TP=$E_TP; B_LRA=$E_LRA
measure "$IN" ""
PRE=""
GAIN=$(calc "$I - ($M_I)")
if is "$M_TP + $GAIN > $TP - 0.3"; then
  # reaching the target would clip the ceiling: lift, limit the peaks (true-peak margin), then fine-tune linearly
  LIMIT=$(awk "BEGIN { v = 10 ^ (($TP - 1.2) / 20); if (v < 0.0625) v = 0.0625; printf \"%.4f\", v }")
  PRE="volume=${GAIN}dB,alimiter=limit=$LIMIT:attack=4:release=60:level=false:latency=true,"
  measure "$IN" "$PRE"
fi
LRA=$(awk "BEGIN { v = int($M_LRA) + 2; if (v < 11) v = 11; if (v > 50) v = 50; print v }")

# pass 2: apply, linearly, with pass 1's numbers
RES=$(ffmpeg -hide_banner -nostats -y -i "$IN" -vn \
  -af "${PRE}loudnorm=I=$I:TP=$TP:LRA=$LRA:measured_I=$M_I:measured_TP=$M_TP:measured_LRA=$M_LRA:measured_thresh=$M_TH:offset=$M_OFF:linear=true:print_format=json" \
  -ar 48000 -c:a pcm_s24le "$OUT" 2>&1 | sed -n '/^{/,/^}/p')
MODE=$(printf '%s\n' "$RES" | sed -n 's/.*"normalization_type" : "\([^"]*\)".*/\1/p')

# check with the ebur128 meter; trim a small disagreement between the two meters (never past the ceiling)
meter "$OUT"
TRIM=$(calc "$I - ($E_I)")
if is "($TRIM > 0.1 || $TRIM < -0.1) && $TRIM < 2 && $TRIM > -2 && $E_TP + $TRIM <= $TP"; then
  ffmpeg -hide_banner -loglevel error -y -i "$OUT" -af "volume=${TRIM}dB" -ar 48000 -c:a pcm_s24le "$OUT.trim.wav"
  mv "$OUT.trim.wav" "$OUT"
  meter "$OUT"
else
  TRIM=0
fi

echo "master.sh  target ${I} LUFS / ${TP} dBTP (${PRESET}) · two-pass loudnorm ${MODE:-linear}${PRE:+ · limiter on}$(is "$TRIM != 0" && echo " · trimmed ${TRIM} dB")"
printf '  before   %7s LUFS   %6s dBTP   LRA %5s LU   %s\n' "$B_I" "$B_TP" "$B_LRA" "$IN"
printf '  after    %7s LUFS   %6s dBTP   LRA %5s LU   %s\n' "$E_I" "$E_TP" "$E_LRA" "$OUT"
if is "($E_I - ($I)) <= 0.5 && ($E_I - ($I)) >= -0.5 && $E_TP <= $TP + 0.1"; then
  echo "  OK: within ±0.5 LU of target, peaks under the ceiling (ffmpeg ebur128, as check_render measures)"
else
  echo "  CHECK: $(calc "$E_I - ($I)") LU off target, true peak $E_TP dBTP; very dynamic material may need a manual limiter pass" >&2
fi
