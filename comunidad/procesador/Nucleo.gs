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
  // La hoja puede traer «matricula» (alumnos y ExLAED), «nomina» (profesores) o «clave».
  var rolFila = String(f.rol || '').trim().toLowerCase();
  var id = rolFila === 'profesor' ? (f.nomina || f.matricula || f.clave) : (f.matricula || f.nomina || f.clave);
  var e = [], d = {
    clave: normClave(id), nombre: String(f.nombre || '').trim().replace(/\s+/g, ' '),
    rol: String(f.rol || '').trim().toLowerCase(), correo: normCorreo(f.correo),
    estado: String(f.estado || 'activo').trim().toLowerCase() || 'activo'
  };
  if (!/^[A-Z0-9]{4,12}$/.test(d.clave)) e.push(rolFila === 'profesor' ? 'nómina inválida' : 'matrícula inválida');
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

/* ── Fase 4 · Avisos a la administración ──────────────────────
 * Lógica pura de los correos de aviso. Ningún correo lleva datos del padrón (ni si alguien está o no,
 * ni claves, ni correos de personas): solo lo indispensable para que la administración entre al panel.
 * Todo texto escrito por una persona pasa por seguro(), que desactiva enlaces.
 */
var TIPOS_PERSONA = { alumno: 'Alumno', exlaed: 'ExLAED', profesor: 'Profesor' };
var HORA_MS = 60 * 60 * 1000;

/**
 * Decide qué avisos de solicitud salen sueltos y cuáles van al resumen de ráfaga.
 * Si con las nuevas se pasaría del límite por hora, todas las nuevas van al resumen (una ráfaga
 * no se reparte entre correos sueltos y resumen). Si ya hay una ráfaga en curso, también.
 */
function planearAvisos(nuevas, enviadosUltimaHora, limitePorHora, rafagaEnCurso) {
  nuevas = nuevas || [];
  if (!nuevas.length) return { sueltos: [], alResumen: [] };
  if (rafagaEnCurso || enviadosUltimaHora + nuevas.length > limitePorHora) return { sueltos: [], alResumen: nuevas.slice() };
  return { sueltos: nuevas.slice(), alResumen: [] };
}

/** El resumen de ráfaga sale una hora después de que empezó a juntarse. */
function tocaResumenRafaga(cola, inicioMs, ahoraMs) {
  return Boolean(cola && cola.length && inicioMs && ahoraMs - inicioMs >= HORA_MS);
}

/** El resumen diario sale una vez al día, a partir de la hora indicada (hora local). */
function tocaResumenDiario(ultimoDia, hoy, horaActual, horaResumen) {
  return ultimoDia !== hoy && horaActual >= horaResumen;
}

function asunto_(prueba, texto) { return (prueba ? '[PRUEBA] ' : '') + 'Comunidad LAED · ' + texto; }
function pie_(panel, prueba) {
  return ['', '—', prueba ? 'Este es un aviso de prueba: no corresponde a ninguna solicitud real.' : '',
    'Revisa y decide en el panel: ' + panel,
    'Este correo lo envía el procesador de Comunidad LAED. No contiene datos del padrón.'].filter(function (l, i) { return i !== 2 || l; }).join('\n');
}
function fechaTexto_(d) {
  var f = d instanceof Date ? d : new Date(d);
  if (!d || isNaN(f)) return '';
  if (typeof Utilities !== 'undefined') return Utilities.formatDate(f, 'America/Monterrey', 'dd/MM/yyyy HH:mm') + ' (hora de Monterrey)';
  return f.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

/** Aviso de una solicitud que necesita decisión. item: { nombre, tipo, fecha, motivo: 'revision'|'pendiente' } */
function correoSolicitud(item, panel, prueba) {
  var tipo = TIPOS_PERSONA[item.tipo] || 'Sin tipo';
  return {
    subject: asunto_(prueba, 'solicitud de acceso por revisar'),
    body: ['Hay una solicitud de acceso que necesita tu decisión.', '',
      'Nombre: ' + seguro(item.nombre), 'Tipo que indicó: ' + tipo,
      'Recibida: ' + fechaTexto_(item.fecha),
      item.motivo === 'revision' ? 'Motivo: la aprobaste, pero hay que revisarla antes de crear la cuenta.' : 'Motivo: no se pudo aprobar automáticamente.'
    ].join('\n') + pie_(panel, prueba)
  };
}

/** Un solo correo con todas las solicitudes que llegaron durante una ráfaga. */
function correoRafaga(items, panel, prueba) {
  var porTipo = {};
  items.forEach(function (i) { var t = TIPOS_PERSONA[i.tipo] || 'Sin tipo'; porTipo[t] = (porTipo[t] || 0) + 1; });
  var tipos = Object.keys(porTipo).sort().map(function (t) { return t + ': ' + porTipo[t]; }).join(' · ');
  var lineas = items.slice(0, 30).map(function (i) { return '- ' + seguro(i.nombre) + ' (' + (TIPOS_PERSONA[i.tipo] || 'sin tipo') + '), ' + fechaTexto_(i.fecha); });
  if (items.length > 30) lineas.push('- … y ' + (items.length - 30) + ' más en el panel.');
  return {
    subject: asunto_(prueba, items.length + ' solicitudes nuevas en la última hora'),
    body: ['Llegaron ' + items.length + ' solicitudes que necesitan tu decisión en poco tiempo. Para no llenar tu bandeja, van juntas en este resumen.',
      '', 'Por tipo: ' + tipos, '', lineas.join('\n'), '',
      'Si no esperabas tantas, puede ser un intento automatizado: revisa antes de aprobar.'].join('\n') + pie_(panel, prueba)
  };
}

/** Resumen diario. c: { pendiente, en_revision, info_solicitada, invitadasSinActivar, masAntiguaDias } */
function correoDiario(c, panel, prueba) {
  var total = (c.pendiente || 0) + (c.en_revision || 0) + (c.info_solicitada || 0);
  return {
    subject: asunto_(prueba, total + ' solicitudes pendientes'),
    body: ['Resumen diario de Comunidad LAED.', '',
      'Solicitudes por decidir: ' + total,
      '  · Pendientes: ' + (c.pendiente || 0),
      '  · En revisión: ' + (c.en_revision || 0),
      '  · Esperando más información: ' + (c.info_solicitada || 0),
      total ? 'La más antigua lleva ' + (c.masAntiguaDias || 0) + ' día(s) esperando.' : '',
      '', 'Cuentas invitadas que aún no crean su contraseña: ' + (c.invitadasSinActivar || 0)
    ].filter(function (l, i, a) { return l !== '' || (a[i - 1] !== '' && i > 0); }).join('\n') + pie_(panel, prueba)
  };
}

/** Alertas. tipo: 'admin' | 'fallos' | 'cupo'. */
function correoAlerta(tipo, datos, panel, prueba) {
  datos = datos || {};
  if (tipo === 'admin') return {
    subject: asunto_(prueba, 'ALERTA: cambio en los permisos de administración'),
    body: ['Se registró un cambio en los permisos de administración.', '',
      'Cuenta: ' + seguro(String(datos.cuenta || '').slice(0, 8)) + '…',
      'Detalle: ' + seguro(datos.detalle),
      'Fecha: ' + fechaTexto_(datos.fecha), '',
      'Si no lo hiciste tú ni lo autorizaste, revisa la cuenta de inmediato y cambia tu contraseña.'].join('\n') + pie_(panel, prueba)
  };
  if (tipo === 'fallos') return {
    subject: asunto_(prueba, 'ALERTA: el procesador falló ' + (datos.veces || 0) + ' ciclos seguidos'),
    body: ['El procesador no pudo completar sus tareas en ' + (datos.veces || 0) + ' ciclos seguidos (cada ciclo es de 5 minutos).', '',
      'Tareas con error: ' + seguro(datos.tareas), 'Último error: ' + seguro(datos.error), '',
      'Mientras siga fallando, las solicitudes pueden no procesarse. Revisa «Ejecuciones» en Apps Script.',
      'Si el problema sigue, este aviso se repite una vez al día.'].join('\n') + pie_(panel, prueba)
  };
  if (tipo === 'vacantes') return {
    subject: asunto_(prueba, 'ALERTA: la bolsa de trabajo no se ha actualizado'),
    body: ['La actualización automática de la bolsa no ha publicado vacantes desde ' + fechaTexto_(datos.desde) + ' (' + (datos.horas || 0) + ' horas).', '',
      'La plataforma sigue mostrando las vacantes de esa fecha; no se borra nada.',
      'Revisa en GitHub → Actions → «Actualizar vacantes» la última ejecución y su error.'].join('\n') + pie_(panel, prueba)
  };
  return {
    subject: asunto_(prueba, 'ALERTA: se agotó el cupo diario de invitaciones'),
    body: ['Hoy se enviaron las ' + (datos.cupo || 0) + ' invitaciones permitidas por día.', '',
      'Las solicitudes que falten se procesan solas mañana. Si es una ráfaga inesperada, revisa el panel.'].join('\n') + pie_(panel, prueba)
  };
}

/* ── Fase 5 · Catálogos de consulta ───────────────────────────
 * Cada catálogo es un archivo JSON en una carpeta privada de Drive (p. ej. referencias.json).
 * Se guarda como un solo documento catalogos/{nombre} con el JSON compacto en «datos».
 * Quién lo lee: el campo "_audiencia" del archivo o, si no lo trae, la audiencia por omisión.
 */
var AUDIENCIA_CATALOGOS = {
  referencias: ['alumno', 'exlaed', 'profesor'],
  biblioteca: ['alumno', 'exlaed', 'profesor'],
  'vacantes-curadas': ['exlaed'],
  'practicas-curadas': ['profesor'],
  estudios: ['alumno', 'profesor']
};
// Los genera otro proceso y no se cargan desde Drive: «vacantes» y «practicas-vacantes» los publica cada día el workflow de la bolsa.
var CATALOGOS_RESERVADOS = {
  vacantes: 'lo publica cada día la actualización automática de la bolsa; las vacantes verificadas van en «vacantes-curadas.json»',
  'practicas-vacantes': 'lo publica cada día la actualización automática de prácticas; las prácticas verificadas van en «practicas-curadas.json»',
  'practicas-descartes': 'es el registro interno de descartes que mantiene la actualización automática de prácticas'
};
var MAX_CATALOGO = 900000;   // bytes; el límite de un documento de Firestore es 1 MiB

/** Valida y prepara un catálogo. Devuelve { nombre, audiencia, datos, bytes } o { error }. */
function prepararCatalogo(archivo, texto) {
  var m = /^([a-z0-9-]{3,40})\.json$/i.exec(String(archivo || ''));
  if (!m) return { error: 'El nombre del archivo debe ser algo como «referencias.json» (letras, números y guiones).' };
  var nombre = m[1].toLowerCase(), j;
  if (CATALOGOS_RESERVADOS[nombre]) return { error: '«' + nombre + '» no se carga desde Drive: ' + CATALOGOS_RESERVADOS[nombre] + '.' };
  try { j = JSON.parse(String(texto || '').replace(/^\uFEFF/, '')); } catch (e) { return { error: 'No es un JSON válido: ' + String(e.message).slice(0, 120) }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { error: 'El archivo debe ser un objeto JSON ({ … }).' };
  var roles = ['alumno', 'exlaed', 'profesor'];
  var aud = Array.isArray(j._audiencia) ? j._audiencia.filter(function (r) { return roles.indexOf(r) >= 0; }) : AUDIENCIA_CATALOGOS[nombre];
  if (!aud || !aud.length) return { error: 'No se sabe quién puede leer «' + nombre + '»: agrega "_audiencia": ["alumno", "exlaed", "profesor"] al archivo.' };
  var datos = JSON.stringify(j);
  var bytes = unescape(encodeURIComponent(datos)).length;
  if (bytes > MAX_CATALOGO) return { error: 'Pesa ' + Math.round(bytes / 1024) + ' KB; el máximo es ' + Math.round(MAX_CATALOGO / 1024) + ' KB.' };
  return { nombre: nombre, audiencia: aud, datos: datos, bytes: bytes };
}

/* ── Fase 5 · Contactos de prácticas de los estudios ─────────
 * Archivo privado «contactos-estudios.json» en la misma carpeta de Drive de los catálogos.
 * No es un catálogo: nunca se publica. Cada contacto va a estudios_privado/{id}, que ninguna
 * página puede leer; solo lo usa el procesador al enviar una solicitud aprobada.
 * Formato: { "contactos": [ { "id": "liquid-development", "correo_practicas": "…", "nombre_contacto": "…",
 *            "activo": true, "vigencia": "2027-12-31" } ] }
 */
var ARCHIVO_CONTACTOS = 'contactos-estudios.json';
function prepararContactosEstudios(texto) {
  var j;
  try { j = JSON.parse(String(texto || '').replace(/^\uFEFF/, '')); } catch (e) { return { error: 'No es un JSON válido: ' + String(e.message).slice(0, 120) }; }
  var lista = j && Array.isArray(j.contactos) ? j.contactos : null;
  if (!lista) return { error: 'Debe tener la forma { "contactos": [ … ] }.' };
  var errores = [], vistos = {}, contactos = [];
  lista.forEach(function (c, i) {
    var n = 'Contacto ' + (i + 1) + ': ';
    if (!c || typeof c !== 'object') { errores.push(n + 'no es un objeto.'); return; }
    var id = String(c.id || '').trim();
    if (!/^[a-z0-9-]{1,60}$/.test(id)) { errores.push(n + 'el id debe ser el mismo del estudio (minúsculas, números y guiones).'); return; }
    if (vistos[id]) { errores.push(n + 'el estudio «' + id + '» está repetido.'); return; }
    var correo = normCorreo(c.correo_practicas);
    if (!correoValido(correo)) { errores.push(n + 'el correo de «' + id + '» no es válido.'); return; }
    var nombre = String(c.nombre_contacto || '').trim();
    if (nombre && !nombreValido(nombre)) { errores.push(n + 'el nombre de contacto de «' + id + '» solo puede llevar letras.'); return; }
    var vig = String(c.vigencia || '').trim();
    if (vig && !/^20\d\d-[01]\d-[0-3]\d$/.test(vig)) { errores.push(n + 'la vigencia de «' + id + '» debe ser AAAA-MM-DD.'); return; }
    if (typeof c.activo !== 'boolean') { errores.push(n + '«activo» de «' + id + '» debe ser true o false.'); return; }
    vistos[id] = 1;
    contactos.push({ id: id, correo_practicas: correo, nombre_contacto: nombre, activo: c.activo, vigencia: vig });
  });
  if (errores.length) return { error: errores.slice(0, 5).join(' ') + (errores.length > 5 ? ' (y ' + (errores.length - 5) + ' más)' : '') };
  return { contactos: contactos };
}


/* ── Prácticas v2: texto del aviso a la coordinación (sin envíos a estudios) ── */
function avisoPractica(d) {
  if (!d || d.v !== 2 || d.estado !== 'registrado' || !d.evidencias || !d.evidencias.length) return null;
  var conv = d.modalidad === 'convenio';
  var t = function (v) { return seguro(String(v == null ? '' : v).replace(/[\r\n]+/g, ' ')).slice(0, 140); };
  return {
    asunto: 'Prácticas LAED · ' + (conv ? 'contacto sin respuesta con ' : 'aplicación registrada en ') + t(d.empresa) + ' · por revisar',
    cuerpo: [
      conv ? 'Un alumno registró que escribió a un estudio con convenio LAED y no recibió respuesta. Pide seguimiento de un profesor.'
           : 'Un alumno registró que aplicó por su cuenta a una vacante externa. Su evidencia está lista para cotejo.',
      '',
      'Alumno: ' + t(d.nombre) + ' (' + t(d.matricula) + '), ' + t(d.semestre) + '.º semestre',
      (conv ? 'Estudio con convenio: ' : 'Empresa: ') + t(d.empresa) + (d.puesto ? ' · ' + t(d.puesto) : ''),
      'Evidencias adjuntas: ' + d.evidencias.length,
      '',
      'Revísalo en Comunidad LAED > Prácticas > Seguimiento. El portal no envía nada al estudio: el contacto lo hizo el alumno.'
    ].join('\n')
  };
}

/* Ficha nueva de una cuenta. Solo una alta manual del propietario con nivel 'auxiliar' (y rol profesor)
   crea un colaborador de administración; nunca se crea un 'principal' desde aquí. */
function fichaNueva(padron, ahora) {
  var f = { clave: normClave(padron.clave), rol: padron.rol, estado: 'invitada', creado: ahora, actualizado: ahora };
  if (padron.origen === 'alta_manual' && padron.nivel === 'auxiliar' && padron.rol === 'profesor') f.admin = 'auxiliar';
  return f;
}


/* ── Recursos que cargan los profesores en Guías (30/12/2026) ──────────────
   El navegador manda el archivo en partes (subidas/{id}/partes/{n}); el procesador lo une, lo guarda en la
   carpeta institucional de Drive y deja una evaluación para el administrador (recursos_eval/{id}).
   La evaluación es orientativa: nunca rechaza ni publica sola; la decisión la toma el administrador. */
var MAX_PARTES = 45;   // 20 MB en partes de 650 KB
/* Formatos admitidos (31/12/2026): documentos de consulta hasta 20 MB e imágenes sueltas hasta 10 MB. Los videos no se
   suben: se enlazan desde Drive u OneDrive. Firma = cómo empieza el archivo en base64 (evita, p. ej., un .exe renombrado a .pdf). */
var MB_ = 1048576;
var FORMATOS_DOC = {
  'application/pdf': { max: 20 * MB_, firma: /^JVBERi/ },                                                             // %PDF
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { max: 20 * MB_, firma: /^UEsDB/ },     // ZIP de Office
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': { max: 20 * MB_, firma: /^UEsDB/ },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { max: 20 * MB_, firma: /^UEsDB/ },
  'text/plain': { max: 20 * MB_, firma: null }, 'text/markdown': { max: 20 * MB_, firma: null },
  'image/jpeg': { max: 10 * MB_, firma: /^\/9j\// }, 'image/png': { max: 10 * MB_, firma: /^iVBORw0KGgo/ }, 'image/webp': { max: 10 * MB_, firma: /^UklGR/ }
};

/** ¿Las partes recibidas forman el archivo declarado? Devuelve { ok, error }. */
function revisarSubida(sub, partes) {
  if (!sub || !sub.recurso) return { ok: false, error: 'Subida sin recurso.' };
  var f = FORMATOS_DOC[String(sub.mime || '')];
  if (!f) return { ok: false, error: 'Formato no admitido (' + String(sub.mime || 'desconocido').slice(0, 80) + '). Usa PDF, Word, PowerPoint, Excel, texto o una imagen JPG, PNG o WebP; los videos se comparten como enlace.' };
  if (!(sub.bytes > 0) || sub.bytes > f.max) return { ok: false, error: 'El archivo supera ' + Math.round(f.max / MB_) + ' MB.' };
  if (!(sub.partes >= 1) || sub.partes > MAX_PARTES) return { ok: false, error: 'Número de partes fuera de rango.' };
  if (!partes || partes.length !== sub.partes || partes.some(function (x) { return typeof x !== 'string' || !x.length; })) return { ok: false, error: 'Faltan partes del archivo.' };
  if (f.firma && !f.firma.test(partes[0])) return { ok: false, error: 'El contenido del archivo no corresponde a su formato. Vuelve a exportarlo y súbelo otra vez.' };
  return { ok: true };
}

var PALABRAS_CLASE = ['tarea', 'examen', 'parcial', 'rúbrica', 'rubrica', 'calificación', 'calificacion', 'lista de asistencia', 'asistencia',
  'grupo ', 'sección', 'seccion', 'entrega', 'fecha de entrega', 'syllabus', 'temario', 'programa de la materia', 'mi clase', 'esta clase', 'equipo '];
var PALABRAS_COMUNIDAD = ['guía', 'guia', 'tutorial', 'referencia', 'plantilla', 'pipeline', 'flujo de trabajo', 'buenas prácticas', 'buenas practicas',
  'paso a paso', 'nomenclatura', 'atajos', 'checklist', 'portafolio', 'demo reel', 'industria', 'estudio', 'producción', 'produccion'];
function cuantas_(texto, lista) { var t = ' ' + texto.toLowerCase() + ' '; return lista.filter(function (w) { return t.indexOf(w) >= 0; }).length; }

/**
 * Evalúa utilidad, relevancia, aplicabilidad y alcance (0 a 3 cada una) y sugiere una clase:
 *   'comunitario' (sirve a toda la comunidad), 'revisar' (podría servir; conviene revisarlo) o 'especifico'
 *   (uso académico de una clase, materia o grupo). Devuelve también las razones, en palabras sencillas.
 */
function evaluarRecurso(r) {
  r = r || {};
  var texto = [r.titulo, r.resumen, r.materia].join(' ');
  var razones = [], resumen = String(r.resumen || '').trim();
  var clase = cuantas_(texto, PALABRAS_CLASE), comunidad = cuantas_(texto, PALABRAS_COMUNIDAD);
  // Alcance: lo que declara el profesor, matizado por el texto
  var alcance = r.alcance === 'comunidad' ? 3 : r.alcance === 'materia' ? 1 : r.alcance === 'grupo' ? 0 : 2;
  if (r.alcance === 'grupo') razones.push('El profesor lo indicó para un grupo específico.');
  else if (r.alcance === 'materia') razones.push('El profesor lo indicó para una materia' + (r.materia ? ' (' + r.materia + ')' : '') + '.');
  else razones.push('El profesor lo propone para toda la comunidad.');
  if (clase >= 2) { alcance = Math.max(0, alcance - 1); razones.push('El texto menciona elementos de curso (tareas, entregas, rúbricas o grupos).'); }
  // Relevancia: ¿se ubica en la carrera?
  var relevancia = (r.disciplina ? 1 : 0) + (r.software ? 1 : 0) + (r.semestre ? 1 : 0);
  if (!r.disciplina && !r.software) razones.push('No indica disciplina ni software: será difícil encontrarlo en la biblioteca.');
  // Aplicabilidad: formatos que la comunidad reutiliza
  var aplic = { guia: 3, tutorial: 3, plantilla: 3, video: 2, documento: 1, enlace: 1, docente: 0 }[r.tipo];
  if (aplic === undefined) aplic = 1;
  if (r.tipo === 'docente') razones.push('Es material docente (para profesores).');
  if (r.video) razones.push('Video enlazado desde ' + (r.video.proveedor === 'drive' ? 'Google Drive' : r.video.proveedor === 'sharepoint' ? 'OneDrive UDEM' : 'OneDrive') + '; no ocupa almacenamiento de la plataforma.');
  // Utilidad: descripción clara y contenido de práctica profesional
  var utilidad = (resumen.length >= 80 ? 2 : resumen.length >= 20 ? 1 : 0) + (comunidad >= 2 ? 1 : 0);
  if (resumen.length < 20) razones.push('La descripción es muy breve para que un alumno sepa para qué sirve.');
  if (comunidad >= 2) razones.push('Usa términos de práctica profesional (guía, pipeline, plantilla, referencia).');
  utilidad = Math.min(3, utilidad);
  var puntaje = utilidad + relevancia + aplic + alcance;
  // Una plantilla o guía de una materia todavía puede servir a otros: queda «revisar», no «específico».
  var tipoClase = (alcance === 0 || (alcance === 1 && aplic < 3 && puntaje < 9)) ? 'especifico' : (puntaje >= 9 && alcance >= 2) ? 'comunitario' : 'revisar';
  var etiqueta = { comunitario: 'Valor para toda la comunidad', revisar: 'Revisar: podría servir a la comunidad', especifico: 'Uso académico específico' }[tipoClase];
  return { utilidad: utilidad, relevancia: relevancia, aplicabilidad: aplic, alcance: alcance, puntaje: puntaje, clase: tipoClase, etiqueta: etiqueta, razones: razones };
}

/** Nombre de archivo seguro para Drive: sin rutas ni caracteres de control. */
function nombreArchivo(rid, nombre) {
  var n = limpio(String(nombre || 'archivo')).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'archivo';
  return rid + ' · ' + n;
}

/* ── Solicitudes que ya resolvió una cuenta activa (2/1/2027) ─────────────────
   Causa del error: una solicitud que quedó «pendiente» (por ejemplo, la persona aún no estaba en el padrón o
   escribió otro correo) nunca volvía a revisarse cuando su cuenta se creaba por otra vía (carga del padrón,
   alta desde Cuentas o reenvío) y se activaba. El panel de Solicitudes la seguía mostrando como por decidir.
   Ahora el procesador la pasa a «cuenta_activa» solo cuando la identidad coincide con los tres identificadores
   que usa el sistema: la clave de la ficha, el correo de la cuenta de Authentication y el rol. Si coincide solo
   una parte, no decide: deja una marca para que la administración la vea y resuelva. */
var ESTADOS_POR_DECIDIR = ['pendiente', 'en_revision', 'info_solicitada'];
var PRIORIDAD_COINCIDENCIA = { otro_rol: 3, misma_clave: 2, mismo_correo: 1 };

/**
 * @param sol     solicitud en su estado actual
 * @param ficha   miembros/{uid} candidata (por clave o por correo), o null
 * @param cuenta  cuenta de Authentication de esa ficha, o null
 * @return { accion: 'cerrar' | 'marcar' | 'nada', estado?, coincidencia?, motivo }
 *   cerrar → estado «cuenta_activa»: la misma persona ya tiene cuenta activa con el rol que pidió
 *   marcar → sigue por decidir, con un aviso para la administración (posible cambio de rol o de correo, o suplantación)
 */
function decidirSolicitudResuelta(sol, ficha, cuenta) {
  var estados = ESTADOS_POR_DECIDIR.concat(['invitacion_enviada']);
  if (!sol || estados.indexOf(sol.estado) < 0) return { accion: 'nada', motivo: 'La solicitud no está por decidir.' };
  if (!ficha || !cuenta) return { accion: 'nada', motivo: 'Sin cuenta relacionada.' };
  if (ficha.estado !== 'activa' || cuenta.disabled) return { accion: 'nada', motivo: 'La cuenta relacionada no está activa.' };
  var clave = normClave(ficha.clave) === normClave(sol.clave);
  var correo = normCorreo(cuenta.email) === normCorreo(sol.correo);
  if (clave && correo && ficha.rol === sol.tipo) {
    return { accion: 'cerrar', estado: 'cuenta_activa', motivo: 'La cuenta ya está activa con la misma clave, correo y rol.' };
  }
  if (ESTADOS_POR_DECIDIR.indexOf(sol.estado) < 0) return { accion: 'nada', motivo: 'Coincidencia parcial en una solicitud ya atendida.' };
  if (clave && correo) return { accion: 'marcar', coincidencia: 'otro_rol',
    motivo: 'Ya tiene cuenta activa como ' + ficha.rol + ' y la solicitud pide ' + sol.tipo + '. Decide si cambia de rol.' };
  if (clave) return { accion: 'marcar', coincidencia: 'misma_clave',
    motivo: 'Ya existe una cuenta activa con esta clave y otro correo. Verifica la identidad antes de aprobar.' };
  if (correo) return { accion: 'marcar', coincidencia: 'mismo_correo',
    motivo: 'Este correo ya tiene una cuenta activa con otra clave. Verifica la identidad antes de aprobar.' };
  return { accion: 'nada', motivo: 'La cuenta no corresponde a esta solicitud.' };
}

/** De varias decisiones para una misma solicitud, la que manda: cerrar, luego la coincidencia más fuerte. */
function elegirDecisionResuelta(lista) {
  var mejor = { accion: 'nada', motivo: 'Sin cuenta relacionada.' };
  (lista || []).forEach(function (d) {
    if (mejor.accion === 'cerrar') return;
    if (d.accion === 'cerrar') { mejor = d; return; }
    if (d.accion === 'marcar' && (mejor.accion !== 'marcar' || PRIORIDAD_COINCIDENCIA[d.coincidencia] > PRIORIDAD_COINCIDENCIA[mejor.coincidencia])) mejor = d;
  });
  return mejor;
}

if (typeof module !== 'undefined') {
  module.exports = { coincidePadron: coincidePadron, decidirSolicitud: decidirSolicitud, decidirAprobada: decidirAprobada,
    decidirSincronizacion: decidirSincronizacion, creoContrasena: creoContrasena, validarFilaPadron: validarFilaPadron,
    esProfesorActivo: esProfesorActivo, portafolioSeguro: portafolioSeguro, avisoPractica: avisoPractica,
    seguro: seguro, limpio: limpio, contrasenaAleatoria: contrasenaAleatoria, normCorreo: normCorreo, normClave: normClave,
    registroAprobacion: registroAprobacion, decidirSolicitudResuelta: decidirSolicitudResuelta,
    elegirDecisionResuelta: elegirDecisionResuelta, ESTADOS_POR_DECIDIR: ESTADOS_POR_DECIDIR,
    planearAvisos: planearAvisos, tocaResumenRafaga: tocaResumenRafaga, tocaResumenDiario: tocaResumenDiario,
    correoSolicitud: correoSolicitud, correoRafaga: correoRafaga, correoDiario: correoDiario, correoAlerta: correoAlerta,
    prepararCatalogo: prepararCatalogo, prepararContactosEstudios: prepararContactosEstudios, fichaNueva: fichaNueva,
    revisarSubida: revisarSubida, evaluarRecurso: evaluarRecurso, nombreArchivo: nombreArchivo, FORMATOS_DOC: FORMATOS_DOC };
}