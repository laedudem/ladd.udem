#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────
   LAED · ACTUALIZACIÓN DIARIA DE VACANTES DE PRÁCTICAS PROFESIONALES
   scripts/actualizar-practicas.mjs   (Node 20+, sin dependencias)

   Lo ejecuta todos los días .github/workflows/actualizar-vacantes.yml,
   después de la bolsa de trabajo. Fuentes:

   1. Prácticas verificadas a mano por LAED (catálogo «practicas-curadas»,
      archivo practicas/practicas-curadas.json que la coordinación sube a Drive).
   2. Portales oficiales de estudios: los internships que ya leyó la bolsa
      (bolsa/vacantes.json) y los tableros de programas universitarios
      (PROGRAMAS, abajo).
   3. La hoja comunitaria «Animation/VFX/Game Industry Job Postings»,
      leída otra vez con un filtro más amplio: también motion design,
      edición de video y postproducción.

   Para cada práctica abre la publicación ORIGINAL y lee ahí la elegibilidad
   desde México, el pago, la fecha de cierre y los requisitos
   (scripts/practicas-analisis.mjs). Reglas:
   · Solo prácticas (internship, trainee, practicante, becario…). Un puesto
     junior nunca se convierte en práctica.
   · Cada práctica se clasifica con los criterios obligatorios (clasificar):
     ELEGIBLE      acepta estudiantes inscritos, se puede hacer desde México
                   (remota, en México o acepta México por escrito), no exige
                   permiso de trabajo extranjero, título ni 2+ años de
                   experiencia, y la publicación original responde y sigue vigente.
                   → es lo único que se muestra como oportunidad disponible.
     POR CONFIRMAR falta evidencia escrita de alguno de esos puntos.
                   → se guarda aparte, con el motivo; no se muestra como disponible.
     NO ELEGIBLE   (no se publica para alumnos; queda en el registro interno de descartes)
                   exige algo que excluye a un alumno de LAED (permiso o residencia
                   en otro país, título, experiencia, ser presencial fuera de México
                   sin aceptar candidatos de México), cerró o ya no existe.
                   → no se integra; queda como referencia con el motivo.
   · Sin duplicados: misma URL o mismo estudio + puesto + país.
   · Lo que la publicación no dice queda «No especificado».

   Resultado: practicas/vacantes-practicas.json, que el workflow sube a
   catalogos/practicas-vacantes (lo leen alumnos y profesores con sesión).
   Si la hoja no se pudo leer, no sobrescribe nada y termina con error.

   Uso local:
     node scripts/actualizar-practicas.mjs
     node scripts/actualizar-practicas.mjs --csv prueba.csv --sin-red --hoy 2026-12-28
   ───────────────────────────────────────────────────────────── */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { descargar, parseCSV, ENCABEZADOS, fechaISO, pais as paisHoja, modalidad, cierre as cierreHoja, urlSegura, HOJA_NOMBRE, HOJA_URL } from './actualizar-vacantes.mjs';
import { leerEstudios } from './fuentes-estudios.mjs';
import { NE, tipoPractica, disciplinas, analizar, clasificar } from './practicas-analisis.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = join(RAIZ, 'practicas/vacantes-practicas.json');
const CURADAS = join(RAIZ, 'practicas/practicas-curadas.json');
const BOLSA = join(RAIZ, 'bolsa/vacantes.json');
const DESCARTES = join(RAIZ, 'practicas/descartes-practicas.json');   // registro interno (solo administración)
const MEMORIA_DIAS = 180;                                             // cuánto se recuerda un descarte
const VENTANA_DIAS = 45;      // las convocatorias de prácticas duran más que una vacante de empleo
const VIGENCIA_CURADA = 30;   // días que una práctica verificada a mano se muestra sin volver a revisarla

const args = process.argv.slice(2);
const val = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const sinRed = args.includes('--sin-red');                     // pruebas: no abre las publicaciones ni los portales
const hoy = val('--hoy') ? new Date(val('--hoy') + 'T12:00:00Z') : new Date();
const hoyISO = hoy.toISOString().slice(0, 10);
const limite = new Date(hoy.getTime() - VENTANA_DIAS * 864e5).toISOString().slice(0, 10);

/* Tableros de programas universitarios: publican sobre todo internships y no están en la bolsa. */
export const PROGRAMAS = [
  { estudio: 'Riot Games', tipo: 'greenhouse', id: 'riotgamesup' }
];

const UA = { 'User-Agent': 'LAED-UDEM-practicas/1.0 (+https://laedudem.github.io/ladd.udem/)', 'Accept-Language': 'es-MX,es;q=0.9,en;q=0.8' };
const idDe = (...p) => 'p-' + createHash('sha1').update(p.join('|').toLowerCase()).digest('hex').slice(0, 12);
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function claveURL(u) {
  if (!u) return '';
  try {
    const x = new URL(u);
    const keep = ['gh_jid', 'jk', 'jid', 'id'].filter((k) => x.searchParams.has(k)).map((k) => k + '=' + x.searchParams.get(k)).join('&');
    return (x.host.replace(/^www\./, '') + x.pathname.replace(/\/$/, '') + (keep ? '?' + keep : '')).toLowerCase();
  } catch { return u.toLowerCase(); }
}

const normPais = (p) => (/^(usa|us|u\.s\.a?\.?|united states of america)$/i.test(p) ? 'Estados Unidos' : /^(uk|u\.k\.)$/i.test(p) ? 'Reino Unido' : p);

/* ── 1. Fuentes ────────────────────────────────────────────── */
function leerCuradas() {
  if (!existsSync(CURADAS)) return [];
  const d = JSON.parse(readFileSync(CURADAS, 'utf8'));
  const lim = new Date(hoy.getTime() - VIGENCIA_CURADA * 864e5).toISOString().slice(0, 10);
  return (d.practicas || []).filter((v) => v && v.puesto && v.estudio).map((v) => ({
    ...v,
    id: v.id || idDe(v.estudio, v.puesto, v.url),
    tipo: v.tipo || 'Internship', disc: v.disc || disciplinas(v.puesto), origen: 'curada', verif: true,
    // Una práctica verificada a mano se muestra 30 días desde su revisión, o hasta su cierre si es posterior.
    _vigente: (v.verificado || '') >= lim || (v.cierre && v.cierre >= hoyISO)
  })).filter((v) => v._vigente);
}

function deBolsa() {
  if (!existsSync(BOLSA)) return [];
  const d = JSON.parse(readFileSync(BOLSA, 'utf8'));
  const out = [];
  for (const v of d.vacantes || []) {
    const tipo = tipoPractica(v.puesto, v.nivel === 'Internship' ? 'intern' : '');
    if (!tipo) continue;
    const disc = disciplinas(v.puesto);
    out.push({
      id: idDe(v.estudio, v.puesto, v.url), estudio: v.estudio, puesto: v.puesto, tipo,
      disc: disc.length ? disc : v.disc, pais: v.pais, ciudad: v.ciudad, modo: v.modo,
      mx: v.mx, mxn: v.mxn, pub: v.pub, cierre: v.cierre, pago: v.pago || NE,
      soft: v.soft || [], notas: v.req && v.req !== NE ? v.req : '', url: v.url, contacto: v.contacto || '',
      fuente: v.verif ? `${v.fuente} (verificada por LAED en la bolsa)` : v.fuente,
      origen: v.verif ? 'curada' : v.oficial ? 'portal' : 'hoja', verif: !!v.verif, verificado: v.verificado || null
    });
  }
  return out;
}

async function dePortales() {
  if (sinRed) return { lista: [], estado: [] };
  const r = await leerEstudios(PROGRAMAS);
  const lista = [];
  for (const v of r.vacantes) {
    const tipo = tipoPractica(v.puesto);
    const disc = tipo ? disciplinas(v.puesto) : [];
    const url = urlSegura(v.url);
    if (!tipo || !disc.length || !url) continue;
    const ub = v.ubicacion || '';
    const p = /mexico|méxico/i.test(ub) ? 'México' : paisHoja(ub.split(',').pop());
    const remoto = v.remoto || /remote/i.test(ub + ' ' + v.puesto);
    lista.push({
      id: idDe(v.estudio, v.puesto, url), estudio: v.estudio, puesto: v.puesto.trim(), tipo, disc,
      pais: p, ciudad: ub, modo: remoto ? (p === 'México' ? 'Remoto México/LATAM' : 'Remoto internacional') : p === 'México' ? 'Presencial (México)' : 'Presencial (extranjero)',
      pub: v.pub, cierre: null, pago: NE, soft: [], url, fuente: `Portal oficial · ${v.estudio}`, origen: 'portal', verif: false
    });
  }
  return { lista, estado: r.estado };
}

function deHoja(filas) {
  const [enc, ...datos] = filas;
  const e = enc.map((x) => x.toLowerCase());
  const faltan = ENCABEZADOS.filter((k, i) => !(e[i] || '').includes(k));
  if (faltan.length) throw new Error(`La hoja cambió de formato; no encuentro: ${faltan.join(', ')}`);
  if (datos.length < 50) throw new Error(`La hoja trae muy pocas filas (${datos.length}); no actualizo.`);
  const out = [];
  for (const [estudio, ciudad, region, paisH, titulo, exp, remoto, fecha, fuente, soft, notas] of datos) {
    const pub = fechaISO(fecha);
    if (!pub || pub < limite) continue;
    const tipo = tipoPractica(titulo, exp);
    if (!tipo) continue;
    const disc = disciplinas(titulo);
    if (!disc.length) continue;
    const url = urlSegura(fuente.trim());
    const correo = !url && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(fuente.trim()) ? fuente.trim() : '';
    if (!url && !correo) continue;
    const p = normPais(paisHoja(paisH));
    out.push({
      id: idDe(estudio, titulo, ciudad, url || correo), estudio: estudio.trim(), puesto: titulo.trim(), tipo, disc,
      pais: p, ciudad: [ciudad, region && !/kingdom/i.test(region) ? region : ''].filter(Boolean).join(', '),
      modo: modalidad(remoto, p), pub, cierre: cierreHoja(notas, pub), pago: NE,
      soft: soft ? soft.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10) : [],
      notas: notas ? notas.trim() : '', url: url || '', contacto: correo, fuente: HOJA_NOMBRE, origen: 'hoja', verif: false
    });
  }
  return out;
}

/* ── 2. Abrir la publicación original ──────────────────────── */
// Workday arma la página con JavaScript: su API pública devuelve la descripción.
function apiWorkday(u) {
  const m = u.match(/^https:\/\/([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com\/(?:[a-z]{2}-[A-Z]{2}\/)?([^/]+)(\/job\/.+)$/);
  return m ? `https://${m[1]}.${m[2]}.myworkdayjobs.com/wday/cxs/${m[1]}/${m[3]}${m[4]}` : null;
}
async function abrir(v) {
  if (sinRed || !v.url || /linkedin\.com/i.test(v.url)) return { estado: 'sin-abrir' };
  try {
    const wd = apiWorkday(v.url);
    const r = await fetch(wd || v.url, { headers: { ...UA, Accept: wd ? 'application/json' : 'text/html,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    if (r.status === 404 || r.status === 410) return { estado: 'caido' };
    if (!r.ok) return { estado: 'sin-respuesta', http: r.status };
    if (wd) {
      const j = await r.json();
      const info = j.jobPostingInfo || {};
      return { estado: 'ok', html: `${info.jobDescription || ''}<p>${info.location || ''}</p><p>${info.remoteType || ''}</p>`, extra: { pub: info.startDate || null, cierre: info.endDate || null } };
    }
    const html = (await r.text()).slice(0, 600000);
    return { estado: 'ok', html };
  } catch (e) {
    return { estado: 'sin-respuesta', error: e.message };
  }
}

async function enriquecer(lista) {
  let i = 0;
  const cuenta = { ok: 0, caido: 0, 'sin-respuesta': 0, 'sin-abrir': 0 };
  async function trabajador() {
    while (i < lista.length) {
      const v = lista[i++];
      const r = await abrir(v);
      cuenta[r.estado]++;
      v.enlace = r.estado === 'caido' ? 'caido' : r.estado === 'ok' ? 'ok' : 'sin-respuesta';
      // Se analiza la página original junto con las notas de la fuente (p. ej. «apply by…» de la hoja).
      const texto = v.notas || '';
      const a = r.html
        ? analizar({ html: r.html + `<p>${texto.replace(/</g, ' ')}</p>`, titulo: v.puesto, pais: v.pais, ciudad: v.ciudad, modo: v.modo, hoyISO })
        : analizar({ texto, titulo: v.puesto, pais: v.pais, ciudad: v.ciudad, modo: v.modo, hoyISO });
      if (v.origen === 'curada') {
        // Lo verificado a mano manda; la página solo completa lo que falte.
        v.cierre = v.cierre || a.cierre; v.pago = v.pago && v.pago !== NE ? v.pago : a.pago;
        v.req = v.req && typeof v.req === 'object' ? v.req : a.req;
        if (v.soft && v.soft.length) v.req.software = [...new Set([...(v.req.software || []), ...v.soft])].slice(0, 12);
        if (!v.mx) { v.mx = a.mx; v.mxn = a.mxn; }
      } else {
        // El texto de la publicación original decide la elegibilidad; si no se pudo abrir, se queda lo de la fuente
        // pero nunca sube a «confirmado» sin haberlo leído.
        if (r.estado === 'ok') { v.mx = a.mx; v.mxn = a.mxn; v.modo = a.modo; }
        else {
          const sinPag = a;
          v.mx = v.mx === 'r' || sinPag.mx === 'r' ? 'r' : (v.mx === 'g' && v.pais === 'México') || sinPag.mx === 'g' ? 'g' : 'y';
          v.mxn = v.mx === 'r' && sinPag.mx !== 'r' ? v.mxn : sinPag.mxn;
          if (v.mx === 'y' && v.url) v.mxn += ' (No se pudo abrir la publicación original hoy; revísala antes de postularte.)';
        }
        v.cierre = a.cierre || v.cierre || (r.extra && r.extra.cierre) || null;
        v.pub = v.pub || a.pub || null;
        v.pago = a.pago !== NE ? a.pago : v.pago || NE;
        v.req = a.req;
        if (v.soft && v.soft.length) v.req.software = [...new Set([...v.req.software, ...v.soft])].slice(0, 12);
      }
      v.revisado = hoyISO;
      v.leida = r.estado === 'ok';
      // Texto con el que se comprueban los criterios: la página original (o, si es verificada a mano, lo que registró LAED).
      v._texto = v.origen === 'curada'
        ? [v.puesto, v.mxn, JSON.stringify(v.req || {}), v.notas || '', r.estado === 'ok' ? a.texto : ''].join('\n')
        : a.texto || texto;
    }
  }
  await Promise.all(Array.from({ length: 6 }, trabajador));
  return cuenta;
}

/* ── 3. Unir, filtrar y ordenar ────────────────────────────── */
function unir(...grupos) {
  const vistos = new Set(), out = [];
  for (const v of grupos.flat()) {
    const k1 = claveURL(v.url), k2 = norm(v.estudio) + '|' + norm(v.puesto) + '|' + norm(v.pais);
    if ((k1 && vistos.has('u:' + k1)) || vistos.has('k:' + k2)) continue;
    if (k1) vistos.add('u:' + k1);
    vistos.add('k:' + k2);
    out.push(v);
  }
  return out;
}

function limpiar(v) {
  const req = v.req || { estudios: [], disponibilidad: [], idioma: [], software: v.soft || [], portafolio: null };
  return {
    id: v.id, estudio: v.estudio, puesto: v.puesto, tipo: v.tipo, disc: v.disc,
    pais: v.pais || NE, ciudad: v.ciudad || '', modo: v.modo || NE, mx: v.mx, mxn: v.mxn,
    pago: v.pago || NE, pub: v.pub || null, cierre: v.cierre || null,
    req: { estudios: req.estudios || [], disponibilidad: req.disponibilidad || [], horario: req.horario || null, experiencia: req.experiencia || null, idioma: req.idioma || [], software: req.software || [], portafolio: req.portafolio ?? null, ...(req.nota ? { nota: req.nota } : {}) },
    url: v.url || '', contacto: v.contacto || '', fuente: v.fuente, origen: v.origen,
    verif: !!v.verif, verificado: v.verificado || null, revisado: v.revisado || null, leida: !!v.leida
  };
}

async function main() {
  try {
    const hoja = deHoja(parseCSV(await descargar()));
    const curadas = leerCuradas();
    const bolsa = deBolsa();
    const portales = await dePortales();
    console.log(`Fuentes · verificadas por LAED: ${curadas.length} · bolsa (internships): ${bolsa.length} · programas universitarios: ${portales.lista.length} · hoja: ${hoja.length}`);
    portales.estado.filter((x) => !x.ok).forEach((x) => console.warn(`  · ${x.estudio}: ${x.error}`));

    // Prioridad ante duplicados: verificadas por LAED > portal oficial > bolsa > hoja comunitaria.
    const todas = unir(curadas, portales.lista, bolsa.filter((v) => v.origen === 'curada'), bolsa.filter((v) => v.origen === 'portal'), hoja, bolsa.filter((v) => v.origen === 'hoja'));
    const lectura = await enriquecer(todas);
    console.log(`Publicaciones originales abiertas: ${lectura.ok} · caídas: ${lectura.caido} · sin respuesta: ${lectura['sin-respuesta']} · sin abrir (LinkedIn o sin enlace): ${lectura['sin-abrir']}`);

    // Descartes anteriores: una práctica descartada por un requisito incompatible no vuelve a mostrarse
    // aunque hoy su publicación no se pueda abrir. Si hoy resulta elegible (la convocatoria cambió), sí se muestra.
    const memoria = new Map();
    if (existsSync(DESCARTES)) {
      for (const x of JSON.parse(readFileSync(DESCARTES, 'utf8')).descartes || []) memoria.set(x.clave, x);
    }
    const claveDe = (v) => claveURL(v.url) || norm(v.estudio) + '|' + norm(v.puesto) + '|' + norm(v.pais);
    const PERMANENTE = /(permiso|autoriza|residen|ciudadan|visa|título|egresad|experiencia|presencial en)/i;
    // Cada práctica pasa por los criterios obligatorios (scripts/practicas-analisis.mjs → clasificar).
    const limCurada = new Date(hoy.getTime() - VIGENCIA_CURADA * 864e5).toISOString().slice(0, 10);
    const activas = [], porConfirmar = [], descartadas = [];
    for (const v of todas) {
      const c = clasificar({
        mx: v.mx, mxn: v.mxn, texto: v._texto, leida: v.leida, enlace: v.enlace, cierre: v.cierre, hoyISO, modo: v.modo, pais: v.pais,
        verificada: v.origen === 'curada' && (v.verificado || '') >= limCurada,
        estudiantes: v.origen === 'curada' ? v.estudiantes ?? null : null
      });
      if (c.estado === 'por_confirmar' && v.origen !== 'curada' && !v.cierre && v.pub && v.pub < limite) c.motivos.push(`Publicada hace más de ${VENTANA_DIAS} días y sin fecha de cierre: confirma que siga abierta.`);
      const previo = memoria.get(claveDe(v));
      if (c.estado === 'por_confirmar' && previo && PERMANENTE.test(previo.motivo)) {
        c.estado = 'no_elegible'; c.motivos = [`Descartada desde el ${previo.primera_vez}: ${previo.motivo}`];
      }
      const reg = { ...limpiar(v), elegibilidad: c.estado, motivos: c.motivos };
      if (c.estado === 'elegible') activas.push(reg);
      else if (c.estado === 'por_confirmar') porConfirmar.push(reg);
      // Las no elegibles se conservan como referencia: datos originales, enlace y motivo.
      else descartadas.push({ clave: claveDe(v), estudio: v.estudio, puesto: v.puesto, pais: v.pais || NE, modo: v.modo || NE, pub: v.pub || null, cierre: v.cierre || null, url: v.url || '', fuente: v.fuente, motivo: c.motivos.join(' ') });
    }
    const rango = (v) => (v.pais === 'México' && !/^Remoto/.test(v.modo) ? 1 : 0);
    activas.sort((a, b) => rango(a) - rango(b) || (b.pub || '').localeCompare(a.pub || ''));
    porConfirmar.sort((a, b) => (b.pub || '').localeCompare(a.pub || ''));
    descartadas.sort((a, b) => a.estudio.localeCompare(b.estudio));

    const salida = {
      generado: new Date().toISOString(),
      ventana_dias: VENTANA_DIAS,
      fuentes: [
        { nombre: 'Prácticas verificadas por LAED', url: '' },
        { nombre: 'Portales oficiales de estudios (los de la bolsa y programas universitarios)', url: 'scripts/fuentes-estudios.mjs' },
        { nombre: HOJA_NOMBRE, url: HOJA_URL }
      ],
      programas: portales.estado,
      lectura,
      criterios: [
        'Acepta estudiantes inscritos en una universidad (lo dice la publicación).',
        'Se puede hacer de forma remota desde México, es en México o acepta expresamente candidatos de México.',
        'No exige residencia, visa ni permiso de trabajo en otro país.',
        'No exige título concluido ni ser egresado, ni 2 años o más de experiencia profesional.',
        'La convocatoria sigue vigente y su publicación original responde.'
      ],
      resumen: {
        elegibles: activas.length,
        remotas: activas.filter((v) => /^Remoto/.test(v.modo)).length,
        en_mexico: activas.filter((v) => v.pais === 'México').length,
        por_confirmar: porConfirmar.length
      },
      total: activas.length,
      practicas: activas,
      por_confirmar: porConfirmar
      // Las no elegibles NO van en este catálogo (lo leen los alumnos): van en el registro interno de descartes.
    };
    const lim = new Date(hoy.getTime() - MEMORIA_DIAS * 864e5).toISOString().slice(0, 10);
    for (const x of descartadas) {
      const previo = memoria.get(x.clave);
      memoria.set(x.clave, { ...x, primera_vez: previo ? previo.primera_vez : hoyISO, ultima_vez: hoyISO });
    }
    // Si una práctica descartada hoy resultó elegible, sale del registro.
    for (const v of activas) memoria.delete(claveDe(v));
    const registro = [...memoria.values()].filter((x) => (x.ultima_vez || '') >= lim).sort((a, b) => a.estudio.localeCompare(b.estudio));
    writeFileSync(DESCARTES, JSON.stringify({ generado: salida.generado, memoria_dias: MEMORIA_DIAS, hoy: descartadas.length, total: registro.length, descartes: registro }, null, 1) + '\n');
    mkdirSync(dirname(SALIDA), { recursive: true });
    writeFileSync(SALIDA, JSON.stringify(salida, null, 1) + '\n');
    // Registro auditable de cada decisión (se ve en el registro del workflow).
    const linea = (e, x, m) => console.log(`  [${e}] ${x.estudio} · ${x.puesto} (${x.pais || NE}) → ${m}`);
    activas.forEach((x) => linea('ELEGIBLE', x, x.url));
    porConfirmar.forEach((x) => linea('POR CONFIRMAR', x, x.motivos.join(' ')));
    descartadas.forEach((x) => linea('NO ELEGIBLE', x, x.motivo));
    console.log(`Listo: ${activas.length} elegibles · ${porConfirmar.length} por confirmar (no se muestran como disponibles) · ${descartadas.length} no elegibles (registro interno practicas/descartes-practicas.json)`);
  } catch (e) {
    console.error(`ERROR: ${e.message}. No se modificó practicas/vacantes-practicas.json.`);
    process.exit(1);
  }
}

await main();
