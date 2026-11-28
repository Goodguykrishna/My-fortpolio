#!/bin/sh
# Cuts a QA recording into timestamped contact sheets: sheets.sh <video> <out-dir> [fps] [width]
# Each sheet is 5x4 frames; the time (seconds into the recording) is burned into every frame.
set -e
v="$1"; out="$2"; fps="${3:-5}"; w="${4:-360}"
mkdir -p "$out"; rm -f "$out"/sheet-*.jpg
font=/System/Library/Fonts/Supplemental/Arial.ttf
[ -f "$font" ] || font=/System/Library/Fonts/Helvetica.ttc
ffmpeg -loglevel error -y -i "$v" -vf "fps=$fps,scale=$w:-2,drawtext=fontfile=$font:text='%{pts\:flt\:2}s':x=6:y=6:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=4,tile=5x4:padding=4:color=white" -q:v 4 "$out/sheet-%03d.jpg"
ls "$out" | wc -l | tr -d ' '
