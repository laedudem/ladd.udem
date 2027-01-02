// Pruebas del procesador · Comunidad LAED · Fases 3 y 4
// Carga Nucleo.gs y Procesador.gs tal como corren en Apps Script, pero con Firestore, Authentication,
// el correo y las propiedades del script simulados en memoria. Así se comprueba el flujo completo
// sin proyecto real ni credenciales.
// Correr:  node --test test/procesador.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const leer = (f) => readFileSync(new URL('../procesador/' + f, import.meta.url), 'utf8');
let ctx, db, cuentas, correos, enlaces, props, reloj, drive;

function nuevoContexto() {
  drive = []; db = new Map(); cuentas = new Map(); correos = []; enlaces = []; props = new Map(); reloj = Date.parse('2027-01-10T12:00:00Z');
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
      invitacionesDia: Number(props.get('INVITACIONES_DIA') || 100), hojaPadron: '',
      avisos: props.get('AVISOS') === 'si', avisosPorHora: 5, resumenHora: 8, panel: 'https://demo.web.app/solicitudes',
      carpetaCatalogos: props.get('CATALOGOS_CARPETA_ID') || '', carpetaRecursos: props.get('RECURSOS_CARPETA_ID') || '' }),
    fsObtener: (ruta) => (db.has(ruta) ? Object.assign(copia(db.get(ruta)), { __id: ruta.split('/').pop(), __ruta: ruta }) : null),
    fsConsultar: (col, filtros = [], limite = 500) => [...db.entries()]
      .filter(([r]) => r.split('/').length === 2 && r.startsWith(col + '/'))
      .map(([r, d]) => Object.assign(copia(d), { __id: r.split('/')[1], __ruta: r }))
      .filter((d) => filtros.every(([c, op, v]) => d[c] !== undefined && compara(d[c], op, v)))
      .slice(0, limite),
    fsLote: (cambios) => {
      for (const c of cambios) if (c.crear && db.has(c.ruta)) throw new Error('ya existe: ' + c.ruta);
      for (const c of cambios) {
        if (c.borrar) { db.delete(c.ruta); continue; }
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
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v), deleteProperty: (k) => props.delete(k) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    MailApp: { sendEmail: (m) => correos.push(m) },
    DriveApp: { getFolderById: (id) => { if (id !== 'carpeta1') throw new Error('sin acceso a la carpeta'); let i = 0;
      return { getFiles: () => ({ hasNext: () => i < drive.length, next: () => { const f = drive[i++]; return { getName: () => f.nombre, getBlob: () => ({ getDataAsString: () => f.texto }) }; } }) }; } },
    Utilities: { DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, texto) => [...createHash('sha256').update(texto, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
      formatDate: (d, tz, f) => f === "yyyy-MM-dd'T'HH" ? new Date(d).toISOString().slice(0, 13)
      : f === 'dd/MM/yyyy HH:mm' ? new Date(d).toISOString().slice(0, 16) : 'x', getUuid: () => Math.random().toString(36) },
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
  // La fila que cambió se invita en su ciclo; el resto del padrón sin cuenta, por prioridad (ExLAED primero)
  assert.deepEqual(enlaces, ['ana@example.com', 'eva.prueba@udem.edu', 'pablo.profe@udem.edu']);
});

test('invitaciones pendientes: ExLAED primero, hasta el cupo diario, y continúan al día siguiente', () => {
  for (let i = 1; i <= 4; i++) padron('30000' + i, { nombre: 'Alumno ' + i, rol: 'alumno', correo: 'alumno' + i + '@udem.edu' });
  for (let i = 1; i <= 3; i++) padron('40000' + i, { nombre: 'Ex ' + i, rol: 'exlaed', correo: 'ex' + i + '@gmail.com', generacion: 2018 });
  padron('500001', { nombre: 'Baja', rol: 'exlaed', correo: 'baja@gmail.com', estado: 'baja' });
  props.set('INVITAR_PADRON', 'si'); props.set('INVITACIONES_DIA', '5');
  ciclo();
  assert.deepEqual(enlaces, ['ana@example.com', 'ex1@gmail.com', 'ex2@gmail.com', 'ex3@gmail.com', 'eva.prueba@udem.edu']);
  ciclo(); assert.equal(enlaces.length, 5);                                   // sin cupo: nadie más hoy
  props.set('ENVIOS_x', '0');                                                  // día siguiente
  ciclo();
  assert.deepEqual(enlaces.slice(5), ['alumno1@udem.edu', 'alumno2@udem.edu', 'alumno3@udem.edu', 'alumno4@udem.edu', 'pablo.profe@udem.edu']);
  assert.ok(!enlaces.includes('baja@gmail.com'));
  props.set('ENVIOS_x', '0'); const n = enlaces.length; ciclo(); assert.equal(enlaces.length, n);   // ya no hay pendientes
});

/* ── Alta manual desde el panel del propietario (Cuentas) ── */
test('alta manual del propietario: se invita aunque INVITAR_PADRON esté apagado y el colaborador queda como auxiliar', () => {
  db.set('padron/P40001', { clave: 'P40001', nombre: 'Ana Colaboradora', rol: 'profesor', correo: 'ana.colabora@udem.edu', estado: 'activo',
    origen: 'alta_manual', invitar: true, nivel: 'auxiliar', altaPor: 'uPrincipal', actualizado: new Date(reloj) });
  ciclo();
  assert.deepEqual(enlaces, ['ana.colabora@udem.edu']);
  const uid = [...cuentas.values()].find((u) => u.email === 'ana.colabora@udem.edu').localId;
  assert.equal(en('miembros/' + uid).admin, 'auxiliar');
  assert.equal(en('miembros/' + uid).rol, 'profesor');
  assert.equal(en('padron/P40001').invitar, false, 'la marca se apaga para no reinvitar en cada ciclo');
  assert.ok(bitacora().some((b) => b.accion === 'invitar_cuenta' && b.objetivo === 'padron/P40001'));
  assert.equal(en('aprobaciones/apr_' + uid).origen, 'alta_principal');
});

test('alta manual: un profesor sin nivel no recibe administración; el nivel nunca se aplica a otro rol', () => {
  const fichaNueva = vm.runInContext('fichaNueva', ctx);
  assert.equal(fichaNueva({ clave: 'P1', rol: 'profesor', origen: 'alta_manual' }, 0).admin, undefined);
  assert.equal(fichaNueva({ clave: 'A1', rol: 'alumno', origen: 'alta_manual', nivel: 'auxiliar' }, 0).admin, undefined);
  assert.equal(fichaNueva({ clave: 'P2', rol: 'profesor', origen: 'carga', nivel: 'auxiliar' }, 0).admin, undefined, 'solo el alta del panel');
  assert.equal(fichaNueva({ clave: 'P3', rol: 'profesor', origen: 'alta_manual', nivel: 'principal' }, 0).admin, undefined, 'nunca principal');
});

test('reenviar invitación desde el panel: solo a una cuenta que no está suspendida', () => {
  db.set('padron/P40002', { clave: 'P40002', nombre: 'Luis Profe', rol: 'profesor', correo: 'luis.profe@udem.edu', estado: 'activo',
    origen: 'alta_manual', invitar: true, actualizado: new Date(reloj) });
  ciclo();
  const uid = en('padron/P40002').uid;
  assert.ok(uid);
  enlaces.length = 0;
  db.set('padron/P40002', { ...en('padron/P40002'), invitar: true, actualizado: new Date(reloj) });
  ciclo();
  assert.deepEqual(enlaces, ['luis.profe@udem.edu']);
  enlaces.length = 0;
  db.set('miembros/' + uid, { ...en('miembros/' + uid), estado: 'suspendida' });
  db.set('padron/P40002', { ...en('padron/P40002'), invitar: true, actualizado: new Date(reloj) });
  ciclo();
  assert.equal(enlaces.length, 0);
});

/* ── Prácticas v2: el procesador solo avisa; nunca envía nada a un estudio ── */
function registro(extra) {
  db.set('practicas/100001__convenio-est1', { v: 2, modalidad: 'convenio', matricula: '100001', nombre: 'Eva Prueba', correo: 'eva.prueba@udem.edu',
    semestre: 7, estudio_id: 'est1', empresa: 'Estudio http://uno.com', puesto: '', evidencias: ['e0000001'], estado: 'registrado',
    creado: new Date(reloj), actualizado: new Date(reloj), historial: [{ estado: 'registrado' }], ...extra });
}

test('prácticas: un registro con evidencia genera un solo aviso a la coordinación y ningún correo al estudio', () => {
  db.set('estudios_privado/est1', { activo: true, correo_practicas: 'practicas@estudio.example' });
  registro();
  ciclo(); ciclo();
  const avisos = correos.filter((c) => /Prácticas LAED/.test(c.subject));
  assert.equal(avisos.length, 1);
  assert.match(avisos[0].subject, /contacto sin respuesta/);
  assert.ok(!/http:\/\//.test(avisos[0].subject), 'los enlaces que escribió el alumno van desactivados');
  assert.ok(correos.every((c) => c.to !== 'practicas@estudio.example'), 'el portal no escribe al estudio');
  assert.equal(en('practicas/100001__convenio-est1').estado, 'registrado', 'el procesador no avanza el estado');
});

test('prácticas: registros anteriores (v1) o sin evidencia no generan avisos ni envíos', () => {
  db.set('estudios_privado/est1', { activo: true, correo_practicas: 'practicas@estudio.example' });
  db.set('practicas/viejo', { matricula: '100001', nombre: 'Eva', estado: 'enviando', aprobado_por: 'P30001', envio_autorizado_por: 'P30001', creado: new Date(reloj), historial: [] });
  registro({ evidencias: [] });
  ciclo();
  assert.equal(correos.filter((c) => /Prácticas/.test(c.subject)).length, 0);
  assert.equal(en('practicas/viejo').estado, 'enviando', 'lo anterior no se toca');
});

test('prácticas: el aviso de una aplicación externa lo dice así', () => {
  const n = vm.runInContext('avisoPractica', ctx)({ v: 2, modalidad: 'externa', estado: 'registrado', evidencias: ['e1'], nombre: 'Eva', matricula: '1', semestre: 8, empresa: 'Empresa B', puesto: '3D Intern' });
  assert.match(n.asunto, /aplicación registrada en Empresa B/);
  assert.match(n.cuerpo, /no envía nada al estudio/);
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
test('padrón: la hoja usa «matricula» para alumnos y ExLAED y «nomina» para profesores (también se acepta «clave»)', () => {
  const v = (f) => vm.runInContext('validarFilaPadron(' + JSON.stringify(f) + ', 2027)', ctx);
  // Una hoja con las dos columnas: cada fila toma la suya según el rol.
  assert.equal(v({ matricula: '100001', nomina: '', nombre: 'Eva Prueba', rol: 'alumno', correo: 'eva@udem.edu' }).dato.clave, '100001');
  assert.equal(v({ matricula: '', nomina: 'p30001', nombre: 'Pablo Profe', rol: 'profesor', correo: 'pablo@udem.edu' }).dato.clave, 'P30001');
  assert.equal(v({ matricula: '200001', nombre: 'Ana', rol: 'exlaed', correo: 'ana@gmail.com', generacion: 2019 }).ok, true);
  // Una sola columna con cualquiera de los nombres.
  assert.equal(v({ nomina: '30001', nombre: 'Pablo Profe', rol: 'profesor', correo: 'pablo@udem.edu' }).ok, true);
  assert.equal(v({ clave: '100001', nombre: 'Eva Prueba', rol: 'alumno', correo: 'eva@udem.edu' }).ok, true);
  // Sin identificador: el error dice cuál falta.
  assert.equal(JSON.stringify(v({ nombre: 'Pablo Profe', rol: 'profesor', correo: 'pablo@udem.edu' }).errores), '["nómina inválida"]');
  assert.equal(JSON.stringify(v({ nombre: 'Eva Prueba', rol: 'alumno', correo: 'eva@udem.edu' }).errores), '["matrícula inválida"]');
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

/* ── Fase 4 · Avisos a la administración ───────────────────── */
const avisos = () => correos.filter((c) => /^(\[PRUEBA\] )?Comunidad LAED · /.test(c.subject));
// Corre solo la tarea de avisos, como al final de un ciclo en el que quedaron «nuevas» solicitudes por decidir.
const avisosA = (ahora, desde = new Date(0), nuevas = []) => { ctx.AVISOS_CICLO_ = nuevas; return vm.runInContext('avisos_', ctx)(desde, ahora); };
// En las pruebas que corren ciclos completos, el resumen diario de hoy ya «salió» para no mezclarlo.
const activarAvisos = () => { props.set('AVISOS', 'si'); props.set('RESUMEN_DIARIO_ULTIMO', new Date().toISOString().slice(0, 10)); };
const sinDatosDelPadron = (m) => {
  const t = m.subject + '\n' + m.body;
  for (const dato of ['999999', 'nadie@example.com', '100001', 'eva.prueba@udem.edu', 'ana@example.com', 'otra@gmail.com']) assert.ok(!t.includes(dato), 'no incluye ' + dato);
  assert.ok(!/padr[oó]n (activo|baja)|coincid(e|ió) con/i.test(m.body.replace('No contiene datos del padrón', '')), 'no dice si está en el padrón');
};

test('avisos: una solicitud por decidir manda un correo a la administración, sin datos del padrón ni del solicitante', () => {
  activarAvisos();
  solicitud('a1', { nombre: 'Nadie', clave: '999999', correo: 'nadie@example.com', tipo: 'exlaed' });
  ciclo();
  const m = avisos();
  assert.equal(m.length, 1);
  assert.equal(m[0].to, 'coordinacion@udem.edu');
  assert.match(m[0].subject, /solicitud de acceso por revisar/);
  assert.match(m[0].body, /Nombre: Nadie/);
  assert.match(m[0].body, /https:\/\/demo\.web\.app\/solicitudes/);
  sinDatosDelPadron(m[0]);
});

test('avisos: desactivados con AVISOS distinto de «si» (no cambia nada de la Fase 3)', () => {
  solicitud('a2', { nombre: 'Nadie', clave: '999999', correo: 'nadie@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal(avisos().length, 0);
});

test('avisos: los enlaces escritos por el solicitante llegan desactivados', () => {
  activarAvisos();
  solicitud('a3', { nombre: 'Visita https://malo.example', clave: '999999', correo: 'nadie@example.com', tipo: 'exlaed' });
  ciclo();
  const body = avisos()[0].body;
  assert.ok(!body.includes('https://malo.example') && body.includes('hxxps://malo[.]example'));
  assert.equal((body.match(/https:\/\//g) || []).length, 1, 'el único enlace es el del panel');
});

test('avisos: una ráfaga de 8 solicitudes llega en un solo resumen, una hora después, y no se repite', () => {
  activarAvisos();
  for (let i = 0; i < 8; i++) solicitud('r' + i, { nombre: 'Rafaga ' + i, clave: '99000' + i, correo: 'r' + i + '@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal(avisos().length, 0, 'ningún correo suelto');
  assert.equal(JSON.parse(props.get('AVISOS_COLA')).length, 8);
  const inicio = Number(props.get('RAFAGA_INICIO'));
  avisosA(new Date(inicio + 30 * 60000));
  assert.equal(avisos().length, 0, 'aún no pasa la hora');
  avisosA(new Date(inicio + 61 * 60000));
  assert.equal(avisos().length, 1);
  assert.match(avisos()[0].subject, /8 solicitudes nuevas en la última hora/);
  assert.match(avisos()[0].body, /Por tipo: ExLAED: 8/);
  sinDatosDelPadron(avisos()[0]);
  avisosA(new Date(inicio + 130 * 60000));
  assert.equal(avisos().length, 1, 'la cola quedó vacía');
});

test('avisos: con goteo, después de 5 avisos sueltos en la hora el resto se junta en el resumen', () => {
  props.set('AVISOS', 'si');
  const t0 = Date.now();
  for (let i = 0; i < 7; i++) {
    avisosA(new Date(t0 + i * 5 * 60000), new Date(0), [{ nombre: 'Gota ' + i, tipo: 'alumno', fecha: new Date(t0), motivo: 'pendiente' }]);
  }
  assert.equal(avisos().length, 5);
  assert.equal(JSON.parse(props.get('AVISOS_COLA')).length, 2);
});

test('avisos: un cambio de administración manda una alerta una sola vez', () => {
  props.set('AVISOS', 'si');
  db.set('auditoria/x1', { accion: 'cambiar_admin', actor: 'procesador', objetivo: 'miembros/abcdef123456', detalle: 'Alta del administrador principal.', fecha: new Date(reloj) });
  db.set('auditoria/x2', { accion: 'reactivar', actor: 'procesador', objetivo: 'miembros/zzz', detalle: 'otra cosa', fecha: new Date(reloj) });
  avisosA(new Date(), new Date(reloj - 60000));
  avisosA(new Date(), new Date(reloj - 60000));
  assert.equal(avisos().length, 1);
  assert.match(avisos()[0].subject, /ALERTA: cambio en los permisos de administración/);
  assert.match(avisos()[0].body, /abcdef12…/);
});

test('avisos: tres ciclos seguidos con error mandan una alerta; no se repite el mismo día y se reinicia al recuperarse', () => {
  props.set('AVISOS', 'si');
  const t0 = Date.now();
  const falla = (i) => { ctx.ERRORES_CICLO_ = [{ tarea: 'padrón', error: 'HTTP 503' }]; avisosA(new Date(t0 + i * 300000)); };
  falla(0); falla(1);
  assert.equal(avisos().length, 0);
  falla(2);
  assert.equal(avisos().length, 1);
  assert.match(avisos()[0].subject, /falló 3 ciclos seguidos/);
  assert.match(avisos()[0].body, /padrón/);
  falla(3); falla(4);
  assert.equal(avisos().length, 1, 'no se repite en el mismo día');
  ctx.ERRORES_CICLO_ = []; avisosA(new Date(t0 + 5 * 300000));
  assert.equal(props.get('FALLOS_SEGUIDOS'), '0');
});

test('avisos: el resumen diario sale una vez al día desde la hora indicada y solo si hay pendientes', () => {
  props.set('AVISOS', 'si');
  db.set('solicitudes/p1', { estado: 'pendiente', nombre: 'X', tipo: 'alumno', creado: new Date('2027-01-07T10:00:00Z') });
  db.set('solicitudes/p2', { estado: 'en_revision', nombre: 'Y', tipo: 'exlaed', creado: new Date('2027-01-09T10:00:00Z') });
  avisosA(new Date('2027-01-10T07:30:00Z'));
  assert.equal(avisos().length, 0, 'antes de la hora');
  avisosA(new Date('2027-01-10T08:05:00Z'));
  assert.equal(avisos().length, 1);
  assert.match(avisos()[0].subject, /2 solicitudes pendientes/);
  assert.match(avisos()[0].body, /La más antigua lleva 2 día/);
  avisosA(new Date('2027-01-10T15:00:00Z'));
  assert.equal(avisos().length, 1, 'una vez al día');
  db.delete('solicitudes/p1'); db.delete('solicitudes/p2');
  avisosA(new Date('2027-01-11T08:05:00Z'));
  assert.equal(avisos().length, 1, 'sin pendientes no hay resumen');
});

test('avisos: al agotarse el cupo de invitaciones llega una alerta al día', () => {
  props.set('AVISOS', 'si'); props.set('INVITACIONES_DIA', '1'); props.set('ENVIOS_x', '1');
  avisosA(new Date('2027-01-10T12:00:00Z')); avisosA(new Date('2027-01-10T13:00:00Z'));
  assert.equal(avisos().length, 1);
  assert.match(avisos()[0].subject, /cupo diario de invitaciones/);
});

test('avisos: probarAvisos manda los cuatro tipos marcados [PRUEBA] sin tocar el estado', () => {
  vm.runInContext('probarAvisos()', ctx);
  const m = avisos();
  assert.equal(m.length, 4);
  assert.ok(m.every((x) => x.subject.startsWith('[PRUEBA] ')));
  assert.match(m[0].subject, /solicitud de acceso por revisar/);
  assert.match(m[1].subject, /8 solicitudes nuevas/);
  assert.match(m[2].subject, /pendientes/);
  assert.match(m[3].subject, /ALERTA/);
  assert.ok(!props.has('AVISOS_COLA') && !props.has('RESUMEN_DIARIO_ULTIMO'));
});

/* ── Fase 5 · Catálogos desde Drive ────────────────────────── */
const refs = { clasificacion: { medio: [] }, referencias: [{ id: 'a', titulo: 'Fuego', youtube: 'abcdefghijk' }] };
const cargar = () => vm.runInContext('cargarCatalogos()', ctx);

test('catálogos: carga referencias.json como un solo documento con su audiencia por omisión y bitácora', () => {
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  drive.push({ nombre: 'referencias.json', texto: JSON.stringify(refs, null, 2) }, { nombre: 'notas.txt', texto: 'no es json' });
  cargar();
  const c = en('catalogos/referencias');
  assert.deepEqual([...c.audiencia], ['alumno', 'exlaed', 'profesor']);
  assert.deepEqual(JSON.parse(c.datos), refs);
  assert.equal(c.version, 1);
  assert.match(c.huella, /^[0-9a-f]{64}$/);
  assert.ok(bitacora().some((b) => b.accion === 'cargar_catalogo' && b.objetivo === 'catalogos/referencias'));
  assert.equal([...db.keys()].filter((k) => k.startsWith('catalogos/')).length, 1, 'el .txt se ignora');
});

test('catálogos: sin cambios no se reescribe; con cambios sube la versión', () => {
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  drive.push({ nombre: 'referencias.json', texto: JSON.stringify(refs) });
  cargar(); cargar();
  assert.equal(en('catalogos/referencias').version, 1);
  drive[0].texto = JSON.stringify({ ...refs, referencias: [] });
  cargar();
  assert.equal(en('catalogos/referencias').version, 2);
});

test('catálogos: un archivo inválido, sin audiencia o demasiado grande no se carga', () => {
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  drive.push({ nombre: 'referencias.json', texto: '{ roto' }, { nombre: 'nuevo.json', texto: '{"x":1}' },
    { nombre: 'vacantes.json', texto: JSON.stringify({ v: 'x'.repeat(950000) }) },
    { nombre: 'extra.json', texto: JSON.stringify({ _audiencia: ['profesor', 'hacker'], x: 1 }) });
  cargar();
  assert.equal(en('catalogos/referencias'), undefined);
  assert.equal(en('catalogos/nuevo'), undefined);
  assert.equal(en('catalogos/vacantes'), undefined);
  assert.deepEqual([...en('catalogos/extra').audiencia], ['profesor'], 'solo roles válidos');
});

test('catálogos: revisarCatalogos no escribe nada', () => {
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  drive.push({ nombre: 'referencias.json', texto: JSON.stringify(refs) });
  vm.runInContext('revisarCatalogos()', ctx);
  assert.equal(en('catalogos/referencias'), undefined);
});

test('catálogos: en el ciclo se revisan cada 30 minutos y sin carpeta no hacen nada', () => {
  vm.runInContext('procesar()', ctx);   // sin carpeta: no falla
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  drive.push({ nombre: 'referencias.json', texto: JSON.stringify(refs) });
  const t0 = Date.now();
  vm.runInContext('catalogosSiToca_', ctx)(new Date(t0));
  assert.equal(en('catalogos/referencias').version, 1);
  drive[0].texto = JSON.stringify({ ...refs, referencias: [] });
  vm.runInContext('catalogosSiToca_', ctx)(new Date(t0 + 10 * 60000));
  assert.equal(en('catalogos/referencias').version, 1, 'antes de 30 minutos no vuelve a leer');
  vm.runInContext('catalogosSiToca_', ctx)(new Date(t0 + 31 * 60000));
  assert.equal(en('catalogos/referencias').version, 2);
});

test('catálogos: «vacantes» no se carga desde Drive (la publica el workflow); «vacantes-curadas» sí', () => {
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  drive.push({ nombre: 'vacantes.json', texto: '{"vacantes":[]}' }, { nombre: 'vacantes-curadas.json', texto: '{"vacantes":[]}' });
  cargar();
  assert.equal(en('catalogos/vacantes'), undefined);
  assert.deepEqual([...en('catalogos/vacantes-curadas').audiencia], ['exlaed']);
});

test('catálogos: «practicas-vacantes» no se carga desde Drive; «practicas-curadas» sí, solo para profesores', () => {
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  drive.push({ nombre: 'practicas-vacantes.json', texto: '{"practicas":[]}' }, { nombre: 'practicas-curadas.json', texto: '{"practicas":[]}' });
  cargar();
  assert.equal(en('catalogos/practicas-vacantes'), undefined);
  assert.deepEqual([...en('catalogos/practicas-curadas').audiencia], ['profesor']);
});

test('contactos de estudios: van a estudios_privado (nunca a catalogos) y quien sale del archivo queda inactivo', () => {
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  const arch = (lista) => JSON.stringify({ contactos: lista });
  drive.push({ nombre: 'contactos-estudios.json', texto: arch([
    { id: 'estudio-a', correo_practicas: 'Practicas@EstudioA.com', nombre_contacto: 'Ana Pérez', activo: true, vigencia: '2027-12-31' },
    { id: 'estudio-b', correo_practicas: 'rh@estudiob.mx', activo: true }]) });
  cargar();
  assert.equal(en('estudios_privado/estudio-a').correo_practicas, 'practicas@estudioa.com');
  assert.equal(en('estudios_privado/estudio-b').activo, true);
  assert.equal([...db.keys()].filter((k) => k.startsWith('catalogos/')).length, 0, 'no se publica como catálogo');
  assert.ok(bitacora().some((b) => b.accion === 'cargar_contactos_estudios'));
  const antes = bitacora().length; cargar();
  assert.equal(bitacora().length, antes, 'sin cambios no reescribe');
  drive[0].texto = arch([{ id: 'estudio-a', correo_practicas: 'practicas@estudioa.com', nombre_contacto: 'Ana Pérez', activo: true }]);
  cargar();
  assert.equal(en('estudios_privado/estudio-b').activo, false);
  assert.equal(en('estudios_privado/estudio-b').correo_practicas, 'rh@estudiob.mx');
});

test('contactos de estudios: un archivo con errores no se carga y no toca lo anterior', () => {
  props.set('CATALOGOS_CARPETA_ID', 'carpeta1');
  db.set('estudios_privado/estudio-a', { correo_practicas: 'practicas@estudioa.com', activo: true });
  drive.push({ nombre: 'contactos-estudios.json', texto: JSON.stringify({ contactos: [
    { id: 'Estudio A', correo_practicas: 'x@y.com', activo: true }, { id: 'estudio-c', correo_practicas: 'no-es-correo', activo: true }] }) });
  cargar();
  assert.equal(en('estudios_privado/estudio-a').activo, true);
  assert.equal(en('estudios_privado/estudio-c'), undefined);
  const n = vm.runInContext('prepararContactosEstudios', ctx);
  assert.match(n('{"contactos":[{"id":"a","correo_practicas":"a@b.com","activo":"si"}]}').error, /activo/);
  assert.match(n('[]').error, /contactos/);
});

test('avisos: si la bolsa lleva más de 36 horas sin actualizarse llega una alerta al día, sin tocar las vacantes', () => {
  props.set('AVISOS', 'si');
  db.set('catalogos/vacantes', { audiencia: ['alumno', 'exlaed'], datos: '{"total":45}', version: 3, actualizado: new Date('2027-01-08T12:20:00Z') });
  avisosA(new Date('2027-01-09T23:00:00Z'));
  assert.equal(avisos().length, 0, 'a las 34 horas todavía no');
  avisosA(new Date('2027-01-10T01:00:00Z')); avisosA(new Date('2027-01-10T02:00:00Z'));
  assert.equal(avisos().length, 1);
  assert.match(avisos()[0].subject, /bolsa de trabajo no se ha actualizado/);
  assert.equal(en('catalogos/vacantes').datos, '{"total":45}');
});

/* ── Recursos cargados por profesores (30/12/2026) ─────────── */
function conDrive() {
  props.set('RECURSOS_CARPETA_ID', 'carpetaR');
  ctx.__archivos = new Map(); ctx.__papelera = []; ctx.__mini = new Map(); let n = 0;
  vm.runInContext(`
    driveGuardar_ = function (carpeta, nombre, mime, partes) { var id = 'drv' + (++__n.v) + 'abcdefghij'; __archivos.set(id, { carpeta: carpeta, nombre: nombre, mime: mime, datos: partes.join('') }); return { id: id, bytes: partes.join('').length }; };
    drivePapelera_ = function (id) { __papelera.push(id); };
    driveMiniatura_ = function (id) { return __mini.get(id) || ''; };`, Object.assign(ctx, { __n: { v: n } }));
}
const recursoCarga = (id, d) => db.set('recursos/' + id, { titulo: 'Guía de iluminación', resumen: 'Paso a paso para iluminar un personaje con tres puntos, HDRI y el pipeline del estudio.',
  tipo: 'guia', disciplina: 'Iluminación 3D', software: 'Autodesk Maya', audiencia: ['alumno', 'profesor'], estado: 'subiendo', enlace: '', origen: 'carga',
  archivo: { nombre: 'iluminacion.pdf', mime: 'application/pdf', bytes: 8 }, alcance: 'comunidad', autor: 'uprof', creado: new Date(reloj), actualizado: new Date(reloj), ...d });
const subidaLista = (sid, rid, partes, d) => {
  db.set('subidas/' + sid, { autor: 'uprof', recurso: rid, nombre: 'iluminacion.pdf', mime: 'application/pdf', bytes: 8, partes: partes.length, estado: 'lista', creado: new Date(reloj), ...d });
  partes.forEach((p, i) => db.set('subidas/' + sid + '/partes/' + i, { d: p }));
};

test('recursos: une las partes, guarda en Drive, pasa a revisión con nombre del autor y deja la evaluación solo para la administración', () => {
  conDrive();
  db.set('miembros/uprof', { clave: 'P30001', rol: 'profesor', estado: 'activa' });
  recursoCarga('rc1');
  subidaLista('s1', 'rc1', ['JVBERi0x', 'REVG']);
  ciclo();
  const r = en('recursos/rc1');
  assert.equal(r.estado, 'en_revision');
  assert.equal(r.autorNombre, 'Pablo Profe');
  assert.match(r.enlace, /^https:\/\/drive\.google\.com\/file\/d\/drv1abcdefghij\/view$/);
  assert.equal(r.archivo.driveId, 'drv1abcdefghij');
  assert.equal(ctx.__archivos.get('drv1abcdefghij').datos, 'JVBERi0xREVG');
  assert.equal(ctx.__archivos.get('drv1abcdefghij').nombre, 'rc1 · iluminacion.pdf');
  const ev = en('recursos_eval/rc1');
  assert.equal(ev.clase, 'comunitario'); assert.equal(ev.decision, 'pendiente'); assert.ok(ev.razones.length);
  assert.equal(en('subidas/s1'), undefined); assert.equal(en('subidas/s1/partes/0'), undefined);
});

test('recursos: miniatura de Drive cuando el navegador no pudo (PDF) y reintento en ciclos siguientes', () => {
  conDrive();
  db.set('miembros/uprof', { clave: 'P30001', rol: 'profesor', estado: 'activa' });
  recursoCarga('rc2'); subidaLista('s2', 'rc2', ['JVBERi0x']);
  ciclo();
  assert.equal(en('recursos/rc2').miniatura, undefined);
  ctx.__mini.set('drv1abcdefghij', 'data:image/png;base64,AAAA');
  ciclo();
  assert.equal(en('recursos/rc2').miniatura, 'data:image/png;base64,AAAA');
});

test('recursos: reemplazo manda el archivo anterior a la papelera y conserva las notas internas', () => {
  conDrive();
  db.set('miembros/uprof', { clave: 'P30001', rol: 'profesor', estado: 'activa' });
  recursoCarga('rc3', { archivo: { nombre: 'nuevo.pdf', mime: 'application/pdf', bytes: 4, driveId: 'viejoabcdefghij' }, miniatura: 'data:image/jpeg;base64,BBBB' });
  db.set('recursos_eval/rc3', { notas: 'Revisar con la academia de 3D', decision: 'publicar' });
  subidaLista('s3', 'rc3', ['JVBERi0x']);
  ciclo();
  assert.deepEqual(ctx.__papelera, ['viejoabcdefghij']);
  assert.equal(en('recursos_eval/rc3').notas, 'Revisar con la academia de 3D');
  assert.equal(en('recursos_eval/rc3').decision, 'pendiente');
  assert.equal(en('recursos_eval/rc3').reemplazo, true);
  assert.equal(en('recursos/rc3').miniatura, 'data:image/jpeg;base64,BBBB');
});

test('recursos: partes incompletas o subida ajena no se guardan; eliminar borra el documento y manda el archivo a la papelera', () => {
  conDrive();
  db.set('miembros/uprof', { clave: 'P30001', rol: 'profesor', estado: 'activa' });
  recursoCarga('rc4');
  db.set('subidas/s4', { autor: 'uprof', recurso: 'rc4', nombre: 'x.pdf', mime: 'application/pdf', bytes: 8, partes: 2, estado: 'lista', creado: new Date(reloj) });
  db.set('subidas/s4/partes/0', { d: 'JVBERi0x' });
  recursoCarga('rc5', { autor: 'otro' });
  subidaLista('s5', 'rc5', ['JVBERi0x']);
  recursoCarga('rc6', { estado: 'eliminar', archivo: { nombre: 'a.pdf', mime: 'application/pdf', bytes: 4, driveId: 'borrarabcdefghij' } });
  db.set('recursos_eval/rc6', { notas: '' });
  ciclo();
  assert.equal(en('recursos/rc4').estado, 'ajustes'); assert.match(en('recursos/rc4').mensaje, /Faltan partes/);
  assert.equal(ctx.__archivos.size, 0);
  assert.equal(en('subidas/s5'), undefined); assert.equal(en('recursos/rc5').estado, 'subiendo');
  assert.equal(en('recursos/rc6'), undefined); assert.equal(en('recursos_eval/rc6'), undefined); assert.deepEqual(ctx.__papelera, ['borrarabcdefghij']);
});

test('recursos: la evaluación distingue material de una clase de material para la comunidad, sin descartarlo', () => {
  const ev = vm.runInContext(`evaluarRecurso({ titulo: 'Rúbrica del parcial', resumen: 'Rúbrica de la entrega del grupo 3', tipo: 'documento', alcance: 'grupo', materia: 'Animación 3D I' })`, ctx);
  assert.equal(ev.clase, 'especifico');
  const ev2 = vm.runInContext(`evaluarRecurso({ titulo: 'Plantilla de rig', resumen: 'Plantilla base para rig de bípedo', tipo: 'plantilla', software: 'Maya', alcance: 'materia' })`, ctx);
  assert.equal(ev2.clase, 'revisar');
});

test('recursos: sin carpeta configurada no hace nada', () => {
  recursoCarga('rc7'); subidaLista('s7', 'rc7', ['JVBERi0x']);
  ciclo();
  assert.equal(en('recursos/rc7').estado, 'subiendo');
});


/* ── Reenviar invitaciones caducadas (función manual) ── */
test('reenviar invitaciones: solo cuentas «invitadas» del rol pedido, al correo del padrón, con bitácora y respetando el cupo', () => {
  padron('A100', { nombre: 'Ana Pérez', rol: 'alumno', correo: 'ana@udem.edu' });
  padron('A200', { nombre: 'Beto Ruiz', rol: 'alumno', correo: 'beto@udem.edu' });
  padron('A300', { nombre: 'Caro Díaz', rol: 'alumno', correo: 'caro@udem.edu' });
  padron('E100', { nombre: 'Eva Gil', rol: 'exlaed', correo: 'eva@gmail.com', generacion: 2015 });
  padron('A400', { nombre: 'Dani Ríos', rol: 'alumno', correo: 'dani@udem.edu', estado: 'baja' });
  db.set('miembros/u1', { clave: 'A100', rol: 'alumno', estado: 'invitada' });
  db.set('miembros/u2', { clave: 'A200', rol: 'alumno', estado: 'activa' });
  db.set('miembros/u3', { clave: 'A300', rol: 'alumno', estado: 'invitada' });
  db.set('miembros/u4', { clave: 'E100', rol: 'exlaed', estado: 'invitada' });
  db.set('miembros/u5', { clave: 'A400', rol: 'alumno', estado: 'invitada' });
  props.set('INVITACIONES_DIA', '1');
  let n = vm.runInContext('reenviarInvitacionesAlumnos()', ctx);
  assert.deepEqual([n.enviadas, n.faltan, n.sinPadron], [1, 1, 1]);
  assert.deepEqual(enlaces, ['ana@udem.edu']);
  assert.equal(bitacora().filter((b) => b.accion === 'invitar_cuenta').length, 1);
  props.set('INVITACIONES_DIA', '10');
  n = vm.runInContext('reenviarInvitaciones()', ctx);
  assert.equal(n.enviadas, 3);   // Ana otra vez, Caro y Eva; nunca la cuenta activa ni la dada de baja
  assert.ok(!enlaces.includes('beto@udem.edu') && !enlaces.includes('dani@udem.edu') && enlaces.includes('eva@gmail.com'));
  assert.equal(en('miembros/u2').estado, 'activa');
});

/* ── Carga simplificada (31/12/2026) ── */
test('recursos: formatos no admitidos o archivos disfrazados regresan al profesor con el motivo', () => {
  conDrive();
  recursoCarga('rf1'); subidaLista('sf1', 'rf1', ['AAAA'], { mime: 'video/mp4', nombre: 'clase.mp4' });
  recursoCarga('rf2'); subidaLista('sf2', 'rf2', ['TVqQAAMAAAAE']);                       // un .exe renombrado a .pdf
  recursoCarga('rf3'); subidaLista('sf3', 'rf3', ['iVBORw0KGgoAAA'], { mime: 'image/png', nombre: 'lamina.png', bytes: 11 * 1048576 });
  ciclo();
  assert.match(en('recursos/rf1').mensaje, /Formato no admitido.*enlace/);
  assert.match(en('recursos/rf2').mensaje, /no corresponde a su formato/);
  assert.match(en('recursos/rf3').mensaje, /supera 10 MB/);
  assert.equal(ctx.__archivos.size, 0);
});

const videoCarga = (id, video, d) => db.set('recursos/' + id, { titulo: 'Clase de rigging', resumen: 'Explicación del pipeline de rigging facial paso a paso.', tipo: 'video',
  disciplina: 'Rigging', audiencia: ['alumno'], estado: 'en_revision', origen: 'carga', enlace: '', video, autor: 'uprof', creado: new Date(reloj), actualizado: new Date(reloj), ...d });
function conVideos(archivos) {
  conDrive();
  ctx.__videos = archivos;
  vm.runInContext(`DriveApp = { getFileById: function (id) { var f = __videos[id]; if (!f) throw new Error('sin acceso');
    return { isTrashed: function () { return false; }, getMimeType: function () { return f.mime; }, getSharingAccess: function () { return f.acceso; }, getSharingPermission: function () { return f.permiso; } }; } };`, ctx);
}
test('videos: Drive bien compartido pasa a la administración con miniatura; sin permiso o editable vuelve al profesor', () => {
  conVideos({
    bien000000000000000000: { mime: 'video/mp4', acceso: 'ANYONE_WITH_LINK', permiso: 'VIEW' },
    udem000000000000000000: { mime: 'video/mp4', acceso: 'DOMAIN_WITH_LINK', permiso: 'VIEW' },
    edit000000000000000000: { mime: 'video/quicktime', acceso: 'ANYONE_WITH_LINK', permiso: 'EDIT' },
    pdf0000000000000000000: { mime: 'application/pdf', acceso: 'ANYONE_WITH_LINK', permiso: 'VIEW' } });
  ctx.__mini.set('bien000000000000000000', 'data:image/png;base64,AAAA');
  videoCarga('v1', { proveedor: 'drive', id: 'bien000000000000000000' });
  videoCarga('v2', { proveedor: 'drive', id: 'udem000000000000000000' });
  videoCarga('v3', { proveedor: 'drive', id: 'edit000000000000000000' });
  videoCarga('v4', { proveedor: 'drive', id: 'pdf0000000000000000000' });
  videoCarga('v5', { proveedor: 'drive', id: 'borrado000000000000000' });
  videoCarga('v6', { proveedor: 'sharepoint', url: 'https://udemedumx-my.sharepoint.com/personal/p/_layouts/15/embed.aspx?UniqueId=1' });
  ciclo();
  assert.equal(en('recursos/v1').estado, 'en_revision'); assert.equal(en('recursos/v1').miniatura, 'data:image/png;base64,AAAA');
  assert.equal(en('recursos_eval/v1').decision, 'pendiente');
  assert.equal(en('recursos/v2').estado, 'ajustes'); assert.match(en('recursos/v2').mensaje, /Cualquier persona con el enlace/);
  assert.match(en('recursos/v3').mensaje, /editar/);
  assert.match(en('recursos/v4').mensaje, /no es un video/);
  assert.match(en('recursos/v5').mensaje, /No se pudo abrir/);
  assert.equal(en('recursos/v6').estado, 'en_revision');
  assert.ok(en('recursos_eval/v6').razones.some((t) => /OneDrive no se revisa/.test(t)));
  assert.equal(ctx.__archivos.size, 0);                                         // nunca se descarga ni se copia un video
  // Ya revisado: no se vuelve a revisar en el siguiente ciclo
  const antes = bitacora().length; ciclo(); assert.equal(bitacora().length, antes);
});
test('videos: YouTube propio se revisa con oEmbed; privado o inexistente vuelve al profesor; el canal queda para la administración', () => {
  conVideos({});
  ctx.__yt = { okokokokok1: [200, { author_name: 'Profe LAED', thumbnail_url: 'https://i.ytimg.com/vi/okokokokok1/hqdefault.jpg' }], privado0001: [401, null], borrado0001: [404, null] };
  vm.runInContext('youtubeOembed_ = function (id) { var x = __yt[id]; return { codigo: x[0], datos: x[1] }; };', ctx);
  videoCarga('y1', { proveedor: 'youtube', id: 'okokokokok1', propio: true });
  videoCarga('y2', { proveedor: 'youtube', id: 'privado0001', propio: true });
  videoCarga('y3', { proveedor: 'youtube', id: 'borrado0001', propio: true });
  ciclo();
  assert.equal(en('recursos/y1').estado, 'en_revision');
  assert.equal(en('recursos/y1').miniatura, 'https://i.ytimg.com/vi/okokokokok1/hqdefault.jpg');
  assert.ok(en('recursos_eval/y1').razones.some((t) => /Canal según YouTube: «Profe LAED»/.test(t)));
  assert.match(en('recursos/y2').mensaje, /privado/); assert.equal(en('recursos/y2').estado, 'ajustes');
  assert.match(en('recursos/y3').mensaje, /no encuentra/);
});
test('grupos: se evalúan con sus partes y al eliminarlos se van sus partes y archivos', () => {
  conVideos({ cap1000000000000000001: { mime: 'video/mp4', acceso: 'ANYONE_WITH_LINK', permiso: 'VIEW' } });
  db.set('recursos/g1', { titulo: 'Rigging facial', resumen: 'Proceso completo del pipeline de rigging facial, del blendshape al control.', tipo: 'guia', estructura: 'capitulos',
    disciplina: 'Rigging', audiencia: ['alumno'], estado: 'en_revision', origen: 'carga', enlace: '', autor: 'uprof', creado: new Date(reloj), actualizado: new Date(reloj) });
  videoCarga('g1p1', { proveedor: 'drive', id: 'cap1000000000000000001' }, { grupo: 'g1', parte: 1 });
  videoCarga('g1p2', { proveedor: 'sharepoint', url: 'https://udemedumx-my.sharepoint.com/personal/p/_layouts/15/embed.aspx?UniqueId=2' }, { grupo: 'g1', parte: 2 });
  db.set('recursos/g1p3', { titulo: 'Hoja de controles', tipo: 'documento', audiencia: ['alumno'], estado: 'en_revision', origen: 'carga', enlace: '', autor: 'uprof', grupo: 'g1', parte: 3,
    archivo: { nombre: 'controles.pdf', mime: 'application/pdf', bytes: 10, driveId: 'pdfdrive00001abc' }, creado: new Date(reloj), actualizado: new Date(reloj) });
  ciclo();
  const ev = en('recursos_eval/g1');
  assert.ok(ev && ev.razones.some((t) => /Tutorial por capítulos con 3 partes \(2 en video, 1 documentos\)/.test(t)));
  assert.equal(en('recursos/g1').estado, 'en_revision');
  assert.equal(en('recursos/g1p1').estado, 'en_revision');                     // la parte en video también se revisó
  db.set('recursos/g1', { ...en('recursos/g1'), estado: 'eliminar' });
  ciclo();
  assert.equal(en('recursos/g1'), undefined);
  assert.equal(en('recursos/g1p1'), undefined); assert.equal(en('recursos/g1p3'), undefined);
  assert.ok(ctx.__papelera.includes('pdfdrive00001abc'));
});

/* ── Solicitudes que ya resolvió una cuenta activa (2/1/2027) ───────────────
   Error: el panel seguía mostrando como «por decidir» solicitudes de personas con cuenta activa. */
const idDe = (correo) => createHash('sha256').update(correo.toLowerCase()).digest('hex');
const cerrarActivo = () => props.set('CERRAR_SOLICITUDES_RESUELTAS', 'si');
const POR_DECIDIR = ['pendiente', 'en_revision', 'info_solicitada'];
const panel = () => [...db.entries()].filter(([r, d]) => r.startsWith('solicitudes/') && POR_DECIDIR.includes(d.estado)).map(([r]) => r.split('/')[1]);
/** Cuenta ya activa (creada por cualquier vía), con su ficha y el uid en el padrón. */
function cuentaActiva(uid, clave, correo, rol, estado = 'activa') {
  cuentas.set(uid, { localId: uid, email: correo, emailVerified: true, disabled: estado !== 'activa', createdAt: '0', passwordUpdatedAt: 10 * 60 * 1000 });
  db.set('miembros/' + uid, { clave, rol, estado, creado: new Date(0), actualizado: new Date(0) });
  db.set('padron/' + clave, { ...en('padron/' + clave), uid });
}
const pendiente = (id, d) => db.set('solicitudes/' + id, { estado: 'pendiente', creado: new Date(0), notaInterna: 'nota previa', ...d });
const copiaCuentas = () => JSON.stringify([[...cuentas.entries()], [...db.entries()].filter(([r]) => r.startsWith('miembros/') || r.startsWith('padron/'))]);

test('resueltas 1: la solicitud pendiente se cierra cuando la cuenta de la misma persona se activa por el padrón', () => {
  cerrarActivo();
  const correo = 'lu@example.com', id = idDe(correo);
  solicitud(id, { nombre: 'Lu Nueva', clave: '400001', correo, tipo: 'exlaed' });
  ciclo();
  assert.equal(en('solicitudes/' + id).estado, 'pendiente', 'aún no está en el padrón');
  padron('400001', { nombre: 'Lu Nueva', rol: 'exlaed', correo, actualizado: new Date(reloj + 1) });
  props.set('INVITAR_PADRON', 'si');
  ciclo();
  const uid = en('padron/400001').uid;
  assert.equal(en('miembros/' + uid).estado, 'invitada');
  assert.deepEqual(panel(), [id], 'invitada sin activar: sigue por decidir');
  cuentas.get(uid).passwordUpdatedAt = reloj + 10 * 60 * 1000;
  ciclo();
  const s = en('solicitudes/' + id);
  assert.equal(en('miembros/' + uid).estado, 'activa');
  assert.equal(s.estado, 'cuenta_activa');
  assert.equal(s.estadoAnterior, 'pendiente');
  assert.equal(s.cerradaPor, 'procesador'); assert.equal(s.cuenta, uid);
  assert.equal(s.nombre, 'Lu Nueva'); assert.equal(s.notaInterna, en('solicitudes/' + id).notaInterna, 'se conserva la solicitud completa');
  assert.ok(bitacora().some((b) => b.accion === 'cerrar_solicitud' && b.objetivo === 'solicitudes/' + id && /pendiente/.test(b.detalle)));
  assert.deepEqual(panel(), []);
  assert.equal(en('miembros/' + uid).rol, 'exlaed', 'el rol no cambia');
});

test('resueltas 2: datos anteriores: apagado no cambia nada; la revisión en seco no escribe; encendido cierra en el barrido', () => {
  cuentaActiva('uA', '200001', 'ana@example.com', 'exlaed');
  pendiente(idDe('ana@example.com'), { nombre: 'Ana Prueba', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal(en('solicitudes/' + idDe('ana@example.com')).estado, 'pendiente', 'sin la propiedad no se toca');
  const antes = JSON.stringify([...db.entries()]), logs = [];
  ctx.console = { log: (m) => logs.push(String(m)) };
  vm.runInContext('revisarSolicitudesResueltas()', ctx);
  assert.equal(JSON.stringify([...db.entries()]), antes, 'la revisión en seco no escribe');
  assert.ok(logs.some((l) => /se cerrarían \(cuenta activa\): 1/.test(l)));
  assert.ok(!logs.join('\n').includes('ana@example.com') && !logs.join('\n').includes('200001') && !logs.join('\n').includes('Ana'), 'sin datos personales en el registro');
  cerrarActivo();
  const cuentasAntes = copiaCuentas();
  ciclo();
  assert.equal(en('solicitudes/' + idDe('ana@example.com')).estado, 'cuenta_activa');
  assert.equal(copiaCuentas(), cuentasAntes, 'cuentas, fichas, roles y padrón intactos');
});

test('resueltas 3: una solicitud legítima sin cuenta sigue pendiente y sin aviso', () => {
  cerrarActivo();
  pendiente('sinCuenta', { nombre: 'Nadie', clave: '999999', correo: 'nadie@example.com', tipo: 'alumno' });
  ciclo();
  assert.equal(en('solicitudes/sinCuenta').estado, 'pendiente');
  assert.equal(en('solicitudes/sinCuenta').coincidencia, undefined);
});

test('resueltas 4: cuenta activa con otro rol: no se cierra ni cambia el rol; queda con aviso «otro_rol»', () => {
  cerrarActivo();
  cuentaActiva('uE', '100001', 'eva.prueba@udem.edu', 'alumno');
  pendiente('cambioRol', { nombre: 'Eva Prueba', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'exlaed' });
  ciclo();
  const s = en('solicitudes/cambioRol');
  assert.equal(s.estado, 'pendiente'); assert.equal(s.coincidencia, 'otro_rol'); assert.match(s.coincidenciaDetalle, /cambia de rol/);
  assert.equal(s.notaInterna, 'nota previa', 'no se pisa la nota de la administración');
  assert.equal(en('miembros/uE').rol, 'alumno');
});

test('resueltas 5: misma clave con otro correo (posible suplantación o duplicado): sigue por decidir con aviso', () => {
  cerrarActivo();
  cuentaActiva('uE', '100001', 'eva.prueba@udem.edu', 'alumno');
  pendiente(idDe('eva.prueba@udem.edu'), { nombre: 'Eva Prueba', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'alumno' });
  pendiente(idDe('otra@gmail.com'), { nombre: 'Eva Prueba', clave: '100001', correo: 'otra@gmail.com', tipo: 'alumno' });
  ciclo();
  assert.equal(en('solicitudes/' + idDe('eva.prueba@udem.edu')).estado, 'cuenta_activa', 'la que coincide en todo se cierra');
  const otra = en('solicitudes/' + idDe('otra@gmail.com'));
  assert.equal(otra.estado, 'pendiente'); assert.equal(otra.coincidencia, 'misma_clave');
  assert.deepEqual(panel(), [idDe('otra@gmail.com')]);
});

test('resueltas 6: correo de una cuenta activa con otra clave: aviso «mismo_correo», sin cerrar', () => {
  cerrarActivo();
  cuentaActiva('uA', '200001', 'ana@example.com', 'exlaed');
  pendiente('otraClave', { nombre: 'Ana', clave: '555555', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal(en('solicitudes/otraClave').estado, 'pendiente');
  assert.equal(en('solicitudes/otraClave').coincidencia, 'mismo_correo');
});

test('resueltas 7: cuenta suspendida o invitada no cierra la solicitud', () => {
  cerrarActivo();
  cuentaActiva('uA', '200001', 'ana@example.com', 'exlaed', 'suspendida');
  cuentaActiva('uE', '100001', 'eva.prueba@udem.edu', 'alumno', 'invitada');
  cuentas.get('uE').disabled = false; cuentas.get('uE').passwordUpdatedAt = 0;
  pendiente('s', { nombre: 'Ana', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  pendiente('e', { nombre: 'Eva', clave: '100001', correo: 'eva.prueba@udem.edu', tipo: 'alumno' });
  ciclo();
  assert.equal(en('solicitudes/s').estado, 'pendiente');
  assert.equal(en('solicitudes/e').estado, 'pendiente');
});

test('resueltas 8: el estado persiste y no se repite: ciclos siguientes no reabren ni duplican la bitácora', () => {
  cerrarActivo();
  cuentaActiva('uA', '200001', 'ana@example.com', 'exlaed');
  pendiente('a', { nombre: 'Ana', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  pendiente('x', { nombre: 'Ana', clave: '200001', correo: 'x@gmail.com', tipo: 'exlaed' });
  ciclo();
  const n = bitacora().length;
  const pasaUnaHora = () => props.set('SOLICITUDES_RESUELTAS_ULTIMA', String(Date.now() - 61 * 60 * 1000));
  pasaUnaHora(); ciclo(); pasaUnaHora(); ciclo();
  assert.equal(en('solicitudes/a').estado, 'cuenta_activa');
  assert.equal(bitacora().filter((b) => /cerrar_solicitud|relacionar_solicitud/.test(b.accion)).length, 2);
  assert.equal(bitacora().length, n, 'sin registros repetidos');
});

test('resueltas 9: se puede deshacer; con la propiedad encendida se niega para no volver a cerrarlas', () => {
  cerrarActivo();
  cuentaActiva('uA', '200001', 'ana@example.com', 'exlaed');
  db.set('solicitudes/r', { estado: 'en_revision', creado: new Date(0), nombre: 'Ana', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal(en('solicitudes/r').estado, 'cuenta_activa');
  ctx.console = { log: () => {} };
  vm.runInContext('revertirSolicitudesResueltas()', ctx);
  assert.equal(en('solicitudes/r').estado, 'cuenta_activa', 'encendida: no revierte');
  props.set('CERRAR_SOLICITUDES_RESUELTAS', 'no');
  vm.runInContext('revertirSolicitudesResueltas()', ctx);
  assert.equal(en('solicitudes/r').estado, 'en_revision');
  assert.ok(bitacora().some((b) => b.accion === 'reabrir_solicitud'));
});

test('resueltas 10: las solicitudes aprobadas, rechazadas o bloqueadas no se tocan (historial intacto)', () => {
  cerrarActivo();
  cuentaActiva('uA', '200001', 'ana@example.com', 'exlaed');
  for (const [id, estado] of [['rz', 'rechazada'], ['bq', 'bloqueada'], ['ie', 'invitacion_enviada']]) {
    db.set('solicitudes/' + id, { estado, creado: new Date(0), nombre: 'Ana', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  }
  ciclo();
  assert.equal(en('solicitudes/rz').estado, 'rechazada');
  assert.equal(en('solicitudes/bq').estado, 'bloqueada');
  assert.equal(en('solicitudes/ie').estado, 'invitacion_enviada', 'el barrido solo mira lo que está por decidir');
});

test('resueltas 11: el barrido corre cada hora, no en cada ciclo (cuida las lecturas del plan gratuito)', () => {
  cerrarActivo();
  ciclo();
  cuentaActiva('uA', '200001', 'ana@example.com', 'exlaed');
  pendiente('tarde', { nombre: 'Ana', clave: '200001', correo: 'ana@example.com', tipo: 'exlaed' });
  ciclo();
  assert.equal(en('solicitudes/tarde').estado, 'pendiente', 'dentro de la misma hora espera');
  props.set('SOLICITUDES_RESUELTAS_ULTIMA', String(Date.now() - 61 * 60 * 1000));   // procesar() usa la hora real
  ciclo();
  assert.equal(en('solicitudes/tarde').estado, 'cuenta_activa');
});
