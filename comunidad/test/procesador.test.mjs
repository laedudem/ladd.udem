// Pruebas del procesador · Comunidad LAED · Fase 3
// Carga Nucleo.gs y Procesador.gs tal como corren en Apps Script, pero con Firestore, Authentication,
// el correo y las propiedades del script simulados en memoria. Así se comprueba el flujo completo
// sin proyecto real ni credenciales.
// Correr:  node --test test/procesador.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const leer = (f) => readFileSync(new URL('../procesador/' + f, import.meta.url), 'utf8');
let ctx, db, cuentas, correos, enlaces, props, reloj;

function nuevoContexto() {
  db = new Map(); cuentas = new Map(); correos = []; enlaces = []; props = new Map(); reloj = Date.parse('2027-01-10T12:00:00Z');
  const TS = { __serverTimestamp: true };
  const ahora = () => new Date(reloj);
  const copia = (o) => JSON.parse(JSON.stringify(o), (k, v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v) : v));
  const compara = (a, op, b) => {
    const x = a instanceof Date ? a.getTime() : a, y = b instanceof Date ? b.getTime() : b;
    return op === '==' ? x === y : op === '>' ? x > y : op === '>=' ? x >= y : op === 'in' ? b.includes(a) : false;
  };
  let uidN = 0;
  const S = {
    TS,
    cfg_: () => ({ proyecto: 'demo', adminCorreo: 'coordinacion@udem.edu', invitarPadron: props.get('INVITAR_PADRON') === 'si',
      invitacionesDia: Number(props.get('INVITACIONES_DIA') || 100), hojaPadron: '' }),
    fsObtener: (ruta) => (db.has(ruta) ? Object.assign(copia(db.get(ruta)), { __id: ruta.split('/').pop(), __ruta: ruta }) : null),
    fsConsultar: (col, filtros = [], limite = 500) => [...db.entries()]
      .filter(([r]) => r.split('/').length === 2 && r.startsWith(col + '/'))
      .map(([r, d]) => Object.assign(copia(d), { __id: r.split('/')[1], __ruta: r }))
      .filter((d) => filtros.every(([c, op, v]) => d[c] !== undefined && compara(d[c], op, v)))
      .slice(0, limite),
    fsLote: (cambios) => {
      for (const c of cambios) if (c.crear && db.has(c.ruta)) throw new Error('ya existe: ' + c.ruta);
      for (const c of cambios) {
        const datos = {};
        for (const [k, v] of Object.entries(c.datos || {})) datos[k] = v === TS ? ahora() : v;
        const base = c.unir && db.has(c.ruta) ? db.get(c.ruta) : {};
        const nuevo = Object.assign({}, base, datos);
        for (const [k, els] of Object.entries(c.agregarA || {})) nuevo[k] = [...(nuevo[k] || []), ...els];
        db.set(c.ruta, nuevo);
      }
    },
    bitacora_: (accion, objetivo, detalle) => ({ ruta: 'auditoria/proc_' + Math.random().toString(36).slice(2), datos: { accion, actor: 'procesador', objetivo, detalle, fecha: TS }, crear: true }),
    cuentaPorCorreo: (c) => [...cuentas.values()].find((u) => u.email === String(c).toLowerCase()) || null,
    cuentaPorUid: (uid) => cuentas.get(uid) || null,
    crearCuenta: (correo) => {
      const uid = 'u' + (++uidN);
      cuentas.set(uid, { localId: uid, email: correo.toLowerCase(), emailVerified: false, disabled: false, createdAt: String(reloj), passwordUpdatedAt: reloj });
      return uid;
    },
    actualizarCuenta: (uid, c) => {
      const u = cuentas.get(uid);
      if ('disableUser' in c) u.disabled = c.disableUser;
      if ('emailVerified' in c) u.emailVerified = c.emailVerified;
      if ('email' in c) u.email = c.email;
      if ('validSince' in c) u.validSince = c.validSince;
    },
    deshabilitarCuenta: (uid) => { cuentas.get(uid).disabled = true; cuentas.get(uid).validSince = String(Math.floor(reloj / 1000)); },
    enviarEnlaceContrasena: (correo) => {
      const hoy = 'ENVIOS_x', n = Number(props.get(hoy) || 0);
      if (n >= Number(props.get('INVITACIONES_DIA') || 100)) return false;
      props.set(hoy, String(n + 1)); enlaces.push(correo); return true;
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    MailApp: { sendEmail: (m) => correos.push(m) },
    Utilities: { formatDate: () => 'x', getUuid: () => Math.random().toString(36) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'coordinacion@udem.edu' }) },
    console: { log() {}, error: (m) => { throw new Error(m); } },
    Date, JSON, Math, Object, String, Number, Array, parseInt, RegExp, Error
  };
  ctx = vm.createContext(S);
  vm.runInContext(leer('Nucleo.gs'), ctx);
  vm.runInContext(leer('Procesador.gs'), ctx);
  // cupoDisponible_ usa la misma clave que la simulación de enviarEnlaceContrasena.
  vm.runInContext("cupoDisponible_ = function () { var p = PropertiesService.getScriptProperties(); return parseInt(p.getProperty('ENVIOS_x') || '0', 10) < cfg_().invitacionesDia; };", ctx);
}
const ciclo = () => { reloj += 5 * 60 * 1000; vm.runInContext('procesar()', ctx); };
const en = (ruta) => db.get(ruta);
const envios = () => correos.filter((c) => !/nueva solicitud/.test(c.subject));
const bitacora = () => [...db.entries()].filter(([r]) => r.startsWith('auditoria/')).map(([, d]) => d);
const padron = (clave, d) => db.set('padron/' + clave, { clave, estado: 'activo', origen: 'carga', actualizado: new Date(0), ...d });
const solicitud = (id, d) => db.set('solicitudes/' + id, { estado: 'nueva', creado: new Date(reloj), ...d });

beforeEach(() => {
  nuevoContexto();
  padron('100001', { nombre: 'Eva Prueba', rol: 'alumno', correo: 'eva.prueba@udem.edu' });
  padron('200001', { nombre: 'Ana Prueba', rol: 'exlaed', correo: 'ana@example.com', generacion: 2019 });
  padron('P30001', { nombre: 'Pablo Profe', rol: 'profesor', correo: 'pablo.profe@udem.edu' });
});

/* ── Solicitar acceso ─────────────────────────────────────── */
test('coincide con el padrón: crea cuenta «invitada», manda el enlace y no usa la matrícula como contraseña', () => {
  solicitud('s1', { nombre: 'Eva Prueba', clave: '100001', correo: 'Eva.Prueba@udem.edu', tipo: 'alumno' });
  ciclo();
  assert.equal(en('solicitudes/s1').estado, 'invitacion_enviada');
  const uid = en('padron/100001').uid;
  assert.ok(uid);
  assert.deepEqual({ clave: en('miembros/' + uid).clave, rol: en('miembros/' + uid).rol, estado: en('miembros/' + uid).estado }, { clave: '100001', rol: 'alumno', estado: 'invitada' });
  assert.deepEqual(enlaces, ['eva.prueba@udem.edu']);
  const pwd = vm.runInContext('contrasenaAleatoria([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40])', ctx);
  assert.equal(pwd.length, 40); assert.ok(!pwd.includes('100001'));
});

test('no coincide (correo distinto): queda «pendiente», sin cuenta ni correo', () => {
  solicitud('s2', { nombre: 'Eva Prueba', clave: '100001', correo: 'otra@gmail.com', tipo: 'alumno' });
  ciclo();
  assert.equal(en('solicitudes/s2').estado, 'pendiente');
  assert.match(en('solicitudes/s2').notaInterna, /correo no coincide/);
  assert.equal(cuentas.size, 0); assert.equal(enlaces.length, 0);
});

test('no coincide (clave fuera del padrón o tipo distinto): «pendiente»', () => {
  solicitud('s3', { nombre: 'Nadie', clave: '999999', correo: 'nadie@example.com', tipo: 'exlaed' });
  solicitud('s4', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'alumno' });
  ciclo();
  assert.equal(en('solicitudes/s3').estado, 'pendiente');
  assert.equal(en('solicitudes/s4').estado, 'pendiente');
  assert.equal(cuentas.size, 0);
});

test('solicitud repetida de alguien con cuenta: solo se reenvía el enlace, no se duplica la cuenta', () => {
  solicitud('s5', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  solicitud('s5b', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });  // p. ej. tras borrar la primera
  ciclo();
  assert.equal(cuentas.size, 1);
  assert.equal(en('solicitudes/s5b').estado, 'invitacion_enviada');
  assert.deepEqual(enlaces, ['ana@example.com', 'ana@example.com']);
});

test('cuenta bloqueada: la solicitud va a revisión y no se manda nada', () => {
  solicitud('s6', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  const uid = en('padron/200001').uid;
  db.set('miembros/' + uid, { ...en('miembros/' + uid), estado: 'bloqueada', actualizado: new Date(reloj + 1000) });
  ciclo();
  assert.equal(cuentas.get(uid).disabled, true, 'la cuenta queda deshabilitada');
  enlaces.length = 0;
  solicitud('s6b', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal(en('solicitudes/s6b').estado, 'pendiente');
  assert.match(en('solicitudes/s6b').notaInterna, /bloqueada/);
  assert.equal(enlaces.length, 0);
});

test('cupo diario agotado: la solicitud espera como «nueva» y sale al día siguiente', () => {
  props.set('INVITACIONES_DIA', '1');
  solicitud('a', { nombre: 'Eva Prueba', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'alumno' });
  solicitud('b', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal(enlaces.length, 1);
  assert.equal([en('solicitudes/a').estado, en('solicitudes/b').estado].filter((e) => e === 'nueva').length, 1);
  props.set('ENVIOS_x', '0');   // nuevo día
  ciclo();
  assert.equal(enlaces.length, 2);
});

/* ── Aprobación manual y activación ───────────────────────── */
test('aprobada en el módulo sin padrón: alta manual en el padrón, cuenta e invitación', () => {
  db.set('solicitudes/m1', { nombre: 'Luis Nuevo', clave: '300009', correo: 'luis@example.com', tipo: 'exlaed', estado: 'aprobada', rolAsignado: 'exlaed' });
  ciclo();
  assert.equal(en('padron/300009').origen, 'alta_manual');
  assert.equal(en('solicitudes/m1').estado, 'invitacion_enviada');
  assert.deepEqual(enlaces, ['luis@example.com']);
});

test('aprobada pero la clave ya está en el padrón con otro correo: vuelve a revisión', () => {
  db.set('solicitudes/m2', { nombre: 'Eva Prueba', clave: '100001', correo: 'falsa@example.com', tipo: 'alumno', estado: 'aprobada', rolAsignado: 'alumno' });
  ciclo();
  assert.equal(en('solicitudes/m2').estado, 'en_revision');
  assert.equal(cuentas.size, 0);
});

test('al crear su contraseña, la cuenta pasa a «activa» y su correo queda verificado', () => {
  solicitud('s7', { nombre: 'Eva Prueba', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'alumno' });
  ciclo();
  const uid = en('padron/100001').uid;
  ciclo();
  assert.equal(en('miembros/' + uid).estado, 'invitada', 'sin contraseña propia sigue invitada');
  cuentas.get(uid).passwordUpdatedAt = reloj + 10 * 60 * 1000;   // usó el enlace
  ciclo(); ciclo();
  assert.equal(en('miembros/' + uid).estado, 'activa');
  assert.equal(cuentas.get(uid).emailVerified, true);
});

/* ── Cambios en el padrón y en las fichas ─────────────────── */
test('paso de Alumno a ExLAED: cambia el rol y se reinvita al correo personal', () => {
  solicitud('s8', { nombre: 'Eva Prueba', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'alumno' });
  ciclo();
  const uid = en('padron/100001').uid;
  db.set('padron/100001', { ...en('padron/100001'), rol: 'exlaed', correo: 'eva.personal@example.com', generacion: 2027, actualizado: new Date(reloj + 1000) });
  enlaces.length = 0;
  ciclo();
  assert.equal(en('miembros/' + uid).rol, 'exlaed');
  assert.equal(cuentas.get(uid).email, 'eva.personal@example.com');
  assert.equal(cuentas.get(uid).emailVerified, false);
  assert.deepEqual(enlaces, ['eva.personal@example.com']);
});

test('baja en el padrón: ficha «baja», cuenta deshabilitada y sesiones cerradas', () => {
  solicitud('s9', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  const uid = en('padron/200001').uid;
  db.set('padron/200001', { ...en('padron/200001'), estado: 'baja', actualizado: new Date(reloj + 1000) });
  ciclo();
  assert.equal(en('miembros/' + uid).estado, 'baja');
  assert.equal(cuentas.get(uid).disabled, true);
  assert.ok(cuentas.get(uid).validSince);
});

test('reactivar una ficha suspendida vuelve a habilitar la cuenta', () => {
  solicitud('s10', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  const uid = en('padron/200001').uid;
  db.set('miembros/' + uid, { ...en('miembros/' + uid), estado: 'suspendida', actualizado: new Date(reloj + 1000) });
  ciclo();
  assert.equal(cuentas.get(uid).disabled, true);
  db.set('miembros/' + uid, { ...en('miembros/' + uid), estado: 'activa', actualizado: new Date(reloj + 1000) });
  ciclo();
  assert.equal(cuentas.get(uid).disabled, false);
});

test('invitaciones del padrón: apagadas por defecto; con INVITAR_PADRON=si salen solas', () => {
  db.set('padron/100001', { ...en('padron/100001'), actualizado: new Date(reloj) });
  ciclo();
  assert.equal(enlaces.length, 0);
  props.set('INVITAR_PADRON', 'si');
  db.set('padron/100001', { ...en('padron/100001'), actualizado: new Date(reloj) });
  ciclo();
  assert.deepEqual(enlaces, ['eva.prueba@udem.edu']);
});

/* ── Prácticas (búsqueda de profesores corregida) ─────────── */
function practica(extra) {
  db.set('practicas/p1', { matricula: '100001', nombre: 'Eva Prueba', correo: 'eva.prueba@udem.edu', semestre: 7, area: 'Animación 3D',
    portafolio: 'https://www.artstation.com/eva', motivo: 'Me interesa su pipeline.', estudio_id: 'est1', estudio_nombre: 'Estudio Uno',
    convenio: true, estado: 'enviando', aprobado_por: 'P30001', envio_autorizado_por: 'P30001', creado: new Date(0), actualizado: new Date(0),
    historial: [{ estado: 'pendiente' }, { estado: 'en_revision' }, { estado: 'aprobada' }, { estado: 'enviando' }], ...extra });
}
function profesorActivo() {
  db.set('miembros/uP', { clave: 'P30001', rol: 'profesor', estado: 'activa' });
  db.set('estudios_privado/est1', { activo: true, correo_practicas: 'practicas@estudio.example', nombre_contacto: 'Mara' });
}

test('prácticas: aprobada por un profesor activo → se envía al estudio y al alumno, y queda «enviada»', () => {
  profesorActivo(); practica();
  ciclo();
  assert.equal(en('practicas/p1').estado, 'enviada');
  assert.equal(en('practicas/p1').historial.at(-1).estado, 'enviada');
  assert.deepEqual(envios().map((c) => c.to), ['practicas@estudio.example', 'eva.prueba@udem.edu']);
  assert.equal(envios()[0].replyTo, 'eva.prueba@udem.edu');
});

test('prácticas: quien aprobó no es profesor (clave de alumno) → «error_envio» y nada sale', () => {
  profesorActivo(); db.set('miembros/uA', { clave: '100001', rol: 'alumno', estado: 'activa' });
  practica({ aprobado_por: '100001' });
  ciclo();
  assert.equal(en('practicas/p1').estado, 'error_envio');
  assert.match(en('practicas/p1').historial.at(-1).nota, /no es una cuenta de profesor/);
  assert.equal(envios().length, 0);
});

test('prácticas: profesor suspendido o portafolio con acortador → «error_envio»', () => {
  profesorActivo(); db.set('miembros/uP', { clave: 'P30001', rol: 'profesor', estado: 'suspendida' });
  practica();
  ciclo();
  assert.equal(en('practicas/p1').estado, 'error_envio');
  nuevoContexto(); profesorActivo(); practica({ portafolio: 'https://bit.ly/abc' });
  ciclo();
  assert.match(en('practicas/p1').historial.at(-1).nota, /portafolio/);
});

test('prácticas: aviso de solicitud nueva a la coordinación, una sola vez', () => {
  db.set('practicas/p2', { matricula: '100001', nombre: 'Eva Prueba', semestre: 7, estudio_nombre: 'Estudio http://x.com', area: 'FX', estado: 'pendiente', creado: new Date(reloj) });
  ciclo(); ciclo();
  const avisos = correos.filter((c) => /nueva solicitud/.test(c.subject));
  assert.equal(avisos.length, 1);
  assert.ok(!/http:\/\//.test(avisos[0].subject), 'los enlaces que escribió el alumno van desactivados');
});

/* ── Bitácora y padrón ────────────────────────────────────── */
test('cada decisión del procesador queda en la bitácora con actor «procesador»', () => {
  solicitud('s11', { nombre: 'Eva Prueba', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'alumno' });
  solicitud('s12', { nombre: 'Otra', clave: '999998', correo: 'otra@example.com', tipo: 'alumno' });
  ciclo();
  const acc = bitacora().map((b) => b.accion);
  assert.ok(acc.includes('crear_cuenta') && acc.includes('aprobar_solicitud') && acc.includes('revisar_solicitud'));
  assert.ok(bitacora().every((b) => b.actor === 'procesador'));
});

test('validación de filas del padrón: mismos criterios que las reglas', () => {
  const v = (f) => vm.runInContext('validarFilaPadron(' + JSON.stringify(f) + ', 2027)', ctx);
  assert.equal(v({ clave: '100001', nombre: 'Eva Prueba', rol: 'alumno', correo: 'eva@udem.edu' }).ok, true);
  assert.equal(v({ clave: '100001', nombre: 'Eva Prueba', rol: 'alumno', correo: 'eva@gmail.com' }).ok, false);
  assert.equal(v({ clave: '200001', nombre: 'Ana', rol: 'exlaed', correo: 'ana@gmail.com', generacion: 2019 }).ok, true);
  assert.equal(v({ clave: '200001', nombre: 'Ana', rol: 'exlaed', correo: 'ana@gmail.com' }).ok, false);
  assert.equal(v({ clave: '1', nombre: 'X', rol: 'otro', correo: 'x' }).errores.length >= 3, true);
});

/* ── Historial de aprobaciones ────────────────────────────── */
const aprobacion = (uid) => en('aprobaciones/apr_' + uid);

test('historial: una solicitud que coincide deja su registro automático en el mismo paso que la cuenta', () => {
  solicitud('h1', { nombre: 'Eva Prueba', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'alumno' });
  ciclo();
  const uid = en('padron/100001').uid, r = aprobacion(uid);
  assert.ok(r, 'existe el registro');
  assert.deepEqual({ nombre: r.nombre, correo: r.correo, rol: r.rol, clave: r.clave, origen: r.origen, aprobadoPor: r.aprobadoPor, solicitud: r.solicitud },
    { nombre: 'Eva Prueba', correo: 'eva.prueba@udem.edu', rol: 'alumno', clave: '100001', origen: 'padron_solicitud', aprobadoPor: 'procesador', solicitud: 'h1' });
  assert.match(r.aprobadoPorNombre, /padrón/);
  assert.ok(r.aprobado instanceof Date && r.registrado instanceof Date);
});

test('historial: una solicitud aprobada en el módulo guarda quién la aprobó, con su nombre, y cuándo', () => {
  padron('P90001', { nombre: 'Christian Coordinador', rol: 'profesor', correo: 'coord@udem.edu', uid: 'adm1' });
  db.set('miembros/adm1', { clave: 'P90001', rol: 'profesor', estado: 'activa', admin: 'principal' });
  const cuando = new Date('2027-01-09T18:30:00Z');
  db.set('solicitudes/h2', { nombre: 'Luis Nuevo', clave: '300009', correo: 'luis@example.com', tipo: 'exlaed', estado: 'aprobada',
    rolAsignado: 'exlaed', revisadoPor: 'adm1', revisado: cuando });
  ciclo();
  const uid = en('padron/300009').uid, r = aprobacion(uid);
  assert.equal(r.origen, 'solicitud_aprobada');
  assert.equal(r.aprobadoPor, 'adm1');
  assert.equal(r.aprobadoPorNombre, 'Christian Coordinador');
  assert.equal(r.aprobado.getTime(), cuando.getTime());
  assert.equal(r.rol, 'exlaed');
});

test('historial: el registro no cambia después; los cambios de rol y de estado quedan en la bitácora de la cuenta', () => {
  solicitud('h3', { nombre: 'Eva Prueba', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'alumno' });
  ciclo();
  const uid = en('padron/100001').uid, antes = JSON.stringify(aprobacion(uid));
  db.set('padron/100001', { ...en('padron/100001'), rol: 'exlaed', correo: 'eva.personal@example.com', generacion: 2027, actualizado: new Date(reloj + 1000) });
  ciclo();
  db.set('padron/100001', { ...en('padron/100001'), estado: 'baja', actualizado: new Date(reloj + 1000) });
  ciclo();
  assert.equal(JSON.stringify(aprobacion(uid)), antes, 'el registro original queda igual');
  const traza = bitacora().filter((b) => b.objetivo === 'miembros/' + uid).map((b) => b.accion);
  assert.ok(traza.includes('cambiar_rol') && traza.includes('dar_baja') && traza.includes('suspender'));
  assert.equal(en('miembros/' + uid).estado, 'baja');
});

test('historial: reenviar el enlace a alguien con cuenta no crea un segundo registro', () => {
  solicitud('h4', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  solicitud('h4b', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal([...db.keys()].filter((k) => k.startsWith('aprobaciones/')).length, 1);
});

test('historial: reconstruirAprobaciones crea los registros que faltan, una sola vez, sin tocar las cuentas', () => {
  // Cuentas aprobadas antes de que existiera el historial.
  padron('P90001', { nombre: 'Christian Coordinador', rol: 'profesor', correo: 'coord@udem.edu', uid: 'adm1' });
  db.set('miembros/adm1', { clave: 'P90001', rol: 'profesor', estado: 'activa', admin: 'principal', creado: new Date('2026-12-26T13:20:00Z') });
  padron('200001', { nombre: 'Ana Prueba', rol: 'exlaed', correo: 'ana@example.com', generacion: 2019, uid: 'u9' });
  db.set('miembros/u9', { clave: '200001', rol: 'exlaed', estado: 'activa', creado: new Date('2026-12-26T14:00:00Z') });
  db.set('solicitudes/x9', { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed', estado: 'invitacion_enviada',
    procesado: new Date('2026-12-26T13:59:00Z') });
  const fichas = JSON.stringify([en('miembros/adm1'), en('miembros/u9')]);
  vm.runInContext('reconstruirAprobaciones()', ctx);
  vm.runInContext('reconstruirAprobaciones()', ctx);
  assert.equal([...db.keys()].filter((k) => k.startsWith('aprobaciones/')).length, 2);
  assert.equal(aprobacion('adm1').origen, 'alta_principal');
  assert.equal(aprobacion('u9').origen, 'padron_solicitud');
  assert.equal(aprobacion('u9').aprobado.toISOString(), '2026-12-26T13:59:00.000Z');
  assert.equal(aprobacion('u9').reconstruido, true);
  assert.equal(JSON.stringify([en('miembros/adm1'), en('miembros/u9')]), fichas, 'las fichas no cambian');
});
