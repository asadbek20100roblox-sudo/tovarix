#!/usr/bin/env bash
# Usage: bash scripts/brand-icons.sh original-control-shield.jpg original-client-square.jpg
set -euo pipefail
if [[ $# == 0 ]]; then set -- branding/control.jpg branding/client.jpg; fi
[[ $# == 2 && -f $1 && -f $2 ]] && ! cmp -s "$1" "$2" || { echo 'Supply two distinct originals, CONTROL first.' >&2; exit 1; }
for file in "$@"; do
  [[ $(identify -format '%wx%h' "$file") == 1280x1280 ]] || { echo 'Expected original square 1280px images'; exit 1; }
done
for dir in control-public public; do
  src=$1
  crop=()
  if [[ $dir == public ]]; then
    src=$2
    crop=(-crop 500x500+390+225 +repage)
  fi
  for size in 192 512; do
    convert "$src" -strip -define png:compression-level=9 -resize "${size}x${size}" "$dir/app-$size.png"
  done
  convert "$src" -strip -define png:compression-level=9 -resize 360x360 -background '#01051a' -gravity center -extent 512x512 "$dir/app-maskable.png"
  convert "$src" -strip -define png:compression-level=9 -resize 180x180 "$dir/apple-touch-icon.png"
  convert "$src" "${crop[@]}" -strip -define png:compression-level=9 -resize 32x32 "$dir/favicon.png"
done
