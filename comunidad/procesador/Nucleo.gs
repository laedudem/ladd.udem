/**
 * Comunidad LAED · Procesador · Núcleo de decisiones
 *
 * Funciones puras: reciben datos y devuelven qué hacer. No llaman a Firestore, a Identity Toolkit
 * ni al correo, para poder probarlas fuera de Apps Script (test/procesador.test.mjs).
 *
 * Reglas de seguridad que aplican aquí:
 *  - La matrícula (clave) nunca es contraseña: las cuentas se crean con una contraseña aleatoria
 *    que nadie conoce y la persona crea la suya con el enlace de un solo uso que manda Firebase.
 *  - Una solicitud solo se aprueba sola si clave, correo y tipo coinciden con un registro activo del padrón.
 *  - Nada de lo que decide el núcleo se le muestra al visitante: la página siempre da el mismo mensaje.
 */

var ROLES = ['alumno', 'exlaed', 'profesor'];
var ESTADOS_SIN_ACCESO = ['suspendida', 'bloqueada', 'baja'];

function normCorreo(c) { return String(c == null ? '' : c).trim().toLowerCase(); }
function normClave(c) { return String(c == null ? '' : c).trim().toUpperCase(); }
function correoUdem(c) { return /^[^@\s]+@udem\.edu(\.mx)?$/.test(normCorreo(c)); }
function correoValido(c) { var v = normCorreo(c); return v.length <= 120 && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(v); }
function nombreValido(n) { return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,80}$/.test(String(n || '')); }

/**
 * ¿La solicitud coincide con el padrón?
 * Coincide solo si: el registro existe y está activo, el correo es exactamente el del padrón
 * y el tipo que eligió la persona es el rol del padrón.
 */
function coincidePadron(sol, padron) {
  if (!sol || !padron) return false;
  if (padron.estado !== 'activo') return false;
  if (normClave(sol.clave) !== normClave(padron.clave)) return false;
  if (normCorreo(sol.correo) !== normCorreo(padron.correo)) return false;
  if (sol.tipo !== padron.rol) return false;
  return true;
}

/**
 * Decide qué hacer con una solicitud nueva.
 * @param sol      solicitud (nombre, clave, correo, tipo)
 * @param padron   registro padron/{clave} o null
 * @param miembro  ficha miembros/{uid} de esa clave si ya existe cuenta, o null
 * @return { accion: 'invitar' | 'reenviar' | 'pendiente', estado, motivo }
 *   invitar   → crear cuenta, ficha «invitada» y mandar el enlace para crear contraseña
 *   reenviar  → ya tiene cuenta activa o invitada: solo se manda otro enlace al correo del padrón
 *   pendiente → pasa al módulo de Solicitudes para revisión humana (motivo solo para la administración)
 */
function decidirSolicitud(sol, padron, miembro) {
  if (!coincidePadron(sol, padron)) {
    var motivo = !padron ? 'La clave no está en el padrón.'
      : padron.estado !== 'activo' ? 'El registro del padrón está dado de baja.'
      : normCorreo(sol.correo) !== normCorreo(padron.correo) ? 'El correo no coincide con el del padrón.'
      : 'El tipo elegido no coincide con el rol del padrón.';
    return { accion: 'pendiente', estado: 'pendiente', motivo: motivo };
  }
  if (miembro && ESTADOS_SIN_ACCESO.indexOf(miembro.estado) >= 0) {
    return { accion: 'pendiente', estado: 'pendiente', motivo: 'La cuenta de esta clave está ' + miembro.estado + '.' };
  }
  if (miembro) return { accion: 'reenviar', estado: 'invitacion_enviada', motivo: 'Ya tenía cuenta; se reenvió el enlace.' };
  return { accion: 'invitar', estado: 'invitacion_enviada', motivo: 'Coincide con el padrón.' };
}

/**
 * Solicitud aprobada a mano en el módulo de Solicitudes.
 * Si la clave ya está en el padrón con otro correo, no se toca: vuelve a revisión con una nota.
 * @return { accion: 'invitar' | 'reenviar' | 'revision', padronNuevo, motivo }
 */
function decidirAprobada(sol, padron, miembro) {
  var rol = ROLES.indexOf(sol.rolAsignado) >= 0 ? sol.rolAsignado : null;
  if (!rol) return { accion: 'revision', motivo: 'Falta el rol asignado.' };
  if (padron && normCorreo(padron.correo) !== normCorreo(sol.correo)) {
    return { accion: 'revision', motivo: 'La clave ya está en el padrón con otro correo. Revisa el padrón antes de aprobar.' };
  }
  if (miembro && ESTADOS_SIN_ACCESO.indexOf(miembro.estado) >= 0) {
    return { accion: 'revision', motivo: 'La cuenta de esta clave está ' + miembro.estado + '. Reactívala primero.' };
  }
  var padronNuevo = padron ? null : {
    clave: normClave(sol.clave), nombre: String(sol.nombre).trim(), rol: rol, correo: normCorreo(sol.correo),
    estado: 'activo', origen: 'alta_manual'
  };
  return { accion: miembro ? 'reenviar' : 'invitar', padronNuevo: padronNuevo, motivo: 'Aprobada por la administración.' };
}

/**
 * Sincroniza una cuenta con su padrón y su ficha.
 * @param miembro  ficha miembros/{uid}
 * @param usuario  usuario de Identity Toolkit ({ email, emailVerified, disabled, createdAt, passwordUpdatedAt })
 * @param padron   padron/{clave} o null
 * @return lista de operaciones:
 *   { tipo: 'activar' }                     la persona ya creó su contraseña → correo verificado y ficha «activa»
 *   { tipo: 'deshabilitar' }                ficha sin acceso → cuenta deshabilitada y sesiones cerradas
 *   { tipo: 'habilitar' }                   ficha con acceso y cuenta deshabilitada
 *   { tipo: 'baja' }                        el padrón la dio de baja → ficha «baja»
 *   { tipo: 'cambiarRol', rol }             cambió el rol en el padrón (por ejemplo, Alumno → ExLAED)
 *   { tipo: 'cambiarCorreo', correo }       cambió el correo en el padrón → se reinvita a ese correo
 */
function decidirSincronizacion(miembro, usuario, padron) {
  var ops = [];
  if (!miembro || !usuario) return ops;
  var estado = miembro.estado;
  if (padron && padron.estado === 'baja' && estado !== 'baja') { ops.push({ tipo: 'baja' }); estado = 'baja'; }
  if (ESTADOS_SIN_ACCESO.indexOf(estado) >= 0) {
    if (!usuario.disabled) ops.push({ tipo: 'deshabilitar' });
    return ops;
  }
  if (usuario.disabled) ops.push({ tipo: 'habilitar' });
  if (padron && padron.estado === 'activo') {
    if (ROLES.indexOf(padron.rol) >= 0 && padron.rol !== miembro.rol) ops.push({ tipo: 'cambiarRol', rol: padron.rol });
    if (correoValido(padron.correo) && normCorreo(padron.correo) !== normCorreo(usuario.email)) {
      ops.push({ tipo: 'cambiarCorreo', correo: normCorreo(padron.correo) });
      return ops;   // con correo nuevo no se activa hasta que cree contraseña desde ese correo
    }
  }
  if (estado === 'invitada' && creoContrasena(usuario)) ops.push({ tipo: 'activar' });
  return ops;
}

/** La persona creó su contraseña si la cambió después de que se creó la cuenta (más de 60 s de diferencia). */
function creoContrasena(u) {
  var creada = Number(u.createdAt || 0), cambio = Number(u.passwordUpdatedAt || 0);
  return cambio > 0 && creada > 0 && cambio - creada > 60 * 1000;
}

/** Valida una fila del padrón (hoja de cálculo) con los mismos criterios que firestore.rules. */
function validarFilaPadron(f, anioActual) {
  var e = [], d = {
    clave: normClave(f.clave), nombre: String(f.nombre || '').trim().replace(/\s+/g, ' '),
    rol: String(f.rol || '').trim().toLowerCase(), correo: normCorreo(f.correo),
    estado: String(f.estado || 'activo').trim().toLowerCase() || 'activo'
  };
  if (!/^[A-Z0-9]{4,12}$/.test(d.clave)) e.push('clave inválida');
  if (!nombreValido(d.nombre)) e.push('nombre inválido');
  if (ROLES.indexOf(d.rol) < 0) e.push('rol inválido (alumno, exlaed o profesor)');
  if (d.rol === 'exlaed') { if (!correoValido(d.correo)) e.push('correo inválido'); }
  else if (!correoUdem(d.correo)) e.push('alumnos y profesores necesitan correo @udem.edu');
  if (d.rol === 'exlaed') {
    var g = parseInt(f.generacion, 10);
    if (!(g >= 1990 && g <= anioActual)) e.push('generación inválida'); else d.generacion = g;
  }
  if (['activo', 'baja'].indexOf(d.estado) < 0) e.push('estado inválido (activo o baja)');
  return { ok: e.length === 0, errores: e, dato: d };
}

/** Prácticas: ¿esa clave es de un profesor (o administración) con cuenta activa? Corrige la búsqueda anterior por <matrícula>@laed.udem. */
function esProfesorActivo(fichas) {
  return (fichas || []).some(function (m) {
    return m && m.estado === 'activa' && (m.rol === 'profesor' || m.admin === 'principal' || m.admin === 'auxiliar');
  });
}

/** Prácticas: revisa que una solicitud en «enviando» pueda salir al estudio. Devuelve null si todo está bien o el motivo del error. */
function revisarEnvioPractica(d, aprobador, autorizador, contacto, hoy) {
  var hist = Array.isArray(d.historial) ? d.historial : [];
  var previo = hist.length >= 2 ? hist[hist.length - 2] : null;
  if (!previo || ['aprobada', 'error_envio'].indexOf(previo.estado) < 0) return 'La solicitud no estaba aprobada.';
  if (!hist.some(function (h) { return h && h.estado === 'aprobada'; })) return 'No hay aprobación en el historial.';
  if (!esProfesorActivo(aprobador)) return 'Quien aprobó no es una cuenta de profesor activa.';
  if (!esProfesorActivo(autorizador)) return 'Quien autorizó el envío no es una cuenta de profesor activa.';
  if (!contacto || contacto.activo !== true || !correoValido(contacto.correo_practicas)) {
    return 'El estudio no tiene un contacto de prácticas activo. La coordinación debe registrarlo en estudios_privado.';
  }
  if (contacto.vigencia && new Date(contacto.vigencia + 'T23:59:59') < (hoy || new Date())) return 'El convenio con este estudio está vencido.';
  if (!portafolioSeguro(d.portafolio)) return 'El enlace del portafolio no es seguro.';
  return null;
}

var ACORTADORES = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 'tiny.cc', 'rb.gy', 'buff.ly'];
function portafolioSeguro(u) {
  var m = String(u || '').match(/^https:\/\/([^\/\s:@?#]+)(\/[^\s]*)?$/i);
  if (!m) return null;
  var host = m[1].toLowerCase(), h = host.replace(/^www\./, '');
  if (ACORTADORES.indexOf(h) >= 0 || /(^|\.)xn--/.test(host)) return null;
  return String(u);
}

/** Texto para correos: sin caracteres de control y con los enlaces desactivados (para datos que escribió un visitante). */
function seguro(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/https?:\/\//gi, function (x) { return x.toLowerCase().replace('http', 'hxxp'); })
    .replace(/\./g, '[.]').slice(0, 200);
}
/** Texto para correos sin desactivar enlaces (para datos ya revisados). */
function limpio(v) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' '); }

/** Contraseña aleatoria de 40 caracteres que nadie conoce (la persona crea la suya con el enlace). */
function contrasenaAleatoria(bytes) {
  var a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_.~!';
  var s = '';
  for (var i = 0; i < 40; i++) s += a.charAt(((bytes && bytes[i]) & 0xff) % a.length);
  return s;
}

/**
 * Historial de aprobaciones: el registro fijo que queda cuando una persona recibe su cuenta.
 * Guarda quién fue aprobado, cómo, cuándo y por quién, tal como era en ese momento. El estado
 * actual se consulta en miembros/{uid} y los cambios posteriores en auditoria, así que este
 * registro nunca se reescribe.
 *   persona: { nombre, correo, rol, clave }  (del padrón)
 *   ctx:     { origen, aprobadoPor, aprobadoPorNombre, aprobado, solicitud, reconstruido }
 */
var ORIGENES_APROBACION = ['padron_solicitud', 'solicitud_aprobada', 'invitacion_padron', 'alta_principal'];
function registroAprobacion(persona, uid, ctx, ahora) {
  ctx = ctx || {};
  var origen = ORIGENES_APROBACION.indexOf(ctx.origen) >= 0 ? ctx.origen : 'invitacion_padron';
  var automatico = !ctx.aprobadoPor || ctx.aprobadoPor === 'procesador';
  var r = {
    uid: String(uid), nombre: String(persona.nombre || '').trim(), correo: normCorreo(persona.correo),
    rol: String(persona.rol || ''), clave: normClave(persona.clave), origen: origen,
    aprobadoPor: automatico ? 'procesador' : String(ctx.aprobadoPor),
    aprobadoPorNombre: String(ctx.aprobadoPorNombre || (automatico ? {
      padron_solicitud: 'Automática: coincidió con el padrón',
      invitacion_padron: 'Automática: invitación del padrón',
      alta_principal: 'Alta inicial desde el procesador',
      solicitud_aprobada: 'Administración'
    }[origen] : 'Administración')).slice(0, 120),
    aprobado: ctx.aprobado instanceof Date ? ctx.aprobado : ahora,
    solicitud: ctx.solicitud ? String(ctx.solicitud) : null,
    registrado: ahora
  };
  if (ctx.reconstruido) r.reconstruido = true;
  return r;
}

if (typeof module !== 'undefined') {
  module.exports = { coincidePadron: coincidePadron, decidirSolicitud: decidirSolicitud, decidirAprobada: decidirAprobada,
    decidirSincronizacion: decidirSincronizacion, creoContrasena: creoContrasena, validarFilaPadron: validarFilaPadron,
    esProfesorActivo: esProfesorActivo, revisarEnvioPractica: revisarEnvioPractica, portafolioSeguro: portafolioSeguro,
    seguro: seguro, limpio: limpio, contrasenaAleatoria: contrasenaAleatoria, normCorreo: normCorreo, normClave: normClave,
    registroAprobacion: registroAprobacion };
}
