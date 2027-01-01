// Comunidad LAED · Calendario de la Ruta de festivales (solo administrador propietario).
// Se guarda en Firestore: festivales_catalogo/f<num>, un documento por festival externo.
//   - Estados: borrador → publicado → archivado. La Ruta (festivales/) muestra solo lo publicado.
//   - Nada se borra: un festival que ya no conviene se archiva (queda la trazabilidad).
//   - Cada cambio deja su entrada en auditoria/ en el mismo lote (reglas: conBitacora).
//   - El número (num) no cambia: lo usan los favoritos y la ruta que cada persona guardó.
// Si la colección está vacía, ofrece importar el calendario base (festivales/festivales-datos.js) ya publicado.
import { db, F, aviso } from './comun.js';
import { protegerPropietario } from './admin.js';

const $ = (id) => document.getElementById(id);
const BASE = (window.LAEDFestivalesDatos && window.LAEDFestivalesDatos.festivales) || [];
// Números que ya usó el calendario base, incluidos los duplicados retirados (alias): no se reutilizan,
// porque los favoritos y la ruta guardados apuntan a ellos.
const USADOS = BASE.map((b) => b.id).concat(Object.keys((window.LAEDFestivalesDatos || {}).alias || {}).map(Number));
const SIN_SIMBOLOS = /[<>{}\\]/;
const URL_OK = /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>]*)?$/;
const ESTADO = { publicado: 'Publicado', borrador: 'Borrador', archivado: 'Archivado' };
const CONV = { open: 'Sin fecha fija', check: 'Ver convocatoria', confirmada: 'Fecha confirmada' };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
// Campos del directorio ampliado: solo se copian si el registro base los trae
const AMPLIADOS = ['tipo', 'obras', 'periodicidad', 'ultima', 'actividad', 'estreno', 'calificador', 'consultado'];
const ampliados = (b) => Object.fromEntries(AMPLIADOS.filter((k) => b[k] != null && b[k] !== '').map((k) => [k, b[k]]));
const fecha = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${+m[3]} ${MES[+m[2] - 1]} ${m[1]}` : ''; };
let yo = null, festivales = [], editando = null;
// Registros del calendario base que faltan en Firestore: la primera importación, una que se cortó a la mitad
// o las ampliaciones del directorio que llegan con el código (números 1001–4999).
// Lo archivado también cuenta como «ya está»: no se vuelve a importar.
// Los festivales que da de alta el propietario usan 5001 en adelante, para no chocar con el calendario base.
function faltantes() {
  const hay = new Set(festivales.map((x) => x.num));
  return BASE.filter((b) => !hay.has(b.id));
}

protegerPropietario($('a-estado'), (user) => { yo = user; $('contenido').hidden = false; cargar(); },
  () => { $('contenido').hidden = true; $('lista').replaceChildren(); });

async function conBitacora(accion, objetivo, detalle, cambios) {
  if (window.LAEDPruebaSoloLectura) throw Object.assign(new Error('prueba'), { code: 'prueba' });
  const id = 'acc_' + crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  const lote = F.writeBatch(db);
  lote.set(F.doc(db, 'auditoria', id), { accion, actor: yo.uid, objetivo: objetivo.slice(0, 128), detalle: detalle.slice(0, 500), fecha: F.serverTimestamp() });
  cambios(lote, id);
  await lote.commit();
}
const falla = (err) => err && err.code === 'prueba' ? 'Vista de prueba: no se guardó nada.'
  : err && /permission/.test(err.code || '') ? 'Firestore rechazó el cambio. Revisa los campos: enlaces con https://, fechas completas y, si la fecha está confirmada, el deadline y la fecha de verificación.'
  : 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.';

async function cargar() {
  aviso($('a-estado'), 'Cargando el calendario…');
  try {
    const q = await F.getDocs(F.collection(db, 'festivales_catalogo'));
    festivales = q.docs.map((d) => ({ _id: d.id, ...d.data() })).sort((a, b) => a.num - b.num);
    $('importar').hidden = faltantes().length === 0;
    $('imp-n').textContent = faltantes().length;
    pintar();
    const pub = festivales.filter((f) => f.estado === 'publicado');
    aviso($('a-estado'), festivales.length
      ? `${pub.length} publicados · ${festivales.filter((f) => f.estado === 'borrador').length} borradores · ${festivales.filter((f) => f.estado === 'archivado').length} archivados · ${pub.filter((f) => f.verificado).length} publicados con datos verificados.`
      : 'El calendario aún no está en Firestore: la Ruta muestra el calendario base.', festivales.length ? 'ok' : 'info');
  } catch (e) {
    aviso($('a-estado'), 'No se pudo cargar el calendario. Revisa tu conexión y que tu cuenta sea la del administrador propietario.', 'error');
  }
}

function pintar() {
  const f = $('filtro').value, q = $('buscar').value.trim().toLowerCase();
  const l = festivales.filter((x) => (!f || (f === 'sinverificar' ? x.estado === 'publicado' && !x.verificado : x.estado === f))
    && (!q || (x.n + ' ' + x.co + ' ' + x.ci).toLowerCase().includes(q)));
  $('lista').replaceChildren(...l.map(fila));
  $('conteo').textContent = l.length === 1 ? '1 festival' : `${l.length} festivales`;
}

function fila(x) {
  const li = document.createElement('li'); li.className = 'a-fila';
  const cab = document.createElement('div'); cab.className = 's-cab';
  const n = document.createElement('span'); n.className = 's-nombre'; n.textContent = x.n;
  const est = document.createElement('span'); est.className = 's-estado'; est.dataset.estado = x.estado; est.textContent = ESTADO[x.estado];
  cab.append(n, est);
  const meta = document.createElement('div'); meta.className = 's-meta';
  meta.textContent = [x.co, x.cat, 'Nivel ' + x.lv, CONV[x.status], fecha(x.deadline) || x.dl, x.fee, x.edicion && 'Edición ' + x.edicion,
    x.verificado ? 'Verificado el ' + fecha(x.verificado) : 'Sin verificar'].filter(Boolean).join(' · ');
  li.append(cab, meta);
  const acc = document.createElement('div'); acc.className = 'c-fila';
  const boton = (texto, clase, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'c-btn ' + clase; b.textContent = texto; b.addEventListener('click', fn); acc.append(b); };
  boton('Editar', 'sec', () => editar(x));
  if (x.estado !== 'publicado') boton('Publicar', 'sec', () => cambiarEstado(x, 'publicado'));
  if (x.estado === 'publicado') boton('Pasar a borrador', 'sec', () => cambiarEstado(x, 'borrador'));
  if (x.estado !== 'archivado') boton('Archivar', 'peligro', () => cambiarEstado(x, 'archivado'));
  li.append(acc);
  return li;
}

function leerFormulario() {
  return {
    n: $('ff-n').value.trim().replace(/\s+/g, ' '), co: $('ff-co').value.trim(), ci: $('ff-ci').value.trim(),
    cat: $('ff-cat').value, lv: $('ff-lv').value,
    tags: [...document.querySelectorAll('input[name=tag]:checked')].map((c) => c.value),
    status: $('ff-status').value, deadline: $('ff-deadline').value, dl: $('ff-dl').value.trim(), month: Number($('ff-month').value),
    fee: $('ff-fee').value.trim(), edicion: $('ff-edicion').value.trim(), st: $('ff-st').checked,
    url: $('ff-url').value.trim(), fuente: $('ff-fuente').value.trim(), verificado: $('ff-verificado').value,
    estado: $('ff-estado').value, note: $('ff-note').value.trim(),
    tipo: $('ff-tipo').value, actividad: $('ff-actividad').value,
    obras: [...document.querySelectorAll('input[name=obra]:checked')].map((c) => c.value),
    periodicidad: $('ff-periodicidad').value.trim(), ultima: $('ff-ultima').value.trim(), estreno: $('ff-estreno').value.trim(),
    calificador: $('ff-calificador').value.trim(), consultado: $('ff-consultado').value
  };
}
function validar(d) {
  const textos = [['n', 'El nombre', 2, 100], ['co', 'El país', 2, 60], ['ci', 'La ciudad', 0, 60], ['dl', 'El deadline como texto', 1, 40],
    ['fee', 'El costo', 1, 40], ['edicion', 'La edición', 0, 20], ['note', 'La nota', 0, 400],
    ['periodicidad', 'La periodicidad', 0, 40], ['ultima', 'La última edición', 0, 80], ['estreno', 'El requisito de estreno', 0, 120], ['calificador', 'La calificación', 0, 160]];
  for (const [k, nom, min, max] of textos) {
    if (d[k].length < min || d[k].length > max) return `${nom} debe tener entre ${min} y ${max} caracteres.`;
    if (SIN_SIMBOLOS.test(d[k])) return `${nom} no puede llevar < > { } ni \\.`;
  }
  if (d.url && !URL_OK.test(d.url)) return 'El sitio oficial debe empezar con https://';
  if (d.fuente && !URL_OK.test(d.fuente)) return 'La convocatoria consultada debe empezar con https://';
  if (d.status === 'confirmada' && (!d.deadline || !d.verificado)) return 'Para marcar la fecha como confirmada, escribe el deadline verificado y la fecha de verificación.';
  return '';
}

function editar(x) {
  editando = x;
  $('ff-titulo').textContent = 'Editar festival · núm. ' + x.num;
  $('ff-n').value = x.n; $('ff-co').value = x.co; $('ff-ci').value = x.ci || ''; $('ff-cat').value = x.cat; $('ff-lv').value = x.lv;
  document.querySelectorAll('input[name=tag]').forEach((c) => { c.checked = (x.tags || []).includes(c.value); });
  $('ff-status').value = x.status; $('ff-deadline').value = x.deadline || ''; $('ff-dl').value = x.dl; $('ff-month').value = String(x.month);
  $('ff-fee').value = x.fee; $('ff-edicion').value = x.edicion || ''; $('ff-st').checked = !!x.st;
  $('ff-url').value = x.url || ''; $('ff-fuente').value = x.fuente || ''; $('ff-verificado').value = x.verificado || '';
  $('ff-estado').value = x.estado; $('ff-note').value = x.note || '';
  $('ff-tipo').value = x.tipo || 'festival'; $('ff-actividad').value = x.actividad || 'activo';
  document.querySelectorAll('input[name=obra]').forEach((c) => { c.checked = (x.obras || []).includes(c.value); });
  $('ff-periodicidad').value = x.periodicidad || ''; $('ff-ultima').value = x.ultima || ''; $('ff-estreno').value = x.estreno || '';
  $('ff-calificador').value = x.calificador || ''; $('ff-consultado').value = x.consultado || '';
  $('ff-cancelar').hidden = false; $('a-fest').hidden = true;
  $('f-fest').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('ff-n').focus();
}
function limpiar() {
  editando = null; $('f-fest').reset();
  $('ff-titulo').textContent = 'Agregar festival'; $('ff-cancelar').hidden = true;
}
$('ff-cancelar').addEventListener('click', limpiar);
$('filtro').addEventListener('change', pintar);
$('buscar').addEventListener('input', pintar);

const accionPorEstado = (antes, despues) => antes === despues ? 'editar_festival' : despues === 'publicado' ? 'publicar_festival' : despues === 'archivado' ? 'archivar_festival' : 'editar_festival';

$('f-fest').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const d = leerFormulario(), msg = $('a-fest'), err = validar(d);
  if (err) { aviso(msg, err, 'error'); return; }
  const nombreRepetido = festivales.some((x) => x.n.toLowerCase() === d.n.toLowerCase() && (!editando || x.num !== editando.num));
  if (nombreRepetido) { aviso(msg, 'Ya hay un festival con ese nombre. Edítalo en la lista en lugar de duplicarlo.', 'error'); return; }
  $('ff-btn').disabled = true;
  try {
    if (editando) {
      const ruta = 'festivales_catalogo/' + editando._id;
      await conBitacora(accionPorEstado(editando.estado, d.estado), ruta, `${d.n} actualizado.`, (lote, id) =>
        lote.update(F.doc(db, ruta), { ...d, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    } else {
      const num = Math.max(5000, ...festivales.map((x) => x.num), ...USADOS) + 1;
      const ruta = 'festivales_catalogo/f' + num;
      await conBitacora('alta_festival', ruta, `${d.n} agregado al calendario (${ESTADO[d.estado].toLowerCase()}).`, (lote, id) =>
        lote.set(F.doc(db, ruta), { num, ...d, creado: F.serverTimestamp(), creadoPor: yo.uid, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    }
    aviso(msg, editando ? 'Festival actualizado.' : 'Festival guardado.', 'ok');
    limpiar(); cargar();
  } catch (e) { aviso(msg, falla(e), 'error'); } finally { $('ff-btn').disabled = false; }
});

async function cambiarEstado(x, nuevo) {
  const verbo = { publicado: 'Publicar en la Ruta', borrador: 'Pasar a borrador (deja de verse en la Ruta)', archivado: 'Archivar (deja de verse en la Ruta)' }[nuevo];
  if (!confirm(`${verbo}: ${x.n}. ¿Continuar?`)) return;
  const ruta = 'festivales_catalogo/' + x._id;
  try {
    await conBitacora(accionPorEstado(x.estado, nuevo), ruta, `${x.n}: ${ESTADO[x.estado].toLowerCase()} → ${ESTADO[nuevo].toLowerCase()}.`, (lote, id) =>
      lote.update(F.doc(db, ruta), { estado: nuevo, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    cargar();
  } catch (e) { aviso($('a-estado'), falla(e), 'error'); }
}

// Importa el calendario base tal como se ve hoy en la Ruta, ya publicado, en lotes de 25 (una entrada de bitácora por lote).
$('imp-btn').addEventListener('click', async () => {
  const msg = $('a-importar');
  const pendientes = faltantes();
  if (!pendientes.length) { aviso(msg, 'El calendario base ya está en Firestore.', 'error'); return; }
  if (!confirm(`Importar ${pendientes.length} registros del calendario base como publicados. ¿Continuar?`)) return;
  $('imp-btn').disabled = true;
  try {
    for (let i = 0; i < pendientes.length; i += 25) {
      const parte = pendientes.slice(i, i + 25);
      await conBitacora('importar_festivales', 'festivales_catalogo', `Calendario base: núm. ${parte[0].id} a ${parte[parte.length - 1].id}.`, (lote, id) => {
        parte.forEach((b) => lote.set(F.doc(db, 'festivales_catalogo', 'f' + b.id), {
          num: b.id, n: b.n, co: b.co, ci: b.ci || '', cat: b.cat, tags: b.tags || [], lv: b.lv, status: b.status, dl: b.dl, month: b.month,
          fee: b.fee, st: !!b.st, url: b.url || '', note: b.note || '', edicion: b.edicion || '', deadline: b.deadline || '', fuente: b.fuente || '',
          verificado: b.verificado || '', estado: 'publicado',
          ...ampliados(b),
          creado: F.serverTimestamp(), creadoPor: yo.uid, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
      });
      aviso(msg, `Importados ${Math.min(i + 25, pendientes.length)} de ${pendientes.length}…`);
    }
    aviso(msg, 'Calendario importado y publicado.', 'ok');
    cargar();
  } catch (e) { aviso(msg, falla(e) + ' Si se importó una parte, recarga la página: lo ya importado aparece en la lista.', 'error'); }
  finally { $('imp-btn').disabled = false; }
});
