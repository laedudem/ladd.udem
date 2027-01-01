# Videos cortos de la biblioteca

Guarda aquí los videos cortos de los profesores.

- Formato: MP4 (H.264 + AAC), 1080p o 720p.
- Duración máxima: 3 minutos. Tamaño máximo: 25 MB.
- Nombre en minúsculas, sin espacios ni acentos: `software-tema.mp4` (ej. `maya-ciclo-caminata.mp4`).
- Comprimir antes de subir: `ffmpeg -i entrada.mov -vf scale=-2:1080 -c:v libx264 -crf 26 -preset slow -c:a aac -b:a 128k salida.mp4`

Después agrega la entrada en `../biblioteca.json` con `"tipo": "video"` y `"url": "./videos/<nombre>.mp4"`. Ver `../CONTRIBUIR.md`.
