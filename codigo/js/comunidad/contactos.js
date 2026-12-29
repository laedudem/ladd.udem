// Comunidad LAED · Contactos de estudios con convenio (solo administrador propietario).
// Se guardan en Firestore: estudios_privado/{estudio}/contactos/{correo normalizado}.
//   - Varios contactos por estudio; el mismo correo no se repite en un estudio (el id es el correo).
//   - Se editan y se desactivan; no se borran (queda la trazabilidad).
//   - Los leen los profesores en Prácticas › Seguimiento para dar continuidad a los casos sin respuesta. Los alumnos no.
// La lista de estudios con convenio sale del catálogo «estudios» (el mismo que usa la página de Prácticas).
import { db, F, aviso } from './comun.js';
import { protegerPropietario } from './admin.js';

const $ = (id) => document.getElementById(id);
const RELACION = { practicas: 'Contacto de prácticas', responsable_convenio: 'Responsable del convenio', reclutamiento: 'Reclutamiento o recursos humanos', otro: 'Otro' };
const NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,80}$/;
const CORREO = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
const SIN_SIMBOLOS = /[<>{}\\]/;
const idCorreo = (c) => c.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
let yo = null, estudios = [], contactos = [], editando = null;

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
  : err && /permission/.test(err.code || '') ? 'Firestore rechazó el cambio. Revisa los datos; si el correo ya existe en este estudio, edítalo en la lista.'
  : 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.';

async function cargar() {
  aviso($('a-estado'), 'Cargando estudios y contactos…');
  try {
    const cat = await F.getDoc(F.doc(db, 'catalogos', 'estudios'));
    if (!cat.exists()) { aviso($('a-estado'), 'Falta el catálogo «estudios». Súbelo a la carpeta de catálogos en Drive y ejecuta cargarCatalogos.', 'error'); return; }
    const datos = cat.data().datos;
    estudios = ((typeof datos === 'string' ? JSON.parse(datos) : datos).estudios || []).filter((e) => e.convenio && /^[a-z0-9-]{1,60}$/.test(e.id));
    const listas = await Promise.all(estudios.map((e) => F.getDocs(F.collection(db, 'estudios_privado', e.id, 'contactos'))));
    contactos = listas.flatMap((q) => q.docs.map((d) => ({ id: d.id, ...d.data() })));
    if ($('fc-estudio').options.length === 0) {
      estudios.forEach((e) => { $('fc-estudio').add(new Option(e.nombre, e.id)); $('filtro').add(new Option(e.nombre, e.id)); });
    }
    pintar();
    aviso($('a-estado'), `${estudios.length} estudios con convenio · ${contactos.filter((c) => c.estado === 'activo').length} contactos activos.`, 'ok');
  } catch (e) {
    aviso($('a-estado'), 'No se pudieron cargar los contactos. Revisa tu conexión y que tu cuenta sea la del administrador propietario.', 'error');
  }
}

function pintar() {
  const f = $('filtro').value;
  const grupos = estudios.filter((e) => !f || e.id === f).map((e) => {
    const sec = document.createElement('section');
    const h = document.createElement('h2'); h.className = 'a-grupo'; h.textContent = e.nombre;
    const ul = document.createElement('ul'); ul.className = 'a-filas';
    const suyos = contactos.filter((c) => c.estudio_id === e.id).sort((a, b) => (a.estado === b.estado ? a.nombre.localeCompare(b.nombre, 'es') : a.estado === 'activo' ? -1 : 1));
    if (!suyos.length) { const p = document.createElement('p'); p.className = 'c-ayuda'; p.textContent = 'Sin contactos registrados.'; sec.append(h, p); return sec; }
    suyos.forEach((c) => ul.append(fila(c)));
    sec.append(h, ul);
    return sec;
  });
  $('lista').replaceChildren(...grupos);
  const n = contactos.filter((c) => !f || c.estudio_id === f).length;
  $('conteo').textContent = n === 1 ? '1 contacto' : `${n} contactos`;
}

function fila(c) {
  const li = document.createElement('li'); li.className = 'a-fila';
  const cab = document.createElement('div'); cab.className = 's-cab';
  const n = document.createElement('span'); n.className = 's-nombre'; n.textContent = c.nombre;
  const est = document.createElement('span'); est.className = 's-estado'; est.dataset.estado = c.estado; est.textContent = c.estado === 'activo' ? 'Activo' : 'Inactivo';
  cab.append(n, est);
  const meta = document.createElement('div'); meta.className = 's-meta';
  meta.textContent = [c.correo, c.cargo, c.telefono, RELACION[c.relacion]].filter(Boolean).join(' · ');
  li.append(cab, meta);
  if (c.otros) { const o = document.createElement('p'); o.className = 's-msg'; o.textContent = c.otros; li.append(o); }
  const acc = document.createElement('div'); acc.className = 'c-fila';
  const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'c-btn sec'; b1.textContent = 'Editar';
  b1.addEventListener('click', () => editar(c));
  const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'c-btn ' + (c.estado === 'activo' ? 'peligro' : 'sec');
  b2.textContent = c.estado === 'activo' ? 'Desactivar' : 'Activar';
  b2.addEventListener('click', () => cambiarEstado(c));
  acc.append(b1, b2); li.append(acc);
  return li;
}

function leerFormulario() {
  const e = estudios.find((x) => x.id === $('fc-estudio').value);
  return {
    estudio_id: e ? e.id : '', estudio_nombre: e ? e.nombre : '',
    nombre: $('fc-nombre').value.trim().replace(/\s+/g, ' '), correo: $('fc-correo').value.trim().toLowerCase(),
    cargo: $('fc-cargo').value.trim(), telefono: $('fc-telefono').value.trim(), otros: $('fc-otros').value.trim(),
    relacion: $('fc-relacion').value, estado: $('fc-estado').value
  };
}
function validar(d) {
  if (!d.estudio_id) return 'Elige el estudio.';
  if (!NOMBRE.test(d.nombre)) return 'Escribe el nombre del contacto (solo letras).';
  if (!CORREO.test(d.correo) || d.correo.length > 120) return 'Escribe un correo válido.';
  if (d.cargo.length > 80 || SIN_SIMBOLOS.test(d.cargo)) return 'El cargo no puede llevar < > { } ni pasar de 80 caracteres.';
  if (d.telefono.length > 40 || !/^[0-9+() .-]*$/.test(d.telefono)) return 'El teléfono solo puede llevar números, espacios y + ( ) . -';
  if (d.otros.length > 300 || SIN_SIMBOLOS.test(d.otros)) return 'Los datos adicionales no pueden llevar < > { } ni pasar de 300 caracteres.';
  return '';
}

function editar(c) {
  editando = c;
  $('fc-titulo').textContent = 'Editar contacto';
  $('fc-estudio').value = c.estudio_id; $('fc-estudio').disabled = true;
  $('fc-nombre').value = c.nombre; $('fc-correo').value = c.correo; $('fc-correo').readOnly = true;
  $('fc-cargo').value = c.cargo || ''; $('fc-telefono').value = c.telefono || ''; $('fc-otros').value = c.otros || '';
  $('fc-relacion').value = c.relacion; $('fc-estado').value = c.estado;
  $('fc-cancelar').hidden = false; $('a-contacto').hidden = true;
  $('f-contacto').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('fc-nombre').focus();
}
function limpiar() {
  editando = null; $('f-contacto').reset();
  $('fc-titulo').textContent = 'Agregar contacto'; $('fc-estudio').disabled = false; $('fc-correo').readOnly = false; $('fc-cancelar').hidden = true;
}
$('fc-cancelar').addEventListener('click', limpiar);
$('filtro').addEventListener('change', pintar);

$('f-contacto').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const d = leerFormulario(), msg = $('a-contacto'), err = validar(d);
  if (err) { aviso(msg, err, 'error'); return; }
  const cid = editando ? editando.id : idCorreo(d.correo);
  const ruta = `estudios_privado/${d.estudio_id}/contactos/${cid}`;
  if (!editando && contactos.some((c) => c.estudio_id === d.estudio_id && c.id === cid)) {
    aviso(msg, 'Ese correo ya está registrado en este estudio. Edítalo en la lista.', 'error'); return;
  }
  $('fc-btn').disabled = true;
  try {
    if (editando) {
      const accion = editando.estado === 'activo' && d.estado === 'inactivo' ? 'desactivar_contacto_estudio' : 'editar_contacto_estudio';
      await conBitacora(accion, ruta, `Contacto de ${d.estudio_nombre} actualizado.`, (lote, id) =>
        lote.update(F.doc(db, ruta), { ...d, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    } else {
      await conBitacora('alta_contacto_estudio', ruta, `Contacto nuevo de ${d.estudio_nombre}.`, (lote, id) =>
        lote.set(F.doc(db, ruta), { ...d, creado: F.serverTimestamp(), creadoPor: yo.uid, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    }
    aviso(msg, editando ? 'Contacto actualizado.' : 'Contacto guardado.', 'ok');
    limpiar(); cargar();
  } catch (e) { aviso(msg, falla(e), 'error'); } finally { $('fc-btn').disabled = false; }
});

async function cambiarEstado(c) {
  const nuevo = c.estado === 'activo' ? 'inactivo' : 'activo';
  if (!confirm(`${nuevo === 'inactivo' ? 'Desactivar' : 'Activar'} a ${c.nombre} (${c.correo}). ¿Continuar?`)) return;
  const ruta = `estudios_privado/${c.estudio_id}/contactos/${c.id}`;
  try {
    await conBitacora(nuevo === 'inactivo' ? 'desactivar_contacto_estudio' : 'editar_contacto_estudio', ruta, `Contacto ${nuevo === 'inactivo' ? 'desactivado' : 'activado'}.`, (lote, id) =>
      lote.update(F.doc(db, ruta), { estado: nuevo, actualizado: F.serverTimestamp(), actualizadoPor: yo.uid, ultimaAccion: id }));
    cargar();
  } catch (e) { aviso($('a-estado'), falla(e), 'error'); }
}
