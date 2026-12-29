// Comunidad LAED · Cuentas de profesores y colaboradores (solo administrador propietario).
// Usa lo que ya existe; no hay un sistema paralelo de cuentas:
//   - Alta: escribe padron/{clave} con origen «alta_manual» e invitar = true. El procesador crea la cuenta en
//     Firebase Authentication, la ficha miembros/{uid} con rol «profesor» (y nivel «auxiliar» si es colaborador)
//     y envía el enlace para crear contraseña. Nadie puede registrarse solo como profesor o administrador.
//   - Activar o desactivar: miembros/{uid}.estado (el procesador habilita o deshabilita la cuenta y cierra sesiones).
//   - Nivel de administración: miembros/{uid}.admin (null o «auxiliar»); nunca «principal».
//   - Datos (nombre, correo, cargo) y reenvío de invitación: padron/{clave}.
// Cada escritura va en un lote con su registro en auditoria/{id} (las reglas lo exigen).
import { db, F, aviso } from './comun.js';
import { protegerPropietario } from './admin.js';

const $ = (id) => document.getElementById(id);
const ESTADOS = { activa: 'Activa', invitada: 'Invitada: aún no crea su contraseña', suspendida: 'Desactivada', bloqueada: 'Bloqueada', baja: 'Baja' };
const NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,80}$/;
const CLAVE = /^[A-Za-z0-9]{4,12}$/;
const CORREO_UDEM = /^[^@\s]+@udem\.edu(\.mx)?$/i;
const SIN_SIMBOLOS = /[<>{}\\]/;
let yo = null, personas = [];

protegerPropietario($('a-estado'), (user) => { yo = user; $('contenido').hidden = false; cargar(); },
  () => { $('contenido').hidden = true; $('lista').replaceChildren(); });

// Escribe un cambio administrado junto con su registro en la bitácora (mismo patrón que Solicitudes).
async function conBitacora(accion, objetivo, detalle, cambios) {
  if (window.LAEDPruebaSoloLectura) throw Object.assign(new Error('prueba'), { code: 'prueba' });
  const id = 'acc_' + crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  const lote = F.writeBatch(db);
  lote.set(F.doc(db, 'auditoria', id), { accion, actor: yo.uid, objetivo, detalle: detalle.slice(0, 500), fecha: F.serverTimestamp() });
  cambios(lote, id);
  await lote.commit();
}

async function cargar() {
  aviso($('a-estado'), 'Cargando cuentas…');
  try {
    const [pad, mie] = await Promise.all([
      F.getDocs(F.query(F.collection(db, 'padron'), F.where('rol', '==', 'profesor'))),
      F.getDocs(F.query(F.collection(db, 'miembros'), F.where('rol', '==', 'profesor')))
    ]);
    const fichas = new Map();
    mie.docs.forEach((d) => { const x = d.data(); if (x.clave) fichas.set(String(x.clave).toUpperCase(), { uid: d.id, ...x }); });
    personas = pad.docs.map((d) => ({ clave: d.id, padron: d.data(), ficha: fichas.get(d.id.toUpperCase()) || null }));
    // Fichas de profesor sin registro en el padrón (por ejemplo, cuentas creadas antes): también se muestran.
    const conPadron = new Set(personas.map((p) => p.clave.toUpperCase()));
    fichas.forEach((f, clave) => { if (!conPadron.has(clave)) personas.push({ clave, padron: null, ficha: f }); });
    personas.sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'));
    pintar();
    aviso($('a-estado'), 'Lista actualizada.', 'ok');
  } catch (e) {
    aviso($('a-estado'), 'No se pudo cargar la lista. Revisa tu conexión y que tu cuenta sea la del administrador propietario.', 'error');
  }
}
const nombre = (p) => (p.padron && p.padron.nombre) || 'Sin nombre en el padrón';

function pintar() {
  const items = personas.map(fila);
  $('lista').replaceChildren(...items);
  $('conteo').textContent = personas.length === 1 ? '1 cuenta' : `${personas.length} cuentas`;
}

function boton(texto, fn, clase = 'sec') {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'c-btn ' + clase; b.textContent = texto;
  b.addEventListener('click', fn); return b;
}

// Todo dato escrito por personas se pinta con textContent, nunca como HTML.
function fila(p) {
  const li = document.createElement('li'); li.className = 'a-fila';
  const f = p.ficha, pd = p.padron || {};
  const propio = f && f.uid === yo.uid;
  const cab = document.createElement('div'); cab.className = 's-cab';
  const n = document.createElement('span'); n.className = 's-nombre'; n.textContent = nombre(p);
  const est = document.createElement('span'); est.className = 's-estado';
  const estado = f ? f.estado : pd.estado === 'baja' ? 'baja' : 'pendiente';
  est.dataset.estado = estado;
  est.textContent = f ? (ESTADOS[f.estado] || f.estado) : pd.estado === 'baja' ? 'Baja' : pd.invitar ? 'Alta registrada: la invitación sale en máximo 5 minutos' : 'Sin cuenta todavía';
  cab.append(n, est);
  const meta = document.createElement('div'); meta.className = 's-meta';
  meta.textContent = ['Clave ' + p.clave, pd.correo || '', pd.cargo || '', pd.origen === 'alta_manual' ? 'Alta desde el panel' : pd.origen === 'carga' ? 'Padrón' : ''].filter(Boolean).join(' · ');
  const tipo = document.createElement('div');
  tipo.className = 'c-fila';
  const t = document.createElement('span'); t.className = f && f.admin ? 'a-nivel' : 's-meta';
  t.textContent = f && f.admin === 'principal' ? 'Administrador propietario' : f && f.admin === 'auxiliar' ? 'Colaborador de administración' : 'Profesor';
  tipo.append(t);
  li.append(cab, meta, tipo);
  if (propio || (f && f.admin === 'principal')) {
    const nota = document.createElement('p'); nota.className = 'c-ayuda'; nota.textContent = 'Es tu cuenta: tu rol y tu estado solo se cambian desde la consola de Firebase.';
    li.append(nota); return li;
  }
  const acc = document.createElement('div'); acc.className = 'c-fila';
  if (f) {
    if (['activa', 'invitada'].includes(f.estado)) acc.append(boton('Desactivar cuenta', () => cambiarFicha(p, { estado: 'suspendida' }, 'suspender', 'Cuenta desactivada desde el panel.'), 'peligro'));
    if (['suspendida', 'bloqueada'].includes(f.estado)) acc.append(boton('Activar cuenta', () => cambiarFicha(p, { estado: 'activa' }, 'reactivar', 'Cuenta activada desde el panel.')));
    if (f.admin === 'auxiliar') acc.append(boton('Quitar permisos de administración', () => cambiarFicha(p, { admin: null }, 'cambiar_admin', 'Colaborador → profesor.')));
    else acc.append(boton('Hacer colaborador de administración', () => cambiarFicha(p, { admin: 'auxiliar' }, 'cambiar_admin', 'Profesor → colaborador de administración (auxiliar).')));
  }
  if (p.padron && pd.estado === 'activo' && (!f || f.estado === 'invitada')) acc.append(boton('Reenviar invitación', () => reenviar(p)));
  if (p.padron) acc.append(boton('Editar datos', () => { ed.hidden = !ed.hidden; }));
  if (p.padron && !f && pd.estado === 'activo') acc.append(boton('Cancelar alta', () => darBajaPadron(p), 'peligro'));
  const msg = document.createElement('p'); msg.className = 'c-aviso'; msg.hidden = true; msg.setAttribute('role', 'status');
  const ed = editor(p, msg);
  li.append(acc, ed, msg);
  return li;
}

function editor(p, msg) {
  const box = document.createElement('div'); box.className = 'a-edit'; box.hidden = true;
  const campo = (etq, valor, max, tipo = 'text') => {
    const c = document.createElement('div'); c.className = 'c-campo';
    const id = 'ed-' + p.clave + '-' + etq.replace(/\W+/g, '');
    const l = document.createElement('label'); l.htmlFor = id; l.textContent = etq;
    const i = document.createElement('input'); i.id = id; i.type = tipo; i.maxLength = max; i.value = valor || ''; i.autocomplete = 'off';
    c.append(l, i); box.append(c); return i;
  };
  const pd = p.padron || {};
  const n = campo('Nombre completo', pd.nombre, 80), c = campo('Correo institucional', pd.correo, 120, 'email'), g = campo('Cargo o área', pd.cargo, 80);
  const fila = document.createElement('div'); fila.className = 'c-fila';
  fila.append(boton('Guardar cambios', async () => {
    const datos = { nombre: n.value.trim().replace(/\s+/g, ' '), correo: c.value.trim().toLowerCase(), cargo: g.value.trim() };
    const e = validar({ ...datos, clave: p.clave }, true);
    if (e) { aviso(msg, e, 'error'); return; }
    if (datos.correo !== pd.correo && await correoOcupado(datos.correo, p.clave)) { aviso(msg, 'Ese correo ya está registrado para otra persona del padrón.', 'error'); return; }
    try {
      await conBitacora('editar_cuenta', 'padron/' + p.clave, 'Datos actualizados desde el panel' + (datos.correo !== pd.correo ? ' (correo nuevo: se reinvita).' : '.'), (lote, id) =>
        lote.update(F.doc(db, 'padron', p.clave), { ...datos, actualizado: F.serverTimestamp(), ultimaAccion: id }));
      aviso(msg, datos.correo !== pd.correo ? 'Guardado. Como cambió el correo, el procesador actualizará la cuenta y enviará una invitación al correo nuevo.' : 'Guardado.', 'ok');
      cargar();
    } catch (err) { aviso(msg, falla(err), 'error'); }
  }));
  box.append(fila);
  return box;
}

function falla(err) {
  if (err && err.code === 'prueba') return 'Vista de prueba: no se guardó nada.';
  return err && /permission/.test(err.code || '') ? 'Firestore rechazó el cambio: revisa los datos o que tu sesión siga activa.' : 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.';
}

async function cambiarFicha(p, cambios, accion, detalle) {
  const f = p.ficha;
  if (!confirm(`${detalle} ${nombre(p)}. ¿Continuar?`)) return;
  try {
    await conBitacora(accion, 'miembros/' + f.uid, detalle, (lote, id) =>
      lote.update(F.doc(db, 'miembros', f.uid), { ...cambios, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    aviso($('a-estado'), cambios.estado ? 'Listo. El procesador ' + (cambios.estado === 'activa' ? 'habilitará' : 'deshabilitará y cerrará las sesiones de') + ' la cuenta en máximo 5 minutos.' : 'Permisos actualizados.', 'ok');
    cargar();
  } catch (err) { aviso($('a-estado'), falla(err), 'error'); }
}

async function reenviar(p) {
  try {
    await conBitacora('invitar_cuenta', 'padron/' + p.clave, 'Reenvío de invitación pedido desde el panel.', (lote, id) =>
      lote.update(F.doc(db, 'padron', p.clave), { invitar: true, actualizado: F.serverTimestamp(), ultimaAccion: id }));
    aviso($('a-estado'), 'Listo. La invitación sale en el siguiente ciclo del procesador (máximo 5 minutos).', 'ok');
    cargar();
  } catch (err) { aviso($('a-estado'), falla(err), 'error'); }
}

async function darBajaPadron(p) {
  if (!confirm(`Cancelar el alta de ${nombre(p)}. No se creará su cuenta. ¿Continuar?`)) return;
  try {
    await conBitacora('dar_baja', 'padron/' + p.clave, 'Alta cancelada desde el panel antes de crear la cuenta.', (lote, id) =>
      lote.update(F.doc(db, 'padron', p.clave), { estado: 'baja', invitar: false, actualizado: F.serverTimestamp(), ultimaAccion: id }));
    cargar();
  } catch (err) { aviso($('a-estado'), falla(err), 'error'); }
}

function validar(d, edicion) {
  if (!edicion && !CLAVE.test(d.clave)) return 'La clave debe tener de 4 a 12 letras o números, sin espacios.';
  if (!NOMBRE.test(d.nombre)) return 'Escribe el nombre completo (solo letras).';
  if (!CORREO_UDEM.test(d.correo) || d.correo.length > 120) return 'Usa un correo institucional @udem.edu o @udem.edu.mx.';
  if (d.cargo.length > 80 || SIN_SIMBOLOS.test(d.cargo)) return 'El cargo no puede llevar < > { } ni pasar de 80 caracteres.';
  return '';
}

async function correoOcupado(correo, salvo) {
  const q = await F.getDocs(F.query(F.collection(db, 'padron'), F.where('correo', '==', correo)));
  return q.docs.some((d) => d.id !== salvo);
}

$('f-alta').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('al-btn'), msg = $('a-alta');
  const colaborador = $('al-tipo').value === 'colaborador';
  const d = { clave: $('al-clave').value.trim().toUpperCase(), nombre: $('al-nombre').value.trim().replace(/\s+/g, ' '),
    correo: $('al-correo').value.trim().toLowerCase(), cargo: $('al-cargo').value.trim() };
  const err = validar(d, false);
  if (err) { aviso(msg, err, 'error'); return; }
  btn.disabled = true;
  try {
    // Sin duplicados: ni la clave ni el correo pueden estar ya en el padrón.
    const existe = await F.getDoc(F.doc(db, 'padron', d.clave));
    if (existe.exists()) { aviso(msg, 'Esa clave ya está en el padrón. Búscala en la lista para editarla o reactivarla.', 'error'); return; }
    if (await correoOcupado(d.correo, null)) { aviso(msg, 'Ese correo ya está registrado en el padrón con otra clave.', 'error'); return; }
    if (!confirm(`Dar de alta a ${d.nombre} (${d.correo}) como ${colaborador ? 'colaborador de administración' : 'profesor'} y enviarle la invitación. ¿Continuar?`)) return;
    await conBitacora('alta_cuenta', 'padron/' + d.clave, `Alta directa como ${colaborador ? 'colaborador de administración (profesor + auxiliar)' : 'profesor'}.`, (lote, id) =>
      lote.set(F.doc(db, 'padron', d.clave), { clave: d.clave, nombre: d.nombre, rol: 'profesor', correo: d.correo, cargo: d.cargo,
        estado: 'activo', origen: 'alta_manual', invitar: true, nivel: colaborador ? 'auxiliar' : null, altaPor: yo.uid,
        actualizado: F.serverTimestamp(), ultimaAccion: id }));
    $('f-alta').reset();
    aviso(msg, `Alta registrada. En máximo 5 minutos el procesador crea la cuenta y envía a ${d.correo} el enlace para crear su contraseña.`, 'ok');
    cargar();
  } catch (ex) { aviso(msg, falla(ex), 'error'); } finally { btn.disabled = false; }
});
$('recargar').addEventListener('click', cargar);
