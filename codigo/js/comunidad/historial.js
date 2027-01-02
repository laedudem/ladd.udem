// Comunidad LAED · historial de aprobaciones (Fase 3)
// Solo lectura. Los registros de aprobaciones/ los escribe el procesador al crear cada cuenta y las reglas
// impiden crearlos, cambiarlos o borrarlos desde cualquier página. Aquí se combinan con:
//   - miembros/{uid}  → estado y rol actuales de la cuenta
//   - auditoria       → todos los cambios posteriores (rol, correo, suspensión, baja), con quién y cuándo
import { db, F, aviso } from './comun.js';
import { protegerAdmin } from './admin.js';

const $ = (id) => document.getElementById(id);
const LIMITE = 500;
const ROLES = { alumno: 'Alumno', exlaed: 'ExLAED', profesor: 'Profesor' };
const ESTADOS = { activa: 'Activa', invitada: 'Invitada', suspendida: 'Suspendida', bloqueada: 'Bloqueada', baja: 'Baja' };
const ORIGENES = {
  padron_solicitud: 'Pidió acceso y coincidió con el padrón',
  solicitud_aprobada: 'Pidió acceso y la administración la aprobó',
  invitacion_padron: 'Invitación desde el padrón',
  alta_principal: 'Alta directa del administrador propietario'
};
const ACCIONES = {
  aprobar_solicitud: 'Solicitud aprobada', revisar_solicitud: 'Enviada a revisión', rechazar_solicitud: 'Solicitud rechazada',
  bloquear_solicitud: 'Correo bloqueado', cerrar_solicitud: 'Solicitud cerrada: la cuenta ya estaba activa', relacionar_solicitud: 'Solicitud con cuenta activa relacionada', reabrir_solicitud: 'Cierre automático deshecho', pedir_informacion: 'Se pidió más información', crear_cuenta: 'Cuenta creada e invitación enviada',
  reactivar: 'Cuenta activada o reactivada', suspender: 'Cuenta deshabilitada y sesiones cerradas', bloquear: 'Cuenta bloqueada',
  dar_baja: 'Baja', cambiar_rol: 'Cambio de rol o de correo', cambiar_admin: 'Cambio de permisos de administración',
  cargar_padron: 'Alta o cambio en el padrón', reconstruir_historial: 'Registro del historial reconstruido',
  alta_cuenta: 'Alta directa desde el panel', editar_cuenta: 'Datos de la cuenta actualizados', invitar_cuenta: 'Invitación para crear contraseña',
  publicar_recurso: 'Material publicado', editar_recurso: 'Material editado', archivar_recurso: 'Material archivado',
  publicar_aviso: 'Aviso publicado', editar_aviso: 'Aviso editado', moderar_proyecto: 'Proyecto revisado', consultar_contactos: 'Consulta de contactos',
  alta_contacto_estudio: 'Contacto de estudio agregado', editar_contacto_estudio: 'Contacto de estudio actualizado', desactivar_contacto_estudio: 'Contacto de estudio desactivado',
  editar_academia: 'Academia creada o actualizada', asignar_academias: 'Academias y liderazgo de un profesor',
  crear_periodo: 'Semestre creado', asignar_responsables: 'Responsable de prácticas asignado', periodo_actual: 'Semestre en curso',
  asignar_periodo: 'Registro anterior ligado a un semestre', migrar_periodo: 'Semestre convertido a PR/OT',
  restaurar_respaldo: 'Restauración desde el respaldo administrativo', cargar_catalogo: 'Catálogo actualizado automáticamente',
  alta_festival: 'Festival agregado al calendario', editar_festival: 'Festival del calendario editado', publicar_festival: 'Festival publicado en el calendario',
  archivar_festival: 'Festival archivado', importar_festivales: 'Calendario base de festivales importado'
};
// Grupos para filtrar la actividad administrativa.
const GRUPOS = {
  'Cuentas y accesos': ['aprobar_solicitud', 'revisar_solicitud', 'rechazar_solicitud', 'bloquear_solicitud', 'cerrar_solicitud', 'relacionar_solicitud', 'reabrir_solicitud', 'pedir_informacion', 'crear_cuenta', 'reactivar', 'suspender',
    'bloquear', 'dar_baja', 'cambiar_rol', 'cambiar_admin', 'cargar_padron', 'alta_cuenta', 'editar_cuenta', 'invitar_cuenta'],
  'Semestres y responsables de prácticas': ['crear_periodo', 'asignar_responsables', 'periodo_actual', 'asignar_periodo', 'migrar_periodo'],
  'Respaldo y catálogos': ['restaurar_respaldo', 'cargar_catalogo'],
  'Academias y subroles': ['editar_academia', 'asignar_academias'],
  'Contactos de estudios': ['alta_contacto_estudio', 'editar_contacto_estudio', 'desactivar_contacto_estudio', 'consultar_contactos'],
  'Materiales, avisos y proyectos': ['publicar_recurso', 'editar_recurso', 'archivar_recurso', 'publicar_aviso', 'editar_aviso', 'moderar_proyecto'],
  'Calendario de festivales': ['alta_festival', 'editar_festival', 'publicar_festival', 'archivar_festival', 'importar_festivales']
};

let registros = [], fichas = new Map(), nombres = new Map();

protegerAdmin($('a-estado'), (user) => { miUid = user && user.uid; $('filtros').hidden = false; $('actividad').hidden = false; cargar(); },
  () => { registros = []; $('lista').replaceChildren(); $('filtros').hidden = true; $('actividad').hidden = true; $('conteo').textContent = ''; });

$('recargar').addEventListener('click', () => cargar());
$('filtros').addEventListener('submit', (e) => e.preventDefault());
['f-texto', 'f-rol', 'f-estado'].forEach((id) => $(id).addEventListener('input', pintar));

const fecha = (v) => {
  try { const d = v && v.toDate ? v.toDate() : v; return d ? d.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : ''; }
  catch (e) { return ''; }
};
let miUid = null;
const quien = (actor) => actor === 'procesador' ? 'Procesador (automático)' : actor === 'respaldo' ? 'Restauración del respaldo' : /-github$/.test(actor || '') ? 'Actualización automática (GitHub)' : actor && actor === miUid ? 'ti'
  : nombres.get(actor) || (actor ? 'Administración (cuenta ' + String(actor).slice(0, 6) + '…)' : '');

async function cargar() {
  aviso($('a-estado'), 'Cargando…');
  try {
    const [apr, mie] = await Promise.all([
      F.getDocs(F.query(F.collection(db, 'aprobaciones'), F.orderBy('aprobado', 'desc'), F.limit(LIMITE))),
      F.getDocs(F.query(F.collection(db, 'miembros'), F.limit(2000)))
    ]);
    registros = apr.docs.map((d) => ({ id: d.id, ...d.data() }));
    fichas = new Map(mie.docs.map((d) => [d.id, d.data()]));
    // Nombres para la trazabilidad: cada persona de la administración también tiene su registro de aprobación.
    nombres = new Map(registros.map((r) => [r.uid, r.nombre]));
    aviso($('a-estado'), registros.length ? '' : 'Todavía no hay aprobaciones registradas.', 'ok');
    pintar();
  } catch (e) {
    aviso($('a-estado'), 'No se pudo cargar el historial. Vuelve a intentarlo.', 'error');
  }
}

function pintar() {
  const texto = $('f-texto').value.trim().toLowerCase(), rol = $('f-rol').value, estado = $('f-estado').value;
  const visibles = registros.filter((r) => {
    const actual = fichas.get(r.uid);
    if (rol && r.rol !== rol) return false;
    if (estado && (!actual || actual.estado !== estado)) return false;
    return !texto || [r.nombre, r.correo, r.clave].some((v) => String(v || '').toLowerCase().includes(texto));
  });
  $('lista').replaceChildren(...visibles.map(tarjeta));
  const total = registros.length === LIMITE ? `las ${LIMITE} más recientes` : `${registros.length}`;
  $('conteo').textContent = registros.length
    ? `${visibles.length === 1 ? '1 aprobación' : visibles.length + ' aprobaciones'} de ${total}.` : '';
}

// Todo se muestra con textContent: nombres y correos los escribió una persona.
function tarjeta(r) {
  const li = $('tpl').content.firstElementChild.cloneNode(true), actual = fichas.get(r.uid);
  const q = (c) => li.querySelector(c);
  q('.s-nombre').textContent = r.nombre || '';
  const est = q('.s-estado');
  est.textContent = actual ? ESTADOS[actual.estado] || actual.estado : 'Sin ficha';
  est.dataset.estado = actual ? actual.estado : 'sin';
  // El correo solo se parte justo antes de la arroba si no cabe completo.
  const [local, dominio] = String(r.correo || '').split('@');
  q('.h-correo').replaceChildren(local || '', ...(dominio ? [document.createElement('wbr'), '@' + dominio] : []));
  q('.h-cuenta').textContent = `${r.rol === 'profesor' ? 'Nómina' : 'Matrícula'} ${r.clave || '—'} · id ${String(r.uid).slice(0, 8)}…`;
  q('.h-cuenta').title = r.uid;
  let rolTxt = ROLES[r.rol] || r.rol || '';
  if (actual && actual.rol && actual.rol !== r.rol) rolTxt += ` (hoy: ${ROLES[actual.rol] || actual.rol})`;
  q('.h-rol').textContent = rolTxt;
  q('.h-fecha').textContent = fecha(r.aprobado);
  q('.h-admin').textContent = r.aprobadoPorNombre || quien(r.aprobadoPor);
  q('.h-origen').textContent = (ORIGENES[r.origen] || r.origen || '') + (r.reconstruido ? ' · registro reconstruido' : '');
  const det = q('.h-traza');
  det.addEventListener('toggle', () => { if (det.open && !det.dataset.cargado) traza(r, q('.h-eventos'), det); });
  return li;
}

async function traza(r, ol, det) {
  det.dataset.cargado = '1';
  ol.replaceChildren(evento('Cargando…'));
  const objetivos = ['miembros/' + r.uid, 'padron/' + r.clave];
  if (r.solicitud) objetivos.push('solicitudes/' + r.solicitud);
  try {
    const s = await F.getDocs(F.query(F.collection(db, 'auditoria'), F.where('objetivo', 'in', objetivos)));
    const ev = s.docs.map((d) => d.data())
      .sort((a, b) => (a.fecha?.toMillis?.() || 0) - (b.fecha?.toMillis?.() || 0));
    ol.replaceChildren(...(ev.length ? ev.map((e) => evento(
      [fecha(e.fecha), ACCIONES[e.accion] || e.accion, 'por ' + quien(e.actor)].filter(Boolean).join(' · '), e.detalle))
      : [evento('Sin movimientos registrados.')]));
  } catch (e) {
    delete det.dataset.cargado;
    ol.replaceChildren(evento('No se pudo cargar la trazabilidad. Cierra y vuelve a abrir para reintentar.'));
  }
}

function evento(linea, detalle) {
  const li = document.createElement('li'), p = document.createElement('span');
  p.className = 'h-ev'; p.textContent = linea; li.append(p);
  if (detalle) { const d = document.createElement('span'); d.className = 'h-det'; d.textContent = detalle; li.append(d); }
  return li;
}

/* ── Actividad administrativa (bitácora completa, solo lectura) ── */
const ACT_LIMITE = 300;
let actividad = [];
$('act-tipo').append(...Object.keys(GRUPOS).map((g) => new Option(g, g)));
$('act-cargar').addEventListener('click', cargarActividad);
$('act-tipo').addEventListener('change', () => { if (actividad.length) pintarActividad(); });
async function cargarActividad() {
  $('act-conteo').textContent = 'Cargando…';
  try {
    const s = await F.getDocs(F.query(F.collection(db, 'auditoria'), F.orderBy('fecha', 'desc'), F.limit(ACT_LIMITE)));
    actividad = s.docs.map((d) => d.data());
    pintarActividad();
  } catch (e) { $('act-conteo').textContent = 'No se pudo cargar la actividad. Vuelve a intentarlo.'; }
}
function pintarActividad() {
  const g = $('act-tipo').value, l = actividad.filter((e) => !g || GRUPOS[g].includes(e.accion));
  $('act-lista').replaceChildren(...(l.length ? l.map((e) => evento([fecha(e.fecha), ACCIONES[e.accion] || e.accion, 'por ' + quien(e.actor)].filter(Boolean).join(' · '),
    [e.detalle, e.objetivo].filter(Boolean).join(' · '))) : [evento('Sin actividad de este tipo.')]));
  $('act-conteo').textContent = `${l.length} de ${actividad.length === ACT_LIMITE ? 'los ' + ACT_LIMITE + ' más recientes' : actividad.length}`;
}
