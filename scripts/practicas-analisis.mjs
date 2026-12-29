/* ─────────────────────────────────────────────────────────────
   LAED · ANÁLISIS DE PUBLICACIONES DE PRÁCTICAS PROFESIONALES
   scripts/practicas-analisis.mjs   (funciones puras, sin red)

   Lo usa scripts/actualizar-practicas.mjs. Recibe el texto de una
   publicación (y, si la página lo trae, su bloque JobPosting de
   schema.org) y devuelve solo lo que la publicación dice:

   · si es una práctica (internship, trainee, practicante, becario…);
     un puesto junior NUNCA se convierte en práctica;
   · disciplina, a partir del título;
   · semáforo México: g = acepta México por escrito (o es en México),
     r = pide permiso de trabajo o residencia en otro país,
     y = no lo dice → «ubicación por confirmar»;
   · pago, fecha de cierre y requisitos (estudios, disponibilidad,
     idioma, software y portafolio).

   Lo que la publicación no dice queda vacío o «No especificado».
   ───────────────────────────────────────────────────────────── */

export const NE = 'No especificado';

/* ── ¿Es una práctica? ─────────────────────────────────────── */
export const PRACTICA = /\b(intern(ship)?s?|internado|practicante|pr[aá]cticas?( profesionales)?|becari[oa]s?|trainee(ship)?|co-?op|placement( year)?|stagiaire|stage|estagi[aá]ri[oa]|student (artist|animator|position|job)|work[- ]study)\b/i;
const NO_PRACTICA = /\b(senior|sr\.?|lead|principal|supervisor|director|head of|manager|staff|mid[- ]level)\b/i;
// «Junior», «Associate», «Entry level» son empleos: no se convierten en prácticas aunque el texto hable de aprender.
const EMPLEO = /\b(junior|jr\.?|associate|entry[- ]level|graduate (artist|animator|program))\b/i;

export function tipoPractica(titulo, nivelFuente = '') {
  const t = String(titulo || '');
  if (NO_PRACTICA.test(t)) return null;
  if (PRACTICA.test(t)) return /trainee/i.test(t) ? 'Trainee' : 'Internship';
  if (EMPLEO.test(t)) return null;
  // La fuente dice que es práctica aunque el título no lo diga (p. ej. columna «Experience: Intern» de la hoja).
  if (/\b(intern|student|stage|placement|trainee|pr[aá]ctica|becari)/i.test(nivelFuente)) return /trainee/i.test(nivelFuente) ? 'Trainee' : 'Internship';
  return null;
}

/* ── Disciplinas (títulos en inglés y español) ─────────────── */
export const DISCIPLINAS = [
  ['Storyboard', /\b(storyboard|story (artist|intern|department)|layout artist|animatic|guion gr[aá]fico)/i],
  ['Arte conceptual y vis dev', /\b(concept|visual development|vis ?dev|illustrat|ilustra|arte conceptual|painter|matte)/i],
  ['Diseño de personajes y escenarios', /\b(character design|environment design|dise[nñ]o de personajes|background (artist|painter|design))/i],
  ['Motion design', /\b(motion (design|graphics?|artist)|mograph|dise[nñ]o (en|de) movimiento|after effects)/i],
  ['Edición de video y postproducción', /\b(video ?edit|editor de video|edici[oó]n|post-?production|postproducci[oó]n|video producer|videograph|realizaci[oó]n)/i],
  ['Animación 2D', /\b(2d|cut-?out|clean-?up|tradicional|traditional anim|hand-?drawn|toon boom|harmony|tvpaint)/i],
  ['Animación 3D', /\b(animator|animation|animaci[oó]n|animador)/i],
  ['Rigging y técnico', /\b(rig(ger|ging)?|technical (art|artist|animator)|tech art|character td|pipeline td|t[eé]cnico de arte)/i],
  ['VFX, FX y composición', /\b(fx|vfx|effects|efectos|simulation|composit|compos(ición|itor)|nuke|roto|matchmove|tracking)/i],
  ['Iluminación, texturas y look dev', /\b(light(ing)?|iluminaci[oó]n|textur|surfac|material|look ?dev|shading|render)/i],
  ['Modelado, personajes y game art', /\b(3d|model(l)?er|modell?ing|modelado|sculpt|environment|level art|prop|character art|game art|asset|generalist|world build|ui art)/i],
  ['Unreal y tiempo real', /\b(unreal|real-?time|tiempo real|virtual production|cinematic|unity)/i]
];
const NO_ARTE = /\b(programmer|engineer|developer|software|producer|production (assistant|coordinator|management)|coordinator|recruit|finance|account|legal|marketing|sales|community|qa\b|tester|analyst|data|business|operations|hr\b|people|it support|research|writer|game design(er)?|ux|product)\b/i;
const SI_ARTE = /\b(art|artist|animat|anim|motion|story|concept|vfx|fx|3d|2d|model|textur|light|rig|composit|video|edit|ilustr|illustr|dise[nñ]o gr[aá]fico|multimedia)/i;

export function disciplinas(titulo) {
  const t = String(titulo || '');
  if (NO_ARTE.test(t) && !SI_ARTE.test(t.replace(NO_ARTE, ''))) return [];
  let d = DISCIPLINAS.filter(([, re]) => re.test(t)).map(([n]) => n);
  if (!d.length && /\b(art|artist|arte)\b/i.test(t)) d = ['Arte conceptual y vis dev'];
  if (d.includes('Animación 2D') && d.includes('Animación 3D') && !/3d/i.test(t)) d = d.filter((x) => x !== 'Animación 3D');
  if (d.includes('Motion design') && d.includes('Animación 3D') && !/3d|character/i.test(t)) d = d.filter((x) => x !== 'Animación 3D');
  return [...new Set(d)].slice(0, 3);
}

/* ── Texto plano de una página ─────────────────────────────── */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü', deg: '°', ordm: 'º', ordf: 'ª' };
export function entidades(s) {
  return String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? m));
}
export function textoPlano(html) {
  return entidades(String(html || '')
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/li|\/h\d|\/div|li|p|h\d)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\f\r]+/g, ' ').replace(/\n\s*/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

/* Bloques JSON-LD de tipo JobPosting (los publican Greenhouse, Lever, SmartRecruiters, Workable, Ashby, Indeed…) */
export function jobPosting(html) {
  const out = [];
  for (const m of String(html || '').matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1].trim());
      const lista = Array.isArray(j) ? j : j['@graph'] ? j['@graph'] : [j];
      for (const x of lista) if (x && /JobPosting/i.test([].concat(x['@type']).join(' '))) out.push(x);
    } catch { /* bloque mal formado: se ignora */ }
  }
  return out[0] || null;
}

/* ── Fechas ────────────────────────────────────────────────── */
const MESES_EN = 'january february march april may june july august september october november december'.split(' ');
const MESES_ES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const dos = (n) => String(n).padStart(2, '0');
function iso(anio, mes, dia) {
  const d = new Date(Date.UTC(+anio, mes, +dia));
  return d.getUTCMonth() === mes ? `${anio}-${dos(mes + 1)}-${dos(dia)}` : null;
}
export function fechaTexto(s) {
  s = String(s || '').toLowerCase();
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return iso(m[1], +m[2] - 1, m[3]);
  m = s.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/);
  if (m) { const i = MESES_EN.findIndex((x) => x.startsWith(m[1].slice(0, 3))); return iso(m[3], i, m[2]); }
  m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:de\s+)?(january|february|march|april|may|june|july|august|september|october|november|december|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:,?\s+de)?,?\s+(\d{4})/);
  if (m) { const mes = m[2] === 'setiembre' ? 8 : MESES_EN.includes(m[2]) ? MESES_EN.indexOf(m[2]) : MESES_ES.indexOf(m[2]); return iso(m[3], mes, m[1]); }
  return null;
}

export function fechaCierre(texto, ld, hoyISO) {
  const cand = [];
  if (ld && ld.validThrough) cand.push(fechaTexto(ld.validThrough));
  const re = /(applications? (?:will )?close[sd]?|application deadline|deadline(?: to apply)?|apply by|apply before|closing date|accepting applications (?:until|through)|fecha l[ií]mite|cierre de (?:la )?convocatoria|postula(?:te|ciones)? (?:antes del|hasta el)|recibimos solicitudes hasta)[^\n]{0,60}/gi;
  for (const m of String(texto || '').matchAll(re)) cand.push(fechaTexto(m[0]));
  const ok = cand.filter(Boolean);
  if (!ok.length) return null;
  // Si hay varias, la más próxima que no haya pasado; si todas pasaron, la última (la práctica cerró).
  const futuras = ok.filter((f) => !hoyISO || f >= hoyISO).sort();
  return futuras[0] || ok.sort().pop();
}

/* ── Semáforo México ───────────────────────────────────────── */
const PAIS_EXT = '(?:the )?(?:united states(?: of america)?|u\\.?s\\.?a?\\.?|us|uk|u\\.k\\.|united kingdom|great britain|canada|the eu|european union|europe|eea|australia|france|germany|spain|ireland|poland|sweden|japan|india|singapore|[a-z]+ state)';
const NO_MX = [
  new RegExp(`authori[sz](?:ed|ation) to work (?:in|for) ${PAIS_EXT}\\b`, 'i'),
  new RegExp(`(?:eligible|able|right|permission|permitted|entitled) to (?:live and )?work (?:in|for) ${PAIS_EXT}\\b`, 'i'),
  new RegExp(`(?:u\\.?s\\.?|uk|canadian|eu) (?:work authori[sz]ation|work permit|citizenship|citizens?|residen(?:t|cy))`, 'i'),
  new RegExp(`must (?:currently )?(?:be )?(?:reside|residing|located|based|live|living|resident) (?:with)?in ${PAIS_EXT}\\b`, 'i'),
  new RegExp(`(?:only|exclusively) (?:open|available) to (?:candidates|students|applicants|residents) (?:in|of|from|based in) ${PAIS_EXT}\\b`, 'i'),
  new RegExp(`(?:candidates|applicants|students) (?:must|need to) be (?:based|located|enrolled) in ${PAIS_EXT}\\b`, 'i'),
  /\bremote (?:within|in) (?:the )?(?:us|u\.s\.|united states|uk|canada|eu|europe)\b/i,
  /(?:candidates|applicants|students) (?:living|residing|located|based) in (?:eligible |the following |one of the following |approved )?(?:u\.?s\.?|us|united states) states/i,
  /open to (?:candidates|applicants) (?:across|in|from) (?:most |all |eligible |certain )?(?:u\.?s\.?|us) states/i,
  /(?:must|need to) (?:reside|live|be located) in (?:one of )?(?:the following|these|an eligible|approved) (?:u\.?s\.? )?states/i,
  /\b(?:us|u\.s\.|uk|eu)[- ]based (?:candidates|applicants|students) only\b/i
];
const SIN_VISA = /(not (?:be )?(?:eligible for|able to (?:offer|provide)|offering|provide|sponsor(?:ing)?)[^.\n]{0,25}visa|visa sponsorship (?:is )?not (?:available|offered|provided)|(?:does|do|will) not (?:offer |provide )?sponsor(?:ship)? (?:work )?visas?|no visa sponsorship)/i;
const SI_MX = /\b(m[eé]xico|mexican|mexicanos?|latam|latin america|latinoam[eé]rica|the americas|north (?:and|or) south america|worldwide|anywhere in the world|from anywhere|any country|all countries|reside anywhere|located anywhere|international (?:applicants|students|candidates) (?:are )?(?:welcome|encouraged|eligible))\b/i;
const CONTEXTO_ELEG = /(remote(?:ly)? (?:from|in|within)|remoto desde|eligib|candidates? (?:from|in|based|located|across)|applicants? (?:from|in|based|located|across)|students? (?:from|in|based)|estudiantes? (?:de|en)|(?:based|located|residing|living) (?:in|anywhere)|reside|work from|trabajar desde|open to (?:candidates|applicants|students|anyone|all)|we (?:accept|welcome|hire)|aceptamos|contratamos)/i;
const PAIS_RESIDENCIA = /(?:eligible|authori[sz]ed|able) to work in the country (?:that |where |in which )?you (?:currently )?(?:reside|live|are based)/i;

function fragmento(t, i, largo = 150) {
  const a = Math.max(0, t.lastIndexOf('\n', i) + 1, i - 60);
  let s = t.slice(a, a + largo).split('\n')[0].trim();
  if (a + largo < t.length && s.length >= largo - 1) s += '…';
  return s;
}

export function semaforoMX({ texto = '', ld = null, pais = '', modo = '', ciudad = '' }) {
  const t = String(texto || '');
  if (pais === 'México' || /\b(m[eé]xico|cdmx|guadalajara|monterrey|quer[eé]taro|puebla|tijuana)\b/i.test(ciudad)) {
    return ['g', modo.startsWith('Remoto') ? 'Práctica remota publicada en México.' : 'Práctica en México.'];
  }
  // schema.org: países donde puede vivir quien aplica a una vacante remota.
  const req = ld && [].concat(ld.applicantLocationRequirements || []).map((x) => (typeof x === 'string' ? x : x.name || x.address?.addressCountry || '')).filter(Boolean);
  if (req && req.length) {
    if (req.some((x) => /^(mx|mex|m[eé]xico)$/i.test(String(x).trim()) || SI_MX.test(x))) return ['g', `La publicación acepta candidatos que vivan en: ${req.join(', ')}.`];
    return ['r', `La publicación solo acepta candidatos que vivan en: ${req.join(', ')}.`];
  }
  for (const re of NO_MX) {
    const m = t.match(re);
    if (m) return ['r', `La publicación pide: «${fragmento(t, m.index)}».`];
  }
  const sinVisa = t.match(SIN_VISA);
  if (sinVisa && !modo.startsWith('Remoto') && pais && pais !== NE) {
    return ['r', `Práctica presencial en ${pais} sin patrocinio de visa: «${fragmento(t, sinVisa.index)}».`];
  }
  for (const m of t.matchAll(new RegExp(SI_MX.source, 'gi'))) {
    const ventana = t.slice(Math.max(0, m.index - 120), m.index + 120);
    const cerca = t.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60);
    // «worldwide» o «Mexico» cuentan solo si hablan de quién puede aplicar, no de jugadores, clientes u oficinas.
    if (CONTEXTO_ELEG.test(cerca) && !/(players?|users?|fans?|audiences?|customers?|clients?|brands?|offices?|oficinas?|studios? in|estudios? en|locations?:|headquarter|games? (?:enjoyed|played)|millions)/i.test(cerca)) {
      return ['g', `La publicación dice: «${fragmento(t, m.index)}».`];
    }
  }
  const res = t.match(PAIS_RESIDENCIA);
  if (res) return ['y', `Pide permiso para trabajar en el país donde vives durante la práctica remota, pero no dice si acepta residentes en México: «${fragmento(t, res.index)}». Pregunta al estudio antes de postularte.`];
  if (modo.startsWith('Remoto')) return ['y', 'Remota; la publicación no dice qué países acepta. Pregunta al estudio antes de postularte.'];
  if (sinVisa) return ['y', `La publicación no patrocina visas y no dice si acepta candidatos desde México: «${fragmento(t, sinVisa.index)}».`];
  return ['y', `Presencial en ${pais && pais !== NE ? pais : 'el extranjero'}; la publicación no dice si acepta candidatos desde México ni si pide permiso de trabajo local. Confirma con el estudio.`];
}

/* ── Pago ──────────────────────────────────────────────────── */
const UNIDAD = { hour: 'por hora', hr: 'por hora', hora: 'por hora', hourly: 'por hora', day: 'por día', día: 'por día', dia: 'por día', week: 'por semana', semana: 'por semana', month: 'al mes', mes: 'al mes', monthly: 'al mes', mensual: 'al mes', year: 'al año', annual: 'al año', año: 'al año', yearly: 'al año' };
const MONEDA = (s) => { s = (s || '').toUpperCase(); return s.includes('MXN') ? 'MXN' : s.includes('CAD') || s.includes('CA$') ? 'CAD' : s.includes('£') || s.includes('GBP') ? 'GBP' : s.includes('€') || s.includes('EUR') ? 'EUR' : s.includes('AUD') ? 'AUD' : s.includes('USD') || s.includes('US$') ? 'USD' : '$'; };
const num = (s) => s.replace(/,(?=\d{3}\b)/g, '');

export function pago(texto, ld, pais = '') {
  const t = String(texto || '');
  const monedaLocal = (m) => (m === '$' ? (pais === 'México' ? 'MXN' : pais === 'Estados Unidos' ? 'USD' : pais === 'Canadá' ? 'CAD' : '$') : m);
  const bs = ld && ld.baseSalary;
  if (bs && typeof bs === 'object') {
    const v = bs.value || {};
    const min = v.minValue ?? v.value ?? (typeof v === 'number' ? v : null), max = v.maxValue;
    const u = UNIDAD[String(v.unitText || bs.unitText || '').toLowerCase()] || '';
    if (min) return `Pagada · ${bs.currency || ''} ${min}${max && max !== min ? '–' + max : ''} ${u}`.replace(/\s+/g, ' ').trim();
  }
  if (/\b(unpaid|not paid|no (?:es )?remunerad|sin (?:goce de sueldo|remuneraci[oó]n|pago)|no pagad|volunteer|voluntariado|experience only|for (?:academic )?credit only|no compensation)\b/i.test(t)) return 'No pagada';
  let m = t.match(/(?:hourly (?:rate|pay|wage)|pay rate|salary|compensation|stipend|sueldo|apoyo econ[oó]mico|beca|pago)[^\n$€£\d]{0,40}((?:usd|us\$|cad|ca\$|mxn|gbp|eur)?\s?[$€£]?\s?\d[\d,]*(?:\.\d+)?)(?:\s?(?:-|–|to|a)\s?[$€£]?\s?(\d[\d,]*(?:\.\d+)?))?\s*(usd|mxn|cad|gbp|eur)?\s*(?:\/|per|por|al|an|a)?\s*(hour|hr|hora|day|día|dia|week|semana|month|mes|year|año|annual)?/i);
  if (!m) m = t.match(/((?:usd|us\$|cad|ca\$|mxn)?\s?[$€£]\s?\d[\d,]*(?:\.\d+)?)(?:\s?(?:-|–|to|a)\s?[$€£]?\s?(\d[\d,]*(?:\.\d+)?))?\s*(usd|mxn|cad|gbp|eur)?\s*(?:\/|per|por|al|an|a)\s*(hour|hr|hora|day|día|week|semana|month|mes|year|año)\b/i);
  if (m) {
    const mon = monedaLocal(MONEDA((m[1] || '') + ' ' + (m[3] || '')));
    const a = num(m[1].replace(/[^\d.,]/g, '')), b = m[2] ? num(m[2]) : null;
    const u = m[4] ? UNIDAD[m[4].toLowerCase()] : (/hourly/i.test(m[0]) ? 'por hora' : '');
    if (+a > 0) return `Pagada · ${mon} ${a}${b ? '–' + b : ''}${u ? ' ' + u : ''}`;
  }
  if (/\b(paid (?:internship|position|program)|internships are paid|stipend|remunerad[ao]|apoyo econ[oó]mico|beca mensual|pagad[ao])\b/i.test(t)) return 'Pagada (monto no indicado)';
  return NE;
}

/* ── Requisitos ────────────────────────────────────────────── */
export const SOFTWARE = ['Maya', 'Blender', 'ZBrush', 'Substance 3D Painter', 'Substance 3D Designer', 'Houdini', 'Nuke', 'Unreal Engine', 'Unity', 'Photoshop', 'Illustrator', 'After Effects', 'Premiere Pro', 'DaVinci Resolve', 'Toon Boom Harmony', 'Storyboard Pro', 'TVPaint', 'Cinema 4D', '3ds Max', 'Katana', 'RenderMan', 'Arnold', 'V-Ray', 'Redshift', 'Marvelous Designer', 'Mari', 'Figma', 'Procreate', 'Clip Studio Paint', 'Krita', 'Animate', 'Python'];
const RE_SOFT = {
  'Substance 3D Painter': /substance (?:3d )?painter/i, 'Substance 3D Designer': /substance (?:3d )?designer/i, 'Unreal Engine': /\bunreal\b|\bue[45]\b/i,
  'Toon Boom Harmony': /toon ?boom|\bharmony\b/i, 'Storyboard Pro': /storyboard pro/i, 'Premiere Pro': /premiere/i, 'Cinema 4D': /cinema ?4d|\bc4d\b/i,
  '3ds Max': /3ds ?max/i, 'DaVinci Resolve': /davinci|resolve\b/i, Animate: /adobe animate/i, Arnold: /\barnold\b/i, Mari: /\bmari\b/i, Python: /\bpython\b/i, Unity: /\bunity(?:3d)?\b/i, Maya: /\bmaya\b/i
};
export function software(texto) {
  return SOFTWARE.filter((s) => (RE_SOFT[s] || new RegExp('\\b' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i')).test(texto)).slice(0, 12);
}
const ESTACION = { summer: 'Verano', spring: 'Primavera', fall: 'Otoño', autumn: 'Otoño', winter: 'Invierno', verano: 'Verano', primavera: 'Primavera', otoño: 'Otoño', invierno: 'Invierno' };

export function requisitos(texto, titulo = '') {
  const t = String(texto || ''), tt = t + '\n' + titulo;
  const estudios = [], dispo = [], idioma = [];
  let m;
  if ((m = t.match(/graduat\w*\s+(?:in|during|by|no earlier than|after)\s+(?:the\s+)?(?:(?:spring|summer|fall|winter|december|may|june)\s+(?:of\s+)?)?(20\d\d)/i))) estudios.push(`Egreso esperado en ${m[1]}`);
  if (/currently enrolled|must be enrolled|enrolled in an? (?:accredited )?(?:college|university|degree|program)|current(?:ly)? (?:a )?student|returning to school|estudiante (?:activo|inscrito)|ser estudiante/i.test(t)) estudios.push('Inscrito en la universidad durante la práctica');
  if ((m = t.match(/rising (sophomore|junior|senior)s?/i))) estudios.push(`Estudiante de ${{ sophomore: '2.º', junior: '3.º', senior: '4.º' }[m[1].toLowerCase()]} año o más (sistema de EE. UU.)`);
  if ((m = t.match(/(?:a partir (?:de|del)|desde|m[ií]nimo|al menos)?\s*(\d{1,2})\s*(?:\.|º|°|o)?\s*(?:semestre|cuatrimestre)/i))) estudios.push(`Desde ${m[1]}.º semestre`);
  if (/[uú]ltimos (?:semestres|cuatrimestres)/i.test(t)) estudios.push('Últimos semestres de la carrera');
  const est = t.match(/\bestudiante(?:s)? de (?:la )?(?:licenciatura en |carrera de |los [uú]ltimos semestres (?:o cuatrimestres )?de (?:alguna de las siguientes carreras:?)?\s*)?([^\n.]{6,150})/i);
  if (est && !/inter[eé]s|activo|inscrito/i.test(est[1])) estudios.push('Carrera: ' + est[1].trim().replace(/[:;,]$/, ''));
  if (/\b(bachelor|bfa|mfa|ba\b|degree|major|licenciatura|carrera)\b/i.test(t)) {
    const c = t.match(/[^\n.]*\b(?:degree|major|bfa|bachelor|licenciatura|carrera(?:s)?)\b[^\n.]*/i);
    if (c) estudios.push(c[0].trim().replace(/^[-•·*\s]+/, '').slice(0, 170));
  }
  if ((m = tt.match(/\b(summer|spring|fall|autumn|winter|verano|primavera|oto[nñ]o|invierno)\s+(?:de\s+)?(20\d\d)/i))) dispo.push(`${ESTACION[m[1].toLowerCase().replace('ñ', 'ñ')] || m[1]} ${m[2]}`);
  if ((m = t.match(/(\d{1,2})\s*(?:-|–|to|a)?\s*(\d{1,2})?[- ](?:week|semana)s?/i))) dispo.push(`${m[1]}${m[2] ? '–' + m[2] : ''} semanas`);
  else if ((m = t.match(/(\d{1,2})\s*(?:-|–|to|a)?\s*(\d{1,2})?\s*(?:months?|meses)\b/i)) && +m[1] <= 12) dispo.push(`${m[1]}${m[2] ? '–' + m[2] : ''} meses`);
  if ((m = t.match(/(\d{1,2})\s*(?:-|–|to|a)?\s*(\d{1,2})?\s*(?:hours?|hrs?|horas?)\s*(?:per|a|\/|por|a la)\s*(?:week|semana)/i))) dispo.push(`${m[1]}${m[2] ? '–' + m[2] : ''} h por semana`);
  if (/full[- ]time|tiempo completo/i.test(t)) dispo.push('Tiempo completo');
  if (/part[- ]time|medio tiempo|tiempo parcial/i.test(t)) dispo.push('Medio tiempo');
  if (/flexible (?:schedule|hours)|horario flexible/i.test(t)) dispo.push('Horario flexible');
  if (/\b(english|ingl[eé]s)\b/i.test(t) && /(fluen|proficien|strong|excellent|good|conversational|written|verbal|communicat|dominio|avanzado|intermedio|ingl[eé]s)/i.test(t.match(/[^\n]{0,60}\b(english|ingl[eé]s)\b[^\n]{0,40}/i)?.[0] || '')) idioma.push('Inglés');
  if (/\b(french|fran[cç]ais|franc[eé]s)\b/i.test(t)) idioma.push('Francés');
  if (/\b(japanese|japon[eé]s)\b/i.test(t)) idioma.push('Japonés');
  if (/\b(german|alem[aá]n)\b/i.test(t)) idioma.push('Alemán');
  const portafolio = /\b(portfolio|portafolio|portafolios|demo ?reel|reel|artstation|showreel|book de trabajo)\b/i.test(t) ? true : null;
  const exp = experienciaAnios(t);
  return {
    experiencia: exp ? `${exp.anios} año${exp.anios === 1 ? '' : 's'} (${exp.deseable ? 'deseable' : 'requerida'})` : (/no (?:se )?(?:requiere|necesaria|es necesaria) experiencia|experiencia no necesaria|no experience (?:required|necessary)/i.test(t) ? 'No pide experiencia previa' : null),
    horario: horario(t),
    estudios: [...new Set(estudios)].slice(0, 4),
    disponibilidad: [...new Set(dispo)].slice(0, 4),
    idioma: [...new Set(idioma)],
    software: software(t),
    portafolio
  };
}

/* ── Criterios de elegibilidad para un alumno de LAED ──────── */
// ¿La convocatoria se dirige a estudiantes inscritos? (evidencia escrita; si no la hay, queda por confirmar)
const ESTUDIANTE = /(currently enrolled|must be enrolled|enrolled (?:full[- ]time |part[- ]time )?(?:in|at) (?:an? |your )?(?:accredited )?(?:college|university|school|degree|undergraduate|bachelor|program)|current(?:ly)? (?:an? )?(?:university |college |undergraduate )?students?|currently pursuing|(?:pursuing|working towards?) (?:an? |your )?(?:bachelor|undergraduate|ba\b|bfa|bs\b|degree|diploma)|returning to (?:school|university|your studies)|rising (?:sophomore|junior|senior)|graduat\w* (?:in|during|by|no earlier than|after) (?:the )?(?:\w+ )?20\d\d|(?:students?|undergraduates?) (?:who are|enrolled|in (?:their|the) (?:final|last|second|third)|studying)|student status|academic credit|for credit|\bestudiantes?\b|\balumn[oa]s?\b|\bsemestres?\b|\bcuatrimestres?\b|\bcursando\b|inscrit[oa]s? en|pr[aá]cticas profesionales|servicio social|stagiaire|convention de stage|étudiant)/i;
export function aceptaEstudiantes(texto) {
  const m = String(texto || '').match(ESTUDIANTE);
  return m ? m[0] : null;
}

// ¿Exige título concluido o ser egresado? (solo cuenta si NO acepta también estudiantes inscritos)
const TITULO = /((?:bachelor'?s|master'?s|university|college|undergraduate|bfa|ba|bs) degree (?:is )?(?:required|completed|in hand)|graduated from an? (?:college|university|accredited)[^\n.]{0,60}|recent (?:college |university )?graduates? (?:from|with|of)|(?:must|should) (?:have|hold) (?:completed |obtained |earned )?(?:a |an |your )?(?:bachelor|master|university|college|bfa|ba\b|bs\b)\w*(?:'s)? degree|must have graduated(?! (?:from )?high school)|have (?:already )?graduated(?! (?:from )?high school)|completed (?:a |an |your )?(?:bachelor|undergraduate|university|bfa|ba\b)\w*(?:'s)? (?:degree|program|studies)|(?:open|available) (?:only )?to (?:recent )?graduates|recent graduates? only|graduates? (?:program|scheme) for|post-?graduate (?:internship|program)|graduated within the (?:last|past)|t[ií]tulo (?:universitario|profesional) (?:concluido|requerido|indispensable)|titulad[oa]s?\b|carrera (?:terminada|concluida)|egresad[oa]s? (?:titulad|de la carrera|de licenciatura)|solo egresad|ser egresad|reci[eé]n egresad[oa]s? \(indispensable\)|pasante titulad)/i;
export function exigeTitulo(texto) {
  const m = String(texto || '').match(TITULO);
  return m ? m[0] : null;
}

// Experiencia profesional exigida en años (2 o más deja fuera a un estudiante).
export function experienciaAnios(texto) {
  const t = String(texto || '');
  const m = t.match(/(?:at least |minimum (?:of )?|min\.? )?(\d{1,2})\+?\s*(?:-|–|to)?\s*(?:\d{1,2}\s*)?(?:years?|yrs?|años?)(?: of)?(?: de)?\s*(?:professional |industry |relevant |work |studio |production )?(?:experience|experiencia)/i);
  if (!m) return null;
  const antes = t.slice(Math.max(0, m.index - 40), m.index);
  if (/(preferred|plus|nice|ideal|deseable|bonus)/i.test(t.slice(m.index, m.index + m[0].length + 40)) || /(preferred|deseable)/i.test(antes)) return { anios: +m[1], deseable: true, texto: m[0] };
  return { anios: +m[1], deseable: false, texto: m[0] };
}

export function horario(texto) {
  const t = String(texto || '');
  const m = t.match(/(?:de )?lunes a (?:viernes|s[aá]bado)[^\n.;]{0,45}|(?:monday|mon) (?:to|through|-|–) (?:friday|fri)[^\n.;]{0,45}|(?:available|availability|overlap|work) (?:during|with|in) [^\n.;]{0,30}(?:time ?zone|business hours|hours|\b(?:pst|pt|est|et|cet|gmt|utc)\b)[^\n.;]{0,20}|horario[^\n.;]{0,60}/i);
  return m ? m[0].trim().replace(/\s+/g, ' ').slice(0, 110) : null;
}

/* Clasificación final para Prácticas LAED.
   elegible      → cumple todo: se muestra como oportunidad disponible.
   por_confirmar → falta evidencia (ubicación, estudiantes o vigencia): NO se muestra como disponible.
   no_elegible   → exige algo que excluye a un alumno de LAED: no se integra (queda como referencia con el motivo). */
export function clasificar({ mx, mxn, texto = '', leida = false, verificada = false, enlace = '', cierre = null, hoyISO = '', estudiantes = null, modo = '', pais = '' }) {
  const no = [], falta = [];
  const est = estudiantes === true ? 'verificado por LAED' : aceptaEstudiantes(texto);
  const tit = exigeTitulo(texto);
  const exp = experienciaAnios(texto);
  if (enlace === 'caido') no.push('La publicación ya no existe (el enlace responde 404).');
  if (cierre && hoyISO && cierre < hoyISO) no.push(`La convocatoria cerró el ${cierre}.`);
  if (mx === 'r') no.push(mxn || 'Exige permiso de trabajo o residencia en otro país.');
  if (tit && !est) no.push(`Exige título concluido o ser egresado: «${tit}».`);
  // Presencial fuera de México sin aceptar expresamente candidatos de México: no se puede hacer desde México.
  if (mx !== 'g' && mx !== 'r' && pais && pais !== 'México' && pais !== NE && modo && !/^Remoto/.test(modo) && !/No especificada \(México\)/.test(modo)) {
    no.push(`Es presencial en ${pais}: no se puede hacer a distancia desde México y la publicación no acepta expresamente candidatos de México.`);
  }
  if (exp && !exp.deseable && exp.anios >= 2) no.push(`Exige experiencia profesional previa: «${exp.texto}».`);
  if (no.length) return { estado: 'no_elegible', motivos: no };
  if (mx !== 'g') falta.push(mxn || 'La publicación no dice si acepta residentes en México.');
  if (!est) falta.push('La publicación no dice que acepte estudiantes inscritos.');
  if (!leida && !verificada) falta.push('No se pudo abrir hoy la publicación original para comprobar que siga vigente.');
  if (exp && !exp.deseable && exp.anios === 1) falta.push(`Pide experiencia previa: «${exp.texto}».`);
  if (falta.length) return { estado: 'por_confirmar', motivos: falta };
  return { estado: 'elegible', motivos: [`Acepta estudiantes (${est}).`, mxn].filter(Boolean) };
}

export function modalidadTexto(texto, ld, modoBase) {
  if (ld && /TELECOMMUTE/i.test(ld.jobLocationType || '')) return modoBase && modoBase.startsWith('Remoto') ? modoBase : 'Remoto internacional';
  // La publicación dice que es remota aunque la fuente la haya registrado en una ciudad.
  if (!(modoBase || '').startsWith('Remoto') && /\((?:remote|remoto)(?: only)?\)|\bremote (?:only|program|internship|position|role)\b|\bfully remote\b|\b100% (?:remote|remoto)\b|\bthis (?:is a )?remote\b|pr[aá]cticas? (?:remotas?|a distancia|en l[ií]nea)|home office/i.test(texto || '')) return 'Remoto internacional';
  return modoBase;
}

/* Une lo que dice la fuente con lo que dice la página original. */
export function analizar({ texto = '', html = '', titulo = '', pais = '', ciudad = '', modo = '', hoyISO = '' }) {
  const ld = html ? jobPosting(html) : null;
  const plano = (texto || (html ? textoPlano(html) : '')) + (ld && ld.description ? '\n' + textoPlano(ld.description) : '');
  const modoFinal = modalidadTexto(plano, ld, modo);
  const [mx, mxn] = semaforoMX({ texto: plano, ld, pais, modo: modoFinal, ciudad });
  return {
    mx, mxn, modo: modoFinal,
    pago: pago(plano, ld, pais),
    cierre: fechaCierre(plano, ld, hoyISO),
    pub: ld && ld.datePosted ? fechaTexto(ld.datePosted) : null,
    req: requisitos(plano, titulo),
    texto: plano.slice(0, 40000)
  };
}
