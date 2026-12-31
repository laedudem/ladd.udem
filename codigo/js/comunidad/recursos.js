// Comunidad LAED · Recursos de profesores (solo administrador propietario).
// Lista lo que suben los profesores autorizados, con la evaluación orientativa que deja el procesador en
// recursos_eval/{id} (solo la lee el propietario: las reglas lo exigen). Desde aquí se publica, se mantiene
// restringido, se piden ajustes (con un mensaje que sí ve el profesor) o se archiva. Las notas internas y la
// evaluación nunca se escriben en el recurso, así que profesores y alumnos no pueden verlas.
import { db, F, aviso } from './comun.js';
import { protegerPropietario } from './admin.js';

const $ = (id) => document.getElementById(id);
const ESTADOS = { en_revision: 'Por revisar', subiendo: 'Procesando el archivo', publicado: 'Publicado', restringido: 'Restringido (no publicado)',
  ajustes: 'Requiere ajustes', archivado: 'Archivado', borrador: 'Borrador' };
const TIPOS = { guia: 'Guía', tutorial: 'Tutorial', plantilla: 'Plantilla', documento: 'Documento', video: 'Video', docente: 'Material docente', enlace: 'Enlace' };
const ALCANCE = { comunidad: 'Toda la comunidad', materia: 'Una materia', grupo: 'Un grupo o clase' };
const CLASE = { comunitario: 'Valor para toda la comunidad', revisar: 'Revisar: podría servir a la comunidad', especifico: 'Uso académico específico' };
const AUD = { alumno: 'Alumnos', profesor: 'Profesores', exlaed: 'ExLAED' };
let yo = null, lista = [], evals = new Map(), filtroKpi = 'en_revision', partesPor = new Map();
// Guías y procesos agrupados: el grupo aparece como una sola fila; sus partes se revisan dentro de él
const ESTRUCTURA = { capitulos: ['Tutorial por capítulos', 'Capítulo'], flujo: ['Flujo de trabajo', 'Paso'], serie: ['Serie por volúmenes', 'Volumen'], guia_completa: ['Guía completa', 'Sección'] };
const partesDe = (r) => partesPor.get(r.id) || [];
const porRevisar = (r) => r.estado === 'en_revision' || (!!r.estructura && partesDe(r).some((p) => p.estado === 'en_revision'));
const parteLista = (p) => (p.video ? V.valido(p.video) : !!(p.archivo && driveOk(p.archivo.driveId)));

protegerPropietario($('a-estado'), (user) => { yo = user; $('contenido').hidden = false; cargar(); }, () => { $('contenido').hidden = true; });

const ms = (f) => (f && f.toMillis ? f.toMillis() : f instanceof Date ? f.getTime() : 0);
const fecha = (f) => { const m = ms(f); return m ? new Date(m).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : ''; };
const kb = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB');
const miniOk = (u) => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '') || !!(window.LAEDVideo && window.LAEDVideo.miniaturaExterna(u));
const driveOk = (id) => /^[A-Za-z0-9_-]{10,80}$/.test(id || '');
const V = window.LAEDVideo;   // codigo/js/laed-video.js (videos enlazados de Drive u OneDrive)
const el = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos.filter((h) => h != null)); return e; };

async function conBitacora(accion, objetivo, detalle, cambios) {
  if (window.LAEDPruebaSoloLectura) throw Object.assign(new Error('prueba'), { code: 'prueba' });
  const id = 'acc_' + crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  const lote = F.writeBatch(db);
  lote.set(F.doc(db, 'auditoria', id), { accion, actor: yo.uid, objetivo, detalle: detalle.slice(0, 500), fecha: F.serverTimestamp() });
  cambios(lote, id);
  await lote.commit();
}

async function cargar() {
  aviso($('a-estado'), 'Cargando recursos…');
  try {
    const [rs, ev] = await Promise.all([
      F.getDocs(F.query(F.collection(db, 'recursos'), F.where('origen', '==', 'carga'))),
      F.getDocs(F.collection(db, 'recursos_eval'))
    ]);
    const todos = rs.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.estado !== 'eliminar');
    partesPor = new Map();
    todos.filter((r) => r.grupo).forEach((p) => { if (!partesPor.has(p.grupo)) partesPor.set(p.grupo, []); partesPor.get(p.grupo).push(p); });
    partesPor.forEach((l) => l.sort((a, b) => (a.parte || 0) - (b.parte || 0)));
    lista = todos.filter((r) => !r.grupo).sort((a, b) => ms(b.actualizado) - ms(a.actualizado));
    evals = new Map(ev.docs.map((d) => [d.id, d.data()]));
    aviso($('a-estado'), '');
    pintarFiltros(); pintar();
  } catch (e) {
    aviso($('a-estado'), 'No se pudieron cargar los recursos. Revisa tu conexión y que tu cuenta sea la del administrador propietario.', 'error');
  }
}

function pintarFiltros() {
  const cuenta = (k) => lista.filter((r) => (k === 'en_revision' ? porRevisar(r) : r.estado === k)).length;
  const k = [['en_revision', 'Por revisar'], ['ajustes', 'Requieren ajustes'], ['restringido', 'Restringidos'], ['publicado', 'Publicados'], ['subiendo', 'Procesando'], ['', 'Todos']];
  $('kpis').replaceChildren(...k.map(([id, t]) => {
    const b = el('button', { type: 'button' }, el('b', { textContent: id ? cuenta(id) : lista.length }), el('span', { textContent: t }));
    b.setAttribute('aria-pressed', String(filtroKpi === id));
    b.addEventListener('click', () => { filtroKpi = id; $('f-estado').value = id; pintarFiltros(); pintar(); });
    return b;
  }));
  const sel = $('f-estado'), v = filtroKpi;
  sel.replaceChildren(new Option('Todos', ''), ...Object.keys(ESTADOS).map((e) => new Option(ESTADOS[e], e)));
  sel.value = v;
}
['f-estado', 'f-clase', 'f-texto'].forEach((id) => $(id).addEventListener('input', () => { filtroKpi = $('f-estado').value; pintarFiltros(); pintar(); }));

function insignia(ev) {
  if (!ev) return el('span', { className: 'r-eval', textContent: 'Sin evaluación todavía' });
  const s = el('span', { className: 'r-eval', textContent: CLASE[ev.clase] || 'Evaluación' });
  s.dataset.clase = ev.clase || '';
  return s;
}

function pintar() {
  const est = $('f-estado').value, cl = $('f-clase').value, q = $('f-texto').value.trim().toLowerCase();
  const l = lista.filter((r) => (!est || (est === 'en_revision' ? porRevisar(r) : r.estado === est)) && (!cl || (evals.get(r.id) || {}).clase === cl)
    && (!q || [r.titulo, r.autorNombre, r.materia, r.disciplina, r.software].join(' ').toLowerCase().includes(q)));
  $('conteo').textContent = l.length + (l.length === 1 ? ' recurso' : ' recursos');
  $('lista').replaceChildren(...(l.length ? l.map(fila) : [el('li', { className: 'c-ayuda', textContent: 'No hay recursos con estos filtros.' })]));
}

function fila(r) {
  const ev = evals.get(r.id);
  const mini = el('span', { className: 'r-mini' + (miniOk(r.miniatura) ? '' : ' vacia') });
  if (miniOk(r.miniatura)) mini.append(el('img', { src: r.miniatura, alt: '', loading: 'lazy' })); else mini.textContent = (TIPOS[r.tipo] || 'R').slice(0, 2).toUpperCase();
  const ps = partesDe(r), pend = ps.filter((p) => p.estado === 'en_revision').length;
  const meta = [r.estructura ? (ESTRUCTURA[r.estructura] || [])[0] : TIPOS[r.tipo], r.autorNombre || 'Profesor', r.disciplina, r.software, r.materia ? 'Materia: ' + r.materia : '', ALCANCE[r.alcance]].filter(Boolean).join(' · ');
  const abrir = el('button', { type: 'button', className: 'c-btn', textContent: porRevisar(r) ? 'Revisar' : 'Ver y decidir' });
  abrir.addEventListener('click', () => detalle(r));
  return el('li', { className: 'a-fila r-fila' },
    mini,
    el('div', { className: 'r-dato' },
      el('div', { className: 'c-fila' }, el('strong', { textContent: r.titulo }), el('span', { className: 's-meta', textContent: ESTADOS[r.estado] || r.estado }), insignia(ev)),
      el('span', { className: 'c-ayuda', textContent: meta }),
      el('span', { className: 'c-ayuda', textContent: (r.estructura ? ps.length + (ps.length === 1 ? ' parte' : ' partes') + (pend ? ' · ' + pend + ' por revisar' : '') + ' · '
        : r.video ? 'Video enlazado en ' + V.nombre(r.video) + ' · ' : r.archivo ? r.archivo.nombre + ' · ' + kb(r.archivo.bytes) + ' · ' : '') + 'Actualizado ' + fecha(r.actualizado) })),
    el('div', { className: 'c-fila r-acc' }, abrir));
}

/* Partes de una guía agrupada, en orden, con vista previa una a la vez y ajustes por parte */
function partesGrupo(g, marco) {
  const ps = partesDe(g), E = ESTRUCTURA[g.estructura] || ESTRUCTURA.guia_completa;
  const caja = el('div', { className: 'r-previa-g' });
  const verParte = (p) => {
    const src = p.video ? V.insertar(p.video) : driveOk(p.archivo && p.archivo.driveId) ? 'https://drive.google.com/file/d/' + p.archivo.driveId + '/preview' : '';
    const fuera = p.video ? V.abrir(p.video) : (/^https:\/\/drive\.google\.com\//.test(p.enlace || '') ? p.enlace : '');
    caja.replaceChildren(el('p', { className: 'c-ayuda', textContent: E[1] + ' ' + p.parte + ': ' + p.titulo }), src ? marco(src) : el('p', { className: 'c-aviso', textContent: p.estado === 'subiendo' ? 'El archivo todavía se procesa.' : 'Esta parte no se puede mostrar dentro de la página.' }),
      fuera ? el('p', {}, el('a', { href: fuera, target: '_blank', rel: 'noopener noreferrer', textContent: 'Abrir en ' + (p.video ? V.nombre(p.video) : 'Drive') + ' ↗' })) : null,
      p.video && p.video.proveedor === 'youtube' ? el('p', { className: 'c-ayuda', textContent: 'YouTube: video declarado como propio y exclusivo para UDEM. Revisa el canal en la evaluación de la parte.' }) : null);
  };
  const ol = el('ol', { className: 'r-partes' }, ...ps.map((p) => {
    const ev = evals.get(p.id);
    const ver = el('button', { type: 'button', className: 'c-btn sec', textContent: 'Vista previa' }); ver.addEventListener('click', () => verParte(p));
    const aj = el('button', { type: 'button', className: 'c-btn sec', textContent: 'Pedir ajustes' }); aj.addEventListener('click', () => ajustesParte(g, p, aj));
    return el('li', {},
      el('span', { className: 'r-n', textContent: String(p.parte) }),
      el('div', { className: 'r-dato' },
        el('strong', { textContent: p.titulo }),
        el('span', { className: 'c-ayuda', textContent: [p.video ? 'Video · ' + V.nombre(p.video) : 'Documento' + (p.archivo ? ' · ' + p.archivo.nombre : ''), ESTADOS[p.estado] || p.estado, parteLista(p) ? '' : 'aún no disponible'].filter(Boolean).join(' · ') }),
        ev && (ev.razones || []).some((t) => /Devuelto|Canal según YouTube|OneDrive no se revisa/.test(t)) ? el('span', { className: 'c-ayuda', textContent: (ev.razones || []).filter((t) => /Devuelto|Canal según YouTube|OneDrive no se revisa/.test(t)).join(' ') }) : null),
      el('div', { className: 'c-fila' }, ver, p.estado !== 'ajustes' ? aj : null));
  }));
  if (ps.length) verParte(ps.find((p) => p.estado === 'en_revision') || ps[0]);
  return el('div', {}, el('h3', { className: 'r-sub', textContent: ps.length + ' ' + (ps.length === 1 ? 'parte' : 'partes') + ' en orden' }), ol, caja,
    el('p', { className: 'c-ayuda', textContent: 'Publicar la guía publica también sus partes listas (las que siguen procesándose o esperan ajustes quedan fuera hasta la siguiente revisión). Archivar o restringir la guía retira sus partes de la comunidad.' }));
}

async function ajustesParte(g, p, b) {
  const msj = $('dt-mensaje'), texto = (msj && msj.value.trim()) || '';
  const m = document.querySelector('#dt-cuerpo .c-aviso[role=status]');
  if (!texto || /[<>{}\\]/.test(texto)) { if (m) { m.hidden = false; m.dataset.tipo = 'error'; m.textContent = 'Escribe en «Mensaje para el profesor» qué debe ajustar en «' + p.titulo + '» (sin < > { } ni \\).'; } return; }
  b.disabled = true;
  try {
    await conBitacora('editar_recurso', 'recursos/' + p.id, 'Ajustes en la parte ' + p.parte + ' de «' + g.titulo + '»: ' + texto, (lote, id) =>
      lote.update(F.doc(db, 'recursos', p.id), { estado: 'ajustes', audiencia: p.audiencia, mensaje: texto, actualizado: F.serverTimestamp(), ultimaAccion: id }));
    $('detalle').close(); await cargar(); aviso($('a-estado'), 'Pediste ajustes en «' + p.titulo + '».', 'ok');
  } catch (e) { b.disabled = false; if (m) { m.hidden = false; m.dataset.tipo = 'error'; m.textContent = e && e.code === 'prueba' ? 'En la vista de prueba no se guardan cambios.' : 'No se pudo guardar. Inténtalo otra vez.'; } }
}

/* Decisión sobre una guía completa: Firestore limita las expresiones evaluadas por petición, así que las partes se
   escriben en lotes de hasta 5 documentos, cada uno con su entrada de bitácora. */
async function decidirGrupo(g, accion, estado, audiencia, mensaje, notas, decision) {
  const ps = partesDe(g);
  const partes = estado === 'publicado' ? ps.filter((p) => ['en_revision', 'restringido', 'archivado', 'publicado'].includes(p.estado) && parteLista(p))
    : (estado === 'restringido' || estado === 'archivado') ? ps.filter((p) => p.estado === 'publicado') : [];
  if (estado === 'publicado' && !partes.length) throw Object.assign(new Error('sin partes'), { code: 'sin-partes' });
  const nuevoParte = estado === 'publicado' ? 'publicado' : 'restringido';
  await conBitacora(accion, 'recursos/' + g.id, (ESTADOS[estado] || 'Notas') + ': guía «' + g.titulo + '»' + (partes.length ? ' con ' + partes.length + ' partes' : ''), (lote, id) => {
    lote.update(F.doc(db, 'recursos', g.id), { estado, audiencia, mensaje: estado === 'ajustes' ? mensaje : '', actualizado: F.serverTimestamp(), ultimaAccion: id });
    if (evals.has(g.id)) lote.update(F.doc(db, 'recursos_eval', g.id), { decision, notas, revisado: F.serverTimestamp(), revisadoPor: yo.uid, ultimaAccion: id });
    partes.slice(0, 2).forEach((p) => lote.update(F.doc(db, 'recursos', p.id), { estado: nuevoParte, audiencia, mensaje: '', actualizado: F.serverTimestamp(), ultimaAccion: id }));
  });
  for (let i = 2; i < partes.length; i += 5) {
    const grupo = partes.slice(i, i + 5);
    await conBitacora(accion, 'recursos/' + g.id, (ESTADOS[estado] || '') + ': partes ' + (i + 1) + '–' + (i + grupo.length) + ' de «' + g.titulo + '»', (lote, id) =>
      grupo.forEach((p) => lote.update(F.doc(db, 'recursos', p.id), { estado: nuevoParte, audiencia, mensaje: '', actualizado: F.serverTimestamp(), ultimaAccion: id })));
  }
}

function detalle(r) {
  const ev = evals.get(r.id) || null, d = $('detalle'), c = $('dt-cuerpo');
  const cerrar = el('button', { type: 'button', className: 'a-x', textContent: '×' }); cerrar.setAttribute('aria-label', 'Cerrar');
  cerrar.addEventListener('click', () => d.close());
  const marco = (src) => el('div', { className: 'r-previa' }, Object.assign(document.createElement('iframe'), { src, title: 'Vista previa de ' + r.titulo, loading: 'lazy', allow: 'autoplay; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin' }));
  const vSrc = r.video ? V.insertar(r.video) : '', vAbrir = r.video ? V.abrir(r.video) : '';
  const previa = r.estructura ? partesGrupo(r, marco) : r.video
    ? el('div', {}, vSrc ? marco(vSrc) : el('p', { className: 'c-aviso', textContent: 'Este enlace de ' + V.nombre(r.video) + ' no se puede mostrar dentro de la página; se publicará con el botón «Abrir».' }),
        vAbrir ? el('p', {}, el('a', { href: vAbrir, target: '_blank', rel: 'noopener noreferrer', textContent: 'Abrir el video en ' + V.nombre(r.video) + ' ↗' })) : null,
        r.video.proveedor === 'youtube' ? el('p', { className: 'c-ayuda', textContent: 'YouTube: el profesor declaró que el video es de su autoría, exclusivo para UDEM y sin distribución externa. Revisa en la evaluación el canal que reporta YouTube y que el video esté «No listado».' })
        : r.video.proveedor !== 'drive' ? el('p', { className: 'c-ayuda', textContent: 'OneDrive no se puede revisar automáticamente: confirma aquí que el video se ve sin pedir permisos (prueba también en una ventana privada).' }) : null)
    : driveOk(r.archivo && r.archivo.driveId)
      ? marco('https://drive.google.com/file/d/' + r.archivo.driveId + '/preview')
      : el('p', { className: 'c-aviso', textContent: r.estado === 'subiendo' ? 'El archivo todavía se está procesando. Vuelve en unos minutos.' : 'Este recurso no tiene archivo en la carpeta.' });
  const evalBox = el('section', { className: 'r-evalbox' }, el('h3', { textContent: 'Evaluación (solo administración)' }));
  if (ev) {
    evalBox.append(insignia(ev), el('dl', { className: 'r-puntos' }, ...[['Utilidad', ev.utilidad], ['Relevancia', ev.relevancia], ['Aplicabilidad', ev.aplicabilidad], ['Alcance', ev.alcance]].map(([t, v]) =>
      el('div', {}, el('dt', { textContent: t }), el('dd', {}, el('meter', { min: 0, max: 3, value: v || 0, title: (v || 0) + ' de 3' }), el('span', { textContent: (v || 0) + ' / 3' }))))),
      el('ul', { className: 'r-razones' }, ...(ev.razones || []).map((t) => el('li', { textContent: t }))),
      ev.reemplazo ? el('p', { className: 'c-ayuda', textContent: 'El profesor reemplazó el archivo; la evaluación es del archivo nuevo.' }) : null);
  } else evalBox.append(el('p', { className: 'c-ayuda', textContent: r.video ? 'La evaluación aparece en unos minutos, cuando el procesador revisa el enlace.' : 'La evaluación aparece cuando el procesador recibe el archivo.' }));
  const aud = el('fieldset', { className: 'r-aud' }, el('legend', { textContent: 'Quién lo verá al publicarse' }),
    ...Object.keys(AUD).map((k) => { const i = el('input', { type: 'checkbox', name: 'aud', value: k, checked: (r.audiencia || []).includes(k) }); return el('label', {}, i, ' ' + AUD[k]); }));
  const msj = el('textarea', { id: 'dt-mensaje', rows: 2, maxLength: 500, value: r.mensaje || '' });
  const notas = el('textarea', { id: 'dt-notas', rows: 3, maxLength: 1000, value: (ev && ev.notas) || '' });
  const m = el('p', { className: 'c-aviso', hidden: true }); m.setAttribute('role', 'status');
  const boton = (t, accion, estado, clase) => { const b = el('button', { type: 'button', className: 'c-btn' + (clase ? ' ' + clase : ''), textContent: t }); b.addEventListener('click', () => decidir(r, accion, estado, { aud, msj, notas, m, b })); return b; };
  c.replaceChildren(cerrar,
    el('h2', { id: 'dt-titulo', textContent: r.titulo }),
    el('p', { className: 'c-ayuda', textContent: [r.estructura ? (ESTRUCTURA[r.estructura] || [])[0] : TIPOS[r.tipo], r.autorNombre || 'Profesor', r.disciplina, r.software, r.semestre ? r.semestre + '.º semestre' : '', r.materia ? 'Materia: ' + r.materia : '', 'Propuesto para: ' + (ALCANCE[r.alcance] || '—')].filter(Boolean).join(' · ') }),
    r.resumen ? el('p', { textContent: r.resumen }) : null,
    previa,
    !r.video && r.enlace && /^https:\/\/drive\.google\.com\//.test(r.enlace) ? el('p', {}, el('a', { href: r.enlace, target: '_blank', rel: 'noopener noreferrer', textContent: 'Abrir el archivo en Drive ↗' })) : null,
    evalBox, aud,
    el('div', { className: 'c-campo' }, el('label', { htmlFor: 'dt-mensaje', textContent: 'Mensaje para el profesor (lo verá si pides ajustes)' }), msj),
    el('div', { className: 'c-campo' }, el('label', { htmlFor: 'dt-notas', textContent: 'Notas internas (solo administración)' }), notas),
    el('div', { className: 'c-fila' }, boton('Publicar', 'publicar_recurso', 'publicado'), boton('Mantener restringido', 'editar_recurso', 'restringido', 'sec'),
      boton('Pedir ajustes', 'editar_recurso', 'ajustes', 'sec'), boton('Archivar', 'archivar_recurso', 'archivado', 'sec'), boton('Guardar notas', 'evaluar_recurso', null, 'sec')),
    m);
  d.showModal();
}

async function decidir(r, accion, estado, ui) {
  const audiencia = [...ui.aud.querySelectorAll('input:checked')].map((i) => i.value);
  const mensaje = ui.msj.value.trim(), notas = ui.notas.value.trim();
  const fallo = (t) => { ui.m.hidden = false; ui.m.dataset.tipo = 'error'; ui.m.textContent = t; };
  if (/[<>{}\\]/.test(mensaje + notas)) return fallo('Los textos no pueden llevar < > { } ni \\.');
  if (estado === 'publicado' && !audiencia.length) return fallo('Elige quién lo verá antes de publicarlo.');
  if (estado === 'publicado' && !r.estructura && !(r.video ? V.valido(r.video) : (r.archivo && driveOk(r.archivo.driveId)))) return fallo(r.video ? 'El enlace del video no es válido.' : 'El archivo todavía no está en la carpeta; espera a que termine de procesarse.');
  if (estado === 'ajustes' && !mensaje) return fallo('Escribe al profesor qué necesita ajustar.');
  const decision = { publicado: 'publicar', restringido: 'restringir', ajustes: 'ajustes', archivado: 'archivar' }[estado] || ((evals.get(r.id) || {}).decision || 'pendiente');
  ui.b.disabled = true;
  try {
    if (r.estructura && estado) await decidirGrupo(r, accion, estado, audiencia.length ? audiencia : r.audiencia, mensaje, notas, decision);
    else await conBitacora(accion, 'recursos/' + r.id, (estado ? (ESTADOS[estado] + ': ') : 'Notas de evaluación: ') + r.titulo, (lote, id) => {
      if (estado) lote.update(F.doc(db, 'recursos', r.id), { estado, audiencia: audiencia.length ? audiencia : r.audiencia, mensaje: estado === 'ajustes' ? mensaje : '', actualizado: F.serverTimestamp(), ultimaAccion: id });
      if (evals.has(r.id)) lote.update(F.doc(db, 'recursos_eval', r.id), { decision, notas, revisado: F.serverTimestamp(), revisadoPor: yo.uid, ultimaAccion: id });
    });
    $('detalle').close();
    await cargar();
    aviso($('a-estado'), estado ? '«' + r.titulo + '»: ' + ESTADOS[estado].toLowerCase() + '.' : 'Notas guardadas.', 'ok');
  } catch (e) {
    ui.b.disabled = false;
    console.error('Recursos · decisión no guardada', e && e.code, e && e.message);
    fallo(e && e.code === 'prueba' ? 'En la vista de prueba no se guardan cambios.'
      : e && e.code === 'sin-partes' ? 'La guía no tiene partes listas para publicar: espera a que terminen de procesarse o pide ajustes.'
      : e && e.code === 'permission-denied' ? 'Las reglas de la base de datos rechazaron el cambio (' + (r.video ? 'video' : (r.archivo && r.archivo.mime) || 'sin archivo') + '). Avísale al soporte técnico con este mensaje.'
      : 'No se pudo guardar la decisión. Revisa tu conexión e inténtalo otra vez.');
  }
}
