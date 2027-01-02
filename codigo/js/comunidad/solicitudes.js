// Comunidad LAED · módulo mínimo de Solicitudes (Fase 3)
// Solo para la administración (principal y auxiliar). Lista las solicitudes que el procesador no pudo
// aprobar solas (estado «pendiente», «en_revision» o «info_solicitada») y permite aprobar, rechazar o bloquear.
// Las que ya resolvió una cuenta activa de la misma persona las pasa el procesador a «cuenta_activa» y dejan de aparecer aquí.
// Cada decisión se escribe en un solo lote junto con su registro en auditoria/{id}: las reglas lo exigen.
// Al aprobar, el procesador crea la cuenta y manda la invitación en su siguiente ciclo (máximo 5 minutos).
import { db, F, aviso } from './comun.js';
import { protegerAdmin } from './admin.js';

const $ = (id) => document.getElementById(id);
const ESTADOS = ['pendiente', 'en_revision', 'info_solicitada'];
const TIPOS = { alumno: 'Alumno', exlaed: 'ExLAED', profesor: 'Profesor' };
const ACCIONES = {
  aprobar: { estado: 'aprobada', bitacora: 'aprobar_solicitud', confirma: 'Se creará la cuenta y se enviará la invitación a' },
  rechazar: { estado: 'rechazada', bitacora: 'rechazar_solicitud', confirma: 'Se rechazará la solicitud de' },
  bloquear: { estado: 'bloqueada', bitacora: 'bloquear_solicitud', confirma: 'Se bloqueará el correo de' }
};
let yo = null;

protegerAdmin($('a-estado'),
  (user) => { yo = user; $('barra').hidden = false; cargar(); },
  () => { yo = null; $('lista').replaceChildren(); $('barra').hidden = true; });
$('recargar').addEventListener('click', () => cargar());

function fecha(ts) {
  try { return ts.toDate().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; }
}

async function cargar() {
  aviso($('a-estado'), 'Cargando…');
  try {
    // Sin orderBy para no requerir un índice compuesto; se ordena aquí.
    const q = F.query(F.collection(db, 'solicitudes'), F.where('estado', 'in', ESTADOS));
    const snap = await F.getDocs(q);
    const docs = snap.docs.sort((a, b) => (a.data().creado?.toMillis?.() || 0) - (b.data().creado?.toMillis?.() || 0));
    $('lista').replaceChildren(...docs.map(tarjeta));
    $('conteo').textContent = docs.length === 1 ? '1 solicitud por revisar' : `${docs.length} solicitudes por revisar`;
    aviso($('a-estado'), docs.length ? '' : 'No hay solicitudes por revisar.', 'ok');
  } catch (e) {
    aviso($('a-estado'), 'No se pudo cargar la lista. Vuelve a intentarlo.', 'error');
  }
}

// Todo el contenido de la solicitud lo escribió un visitante: se muestra con textContent, nunca como HTML.
function tarjeta(doc) {
  const d = doc.data(), li = $('tpl').content.firstElementChild.cloneNode(true);
  li.querySelector('.s-nombre').textContent = d.nombre || '';
  li.querySelector('.s-estado').textContent = d.estado;
  li.querySelector('.s-meta').textContent = [TIPOS[d.tipo] || d.tipo, (d.tipo === 'profesor' ? 'Nómina ' : 'Matrícula ') + d.clave, d.correo, fecha(d.creado)].filter(Boolean).join(' · ');
  // Aviso del procesador: ya hay una cuenta activa que coincide solo en parte (clave, correo o rol). Decide la administración.
  if (d.coincidencia && d.coincidenciaDetalle) { const av = li.querySelector('.s-aviso'); av.textContent = d.coincidenciaDetalle; av.hidden = false; }
  const msg = li.querySelector('.s-msg'); msg.textContent = d.mensaje || 'Sin mensaje.'; if (!d.mensaje) msg.classList.add('s-vacio');
  if (d.notaInterna) li.querySelector('.s-nota').value = d.notaInterna;
  const rol = li.querySelector('.s-rol'); rol.value = TIPOS[d.tipo] ? d.tipo : 'alumno';
  const idNota = 'n-' + doc.id.slice(0, 12), idRol = 'r-' + doc.id.slice(0, 12);
  li.querySelector('.s-nota').id = idNota; li.querySelector('.s-nota').previousElementSibling.htmlFor = idNota;
  rol.id = idRol; rol.previousElementSibling.htmlFor = idRol;
  li.querySelectorAll('[data-accion]').forEach((b) => b.addEventListener('click', () => decidir(doc, b.dataset.accion, li)));
  return li;
}

async function decidir(doc, accion, li) {
  const d = doc.data(), a = ACCIONES[accion];
  const nota = li.querySelector('.s-nota').value.trim(), rol = li.querySelector('.s-rol').value;
  if (nota && (nota.length > 500 || /[<>{}\\]/.test(nota))) { alert('La nota no puede pasar de 500 caracteres ni llevar los signos < > { } \\.'); return; }
  if (!confirm(`${a.confirma} ${d.nombre} (${d.correo})${accion === 'aprobar' ? ' como ' + TIPOS[rol] : ''}. ¿Continuar?`)) return;
  // Vista de prueba (Administración auxiliar simulada): se recorre el flujo, pero nada se guarda en Firestore.
  if (window.LAEDPruebaSoloLectura) {
    aviso($('a-estado'), `Vista de prueba: aquí una cuenta de administración ${accion === 'aprobar' ? 'aprobaría' : 'registraría la decisión sobre'} la solicitud de ${d.nombre}. No se guardó nada.`, 'ok');
    return;
  }
  li.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  const id = 'acc_' + crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  const lote = F.writeBatch(db);
  lote.set(F.doc(db, 'auditoria', id), {
    accion: a.bitacora, actor: yo.uid, objetivo: 'solicitudes/' + doc.id,
    detalle: accion === 'aprobar' ? 'Rol asignado: ' + rol : '', fecha: F.serverTimestamp()
  });
  const cambio = { estado: a.estado, revisadoPor: yo.uid, revisado: F.serverTimestamp(), ultimaAccion: id };
  if (accion === 'aprobar') cambio.rolAsignado = rol;
  if (nota) cambio.notaInterna = nota;
  lote.update(doc.ref, cambio);
  try {
    await lote.commit();
    li.remove();
    const n = $('lista').children.length;
    $('conteo').textContent = n === 1 ? '1 solicitud por revisar' : `${n} solicitudes por revisar`;
    aviso($('a-estado'), accion === 'aprobar'
      ? `Solicitud aprobada. La invitación saldrá en el siguiente ciclo del procesador (máximo 5 minutos).`
      : 'Decisión guardada y registrada en la bitácora.', 'ok');
  } catch (e) {
    li.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    aviso($('a-estado'), 'No se pudo guardar la decisión. Puede que otra persona ya la haya revisado; actualiza la lista.', 'error');
  }
}
