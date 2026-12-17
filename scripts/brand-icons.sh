#!/usr/bin/env bash
# Usage: bash scripts/brand-icons.sh original-control-shield.jpg original-client-square.jpg
set -euo pipefail
if [[ $# == 0 ]]; then set -- branding/control.jpg branding/client.jpg; fi
[[ $# == 2 && -f $1 && -f $2 ]] && ! cmp -s "$1" "$2" || { echo 'Supply two distinct originals, CONTROL first.' >&2; exit 1; }
for file in "$@"; do
  [[ $(identify -format '%wx%h' "$file") == 1536x1536 ]] || { echo 'Expected original square 1536px images'; exit 1; }
done
for dir in control-public public; do
  src=$1
  crop=()
  if [[ $dir == public ]]; then
    src=$2
    crop=(-crop 624x624+456+256 +repage)
  fi
  for size in 192 512; do
    inner=$((size * 70 / 100))
    convert "$src" -strip -resize "${inner}x${inner}" -background "#01051a" -gravity center -extent "${size}x${size}" "$dir/app-maskable-$size.png"
    convert "$src" -strip -define png:compression-level=9 -resize "${size}x${size}" "$dir/app-$size.png"
  done
  convert "$src" -strip -define png:compression-level=9 -resize 180x180 "$dir/apple-touch-icon.png"
  convert "$src" "${crop[@]}" -strip -define png:compression-level=9 -resize 32x32 "$dir/favicon.png"
done
