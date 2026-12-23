#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
   LAED · ÍNDICE AUTOMÁTICO DE LOGOS DE SOFTWARE
   (scripts/logos-software.mjs)

   Lee los archivos de img/software/ y el catálogo
   img/software/catalogo.json, y escribe img/software/logos.json,
   que es lo que leen la página de admisiones y la biblioteca de Guías.

   Nomenclatura:  <categoria>--<software>.<png|svg|webp>
     · todo en minúsculas, sin acentos ni espacios, palabras con "-"
     · dos guiones "--" separan la categoría del software
     ej.  motores-de-render--arnold.png
          composicion--nuke.svg
          control-de-versiones--perforce.webp

   · Si el software ya está en el catálogo, se le asigna el logo.
   · Si NO está, se agrega solo, con su nombre a partir del archivo
     ("after-effects" → "After Effects") en la categoría indicada.
   · Si la categoría no existe, se crea con su nombre a partir del
     archivo ("realidad-virtual" → "Realidad virtual").

   Lo corre .github/workflows/logos-software.yml cada vez que cambia
   algo en img/software/. También puedes correrlo a mano:
     node scripts/logos-software.mjs
   Sin dependencias (Node 18+).
   ───────────────────────────────────────────────────────────── */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(RAIZ, 'img', 'software');
const SALIDA = join(DIR, 'logos.json');
const PATRON = /^([a-z0-9]+(?:-[a-z0-9]+)*)--([a-z0-9]+(?:-[a-z0-9]+)*)\.(png|svg|webp)$/;
const PREFERENCIA = { svg: 0, webp: 1, png: 2 };   // si hay varios formatos, gana el primero

const titulo = (slug, primera = true) => slug.split('-').map((w, i) =>
  (primera || i === 0) ? w.charAt(0).toUpperCase() + w.slice(1) : w).join(' ');

const catalogo = JSON.parse(readFileSync(join(DIR, 'catalogo.json'), 'utf8'));
const categorias = catalogo.categorias.map((c) => ({ id: c.id, es: c.es, en: c.en || c.es }));
const software = catalogo.software.map((s) => ({ ...s, logo: null }));
const porSlug = new Map(software.map((s) => [s.slug, s]));

const avisos = [];
const archivos = readdirSync(DIR).filter((f) => /\.(png|svg|webp|jpe?g|gif)$/i.test(f)).sort();
for (const f of archivos) {
  const m = PATRON.exec(f);
  if (!m) { avisos.push(`Nombre fuera de la nomenclatura, se ignora: ${f}`); continue; }
  const [, cat, slug, ext] = m;
  if (!categorias.some((c) => c.id === cat)) {
    categorias.push({ id: cat, es: titulo(cat, false), en: titulo(cat, false) });
    avisos.push(`Categoría nueva creada desde el archivo: ${cat}`);
  }
  let s = porSlug.get(slug);
  if (!s) {
    s = { slug, nombre: titulo(slug), categoria: cat, logo: null, auto: true };
    software.push(s); porSlug.set(slug, s);
    avisos.push(`Software nuevo agregado desde el archivo: ${titulo(slug)} (${cat})`);
  } else if (s.categoria !== cat) {
    avisos.push(`${f}: el catálogo dice "${s.categoria}"; se usa la categoría del archivo, "${cat}".`);
    s.categoria = cat;
  }
  const actual = s.logo ? s.logo.split('.').pop() : null;
  if (!actual || PREFERENCIA[ext] < PREFERENCIA[actual]) s.logo = `img/software/${f}`;
}

const salida = {
  _info: 'Generado por scripts/logos-software.mjs. No lo edites a mano: sube logos a img/software/ con la nomenclatura <categoria>--<software>.<png|svg|webp>.',
  generado: new Date().toISOString(),
  categorias,
  software
};
const nuevo = JSON.stringify(salida, null, 2) + '\n';
const previo = existsSync(SALIDA) ? readFileSync(SALIDA, 'utf8') : '';
const sinFecha = (t) => t.replace(/"generado": "[^"]*",?/, '');
if (sinFecha(previo) !== sinFecha(nuevo)) writeFileSync(SALIDA, nuevo);
avisos.forEach((a) => console.log('·', a));
console.log(`${software.filter((s) => s.logo).length} de ${software.length} programas con logo, en ${categorias.length} categorías.`);
