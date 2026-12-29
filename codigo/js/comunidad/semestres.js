// Comunidad LAED · Responsable de prácticas por semestre (solo administrador propietario).
// Semestres PR27 (Primavera 2027) y OT27 (Otoño 2027); no hay Verano: en verano sigue en curso el de primavera.
// periodos/{id}: nombre, responsable (uid o ''), ultimaAsignacion.
// periodos/{id}/asignaciones/{aid}: cada asignación con la hora del servidor; el historial solo crece.
// sistema/periodo_practicas: semestre en curso. Los registros nuevos de los alumnos nacen en él y los
// registros abiertos de semestres anteriores los atiende su responsable (sin cambiar de semestre).
// Puede ser responsable un profesor sin permisos de administración o el propio propietario; nunca un colaborador.
import { db, F, aviso } from './comun.js';
import { protegerPropietario } from './admin.js';

const $ = (id) => document.getElementById(id);
let yo = null, periodos = [], anteriores = [], asignaciones = [], profesores = [], actual = null;

protegerPropietario($('a-estado'), (user) => { yo = user; $('contenido').hidden = false; cargar(); }, () => { $('contenido').hidden = true; });

/* ── Códigos de semestre ── */
const ID_OK = /^(PR|OT)\d{2}$/;
const nombreDe = (id) => (id.startsWith('PR') ? 'Primavera 20' : 'Otoño 20') + id.slice(2);
const orden = (id) => parseInt(id.slice(2), 10) * 2 + (id.startsWith('OT') ? 1 : 0);
const deOrden = (n) => (n % 2 ? 'OT' : 'PR') + String(Math.floor(n / 2)).padStart(2, '0');
// Por la fecha: enero a julio → primavera (el verano cierra la primavera); agosto a diciembre → otoño.
function porFecha(d = new Date()) { return (d.getMonth() >= 7 ? 'OT' : 'PR') + String(d.getFullYear() % 100).padStart(2, '0'); }
// Formato anterior: 2027-1 → PR27, 2027-2 → OT27, 2027-V (verano) → PR27.
const convertirId = (viejo) => { const [a, t] = viejo.split('-'); return (t === '2' ? 'OT' : 'PR') + a.slice(2); };

async function conBitacora(accion, objetivo, detalle, cambios) {
  if (window.LAEDPruebaSoloLectura) throw Object.assign(new Error('prueba'), { code: 'prueba' });
  const id = 'acc_' + crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  const lote = F.writeBatch(db);
  lote.set(F.doc(db, 'auditoria', id), { accion, actor: yo.uid, objetivo, detalle: detalle.slice(0, 500), fecha: F.serverTimestamp() });
  await cambios(lote, id);
  await lote.commit();
}
const idAsignacion = () => 'as' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
const falla = (err) => err && err.code === 'prueba' ? 'Vista de prueba: no se guardó nada.'
  : err && /permission/.test(err.code || '') ? 'Firestore rechazó el cambio. Revisa que el profesor siga activo y no sea colaborador de administración, y vuelve a intentarlo.'
  : 'No se pudo guardar. Revisa tu conexión.';
const nombreProf = (uid) => uid ? (profesores.find((p) => p.uid === uid) || { nombre: 'Cuenta ' + String(uid).slice(0, 6) }).nombre : 'Sin responsable';
const fecha = (f) => { const d = f && f.toDate ? f.toDate() : typeof f === 'number' ? new Date(f) : null; return d ? d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };

async function cargar() {
  aviso($('a-estado'), 'Cargando…');
  try {
    const [per, act, mie, pad] = await Promise.all([
      F.getDocs(F.collection(db, 'periodos')),
      F.getDoc(F.doc(db, 'sistema', 'periodo_practicas')),
      F.getDocs(F.query(F.collection(db, 'miembros'), F.where('rol', '==', 'profesor'))),
      F.getDocs(F.query(F.collection(db, 'padron'), F.where('rol', '==', 'profesor')))
    ]);
    const nombres = new Map(pad.docs.map((d) => [d.id.toUpperCase(), d.data().nombre]));
    profesores = mie.docs.map((d) => ({ uid: d.id, ...d.data(), nombre: nombres.get(String(d.data().clave || '').toUpperCase()) || 'Nómina ' + d.data().clave }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const todos = per.docs.map((d) => ({ id: d.id, ...d.data() }));
    periodos = todos.filter((p) => ID_OK.test(p.id)).sort((a, b) => orden(b.id) - orden(a.id));
    anteriores = todos.filter((p) => !ID_OK.test(p.id) && !p.migradoA);
    actual = act.exists() ? act.data().id : null;
    const hs = await Promise.all(periodos.map((p) => F.getDocs(F.collection(db, 'periodos', p.id, 'asignaciones'))
      .then((s) => s.docs.map((d) => ({ aid: d.id, periodo: p.id, ...d.data() })))));
    asignaciones = hs.flat();
    pintar();
    if (anteriores.length) aviso($('a-estado'), 'Hay semestres con el formato anterior: conviértelos al final de esta página para que sus responsables vuelvan a ver los registros.', 'error');
    else if (!actual) aviso($('a-estado'), 'Todavía no hay semestre en curso: elige uno para que los alumnos puedan registrar sus prácticas.', 'error');
    else if (!ID_OK.test(actual)) aviso($('a-estado'), 'El semestre en curso tiene el formato anterior. Conviértelo al final de esta página.', 'error');
    else aviso($('a-estado'), `Semestre en curso: ${nombreDe(actual)} (${actual}). Responsable: ${nombreProf((periodos.find((p) => p.id === actual) || {}).responsable)}.`, 'ok');
  } catch (e) { aviso($('a-estado'), 'No se pudo cargar la información. Revisa tu conexión.', 'error'); }
}

// Semestres para elegir: los que existen más el actual por fecha y los dos siguientes.
function opcionesSemestre() {
  const base = orden(ID_OK.test(actual || '') ? actual : porFecha());
  const ids = new Set(periodos.map((p) => p.id));
  [base - 1, base, base + 1, base + 2].forEach((n) => ids.add(deOrden(n)));
  return [...ids].sort((a, b) => orden(b) - orden(a));
}
const elegibles = () => profesores.filter((p) => p.admin !== 'auxiliar' && ['activa', 'invitada'].includes(p.estado));

function estadoAsignacion(a) {
  const p = periodos.find((x) => x.id === a.periodo) || {};
  if (p.ultimaAsignacion !== a.aid || !a.uid) return 'finalizada';
  if (!actual || !ID_OK.test(actual)) return 'programada';
  return a.periodo === actual ? 'activa' : orden(a.periodo) > orden(actual) ? 'programada' : 'finalizada';
}
const ETQ = { activa: 'Activa', programada: 'Programada', finalizada: 'Finalizada' };

function pintar() {
  // Semestre en curso
  const ids = opcionesSemestre();
  $('curso').replaceChildren(...ids.map((id) => new Option(`${nombreDe(id)} (${id})${id === actual ? ' · en curso' : ''}`, id)));
  $('curso').value = ID_OK.test(actual || '') ? actual : porFecha();
  // Asignar
  const semSel = $('as-sem').value;
  $('as-sem').replaceChildren(...ids.map((id) => {
    const p = periodos.find((x) => x.id === id);
    return new Option(`${nombreDe(id)} (${id})${p && p.responsable ? ' · ' + nombreProf(p.responsable) : ''}`, id);
  }));
  $('as-sem').value = semSel && ids.includes(semSel) ? semSel : $('curso').value;
  $('as-prof').replaceChildren(new Option('Sin responsable', ''), ...elegibles().map((p) =>
    new Option(p.nombre + (p.admin === 'principal' ? ' (tú)' : '') + (p.estado === 'invitada' ? ' · aún no crea su contraseña' : ''), p.uid)));
  const pSel = periodos.find((x) => x.id === $('as-sem').value);
  $('as-prof').value = pSel ? pSel.responsable || '' : '';
  // Tabla
  const completo = $('ver-historial').checked;
  const filas = asignaciones
    .filter((a) => completo || ((periodos.find((x) => x.id === a.periodo) || {}).ultimaAsignacion === a.aid && a.uid))
    .sort((a, b) => orden(b.periodo) - orden(a.periodo) || (b.asignado?.toMillis?.() || 0) - (a.asignado?.toMillis?.() || 0));
  const cab = document.createElement('thead'); const tr0 = document.createElement('tr');
  ['Semestre', 'Profesor responsable', 'Estado de asignación'].forEach((t) => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = t; tr0.append(th); });
  cab.append(tr0);
  const body = document.createElement('tbody');
  if (!filas.length) {
    const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 3; td.className = 'c-ayuda';
    td.textContent = 'Todavía no hay responsables asignados.'; tr.append(td); body.append(tr);
  }
  filas.forEach((a) => {
    const tr = document.createElement('tr'); const e = estadoAsignacion(a);
    const t1 = document.createElement('td'); t1.textContent = `${nombreDe(a.periodo)} (${a.periodo})`;
    const t2 = document.createElement('td'); t2.textContent = a.uid ? nombreProf(a.uid) : 'Se quitó al responsable';
    const sub = document.createElement('span'); sub.className = 'a-sub';
    sub.textContent = [a.asignado ? 'Asignado el ' + fecha(a.asignado) : '', a.origen || ''].filter(Boolean).join(' · ');
    if (completo && sub.textContent) t2.append(sub);
    const t3 = document.createElement('td'); const b = document.createElement('span'); b.className = 'a-est'; b.dataset.e = e; b.textContent = ETQ[e]; t3.append(b);
    tr.append(t1, t2, t3); body.append(tr);
  });
  $('tabla').replaceChildren(cab, body);
  pintarAnteriores();
}

$('as-sem').addEventListener('change', () => { const p = periodos.find((x) => x.id === $('as-sem').value); $('as-prof').value = p ? p.responsable || '' : ''; });
$('ver-historial').addEventListener('change', pintar);

// Crea el semestre si no existe (sin responsable), dentro del mismo lote.
function crearSiFalta(lote, id, accion) {
  if (periodos.some((p) => p.id === id)) return;
  lote.set(F.doc(db, 'periodos', id), { nombre: nombreDe(id), responsable: '', ultimaAsignacion: '', actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: accion });
}

$('f-asignar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('a-asignar'), id = $('as-sem').value, uid = $('as-prof').value;
  const p = periodos.find((x) => x.id === id), antes = p ? p.responsable || '' : '';
  if (!ID_OK.test(id)) { aviso(msg, 'Elige un semestre.', 'error'); return; }
  if (uid === antes) { aviso(msg, uid ? `${nombreProf(uid)} ya es responsable de ${nombreDe(id)}.` : 'Ese semestre ya está sin responsable.', 'info'); return; }
  if (antes && !confirm(`${nombreDe(id)}: ${nombreProf(antes)} deja de ser responsable y ${uid ? nombreProf(uid) + ' lo será' : 'queda sin responsable'}. Los registros no cambian; quien sale deja de verlos. ¿Continuar?`)) return;
  $('as-btn').disabled = true;
  try {
    const aid = idAsignacion();
    const crear = !p;
    await conBitacora(crear ? 'crear_periodo' : 'asignar_responsables', 'periodos/' + id,
      `${nombreDe(id)} (${id}): responsable ${uid ? nombreProf(uid) : 'ninguno'}${antes ? ' (antes ' + nombreProf(antes) + ')' : ''}.`, (lote, acc) => {
        const datos = { nombre: nombreDe(id), responsable: uid, ultimaAsignacion: aid, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: acc };
        if (crear) lote.set(F.doc(db, 'periodos', id), datos); else lote.update(F.doc(db, 'periodos', id), datos);
        lote.set(F.doc(db, 'periodos', id, 'asignaciones', aid), { uid, anterior: antes, asignado: F.serverTimestamp(), asignadoPor: yo.uid });
      });
    aviso(msg, uid ? `${nombreProf(uid)} es responsable de prácticas de ${nombreDe(id)}.` : `${nombreDe(id)} quedó sin responsable.`, 'ok');
    cargar();
  } catch (err) { aviso(msg, falla(err), 'error'); } finally { $('as-btn').disabled = false; }
});

$('curso-btn').addEventListener('click', async () => {
  const msg = $('a-curso'), id = $('curso').value;
  if (id === actual) { aviso(msg, `${nombreDe(id)} ya está en curso.`, 'info'); return; }
  if (!confirm(`Marcar ${nombreDe(id)} (${id}) como semestre en curso. Los registros nuevos nacerán en este semestre y su responsable atenderá también los registros abiertos de semestres anteriores. ¿Continuar?`)) return;
  try {
    await conBitacora('periodo_actual', 'sistema/periodo_practicas', `Semestre en curso: ${nombreDe(id)} (${id}).`, (lote, acc) => {
      crearSiFalta(lote, id, acc);
      lote.set(F.doc(db, 'sistema', 'periodo_practicas'), { id, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: acc });
    });
    aviso(msg, `${nombreDe(id)} está en curso.`, 'ok'); cargar();
  } catch (err) { aviso(msg, falla(err), 'error'); }
});

/* ── Conversión de semestres del formato anterior (2027-1 → PR27) ── */
function pintarAnteriores() {
  $('anteriores').hidden = !anteriores.length;
  $('lista-ant').replaceChildren(...anteriores.map((p) => {
    const nuevo = convertirId(p.id), existe = periodos.find((x) => x.id === nuevo);
    const resp = (p.responsables || []).find((u) => elegibles().some((e) => e.uid === u)) || '';
    const li = document.createElement('li'); li.className = 'a-fila';
    const n = document.createElement('span'); n.className = 's-nombre'; n.textContent = `${p.nombre || p.id} (${p.id}) → ${nombreDe(nuevo)} (${nuevo})`;
    const m = document.createElement('p'); m.className = 's-msg';
    m.textContent = existe ? `${nuevo} ya existe: se conserva su responsable (${nombreProf(existe.responsable)}) y solo se mueven los registros.`
      : `Responsable: ${resp ? nombreProf(resp) : 'ninguno elegible'}${(p.responsables || []).length > 1 ? ' (antes había varios; ahora es uno por semestre)' : ''}.`;
    const msg = document.createElement('p'); msg.className = 'c-aviso'; msg.hidden = true;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'c-btn'; b.textContent = 'Convertir a ' + nuevo;
    b.addEventListener('click', () => convertir(p, nuevo, existe ? null : resp, msg, b));
    const c = document.createElement('div'); c.className = 'c-fila'; c.append(b);
    li.append(n, m, c, msg); return li;
  }));
}

async function convertir(p, nuevo, resp, msg, btn) {
  if (!confirm(`Convertir ${p.id} en ${nuevo}. Sus registros de prácticas pasan a ${nuevo} con su historial. No se puede deshacer. ¿Continuar?`)) return;
  btn.disabled = true;
  try {
    const regs = await F.getDocs(F.query(F.collection(db, 'practicas'), F.where('periodo', '==', p.id)));
    if (regs.docs.length > 440) { aviso(msg, `Este semestre tiene ${regs.docs.length} registros; la conversión en un paso admite hasta 440. Pide ayuda para hacerla por partes.`, 'error'); btn.disabled = false; return; }
    const antes = (p.historial || []).map((h) => (h.responsables || []).map(nombreProf).join(', ')).filter(Boolean);
    await conBitacora('migrar_periodo', 'periodos/' + p.id, `${p.id} convertido a ${nuevo}; ${regs.docs.length} registros; responsable ${resp ? nombreProf(resp) : 'sin cambio'}.`, (lote, acc) => {
      if (resp !== null) {
        const aid = resp ? idAsignacion() : '';
        lote.set(F.doc(db, 'periodos', nuevo), { nombre: nombreDe(nuevo), responsable: resp, ultimaAsignacion: aid, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: acc });
        if (resp) lote.set(F.doc(db, 'periodos', nuevo, 'asignaciones', aid), { uid: resp, anterior: '', asignado: F.serverTimestamp(), asignadoPor: yo.uid,
          origen: ('Convertido de ' + p.id + (antes.length ? '; antes: ' + antes.join(' → ') : '')).slice(0, 120) });
      }
      lote.update(F.doc(db, 'periodos', p.id), { migradoA: nuevo, ultimaAccion: acc });
      regs.docs.forEach((d) => lote.update(d.ref, { periodo: nuevo, ultimaAccion: acc }));
      if (actual === p.id) lote.set(F.doc(db, 'sistema', 'periodo_practicas'), { id: nuevo, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: acc });
    });
    cargar();
  } catch (err) { aviso(msg, falla(err), 'error'); btn.disabled = false; }
}
