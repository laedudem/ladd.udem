/**
 * Comunidad LAED · Procesador (Google Apps Script, cuenta institucional)
 *
 * Hace el trabajo de servidor que el plan gratuito de Firebase no incluye. Corre cada 5 minutos:
 *   1. Solicitudes nuevas      → si coinciden con el padrón: cuenta + invitación; si no: «pendiente» para revisión.
 *   2. Solicitudes aprobadas   → cuenta + invitación (y alta en el padrón si la persona no estaba).
 *   3. Padrón actualizado      → paso de Alumno a ExLAED, cambio de correo, bajas; invitaciones del padrón (si se activan).
 *   4. Fichas actualizadas     → suspender, bloquear o reactivar la cuenta y cerrar sus sesiones.
 *   5. Cuentas invitadas       → al crear su contraseña: correo verificado y ficha «activa».
 *   6. Prácticas               → aviso de solicitudes nuevas y envío al estudio de las autorizadas.
 *
 * Funciones para ejecutar a mano desde el editor (menú Ejecutar):
 *   probarConexion()    comprueba permisos y acceso al proyecto, sin escribir nada
 *   instalarActivador() programa procesar() cada 5 minutos
 *   crearPrincipal()    crea la cuenta del administrador principal (una sola vez)
 *   revisarPadron()     vista previa de la hoja del padrón: conteos y errores, sin escribir
 *   cargarPadron()      carga la hoja del padrón en Firestore
 *   reconstruirAprobaciones()  crea el historial de las cuentas aprobadas antes de que existiera
 */

var MARGEN_MS = 2 * 60 * 1000;   // traslape entre ciclos para no perder cambios

function procesar() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;    // otro ciclo sigue corriendo
  var p = PropertiesService.getScriptProperties();
  var inicio = new Date();
  var desde = new Date(parseInt(p.getProperty('ULTIMO_CICLO') || '0', 10) - MARGEN_MS);
  var resumen = [];
  try {
    resumen.push(tarea_('solicitudes nuevas', solicitudesNuevas_));
    resumen.push(tarea_('solicitudes aprobadas', solicitudesAprobadas_));
    resumen.push(tarea_('padrón', function () { return padronActualizado_(desde); }));
    resumen.push(tarea_('fichas', function () { return fichasActualizadas_(desde); }));
    resumen.push(tarea_('invitadas', cuentasInvitadas_));
    resumen.push(tarea_('prácticas', function () { return practicas_(desde); }));
    p.setProperty('ULTIMO_CICLO', String(inicio.getTime()));
  } finally {
    lock.releaseLock();
  }
  console.log('Ciclo ' + inicio.toISOString() + ' · ' + resumen.join(' · '));
}

function tarea_(nombre, fn) {
  try { return nombre + ': ' + fn(); }
  catch (e) { console.error('Falló «' + nombre + '»: ' + e.message); return nombre + ': error'; }
}

/* ── Utilidades de cuentas ─────────────────────────────────── */
function fichaDeClave_(clave) {
  var r = fsConsultar('miembros', [['clave', '==', normClave(clave)]], 5);
  return r.length ? r[0] : null;
}

/** Nombre de una persona de la administración tal como está en el padrón (para el historial). */
function nombreDeAdmin_(uid) {
  var ficha = uid ? fsObtener('miembros/' + uid) : null;
  var pd = ficha ? fsObtener('padron/' + normClave(ficha.clave)) : null;
  return pd && pd.nombre ? pd.nombre : 'Administración (cuenta ' + String(uid || '').slice(0, 6) + '…)';
}

/**
 * Crea (o reutiliza) la cuenta de una persona del padrón, su ficha «invitada» y manda el enlace.
 * En el mismo paso deja su registro en aprobaciones/ (historial de solo lectura).
 * aprobacion: { origen, aprobadoPor, aprobadoPorNombre, aprobado, solicitud } (ver registroAprobacion).
 * Devuelve 'invitada', 'reenviada', 'limite' (se agotó el cupo del día) o 'conflicto'.
 */
function invitar_(padron, objetivo, aprobacion) {
  var ficha = fichaDeClave_(padron.clave);
  if (ficha) {
    if (['suspendida', 'bloqueada', 'baja'].indexOf(ficha.estado) >= 0) return 'conflicto';
    return enviarEnlaceContrasena(padron.correo) ? 'reenviada' : 'limite';
  }
  var cuenta = cuentaPorCorreo(padron.correo), uid;
  if (cuenta) {
    // Ya existe una cuenta con ese correo pero sin ficha de esta clave: puede ser de otra persona.
    var otra = fsObtener('miembros/' + cuenta.localId);
    if (otra && normClave(otra.clave) !== normClave(padron.clave)) return 'conflicto';
    uid = cuenta.localId;
  } else {
    if (!cupoDisponible_()) return 'limite';
    uid = crearCuenta(padron.correo, padron.nombre);
  }
  fsLote([
    { ruta: 'miembros/' + uid, datos: { clave: normClave(padron.clave), rol: padron.rol, estado: 'invitada', creado: TS, actualizado: TS }, crear: true },
    { ruta: 'padron/' + normClave(padron.clave), datos: { uid: uid }, unir: true },
    { ruta: 'aprobaciones/apr_' + uid, datos: registroAprobacion(padron, uid, aprobacion, TS), crear: true },
    bitacora_('crear_cuenta', objetivo || ('padron/' + normClave(padron.clave)), 'Cuenta creada como ' + padron.rol + '; invitación enviada.')
  ]);
  return enviarEnlaceContrasena(padron.correo) ? 'invitada' : 'limite';
}

function cupoDisponible_() {
  var p = PropertiesService.getScriptProperties(), hoy = Utilities.formatDate(new Date(), 'America/Monterrey', 'yyyy-MM-dd');
  return parseInt(p.getProperty('ENVIOS_' + hoy) || '0', 10) < cfg_().invitacionesDia;
}

/* ── 1. Solicitudes nuevas ─────────────────────────────────── */
function solicitudesNuevas_() {
  var lista = fsConsultar('solicitudes', [['estado', '==', 'nueva']], 50), n = { inv: 0, pend: 0 };
  lista.forEach(function (s) {
    if (!cupoDisponible_()) return;   // quedan como «nueva» y se procesan mañana
    var padron = fsObtener('padron/' + normClave(s.clave));
    var ficha = padron ? fichaDeClave_(padron.clave) : null;
    var d = decidirSolicitud(s, padron, ficha), ruta = 'solicitudes/' + s.__id, estado = d.estado, nota = d.motivo;
    if (d.accion === 'invitar' || d.accion === 'reenviar') {
      var r = invitar_(padron, ruta, { origen: 'padron_solicitud', solicitud: s.__id });
      if (r === 'limite') return;
      if (r === 'conflicto') { estado = 'pendiente'; nota = 'Coincide con el padrón, pero ya existe una cuenta con ese correo o la cuenta no está activa.'; }
    }
    fsLote([
      { ruta: ruta, datos: { estado: estado, notaInterna: nota, procesado: TS }, unir: true },
      bitacora_(estado === 'pendiente' ? 'revisar_solicitud' : 'aprobar_solicitud', ruta, nota)
    ]);
    if (estado === 'pendiente') n.pend++; else n.inv++;
  });
  return n.inv + ' invitadas, ' + n.pend + ' a revisión';
}

/* ── 2. Solicitudes aprobadas en el módulo ─────────────────── */
function solicitudesAprobadas_() {
  var lista = fsConsultar('solicitudes', [['estado', '==', 'aprobada']], 50), n = 0;
  lista.forEach(function (s) {
    if (!cupoDisponible_()) return;
    var ruta = 'solicitudes/' + s.__id;
    var padron = fsObtener('padron/' + normClave(s.clave));
    var ficha = fichaDeClave_(s.clave);
    var d = decidirAprobada(s, padron, ficha);
    if (d.accion === 'revision') {
      fsLote([{ ruta: ruta, datos: { estado: 'en_revision', notaInterna: d.motivo, procesado: TS }, unir: true }, bitacora_('revisar_solicitud', ruta, d.motivo)]);
      return;
    }
    if (d.padronNuevo) {
      var nuevo = Object.assign({}, d.padronNuevo, { actualizado: TS });
      fsLote([{ ruta: 'padron/' + nuevo.clave, datos: nuevo, crear: true }, bitacora_('cargar_padron', 'padron/' + nuevo.clave, 'Alta manual desde una solicitud aprobada.')]);
      padron = Object.assign({}, d.padronNuevo);
    }
    var r = invitar_(padron, ruta, { origen: 'solicitud_aprobada', aprobadoPor: s.revisadoPor,
      aprobadoPorNombre: nombreDeAdmin_(s.revisadoPor), aprobado: s.revisado instanceof Date ? s.revisado : null, solicitud: s.__id });
    if (r === 'limite') return;
    var estado = r === 'conflicto' ? 'en_revision' : 'invitacion_enviada';
    var nota = r === 'conflicto' ? 'Ya existe una cuenta con ese correo de otra clave, o la cuenta no está activa.' : 'Invitación enviada.';
    fsLote([{ ruta: ruta, datos: { estado: estado, notaInterna: nota, procesado: TS }, unir: true }, bitacora_('aprobar_solicitud', ruta, nota)]);
    n++;
  });
  return n + ' procesadas';
}

/* ── 3. Padrón actualizado ─────────────────────────────────── */
function padronActualizado_(desde) {
  var lista = fsConsultar('padron', [['actualizado', '>', desde]], 300), n = 0, inv = 0;
  var c = cfg_();
  lista.forEach(function (pd) {
    if (pd.uid) { n += sincronizar_(pd.uid, pd); return; }
    // Invitaciones escalonadas del padrón: solo si INVITAR_PADRON = si. Si no, la persona entra por «Solicitar acceso».
    if (c.invitarPadron && pd.estado === 'activo' && cupoDisponible_()) {
      var r = invitar_(pd, 'padron/' + pd.__id, { origen: 'invitacion_padron' }); if (r === 'invitada') inv++;
    }
  });
  return n + ' cambios, ' + inv + ' invitaciones';
}

/* ── 4. Fichas actualizadas por la administración ──────────── */
function fichasActualizadas_(desde) {
  var lista = fsConsultar('miembros', [['actualizado', '>', desde]], 300), n = 0;
  lista.forEach(function (m) { n += sincronizar_(m.__id, null, m); });
  return n + ' cambios';
}

/* ── 5. Cuentas invitadas que ya crearon su contraseña ─────── */
function cuentasInvitadas_() {
  var lista = fsConsultar('miembros', [['estado', '==', 'invitada']], 300), n = 0;
  lista.forEach(function (m) { n += sincronizar_(m.__id, null, m); });
  return n + ' activadas o ajustadas';
}

/** Aplica las operaciones de decidirSincronizacion a una cuenta. Devuelve cuántas aplicó. */
function sincronizar_(uid, padron, ficha) {
  ficha = ficha || fsObtener('miembros/' + uid);
  if (!ficha) return 0;
  padron = padron || fsObtener('padron/' + normClave(ficha.clave));
  var cuenta = cuentaPorUid(uid);
  if (!cuenta) return 0;
  var ops = decidirSincronizacion(ficha, cuenta, padron), lote = [], ruta = 'miembros/' + uid;
  ops.forEach(function (op) {
    if (op.tipo === 'baja') {
      lote.push({ ruta: ruta, datos: { estado: 'baja', actualizado: TS }, unir: true }, bitacora_('dar_baja', ruta, 'Baja en el padrón.'));
    } else if (op.tipo === 'deshabilitar') {
      deshabilitarCuenta(uid);
      lote.push(bitacora_('suspender', ruta, 'Cuenta deshabilitada y sesiones cerradas (' + ficha.estado + ').'));
    } else if (op.tipo === 'habilitar') {
      actualizarCuenta(uid, { disableUser: false });
      lote.push(bitacora_('reactivar', ruta, 'Cuenta habilitada.'));
    } else if (op.tipo === 'cambiarRol') {
      lote.push({ ruta: ruta, datos: { rol: op.rol, actualizado: TS }, unir: true }, bitacora_('cambiar_rol', ruta, ficha.rol + ' → ' + op.rol + ' (padrón).'));
    } else if (op.tipo === 'cambiarCorreo') {
      if (cuentaPorCorreo(op.correo)) { lote.push(bitacora_('revisar_solicitud', ruta, 'El correo nuevo del padrón ya lo usa otra cuenta.')); return; }
      actualizarCuenta(uid, { email: op.correo, emailVerified: false, validSince: String(Math.floor(Date.now() / 1000)) });
      lote.push({ ruta: ruta, datos: { estado: 'invitada', actualizado: TS }, unir: true }, bitacora_('cambiar_rol', ruta, 'Correo actualizado desde el padrón; se reinvita.'));
      enviarEnlaceContrasena(op.correo);
    } else if (op.tipo === 'activar') {
      if (!cuenta.emailVerified) actualizarCuenta(uid, { emailVerified: true });
      // Sin «actualizado»: así esta activación no vuelve a entrar en el siguiente ciclo.
      lote.push({ ruta: ruta, datos: { estado: 'activa', activada: TS }, unir: true }, bitacora_('reactivar', ruta, 'La persona creó su contraseña; cuenta activa.'));
    }
  });
  if (lote.length) fsLote(lote);
  return ops.length;
}

/* ── 6. Prácticas (sustituye las Cloud Functions avisarPractica y enviarPractica) ── */
function practicas_(desde) {
  var c = cfg_(), avisadas = 0, enviadas = 0;
  // Aviso a la coordinación de cada solicitud nueva (una sola vez: se marca en _procesador).
  fsConsultar('practicas', [['creado', '>', desde]], 100).forEach(function (d) {
    var marca = '_procesador/aviso_practica_' + d.__id;
    if (fsObtener(marca)) return;
    MailApp.sendEmail({
      to: c.adminCorreo, name: 'Comunidad LAED',
      subject: 'Prácticas LAED · nueva solicitud por revisar · ' + seguro(d.estudio_nombre),
      body: ['Hay una solicitud de prácticas nueva esperando revisión de un profesor.', '',
        'Alumno: ' + seguro(d.nombre) + ' (' + seguro(d.matricula) + '), ' + seguro(d.semestre) + '.º semestre',
        'Estudio: ' + seguro(d.estudio_nombre) + (d.convenio ? ' (convenio LAED)' : ' (sin convenio)'),
        'Área: ' + seguro(d.area), '',
        'Revísala en Comunidad LAED > Prácticas > Panel del profesor.',
        'Nada se envía al estudio hasta que un profesor la apruebe y autorice el envío.'].join('\n')
    });
    fsLote([{ ruta: marca, datos: { fecha: TS }, crear: true }]);
    avisadas++;
  });
  // Envío al estudio de las solicitudes que un profesor autorizó (estado «enviando»).
  fsConsultar('practicas', [['estado', '==', 'enviando']], 50).forEach(function (d) {
    var ruta = 'practicas/' + d.__id;
    var aprobador = fsConsultar('miembros', [['clave', '==', String(d.aprobado_por || '')]], 5);
    var autorizador = fsConsultar('miembros', [['clave', '==', String(d.envio_autorizado_por || '')]], 5);
    var contacto = d.estudio_id ? fsObtener('estudios_privado/' + String(d.estudio_id)) : null;
    var error = revisarEnvioPractica(d, aprobador, autorizador, contacto, new Date());
    var ahora = new Date();
    if (error) {
      fsLote([{ ruta: ruta, datos: { estado: 'error_envio', actualizado: TS }, unir: true,
        agregarA: { historial: [{ estado: 'error_envio', por: 'Sistema', fecha: ahora, nota: error }] } }]);
      return;
    }
    var port = portafolioSeguro(d.portafolio);
    MailApp.sendEmail({
      to: contacto.correo_practicas, cc: c.adminCorreo, replyTo: d.correo, name: 'LAED · Universidad de Monterrey',
      subject: 'Solicitud de prácticas profesionales · LAED UDEM · ' + limpio(d.nombre),
      body: ['Hola' + (contacto.nombre_contacto ? ' ' + limpio(contacto.nombre_contacto) : '') + ':', '',
        'La Licenciatura en Animación y Efectos Digitales (LAED) de la Universidad de Monterrey te comparte la solicitud de prácticas de ' + limpio(d.nombre) + ', revisada y aprobada por su profesor.', '',
        'Alumno: ' + limpio(d.nombre), 'Semestre: ' + limpio(d.semestre) + '.º', 'Correo: ' + limpio(d.correo),
        'Área de interés: ' + limpio(d.area), 'Portafolio: ' + port, '', 'Motivo:', limpio(d.motivo), '',
        'Puedes responder este correo para contactar directamente al alumno. Para dudas sobre el convenio, escribe a la coordinación de LAED (en copia).'].join('\n')
    });
    MailApp.sendEmail({
      to: d.correo, name: 'Comunidad LAED',
      subject: 'Tu solicitud de prácticas se envió a ' + limpio(d.estudio_nombre),
      body: 'Hola ' + limpio(d.nombre) + ':\n\nTu profesor aprobó tu solicitud y ya se envió a ' + limpio(d.estudio_nombre) +
        '. Sigue su estado en Comunidad LAED > Prácticas > Mis solicitudes.\n\nLAED nunca te pedirá tu contraseña por correo.'
    });
    fsLote([{ ruta: ruta, datos: { estado: 'enviada', actualizado: TS }, unir: true,
      agregarA: { historial: [{ estado: 'enviada', por: 'Sistema', fecha: ahora, nota: 'Enviada al contacto de prácticas del estudio.' }] } }]);
    enviadas++;
  });
  return avisadas + ' avisos, ' + enviadas + ' envíos';
}

/* ── Funciones para ejecutar a mano ────────────────────────── */
function probarConexion() {
  var c = cfg_();
  console.log('Proyecto: ' + c.proyecto + ' · cuenta: ' + Session.getEffectiveUser().getEmail());
  console.log('Firestore: ' + fsConsultar('miembros', [], 1).length + ' ficha(s) leída(s) de prueba.');
  console.log('Authentication: ' + (cuentaPorCorreo('prueba-inexistente@example.com') ? 'respuesta inesperada' : 'consulta correcta.'));
  console.log('Invitaciones del padrón: ' + (c.invitarPadron ? 'activadas' : 'desactivadas') + ' · cupo diario: ' + c.invitacionesDia);
  console.log('Conexión correcta. No se escribió nada.');
}

function instalarActivador() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'procesar') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('procesar').timeBased().everyMinutes(5).create();
  console.log('Listo: procesar() correrá cada 5 minutos.');
}

/**
 * Crea la cuenta del administrador principal. Una sola vez, desde el editor.
 * Lee PRINCIPAL_CLAVE, PRINCIPAL_NOMBRE y PRINCIPAL_CORREO de las propiedades del script.
 * El nivel «principal» nunca se asigna desde el sitio.
 */
function crearPrincipal() {
  var p = PropertiesService.getScriptProperties();
  var dato = { clave: normClave(p.getProperty('PRINCIPAL_CLAVE')), nombre: String(p.getProperty('PRINCIPAL_NOMBRE') || '').trim(),
    rol: 'profesor', correo: normCorreo(p.getProperty('PRINCIPAL_CORREO')), estado: 'activo' };
  var v = validarFilaPadron(dato, new Date().getFullYear());
  if (!v.ok) throw new Error('Datos del principal inválidos: ' + v.errores.join(', '));
  if (fichaDeClave_(dato.clave)) throw new Error('Esa clave ya tiene ficha. No se cambió nada.');
  var pd = fsObtener('padron/' + dato.clave);
  if (!pd) fsLote([{ ruta: 'padron/' + dato.clave, datos: Object.assign({}, v.dato, { origen: 'alta_manual', actualizado: TS }), crear: true }]);
  if (cuentaPorCorreo(dato.correo)) throw new Error('Ya existe una cuenta con ese correo. Revísala en la consola.');
  var uid = crearCuenta(dato.correo, dato.nombre);
  fsLote([
    { ruta: 'miembros/' + uid, datos: { clave: dato.clave, rol: 'profesor', estado: 'invitada', admin: 'principal', creado: TS, actualizado: TS }, crear: true },
    { ruta: 'padron/' + dato.clave, datos: { uid: uid }, unir: true },
    { ruta: 'aprobaciones/apr_' + uid, datos: registroAprobacion(dato, uid, { origen: 'alta_principal' }, TS), crear: true },
    bitacora_('cambiar_admin', 'miembros/' + uid, 'Administrador principal creado desde el procesador.')
  ]);
  enviarEnlaceContrasena(dato.correo);
  console.log('Listo. Revisa ' + dato.correo + ' y crea tu contraseña (15 caracteres o más) con el enlace del correo.');
}

/** Lee la hoja del padrón: primera fila con encabezados clave, nombre, rol, correo, generacion, estado. */
function leerHojaPadron_() {
  var id = cfg_().hojaPadron;
  if (!id) throw new Error('Falta la propiedad PADRON_HOJA_ID con el ID de la hoja de cálculo del padrón.');
  var hoja = SpreadsheetApp.openById(id).getSheets()[0], filas = hoja.getDataRange().getValues();
  var cab = filas.shift().map(function (h) { return String(h).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); });
  var anio = new Date().getFullYear();
  return filas.filter(function (f) { return f.join('').trim(); }).map(function (f, i) {
    var o = {}; cab.forEach(function (h, k) { o[h] = f[k]; });
    var v = validarFilaPadron(o, anio); v.fila = i + 2; return v;
  });
}

function revisarPadron() {
  var filas = leerHojaPadron_(), ok = filas.filter(function (f) { return f.ok; }), mal = filas.filter(function (f) { return !f.ok; });
  var por = {}; ok.forEach(function (f) { por[f.dato.rol] = (por[f.dato.rol] || 0) + 1; });
  var claves = {}, repetidas = [];
  ok.forEach(function (f) { if (claves[f.dato.clave]) repetidas.push(f.dato.clave); claves[f.dato.clave] = 1; });
  console.log('Vista previa (no se escribió nada): ' + ok.length + ' filas válidas · ' + JSON.stringify(por) + ' · ' + mal.length + ' con errores.');
  if (repetidas.length) console.log('Claves repetidas (se usará la última): ' + repetidas.length);
  mal.slice(0, 50).forEach(function (f) { console.log('Fila ' + f.fila + ': ' + f.errores.join('; ')); });
}

function cargarPadron() {
  var filas = leerHojaPadron_().filter(function (f) { return f.ok; });
  var cambios = [], nuevos = 0, actualizados = 0;
  filas.forEach(function (f) {
    var actual = fsObtener('padron/' + f.dato.clave);
    var datos = Object.assign({}, f.dato, { origen: actual ? actual.origen || 'carga' : 'carga', actualizado: TS });
    if (actual) { datos.uid = actual.uid || null; if (!actual.uid) delete datos.uid; actualizados++; } else nuevos++;
    cambios.push({ ruta: 'padron/' + f.dato.clave, datos: datos, unir: Boolean(actual) });
    if (cambios.length >= 400) { fsLote(cambios); cambios = []; }
  });
  cambios.push(bitacora_('cargar_padron', 'padron', nuevos + ' nuevos, ' + actualizados + ' actualizados desde la hoja.'));
  fsLote(cambios);
  console.log('Padrón cargado: ' + nuevos + ' nuevos, ' + actualizados + ' actualizados. Los cambios de rol, correo o baja se aplican en el siguiente ciclo.');
}

/**
 * Crea el registro del historial de las cuentas que se aprobaron antes de que existiera aprobaciones/.
 * Lo reconstruye con lo que ya guardaba el sistema (ficha, padrón, solicitud y su revisión) y lo marca
 * como «reconstruido». No cambia ninguna cuenta ni toca los registros que ya existen. Se puede volver
 * a ejecutar sin duplicar nada.
 */
function reconstruirAprobaciones() {
  var fichas = fsConsultar('miembros', [], 1000), hechas = 0, omitidas = 0;
  var solicitudes = fsConsultar('solicitudes', [['estado', 'in', ['invitacion_enviada', 'aprobada']]], 1000);
  fichas.forEach(function (f) {
    if (fsObtener('aprobaciones/apr_' + f.__id)) { omitidas++; return; }
    var pd = fsObtener('padron/' + normClave(f.clave));
    if (!pd) { console.log('Sin registro en el padrón para la cuenta ' + f.__id.slice(0, 6) + '…; se omite.'); omitidas++; return; }
    var s = solicitudes.filter(function (x) { return normClave(x.clave) === normClave(pd.clave) && normCorreo(x.correo) === normCorreo(pd.correo); })[0];
    var ctx = { reconstruido: true, solicitud: s ? s.__id : null };
    if (s && s.revisadoPor) {
      ctx.origen = 'solicitud_aprobada'; ctx.aprobadoPor = s.revisadoPor; ctx.aprobadoPorNombre = nombreDeAdmin_(s.revisadoPor);
      ctx.aprobado = s.revisado instanceof Date ? s.revisado : null;
    } else if (s) {
      ctx.origen = 'padron_solicitud'; ctx.aprobado = s.procesado instanceof Date ? s.procesado : null;
    } else {
      ctx.origen = f.admin === 'principal' ? 'alta_principal' : 'invitacion_padron';
    }
    if (!ctx.aprobado) ctx.aprobado = f.creado instanceof Date ? f.creado : null;
    var persona = { nombre: pd.nombre, correo: pd.correo, rol: f.rol, clave: pd.clave };
    fsLote([
      { ruta: 'aprobaciones/apr_' + f.__id, datos: registroAprobacion(persona, f.__id, ctx, TS), crear: true },
      bitacora_('reconstruir_historial', 'miembros/' + f.__id, 'Registro del historial reconstruido (' + ctx.origen + ').')
    ]);
    hechas++;
  });
  console.log('Historial: ' + hechas + ' registros reconstruidos, ' + omitidas + ' ya existían o se omitieron.');
}
