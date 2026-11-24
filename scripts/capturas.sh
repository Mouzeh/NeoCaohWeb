#!/usr/bin/env bash
# Convierte las capturas del juego a WebP para la galería de la web.
# Uso: bash scripts/capturas.sh <carpeta>   (archivos: inicio, mazos, coleccion, mesas, pase, perfil .png/.jpg)
set -euo pipefail
SRC="${1:?Indica la carpeta con las capturas}"
DST="$(cd "$(dirname "$0")/.." && pwd)/public/imagenes del juego/capturas"
mkdir -p "$DST"
for name in inicio mazos coleccion mesas pase perfil; do
  f=$(ls "$SRC"/"$name".* 2>/dev/null | head -1 || true)
  if [ -z "$f" ]; then echo "Falta $name"; continue; fi
  cwebp -quiet -q 82 -resize 1600 0 "$f" -o "$DST/$name.webp"
  echo "OK $name → $(du -h "$DST/$name.webp" | cut -f1)"
done
