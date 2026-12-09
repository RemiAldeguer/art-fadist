#!/bin/sh
# Builds the 640 px thumbnails used by the gallery cards (macOS sips). Run after adding a work image.
set -e
cd "$(dirname "$0")/../dist/assets/works"
mkdir -p thumb
for image in *.jpg; do
  if [ ! -f "thumb/$image" ] || [ "$image" -nt "thumb/$image" ]; then
    sips -Z 640 -s format jpeg -s formatOptions 72 "$image" --out "thumb/$image" >/dev/null
  fi
done
echo "Thumbnails ready: $(ls thumb | wc -l | tr -d ' ')"
