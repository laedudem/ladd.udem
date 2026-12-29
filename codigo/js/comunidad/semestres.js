// Comunidad LAED · Semestres de prácticas y profesores responsables (solo administrador propietario).
// periodos/{id}: nombre, fechas, responsables (uids) e historial de responsables (solo crece).
// sistema/periodo_practicas: semestre en curso; los registros nuevos de los alumnos quedan ligados a él.
// Cambiar responsables nunca modifica los registros: cada registro guarda su semestre desde que se crea.
import { db, F, aviso } from './comun.js';
import { protegerPropietario } from './admin.js';

const $ = (id) => document.getElementById(id);
const TIPO = { 1: 'Primavera', V: 'Verano', 2: 'Otoño' };
let yo = null, periodos = [], profesores = [], actual = null;

protegerPropietario($('a-estado'), (user) => { yo = user; $('contenido').hidden = false; $('pe-anio').value = new Date().getFullYear(); cargar(); },
  () => { $('contenido').hidden = true; });

async function conBitacora(accion, objetivo, detalle, cambios) {
  if (window.LAEDPruebaSoloLectura) throw Object.assign(new Error('prueba'), { code: 'prueba' });
  const id = 'acc_' + crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  const lote = F.writeBatch(db);
  lote.set(F.doc(db, 'auditoria', id), { accion, actor: yo.uid, objetivo, detalle: detalle.slice(0, 500), fecha: F.serverTimestamp() });
  cambios(lote, id);
  await lote.commit();
}
const falla = (err) => err && err.code === 'prueba' ? 'Vista de prueba: no se guardó nada.'
  : err && /permission/.test(err.code || '') ? 'Firestore rechazó el cambio. Revisa los datos e inténtalo de nuevo.' : 'No se pudo guardar. Revisa tu conexión.';
const nombreDe = (uid) => (profesores.find((p) => p.uid === uid) || { nombre: 'Cuenta ' + String(uid).slice(0, 6) }).nombre;
const fechaCorta = (f) => { const d = f && f.toDate ? f.toDate() : f ? new Date(f) : null; return d && !isNaN(d) ? d.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : ''; };

async function cargar() {
  aviso($('a-estado'), 'Cargando semestres…');
  try {
    const [per, act, mie, pad] = await Promise.all([
      F.getDocs(F.collection(db, 'periodos')),
      F.getDoc(F.doc(db, 'sistema', 'periodo_practicas')),
      F.getDocs(F.query(F.collection(db, 'miembros'), F.where('rol', '==', 'profesor'))),
      F.getDocs(F.query(F.collection(db, 'padron'), F.where('rol', '==', 'profesor')))
    ]);
    const nombres = new Map(pad.docs.map((d) => [d.id.toUpperCase(), d.data().nombre]));
    profesores = mie.docs.map((d) => ({ uid: d.id, ...d.data(), nombre: nombres.get(String(d.data().clave || '').toUpperCase()) || 'Clave ' + d.data().clave }))
      .filter((p) => ['activa', 'invitada'].includes(p.estado)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    periodos = per.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.inicio.localeCompare(a.inicio));
    actual = act.exists() ? act.data().id : null;
    $('pe-resp').replaceChildren(...checksProfes([], 'nuevo'));
    pintar();
    aviso($('a-estado'), actual ? 'Listo.' : 'Todavía no hay semestre en curso: crea uno y márcalo como «en curso» para que los alumnos puedan registrar sus prácticas.', actual ? 'ok' : 'error');
  } catch (e) { aviso($('a-estado'), 'No se pudieron cargar los semestres. Revisa tu conexión.', 'error'); }
}

function checksProfes(marcados, pref) {
  if (!profesores.length) { const p = document.createElement('p'); p.className = 'c-ayuda'; p.textContent = 'No hay profesores activos. Dalos de alta en Cuentas.'; return [p]; }
  return profesores.map((p) => {
    const l = document.createElement('label'); l.className = 'a-check';
    const i = document.createElement('input'); i.type = 'checkbox'; i.value = p.uid; i.checked = marcados.includes(p.uid); i.name = pref;
    const t = document.createElement('span'); t.textContent = p.nombre + (p.admin === 'principal' ? ' (tú)' : p.admin === 'auxiliar' ? ' · colaborador' : '') + (p.estado === 'invitada' ? ' · aún no crea su contraseña' : '');
    l.append(i, t); return l;
  });
}

function pintar() {
  $('actual').textContent = actual ? 'Semestre en curso: ' + ((periodos.find((p) => p.id === actual) || {}).nombre || actual) : 'Sin semestre en curso.';
  $('lista').replaceChildren(...periodos.map((p) => {
    const li = document.createElement('li'); li.className = 'a-fila';
    const cab = document.createElement('div'); cab.className = 's-cab';
    const n = document.createElement('span'); n.className = 's-nombre'; n.textContent = p.nombre;
    const e = document.createElement('span'); e.className = 's-estado'; e.dataset.estado = p.id === actual ? 'activo' : 'inactivo'; e.textContent = p.id === actual ? 'En curso' : 'Cerrado o próximo';
    cab.append(n, e);
    const m = document.createElement('div'); m.className = 's-meta'; m.textContent = `${p.id} · ${p.inicio} a ${p.fin}`;
    const r = document.createElement('p'); r.className = 's-msg';
    r.textContent = 'Responsables: ' + ((p.responsables || []).map(nombreDe).join(', ') || 'ninguno');
    // Editor de responsables
    const det = document.createElement('details'); det.className = 'a-subroles';
    const sum = document.createElement('summary'); sum.textContent = 'Cambiar responsables'; det.append(sum);
    const box = document.createElement('div'); box.className = 'a-checks'; box.append(...checksProfes(p.responsables || [], 'r-' + p.id));
    const msg = document.createElement('p'); msg.className = 'c-aviso'; msg.hidden = true;
    const g = document.createElement('button'); g.type = 'button'; g.className = 'c-btn'; g.textContent = 'Guardar responsables';
    g.addEventListener('click', () => guardarResponsables(p, [...box.querySelectorAll('input:checked')].map((i) => i.value), msg));
    det.append(box, g, msg);
    // Historial de responsables
    const hist = document.createElement('details'); hist.className = 'a-subroles';
    const hs = document.createElement('summary'); hs.textContent = `Historial de responsables (${(p.historial || []).length})`; hist.append(hs);
    const ol = document.createElement('ol'); ol.className = 'h-eventos';
    (p.historial || []).slice().reverse().forEach((h) => {
      const it = document.createElement('li');
      it.textContent = `${fechaCorta(h.fecha)} · ${(h.responsables || []).map(nombreDe).join(', ') || 'sin responsables'} (asignó ${nombreDe(h.por)})`;
      ol.append(it);
    });
    hist.append(ol);
    const acc = document.createElement('div'); acc.className = 'c-fila';
    if (p.id !== actual) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'c-btn sec'; b.textContent = 'Marcar como semestre en curso';
      b.addEventListener('click', () => marcarActual(p)); acc.append(b);
    }
    li.append(cab, m, r, acc, det, hist);
    return li;
  }));
}

async function guardarResponsables(p, uids, msg) {
  const antes = (p.responsables || []).slice().sort().join(','), ahora = uids.slice().sort().join(',');
  if (antes === ahora) { aviso(msg, 'No hay cambios.', 'info'); return; }
  if (uids.length > 12) { aviso(msg, 'Máximo 12 responsables por semestre.', 'error'); return; }
  if (!confirm(`Responsables de ${p.nombre}: ${uids.map(nombreDe).join(', ') || 'ninguno'}. Los registros de este semestre no cambian; quien salga deja de verlos y quien entre los ve con su historial. ¿Continuar?`)) return;
  try {
    await conBitacora('asignar_responsables', 'periodos/' + p.id, `Responsables de ${p.nombre}: ${uids.map(nombreDe).join(', ') || 'ninguno'}.`, (lote, id) =>
      lote.update(F.doc(db, 'periodos', p.id), { responsables: uids, historial: F.arrayUnion({ responsables: uids, por: yo.uid, fecha: F.Timestamp.now() }),
        actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    aviso(msg, 'Responsables actualizados.', 'ok'); cargar();
  } catch (err) { aviso(msg, falla(err), 'error'); }
}

async function marcarActual(p) {
  if (!confirm(`Marcar ${p.nombre} como semestre en curso. Desde ahora, los registros nuevos de los alumnos quedan en este semestre. Los anteriores no cambian. ¿Continuar?`)) return;
  try {
    await conBitacora('periodo_actual', 'sistema/periodo_practicas', `Semestre en curso: ${p.nombre}.`, (lote, id) =>
      lote.set(F.doc(db, 'sistema', 'periodo_practicas'), { id: p.id, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    cargar();
  } catch (err) { aviso($('a-estado'), falla(err), 'error'); }
}

$('f-periodo').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('a-periodo'), anio = parseInt($('pe-anio').value, 10), tipo = $('pe-tipo').value;
  const id = `${anio}-${tipo}`, nombre = `${TIPO[tipo]} ${anio}`, inicio = $('pe-inicio').value, fin = $('pe-fin').value;
  const uids = [...$('pe-resp').querySelectorAll('input:checked')].map((i) => i.value);
  if (!(anio >= 2026 && anio <= 2099)) { aviso(msg, 'Escribe un año válido.', 'error'); return; }
  if (!inicio || !fin || fin <= inicio) { aviso(msg, 'Revisa las fechas: el fin debe ser posterior al inicio.', 'error'); return; }
  if (periodos.some((p) => p.id === id)) { aviso(msg, `${nombre} ya existe. Cambia sus responsables en la lista.`, 'error'); return; }
  $('pe-btn').disabled = true;
  try {
    await conBitacora('crear_periodo', 'periodos/' + id, `Semestre ${nombre} creado. Responsables: ${uids.map(nombreDe).join(', ') || 'ninguno'}.`, (lote, aid) =>
      lote.set(F.doc(db, 'periodos', id), { nombre, inicio, fin, responsables: uids, historial: [{ responsables: uids, por: yo.uid, fecha: F.Timestamp.now() }],
        actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: aid }));
    if ($('pe-actual').checked) {
      await conBitacora('periodo_actual', 'sistema/periodo_practicas', `Semestre en curso: ${nombre}.`, (lote, aid) =>
        lote.set(F.doc(db, 'sistema', 'periodo_practicas'), { id, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: aid }));
    }
    $('f-periodo').reset(); $('pe-anio').value = anio;
    aviso(msg, `${nombre} creado.`, 'ok'); cargar();
  } catch (err) { aviso(msg, falla(err), 'error'); } finally { $('pe-btn').disabled = false; }
});
