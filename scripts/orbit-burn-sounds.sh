#!/usr/bin/env bash
# Orbit Burn's sounds (E-240): trims and levels (about -18 LUFS, peaks below -1.5 dB) what is in art/orbit-burn/sounds/ and
# packs it into one file, games/orbit-burn/assets/sounds.mp3: one after another in this order, each followed by 0.2 s of
# silence (assets/sounds.js has the same order and lengths). One file loads quickly and keeps
# the bundle small in files. All made with Higgsfield (mirelo_text_to_sfx_2). Needs ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
IN=art/orbit-burn/sounds OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT
sum() { awk "BEGIN{printf \"%.3f\", $1}"; }
# name, start, length, fade out, target loudness
cue() {
  local cut="atrim=$2:$(sum "$2+$3"),asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=mono,afade=t=in:d=0.004,afade=t=out:st=$(sum "$3-$4"):d=$4" lufs
  lufs=$(ffmpeg -hide_banner -i "$IN/$1.mp3" -af "$cut,apad=pad_dur=0.5,ebur128" -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}')
  ffmpeg -y -loglevel error -i "$IN/$1.mp3" -af "$cut,volume=$(sum "$5-($lufs)")dB,alimiter=limit=0.8:level=0,apad=pad_dur=1,atrim=0:$(sum "$3+0.2")" -ac 1 -ar 44100 "$OUT/$1.wav"
  echo "file '$OUT/$1.wav'" >> "$OUT/list"
}
cue flight 0 2.4 0.4 -18
cue clack 0.05 0.3 0.15 -20
cue lit 0 0.7 0.4 -20
cue boost 0 1.7 0.6 -18
cue blocked 0.42 0.9 0.4 -18
cue land 0 0.9 0.5 -18
cue refuel 0.36 1.7 0.5 -18
cue flyby 0.2 2.1 0.8 -18
cue win 0 3.7 1.4 -18
cue out 0 2.3 0.9 -20
ffmpeg -y -loglevel error -f concat -safe 0 -i "$OUT/list" -b:a 64k -map_metadata -1 games/orbit-burn/assets/sounds.mp3
stat -c '%s bytes' games/orbit-burn/assets/sounds.mp3
