#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
   LAED · ACTUALIZACIÓN DIARIA DE LA BOLSA DE TRABAJO
   scripts/actualizar-vacantes.mjs   (Node 20+, sin dependencias)

   Lo ejecuta todos los días .github/workflows/actualizar-vacantes.yml.

   1. Descarga la hoja pública "Animation/VFX/Game Industry Job
      Postings" (pestaña Openings) con la API de visualización de
      Google Sheets.
   2. Se queda con vacantes de ARTE publicadas en los últimos 30 días:
      - nivel inicial (Internship, Trainee/Graduate, Entry/Associate, Junior)
      - o nivel Mid solo si la vacante dice que acepta México, LATAM
        o candidatos de todo el mundo.
   3. Clasifica disciplina, nivel, modalidad, semáforo México, fecha de
      cierre y prueba técnica a partir del texto de la hoja (no inventa
      datos: lo que no aparece queda como "No especificado").
   4. Une las vacantes verificadas a mano (bolsa/vacantes-curadas.json),
      quita duplicados y descarta las vencidas.
   5. Revisa que cada enlace siga respondiendo; si devuelve 404/410 la
      marca como enlace caído (el portal la muestra como Vencida).
   6. Escribe bolsa/vacantes.json. Si la hoja no se pudo leer o cambió
      de formato, NO sobrescribe nada y termina con error.
   7. Si un portal de estudio falla ese día, conserva las vacantes que ese
      portal tenía en la actualización anterior (siguen sujetas a la ventana
      de 30 días y a su fecha de cierre), para que un fallo temporal no las borre.

   Desde la Fase 5 el archivo no se guarda en el repositorio: el workflow
   descarga la versión anterior de Firestore (catalogos/vacantes), corre
   este script y sube el resultado (scripts/catalogo-firestore.mjs).

   Uso local:
     node scripts/actualizar-vacantes.mjs
     node scripts/actualizar-vacantes.mjs --csv prueba.csv --sin-enlaces
   ───────────────────────────────────────────────────────────── */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { leerEstudios } from './fuentes-estudios.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEET_ID = '1eR2oAXOuflr8CZeGoz3JTrsgNj3KuefbdXJOmNtjEVM';
const HOJA_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;
const HOJA_NOMBRE = 'Hoja comunitaria Animation/VFX/Game Industry Job Postings';
const VENTANA_DIAS = 30;
const SALIDA = join(RAIZ, 'bolsa/vacantes.json');
const CURADAS = join(RAIZ, 'bolsa/vacantes-curadas.json');
const NE = 'No especificado';

const args = process.argv.slice(2);
const argCSV = args.includes('--csv') ? args[args.indexOf('--csv') + 1] : null;
const revisarEnlaces = !args.includes('--sin-enlaces');
const argEstudios = args.includes('--estudios-json') ? args[args.indexOf('--estudios-json') + 1] : null; // solo para pruebas
const usarEstudios = !!argEstudios || (!args.includes('--sin-estudios') && !argCSV);
const hoy = args.includes('--hoy') ? new Date(args[args.indexOf('--hoy') + 1] + 'T12:00:00Z') : new Date();

/* ── 1. Descargar ─────────────────────────────────────────── */
// Columnas de la pestaña Openings: A Estudio, C Ciudad, E Estado/Región, G País,
// I Puesto, K Nivel, M Modalidad, O Fecha, Q Enlace, S Software, U Notas.
const QUERY = 'select A,C,E,G,I,K,M,O,Q,S,U';
const ENCABEZADOS = ['studio', 'city', 'province', 'country', 'job title', 'experience', 'remote', 'date', 'source', 'software', 'notes'];

async function descargar() {
  if (argCSV) return readFileSync(argCSV, 'utf8');
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Openings&tq=${encodeURIComponent(QUERY)}`;
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'LAED-UDEM-bolsa/1.0 (+https://laedudem.github.io/ladd.udem/)' }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const t = await r.text();
      if (t.trim().startsWith('<')) throw new Error('La hoja respondió HTML en lugar de CSV (¿dejó de ser pública?)');
      return t;
    } catch (e) {
      console.warn(`Intento ${intento} falló: ${e.message}`);
      if (intento === 3) throw e;
      await new Promise((r) => setTimeout(r, 5000 * intento));
    }
  }
}

function parseCSV(t) {
  const filas = []; let fila = [], campo = '', comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter((f) => f.some((x) => x.trim()));
}

/* ── 2-3. Filtrar y clasificar ────────────────────────────── */
const DISCIPLINAS = [
  ['Character FX Artist (Junior)', /\b(cfx|character (fx|effects)|creature fx|groom|cloth|hair)\b/i],
  ['Rigging Artist', /\b(rig(ger|ging)?|technical animator|character td)\b/i],
  ['FX / VFX Artist', /\b(fx artist|vfx artist|effects artist|fx td|simulation)\b/i],
  ['Storyboard', /\b(storyboard|story artist|revisionist|animatic)\b/i],
  ['Animación 2D', /\b(2d|cut-?out|clean-?up|ink\/paint|pixel artist|harmony|traditional anim)/i],
  ['Animación 3D', /\b(animator|animation intern|animation artist|apprentice)/i],
  ['Arte conceptual', /\b(concept|visual development|visdev|illustrat)/i],
  ['Iluminación 3D', /\b(light(ing)?|lighter|compositing)\b/i],
  ['Texturizado y materiales', /\b(textur|surfac|material|look ?dev|shading)/i],
  ['Unreal Engine Artist (Junior)', /\b(unreal|real-?time|virtual production|cinematic (artist|presentation))/i],
  ['Game Art / 3D videojuegos', /\b(environment|level artist|game artist|prop artist|content artist|world (artist|builder)|3d artist|character artist|asset artist)/i],
  ['Modelado 3D', /\b(model(l)?er|modell?ing|sculpt|hard ?surface|3d artist|character artist|prop|generalist)/i]
];
const NO_ARTE = /\b(programmer|engineer|developer|producer|coordinator|manager|director|lead|supervisor|recruit|professor|instructor|teacher|writer|marketing|community|qa|tester|analyst|designer(?!,? character)|hr |officer|editor)\b/i;

function disciplinas(titulo) {
  if (NO_ARTE.test(titulo) && !/\b(artist|animator)\b/i.test(titulo)) return [];
  let d = DISCIPLINAS.filter(([, re]) => re.test(titulo)).map(([n]) => n);
  // Prácticas de estudio: "Summer 2027 Internship - Animation", "Story Intern", etc.
  if (/\bintern(ship)?\b/i.test(titulo) && !/production|coordinat|operations|finance|marketing|legal|hr\b|analytics|strategy/i.test(titulo)) {
    if (/\banimation\b/i.test(titulo) && !d.length) d.push('Animación 3D');
    if (/\bstory\b/i.test(titulo)) d.push('Storyboard');
    if (/\b(art|visual development)\b/i.test(titulo) && !d.length) d.push('Arte conceptual');
    if (/\b(effects|fx)\b/i.test(titulo)) d.push('FX / VFX Artist');
  }
  if (d.includes('Animación 2D')) d = d.filter((x) => x !== 'Animación 3D');
  return [...new Set(d)].slice(0, 3);
}

function nivel(k) {
  k = (k || '').toLowerCase();
  if (/intern|student|stage|placement/.test(k)) return 'Internship';
  if (/trainee|apprentic|graduate|grad\b/.test(k)) return 'Graduate';
  if (/entry|associate/.test(k)) return 'Entry Level';
  if (/junior/.test(k)) return 'Junior';
  if (/\bmid\b/.test(k)) return 'Mid';
  return null; // Senior, Lead, Manager…: fuera
}

const PAISES = { 'united states': 'Estados Unidos', 'canada': 'Canadá', 'mexico': 'México', 'united kingdom': 'Reino Unido', england: 'Reino Unido', scotland: 'Reino Unido', wales: 'Reino Unido', 'northern ireland': 'Reino Unido', spain: 'España', france: 'Francia', germany: 'Alemania', italy: 'Italia', poland: 'Polonia', sweden: 'Suecia', norway: 'Noruega', denmark: 'Dinamarca', finland: 'Finlandia', belgium: 'Bélgica', netherlands: 'Países Bajos', ireland: 'Irlanda', portugal: 'Portugal', 'czech republic': 'República Checa', turkey: 'Turquía', brazil: 'Brasil', argentina: 'Argentina', colombia: 'Colombia', chile: 'Chile', peru: 'Perú', australia: 'Australia', 'new zealand': 'Nueva Zelanda', japan: 'Japón', china: 'China', 'south korea': 'Corea del Sur', india: 'India', malaysia: 'Malasia', singapore: 'Singapur', philippines: 'Filipinas', vietnam: 'Vietnam', uzbekistan: 'Uzbekistán', pakistan: 'Pakistán', nepal: 'Nepal', israel: 'Israel', 'united arab emirates': 'Emiratos Árabes Unidos' };
const pais = (g) => PAISES[(g || '').trim().toLowerCase()] || (g || '').trim() || NE;

function modalidad(m, p) {
  m = (m || '').toLowerCase();
  if (/remote|all options/.test(m)) return p === 'México' ? 'Remoto México/LATAM' : 'Remoto internacional';
  if (/hybrid/.test(m)) return 'Híbrido';
  return p === 'México' ? 'Presencial (México)' : 'Presencial (extranjero)';
}

const SI_MX = /\b(mexico|méxico|latin america|latam|south america|north or south america|the americas|worldwide|anywhere in the world|candidates across)\b/i;
const NO_MX = /(must be (based|located|resid\w*|in)\b|must reside|must live|eligible to work|right to work|work permit|work authori[sz]ation|citizenship|permanent residen|\b(uk|us|u\.s\.|eu)-based|based in the (uk|us|u\.s\.|eu)|within (the )?(uk|us|eu|europe|canada))/i;

function semaforo(notas, p, modo) {
  if (p === 'México') return ['g', 'Puesto en México.'];
  const n = notas || '';
  const si = n.match(SI_MX), no = n.match(NO_MX);
  if (si) {
    const quien = /worldwide|anywhere|across/i.test(si[0]) ? 'candidatos de todo el mundo' : 'candidatos de ' + si[0].replace(/mexico/i, 'México');
    if (/prefer/i.test(n)) return ['y', `La hoja indica que acepta ${quien}, pero con preferencia por candidatos locales.`];
    return ['g', `La hoja indica que acepta ${quien}.`];
  }
  if (no) return ['r', `La hoja indica una restricción de ubicación o permiso de trabajo: "${n.slice(Math.max(0, no.index - 10), no.index + 90).trim()}".`];
  return ['y', modo.startsWith('Remoto') ? 'Remoto; no indica países elegibles.' : `No indica restricción; ${modo.toLowerCase()} en ${p}.`];
}

const MESES = 'january february march april may june july august september october november december'.split(' ');
function fechaISO(s) {
  const m = String(s || '').trim().match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/);
  if (!m) return null;
  const mes = MESES.indexOf(m[1].toLowerCase());
  if (mes < 0) return null;
  return `${m[3]}-${String(mes + 1).padStart(2, '0')}-${String(+m[2]).padStart(2, '0')}`;
}
function cierre(notas, pub) {
  const m = String(notas || '').match(/apply by ([A-Za-z]+ \d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?/i);
  if (!m) return null;
  let anio = m[2];
  if (!anio) { // sin año: la siguiente fecha posterior a la publicación
    const p = new Date(pub + 'T00:00:00Z');
    anio = p.getUTCFullYear();
    const tentativa = fechaISO(`${m[1]}, ${anio}`);
    if (tentativa && tentativa < pub) anio++;
  }
  return fechaISO(`${m[1]}, ${anio}`);
}
function prueba(notas) {
  const m = String(notas || '').match(/(art test|technical test|test task|take-?home|online assessment|assessment|portfolio review test)/i);
  return m ? `La hoja menciona: ${m[0]}` : null;
}
const id = (...p) => 'h-' + createHash('sha1').update(p.join('|').toLowerCase()).digest('hex').slice(0, 12);
const urlSegura = (u) => (/^https:\/\/[^\s<>"']+$/i.test(u || '') ? u : '');

function transformar(filas) {
  const [enc, ...datos] = filas;
  const e = enc.map((x) => x.toLowerCase());
  const faltan = ENCABEZADOS.filter((k, i) => !(e[i] || '').includes(k));
  if (faltan.length) throw new Error(`La hoja cambió de formato; no encuentro: ${faltan.join(', ')}`);
  if (datos.length < 50) throw new Error(`La hoja trae muy pocas filas (${datos.length}); no actualizo.`);

  const limite = new Date(hoy.getTime() - VENTANA_DIAS * 864e5).toISOString().slice(0, 10);
  const out = [];
  let descartadas = { fecha: 0, arte: 0, nivel: 0 };
  for (const [estudio, ciudad, region, paisHoja, titulo, exp, remoto, fecha, fuente, soft, notas] of datos) {
    const pub = fechaISO(fecha);
    if (!pub || pub < limite) { descartadas.fecha++; continue; }
    const disc = disciplinas(titulo);
    if (!disc.length) { descartadas.arte++; continue; }
    const niv = nivel(exp);
    if (!niv) { descartadas.nivel++; continue; }
    const p = pais(paisHoja);
    const modo = modalidad(remoto, p);
    const [mx, mxn] = semaforo(notas, p, modo);
    if (niv === 'Mid' && mx !== 'g') { descartadas.nivel++; continue; }
    const url = urlSegura(fuente.trim());
    const correo = !url && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(fuente.trim()) ? fuente.trim() : '';
    if (!url && !correo) continue;
    const ciudadTxt = [ciudad, region && !/kingdom/i.test(region) ? region : ''].filter(Boolean).join(', ');
    out.push({
      id: id(estudio, titulo, ciudad, url || correo),
      estudio: estudio.trim(), puesto: titulo.trim(), disc, nivel: niv,
      pais: p, ciudad: ciudadTxt, modo, mx, mxn,
      soft: soft ? soft.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10) : [],
      req: notas ? `Nota de la hoja (en inglés): ${notas.trim()}` : NE,
      exp: `Nivel en la hoja: ${exp.trim() || NE}`,
      pub, cierre: cierre(notas, pub), test: prueba(notas),
      url: url || '', contacto: correo, fuente: HOJA_NOMBRE, verif: false
    });
  }
  console.log(`Filas leídas: ${datos.length} · seleccionadas: ${out.length} · fuera de ventana: ${descartadas.fecha} · no son de arte: ${descartadas.arte} · nivel no apto: ${descartadas.nivel}`);
  return out;
}

/* ── 3b. Vacantes de portales oficiales de estudios ────────── */
const CODIGOS = { us: 'Estados Unidos', ca: 'Canadá', mx: 'México', gb: 'Reino Unido', fr: 'Francia', es: 'España', de: 'Alemania', in: 'India', au: 'Australia', nz: 'Nueva Zelanda', cn: 'China', jp: 'Japón', kr: 'Corea del Sur', sg: 'Singapur', my: 'Malasia', ph: 'Filipinas', pl: 'Polonia', se: 'Suecia', ie: 'Irlanda', nl: 'Países Bajos', br: 'Brasil', ar: 'Argentina', co: 'Colombia', cl: 'Chile', it: 'Italia', ro: 'Rumania', ua: 'Ucrania', vn: 'Vietnam' };
const ENTRADA = /\b(intern(ship)?|trainee|apprentice(ship)?|graduate|residency|co-?op|early career|entry[- ]level|junior|jr\.?|associate|assistant (artist|animator)|level i)\b/i;
const SENIOR = /\b(senior|sr\.?|lead|principal|supervisor|director|head of|manager|staff|executive|vp)\b/i;
const MX_LUGAR = /\b(mexico|méxico|cdmx|ciudad de m[eé]xico|guadalajara|monterrey|quer[eé]taro|tijuana|puebla)\b/i;
const MX_REMOTO = /\b(latam|latin america|americas|mexico|méxico|worldwide|anywhere)\b/i;

function nivelTitulo(t) {
  if (/\b(intern(ship)?|co-?op|student)\b/i.test(t)) return 'Internship';
  if (/\b(trainee|apprentice(ship)?|graduate|residency|early career)\b/i.test(t)) return 'Graduate';
  if (/\b(entry[- ]level|associate|assistant (artist|animator)|level i)\b/i.test(t)) return 'Entry Level';
  if (/\b(junior|jr\.?)\b/i.test(t)) return 'Junior';
  return null;
}

function transformarEstudios(lista) {
  const limite = new Date(hoy.getTime() - VENTANA_DIAS * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const v of lista) {
    if (!v.pub || v.pub < limite || !v.puesto) continue;
    if (SENIOR.test(v.puesto)) continue;
    const disc = disciplinas(v.puesto);
    if (!disc.length) continue;
    const ub = v.ubicacion || '';
    const p = MX_LUGAR.test(ub) ? 'México' : (v.pais_codigo && CODIGOS[String(v.pais_codigo).toLowerCase()]) || pais(ub.split(',').pop());
    const remoto = v.remoto || /remote/i.test(ub);
    let niv = nivelTitulo(v.puesto);
    const abiertoMX = p === 'México' || (remoto && MX_REMOTO.test(ub));
    if (!niv && !abiertoMX) continue;           // sin señal de nivel inicial y sin apertura a México: fuera
    if (!niv) niv = 'Mid';
    const modo = remoto ? (p === 'México' ? 'Remoto México/LATAM' : 'Remoto internacional') : /hybrid/i.test(ub) ? 'Híbrido' : p === 'México' ? 'Presencial (México)' : 'Presencial (extranjero)';
    const url = urlSegura(v.url);
    if (!url) continue;
    out.push({
      id: id(v.estudio, v.puesto, ub, url),
      estudio: v.estudio, puesto: v.puesto.trim(), disc, nivel: niv,
      pais: p, ciudad: ub, modo,
      mx: abiertoMX ? 'g' : 'y',
      mxn: abiertoMX ? (p === 'México' ? 'Puesto en México.' : `El portal indica ubicación: ${ub}.`) : 'El portal oficial no indica si acepta candidatos desde México.',
      soft: [], req: 'Consulta requisitos, software y experiencia en el portal oficial.', exp: niv === 'Mid' ? 'No se indica nivel en el título' : `Nivel según el título del puesto: ${niv}`,
      pub: v.pub, cierre: null, test: null, url,
      fuente: `Portal oficial · ${v.estudio}`, oficial: true, verif: false
    });
  }
  return out;
}

/* ── 4. Unir con las curadas y quitar duplicados ───────────── */
function clave(v) {
  const n = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // Misma URL y mismo inicio de título = misma vacante (algunos estudios usan una URL para varios puestos).
  // Se conservan los parámetros que identifican la vacante (Indeed ?jk=, Greenhouse ?gh_jid=): sin ellos, dos vacantes distintas parecen la misma.
  const ident = (u) => { const m = u.match(/[?&](jk|gh_jid|jid|jobid|job_id)=([^&#]+)/i); return m ? '?' + m[1].toLowerCase() + '=' + m[2] : ''; };
  return v.url ? 'u:' + v.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase() + ident(v.url) + '|' + n(v.puesto).split(' ').slice(0, 2).join(' ') : 'k:' + n(v.estudio) + '|' + n(v.puesto) + '|' + n(v.ciudad);
}
// Mismo estudio y mismo puesto en el mismo lugar = misma vacante aunque venga con otro enlace
// (por ejemplo, la hoja comunitaria apunta a LinkedIn y el portal oficial a su propia página).
function clave2(v) {
  const n = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  return n(v.estudio) + '|' + n(v.puesto) + '|' + n(v.pais);
}
function unir(curadas, hoja) {
  const vistas = new Map(), segundas = new Set();
  for (const v of [...curadas, ...hoja]) {
    const k = clave(v), k2 = clave2(v);
    if (vistas.has(k) || segundas.has(k2)) continue;
    vistas.set(k, v); segundas.add(k2);
  }
  const hoyISO = hoy.toISOString().slice(0, 10);
  const limite = new Date(hoy.getTime() - VENTANA_DIAS * 864e5).toISOString().slice(0, 10);
  return [...vistas.values()].filter((v) => {
    if (v.cierre && v.cierre < hoyISO) return false;                 // ya cerró
    if (!v.verif && v.pub && v.pub < limite) return false;           // de la hoja y vieja
    if (v.verif && (v.verificado || v.pub || '') < limite && !(v.cierre && v.cierre >= hoyISO)) return false; // verificada hace más de 30 días: hay que revisarla de nuevo
    return true;
  });
}

/* ── 5. Revisar enlaces ────────────────────────────────────── */
async function revisar(lista) {
  if (!revisarEnlaces) return;
  const pendientes = lista.filter((v) => v.url && !/linkedin\.com/i.test(v.url));
  let caidos = 0, i = 0;
  async function trabajador() {
    while (i < pendientes.length) {
      const v = pendientes[i++];
      try {
        let r = await fetch(v.url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(12000) });
        if (r.status === 405 || r.status === 403) r = await fetch(v.url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(15000) });
        v.enlace = r.status === 404 || r.status === 410 ? 'caido' : 'ok';
        if (v.enlace === 'caido') caidos++;
      } catch { v.enlace = 'sin-respuesta'; }
    }
  }
  await Promise.all(Array.from({ length: 8 }, trabajador));
  console.log(`Enlaces revisados: ${pendientes.length} · caídos (404/410): ${caidos}`);
}

/* ── Ejecutar ──────────────────────────────────────────────── */
/* El script de prácticas (scripts/actualizar-practicas.mjs) reutiliza la lectura de la
   hoja y las reglas de clasificación; la bolsa solo se genera cuando este archivo se ejecuta directamente. */
export { descargar, parseCSV, ENCABEZADOS, fechaISO, pais, modalidad, cierre, prueba, urlSegura, id, HOJA_NOMBRE, HOJA_URL, VENTANA_DIAS, SI_MX, NO_MX };

async function main() {
  try {
    const csv = await descargar();
    const hoja = transformar(parseCSV(csv));
    const curadas = existsSync(CURADAS) ? JSON.parse(readFileSync(CURADAS, 'utf8')).vacantes : [];
    const previas = existsSync(SALIDA) ? (JSON.parse(readFileSync(SALIDA, 'utf8')).vacantes || []) : [];
    let oficiales = [], estadoEstudios = [];
    if (usarEstudios) {
      const r = argEstudios ? JSON.parse(readFileSync(argEstudios, 'utf8')) : await leerEstudios();
      oficiales = transformarEstudios(r.vacantes);
      estadoEstudios = r.estado;
      const ok = r.estado.filter((x) => x.ok).length;
      console.log(`Portales de estudios: ${ok}/${r.estado.length} respondieron · ${r.vacantes.length} vacantes leídas · ${oficiales.length} aptas`);
      r.estado.filter((x) => !x.ok).forEach((x) => console.warn(`  · ${x.estudio}: ${x.error}`));
      // Un portal que hoy no respondió conserva las vacantes que tenía ayer (no se inventa ninguna).
      for (const x of r.estado.filter((e) => !e.ok)) {
        const suyas = previas.filter((v) => v.oficial && v.estudio === x.estudio).map((v) => ({ ...v, conservada: true }));
        x.conservadas = suyas.length;
        oficiales.push(...suyas);
        if (suyas.length) console.log(`  · ${x.estudio}: se conservan ${suyas.length} vacantes de la actualización anterior`);
      }
    }
    // Prioridad ante duplicados: verificadas por LAED > portal oficial > hoja comunitaria.
    const vacantes = unir(curadas, [...oficiales, ...hoja]);
    await revisar(vacantes);
    vacantes.sort((a, b) => (b.pub || '').localeCompare(a.pub || ''));
    const salida = {
      generado: new Date().toISOString(),
      ventana_dias: VENTANA_DIAS,
      fuentes: [{ nombre: HOJA_NOMBRE, url: HOJA_URL }, { nombre: 'Vacantes verificadas por LAED', url: '' }, { nombre: 'Portales oficiales de estudios', url: 'scripts/fuentes-estudios.mjs' }],
      estudios: estadoEstudios,
      por_fuente: { verificadas: vacantes.filter((v) => v.verif).length, oficiales: vacantes.filter((v) => v.oficial).length, hoja: vacantes.filter((v) => !v.verif && !v.oficial).length },
      total: vacantes.length,
      vacantes
    };
    writeFileSync(SALIDA, JSON.stringify(salida, null, 1) + '\n');
    console.log(`Listo: ${vacantes.length} vacantes en bolsa/vacantes.json`);
  } catch (e) {
    console.error(`ERROR: ${e.message}. No se modificó bolsa/vacantes.json.`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
