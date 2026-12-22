#!/usr/bin/env bash
# Lights On's sounds (E-210): trims, levels (about -18 LUFS, peaks below -1.5 dB) and packs the recordings into
# games/lights-on/assets/sounds/ as mono MP3. The first ones are the concept's (docs/lights-on/sounds), the others are
# in art/lights-on/sounds; all made with Higgsfield (mirelo_text_to_audio). Needs ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."
C=docs/lights-on/sounds A=art/lights-on/sounds OUT=games/lights-on/assets/sounds
mkdir -p "$OUT"
sum() { awk "BEGIN{printf \"%.3f\", $1}"; }
# name, source, start, length, fade out, target loudness
cue() {
  local cut="atrim=$3:$(sum "$3+$4"),asetpts=PTS-STARTPTS,aresample=44100,aformat=channel_layouts=mono,afade=t=in:d=${FADE_IN:-0.004},afade=t=out:st=$(sum "$4-$5"):d=$5"
  local lufs gain
  lufs=$(ffmpeg -hide_banner -i "$2" -af "$cut,apad=pad_dur=0.5,ebur128" -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}')
  gain=$(sum "$6-($lufs)")
  ffmpeg -y -loglevel error -i "$2" -af "$cut,volume=${gain}dB,alimiter=limit=0.8:level=0" -ac 1 -ar 44100 -b:a "${7:-64k}" -map_metadata -1 "$OUT/$1.mp3"
  echo "$1: $(stat -c %s "$OUT/$1.mp3") bytes, $lufs LUFS before"
}
cue relay $C/relay.mp3 0.03 0.55 0.35 -18
cue district $C/district-on.mp3 0.2 1.75 0.6 -18
cue sparks $C/sparks.mp3 0.1 1.5 0.9 -18
cue blown $C/fuse-blown.mp3 0 1.5 0.8 -18
cue blackout $C/blackout.mp3 0 2.4 1.2 -18
cue current $A/current.mp3 0 0.7 0.2 -18
cue fixed $A/fixed.mp3 0 1.5 0.5 -20
cue cheer $A/cheer.mp3 0 2.8 1.2 -18
cue night $A/night.mp3 0 2.9 1.6 -18
FADE_IN=0.9 cue swoosh $A/swoosh.mp3 0 2.8 1.5 -20 48k
FADE_IN=0.5 cue meteor $A/meteor.mp3 0 1.7 0.9 -20 48k
# The hum: 5.2 s of it; the board makes a loop without a seam of it (an MP3 has silence at its ends).
ffmpeg -y -loglevel error -i $C/hum.mp3 -af "atrim=0.6:5.8,asetpts=PTS-STARTPTS,aresample=32000,aformat=channel_layouts=mono,volume=0.9" -ac 1 -b:a 40k -map_metadata -1 "$OUT/hum.mp3"
ls -l "$OUT" | awk 'NR>1{print $5, $9; s+=$5} END{print s, "bytes in all"}'
