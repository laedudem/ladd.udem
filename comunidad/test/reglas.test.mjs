// Pruebas de las reglas de Firestore · Comunidad LAED · Fase 2
// Cada prueba es una celda de la matriz de permisos: lo permitido debe pasar
// y lo denegado debe fallar.
// Correr:  npx firebase emulators:exec --only firestore "node --test test/reglas.test.mjs"
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

const TS = () => firebase.firestore.FieldValue.serverTimestamp();
const sha = (s) => createHash('sha256').update(s.toLowerCase()).digest('hex');
const ANIO = new Date().getFullYear();
let env;

// ── Personas de prueba (datos ficticios) ─────────────────────────
const M = {
  alumno:     { clave: '100001', rol: 'alumno',   estado: 'activa' },
  alumno2:    { clave: '100002', rol: 'alumno',   estado: 'activa' },
  suspendido: { clave: '100003', rol: 'alumno',   estado: 'suspendida' },
  exlaed:     { clave: '200001', rol: 'exlaed',   estado: 'activa' },
  exlaed2:    { clave: '200002', rol: 'exlaed',   estado: 'activa' },
  profesor:   { clave: 'P30001', rol: 'profesor', estado: 'activa' },
  profesor2:  { clave: 'P30004', rol: 'profesor', estado: 'activa' },
  auxiliar:   { clave: 'P30002', rol: 'profesor', estado: 'activa', admin: 'auxiliar' },
  principal:  { clave: 'P30003', rol: 'profesor', estado: 'activa', admin: 'principal' },
  profInvitado: { clave: 'P30009', rol: 'profesor', estado: 'invitada' },
};
const PADRON = {
  '200001': { clave: '200001', nombre: 'Ana Prueba', rol: 'exlaed', correo: 'ana@example.com', generacion: 2019, estado: 'activo', origen: 'carga' },
  '200002': { clave: '200002', nombre: 'Luis Prueba', rol: 'exlaed', correo: 'luis@example.com', generacion: 2020, estado: 'activo', origen: 'carga' },
  '100001': { clave: '100001', nombre: 'Eva Prueba', rol: 'alumno', correo: 'eva.prueba@udem.edu', estado: 'activo', origen: 'carga' },
};

const db = (uid) => uid
  ? env.authenticatedContext(uid, { email_verified: true, firebase: { sign_in_provider: 'password' } }).firestore()
  : env.unauthenticatedContext().firestore();

// Escribe un cambio administrado junto con su registro de bitácora, en un solo lote.
async function conBitacora(uid, accion, objetivo, cambio) {
  const d = db(uid);
  const id = 'acc_' + Math.random().toString(36).slice(2, 14);
  const b = d.batch();
  b.set(d.doc('auditoria/' + id), { accion, actor: uid, objetivo, fecha: TS() });
  cambio(d, b, id);
  return b.commit();
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-laed',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    for (const [uid, m] of Object.entries(M)) await d.doc('miembros/' + uid).set(m);
    for (const [k, p] of Object.entries(PADRON)) await d.doc('padron/' + k).set(p);
    await d.doc('recursos/guia1').set({ titulo: 'Guía de render', resumen: '', tipo: 'guia', audiencia: ['alumno', 'exlaed'], estado: 'publicado', enlace: 'https://drive.google.com/x', autor: 'profesor' });
    await d.doc('recursos/doc1').set({ titulo: 'Rúbrica', resumen: '', tipo: 'docente', audiencia: ['profesor'], estado: 'publicado', enlace: 'https://drive.google.com/y', autor: 'profesor' });
    await d.doc('directorio/exlaed2').set({ nombre: 'Luis Prueba', generacion: 2020, trayectoria: [], disciplinas: [], visible: true });
    await d.doc('directorio/oculto').set({ nombre: 'Otro', generacion: 2018, trayectoria: [], disciplinas: [], visible: false });
    await d.doc('contactos/exlaed2').set({ correo: 'luis@example.com', telefono: '', alertas: false, consentimiento: true });
    await d.doc('solicitudes/' + sha('x@example.com')).set({ nombre: 'Equis', clave: '999999', correo: 'x@example.com', tipo: 'exlaed', estado: 'pendiente' });
    await d.doc('solicitudes/' + sha('cerrada@example.com')).set({ nombre: 'Equis', clave: '999999', correo: 'cerrada@example.com', tipo: 'exlaed', estado: 'cuenta_activa', estadoAnterior: 'pendiente', cerradaPor: 'procesador', coincidencia: null });
    await d.doc('solicitudes/' + sha('aviso@example.com')).set({ nombre: 'Equis', clave: '999999', correo: 'aviso@example.com', tipo: 'exlaed', estado: 'pendiente', coincidencia: 'misma_clave', coincidenciaDetalle: 'Ya existe una cuenta activa con esta clave y otro correo.' });
    await d.doc('auditoria/viejo').set({ accion: 'reactivar', actor: 'principal', objetivo: 'alumno' });
    await d.doc('catalogos/referencias').set({ audiencia: ['alumno', 'exlaed', 'profesor'], version: 1, datos: '{}' });
    await d.doc('catalogos/solo-profes').set({ audiencia: ['profesor'], version: 1, datos: '{}' });
    await d.doc('catalogos/guia-game-design').set({ audiencia: ['profesor'], version: 1, datos: '{}' });
    await d.doc('catalogos/referencias-game-design').set({ audiencia: ['profesor'], version: 1, datos: '{}' });
    // Semestre de prácticas en curso: «profesor» es el responsable; «profesor2» no.
    await d.doc('periodos/PR27').set({ nombre: 'Primavera 2027', responsable: 'profesor', ultimaAsignacion: 'asinicial00' });
    await d.doc('periodos/PR27/asignaciones/asinicial00').set({ uid: 'profesor', anterior: '', asignado: new Date(), asignadoPor: 'principal' });
    await d.doc('sistema/periodo_practicas').set({ id: 'PR27' });
    await d.doc('academias/animacion-3d').set({ nombre: 'Animación 3D', activa: true, orden: 3 });
    await d.doc('perfiles_docentes/profesor2').set({ academias: ['animacion-3d', 'vfx'], lider: ['animacion-3d'] });
    // «profesor» está autorizado para cargar recursos en Guías; «profesor2» no.
    await d.doc('perfiles_docentes/profesor').set({ academias: [], lider: [], subir: true });
    await d.doc('catalogos/practicas-vacantes').set({ audiencia: ['alumno', 'profesor'], version: 1, datos: '{}' });
    await d.doc('aprobaciones/apr_exlaed').set({ uid: 'exlaed', nombre: 'Ana Prueba', correo: 'ana@example.com', rol: 'exlaed', clave: '200001', origen: 'padron_solicitud', aprobadoPor: 'procesador', aprobadoPorNombre: 'Automática: coincidió con el padrón', aprobado: new Date('2026-12-26T14:00:00Z'), solicitud: null, registrado: new Date('2026-12-26T14:00:00Z') });
  });
});

const solicitud = (correo, extra = {}) => ({ nombre: 'Persona Externa', clave: '123456', correo, tipo: 'exlaed', estado: 'nueva', creado: TS(), ...extra });

// ── Visitante sin sesión ─────────────────────────────────────────
test('visitante: crea una solicitud válida', () =>
  assertSucceeds(db().doc('solicitudes/' + sha('nueva@example.com')).set(solicitud('nueva@example.com'))));
test('visitante: no crea solicitud con id que no corresponde al correo', () =>
  assertFails(db().doc('solicitudes/abc').set(solicitud('nueva@example.com'))));
test('visitante: no crea solicitud ya aprobada', () =>
  assertFails(db().doc('solicitudes/' + sha('n2@example.com')).set(solicitud('n2@example.com', { estado: 'aprobada' }))));
test('visitante: no repite solicitud del mismo correo', () =>
  assertFails(db().doc('solicitudes/' + sha('x@example.com')).set(solicitud('x@example.com'))));
test('visitante: no lee solicitudes', () => assertFails(db().doc('solicitudes/' + sha('x@example.com')).get()));
test('visitante: no lee recursos', () => assertFails(db().doc('recursos/guia1').get()));
test('visitante: no lee directorio', () => assertFails(db().doc('directorio/exlaed2').get()));
test('visitante: no lee padrón', () => assertFails(db().doc('padron/200001').get()));

// ── Alumno ───────────────────────────────────────────────────────
test('alumno: lee su ficha', () => assertSucceeds(db('alumno').doc('miembros/alumno').get()));
test('alumno: no lee la ficha de otro', () => assertFails(db('alumno').doc('miembros/alumno2').get()));
test('alumno: no cambia su propio rol', () =>
  assertFails(db('alumno').doc('miembros/alumno').update({ rol: 'profesor' })));
test('alumno: lee guía publicada para alumnos', () => assertSucceeds(db('alumno').doc('recursos/guia1').get()));
test('alumno: no lee material docente', () => assertFails(db('alumno').doc('recursos/doc1').get()));
test('alumno: lee directorio visible', () => assertSucceeds(db('alumno').doc('directorio/exlaed2').get()));
test('alumno: no lee perfil oculto del directorio', () => assertFails(db('alumno').doc('directorio/oculto').get()));
test('alumno: no lee datos de contacto', () => assertFails(db('alumno').doc('contactos/exlaed2').get()));
test('alumno: no escribe en el directorio', () =>
  assertFails(db('alumno').doc('directorio/alumno').set({ nombre: 'Eva Prueba', generacion: 2020, trayectoria: [], disciplinas: [], visible: true, actualizado: TS() })));
test('alumno: envía proyecto a revisión', () =>
  assertSucceeds(db('alumno').doc('proyectos/p1').set({ titulo: 'Corto final', descripcion: 'Animación 2D', disciplina: 'Animación 2D', enlace: 'https://vimeo.com/1', autor: 'alumno', estado: 'en_revision', creado: TS(), actualizado: TS() })));
test('alumno: no publica su proyecto sin revisión', () =>
  assertFails(db('alumno').doc('proyectos/p2').set({ titulo: 'Corto final', descripcion: '', disciplina: 'Animación 2D', enlace: 'https://vimeo.com/1', autor: 'alumno', estado: 'publicado', creado: TS(), actualizado: TS() })));

// ── Cuenta suspendida ───────────────────────────────────────────
test('suspendido: ya no lee recursos', () => assertFails(db('suspendido').doc('recursos/guia1').get()));
test('suspendido: ya no lee directorio', () => assertFails(db('suspendido').doc('directorio/exlaed2').get()));

// ── ExLAED ───────────────────────────────────────────────────────
const perfil = (extra = {}) => ({ nombre: 'Ana Prueba', generacion: 2019, visible: true, disciplinas: ['Animación 3D'], actualizado: TS(),
  trayectoria: [{ puesto: 'Animadora 3D', estudio: 'Estudio Ejemplo', desde: 2020 }], ...extra });
test('exlaed: publica su trayectoria', () => assertSucceeds(db('exlaed').doc('directorio/exlaed').set(perfil())));
test('exlaed: no publica un correo en su trayectoria', () =>
  assertFails(db('exlaed').doc('directorio/exlaed').set(perfil({ trayectoria: [{ puesto: 'Escríbeme a ana@example.com', estudio: 'X', desde: 2020 }] }))));
test('exlaed: no publica un teléfono en su trayectoria', () =>
  assertFails(db('exlaed').doc('directorio/exlaed').set(perfil({ trayectoria: [{ puesto: 'Animadora', estudio: 'Tel 8112345678', desde: 2020 }] }))));
test('exlaed: no usa un nombre distinto al del padrón', () =>
  assertFails(db('exlaed').doc('directorio/exlaed').set(perfil({ nombre: 'Otra Persona' }))));
test('exlaed: no escribe el perfil de otra persona', () => assertFails(db('exlaed').doc('directorio/exlaed2').set(perfil())));
test('exlaed: guarda sus datos de contacto', () =>
  assertSucceeds(db('exlaed').doc('contactos/exlaed').set({ correo: 'ana@example.com', telefono: '', alertas: true, consentimiento: true, actualizado: TS() })));
test('exlaed: no lee datos de contacto de otra persona', () => assertFails(db('exlaed').doc('contactos/exlaed2').get()));

// ── Profesor ─────────────────────────────────────────────────────
const recurso = (extra = {}) => ({ titulo: 'Plantilla de rig', resumen: '', tipo: 'plantilla', audiencia: ['alumno'], estado: 'en_revision',
  enlace: 'https://drive.google.com/z', autor: 'profesor', creado: TS(), actualizado: TS(), ...extra });
test('profesor: lee material docente', () => assertSucceeds(db('profesor').doc('recursos/doc1').get()));
test('profesor: publica material docente directo', () =>
  assertSucceeds(db('profesor').doc('recursos/r1').set(recurso({ tipo: 'docente', audiencia: ['profesor'], estado: 'publicado' }))));
test('profesor: propone guía para alumnos (en revisión)', () => assertSucceeds(db('profesor').doc('recursos/r2').set(recurso())));
test('profesor: no publica directo una guía para alumnos', () =>
  assertFails(db('profesor').doc('recursos/r3').set(recurso({ estado: 'publicado' }))));
test('profesor: publica aviso para alumnos', () =>
  assertSucceeds(db('profesor').doc('avisos/a1').set({ titulo: 'Entrega', cuerpo: 'Viernes', audiencia: ['alumno'], publicado: true, autor: 'profesor', creado: TS(), actualizado: TS() })));
test('profesor: no publica aviso para ExLAED', () =>
  assertFails(db('profesor').doc('avisos/a2').set({ titulo: 'Entrega', cuerpo: 'Viernes', audiencia: ['exlaed'], publicado: true, autor: 'profesor', creado: TS(), actualizado: TS() })));
test('profesor: no lee solicitudes de acceso', () => assertFails(db('profesor').doc('solicitudes/' + sha('x@example.com')).get()));

// ── Administrador auxiliar ──────────────────────────────────────
const revisar = (uid, estado, extra = {}) => (d, b, id) =>
  b.update(d.doc('solicitudes/' + sha('x@example.com')), { estado, revisadoPor: uid, revisado: TS(), ultimaAccion: id, ...extra });
test('auxiliar: lee solicitudes', () => assertSucceeds(db('auxiliar').doc('solicitudes/' + sha('x@example.com')).get()));
test('auxiliar: aprueba con bitácora', () =>
  assertSucceeds(conBitacora('auxiliar', 'aprobar_solicitud', 'x', revisar('auxiliar', 'aprobada', { rolAsignado: 'exlaed' }))));
test('auxiliar: no aprueba sin bitácora', () =>
  assertFails(db('auxiliar').doc('solicitudes/' + sha('x@example.com')).update({ estado: 'aprobada', rolAsignado: 'exlaed', revisadoPor: 'auxiliar', revisado: TS(), ultimaAccion: 'acc_inexistente' })));
// Solicitudes que el procesador cerró porque la cuenta ya estaba activa (2/1/2027)
test('auxiliar: no puede reabrir ni aprobar una solicitud cerrada por cuenta activa', () =>
  assertFails(conBitacora('auxiliar', 'aprobar_solicitud', 'cerrada', (d, b, id) => b.update(d.doc('solicitudes/' + sha('cerrada@example.com')),
    { estado: 'aprobada', rolAsignado: 'exlaed', revisadoPor: 'auxiliar', revisado: TS(), ultimaAccion: id }))));
test('auxiliar: no puede borrar ni cambiar el aviso del procesador al decidir', () =>
  assertFails(conBitacora('auxiliar', 'rechazar_solicitud', 'aviso', (d, b, id) => b.update(d.doc('solicitudes/' + sha('aviso@example.com')),
    { estado: 'rechazada', revisadoPor: 'auxiliar', revisado: TS(), ultimaAccion: id, coincidencia: null }))));
test('auxiliar: decide una solicitud con aviso sin tocar el aviso (queda en el historial)', () =>
  assertSucceeds(conBitacora('auxiliar', 'rechazar_solicitud', 'aviso', (d, b, id) => b.update(d.doc('solicitudes/' + sha('aviso@example.com')),
    { estado: 'rechazada', revisadoPor: 'auxiliar', revisado: TS(), ultimaAccion: id }))));
test('auxiliar: no borra solicitudes (solo el principal)', () =>
  assertFails(db('auxiliar').doc('solicitudes/' + sha('cerrada@example.com')).delete()));
test('auxiliar: no aprueba sin asignar rol', () =>
  assertFails(conBitacora('auxiliar', 'aprobar_solicitud', 'x', revisar('auxiliar', 'aprobada'))));
const fichaAdmin = (uid, cambios) => (d, b, id) =>
  b.update(d.doc('miembros/' + cambios.uid), { ...cambios.datos, actualizado: TS(), actualizadoPor: uid, ultimaAccion: id });
test('auxiliar: suspende a un alumno con bitácora', () =>
  assertSucceeds(conBitacora('auxiliar', 'suspender', 'alumno', fichaAdmin('auxiliar', { uid: 'alumno', datos: { estado: 'suspendida' } }))));
test('auxiliar: no nombra administradores', () =>
  assertFails(conBitacora('auxiliar', 'cambiar_admin', 'profesor', fichaAdmin('auxiliar', { uid: 'profesor', datos: { admin: 'auxiliar' } }))));
test('auxiliar: no suspende al administrador principal', () =>
  assertFails(conBitacora('auxiliar', 'suspender', 'principal', fichaAdmin('auxiliar', { uid: 'principal', datos: { estado: 'suspendida' } }))));
test('auxiliar: no lee el padrón', () => assertFails(db('auxiliar').doc('padron/200001').get()));
test('auxiliar: no lee datos de contacto', () => assertFails(db('auxiliar').doc('contactos/exlaed2').get()));
test('auxiliar: no registra una acción a nombre de otro', () =>
  assertFails(db('auxiliar').doc('auditoria/falso').set({ accion: 'suspender', actor: 'principal', objetivo: 'alumno', fecha: TS() })));

// ── Administrador principal ─────────────────────────────────────
test('principal: lee el padrón', () => assertSucceeds(db('principal').doc('padron/200001').get()));
test('principal: lee datos de contacto', () => assertSucceeds(db('principal').doc('contactos/exlaed2').get()));
test('principal: carga una persona al padrón con bitácora', () =>
  assertSucceeds(conBitacora('principal', 'cargar_padron', '100009', (d, b, id) =>
    b.set(d.doc('padron/100009'), { clave: '100009', nombre: 'Nuevo Alumno', rol: 'alumno', correo: 'nuevo.alumno@udem.edu', estado: 'activo', origen: 'carga', actualizado: TS(), ultimaAccion: id }))));
test('principal: no carga alumno con correo no institucional', () =>
  assertFails(conBitacora('principal', 'cargar_padron', '100010', (d, b, id) =>
    b.set(d.doc('padron/100010'), { clave: '100010', nombre: 'Otro Alumno', rol: 'alumno', correo: 'otro@gmail.com', estado: 'activo', origen: 'carga', actualizado: TS(), ultimaAccion: id }))));
// Alta manual desde el panel (Cuentas)
const altaPadron = (uid, clave, extra = {}) => (d, b, id) => b.set(d.doc('padron/' + clave), { clave, nombre: 'Ana Colaboradora', rol: 'profesor',
  correo: 'ana.colabora@udem.edu', estado: 'activo', origen: 'alta_manual', invitar: true, nivel: 'auxiliar', cargo: 'Coordinación', altaPor: uid,
  actualizado: TS(), ultimaAccion: id, ...extra });
test('principal: da de alta a un colaborador de administración con invitación y bitácora', () =>
  assertSucceeds(conBitacora('principal', 'alta_cuenta', 'padron/P40001', altaPadron('principal', 'P40001'))));
test('principal: no puede crear un nivel principal ni dar administración a un alumno', async () => {
  await assertFails(conBitacora('principal', 'alta_cuenta', 'padron/P40002', altaPadron('principal', 'P40002', { nivel: 'principal' })));
  await assertFails(conBitacora('principal', 'alta_cuenta', 'padron/A40003', altaPadron('principal', 'A40003', { rol: 'alumno' })));
});
test('auxiliar y profesor: no dan de alta cuentas', async () => {
  await assertFails(conBitacora('auxiliar', 'alta_cuenta', 'padron/P40004', altaPadron('auxiliar', 'P40004', { nivel: null })));
  await assertFails(conBitacora('profesor', 'alta_cuenta', 'padron/P40005', altaPadron('profesor', 'P40005', { nivel: null })));
});
test('principal: no registra el alta a nombre de otra persona', () =>
  assertFails(conBitacora('principal', 'alta_cuenta', 'padron/P40006', altaPadron('principal', 'P40006', { altaPor: 'auxiliar' }))));
test('principal: no duplica una clave del padrón (create sobre existente falla)', async () => {
  await assertSucceeds(conBitacora('principal', 'alta_cuenta', 'padron/P40007', altaPadron('principal', 'P40007')));
  // Volver a «crear» la misma clave es una actualización: con la acción de alta no pasa.
  await assertFails(conBitacora('principal', 'alta_cuenta', 'padron/P40007', altaPadron('principal', 'P40007')));
  await assertSucceeds(conBitacora('principal', 'invitar_cuenta', 'padron/P40007', (d, b, id) =>
    b.update(d.doc('padron/P40007'), { invitar: true, actualizado: TS(), ultimaAccion: id })));
});

// Contactos de estudios con convenio
const contacto = (uid, extra = {}) => ({ estudio_id: 'estudio-a', estudio_nombre: 'Estudio A', nombre: 'Mara López', correo: 'mara@estudio-a.mx',
  cargo: 'Producción', telefono: '+52 81 1234 5678', otros: '', estado: 'activo', relacion: 'practicas',
  creado: TS(), creadoPor: uid, actualizado: TS(), actualizadoPor: uid, ...extra });
const CID = 'estudios_privado/estudio-a/contactos/mara-estudio-a.mx';
test('principal: da de alta un contacto de estudio con bitácora; el id es el correo (sin duplicados)', async () => {
  await assertSucceeds(conBitacora('principal', 'alta_contacto_estudio', CID, (d, b, id) => b.set(d.doc(CID), { ...contacto('principal'), ultimaAccion: id })));
  await assertFails(conBitacora('principal', 'alta_contacto_estudio', CID, (d, b, id) => b.set(d.doc(CID), { ...contacto('principal'), ultimaAccion: id })));
  await assertFails(conBitacora('principal', 'alta_contacto_estudio', 'otro', (d, b, id) =>
    b.set(d.doc('estudios_privado/estudio-a/contactos/otro-id'), { ...contacto('principal'), ultimaAccion: id })));
});
test('principal: edita y desactiva un contacto; no cambia su correo ni lo borra', async () => {
  await conBitacora('principal', 'alta_contacto_estudio', CID, (d, b, id) => b.set(d.doc(CID), { ...contacto('principal'), ultimaAccion: id }));
  await assertSucceeds(conBitacora('principal', 'editar_contacto_estudio', CID, (d, b, id) =>
    b.update(d.doc(CID), { cargo: 'Dirección de producción', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertSucceeds(conBitacora('principal', 'desactivar_contacto_estudio', CID, (d, b, id) =>
    b.update(d.doc(CID), { estado: 'inactivo', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(conBitacora('principal', 'editar_contacto_estudio', CID, (d, b, id) =>
    b.update(d.doc(CID), { correo: 'otra@estudio-a.mx', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(db('principal').doc(CID).delete());
});
test('contactos de estudios: los profesores los leen; alumnos, ExLAED y visitantes no; nadie más los escribe', async () => {
  await conBitacora('principal', 'alta_contacto_estudio', CID, (d, b, id) => b.set(d.doc(CID), { ...contacto('principal'), ultimaAccion: id }));
  await assertSucceeds(db('profesor').doc(CID).get());
  await assertFails(db('profesor2').doc(CID).get());   // no es responsable del semestre en curso
  for (const quien of ['alumno', 'exlaed']) await assertFails(db(quien).doc(CID).get());
  await assertFails(db().doc(CID).get());
  await assertFails(conBitacora('auxiliar', 'alta_contacto_estudio', 'x', (d, b, id) =>
    b.set(d.doc('estudios_privado/estudio-b/contactos/ana-estudio-b.mx'), { ...contacto('auxiliar', { estudio_id: 'estudio-b', correo: 'ana@estudio-b.mx' }), ultimaAccion: id })));
});

test('principal: nombra un administrador auxiliar', () =>
  assertSucceeds(conBitacora('principal', 'cambiar_admin', 'profesor', fichaAdmin('principal', { uid: 'profesor', datos: { admin: 'auxiliar' } }))));
test('principal: no nombra otro administrador principal desde el sitio', () =>
  assertFails(conBitacora('principal', 'cambiar_admin', 'profesor', fichaAdmin('principal', { uid: 'profesor', datos: { admin: 'principal' } }))));
test('principal: no modifica su propia ficha', () =>
  assertFails(conBitacora('principal', 'cambiar_rol', 'principal', fichaAdmin('principal', { uid: 'principal', datos: { rol: 'alumno' } }))));

// ── Bitácora ─────────────────────────────────────────────────────
test('bitácora: nadie la edita', () => assertFails(db('principal').doc('auditoria/viejo').update({ detalle: 'cambio' })));
test('bitácora: nadie la borra', () => assertFails(db('principal').doc('auditoria/viejo').delete()));
test('bitácora: los miembros no la leen', () => assertFails(db('alumno').doc('auditoria/viejo').get()));

// ── Fase 3: lo que hacen exactamente las páginas de acceso y de Solicitudes ──
test('fase 3 · página de acceso: crea la solicitud con mensaje, como lo hace acceso.js', () =>
  assertSucceeds(db().doc('solicitudes/' + sha('pagina@example.com')).set(solicitud('pagina@example.com', { mensaje: 'Soy de la generación 2019.' }))));
test('fase 3 · página de acceso: rechaza un mensaje con enlace', () =>
  assertFails(db().doc('solicitudes/' + sha('enlace@example.com')).set(solicitud('enlace@example.com', { mensaje: 'Mi portafolio: www.ejemplo.com' }))));
test('fase 3 · página de acceso: rechaza estado distinto de «nueva» y campos extra', () =>
  assertFails(db().doc('solicitudes/' + sha('extra@example.com')).set(solicitud('extra@example.com', { rolAsignado: 'profesor' }))));
test('fase 3 · módulo de Solicitudes: la administración lista las pendientes con «estado in»', () =>
  assertSucceeds(db('auxiliar').collection('solicitudes').where('estado', 'in', ['pendiente', 'en_revision', 'info_solicitada']).get()));
test('fase 3 · módulo de Solicitudes: un alumno no puede listarlas', () =>
  assertFails(db('alumno').collection('solicitudes').where('estado', 'in', ['pendiente', 'en_revision', 'info_solicitada']).get()));
test('fase 3 · módulo de Solicitudes: rechaza con nota interna y detalle en la bitácora, como solicitudes.js', async () => {
  const d = db('principal'), id = 'acc_' + Math.random().toString(36).slice(2, 26), b = d.batch();
  b.set(d.doc('auditoria/' + id), { accion: 'rechazar_solicitud', actor: 'principal', objetivo: 'solicitudes/' + sha('x@example.com'), detalle: '', fecha: TS() });
  b.update(d.doc('solicitudes/' + sha('x@example.com')), { estado: 'rechazada', revisadoPor: 'principal', revisado: TS(), ultimaAccion: id, notaInterna: 'No es de LAED.' });
  await assertSucceeds(b.commit());
});
test('fase 3 · inicio de sesión: con el correo sin verificar no se lee la propia ficha', () =>
  assertFails(env.authenticatedContext('alumno', { email_verified: false, firebase: { sign_in_provider: 'password' } }).firestore().doc('miembros/alumno').get()));
test('fase 3 · inicio de sesión: con el correo verificado sí se lee la propia ficha', () =>
  assertSucceeds(db('alumno').doc('miembros/alumno').get()));

// ── Fase 3: historial de aprobaciones (solo lectura, lo escribe el procesador) ──
const registro = { uid: 'alumno', nombre: 'Eva Prueba', correo: 'eva.prueba@udem.edu', rol: 'alumno', clave: '100001', origen: 'solicitud_aprobada',
  aprobadoPor: 'principal', aprobadoPorNombre: 'Christian', solicitud: null };
test('historial · la administración principal lo consulta, ordenado por fecha, como historial.js', () =>
  assertSucceeds(db('principal').collection('aprobaciones').orderBy('aprobado', 'desc').limit(500).get()));
test('historial · la administración auxiliar lo consulta', () => assertSucceeds(db('auxiliar').doc('aprobaciones/apr_exlaed').get()));
test('historial · un profesor no lo consulta', () => assertFails(db('profesor').collection('aprobaciones').get()));
test('historial · la persona aprobada no lo consulta', () => assertFails(db('exlaed').doc('aprobaciones/apr_exlaed').get()));
test('historial · un visitante no lo consulta', () => assertFails(db().doc('aprobaciones/apr_exlaed').get()));
test('historial · nadie crea registros desde las páginas, ni la administración principal', () =>
  assertFails(db('principal').doc('aprobaciones/apr_alumno').set({ ...registro, aprobado: TS(), registrado: TS() })));
test('historial · nadie edita un registro, ni la administración principal', () =>
  assertFails(db('principal').doc('aprobaciones/apr_exlaed').update({ aprobadoPorNombre: 'Otra persona' })));
test('historial · nadie borra un registro, ni la administración principal', () =>
  assertFails(db('principal').doc('aprobaciones/apr_exlaed').delete()));
test('historial · la administración lee el estado actual de las cuentas y su bitácora, como historial.js', async () => {
  await assertSucceeds(db('auxiliar').collection('miembros').limit(1000).get());
  await assertSucceeds(db('auxiliar').collection('auditoria').where('objetivo', 'in', ['miembros/exlaed', 'padron/200001']).get());
});
test('historial · un miembro no lee la bitácora de su propia cuenta', () =>
  assertFails(db('exlaed').collection('auditoria').where('objetivo', 'in', ['miembros/exlaed']).get()));

// ── Fase 5: catálogos de consulta (Referencias de VFX y otros) ──
test('catálogos · un alumno activo lee el catálogo de su audiencia', () => assertSucceeds(db('alumno').doc('catalogos/referencias').get()));
test('catálogos · un ExLAED activo lee el catálogo de su audiencia', () => assertSucceeds(db('exlaed').doc('catalogos/referencias').get()));
test('catálogos · un alumno no lee un catálogo solo para profesores', () => assertFails(db('alumno').doc('catalogos/solo-profes').get()));
test('catálogos · alumnos y profesores leen las vacantes de prácticas; un ExLAED no', async () => {
  await assertSucceeds(db('alumno').doc('catalogos/practicas-vacantes').get());
  await assertSucceeds(db('profesor').doc('catalogos/practicas-vacantes').get());
  await assertFails(db('exlaed').doc('catalogos/practicas-vacantes').get());
});
test('catálogos · un visitante sin sesión no lo lee', () => assertFails(db().doc('catalogos/referencias').get()));
// Sistema Integral de Game Design (solo profesores, 2 ene 2027)
for (const cat of ['guia-game-design', 'referencias-game-design']) {
  test(`game design · ${cat}: un profesor activo lo lee`, () => assertSucceeds(db('profesor').doc('catalogos/' + cat).get()));
  test(`game design · ${cat}: la administración auxiliar y la principal lo leen`, async () => {
    await assertSucceeds(db('auxiliar').doc('catalogos/' + cat).get());
    await assertSucceeds(db('principal').doc('catalogos/' + cat).get());
  });
  test(`game design · ${cat}: alumno, ExLAED, suspendido y sin sesión no lo leen`, async () => {
    await assertFails(db('alumno').doc('catalogos/' + cat).get());
    await assertFails(db('exlaed').doc('catalogos/' + cat).get());
    await assertFails(db('suspendido').doc('catalogos/' + cat).get());
    await assertFails(db().doc('catalogos/' + cat).get());
  });
  test(`game design · ${cat}: un profesor que no ha activado su cuenta no lo lee`, () => assertFails(db('profInvitado').doc('catalogos/' + cat).get()));
  test(`game design · ${cat}: nadie lo escribe desde la página`, async () => {
    await assertFails(db('profesor').doc('catalogos/' + cat).set({ audiencia: ['alumno'], datos: '{}' }));
    await assertFails(db('principal').doc('catalogos/' + cat).set({ audiencia: ['alumno'], datos: '{}' }));
  });
}
test('game design · un profesor no puede listar los catálogos', () => assertFails(db('profesor').collection('catalogos').get()));
test('catálogos · nadie los lista salvo la administración', async () => {
  await assertFails(db('alumno').collection('catalogos').get());
  await assertSucceeds(db('auxiliar').collection('catalogos').get());
});
test('catálogos · nadie los escribe desde las páginas, ni la administración principal', async () => {
  await assertFails(db('principal').doc('catalogos/referencias').update({ version: 2 }));
  await assertFails(db('principal').doc('catalogos/nuevo').set({ audiencia: ['alumno'], version: 1, datos: '{}' }));
  await assertFails(db('principal').doc('catalogos/referencias').delete());
});
test('catálogos · una cuenta suspendida no lo lee', () => assertFails(db('suspendido').doc('catalogos/referencias').get()));

// ── Fase 5: bitácora de postulaciones y cover letters (solo la persona, solo ExLAED) ──
const postulacion = (extra = {}) => ({ vacante: 'Junior FX Artist', empresa: 'Rodeo FX', url: 'https://jobs.smartrecruiters.com/RodeoFX/123',
  fechaAplicacion: '2026-12-28', estado: 'aplicado', notas: 'Envié reel', vacanteId: 'h-rodeo-fx-junior',
  historial: [{ estado: 'aplicado', fecha: '2026-12-28' }], creado: TS(), actualizado: TS(), ...extra });
const carta = (extra = {}) => ({ titulo: 'Rodeo FX · Junior FX', contenido: 'Estimado equipo de Rodeo FX:\n\nMe interesa…', campos: '{"nombre":"Ana"}',
  estudio: 'Rodeo FX', puesto: 'Junior FX Artist', creado: TS(), actualizado: TS(), ...extra });

test('bitácora · un ExLAED registra, lee, actualiza y borra su propia postulación', async () => {
  const r = db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx');
  await assertSucceeds(r.set(postulacion()));
  await assertSucceeds(r.get());
  await assertSucceeds(db('exlaed').collection('postulaciones/exlaed/items').get());
  const actual = (await r.get()).data();
  await assertSucceeds(r.update({ estado: 'entrevista', historial: [...actual.historial, { estado: 'entrevista', fecha: '2026-12-30' }], actualizado: TS() }));
  await assertSucceeds(r.delete());
});
test('bitácora · la misma vacante no se registra dos veces (crear sobre una existente falla)', async () => {
  const r = db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx');
  await assertSucceeds(r.set(postulacion()));
  await assertFails(db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx').set(postulacion({ notas: 'otra' })));
});
test('bitácora · otro ExLAED no la lee, no la lista, no la cambia ni la borra', async () => {
  await assertSucceeds(db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx').set(postulacion()));
  const ajena = db('exlaed2').doc('postulaciones/exlaed/items/rodeo-junior-fx');
  await assertFails(ajena.get());
  await assertFails(db('exlaed2').collection('postulaciones/exlaed/items').get());
  await assertFails(ajena.update({ notas: 'x', actualizado: TS() }));
  await assertFails(ajena.delete());
  await assertFails(db('exlaed2').doc('postulaciones/exlaed/items/nueva-ajena').set(postulacion()));
});
test('bitácora · ni la administración principal ni la auxiliar la consultan', async () => {
  await assertSucceeds(db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx').set(postulacion()));
  await assertFails(db('principal').doc('postulaciones/exlaed/items/rodeo-junior-fx').get());
  await assertFails(db('auxiliar').collection('postulaciones/exlaed/items').get());
  await assertFails(db('principal').collectionGroup('items').get());
});
test('bitácora · un alumno no tiene bitácora (la Bolsa es solo para ExLAED)', () =>
  assertFails(db('alumno').doc('postulaciones/alumno/items/rodeo-junior-fx').set(postulacion())));
test('bitácora · valida estado, enlace, fecha, tamaños y que el historial no se borre', async () => {
  const r = db('exlaed').doc('postulaciones/exlaed/items/rodeo-junior-fx');
  await assertFails(r.set(postulacion({ estado: 'contratado' })));
  await assertFails(r.set(postulacion({ url: 'javascript:alert(1)' })));
  await assertFails(r.set(postulacion({ fechaAplicacion: 'ayer' })));
  await assertFails(r.set(postulacion({ notas: 'x'.repeat(2001) })));
  await assertFails(r.set(postulacion({ notas: '<script>' })));
  await assertFails(r.set(postulacion({ extra: 1 })));
  await assertSucceeds(r.set(postulacion()));
  await assertFails(r.update({ historial: [], actualizado: TS() }));
});
test('cartas · un ExLAED guarda, lee, actualiza y borra sus versiones', async () => {
  const r = db('exlaed').doc('cartas/exlaed/versiones/v1');
  await assertSucceeds(r.set(carta()));
  await assertSucceeds(db('exlaed').collection('cartas/exlaed/versiones').get());
  await assertSucceeds(r.update({ contenido: 'Texto corregido', actualizado: TS() }));
  await assertSucceeds(r.delete());
});
test('cartas · nadie más las lee ni las cambia (otro ExLAED, alumno, administración)', async () => {
  await assertSucceeds(db('exlaed').doc('cartas/exlaed/versiones/v1').set(carta()));
  for (const quien of ['exlaed2', 'alumno', 'principal', 'auxiliar']) {
    await assertFails(db(quien).doc('cartas/exlaed/versiones/v1').get());
    await assertFails(db(quien).doc('cartas/exlaed/versiones/v1').update({ contenido: 'x', actualizado: TS() }));
  }
});
test('cartas · tamaño y campos limitados', async () => {
  await assertFails(db('exlaed').doc('cartas/exlaed/versiones/v2').set(carta({ contenido: 'x'.repeat(12001) })));
  await assertFails(db('exlaed').doc('cartas/exlaed/versiones/v2').set(carta({ firma: 'x' })));
});

/* ── Prácticas v2: el portal registra contactos y aplicaciones que el alumno ya hizo, con evidencia ── */
const AHORA = () => firebase.firestore.Timestamp.now();
const ev = (estado, por, nota = '') => firebase.firestore.FieldValue.arrayUnion({ estado, por, fecha: AHORA(), nota });
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const evidencia = (extra = {}) => ({ matricula: '100001', tipo: 'imagen', nombre: 'correo-enviado.png', datos: PNG, bytes: 70, creado: TS(), ...extra });
const registroP = (extra = {}) => ({
  v: 2, modalidad: 'convenio', clave_registro: 'convenio-estudio-a', matricula: '100001', nombre: 'Eva Prueba', correo: 'eva.prueba@udem.edu',
  semestre: 7, estudio_id: 'estudio-a', empresa: 'Estudio A', puesto: '', vacante_url: null, contacto: 'practicas@estudio-a.mx', medio: 'correo',
  fecha_envio: firebase.firestore.Timestamp.fromMillis(Date.now() - 10 * 864e5), sin_respuesta: true, portafolio: 'https://www.artstation.com/evaprueba',
  nota_alumno: '', evidencias: ['e0000001'], estado: 'registrado', resultado: null, revisor: null, periodo: 'PR27',
  creado: TS(), actualizado: TS(), historial: [{ estado: 'registrado', por: '100001', fecha: AHORA(), nota: '' }], ...extra,
});
const externa = (extra = {}) => registroP({ modalidad: 'externa', clave_registro: 'externa-empresa-b-3d-intern', estudio_id: null, empresa: 'Empresa B',
  puesto: '3D Intern', vacante_url: 'https://empresa-b.com/vacantes/3d', contacto: 'Portal de la empresa', medio: 'plataforma', sin_respuesta: false, ...extra });
// Registro y evidencia se escriben juntos, como lo hace la página.
async function registrar(quien, id, doc, ev = evidencia()) {
  const d = db(quien), b = d.batch();
  b.set(d.doc('practicas/' + id), doc);
  b.set(d.doc('practicas/' + id + '/evidencias/' + doc.evidencias[doc.evidencias.length - 1]), ev);
  return b.commit();
}
const ID = '100001__convenio-estudio-a__PR27', IDX = '100001__externa-empresa-b-3d-intern__PR27';

test('prácticas · un alumno de 7.º semestre registra un contacto con convenio CON evidencia', () => assertSucceeds(registrar('alumno', ID, registroP())));
test('prácticas · sin evidencia adjunta no se puede registrar nada', () => assertFails(db('alumno').doc('practicas/' + ID).set(registroP())));
test('prácticas · convenio: hay que confirmar que no hubo respuesta y a quién se escribió', async () => {
  await assertFails(registrar('alumno', ID, registroP({ sin_respuesta: false })));
  await assertFails(registrar('alumno', ID, registroP({ contacto: '' })));
});
test('prácticas · externa: pide empresa y puesto; no se registra como convenio', async () => {
  await assertSucceeds(registrar('alumno', IDX, externa()));
  await assertFails(registrar('alumno', '100001__externa-empresa-c-x', externa({ clave_registro: 'externa-empresa-c-x', puesto: '' })));
});
test('prácticas · de 6.º semestre, otro alumno, un ExLAED o un id que no corresponde: no', async () => {
  await assertFails(registrar('alumno', ID, registroP({ semestre: 6 })));
  await assertFails(registrar('alumno', '100002__convenio-estudio-a', registroP({ matricula: '100002' })));
  await assertFails(registrar('exlaed', '200001__convenio-estudio-a', registroP({ matricula: '200001' })));
  await assertFails(registrar('alumno', 'cualquier-id', registroP()));
});
test('prácticas · no se registra dos veces el mismo contacto', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertFails(registrar('alumno', ID, registroP({ evidencias: ['e0000002'] })));
});
test('prácticas · nadie puede crear un registro ya avanzado ni con fecha futura', async () => {
  await assertFails(registrar('alumno', ID, registroP({ estado: 'en_seguimiento', historial: [{ estado: 'en_seguimiento', por: '100001', fecha: AHORA(), nota: '' }] })));
  await assertFails(registrar('alumno', ID, registroP({ fecha_envio: firebase.firestore.Timestamp.fromMillis(Date.now() + 5 * 864e5) })));
});
test('prácticas · la evidencia: solo imagen o PDF, la ve el dueño y los profesores, nadie la cambia', async () => {
  await assertFails(registrar('alumno', ID, registroP(), evidencia({ datos: 'data:text/html;base64,PGgxPg==' })));
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertSucceeds(db('alumno').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertSucceeds(db('profesor').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertFails(db('alumno2').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertFails(db('alumno').doc('practicas/' + ID + '/evidencias/e0000001').update({ nombre: 'otra.png' }));
  await assertFails(db('alumno').doc('practicas/' + ID + '/evidencias/e0000001').delete());
});
test('prácticas · el alumno ve solo sus registros; el profesor, los de su semestre', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertSucceeds(db('alumno').collection('practicas').where('matricula', '==', '100001').get());
  await assertFails(db('alumno2').doc('practicas/' + ID).get());
  await assertSucceeds(db('profesor').collection('practicas').where('periodo', '==', 'PR27').get());
  await assertFails(db('profesor').collection('practicas').orderBy('actualizado', 'desc').limit(50).get());   // sin filtrar por su semestre, no
});
test('prácticas · el profesor coteja y da seguimiento; el alumno no puede avanzar su propio registro', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  const a = db('alumno').doc('practicas/' + ID), p = db('profesor').doc('practicas/' + ID);
  await assertFails(a.update({ estado: 'en_seguimiento', revisor: '100001', actualizado: TS(), historial: ev('en_seguimiento', '100001') }));
  await assertSucceeds(p.update({ estado: 'en_seguimiento', revisor: 'P30001', actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'Evidencia cotejada.') }));
  await assertFails(p.update({ actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'corta') }));
  await assertSucceeds(p.update({ actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'Escribí a la coordinación del estudio el 5 de enero.') }));
  await assertSucceeds(a.update({ actualizado: TS(), historial: ev('en_seguimiento', '100001', 'El estudio me respondió hoy.') }));
  await assertFails(p.update({ estado: 'cerrada', resultado: 'inventado', actualizado: TS(), historial: ev('cerrada', 'P30001') }));
  await assertSucceeds(p.update({ estado: 'cerrada', resultado: 'entrevista', actualizado: TS(), historial: ev('cerrada', 'P30001') }));
});
test('prácticas · devuelto: el alumno completa con una evidencia nueva; sin evidencia nueva no', async () => {
  await assertSucceeds(registrar('alumno', IDX, externa()));
  const a = db('alumno').doc('practicas/' + IDX), p = db('profesor').doc('practicas/' + IDX);
  await assertFails(p.update({ estado: 'devuelta', actualizado: TS(), historial: ev('devuelta', 'P30001', 'corta') }));
  await assertSucceeds(p.update({ estado: 'devuelta', actualizado: TS(), historial: ev('devuelta', 'P30001', 'La captura no muestra la fecha del envío.') }));
  await assertFails(a.update({ estado: 'registrado', actualizado: TS(), historial: ev('registrado', '100001') }));
  const d = db('alumno'), b = d.batch();
  b.update(d.doc('practicas/' + IDX), { estado: 'registrado', evidencias: ['e0000001', 'e0000002'], actualizado: TS(), historial: ev('registrado', '100001', 'Nueva captura con fecha.') });
  b.set(d.doc('practicas/' + IDX + '/evidencias/e0000002'), evidencia());
  await assertSucceeds(b.commit());
  await assertSucceeds(p.update({ estado: 'no_valida', actualizado: TS(), historial: ev('no_valida', 'P30001', 'La evidencia no corresponde a esta empresa.') }));
});
test('prácticas · los registros anteriores (sin v2) quedan de solo lectura', async () => {
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('practicas/viejo').set({ matricula: '100001', estado: 'aprobada', historial: [] }));
  await assertSucceeds(db('alumno').doc('practicas/viejo').get());
  await assertFails(db('profesor').doc('practicas/viejo').update({ estado: 'enviando', actualizado: TS(), historial: ev('enviando', 'P30001') }));
});
test('prácticas · los contactos de los estudios (estudios_privado) no se leen desde ninguna página', async () => {
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('estudios_privado/estudio-a').set({ correo_practicas: 'x@y.com', activo: true }));
  for (const quien of ['alumno', 'profesor', 'principal']) await assertFails(db(quien).doc('estudios_privado/estudio-a').get());
});

/* ── Semestres PR/OT, un responsable por semestre, continuidad y supervisión (29/12/2026) ── */
let nAsig = 0;
// Asigna (o quita, con '') al responsable de un semestre: semestre + documento de historial + bitácora, en un lote.
const asignar = (uid, periodo, resp, { crear = false, anterior, accion } = {}) => {
  const aid = 'as' + (++nAsig).toString().padStart(8, '0') + Math.random().toString(36).slice(2, 8);
  return conBitacora(uid, accion || (crear ? 'crear_periodo' : 'asignar_responsables'), 'periodos/' + periodo, (d, b, id) => {
    const nombre = (periodo.startsWith('PR') ? 'Primavera 20' : 'Otoño 20') + periodo.slice(2);
    const doc = { nombre, responsable: resp, ultimaAsignacion: resp || !crear ? aid : '', actualizado: TS(), actualizadoPor: uid, ultimaAccion: id };
    if (crear) b.set(d.doc('periodos/' + periodo), doc); else b.update(d.doc('periodos/' + periodo), doc);
    if (resp || !crear) b.set(d.doc('periodos/' + periodo + '/asignaciones/' + aid), { uid: resp, anterior: anterior ?? (crear ? '' : 'profesor'), asignado: TS(), asignadoPor: uid });
  });
};
const enCurso = (uid, periodo) => conBitacora(uid, 'periodo_actual', 'sistema/periodo_practicas', (d, b, id) =>
  b.set(d.doc('sistema/periodo_practicas'), { id: periodo, actualizado: TS(), actualizadoPor: uid, ultimaAccion: id }));
const cotejar = (quien, clave, id = ID) => db(quien).doc('practicas/' + id).update({ estado: 'en_seguimiento', revisor: clave, actualizado: TS(), historial: ev('en_seguimiento', clave, 'Evidencia cotejada.') });

test('prácticas · el registro nace en el semestre en curso y su id lleva el semestre; otro semestre o id sin semestre no', async () => {
  await assertFails(registrar('alumno', '100001__convenio-estudio-a__OT27', registroP({ periodo: 'OT27' })));
  await assertFails(registrar('alumno', '100001__convenio-estudio-a', registroP()));
  await assertFails(registrar('alumno', ID, (({ periodo, ...r }) => r)(registroP())));
  await assertSucceeds(registrar('alumno', ID, registroP()));
});
test('prácticas · el responsable del semestre ve y atiende; otro profesor y el colaborador no; el propietario supervisa sin actuar', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertSucceeds(db('profesor').collection('practicas').where('periodo', '==', 'PR27').get());
  await assertSucceeds(db('profesor').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertFails(db('profesor2').doc('practicas/' + ID).get());
  await assertFails(db('profesor2').collection('practicas').where('periodo', '==', 'PR27').get());
  await assertFails(db('profesor2').collection('practicas').where('estado', '==', 'registrado').get());
  await assertFails(db('auxiliar').doc('practicas/' + ID).get());
  await assertSucceeds(db('principal').collection('practicas').orderBy('actualizado', 'desc').get());
  await assertSucceeds(db('principal').doc('practicas/' + ID + '/evidencias/e0000001').get());
  await assertFails(cotejar('principal', 'P30003'));
  await assertFails(cotejar('profesor2', 'P30004'));
  await assertSucceeds(cotejar('profesor', 'P30001'));
});
test('semestres · cambiar al responsable no mueve ni reinicia registros; el nuevo los ve con su historial y el anterior deja de verlos', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await cotejar('profesor', 'P30001');
  await assertSucceeds(asignar('principal', 'PR27', 'profesor2'));
  const r = await assertSucceeds(db('profesor2').doc('practicas/' + ID).get());
  assert.equal(r.data().historial.length, 2);
  assert.equal(r.data().revisor, 'P30001');
  await assertFails(db('profesor').doc('practicas/' + ID).get());
  await assertFails(db('alumno').doc('practicas/' + ID).update({ periodo: 'OT27', actualizado: TS(), historial: ev('registrado', '100001') }));
  const h = await assertSucceeds(db('principal').collection('periodos/PR27/asignaciones').get());
  assert.equal(h.size, 2);
});
test('semestres · el historial de asignaciones es obligatorio, usa la hora del servidor y nadie lo cambia ni lo borra', async () => {
  // sin documento de historial no se cambia al responsable
  await assertFails(conBitacora('principal', 'asignar_responsables', 'periodos/PR27', (d, b, id) =>
    b.update(d.doc('periodos/PR27'), { responsable: 'profesor2', ultimaAsignacion: 'assinhistorial', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  // el historial no acepta una hora del navegador
  await assertFails(conBitacora('principal', 'asignar_responsables', 'periodos/PR27', (d, b, id) => {
    b.update(d.doc('periodos/PR27'), { responsable: 'profesor2', ultimaAsignacion: 'ashoralocal1', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id });
    b.set(d.doc('periodos/PR27/asignaciones/ashoralocal1'), { uid: 'profesor2', anterior: 'profesor', asignado: AHORA(), asignadoPor: 'principal' });
  }));
  await assertFails(db('principal').doc('periodos/PR27/asignaciones/asinicial00').update({ uid: 'profesor2' }));
  await assertFails(db('principal').doc('periodos/PR27/asignaciones/asinicial00').delete());
  await assertFails(db('principal').doc('periodos/PR27').delete());
  await assertFails(db('profesor').collection('periodos/PR27/asignaciones').get());
});
test('semestres · responsable: un profesor sin administración o el propietario; nunca un colaborador ni un alumno; solo el propietario asigna', async () => {
  await assertFails(asignar('principal', 'PR27', 'auxiliar'));
  await assertFails(asignar('principal', 'PR27', 'alumno'));
  await assertFails(asignar('auxiliar', 'PR27', 'profesor2'));
  await assertFails(asignar('profesor', 'PR27', 'profesor2'));
  await assertSucceeds(asignar('principal', 'PR27', 'principal'));
  await assertSucceeds(asignar('principal', 'PR27', '', { anterior: 'principal' }));
});
test('semestres · ids PR/OT con su nombre; sin Verano ni el formato anterior; solo el propietario los crea y marca en curso', async () => {
  await assertSucceeds(asignar('principal', 'OT27', '', { crear: true }));
  await assertFails(asignar('principal', 'VR27', '', { crear: true }));
  await assertFails(conBitacora('principal', 'crear_periodo', 'periodos/2027-2', (d, b, id) =>
    b.set(d.doc('periodos/2027-2'), { nombre: 'Otoño 2027', responsable: '', ultimaAsignacion: '', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(conBitacora('principal', 'crear_periodo', 'periodos/PR28', (d, b, id) =>
    b.set(d.doc('periodos/PR28'), { nombre: 'Otoño 2028', responsable: '', ultimaAsignacion: '', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(asignar('auxiliar', 'PR28', '', { crear: true }));
  await assertFails(enCurso('auxiliar', 'OT27'));
  await assertFails(enCurso('principal', 'PR29'));
  await assertSucceeds(enCurso('principal', 'OT27'));
});
test('continuidad · al cambiar de semestre, el responsable nuevo atiende los registros abiertos; el anterior conserva la consulta de los suyos', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await cotejar('profesor', 'P30001');                                         // abierto (en seguimiento) desde PR27
  await assertSucceeds(registrar('alumno', IDX, externa()));
  await db('profesor').doc('practicas/' + IDX).update({ estado: 'no_valida', actualizado: TS(), historial: ev('no_valida', 'P30001', 'La evidencia no corresponde a la empresa.') });   // cerrado
  await assertSucceeds(asignar('principal', 'OT27', 'profesor2', { crear: true }));
  await assertSucceeds(enCurso('principal', 'OT27'));
  await assertSucceeds(db('profesor2').doc('practicas/' + ID).get());
  await assertSucceeds(db('profesor2').collection('practicas').where('estado', '==', 'en_seguimiento').get());
  await assertFails(db('profesor2').doc('practicas/' + IDX).get());               // cerrado de otro semestre: no
  await assertSucceeds(db('profesor2').doc('practicas/' + ID).update({ actualizado: TS(), historial: ev('en_seguimiento', 'P30004', 'Sigue en prácticas hasta febrero.') }));
  await assertSucceeds(db('profesor').doc('practicas/' + ID).get());               // el de PR27 lo consulta…
  await assertSucceeds(db('profesor').collection('practicas').where('periodo', '==', 'PR27').get());
  await assertFails(db('profesor').doc('practicas/' + ID).update({ actualizado: TS(), historial: ev('en_seguimiento', 'P30001', 'Ya no me toca este semestre.') }));   // …pero ya no lo atiende
  await assertSucceeds(db('profesor2').doc('practicas/' + ID).update({ estado: 'cerrada', resultado: 'aceptada', actualizado: TS(), historial: ev('cerrada', 'P30004') }));
  const r = await db('principal').doc('practicas/' + ID).get();
  assert.equal(r.data().periodo, 'PR27');                                       // conserva su semestre de origen
});
test('nuevo intento · con el mismo estudio en un semestre posterior sí; dos veces en el mismo semestre no', async () => {
  await assertSucceeds(registrar('alumno', ID, registroP()));
  await assertSucceeds(asignar('principal', 'OT27', 'profesor2', { crear: true }));
  await assertSucceeds(enCurso('principal', 'OT27'));
  const ID2 = '100001__convenio-estudio-a__OT27';
  await assertSucceeds(registrar('alumno', ID2, registroP({ periodo: 'OT27' })));
  await assertFails(registrar('alumno', ID2, registroP({ periodo: 'OT27', evidencias: ['e0000009'] })));
});
test('conversión · un semestre del formato anterior pasa a PR/OT con su responsable y sus registros; nadie más puede hacerlo', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await d.doc('periodos/2028-1').set({ nombre: 'Primavera 2028', inicio: '2028-01-10', fin: '2028-05-27', responsables: ['profesor2'], historial: [] });
    await d.doc('practicas/100002__convenio-estudio-a').set(registroP({ matricula: '100002', periodo: '2028-1' }));
  });
  const convertir = (uid) => conBitacora(uid, 'migrar_periodo', 'periodos/2028-1', (d, b, id) => {
    b.set(d.doc('periodos/PR28'), { nombre: 'Primavera 2028', responsable: 'profesor2', ultimaAsignacion: 'asconvert001', actualizado: TS(), actualizadoPor: uid, ultimaAccion: id });
    b.set(d.doc('periodos/PR28/asignaciones/asconvert001'), { uid: 'profesor2', anterior: '', asignado: TS(), asignadoPor: uid, origen: 'Convertido de 2028-1' });
    b.update(d.doc('periodos/2028-1'), { migradoA: 'PR28', ultimaAccion: id });
    b.update(d.doc('practicas/100002__convenio-estudio-a'), { periodo: 'PR28', ultimaAccion: id });
  });
  await assertFails(convertir('auxiliar'));
  await assertSucceeds(convertir('principal'));
  await assertSucceeds(db('profesor2').doc('practicas/100002__convenio-estudio-a').get());
  await assertFails(conBitacora('principal', 'migrar_periodo', 'periodos/2028-1', (d, b, id) =>
    b.update(d.doc('periodos/2028-1'), { migradoA: 'OT28', ultimaAccion: id })));       // solo una vez
  await assertFails(conBitacora('principal', 'migrar_periodo', 'practicas/x', (d, b, id) =>
    b.update(d.doc('practicas/100002__convenio-estudio-a'), { periodo: 'OT27', ultimaAccion: id })));
});
test('supervisión · el propietario liga a un semestre PR/OT un registro anterior sin semestre, una sola vez', async () => {
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('practicas/100001__convenio-estudio-z').set(
    (({ periodo, ...r }) => r)(registroP({ clave_registro: 'convenio-estudio-z' }))));
  const ligar = (p) => conBitacora('principal', 'asignar_periodo', 'practicas/100001__convenio-estudio-z', (d, b, id) =>
    b.update(d.doc('practicas/100001__convenio-estudio-z'), { periodo: p, ultimaAccion: id }));
  await assertFails(ligar('2027-1'));
  await assertSucceeds(ligar('PR27'));
  await assertFails(ligar('OT27'));
});
test('subroles · el propietario asigna academias y liderazgo; el líder debe pertenecer a la academia; nadie más asigna', async () => {
  const perfil = (uid, a, l) => (d, b, id) => b.set(d.doc('perfiles_docentes/profesor'), { academias: a, lider: l, actualizado: TS(), actualizadoPor: uid, ultimaAccion: id });
  await assertSucceeds(conBitacora('principal', 'asignar_academias', 'perfiles_docentes/profesor', perfil('principal', ['vfx', 'tronco'], ['vfx'])));
  await assertFails(conBitacora('principal', 'asignar_academias', 'perfiles_docentes/profesor', perfil('principal', ['vfx'], ['tronco'])));
  await assertFails(conBitacora('auxiliar', 'asignar_academias', 'perfiles_docentes/profesor', perfil('auxiliar', ['vfx'], [])));
  await assertFails(conBitacora('principal', 'asignar_academias', 'perfiles_docentes/alumno', (d, b, id) =>
    b.set(d.doc('perfiles_docentes/alumno'), { academias: ['vfx'], lider: [], actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertSucceeds(db('profesor2').doc('perfiles_docentes/profesor2').get());
  await assertFails(db('profesor').doc('perfiles_docentes/profesor2').get());
});
test('subroles · ser líder no da permisos de administración ni acceso a prácticas', async () => {
  await assertFails(db('profesor2').collection('solicitudes').get());
  await assertFails(db('profesor2').doc('padron/200001').get());
  await assertFails(db('profesor2').collection('practicas').where('periodo', '==', 'PR27').get());
});
const recursoAcademia = (extra = {}) => ({ titulo: 'Guía de layout 3D', resumen: 'Pasos para armar el layout.', tipo: 'guia', audiencia: ['alumno'],
  estado: 'publicado', enlace: 'https://drive.google.com/z', autor: 'profesor2', creado: TS(), actualizado: TS(), academia: 'animacion-3d', ...extra });
const lider = (quien, accion, rid, cambio) => conBitacora(quien, accion, 'recursos/' + rid, (d, b, id) => cambio(d.doc('recursos/' + rid), b, id));
test('Guías · el líder publica con bitácora materiales de su academia; no de otra; un profesor que no es líder no puede usar academia', async () => {
  await assertFails(db('profesor2').doc('recursos/r-lider').set(recursoAcademia()));                 // sin bitácora, no
  await assertSucceeds(lider('profesor2', 'publicar_recurso', 'r-lider', (r, b, id) => b.set(r, recursoAcademia({ ultimaAccion: id }))));
  await assertSucceeds(db('alumno').doc('recursos/r-lider').get());
  await assertFails(lider('profesor2', 'publicar_recurso', 'r-otra', (r, b, id) => b.set(r, recursoAcademia({ academia: 'vfx', ultimaAccion: id }))));
  await assertFails(lider('profesor', 'publicar_recurso', 'r-no', (r, b, id) => b.set(r, recursoAcademia({ autor: 'profesor', ultimaAccion: id }))));
  await assertSucceeds(lider('profesor2', 'archivar_recurso', 'r-lider', (r, b, id) => b.update(r, { estado: 'archivado', actualizado: TS(), ultimaAccion: id })));
  await assertFails(lider('profesor2', 'editar_recurso', 'r-lider', (r, b, id) => b.update(r, { academia: 'vfx', actualizado: TS(), ultimaAccion: id })));
  await assertFails(lider('profesor2', 'suspender', 'r-lider', (r, b, id) => b.update(r, { estado: 'publicado', actualizado: TS(), ultimaAccion: id })));   // acción ajena a materiales
});

/* ── Ruta de festivales: avance personal (29/12/2026) ── */
const avanceFest = (x = {}) => ({ proyecto: { nombre: 'La Sombra de Sofía', tecnica: '3D', duracion: '7 min', idioma: 'México / Español', estado: 'en-produccion' },
  checks: ['c1', 'c2'], propios: [{ id: '1', nombre: 'Annecy IAFF', deadline: '', fee: '', premiere: true, notas: '', estado: 'pendiente' }], favoritos: [1, 14], ruta: [14], actualizado: TS(), ...x });
test('festivales · alumno, ExLAED y profesor guardan y leen solo su propio avance', async () => {
  for (const [u, otro] of [['alumno', 'exlaed'], ['exlaed', 'profesor'], ['profesor', 'alumno']]) {
    await assertSucceeds(db(u).doc('festivales/' + u).set(avanceFest()));
    await assertSucceeds(db(u).doc('festivales/' + u).get());
    await assertSucceeds(db(u).doc('festivales/' + u).set(avanceFest({ checks: ['c1', 'c2', 'c3'] })));
    await assertFails(db(otro).doc('festivales/' + u).get());
    await assertFails(db(otro).doc('festivales/' + u).set(avanceFest()));
  }
  await assertFails(db('principal').doc('festivales/alumno').get());          // ni la administración
  await assertFails(db('auxiliar').doc('festivales/alumno').get());
  await assertFails(db(null).doc('festivales/alumno').get());
  await assertFails(db('alumno').collection('festivales').get());              // no se listan los de otros
  await assertSucceeds(db('alumno').doc('festivales/alumno').delete());
});
test('festivales · el avance solo acepta los campos y límites de la guía', async () => {
  await assertFails(db('alumno').doc('festivales/alumno').set(avanceFest({ extra: 1 })));
  await assertFails(db('alumno').doc('festivales/alumno').set(avanceFest({ proyecto: { nombre: 'x', tecnica: 'Acuarela', duracion: '', idioma: '', estado: 'en-produccion' } })));
  await assertFails(db('alumno').doc('festivales/alumno').set(avanceFest({ proyecto: { nombre: 'x', tecnica: '2D', duracion: '', idioma: '', estado: 'publicado' } })));
  await assertFails(db('alumno').doc('festivales/alumno').set(avanceFest({ proyecto: { nombre: '<script>', tecnica: '2D', duracion: '', idioma: '', estado: 'en-produccion' } })));
  await assertFails(db('alumno').doc('festivales/alumno').set(avanceFest({ checks: Array.from({ length: 31 }, (_, i) => 'c' + i) })));
  await assertFails(db('alumno').doc('festivales/alumno').set(avanceFest({ propios: Array.from({ length: 61 }, (_, i) => ({ id: String(i) })) })));
  await assertFails(db('alumno').doc('festivales/alumno').set(avanceFest({ actualizado: AHORA() })));
  await assertFails(db('alumno').doc('festivales/otro-uid').set(avanceFest()));
});

/* ── Ruta de festivales: calendario administrable (festivales_catalogo) ── */
const festCat = (uid, x = {}) => ({ num: 12, n: 'Student Academy Awards (AMPAS)', co: '🇺🇸 EUA', ci: 'Los Ángeles', cat: 'Estudiantil', tags: ['Estudiantil', '2D', '3D'],
  lv: 'S', status: 'open', dl: 'variable', month: 0, fee: 'gratis', st: true, url: 'https://www.oscars.org/saa', note: 'Premio estudiantil.',
  edicion: '2025–2026', deadline: '', fuente: '', verificado: '', estado: 'borrador',
  creado: TS(), creadoPor: uid, actualizado: TS(), actualizadoPor: uid, ...x });
const FC = 'festivales_catalogo/f12';
test('festivales · calendario: el propietario da de alta, edita, publica y archiva con bitácora; no se borra', async () => {
  await assertSucceeds(conBitacora('principal', 'alta_festival', FC, (d, b, id) => b.set(d.doc(FC), { ...festCat('principal'), ultimaAccion: id })));
  await assertSucceeds(conBitacora('principal', 'editar_festival', FC, (d, b, id) =>
    b.update(d.doc(FC), { note: 'Premio de la Academia para estudiantes.', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertSucceeds(conBitacora('principal', 'publicar_festival', FC, (d, b, id) =>
    b.update(d.doc(FC), { estado: 'publicado', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertSucceeds(conBitacora('principal', 'archivar_festival', FC, (d, b, id) =>
    b.update(d.doc(FC), { estado: 'archivado', actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(db('principal').doc(FC).update({ estado: 'publicado', actualizado: TS(), actualizadoPor: 'principal' }));   // sin bitácora
  await assertFails(conBitacora('principal', 'editar_festival', FC, (d, b, id) =>
    b.update(d.doc(FC), { num: 13, actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
  await assertFails(db('principal').doc(FC).delete());
});
test('festivales · calendario: solo el propietario escribe; auxiliar y miembros no', async () => {
  for (const quien of ['auxiliar', 'profesor', 'alumno', 'exlaed'])
    await assertFails(conBitacora(quien, 'alta_festival', FC, (d, b, id) => b.set(d.doc(FC), { ...festCat(quien), ultimaAccion: id })));
});
test('festivales · calendario: alumnos, ExLAED y profesores leen solo lo publicado', async () => {
  await conBitacora('principal', 'alta_festival', FC, (d, b, id) => b.set(d.doc(FC), { ...festCat('principal'), ultimaAccion: id }));
  const F2 = 'festivales_catalogo/f14';
  await conBitacora('principal', 'alta_festival', F2, (d, b, id) => b.set(d.doc(F2), { ...festCat('principal', { num: 14, n: 'Pixelatl', estado: 'publicado' }), ultimaAccion: id }));
  for (const quien of ['alumno', 'exlaed', 'profesor']) {
    await assertSucceeds(db(quien).collection('festivales_catalogo').where('estado', '==', 'publicado').get());
    await assertSucceeds(db(quien).doc(F2).get());
    await assertFails(db(quien).doc(FC).get());                                  // borrador
    await assertFails(db(quien).collection('festivales_catalogo').get());        // sin filtro de publicados
  }
  await assertSucceeds(db('principal').collection('festivales_catalogo').get());
  await assertSucceeds(db('auxiliar').collection('festivales_catalogo').get());
  await assertFails(db(null).collection('festivales_catalogo').where('estado', '==', 'publicado').get());
});
test('festivales · calendario: valida campos, id, fechas y que «confirmada» lleve fecha verificada', async () => {
  const mal = async (x, ruta = FC) => assertFails(conBitacora('principal', 'alta_festival', ruta, (d, b, id) => b.set(d.doc(ruta), { ...festCat('principal', x), ultimaAccion: id })));
  await mal({}, 'festivales_catalogo/f13');                  // el id no corresponde al número
  await mal({ extra: 1 });
  await mal({ cat: 'Música' });
  await mal({ tags: ['Acuarela'] });
  await mal({ url: 'http://inseguro.com' });
  await mal({ deadline: '31/01/2027' });
  await mal({ status: 'confirmada' });                        // sin deadline ni verificado
  await mal({ status: 'confirmada', deadline: '2027-01-31' });
  await mal({ estado: 'oculto' });
  await mal({ n: '<b>x</b>' });
  await assertSucceeds(conBitacora('principal', 'alta_festival', FC, (d, b, id) =>
    b.set(d.doc(FC), { ...festCat('principal', { status: 'confirmada', deadline: '2027-01-31', verificado: '2026-12-29', fuente: 'https://www.oscars.org/saa/rules' }), ultimaAccion: id })));
});
test('festivales · calendario: importa el calendario base en lotes con una sola entrada de bitácora', async () => {
  await assertSucceeds(conBitacora('principal', 'importar_festivales', 'festivales_catalogo', (d, b, id) => {
    for (let n = 1; n <= 25; n++) b.set(d.doc('festivales_catalogo/f' + n), { ...festCat('principal', { num: n, n: 'Festival ' + n }), ultimaAccion: id });
  }));
});

/* ── Ruta de festivales v2: panel personal (proyectos, postulaciones y preferencias) ── */
const postFest = (i) => ({ id: 'r' + i, proyecto: 'p1', festival: 12, nombre: 'Student Academy Awards', pais: 'EUA', url: '', categoria: '', plataforma: 'filmfreeway',
  estado: 'inscrita', deadline: '2027-01-31', aviso: '', enviado: '2026-12-29', costo: '', costoUsd: 0, estreno: 'mundial', notas: '', historial: [{ e: 'planeada', f: '2026-12-20' }, { e: 'inscrita', f: '2026-12-29' }] });
const v2 = (x = {}) => avanceFest({ propios: [], ruta: [], v: 2, activo: 'p1',
  proyectos: [{ id: 'p1', nombre: 'Corto', tecnica: '3D', duracion: '', idioma: '', estado: 'listo', checks: ['c1'] }],
  postulaciones: [postFest(1)], preferencias: { region: 'latam', presupuesto: 'bajo' }, ...x });
test('festivales · v2: guarda proyectos, postulaciones y preferencias de la persona dueña', async () => {
  for (const quien of ['alumno', 'exlaed', 'profesor']) {
    await assertSucceeds(db(quien).doc('festivales/' + quien).set(v2()));
    await assertSucceeds(db(quien).doc('festivales/' + quien).get());
  }
  await assertFails(db('exlaed').doc('festivales/alumno').get());
  await assertFails(db('profesor').doc('festivales/alumno').set(v2()));
});
test('festivales · v2: respeta límites y valores', async () => {
  const mal = (x) => assertFails(db('alumno').doc('festivales/alumno').set(v2(x)));
  await mal({ v: 3 });
  await mal({ proyectos: [] });
  await mal({ proyectos: Array.from({ length: 7 }, (_, i) => ({ id: 'p' + i })) });
  await mal({ postulaciones: Array.from({ length: 151 }, (_, i) => postFest(i)) });
  await mal({ preferencias: { region: 'europa', presupuesto: 'bajo' } });
  await mal({ preferencias: { region: 'latam', presupuesto: 'bajo', extra: 1 } });
  await mal({ activo: '' });
  await assertSucceeds(db('alumno').doc('festivales/alumno').set(v2({ postulaciones: Array.from({ length: 150 }, (_, i) => postFest(i)) })));
});

test('festivales · v2: guarda el avance del curso (lista acotada)', async () => {
  await assertSucceeds(db('alumno').doc('festivales/alumno').set(v2({ curso: ['m1', 'm1-e1', 'm2'] })));
  await assertFails(db('alumno').doc('festivales/alumno').set(v2({ curso: Array.from({ length: 41 }, (_, i) => 'm' + i) })));
  await assertFails(db('alumno').doc('festivales/alumno').set(v2({ curso: 'm1' })));
});
test('festivales · calendario: acepta los campos del directorio ampliado y valida sus valores', async () => {
  const amp = { cat: 'Industria', tags: ['XR', 'Stop Motion'], tipo: 'mercado', obras: ['serie', 'largo'], periodicidad: 'Anual', ultima: '2026 (edición 12)',
    actividad: 'activo', estreno: 'No aplica', calificador: '', consultado: '2026-12-30' };
  await assertSucceeds(conBitacora('principal', 'alta_festival', FC, (d, b, id) => b.set(d.doc(FC), { ...festCat('principal', amp), ultimaAccion: id })));
  for (const x of [{ tipo: 'fiesta' }, { obras: ['podcast'] }, { actividad: 'quizá' }, { consultado: '30/12/2026' }, { cat: 'Música' }])
    await assertFails(conBitacora('principal', 'editar_festival', FC, (d, b, id) => b.update(d.doc(FC), { ...x, actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
});

// ── Carga de recursos de profesores en Guías (30/12/2026) ─────────
const carga = (extra = {}) => ({ titulo: 'Guía de iluminación', resumen: 'Tres puntos y HDRI.', tipo: 'guia', audiencia: ['alumno', 'profesor'],
  estado: 'subiendo', enlace: '', origen: 'carga', archivo: { nombre: 'iluminacion.pdf', mime: 'application/pdf', bytes: 120000 },
  alcance: 'comunidad', materia: '', autor: 'profesor', creado: TS(), actualizado: TS(), ...extra });
const subida = (extra = {}) => ({ autor: 'profesor', recurso: 'rc1', nombre: 'iluminacion.pdf', mime: 'application/pdf', bytes: 120000, partes: 1, estado: 'cargando', creado: TS(), ...extra });
const MINI = 'data:image/jpeg;base64,' + 'A'.repeat(400);

test('Carga · profesor autorizado crea su recurso y sube el archivo por partes', async () => {
  await assertSucceeds(db('profesor').doc('recursos/rc1').set(carga({ miniatura: MINI })));
  await assertSucceeds(db('profesor').doc('subidas/sub_0000000001').set(subida()));
  await assertSucceeds(db('profesor').doc('subidas/sub_0000000001/partes/0').set({ d: 'QUJD' }));
  await assertFails(db('profesor').doc('subidas/sub_0000000001/partes/1').set({ d: 'QUJD' }));          // más partes que las declaradas
  await assertSucceeds(db('profesor').doc('subidas/sub_0000000001').update({ estado: 'lista' }));
  await assertFails(db('profesor').doc('subidas/sub_0000000001/partes/0').get());                      // nadie lee las partes
  await assertFails(db('profesor').doc('subidas/sub_0000000001').get());
});
test('Carga · profesor no autorizado, alumno y ExLAED no pueden cargar', async () => {
  await assertFails(db('profesor2').doc('recursos/rc2').set(carga({ autor: 'profesor2' })));
  await assertFails(db('alumno').doc('recursos/rc3').set(carga({ autor: 'alumno' })));
  await assertFails(db('exlaed').doc('recursos/rc4').set(carga({ autor: 'exlaed' })));
  await assertFails(db('profesor2').doc('recursos/rc5').set(recurso({ autor: 'profesor2' })));         // tampoco por enlace
});
test('Carga · el profesor no publica directo, no escribe campos del sistema ni miniaturas externas', async () => {
  await assertFails(db('profesor').doc('recursos/rc6').set(carga({ estado: 'publicado' })));
  await assertFails(db('profesor').doc('recursos/rc7').set(carga({ mensaje: 'Aprobado' })));
  await assertFails(db('profesor').doc('recursos/rc8').set(carga({ autorNombre: 'Otro nombre' })));
  await assertFails(db('profesor').doc('recursos/rc9').set(carga({ miniatura: 'https://example.com/pixel.png' })));
  await assertFails(db('profesor').doc('recursos/rc10').set(carga({ archivo: { nombre: 'x.pdf', mime: 'application/pdf', bytes: 10, driveId: 'abcdefghijklmn' } })));
  await assertFails(db('profesor').doc('recursos/rc11').set(carga({ archivo: { nombre: 'x.pdf', mime: 'application/pdf', bytes: 60000000 } })));
});
test('Carga · edita, reordena, reemplaza y pide eliminar solo sus recursos', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().doc('recursos/pub1').set({ titulo: 'Guía publicada', resumen: '', tipo: 'guia', audiencia: ['alumno'], estado: 'publicado', enlace: 'https://drive.google.com/file/d/abcdefghijk/view',
      origen: 'carga', archivo: { nombre: 'a.pdf', mime: 'application/pdf', bytes: 10, driveId: 'abcdefghijk' }, autor: 'profesor', autorNombre: 'Profe Prueba', creado: new Date(), actualizado: new Date(), mensaje: '' });
    await ctx.firestore().doc('recursos/ajeno').set({ titulo: 'De otro', resumen: '', tipo: 'guia', audiencia: ['alumno'], estado: 'publicado', enlace: 'https://drive.google.com/file/d/zzzzzzzzzzz/view',
      origen: 'carga', autor: 'principal', creado: new Date(), actualizado: new Date() });
  });
  const p = db('profesor');
  await assertSucceeds(p.doc('recursos/pub1').update({ orden: 3, actualizado: TS() }));                 // reordenar: sigue publicado
  await assertFails(p.doc('recursos/pub1').update({ titulo: 'Nuevo título', actualizado: TS() }));      // editar sin volver a revisión
  await assertSucceeds(p.doc('recursos/pub1').update({ titulo: 'Nuevo título', estado: 'en_revision', actualizado: TS() }));
  await assertFails(p.doc('recursos/pub1').update({ enlace: 'https://example.com/otro', estado: 'en_revision', actualizado: TS() }));
  await assertSucceeds(p.doc('recursos/pub1').update({ archivo: { nombre: 'b.pdf', mime: 'application/pdf', bytes: 20 }, estado: 'subiendo', actualizado: TS() }));
  await assertFails(p.doc('recursos/pub1').update({ estado: 'publicado', actualizado: TS() }));
  await assertSucceeds(p.doc('recursos/pub1').update({ estado: 'eliminar', actualizado: TS() }));
  await assertFails(p.doc('recursos/ajeno').update({ estado: 'eliminar', actualizado: TS() }));
  await assertFails(p.doc('recursos/pub1').delete());                                                    // borrar el documento lo hace el procesador
});
test('Carga · la evaluación solo la ve y la ajusta el administrador propietario', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().doc('recursos_eval/pub1').set({ clase: 'comunitario', puntaje: 9, razones: ['x'], notas: '', decision: 'pendiente' });
  });
  await assertFails(db('profesor').doc('recursos_eval/pub1').get());
  await assertFails(db('alumno').doc('recursos_eval/pub1').get());
  await assertFails(db('auxiliar').doc('recursos_eval/pub1').get());
  await assertSucceeds(db('principal').doc('recursos_eval/pub1').get());
  await assertFails(db('principal').doc('recursos_eval/pub1').update({ decision: 'publicar', notas: 'ok', revisado: TS(), revisadoPor: 'principal' }));   // sin bitácora
  await assertSucceeds(conBitacora('principal', 'evaluar_recurso', 'recursos/pub1', (d, b, id) =>
    b.update(d.doc('recursos_eval/pub1'), { decision: 'publicar', notas: 'Sirve a 3D y VFX', revisado: TS(), revisadoPor: 'principal', ultimaAccion: id })));
  await assertFails(db('profesor').doc('recursos_eval/nuevo').set({ clase: 'comunitario' }));
});
test('Carga · solo el propietario autoriza a un profesor para cargar; el profesor no se autoriza solo', async () => {
  await assertFails(db('profesor2').doc('perfiles_docentes/profesor2').set({ academias: ['animacion-3d', 'vfx'], lider: ['animacion-3d'], subir: true, actualizado: TS(), actualizadoPor: 'profesor2' }));
  await assertFails(conBitacora('auxiliar', 'autorizar_carga', 'perfiles_docentes/profesor2', (d, b, id) =>
    b.set(d.doc('perfiles_docentes/profesor2'), { academias: ['animacion-3d', 'vfx'], lider: ['animacion-3d'], subir: true, actualizado: TS(), actualizadoPor: 'auxiliar', ultimaAccion: id })));
  await assertSucceeds(conBitacora('principal', 'autorizar_carga', 'perfiles_docentes/profesor2', (d, b, id) =>
    b.set(d.doc('perfiles_docentes/profesor2'), { academias: ['animacion-3d', 'vfx'], lider: ['animacion-3d'], subir: true, actualizado: TS(), actualizadoPor: 'principal', ultimaAccion: id })));
});
test('Carga · el administrador publica, restringe o pide ajustes con bitácora; los alumnos solo ven lo publicado', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().doc('recursos/rev1').set({ titulo: 'Rúbrica del parcial', resumen: '', tipo: 'documento', audiencia: ['alumno'], estado: 'en_revision',
      enlace: 'https://drive.google.com/file/d/abcdefghijk/view', origen: 'carga', autor: 'profesor', creado: new Date(), actualizado: new Date() });
  });
  await assertFails(db('alumno').doc('recursos/rev1').get());
  await assertSucceeds(db('profesor').doc('recursos/rev1').get());
  await assertSucceeds(conBitacora('principal', 'editar_recurso', 'recursos/rev1', (d, b, id) =>
    b.update(d.doc('recursos/rev1'), { estado: 'ajustes', mensaje: 'Agrega una descripción para los alumnos.', actualizado: TS(), ultimaAccion: id })));
  await assertSucceeds(conBitacora('principal', 'publicar_recurso', 'recursos/rev1', (d, b, id) =>
    b.update(d.doc('recursos/rev1'), { estado: 'publicado', mensaje: '', actualizado: TS(), ultimaAccion: id })));
  await assertSucceeds(db('alumno').doc('recursos/rev1').get());
});


// ── Carga simplificada (31/12/2026): documentos e imágenes; videos solo como enlace de Drive u OneDrive ──
const DRIVE = { proveedor: 'drive', id: 'A1b2C3d4E5f6G7h8I9j0K1l2' };
const videoCarga = (extra = {}) => { const d = carga({ tipo: 'video', estado: 'en_revision', video: DRIVE, ...extra }); delete d.archivo; return d; };
test('Carga · formatos: documentos hasta 20 MB e imágenes hasta 10 MB; video, audio y ZIP no se suben', async () => {
  const p = db('profesor');
  await assertSucceeds(p.doc('recursos/f1').set(carga({ archivo: { nombre: 'g.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bytes: 20971520 } })));
  await assertSucceeds(p.doc('recursos/f2').set(carga({ archivo: { nombre: 'l.png', mime: 'image/png', bytes: 10485760 } })));
  await assertFails(p.doc('recursos/f3').set(carga({ archivo: { nombre: 'l.png', mime: 'image/png', bytes: 10485761 } })));
  await assertFails(p.doc('recursos/f4').set(carga({ archivo: { nombre: 'g.pdf', mime: 'application/pdf', bytes: 20971521 } })));
  for (const [n, mime] of [['v.mp4', 'video/mp4'], ['a.mp3', 'audio/mpeg'], ['z.zip', 'application/zip'], ['d.doc', 'application/msword'], ['g.gif', 'image/gif']])
    await assertFails(p.doc('recursos/f-' + n).set(carga({ archivo: { nombre: n, mime, bytes: 1000 } })));
  await assertSucceeds(p.doc('recursos/f1b').set(carga({ archivo: { nombre: 'g.pdf', mime: 'application/pdf', bytes: 5000000 } })));
  await assertFails(p.doc('subidas/sub_0000000009').set(subida({ recurso: 'f1b', mime: 'video/mp4', nombre: 'v.mp4' })));
  await assertFails(p.doc('subidas/sub_0000000010').set(subida({ recurso: 'f1b', partes: 46 })));
  await assertSucceeds(p.doc('subidas/sub_0000000011').set(subida({ recurso: 'f1b', bytes: 5000000, partes: 8 })));
});
test('Carga · video enlazado: Drive, OneDrive o el OneDrive de UDEM; nunca otros sitios ni junto a un archivo', async () => {
  const p = db('profesor');
  await assertSucceeds(p.doc('recursos/v1').set(videoCarga()));
  await assertSucceeds(p.doc('recursos/v2').set(videoCarga({ video: { proveedor: 'onedrive', url: 'https://onedrive.live.com/embed?resid=ABC%21123&authkey=!XYZ' } })));
  await assertSucceeds(p.doc('recursos/v3').set(videoCarga({ video: { proveedor: 'sharepoint', url: 'https://udemedumx-my.sharepoint.com/personal/profe_udem_edu/_layouts/15/embed.aspx?UniqueId=1234-abcd&embed=%7B%7D' } })));
  await assertFails(p.doc('recursos/v4').set(videoCarga({ video: { proveedor: 'sharepoint', url: 'https://otra-my.sharepoint.com/personal/x' } })));
  await assertFails(p.doc('recursos/v5').set(videoCarga({ video: { proveedor: 'onedrive', url: 'https://evil.example.com/embed?x' } })));
  await assertFails(p.doc('recursos/v6').set(videoCarga({ video: { proveedor: 'onedrive', url: 'https://onedrive.live.com/embed?x="><script>' } })));
  await assertFails(p.doc('recursos/v7').set(videoCarga({ video: { proveedor: 'drive', id: 'corto' } })));
  await assertFails(p.doc('recursos/v8').set(videoCarga({ video: { proveedor: 'youtube', id: 'A1b2C3d4E5f6G7h8I9j0K1l2' } })));
  await assertFails(p.doc('recursos/v9').set({ ...videoCarga(), archivo: { nombre: 'g.pdf', mime: 'application/pdf', bytes: 10 } }));   // no los dos
  await assertFails(p.doc('recursos/v10').set(videoCarga({ estado: 'subiendo' })));                     // un video no se procesa como archivo
  await assertFails(p.doc('recursos/v11').set(videoCarga({ estado: 'publicado' })));                    // pasa por revisión
  await assertFails(p.doc('recursos/v12').set(videoCarga({ tipo: 'guia' })));
  await assertFails(db('profesor2').doc('recursos/v13').set(videoCarga({ autor: 'profesor2' })));        // sin autorización
  // Editar el enlace vuelve a revisión; no se puede convertir en archivo
  await assertSucceeds(p.doc('recursos/v1').update({ video: { proveedor: 'drive', id: 'Z9y8X7w6V5u4T3s2R1q0P9o8' }, estado: 'en_revision', actualizado: TS() }));
  await assertFails(p.doc('recursos/v1').update({ archivo: { nombre: 'g.pdf', mime: 'application/pdf', bytes: 10 }, estado: 'subiendo', actualizado: TS() }));
  await assertFails(db('profesor2').doc('recursos/v1').update({ titulo: 'Otro', actualizado: TS() }));
});

// Reproduce el panel de Recursos: documento procesado (con su evaluación) y videos enlazados; publicar en un solo lote.
test('Carga · el panel publica documentos procesados y videos enlazados en un lote (bitácora + recurso + evaluación)', async () => {
  const PROC = { titulo: 'Guía de iluminación', resumen: 'Tres puntos y HDRI.', tipo: 'guia', audiencia: ['alumno', 'profesor'], estado: 'en_revision',
    origen: 'carga', alcance: 'comunidad', materia: '', orden: 1, autor: 'profesor', autorNombre: 'Profe Prueba', disciplina: 'Iluminación 3D', software: 'Autodesk Maya', semestre: 5,
    archivo: { nombre: 'iluminacion.pdf', mime: 'application/pdf', bytes: 2400000, driveId: 'AAAAAAAAAAAAAAAAAAAA', ver: 'https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAA/preview' },
    enlace: 'https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAA/view', miniatura: 'data:image/png;base64,' + 'A'.repeat(1000), creado: new Date(), actualizado: new Date() };
  const EVAL = { utilidad: 3, relevancia: 2, aplicabilidad: 2, alcance: 3, puntaje: 10, clase: 'comunitario', etiqueta: 'x', razones: ['a'], notas: '', decision: 'pendiente',
    evaluado: new Date(), reemplazo: false, revisado: null, revisadoPor: '' };
  const VID = { ...PROC, tipo: 'video', video: { proveedor: 'drive', id: 'A1b2C3d4E5f6G7h8I9j0K1l2' }, enlace: '' }; delete VID.archivo; delete VID.miniatura;
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore();
    await f.doc('recursos/pdoc').set(PROC); await f.doc('recursos_eval/pdoc').set(EVAL);
    await f.doc('recursos/pvid').set(VID); await f.doc('recursos_eval/pvid').set(EVAL);
    await f.doc('recursos/pvid2').set({ ...VID, video: { proveedor: 'sharepoint', url: 'https://udemedumx-my.sharepoint.com/:v:/g/personal/p/E1' } });   // sin evaluación todavía
    // Caso real del piloto: el administrador también es profesor autorizado y autor del recurso
    await f.doc('perfiles_docentes/principal').set({ academias: [], lider: [], subir: true });
    await f.doc('recursos/pdoc2').set({ ...PROC, autor: 'principal' }); await f.doc('recursos_eval/pdoc2').set(EVAL);
  });
  const publicar = (id, conEval) => conBitacora('principal', 'publicar_recurso', 'recursos/' + id, (d, b, acc) => {
    b.update(d.doc('recursos/' + id), { estado: 'publicado', audiencia: ['alumno', 'profesor'], mensaje: '', actualizado: TS(), ultimaAccion: acc });
    if (conEval) b.update(d.doc('recursos_eval/' + id), { decision: 'publicar', notas: 'Buena para 5.º', revisado: TS(), revisadoPor: 'principal', ultimaAccion: acc });
  });
  await assertSucceeds(publicar('pdoc', true));
  await assertSucceeds(publicar('pvid', true));
  await assertSucceeds(publicar('pvid2', false));
  await assertSucceeds(publicar('pdoc2', true));
});
test('Carga · YouTube solo con la declaración de video propio', async () => {
  const p = db('profesor');
  await assertSucceeds(p.doc('recursos/yt1').set(videoCarga({ video: { proveedor: 'youtube', id: 'dQw4w9WgXcQ', propio: true } })));
  await assertFails(p.doc('recursos/yt2').set(videoCarga({ video: { proveedor: 'youtube', id: 'dQw4w9WgXcQ' } })));
  await assertFails(p.doc('recursos/yt3').set(videoCarga({ video: { proveedor: 'youtube', id: 'dQw4w9WgXcQ', propio: false } })));
  await assertFails(p.doc('recursos/yt4').set(videoCarga({ video: { proveedor: 'youtube', id: 'corto', propio: true } })));
});

// ── Guías y procesos agrupados (31/12/2026) ─────────
const grupoCarga = (extra = {}) => { const d = carga({ tipo: 'guia', estructura: 'capitulos', estado: 'borrador', ...extra }); delete d.archivo; return d; };
const parteVideo = (grupo, n, extra = {}) => videoCarga({ grupo, parte: n, titulo: 'Capítulo ' + n, ...extra });
test('Grupos · el profesor autorizado crea su grupo y le agrega partes; nadie agrega partes a grupos ajenos', async () => {
  const p = db('profesor');
  await assertSucceeds(p.doc('recursos/g1').set(grupoCarga()));
  await assertSucceeds(p.doc('recursos/g1p1').set(parteVideo('g1', 1)));
  await assertSucceeds(p.doc('recursos/g1p2').set({ ...carga({ grupo: 'g1', parte: 2, titulo: 'Paso 2', tipo: 'documento' }) }));   // PDF que se sube por partes
  await assertFails(p.doc('recursos/g1x').set(grupoCarga({ estructura: 'curso' })));                       // estructura desconocida
  await assertFails(p.doc('recursos/g1y').set({ ...grupoCarga(), video: DRIVE }));                         // el grupo no lleva video
  await assertFails(p.doc('recursos/g1z').set(parteVideo('noexiste', 1)));
  await assertFails(p.doc('recursos/g1w').set(parteVideo('g1', 0)));
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('perfiles_docentes/profesor2').set({ academias: [], lider: [], subir: true }));
  await assertFails(db('profesor2').doc('recursos/ajena').set(parteVideo('g1', 3, { autor: 'profesor2' })));
  await assertFails(db('alumno').doc('recursos/g2').set(grupoCarga({ autor: 'alumno' })));
});
test('Grupos · reordenar no pide revisión; editar sí; la parte no cambia de grupo; el alumno solo ve lo publicado', async () => {
  const p = db('profesor');
  await assertSucceeds(p.doc('recursos/g3').set(grupoCarga()));
  await assertSucceeds(p.doc('recursos/g3p1').set(parteVideo('g3', 1)));
  await assertSucceeds(p.doc('recursos/g3p1').update({ parte: 2, actualizado: TS() }));
  await assertSucceeds(p.doc('recursos/g3p1').update({ titulo: 'Capítulo nuevo', estado: 'en_revision', actualizado: TS() }));
  await assertFails(p.doc('recursos/g3p1').update({ grupo: 'g1', actualizado: TS() }));
  await assertFails(p.doc('recursos/g3p1').update({ estado: 'publicado', actualizado: TS() }));
  await assertSucceeds(p.doc('recursos/g3').update({ estado: 'en_revision', estructura: 'flujo', actualizado: TS() }));
  await assertFails(db('alumno').doc('recursos/g3').get());
});
test('Grupos · la administración publica el grupo con todas sus partes en un lote; el alumno registra su avance', async () => {
  const p = db('profesor');
  await assertSucceeds(p.doc('recursos/g4').set(grupoCarga({ estado: 'en_revision' })));
  const partes = [];
  for (let n = 1; n <= 12; n++) { partes.push('g4p' + n); await assertSucceeds(p.doc('recursos/g4p' + n).set(parteVideo('g4', n))); }
  // Como el panel: lotes de hasta 5 documentos (Firestore limita las expresiones evaluadas por petición)
  const docs = ['g4', ...partes];
  for (let i = 0; i < docs.length; i += 5) {
    await assertSucceeds(conBitacora('principal', 'publicar_recurso', 'recursos/g4', (d, b, id) =>
      docs.slice(i, i + 5).forEach((x) => b.update(d.doc('recursos/' + x), { estado: 'publicado', audiencia: ['alumno'], mensaje: '', actualizado: TS(), ultimaAccion: id }))));
  }
  await assertSucceeds(db('alumno').doc('recursos/g4').get());
  await assertSucceeds(db('alumno').collection('recursos').where('grupo', '==', 'g4').where('estado', '==', 'publicado').where('audiencia', 'array-contains', 'alumno').get());
  // Una decisión no admite audiencias ni estados inventados, ni se toma sin bitácora
  await assertFails(conBitacora('principal', 'publicar_recurso', 'recursos/g4p1', (d, b, id) =>
    b.update(d.doc('recursos/g4p1'), { estado: 'publicado', audiencia: ['todos'], actualizado: TS(), ultimaAccion: id })));
  await assertFails(db('principal').doc('recursos/g4p1').update({ estado: 'archivado', actualizado: TS() }));
  // Avance
  await assertSucceeds(db('alumno').doc('avance_recursos/alumno').set({ grupos: { g4: ['g4p1', 'g4p2'] }, actualizado: TS() }));
  await assertSucceeds(db('alumno').doc('avance_recursos/alumno').get());
  await assertFails(db('exlaed').doc('avance_recursos/alumno').get());
  await assertFails(db('exlaed').doc('avance_recursos/alumno').set({ grupos: {}, actualizado: TS() }));
  await assertFails(db('alumno').doc('avance_recursos/alumno').set({ grupos: {}, otra: 1, actualizado: TS() }));
});
test('Grupos · el administrador que también es profesor autorizado arma su guía y la envía a revisión', async () => {
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc('perfiles_docentes/principal').set({ academias: [], lider: [], subir: true }));
  const a = db('principal');
  await assertSucceeds(a.doc('recursos/ga').set(grupoCarga({ autor: 'principal' })));
  for (let n = 1; n <= 6; n++) await assertSucceeds(a.doc('recursos/ga' + n).set(parteVideo('ga', n, { autor: 'principal' })));
  await assertSucceeds(a.doc('recursos/ga2').update({ parte: 3, actualizado: TS() }));                        // reordenar
  await assertSucceeds(a.doc('recursos/ga3').update({ titulo: 'Capítulo editado', estado: 'en_revision', actualizado: TS() }));
  await assertSucceeds(a.doc('recursos/ga').update({ estado: 'en_revision', actualizado: TS() }));            // enviar a revisión
  await assertSucceeds(a.doc('recursos/ga4').update({ estado: 'eliminar', actualizado: TS() }));              // retirar una parte
  // Después de una decisión (ultimaAccion guardada), el autor sigue pudiendo editar sin bitácora
  await assertSucceeds(conBitacora('principal', 'editar_recurso', 'recursos/ga', (d, b, id) =>
    b.update(d.doc('recursos/ga'), { estado: 'ajustes', audiencia: ['alumno', 'profesor'], mensaje: 'Agrega el capítulo final.', actualizado: TS(), ultimaAccion: id })));
  await assertSucceeds(a.doc('recursos/ga').update({ titulo: 'Rigging facial completo', estado: 'en_revision', actualizado: TS() }));
});
