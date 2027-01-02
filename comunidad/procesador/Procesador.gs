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
 *   8. Catálogos (Fase 5)      → cada 30 minutos, carga a Firestore los listados de la carpeta privada de Drive.
 *   9. Recursos cargados   → archivos de profesores autorizados a Drive, miniatura, evaluación para la administración,
 *                                reemplazos y eliminaciones (Guías y herramientas).
 *   7. Avisos (Fase 4)         → correos a la administración: solicitudes por decidir (sueltas o en
 *                                resumen por hora si llega una ráfaga), resumen diario y alertas.
 *
 * Funciones para ejecutar a mano desde el editor (menú Ejecutar):
 *   probarConexion()    comprueba permisos y acceso al proyecto, sin escribir nada
 *   instalarActivador() programa procesar() cada 5 minutos
 *   crearPrincipal()    crea la cuenta del administrador principal (una sola vez)
 *   revisarPadron()     vista previa de la hoja del padrón: conteos y errores, sin escribir
 *   cargarPadron()      carga la hoja del padrón en Firestore
 *   reconstruirAprobaciones()  crea el historial de las cuentas aprobadas antes de que existiera
 *   probarAvisos()      manda a la administración los cuatro tipos de aviso marcados [PRUEBA]
 *   revisarCatalogos()  vista previa de la carpeta de catálogos: qué se cargaría, sin escribir
 *   cargarCatalogos()   carga ya los catálogos que cambiaron
 *   revisarSolicitudesResueltas()  qué solicitudes por decidir ya tienen cuenta activa, sin escribir
 *   cerrarSolicitudesResueltas()   las cierra una vez (estado «cuenta_activa», con el anterior guardado)
 *   revertirSolicitudesResueltas() deshace esos cierres
 */

var MARGEN_MS = 2 * 60 * 1000;   // traslape entre ciclos para no perder cambios
var AVISOS_CICLO_ = [];          // solicitudes que en este ciclo quedaron esperando una decisión
var ERRORES_CICLO_ = [];         // tareas que fallaron en este ciclo

function procesar() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;    // otro ciclo sigue corriendo
  var p = PropertiesService.getScriptProperties();
  var inicio = new Date();
  var desde = new Date(parseInt(p.getProperty('ULTIMO_CICLO') || '0', 10) - MARGEN_MS);
  var resumen = [];
  AVISOS_CICLO_ = []; ERRORES_CICLO_ = [];
  try {
    resumen.push(tarea_('solicitudes nuevas', solicitudesNuevas_));
    resumen.push(tarea_('solicitudes aprobadas', solicitudesAprobadas_));
    resumen.push(tarea_('padrón', function () { return padronActualizado_(desde); }));
    resumen.push(tarea_('fichas', function () { return fichasActualizadas_(desde); }));
    resumen.push(tarea_('invitadas', cuentasInvitadas_));
    resumen.push(tarea_('solicitudes resueltas', function () { return solicitudesResueltas_(inicio, false); }));
    resumen.push(tarea_('invitaciones pendientes', function () { return invitacionesPendientes_(inicio); }));
    resumen.push(tarea_('prácticas', function () { return practicas_(desde); }));
    resumen.push(tarea_('catálogos', function () { return catalogosSiToca_(inicio); }));
    resumen.push(tarea_('recursos', function () { return recursosCargados_(inicio); }));
    resumen.push(tarea_('avisos', function () { return avisos_(desde, inicio); }));
    p.setProperty('ULTIMO_CICLO', String(inicio.getTime()));
  } finally {
    lock.releaseLock();
  }
  console.log('Ciclo ' + inicio.toISOString() + ' · ' + resumen.join(' · '));
}

function tarea_(nombre, fn) {
  try { return nombre + ': ' + fn(); }
  catch (e) {
    ERRORES_CICLO_.push({ tarea: nombre, error: String(e && e.message || e) });
    console.error('Falló «' + nombre + '»: ' + e.message); return nombre + ': error';
  }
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
    { ruta: 'miembros/' + uid, datos: fichaNueva(padron, TS), crear: true },
    { ruta: 'padron/' + normClave(padron.clave), datos: { uid: uid }, unir: true },
    { ruta: 'aprobaciones/apr_' + uid, datos: registroAprobacion(padron, uid, aprobacion, TS), crear: true },
    bitacora_('crear_cuenta', objetivo || ('padron/' + normClave(padron.clave)), 'Cuenta creada como ' + padron.rol + '; invitación enviada.')
  ]);
  return enviarEnlaceContrasena(padron.correo) ? 'invitada' : 'limite';
}

/* Reenvía el enlace para crear contraseña a una cuenta dada de alta desde el panel que todavía no lo usa. */
function reenviarAlta_(pd) {
  var ficha = fsObtener('miembros/' + pd.uid);
  if (!ficha || ['suspendida', 'bloqueada', 'baja'].indexOf(ficha.estado) >= 0) return 'conflicto';
  return enviarEnlaceContrasena(pd.correo) ? 'reenviada' : 'limite';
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
    if (estado === 'pendiente') { n.pend++; AVISOS_CICLO_.push({ nombre: s.nombre, tipo: s.tipo, fecha: s.creado, motivo: 'pendiente' }); }
    else n.inv++;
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
      AVISOS_CICLO_.push({ nombre: s.nombre, tipo: s.tipo, fecha: s.creado, motivo: 'revision' });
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
    if (estado === 'en_revision') AVISOS_CICLO_.push({ nombre: s.nombre, tipo: s.tipo, fecha: s.creado, motivo: 'revision' });
    n++;
  });
  return n + ' procesadas';
}

/* ── 3. Padrón actualizado ─────────────────────────────────── */
function padronActualizado_(desde) {
  var lista = fsConsultar('padron', [['actualizado', '>', desde]], 300), n = 0, inv = 0;
  var c = cfg_();
  lista.forEach(function (pd) {
    var ruta = 'padron/' + pd.__id;
    // Alta o reenvío pedidos por el propietario desde el panel (Cuentas): se atienden aunque INVITAR_PADRON = no.
    if (pd.invitar === true && pd.origen === 'alta_manual' && pd.estado === 'activo') {
      var r0 = pd.uid ? reenviarAlta_(pd) : invitar_(pd, ruta, { origen: 'alta_principal', aprobadoPor: pd.altaPor || null,
        aprobadoPorNombre: pd.altaPor ? nombreDeAdmin_(pd.altaPor) : '' });
      if (r0 === 'limite') return;                         // sin cupo de correos hoy: se intenta en el siguiente ciclo
      fsLote([{ ruta: ruta, datos: { invitar: false, actualizado: TS }, unir: true },
        bitacora_('invitar_cuenta', ruta, r0 === 'conflicto' ? 'No se invitó: el correo ya lo usa otra cuenta o la cuenta no está activa.' : 'Invitación para crear contraseña enviada (' + r0 + ').')]);
      if (r0 === 'invitada') inv++;
      return;
    }
    if (pd.uid) { n += sincronizar_(pd.uid, pd); return; }
    // Las invitaciones del padrón (INVITAR_PADRON = si) las manda invitacionesPendientes_, en orden de prioridad.
    if (c.invitarPadron && pd.estado === 'activo') PropertiesService.getScriptProperties().deleteProperty('PADRON_SIN_PENDIENTES');
  });
  return n + ' cambios, ' + inv + ' invitaciones';
}

/* ── 3b. Invitaciones pendientes del padrón ───────────────────
   Con INVITAR_PADRON = si, invita cada día a quien está en el padrón y todavía no tiene cuenta, hasta el cupo diario
   (INVITACIONES_DIA). Primero ExLAED, luego alumnos y al final profesores; dentro de cada grupo, por clave.
   Antes solo se invitaba a quien cambiaba en la hoja durante ese ciclo, y el resto esperaba a que se volviera a cargar.
   Para cuidar las lecturas: hasta 25 invitaciones por ciclo, solo mientras haya cupo, y si ya no hay pendientes no se
   vuelve a revisar hasta el día siguiente (o hasta que se cargue el padrón otra vez). */
var ORDEN_INVITACION = { exlaed: 0, alumno: 1, profesor: 2 };
var INVITACIONES_POR_CICLO = 25;
function invitacionesPendientes_(ahora) {
  var c = cfg_();
  if (!c.invitarPadron) return 'desactivadas';
  if (!cupoDisponible_()) return 'sin cupo hoy';
  var p = PropertiesService.getScriptProperties(), hoy = Utilities.formatDate(ahora, 'America/Monterrey', 'yyyy-MM-dd');
  if (p.getProperty('PADRON_SIN_PENDIENTES') === hoy) return 'sin pendientes';
  var orden = function (r) { return ORDEN_INVITACION.hasOwnProperty(r) ? ORDEN_INVITACION[r] : 9; };
  var lista = fsConsultar('padron', [['estado', '==', 'activo']], 3000)
    .filter(function (pd) { return !pd.uid && pd.correo && pd.origen !== 'alta_manual'; })
    .sort(function (a, b) { return orden(a.rol) - orden(b.rol) || String(a.clave).localeCompare(String(b.clave)); });
  if (!lista.length) { p.setProperty('PADRON_SIN_PENDIENTES', hoy); return 'sin pendientes'; }
  var inv = 0, intentos = 0;
  for (var i = 0; i < lista.length && intentos < INVITACIONES_POR_CICLO; i++) {
    if (!cupoDisponible_()) break;
    intentos++;
    var r = invitar_(lista[i], 'padron/' + lista[i].__id, { origen: 'invitacion_padron' });
    if (r === 'limite') break;
    if (r === 'invitada' || r === 'reenviada') inv++;
  }
  return inv + ' invitaciones, ' + Math.max(0, lista.length - inv) + ' pendientes';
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
  if (ops.some(function (op) { return op.tipo === 'activar'; })) solicitudDeCuentaActivada_(uid, ficha, cuenta);
  return ops.length;
}

/* ── 5b. Solicitudes que ya resolvió una cuenta activa (2/1/2027) ──────────
   Ver decidirSolicitudResuelta en Nucleo.gs. Dos caminos, los dos con la misma regla de identidad:
   · al activarse una cuenta, se revisa su solicitud (id = sha256 del correo de la cuenta): una lectura;
   · cada hora, las solicitudes por decidir, para las cuentas que se activaron por otra vía o antes de esta corrección.
   Nada cambia hasta que la propiedad CERRAR_SOLICITUDES_RESUELTAS valga «si». Antes, revisarSolicitudesResueltas()
   muestra en el registro qué haría, sin escribir. Cada cierre guarda el estado anterior, y revertirSolicitudesResueltas()
   lo deshace. Nunca se borra una solicitud, ni se cambia una cuenta, un rol o el padrón. */
var SOLICITUDES_RESUELTAS_CADA_MS = 60 * 60 * 1000;
function cerrarResueltasActivo_() {
  return PropertiesService.getScriptProperties().getProperty('CERRAR_SOLICITUDES_RESUELTAS') === 'si';
}

/** Cuentas que pueden ser de quien hizo la solicitud: la ficha de su clave y la cuenta de su correo. */
function cuentasRelacionadas_(s) {
  var vistas = {}, out = [];
  var agrega = function (uid, ficha, cuenta) {
    if (!uid || vistas[uid]) return;
    vistas[uid] = true;
    ficha = ficha || fsObtener('miembros/' + uid);
    cuenta = cuenta || (ficha ? cuentaPorUid(uid) : null);
    if (ficha && cuenta) out.push({ uid: uid, ficha: ficha, cuenta: cuenta });
  };
  var porClave = fichaDeClave_(s.clave);
  if (porClave) agrega(porClave.__id, porClave, null);
  var porCorreo = cuentaPorCorreo(s.correo);
  if (porCorreo) agrega(porCorreo.localId, null, porCorreo);
  return out;
}

function evaluarSolicitudResuelta_(s) {
  return elegirDecisionResuelta(cuentasRelacionadas_(s).map(function (r) {
    return Object.assign(decidirSolicitudResuelta(s, r.ficha, r.cuenta), { uid: r.uid });
  }));
}

/** Aplica una decisión. Devuelve 'cerrada', 'marcada' o 'sin cambio'. */
function aplicarSolicitudResuelta_(s, d) {
  var ruta = 'solicitudes/' + s.__id;
  if (d.accion === 'cerrar') {
    fsLote([{ ruta: ruta, datos: { estado: d.estado, estadoAnterior: s.estado, cerradaPor: 'procesador', cerrada: TS,
        cuenta: d.uid, motivoCierre: d.motivo }, unir: true },
      bitacora_('cerrar_solicitud', ruta, 'Estado anterior: ' + s.estado + '. ' + d.motivo)]);
    return 'cerrada';
  }
  if (d.accion === 'marcar') {
    if (s.coincidencia === d.coincidencia) return 'sin cambio';
    fsLote([{ ruta: ruta, datos: { coincidencia: d.coincidencia, coincidenciaDetalle: d.motivo, coincidenciaFecha: TS }, unir: true },
      bitacora_('relacionar_solicitud', ruta, d.motivo)]);
    return 'marcada';
  }
  if (s.coincidencia) {   // la cuenta relacionada ya no está activa: se quita el aviso para no confundir
    fsLote([{ ruta: ruta, datos: { coincidencia: null, coincidenciaDetalle: null, coincidenciaFecha: TS }, unir: true }]);
    return 'marcada';
  }
  return 'sin cambio';
}

function solicitudDeCuentaActivada_(uid, ficha, cuenta) {
  if (!cerrarResueltasActivo_() || !cuenta || !cuenta.email) return;
  var s = fsObtener('solicitudes/' + huella_(normCorreo(cuenta.email)));
  if (!s || s.estado === 'aprobada') return;      // las aprobadas las atiende solicitudesAprobadas_
  var d = decidirSolicitudResuelta(s, Object.assign({}, ficha, { estado: 'activa' }), cuenta);
  if (d.accion === 'cerrar') aplicarSolicitudResuelta_(s, Object.assign(d, { uid: uid }));
}

function solicitudesResueltas_(ahora, forzar) {
  if (!forzar && !cerrarResueltasActivo_()) return 'desactivado';
  var p = PropertiesService.getScriptProperties();
  var ultima = parseInt(p.getProperty('SOLICITUDES_RESUELTAS_ULTIMA') || '0', 10);
  if (!forzar && ahora.getTime() - ultima < SOLICITUDES_RESUELTAS_CADA_MS) return 'en espera';
  var n = { cerrada: 0, marcada: 0, 'sin cambio': 0 };
  fsConsultar('solicitudes', [['estado', 'in', ESTADOS_POR_DECIDIR]], 300).forEach(function (s) {
    n[aplicarSolicitudResuelta_(s, evaluarSolicitudResuelta_(s))]++;
  });
  p.setProperty('SOLICITUDES_RESUELTAS_ULTIMA', String(ahora.getTime()));
  return n.cerrada + ' cerradas por cuenta activa, ' + n.marcada + ' avisos actualizados';
}

/* ── 6. Prácticas: aviso de registros nuevos ───────────────────
   Desde el 29/12/2026 el portal NO envía nada a los estudios: cada alumno contacta o aplica por su cuenta.
   El procesador solo avisa a la coordinación cuando un alumno registra un contacto (convenio, sin respuesta)
   o una aplicación externa, con evidencia adjunta, para que un profesor la revise. Una sola vez por registro. */
function practicas_(desde) {
  var c = cfg_(), avisadas = 0;
  fsConsultar('practicas', [['creado', '>', desde]], 100).forEach(function (d) {
    var aviso = avisoPractica(d);
    if (!aviso) return;                                    // registros anteriores (v1) o incompletos: sin aviso
    var marca = '_procesador/aviso_practica_' + d.__id;
    if (fsObtener(marca)) return;
    MailApp.sendEmail({ to: c.adminCorreo, name: 'Comunidad LAED', subject: aviso.asunto, body: aviso.cuerpo });
    fsLote([{ ruta: marca, datos: { fecha: TS }, crear: true }]);
    avisadas++;
  });
  return avisadas + ' avisos';
}

/* ── Funciones para ejecutar a mano ────────────────────────── */
/* Diagnóstico de SOLO LECTURA de las solicitudes por decidir. No escribe nada. El registro no muestra nombres,
   correos ni claves: cada solicitud aparece por los primeros 6 caracteres de su id. */
function revisarSolicitudesResueltas() {
  var todas = fsConsultar('solicitudes', [], 3000), porEstado = {}, porClave = {};
  todas.forEach(function (s) {
    porEstado[s.estado] = (porEstado[s.estado] || 0) + 1;
    var k = normClave(s.clave); (porClave[k] = porClave[k] || []).push(s.estado);
  });
  console.log('Solicitudes por estado: ' + Object.keys(porEstado).sort().map(function (k) { return k + ' ' + porEstado[k]; }).join(', '));
  var n = { cerrar: 0, marcar: 0, nada: 0 }, motivos = {};
  todas.filter(function (s) { return ESTADOS_POR_DECIDIR.indexOf(s.estado) >= 0; }).forEach(function (s) {
    var d = evaluarSolicitudResuelta_(s), otras = porClave[normClave(s.clave)].length - 1;
    n[d.accion]++;
    var k = d.accion + (d.coincidencia ? ' (' + d.coincidencia + ')' : '') + ': ' + d.motivo;
    motivos[k] = (motivos[k] || 0) + 1;
    console.log(s.__id.slice(0, 6) + ' · ' + s.estado + ' · ' + s.tipo + ' → ' + d.accion + (d.coincidencia ? ' (' + d.coincidencia + ')' : '') +
      (otras ? ' · la misma clave tiene otras ' + otras + ' solicitud(es): ' + porClave[normClave(s.clave)].join(', ') : ''));
  });
  Object.keys(motivos).sort().forEach(function (k) { console.log('  ' + motivos[k] + ' × ' + k); });
  console.log('Por decidir: ' + (n.cerrar + n.marcar + n.nada) + ' · se cerrarían (cuenta activa): ' + n.cerrar +
    ' · seguirían con aviso: ' + n.marcar + ' · seguirían igual: ' + n.nada + '. No se escribió nada.');
}
/* Aplica una vez el cierre verificado (aunque la propiedad esté apagada) y muestra el conteo. */
function cerrarSolicitudesResueltas() { console.log(solicitudesResueltas_(new Date(), true)); }
/* Deshace los cierres automáticos: cada solicitud vuelve a su estado anterior, con registro en la bitácora. */
function revertirSolicitudesResueltas() {
  if (cerrarResueltasActivo_()) { console.log('Primero cambia CERRAR_SOLICITUDES_RESUELTAS a «no»; si no, el siguiente ciclo las volvería a cerrar.'); return; }
  var n = 0, validos = ESTADOS_POR_DECIDIR.concat(['invitacion_enviada']);
  fsConsultar('solicitudes', [['estado', '==', 'cuenta_activa']], 1000).forEach(function (s) {
    if (s.cerradaPor !== 'procesador' || validos.indexOf(s.estadoAnterior) < 0) return;
    var ruta = 'solicitudes/' + s.__id;
    fsLote([{ ruta: ruta, datos: { estado: s.estadoAnterior, reabierta: TS }, unir: true },
      bitacora_('reabrir_solicitud', ruta, 'Se deshizo el cierre automático; vuelve a ' + s.estadoAnterior + '.')]);
    n++;
  });
  console.log(n + ' solicitud(es) reabiertas.');
}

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

/** Lee la hoja del padrón: primera fila con encabezados matricula y nomina (o clave), nombre, rol, correo, generacion, estado.
    Alumnos y ExLAED llevan su matrícula; profesores, su número de nómina. Los acentos de los encabezados no importan. */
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

/* ── Reenviar invitaciones (se ejecuta a mano desde el editor) ──
   El enlace para crear contraseña que manda Firebase caduca en 1 hora. Estas funciones mandan uno nuevo a las
   cuentas que siguen «invitadas» (aún no crean su contraseña), al correo del padrón. Respetan el cupo diario
   (INVITACIONES_DIA): si no alcanza, vuelve a ejecutarla al día siguiente y sigue con las que falten.
   No crea cuentas, no cambia roles ni toca a quien ya entró. Cada envío queda en la bitácora. */
function reenviarInvitaciones() { return reenviarInvitacionesDe_(null); }
function reenviarInvitacionesAlumnos() { return reenviarInvitacionesDe_('alumno'); }
function reenviarInvitacionesDe_(rol) {
  var lista = fsConsultar('miembros', [['estado', '==', 'invitada']], 1000), n = { enviadas: 0, sinPadron: 0, faltan: 0 };
  lista.forEach(function (f) {
    if (rol && f.rol !== rol) return;
    var pd = f.clave ? fsObtener('padron/' + normClave(f.clave)) : null;
    if (!pd || pd.estado !== 'activo' || !pd.correo) { n.sinPadron++; return; }
    if (!cupoDisponible_() || !enviarEnlaceContrasena(pd.correo)) { n.faltan++; return; }
    fsLote([bitacora_('invitar_cuenta', 'miembros/' + f.__id, 'Invitación reenviada (reenviarInvitaciones' + (rol ? ', ' + rol : '') + ').')]);
    n.enviadas++;
  });
  console.log('Invitaciones reenviadas: ' + n.enviadas + ' · sin cupo hoy (vuelve a ejecutarla mañana): ' + n.faltan +
    ' · sin registro activo en el padrón: ' + n.sinPadron);
  return n;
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
  PropertiesService.getScriptProperties().deleteProperty('PADRON_SIN_PENDIENTES');   // que el siguiente ciclo revise las invitaciones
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

/* ── 7. Avisos a la administración (Fase 4) ───────────────────
 * Todo el estado vive en las propiedades del script (no en Firestore):
 *   AVISOS_ENVIADOS      momentos de los avisos sueltos de la última hora
 *   AVISOS_COLA          solicitudes juntadas durante una ráfaga · RAFAGA_INICIO cuándo empezó
 *   RESUMEN_DIARIO_ULTIMO día del último resumen diario
 *   FALLOS_SEGUIDOS / ALERTA_FALLOS_ULTIMA · ALERTA_CUPO_DIA · ALERTAS_ADMIN_VISTAS
 * Cada propiedad se guarda solo después de mandar su correo: si el envío falla, se reintenta.
 */
function leerJson_(p, k, def) { try { return JSON.parse(p.getProperty(k) || '') || def; } catch (e) { return def; } }
function enviarAviso_(c, m) { MailApp.sendEmail({ to: c.adminCorreo, name: 'Comunidad LAED', subject: m.subject, body: m.body }); }
function localAhora_(d) {
  var t = Utilities.formatDate(d, 'America/Monterrey', "yyyy-MM-dd'T'HH").split('T');
  return { dia: t[0], hora: parseInt(t[1], 10) };
}

function avisos_(desde, ahora) {
  var c = cfg_();
  if (!c.avisos) return 'desactivados';
  var p = PropertiesService.getScriptProperties(), t = ahora.getTime(), n = { sol: 0, rafaga: 0, diario: 0, alertas: 0 };

  // a) Fallos repetidos del procesador (3 ciclos seguidos; se repite como máximo una vez al día).
  var errores = ERRORES_CICLO_.filter(function (e) { return e.tarea !== 'avisos'; });
  if (errores.length) {
    var veces = parseInt(p.getProperty('FALLOS_SEGUIDOS') || '0', 10) + 1;
    p.setProperty('FALLOS_SEGUIDOS', String(veces));
    if (veces >= 3 && t - parseInt(p.getProperty('ALERTA_FALLOS_ULTIMA') || '0', 10) >= 24 * HORA_MS) {
      enviarAviso_(c, correoAlerta('fallos', { veces: veces, tareas: errores.map(function (e) { return e.tarea; }).join(', '),
        error: errores[errores.length - 1].error }, c.panel));
      p.setProperty('ALERTA_FALLOS_ULTIMA', String(t)); n.alertas++;
    }
  } else {
    p.setProperty('FALLOS_SEGUIDOS', '0'); p.setProperty('ALERTA_FALLOS_ULTIMA', '0');
  }

  // b) Solicitudes por decidir: sueltas, o juntas en un resumen por hora durante una ráfaga.
  var hechos = leerJson_(p, 'AVISOS_ENVIADOS', []).filter(function (x) { return t - x < HORA_MS; });
  var cola = leerJson_(p, 'AVISOS_COLA', []), inicio = parseInt(p.getProperty('RAFAGA_INICIO') || '0', 10);
  var plan = planearAvisos(AVISOS_CICLO_, hechos.length, c.avisosPorHora, cola.length > 0);
  plan.sueltos.forEach(function (item) {
    enviarAviso_(c, correoSolicitud(item, c.panel)); hechos.push(t); n.sol++;
    p.setProperty('AVISOS_ENVIADOS', JSON.stringify(hechos));
  });
  if (plan.alResumen.length) {
    cola = cola.concat(plan.alResumen).slice(-500);
    if (!inicio) inicio = t;
    p.setProperty('AVISOS_COLA', JSON.stringify(cola)); p.setProperty('RAFAGA_INICIO', String(inicio));
  }
  if (tocaResumenRafaga(cola, inicio, t)) {
    enviarAviso_(c, correoRafaga(cola, c.panel)); n.rafaga++;
    p.setProperty('AVISOS_COLA', '[]'); p.setProperty('RAFAGA_INICIO', '0');
  }
  p.setProperty('AVISOS_ENVIADOS', JSON.stringify(hechos));

  // c) Cambios en los permisos de administración (cada uno se avisa una sola vez).
  var vistos = leerJson_(p, 'ALERTAS_ADMIN_VISTAS', []);
  fsConsultar('auditoria', [['fecha', '>', desde]], 300).forEach(function (a) {
    if (a.accion !== 'cambiar_admin' || vistos.indexOf(a.__id) >= 0) return;
    var cuenta = String(a.objetivo || '').split('/').pop();
    enviarAviso_(c, correoAlerta('admin', { cuenta: cuenta, detalle: a.detalle, fecha: a.fecha }, c.panel)); n.alertas++;
    vistos.push(a.__id); p.setProperty('ALERTAS_ADMIN_VISTAS', JSON.stringify(vistos.slice(-200)));
  });

  // d) Cupo diario de invitaciones agotado (una vez al día).
  var local = localAhora_(ahora);
  if (!cupoDisponible_() && p.getProperty('ALERTA_CUPO_DIA') !== local.dia) {
    enviarAviso_(c, correoAlerta('cupo', { cupo: c.invitacionesDia }, c.panel)); n.alertas++;
    p.setProperty('ALERTA_CUPO_DIA', local.dia);
  }

  // d2) Bolsa de trabajo sin actualizar en más de 36 horas (una vez al día).
  var bolsa = fsObtener('catalogos/vacantes');
  if (bolsa && bolsa.actualizado instanceof Date && t - bolsa.actualizado.getTime() > 36 * HORA_MS && p.getProperty('ALERTA_VACANTES_DIA') !== local.dia) {
    enviarAviso_(c, correoAlerta('vacantes', { desde: bolsa.actualizado, horas: Math.round((t - bolsa.actualizado.getTime()) / HORA_MS) }, c.panel)); n.alertas++;
    p.setProperty('ALERTA_VACANTES_DIA', local.dia);
  }

  // e) Resumen diario de pendientes (solo si hay algo pendiente).
  if (tocaResumenDiario(p.getProperty('RESUMEN_DIARIO_ULTIMO'), local.dia, local.hora, c.resumenHora)) {
    var conteo = conteoPendientes_(ahora), total = conteo.pendiente + conteo.en_revision + conteo.info_solicitada;
    if (total) { enviarAviso_(c, correoDiario(conteo, c.panel)); n.diario++; }
    p.setProperty('RESUMEN_DIARIO_ULTIMO', local.dia);
  }
  return n.sol + ' sueltos, ' + n.rafaga + ' resumen de ráfaga, ' + n.diario + ' diario, ' + n.alertas + ' alertas' +
    (cola.length && !tocaResumenRafaga(cola, inicio, t) ? ' (' + cola.length + ' en espera del resumen)' : '');
}

function conteoPendientes_(ahora) {
  var c = { pendiente: 0, en_revision: 0, info_solicitada: 0, invitadasSinActivar: 0, masAntiguaDias: 0 }, antigua = null;
  fsConsultar('solicitudes', [['estado', 'in', ['pendiente', 'en_revision', 'info_solicitada']]], 1000).forEach(function (s) {
    c[s.estado]++;
    if (s.creado instanceof Date && (!antigua || s.creado < antigua)) antigua = s.creado;
  });
  if (antigua) c.masAntiguaDias = Math.floor((ahora.getTime() - antigua.getTime()) / (24 * HORA_MS));
  c.invitadasSinActivar = fsConsultar('miembros', [['estado', '==', 'invitada']], 1000).length;
  return c;
}

/**
 * Manda a la administración los cuatro tipos de aviso, marcados [PRUEBA], sin tocar el estado real:
 *   1. una solicitud por revisar (ficticia)
 *   2. el resumen de una ráfaga simulada de 8 solicitudes (que llegan en un solo correo)
 *   3. el resumen diario, con los conteos reales de hoy
 *   4. una alerta de cambio de administración (ficticia)
 */
function probarAvisos() {
  var c = cfg_(), ahora = new Date();
  var nombres = ['Ana Prueba', 'Beto Prueba', 'Carla Prueba', 'Dani Prueba', 'Elena Prueba', 'Fer Prueba', 'Gabi Prueba', 'Hugo Prueba'];
  var rafaga = nombres.map(function (nom, i) { return { nombre: nom, tipo: ['alumno', 'exlaed', 'profesor'][i % 3], fecha: new Date(ahora.getTime() - (8 - i) * 60000), motivo: 'pendiente' }; });
  var plan = planearAvisos(rafaga, 0, c.avisosPorHora, false);
  enviarAviso_(c, correoSolicitud({ nombre: 'Persona de prueba', tipo: 'exlaed', fecha: ahora, motivo: 'pendiente' }, c.panel, true));
  enviarAviso_(c, correoRafaga(plan.alResumen.length ? plan.alResumen : rafaga, c.panel, true));
  enviarAviso_(c, correoDiario(conteoPendientes_(ahora), c.panel, true));
  enviarAviso_(c, correoAlerta('admin', { cuenta: 'pruebaXYZ123', detalle: 'Alta del administrador principal (simulada).', fecha: ahora }, c.panel, true));
  console.log('Ráfaga simulada de ' + rafaga.length + ' solicitudes: ' + plan.sueltos.length + ' correos sueltos y ' + (plan.alResumen.length ? 1 : 0) + ' resumen.');
  console.log('Listo: se enviaron 4 avisos de prueba a ' + c.adminCorreo + '. Revisa tu bandeja (y Spam).');
}

/* ── 8. Catálogos de consulta (Fase 5) ────────────────────────
 * Lee los .json de la carpeta privada CATALOGOS_CARPETA_ID y guarda cada uno en catalogos/{nombre}.
 * Solo escribe cuando el contenido cambió (huella SHA-256). Desde las páginas nadie puede escribirlos.
 */
function huella_(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function leerCarpetaCatalogos_() {
  var c = cfg_();
  if (!c.carpetaCatalogos) throw new Error('Falta la propiedad CATALOGOS_CARPETA_ID (el ID de la carpeta privada de Drive con los catálogos).');
  var it = DriveApp.getFolderById(c.carpetaCatalogos).getFiles(), lista = [];
  while (it.hasNext()) {
    var f = it.next(), nom = f.getName();
    if (!/\.json$/i.test(nom)) continue;
    lista.push({ archivo: nom, texto: f.getBlob().getDataAsString('UTF-8') });
  }
  return lista;
}

/** Revisa la carpeta y devuelve qué haría con cada archivo. escribir = true para cargar. */
function procesarCatalogos_(escribir) {
  var r = { cargados: [], iguales: [], errores: [] };
  leerCarpetaCatalogos_().forEach(function (a) {
    if (a.archivo.toLowerCase() === ARCHIVO_CONTACTOS) { contactosEstudios_(a.texto, escribir, r); return; }
    var p = prepararCatalogo(a.archivo, a.texto);
    if (p.error) { r.errores.push(a.archivo + ': ' + p.error); return; }
    var h = huella_(p.datos), actual = fsObtener('catalogos/' + p.nombre);
    if (actual && actual.huella === h && JSON.stringify(actual.audiencia) === JSON.stringify(p.audiencia)) { r.iguales.push(p.nombre); return; }
    if (escribir) {
      fsLote([
        { ruta: 'catalogos/' + p.nombre, datos: { audiencia: p.audiencia, datos: p.datos, huella: h, bytes: p.bytes, archivo: a.archivo,
          version: (actual && actual.version ? actual.version : 0) + 1, actualizado: TS } },
        bitacora_('cargar_catalogo', 'catalogos/' + p.nombre, 'Catálogo cargado desde Drive (' + Math.round(p.bytes / 1024) + ' KB).')
      ]);
    }
    r.cargados.push(p.nombre + ' (' + Math.round(p.bytes / 1024) + ' KB, para ' + p.audiencia.join(', ') + ')');
  });
  return r;
}

/* Contactos de prácticas: van a estudios_privado/{id} (cerrado para las páginas). Un estudio que
   desaparece del archivo queda inactivo: el procesador ya no le enviará solicitudes. */
function contactosEstudios_(texto, escribir, r) {
  var p = prepararContactosEstudios(texto);
  if (p.error) { r.errores.push(ARCHIVO_CONTACTOS + ': ' + p.error); return; }
  var h = huella_(JSON.stringify(p.contactos)), marca = fsObtener('_procesador/contactos_estudios');
  if (marca && marca.huella === h) { r.iguales.push('contactos de estudios'); return; }
  if (escribir) {
    var ids = p.contactos.map(function (c) { return c.id; });
    var cambios = p.contactos.map(function (c) {
      return { ruta: 'estudios_privado/' + c.id, datos: { correo_practicas: c.correo_practicas, nombre_contacto: c.nombre_contacto,
        activo: c.activo, vigencia: c.vigencia, actualizado: TS } };
    });
    ((marca && marca.ids) || []).filter(function (id) { return ids.indexOf(id) < 0; }).forEach(function (id) {
      cambios.push({ ruta: 'estudios_privado/' + id, datos: { activo: false, actualizado: TS }, unir: true });
    });
    cambios.push({ ruta: '_procesador/contactos_estudios', datos: { huella: h, ids: ids, actualizado: TS } });
    cambios.push(bitacora_('cargar_contactos_estudios', 'estudios_privado', p.contactos.length + ' contactos de prácticas cargados desde Drive.'));
    fsLote(cambios);
  }
  r.cargados.push('contactos de estudios (' + p.contactos.length + ', privados)');
}

function catalogosSiToca_(ahora) {
  if (!cfg_().carpetaCatalogos) return 'sin carpeta';
  var p = PropertiesService.getScriptProperties(), ultimo = parseInt(p.getProperty('CATALOGOS_ULTIMA') || '0', 10);
  if (ahora.getTime() - ultimo < 30 * 60 * 1000) return 'al día';
  var r = procesarCatalogos_(true);
  p.setProperty('CATALOGOS_ULTIMA', String(ahora.getTime()));
  if (r.errores.length) console.error('Catálogos con error: ' + r.errores.join(' · '));
  return r.cargados.length + ' cargados, ' + r.iguales.length + ' sin cambios, ' + r.errores.length + ' con error';
}

function revisarCatalogos() {
  var r = procesarCatalogos_(false);
  console.log('Se cargarían: ' + (r.cargados.join(' · ') || 'ninguno'));
  console.log('Sin cambios: ' + (r.iguales.join(', ') || 'ninguno'));
  if (r.errores.length) console.log('Con error (no se cargan): ' + r.errores.join(' · '));
  console.log('No se escribió nada.');
}

function cargarCatalogos() {
  var r = procesarCatalogos_(true);
  PropertiesService.getScriptProperties().setProperty('CATALOGOS_ULTIMA', String(Date.now()));
  console.log('Cargados: ' + (r.cargados.join(' · ') || 'ninguno') + ' · sin cambios: ' + r.iguales.length);
  if (r.errores.length) console.log('Con error (no se cargaron): ' + r.errores.join(' · '));
}

/* ── 9. Recursos que cargan los profesores en Guías (30/12/2026) ─────────────
   El navegador del profesor autorizado escribe el archivo en partes (subidas/{id}/partes/{n}) y marca la subida
   «lista». Aquí se une, se guarda en la carpeta institucional RECURSOS_CARPETA_ID (Drive, sin costo), se comparte
   con enlace de solo lectura, se pone el nombre del autor, se genera la miniatura si el navegador no pudo
   (PDF y documentos) y se deja la evaluación en recursos_eval/{id}, que solo lee el administrador.
   Al reemplazar, el archivo anterior va a la papelera de Drive; al eliminar, también el documento. */
var SUBIDAS_POR_CICLO = 3;
var ETIQUETA_ESTRUCTURA = { guia_completa: 'Guía completa', flujo: 'Flujo de trabajo', serie: 'Serie por volúmenes', capitulos: 'Tutorial por capítulos' };
var VIDEOS_POR_CICLO = 10;   // enlaces de video revisados por ciclo (solo metadatos de Drive)
var NUEVAS_MINIATURAS_ = [];
var SUBIDA_VENCIDA_MS = 24 * HORA_MS;

// Acceso a Drive (separado para poder probar el resto sin Drive).
function driveGuardar_(carpetaId, nombre, mime, b64partes) {
  var bytes = [];
  b64partes.forEach(function (b) { bytes = bytes.concat(Utilities.base64Decode(b)); });
  var f = DriveApp.getFolderById(carpetaId).createFile(Utilities.newBlob(bytes, mime, nombre));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { id: f.getId(), bytes: bytes.length };
}
/* YouTube: con oEmbed (público, sin descargar nada) se sabe si el video existe y se puede insertar, y de qué canal es.
   Un video «Privado» o con la inserción desactivada responde 401/403. No distingue «Público» de «No listado»: eso lo confirma la administración. */
function youtubeOembed_(id) {
  var r = UrlFetchApp.fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id), { muteHttpExceptions: true });
  return { codigo: r.getResponseCode(), datos: r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null };
}
function youtubeRevisar_(id) {
  var COMO = ' En YouTube Studio: Visibilidad «No listado» y deja activada «Permitir inserción»; después vuelve a enviarlo a revisión.';
  var o;
  try { o = youtubeOembed_(id); } catch (e) { return { ok: true }; }   // sin respuesta de YouTube: lo decide la administración
  if (o.codigo === 401 || o.codigo === 403) return { ok: false, error: 'El video es privado o no permite insertarse en otras páginas.' + COMO };
  if (o.codigo === 404 || o.codigo === 400) return { ok: false, error: 'YouTube no encuentra ese video: puede haberse borrado o el enlace está incompleto.' };
  if (o.codigo !== 200 || !o.datos) return { ok: true };
  var mini = /^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/[a-z0-9_]+\.jpg$/.test(o.datos.thumbnail_url || '') ? o.datos.thumbnail_url : '';
  return { ok: true, autor: o.datos.author_name || '', mini: mini };
}
/* Revisa un video de Drive sin descargarlo: que exista, sea video y se comparta para verse (no para editarse). */
function driveRevisarVideo_(id) {
  var COMO = ' En Drive: Compartir → Acceso general → «Cualquier persona con el enlace» con el rol «Lector», y vuelve a enviarlo a revisión.';
  var f;
  try { f = DriveApp.getFileById(id); } catch (e) { return { ok: false, error: 'No se pudo abrir el video con ese enlace: puede estar restringido o haberse borrado.' + COMO }; }
  try {
    if (f.isTrashed && f.isTrashed()) return { ok: false, error: 'El video está en la papelera de Drive.' };
    if (!/^video\//.test(String(f.getMimeType()))) return { ok: false, error: 'El enlace de Drive no es un video. Para documentos usa «Documento o guía».' };
    var acceso = String(f.getSharingAccess()), permiso = String(f.getSharingPermission());
    if (acceso !== 'ANYONE_WITH_LINK' && acceso !== 'ANYONE') return { ok: false, error: 'El video solo lo pueden ver personas invitadas o de UDEM, y a muchos les aparecerá «Necesitas permiso».' + COMO };
    if (permiso !== 'VIEW' && permiso !== 'COMMENT') return { ok: false, error: 'Cualquier persona con el enlace puede editar el video. Cambia el rol a «Lector».' };
    return { ok: true, mini: driveMiniatura_(id) };
  } catch (e) { return { ok: false, error: 'No se pudieron revisar los permisos del video.' + COMO }; }
}
function drivePapelera_(id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }
function driveMiniatura_(id) {
  try {
    var b = DriveApp.getFileById(id).getThumbnail();
    if (!b) return '';
    var d = Utilities.base64Encode(b.getBytes());
    return d.length <= 140000 ? 'data:' + (b.getContentType() || 'image/png') + ';base64,' + d : '';
  } catch (e) { return ''; }
}
function nombreAutor_(uid) {
  var m = fsObtener('miembros/' + uid), pd = m && m.clave ? fsObtener('padron/' + m.clave) : null;
  return pd && pd.nombre ? String(pd.nombre).slice(0, 80) : '';
}
function borrarSubida_(sub) {
  var cambios = [];
  for (var i = 0; i < Math.min(sub.partes || 0, MAX_PARTES); i++) cambios.push({ ruta: 'subidas/' + sub.__id + '/partes/' + i, borrar: true });
  cambios.push({ ruta: 'subidas/' + sub.__id, borrar: true });
  fsLote(cambios);
}

function recursosCargados_(ahora) {
  var c = cfg_(), n = { cargados: 0, videos: 0, eliminados: 0, miniaturas: 0, vencidas: 0, errores: 0 };
  if (!c.carpetaRecursos) return 'sin carpeta de recursos';
  // 1. Subidas listas → Drive
  fsConsultar('subidas', [['estado', '==', 'lista']], SUBIDAS_POR_CICLO).forEach(function (sub) {
    var rid = sub.recurso, r = fsObtener('recursos/' + rid);
    if (!r || r.autor !== sub.autor || r.estado !== 'subiendo') { borrarSubida_(sub); return; }
    var partes = [];
    for (var i = 0; i < Math.min(sub.partes || 0, MAX_PARTES); i++) { var p = fsObtener('subidas/' + sub.__id + '/partes/' + i); partes.push(p ? p.d : null); }
    var rev = revisarSubida(sub, partes);
    if (!rev.ok) {
      n.errores++;
      fsLote([{ ruta: 'recursos/' + rid, datos: { estado: 'ajustes', mensaje: 'No se pudo recibir el archivo: ' + rev.error + ' Vuelve a subirlo.', actualizado: TS }, unir: true },
        bitacora_('editar_recurso', 'recursos/' + rid, 'Carga fallida: ' + rev.error)]);
      borrarSubida_(sub); return;
    }
    var g = driveGuardar_(c.carpetaRecursos, nombreArchivo(rid, sub.nombre), sub.mime, partes);
    var anterior = r.archivo && r.archivo.driveId;
    var archivo = { nombre: String(sub.nombre).slice(0, 140), mime: sub.mime, bytes: g.bytes, driveId: g.id, ver: 'https://drive.google.com/file/d/' + g.id + '/preview' };
    var datos = { archivo: archivo, enlace: 'https://drive.google.com/file/d/' + g.id + '/view', estado: 'en_revision', autorNombre: nombreAutor_(r.autor), actualizado: TS };
    if (!r.miniatura) { var mini = driveMiniatura_(g.id); if (mini) datos.miniatura = mini; else NUEVAS_MINIATURAS_.push({ id: rid, driveId: g.id, intentos: 0 }); }
    var ev = evaluarRecurso(Object.assign({}, r, { archivo: archivo })), previa = fsObtener('recursos_eval/' + rid);
    fsLote([
      { ruta: 'recursos/' + rid, datos: datos, unir: true },
      { ruta: 'recursos_eval/' + rid, datos: Object.assign(ev, { notas: (previa && previa.notas) || '', decision: 'pendiente', evaluado: TS,
          reemplazo: Boolean(anterior), revisado: (previa && previa.revisado) || null, revisadoPor: (previa && previa.revisadoPor) || '' }) },
      bitacora_('editar_recurso', 'recursos/' + rid, (anterior ? 'Archivo reemplazado' : 'Archivo recibido') + ' (' + Math.round(g.bytes / 1024) + ' KB). Pasa a revisión.')
    ]);
    if (anterior && anterior !== g.id) drivePapelera_(anterior);
    borrarSubida_(sub); n.cargados++;
  });
  // 1b. Videos enlazados (Drive u OneDrive) que llegaron a revisión o cambiaron desde la última evaluación.
  //     Drive: se confirma que es un video compartido como «Cualquier persona con el enlace · Lector». OneDrive no se puede
  //     revisar desde aquí: queda la evaluación y la administración confirma en la vista previa. Nunca se descarga el video.
  fsConsultar('recursos', [['estado', '==', 'en_revision']], 40).forEach(function (r) {
    // También los grupos (guías y procesos agrupados): no tienen archivo; se evalúan con sus partes.
    if (r.origen !== 'carga' || !(r.video || r.estructura) || n.videos >= VIDEOS_POR_CICLO) return;
    var previa = fsObtener('recursos_eval/' + r.__id), cuando = function (d) { return d instanceof Date ? d.getTime() : 0; };
    if (previa && previa.evaluado && cuando(r.actualizado) <= cuando(previa.evaluado)) return;   // ya revisado tal como está
    var rev = r.estructura ? { ok: true } : r.video.proveedor === 'drive' ? driveRevisarVideo_(r.video.id) : r.video.proveedor === 'youtube' ? youtubeRevisar_(r.video.id) : { ok: true };
    var datos = { autorNombre: nombreAutor_(r.autor), actualizado: TS };
    if (!rev.ok) Object.assign(datos, { estado: 'ajustes', mensaje: rev.error });
    else if (rev.mini && !r.miniatura) datos.miniatura = rev.mini;
    var ev = evaluarRecurso(r);
    if (r.estructura) {
      var partes = fsConsultar('recursos', [['grupo', '==', r.__id]], 200).filter(function (x) { return x.estado !== 'eliminar'; });
      var videos = partes.filter(function (x) { return x.video; }).length;
      ev.razones.push(ETIQUETA_ESTRUCTURA[r.estructura] + ' con ' + partes.length + (partes.length === 1 ? ' parte' : ' partes') + ' (' + videos + ' en video, ' + (partes.length - videos) + ' documentos).');
      if (partes.length < 2) ev.razones.push('Tiene menos de dos partes: quizá funcione mejor como recurso individual.');
      var pend = partes.filter(function (x) { return x.estado === 'subiendo' || x.estado === 'ajustes'; }).length;
      if (pend) ev.razones.push(pend + (pend === 1 ? ' parte todavía se procesa o requiere ajustes.' : ' partes todavía se procesan o requieren ajustes.'));
      if (partes.length >= 3) { ev.utilidad = Math.min(3, ev.utilidad + 1); ev.puntaje = ev.utilidad + ev.relevancia + ev.aplicabilidad + ev.alcance; }
    }
    if (r.video && (r.video.proveedor === 'onedrive' || r.video.proveedor === 'sharepoint')) ev.razones.push('OneDrive no se revisa automáticamente: confirma en la vista previa que se ve sin pedir permisos.');
    if (r.video && r.video.proveedor === 'youtube') ev.razones.push('YouTube: el profesor declaró que es propio, exclusivo para UDEM y sin distribución externa.' +
      (rev.autor ? ' Canal según YouTube: «' + String(rev.autor).replace(/[<>{}\\]/g, '').slice(0, 80) + '».' : '') + ' Confirma que es su canal y que el video está «No listado».');
    if (!rev.ok) ev.razones.push('Devuelto al profesor: ' + rev.error);
    fsLote([
      { ruta: 'recursos/' + r.__id, datos: datos, unir: true },
      { ruta: 'recursos_eval/' + r.__id, datos: Object.assign(ev, { notas: (previa && previa.notas) || '', decision: rev.ok ? 'pendiente' : 'ajustes', evaluado: TS,
          reemplazo: Boolean(previa), revisado: (previa && previa.revisado) || null, revisadoPor: (previa && previa.revisadoPor) || '' }) },
      bitacora_('editar_recurso', 'recursos/' + r.__id, r.estructura ? 'Guía agrupada evaluada; pasa a revisión de la administración.' : rev.ok ? 'Video enlazado revisado; pasa a revisión de la administración.' : 'Video enlazado con problema de permisos: ' + rev.error)
    ]);
    n.videos++; if (!rev.ok) n.errores++;
  });
  // 2. Eliminaciones pedidas por el autor
  fsConsultar('recursos', [['estado', '==', 'eliminar']], 20).forEach(function (r) {
    if (r.origen !== 'carga') return;
    if (r.archivo && r.archivo.driveId) drivePapelera_(r.archivo.driveId);
    // Grupo eliminado: se van con él todas sus partes (y sus archivos a la papelera)
    if (r.estructura) fsConsultar('recursos', [['grupo', '==', r.__id]], 200).forEach(function (x) {
      if (x.autor !== r.autor) return;
      if (x.archivo && x.archivo.driveId) drivePapelera_(x.archivo.driveId);
      fsLote([{ ruta: 'recursos/' + x.__id, borrar: true }, { ruta: 'recursos_eval/' + x.__id, borrar: true }]);
    });
    fsLote([{ ruta: 'recursos/' + r.__id, borrar: true }, { ruta: 'recursos_eval/' + r.__id, borrar: true },
      bitacora_('archivar_recurso', 'recursos/' + r.__id, 'Recurso eliminado por su autor; el archivo quedó en la papelera de Drive.')]);
    n.eliminados++;
  });
  // 3. Miniaturas que Drive todavía no tenía (PDF y documentos tardan unos minutos). La lista vive en las propiedades
  //    del script para no consultar toda la colección en cada ciclo (cuidar las lecturas del plan gratuito).
  var props = PropertiesService.getScriptProperties(), pend = leerJson_(props, 'MINIATURAS_PENDIENTES', []), siguen = [];
  pend.forEach(function (x) {
    var mini = driveMiniatura_(x.driveId), r = mini ? fsObtener('recursos/' + x.id) : null;
    if (mini && r && r.archivo && r.archivo.driveId === x.driveId && !r.miniatura) { fsLote([{ ruta: 'recursos/' + x.id, datos: { miniatura: mini }, unir: true }]); n.miniaturas++; }
    else if (!mini && (x.intentos || 0) < 12) siguen.push({ id: x.id, driveId: x.driveId, intentos: (x.intentos || 0) + 1 });
  });
  props.setProperty('MINIATURAS_PENDIENTES', JSON.stringify(siguen.concat(NUEVAS_MINIATURAS_).slice(-50)));
  NUEVAS_MINIATURAS_ = [];
  // 4. Subidas abandonadas (el navegador se cerró a la mitad): se borran a las 24 h
  fsConsultar('subidas', [['estado', '==', 'cargando']], 50).forEach(function (sub) {
    if (sub.creado instanceof Date && ahora.getTime() - sub.creado.getTime() > SUBIDA_VENCIDA_MS) { borrarSubida_(sub); n.vencidas++; }
  });
  return n.cargados + ' cargados, ' + n.videos + ' videos revisados, ' + n.eliminados + ' eliminados, ' + n.miniaturas + ' miniaturas, ' + n.vencidas + ' vencidas, ' + n.errores + ' con error';
}

