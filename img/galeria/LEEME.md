# Galería de trabajos de alumnos

La sección «Galería de trabajos de alumnos» se arma sola a partir de **`galeria.json`** (en esta carpeta). No hace falta tocar `index.html`.

## Agregar un trabajo

1. **Sube la imagen** a esta carpeta (`img/galeria/`). Nombre sugerido: `trabajo-17.jpg`, `trabajo-18.jpg`…
   JPG o WebP, cuadrada o casi cuadrada, de 1200 a 1600 px y unos 300 KB (pásala por https://squoosh.app).
2. **Abre `galeria.json`** → ícono de lápiz → agrega una línea al final de la lista `"trabajos"`:

```json
{ "imagen": "trabajo-17.jpg", "titulo": "Nombre del proyecto", "autor": "Nombre del alumno", "categoria": "personajes", "disciplina": "" }
```

3. *Commit changes*. En 1–2 minutos aparece en el sitio, en la posición que le diste en la lista.

Cuidado con las comas: cada `{ … }` va separado del siguiente por una coma, y el último no lleva coma después. Si algo queda mal, GitHub lo marca en rojo.

## Campos

| Campo | ¿Obligatorio? | Qué es |
| --- | --- | --- |
| `imagen` | Sí | Nombre del archivo en esta carpeta |
| `titulo` | No | Nombre del proyecto u obra. Si está vacío, la tarjeta muestra el nombre del autor |
| `autor` | No | Alumno o equipo |
| `categoria` | Recomendado | Una de las claves de abajo (sirve para los filtros). Si está vacía, el trabajo solo aparece en «Todos» |
| `disciplina` | No | Texto de la etiqueta amarilla. Vacío = nombre de la categoría |
| `anio` | No | Año |
| `descripcion` | No | Texto breve que aparece en la vista ampliada |
| `video` | No | Enlace de YouTube o Vimeo, o un MP4 de esta carpeta (`./img/galeria/trabajo-20.mp4`). La tarjeta muestra «Video», `imagen` es la portada y la vista ampliada lo reproduce |
| `enlace` | No | Página externa (portafolio, ArtStation, Steam…). Botón «Conoce más» |
| `tesis` | No | Si la obra es de un proyecto de tesis, su título exacto (ej. `"Pepe Pincho"`). La vista ampliada lleva a su ficha en vez de repetirla |

## Categorías (filtros)

| Clave | Se muestra como |
| --- | --- |
| `concept` | Concept Art & Ilustración |
| `personajes` | Modelado de personajes |
| `escenarios` | Modelado de escenarios |
| `cortos2d` | Cortometrajes 2D |
| `gameart` | Game Art |

Para crear otra categoría, agrégala a la lista `"categorias"` con su clave y su nombre en español (`es`) e inglés (`en`).
Un filtro solo aparece cuando su categoría tiene **2 o más trabajos**, y la barra de filtros solo aparece si hay **al menos 2** filtros con contenido.

## Trabajos por completar

Los trabajos 17 a 30 están publicados con `titulo`, `autor`, `categoria` y `disciplina` vacíos. Mientras estén vacíos, la tarjeta muestra solo la imagen. En cuanto llenes alguno, aparece en la barra de la tarjeta y en la vista ampliada.

Los trabajos 20, 24, 25, 27 y 30 son videos: su `imagen` (`trabajo-20.webp`, etc.) es un fotograma del propio video que sirve de portada.

En el sitio se muestran copias recortadas que conservan solo la animación, sin la pantalla de título ni los logos o créditos del final: `trabajo-20-sitio.mp4`, `trabajo-24-sitio.mp4`, `trabajo-25-sitio.mp4` y `trabajo-27-sitio.mp4`. Los MP4 originales siguen en la carpeta sin cambios. El 30 no tenía títulos ni créditos y se usa tal cual.

## Cómo se ve

- Cuadrícula de 4 columnas en escritorio, 3 en iPad y 2 en móvil.
- Orden aleatorio: cada vez que alguien entra o recarga la página, los trabajos se barajan con una semilla nueva. El orden de `galeria.json` y de los archivos no influye. Mientras la página siga abierta el orden no cambia, aunque se use un filtro, se cambie de página, de idioma o el tamaño de la ventana.
- Disciplina, título y autor aparecen en una barra translúcida sobre la parte inferior de la imagen: al pasar el mouse, al llegar con el teclado o, en pantallas táctiles, al primer toque (el segundo toque abre la vista ampliada).
- 12 trabajos por página en escritorio, 9 en iPad y 8 en móvil; con más de una página aparecen los números de página.
- Al tocar una tarjeta se abre la vista ampliada: imagen grande, datos, flechas para pasar al anterior o siguiente (también con ← → del teclado) y Esc para cerrar.

Los archivos `.png`, `.jpg` o `.PNG` que tienen una versión `.webp` del mismo nombre son los originales de respaldo; el sitio usa el `.webp`, que es más ligero.
