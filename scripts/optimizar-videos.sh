#!/usr/bin/env bash
# Descarga de Drive los videos aprobados, los optimiza para el sitio y los sube a la rama de trabajo.
# Uso (Cloud Shell, dentro de ~/ladd.udem):
#   gcloud auth login --enable-gdrive-access     # una sola vez por sesión
#   bash scripts/optimizar-videos.sh [scripts/videos-aprobados.tsv]
# Salida por video: <archivo>.mp4 (H.264 720p, AAC, faststart) y <archivo>.jpg (portada 1600 px).
# Los originales se descargan a un temporal y se borran al terminar cada uno. No toca nada en Drive.
set -uo pipefail
LISTA="${1:-scripts/videos-aprobados.tsv}"
TMP="$(mktemp -d /tmp/videos-XXXX)"; trap 'rm -rf "$TMP"' EXIT
RAMA="comunidad-fase5"

command -v ffmpeg >/dev/null || { echo "Instalando ffmpeg…"; sudo apt-get -qq update && sudo apt-get -qq install -y ffmpeg >/dev/null; }
git fetch -q origin "$RAMA" && git checkout -q "$RAMA" && git pull -q --ff-only origin "$RAMA" || { echo "No pude actualizar la rama $RAMA."; exit 1; }

TOKEN="$(gcloud auth print-access-token 2>/dev/null)" || { echo "Primero ejecuta: gcloud auth login --enable-gdrive-access"; exit 1; }

printf '\n%-48s %8s %9s %9s\n' "Archivo" "Duración" "Original" "Sitio"
hechos=()
while IFS=$'\t' read -r ID DEST SAL; do
  [[ -z "${ID:-}" || "$ID" == \#* ]] && continue
  if [[ -s "$SAL.mp4" && -s "$SAL.jpg" ]]; then printf '%-48s %s\n' "$SAL" "ya existe, se omite"; continue; fi
  ORIG="$TMP/original"
  code=$(curl -sL -o "$ORIG" -w '%{http_code}' -H "Authorization: Bearer $TOKEN" \
    "https://www.googleapis.com/drive/v3/files/$ID?alt=media&supportsAllDrives=true")
  if [[ "$code" != "200" ]]; then
    echo "  ✗ $SAL: Drive respondió $code."
    [[ "$code" == "403" || "$code" == "401" ]] && echo "    Ejecuta «gcloud auth login --enable-gdrive-access» y vuelve a correr el script."
    continue
  fi
  DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$ORIG" | cut -d. -f1)
  mkdir -p "$(dirname "$SAL")"
  # Video para el sitio: máximo 1280 px de ancho, CRF 27 con tope de 1.8 Mbps; audio estéreo a 96 kbps.
  if ! ffmpeg -nostdin -loglevel error -y -i "$ORIG" -map 0:v:0 -map '0:a:0?' \
      -vf "scale='min(1280,iw)':-2:flags=lanczos,format=yuv420p" \
      -c:v libx264 -preset slow -crf 27 -maxrate 1800k -bufsize 3600k -profile:v high \
      -c:a aac -b:a 96k -ac 2 -movflags +faststart "$SAL.mp4"; then
    echo "  ✗ $SAL: falló la conversión."; rm -f "$SAL.mp4" "$ORIG"; continue
  fi
  # Portada: cuadro al 25 % de la duración.
  ffmpeg -nostdin -loglevel error -y -ss $(( ${DUR:-4} / 4 )) -i "$SAL.mp4" -frames:v 1 \
    -vf "scale=1600:-2:flags=lanczos" -q:v 3 "$SAL.jpg"
  printf '%-48s %7ss %8sM %8sM\n' "$SAL" "${DUR:-?}" "$(( $(stat -c%s "$ORIG") / 1000000 ))" "$(( $(stat -c%s "$SAL.mp4") / 1000000 ))"
  rm -f "$ORIG"; hechos+=("$SAL.mp4" "$SAL.jpg")
done < "$LISTA"

[[ ${#hechos[@]} -eq 0 ]] && { echo "Nada nuevo que subir."; exit 0; }
for f in "${hechos[@]}"; do
  [[ "$f" == *.mp4 && $(stat -c%s "$f") -gt 95000000 ]] && { echo "  ⚠ $f pasa de 95 MB: no lo subo. Avísale a Claude."; hechos=("${hechos[@]/$f}"); }
done
git add -- ${hechos[@]} && git commit -qm "Videos aprobados optimizados para el sitio (${#hechos[@]} archivos)" \
  && git push -q origin "$RAMA" && echo "Listo: subido a la rama $RAMA." \
  || echo "No se pudo subir. Si pide usuario, ejecuta «gh auth login» y luego «git push origin $RAMA»."
