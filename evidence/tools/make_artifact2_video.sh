#!/usr/bin/env bash
# Build the Artifact 2 complete-interaction video from a fresh Playwright recording.
# 1) record desktop + phone segments, 2) find the white sync flash in each, 3) trim it off,
# 4) rebuild the soundtrack from the page's own sound-event log, 5) mux H.264/AAC MP4 + poster.
set -euo pipefail
ROOT="${ROOT:?set ROOT to the folder that contains artifact2-refined}"
WORK=$ROOT/artifact2-refined/work/record-final
APP=$ROOT/artifact2-refined/app
rm -rf "$WORK"
( cd "$ROOT/evidence-tools/playwright" && node record-refined.js "$WORK" )

flash_times() { # prints "<first white frame time> <first frame time after the flash>"
  ffmpeg -hide_banner -i "$1" -vf "signalstats,metadata=print:key=lavfi.signalstats.YAVG" -an -f null - 2>&1 \
    | grep -oE 'pts_time:[0-9.]+|YAVG=[0-9.]+' | paste - - | sed 's/pts_time://; s/YAVG=//' \
    | awk '{ if (!s && $2 > 200) s = $1; else if (s && !e && $2 <= 200) e = $1 } END { print s, e }'
}
read DS DE < <(flash_times "$WORK/desktop.webm")
read PS PE < <(flash_times "$WORK/phone.webm")
echo "desktop flash $DS..$DE  phone flash $PS..$PE"

ffmpeg -v error -y -ss "$DE" -i "$WORK/desktop.webm" -an -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p "$WORK/desktop-trim.mp4"
ffmpeg -v error -y -ss "$PE" -i "$WORK/phone.webm" -an -vf "scale=-2:720,pad=1280:720:(1280-iw)/2:0:color=0x071a26" \
  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p "$WORK/phone-trim.mp4"
printf "file '%s'\nfile '%s'\n" "$(cygpath -w "$WORK/desktop-trim.mp4")" "$(cygpath -w "$WORK/phone-trim.mp4")" > "$WORK/concat.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$WORK/concat.txt" -c copy "$WORK/silent.mp4"

DLEN=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/desktop-trim.mp4")
TOTAL=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/silent.mp4")
DSHIFT=$(python -I -c "print(round($DS - $DE, 3))")
PSHIFT=$(python -I -c "print(round($PS - $PE, 3))")
( cd "$ROOT" && python -I evidence-tools/mix_audio.py "$WORK/segments.json" "$APP/assets/sounds" "$DLEN" "$DSHIFT" "$PSHIFT" "$WORK/soundtrack.wav" )

mkdir -p "$APP/media"
ffmpeg -v error -y -i "$WORK/silent.mp4" -i "$WORK/soundtrack.wav" -map 0:v -map 1:a -t "$TOTAL" -c:v copy \
  -c:a aac -b:a 192k -af "volume=0.72,alimiter=limit=0.92" -movflags +faststart "$APP/media/yun_daniel_artifact2_screencast.mp4"
ffmpeg -v error -y -ss 24.2 -i "$APP/media/yun_daniel_artifact2_screencast.mp4" -frames:v 1 -q:v 2 "$APP/media/refinement-poster.jpg"
ffmpeg -v error -i "$APP/media/yun_daniel_artifact2_screencast.mp4" -f null -
echo "desktop=$DLEN total=$TOTAL dshift=$DSHIFT pshift=$PSHIFT"
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height -of compact "$APP/media/yun_daniel_artifact2_screencast.mp4"
