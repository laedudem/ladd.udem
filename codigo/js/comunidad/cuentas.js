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
let yo = null, personas = [], academias = [], perfiles = new Map(), periodos = [], enCurso = null;
// Academias iniciales que propuso la coordinación (29/12/2026). Se pueden agregar, renombrar o desactivar desde aquí.
const INICIALES = ['Fundamentos', 'Animación 2D', 'Animación 3D', 'Personajes', 'Escenarios', 'VFX', 'Videojuegos', 'Integración Profesional', 'Tronco', 'Programas Externos / Cine'];
const idAcademia = (n) => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const nombreAcademia = (id) => (academias.find((a) => a.id === id) || { nombre: id }).nombre;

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
    const [pad, mie, aca, pers, per, sis] = await Promise.all([
      F.getDocs(F.query(F.collection(db, 'padron'), F.where('rol', '==', 'profesor'))),
      F.getDocs(F.query(F.collection(db, 'miembros'), F.where('rol', '==', 'profesor'))),
      F.getDocs(F.collection(db, 'academias')),
      F.getDocs(F.collection(db, 'perfiles_docentes')),
      F.getDocs(F.collection(db, 'periodos')),
      F.getDoc(F.doc(db, 'sistema', 'periodo_practicas')).catch(() => null)
    ]);
    academias = aca.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99) || a.nombre.localeCompare(b.nombre, 'es'));
    perfiles = new Map(pers.docs.map((d) => [d.id, d.data()]));
    periodos = per.docs.map((d) => ({ id: d.id, ...d.data() }));
    enCurso = sis && sis.exists() ? sis.data().id : null;
    pintarAcademias();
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
  const fa = $('filtro-academia').value;
  const items = personas.filter((p) => !fa || (p.ficha && ((perfiles.get(p.ficha.uid) || {}).academias || []).includes(fa))).map(fila);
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
  meta.textContent = ['Nómina ' + p.clave, pd.correo || '', pd.cargo || '', pd.origen === 'alta_manual' ? 'Alta desde el panel' : pd.origen === 'carga' ? 'Padrón' : ''].filter(Boolean).join(' · ');
  const tipo = document.createElement('div');
  tipo.className = 'c-fila';
  const t = document.createElement('span'); t.className = f && f.admin ? 'a-nivel' : 's-meta';
  t.textContent = f && f.admin === 'principal' ? 'Administrador propietario' : f && f.admin === 'auxiliar' ? 'Colaborador de administración' : 'Profesor';
  tipo.append(t);
  // Subroles académicos y responsabilidades de prácticas por semestre
  const pf = f ? perfiles.get(f.uid) || { academias: [], lider: [] } : null;
  if (pf) (pf.academias || []).forEach((a) => {
    const e = document.createElement('span'); e.className = 's-meta'; e.textContent = nombreAcademia(a) + ((pf.lider || []).includes(a) ? ' · líder' : '');
    tipo.append(e);
  });
  // Solo la responsabilidad del semestre en curso (el historial completo está en «Responsable de prácticas»).
  if (f) periodos.filter((x) => x.id === enCurso && x.responsable === f.uid).forEach((x) => {
    const e = document.createElement('span'); e.className = 'a-nivel'; e.textContent = 'Prácticas · ' + x.nombre; tipo.append(e);
  });
  li.append(cab, meta, tipo);
  if (f && academias.length) li.append(editorAcademias(p, f, pf));
  if (f && pf && (f.rol || p.rol) === 'profesor') li.append(editorCarga(p, f, pf));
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
  if (!edicion && !CLAVE.test(d.clave)) return 'El número de nómina debe tener de 4 a 12 letras o números, sin espacios.';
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
    if (existe.exists()) { aviso(msg, 'Ese número de nómina ya está en el padrón. Búscalo en la lista para editarlo o reactivarlo.', 'error'); return; }
    if (await correoOcupado(d.correo, null)) { aviso(msg, 'Ese correo ya está registrado en el padrón con otro número de nómina o matrícula.', 'error'); return; }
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

/* ── Academias ───────────────────────────────────────────── */
function pintarAcademias() {
  const ul = $('academias');
  ul.replaceChildren(...academias.map((a) => {
    const li = document.createElement('li'); li.className = 'a-fila a-academia';
    const n = document.createElement('span'); n.className = 's-nombre'; n.textContent = a.nombre;
    const miembros = [...perfiles.values()].filter((x) => (x.academias || []).includes(a.id)).length;
    const lideres = personas.filter((p) => p.ficha && ((perfiles.get(p.ficha.uid) || {}).lider || []).includes(a.id)).map(nombre);
    const m = document.createElement('span'); m.className = 's-meta';
    m.textContent = `${miembros} profesor${miembros === 1 ? '' : 'es'} · ${lideres.length ? 'Líder: ' + lideres.join(', ') : 'Sin líder'}${a.activa ? '' : ' · inactiva'}`;
    const b = boton(a.activa ? 'Desactivar' : 'Activar', () => guardarAcademia(a.id, a.nombre, !a.activa, a.orden), a.activa ? 'sec' : 'sec');
    const r = boton('Renombrar', () => {
      const nuevo = prompt('Nuevo nombre de la academia', a.nombre);
      if (nuevo && nuevo.trim() && nuevo.trim() !== a.nombre) guardarAcademia(a.id, nuevo.trim(), a.activa, a.orden);
    });
    const c = document.createElement('div'); c.className = 'c-fila'; c.append(r, b);
    li.append(n, m, c); return li;
  }));
  $('ac-iniciales').hidden = academias.length > 0;
  const sel = $('filtro-academia'), v = sel.value;
  sel.replaceChildren(new Option('Todas las academias', ''), ...academias.map((a) => new Option(a.nombre, a.id)));
  sel.value = v;
}
async function guardarAcademia(id, nombreA, activa, orden) {
  const msg = $('a-academias');
  if (nombreA.length < 2 || nombreA.length > 60 || SIN_SIMBOLOS.test(nombreA)) { aviso(msg, 'El nombre debe tener de 2 a 60 caracteres, sin < > { }.', 'error'); return false; }
  try {
    await conBitacora('editar_academia', 'academias/' + id, `Academia «${nombreA}» ${activa ? 'activa' : 'inactiva'}.`, (lote, aid) =>
      lote.set(F.doc(db, 'academias', id), { nombre: nombreA, activa, orden, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: aid }));
    aviso(msg, 'Academia guardada.', 'ok'); cargar(); return true;
  } catch (err) { aviso(msg, falla(err), 'error'); return false; }
}
$('f-academia').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = $('ac-nombre').value.trim(), id = idAcademia(n);
  if (!id || id.length < 2) { aviso($('a-academias'), 'Escribe el nombre de la academia.', 'error'); return; }
  if (academias.some((a) => a.id === id)) { aviso($('a-academias'), 'Esa academia ya existe.', 'error'); return; }
  guardarAcademia(id, n, true, academias.length + 1).then((ok) => { if (ok) $('ac-nombre').value = ''; });
});
$('ac-iniciales').addEventListener('click', async () => {
  if (!confirm('Crear las 10 academias iniciales: ' + INICIALES.join(', ') + '. ¿Continuar?')) return;
  for (let i = 0; i < INICIALES.length; i++) {
    if (!academias.some((a) => a.id === idAcademia(INICIALES[i]))) {
      try {
        await conBitacora('editar_academia', 'academias/' + idAcademia(INICIALES[i]), `Academia «${INICIALES[i]}» creada.`, (lote, aid) =>
          lote.set(F.doc(db, 'academias', idAcademia(INICIALES[i])), { nombre: INICIALES[i], activa: true, orden: i + 1, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: aid }));
      } catch (err) { aviso($('a-academias'), falla(err), 'error'); return; }
    }
  }
  aviso($('a-academias'), 'Academias creadas.', 'ok'); cargar();
});
$('filtro-academia').addEventListener('change', pintar);

/* Academias y liderazgo de un profesor (perfiles_docentes/{uid}) */
/* Carga de recursos en Guías y herramientas: solo los profesores que autorice el propietario.
   Autorizar no da otros permisos: el profesor administra únicamente sus recursos y todo pasa por revisión. */
function editorCarga(p, f, pf) {
  const det = document.createElement('details'); det.className = 'a-subroles';
  const sum = document.createElement('summary'); sum.textContent = 'Recursos en Guías y herramientas' + (pf.subir ? ' · autorizado' : ''); det.append(sum);
  const l = document.createElement('label'); l.className = 'a-check';
  const i = document.createElement('input'); i.type = 'checkbox'; i.checked = pf.subir === true;
  l.append(i, ' Puede subir, editar y eliminar sus propios recursos (la coordinación revisa cada uno antes de publicarlo)');
  const msg = document.createElement('p'); msg.className = 'c-aviso'; msg.hidden = true;
  const g = boton('Guardar autorización', async () => {
    try {
      await conBitacora('autorizar_carga', 'perfiles_docentes/' + f.uid, `${nombre(p)}: ${i.checked ? 'autorizado' : 'sin autorización'} para cargar recursos en Guías.`, (lote, id) =>
        lote.set(F.doc(db, 'perfiles_docentes', f.uid), { academias: pf.academias || [], lider: pf.lider || [], subir: i.checked, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
      aviso(msg, i.checked ? 'Autorización guardada: ya puede subir recursos desde Guías y herramientas.' : 'Autorización retirada.', 'ok'); cargar();
    } catch (err) { aviso(msg, falla(err), 'error'); }
  });
  det.append(l, g, msg);
  return det;
}

function editorAcademias(p, f, pf) {
  const det = document.createElement('details'); det.className = 'a-subroles';
  const sum = document.createElement('summary'); sum.textContent = 'Academias y liderazgo'; det.append(sum);
  const tabla = document.createElement('div'); tabla.className = 'a-checks';
  const filas = academias.filter((a) => a.activa || (pf.academias || []).includes(a.id)).map((a) => {
    const fila = document.createElement('div'); fila.className = 'a-check';
    const n = document.createElement('span'); n.textContent = a.nombre;
    const mk = (etq, on) => { const l = document.createElement('label'); const i = document.createElement('input'); i.type = 'checkbox'; i.checked = on; l.append(i, ' ' + etq); return [l, i]; };
    const [l1, i1] = mk('Pertenece', (pf.academias || []).includes(a.id));
    const [l2, i2] = mk('Líder', (pf.lider || []).includes(a.id));
    i2.addEventListener('change', () => { if (i2.checked) i1.checked = true; });
    i1.addEventListener('change', () => { if (!i1.checked) i2.checked = false; });
    fila.append(n, l1, l2); tabla.append(fila);
    return { id: a.id, i1, i2 };
  });
  const msg = document.createElement('p'); msg.className = 'c-aviso'; msg.hidden = true;
  const g = boton('Guardar academias', async () => {
    const aca = filas.filter((x) => x.i1.checked).map((x) => x.id), lid = filas.filter((x) => x.i2.checked).map((x) => x.id);
    try {
      await conBitacora('asignar_academias', 'perfiles_docentes/' + f.uid, `${nombre(p)}: academias ${aca.map(nombreAcademia).join(', ') || 'ninguna'}; líder de ${lid.map(nombreAcademia).join(', ') || 'ninguna'}.`, (lote, id) =>
        lote.set(F.doc(db, 'perfiles_docentes', f.uid), { academias: aca, lider: lid, subir: pf.subir === true, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
      aviso(msg, 'Academias guardadas.', 'ok'); cargar();
    } catch (err) { aviso(msg, falla(err), 'error'); }
  });
  det.append(tabla, g, msg);
  return det;
}
