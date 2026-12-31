/**
 * Comunidad LAED · Procesador · Acceso a Firestore e Identity Toolkit por REST
 *
 * Usa el token OAuth de la cuenta institucional que ejecuta el script (ScriptApp.getOAuthToken()).
 * Esa cuenta es propietaria del proyecto de Firebase, así que no hace falta ninguna llave de cuenta
 * de servicio: no hay credenciales guardadas en el script ni en el repositorio.
 * Las peticiones con credenciales de IAM no pasan por las reglas de Firestore (igual que el Admin SDK).
 */

function cfg_() {
  var p = PropertiesService.getScriptProperties();
  var proyecto = p.getProperty('PROYECTO_ID');
  if (!proyecto) throw new Error('Falta la propiedad PROYECTO_ID (Configuración del proyecto > Propiedades del script).');
  return {
    proyecto: proyecto,
    adminCorreo: p.getProperty('ADMIN_CORREO') || Session.getEffectiveUser().getEmail(),
    invitarPadron: (p.getProperty('INVITAR_PADRON') || 'no') === 'si',
    invitacionesDia: Math.min(140, parseInt(p.getProperty('INVITACIONES_DIA') || '100', 10) || 100),
    hojaPadron: p.getProperty('PADRON_HOJA_ID') || '',
    // Fase 4 · avisos a la administración
    avisos: (p.getProperty('AVISOS') || 'si') !== 'no',
    avisosPorHora: Math.max(1, parseInt(p.getProperty('AVISOS_POR_HORA') || '5', 10) || 5),
    resumenHora: (function (h) { return isNaN(h) ? 8 : Math.min(23, Math.max(0, h)); })(parseInt(p.getProperty('RESUMEN_HORA') || '8', 10)),
    panel: p.getProperty('PANEL_URL') || ('https://' + proyecto + '.web.app/acceso/solicitudes.html'),
    // Después de crear la contraseña, la página de Firebase ofrece «Continuar» hacia aquí. El dominio debe estar en
    // Authentication → Dominios autorizados. Al publicar en laedudem.github.io, cambia ACCESO_URL a esa dirección.
    acceso: p.getProperty('ACCESO_URL') || ('https://' + proyecto + '.web.app/acceso/index.html?listo=1'),
    // Fase 5 · carpeta privada de Drive con los catálogos (referencias.json, etc.)
    carpetaCatalogos: p.getProperty('CATALOGOS_CARPETA_ID') || '',
    carpetaRecursos: p.getProperty('RECURSOS_CARPETA_ID') || ''
  };
}

function http_(metodo, url, cuerpo) {
  var c = cfg_();
  var r = UrlFetchApp.fetch(url, {
    method: metodo, contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': c.proyecto },
    payload: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
  });
  var codigo = r.getResponseCode(), texto = r.getContentText();
  if (codigo === 404 && metodo === 'get') return null;
  if (codigo >= 300) throw new Error(metodo.toUpperCase() + ' ' + url.replace(/\?.*$/, '') + ' → ' + codigo + ': ' + texto.slice(0, 300));
  return texto ? JSON.parse(texto) : {};
}

/* ── Firestore ─────────────────────────────────────────────── */
var TS = { __serverTimestamp: true };   // marcador: se convierte en fecha del servidor al escribir

function fsBase_() { return 'projects/' + cfg_().proyecto + '/databases/(default)/documents'; }
function fsUrl_(sufijo) { return 'https://firestore.googleapis.com/v1/' + fsBase_() + sufijo; }

function aValor_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(aValor_) } };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'object') { var f = {}; Object.keys(v).forEach(function (k) { f[k] = aValor_(v[k]); }); return { mapValue: { fields: f } }; }
  return { stringValue: String(v) };
}
function deValor_(x) {
  if (!x) return null;
  if ('stringValue' in x) return x.stringValue;
  if ('integerValue' in x) return parseInt(x.integerValue, 10);
  if ('doubleValue' in x) return x.doubleValue;
  if ('booleanValue' in x) return x.booleanValue;
  if ('timestampValue' in x) return new Date(x.timestampValue);
  if ('nullValue' in x) return null;
  if ('arrayValue' in x) return (x.arrayValue.values || []).map(deValor_);
  if ('mapValue' in x) { var o = {}; var f = x.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = deValor_(f[k]); }); return o; }
  return null;
}
function deDoc_(doc) {
  var o = {}; var f = doc.fields || {};
  Object.keys(f).forEach(function (k) { o[k] = deValor_(f[k]); });
  o.__id = doc.name.split('/').pop(); o.__ruta = doc.name.split('/documents/')[1];
  return o;
}

function fsObtener(ruta) { var d = http_('get', fsUrl_('/' + ruta)); return d ? deDoc_(d) : null; }

/** Consulta simple: filtros [[campo, op, valor]] con op en '==', '>', 'in'. */
function fsConsultar(coleccion, filtros, limite) {
  var ops = { '==': 'EQUAL', '>': 'GREATER_THAN', '>=': 'GREATER_THAN_OR_EQUAL', 'in': 'IN' };
  var f = (filtros || []).map(function (x) { return { fieldFilter: { field: { fieldPath: x[0] }, op: ops[x[1]], value: aValor_(x[2]) } }; });
  var q = { from: [{ collectionId: coleccion }], limit: limite || 500 };
  if (f.length === 1) q.where = f[0]; else if (f.length > 1) q.where = { compositeFilter: { op: 'AND', filters: f } };
  var r = http_('post', fsUrl_(':runQuery'), { structuredQuery: q });
  return (r || []).filter(function (x) { return x.document; }).map(function (x) { return deDoc_(x.document); });
}

/**
 * Escrituras en un solo lote atómico.
 * cambios: [{ ruta, datos, crear: true|false, unir: true|false, agregarA: { campo: [elementos] } }]
 *  - crear: falla si el documento ya existe
 *  - unir: solo cambia los campos indicados (si no, reemplaza el documento)
 *  - borrar: elimina el documento (sin datos)
 */
function fsLote(cambios) {
  var escrituras = cambios.map(function (c) {
    if (c.borrar) return { delete: fsBase_() + '/' + c.ruta };          // borrar: { ruta, borrar: true }
    var campos = {}, transformaciones = [];
    Object.keys(c.datos || {}).forEach(function (k) {
      var v = c.datos[k];
      if (v === TS) transformaciones.push({ fieldPath: k, setToServerValue: 'REQUEST_TIME' });
      else campos[k] = aValor_(v);
    });
    Object.keys(c.agregarA || {}).forEach(function (k) {
      transformaciones.push({ fieldPath: k, appendMissingElements: { values: c.agregarA[k].map(aValor_) } });
    });
    var w = { update: { name: fsBase_() + '/' + c.ruta, fields: campos } };
    if (c.unir) w.updateMask = { fieldPaths: Object.keys(campos) };
    if (c.crear) w.currentDocument = { exists: false };
    if (transformaciones.length) w.updateTransforms = transformaciones;
    return w;
  });
  return http_('post', fsUrl_(':commit'), { writes: escrituras });
}

/** Registro de bitácora escrito por el procesador (las reglas solo restringen lo que escriben las páginas). */
function bitacora_(accion, objetivo, detalle) {
  return { ruta: 'auditoria/proc_' + Utilities.getUuid().replace(/-/g, '').slice(0, 24),
    datos: { accion: accion, actor: 'procesador', objetivo: objetivo, detalle: String(detalle || '').slice(0, 500), fecha: TS }, crear: true };
}

/* ── Identity Toolkit (cuentas de Firebase Authentication) ── */
function itUrl_(sufijo) { return 'https://identitytoolkit.googleapis.com/v1/projects/' + cfg_().proyecto + '/accounts' + sufijo; }

function cuentaPorCorreo(correo) {
  var r = http_('post', itUrl_(':lookup'), { email: [normCorreo(correo)] });
  return r && r.users && r.users[0] ? r.users[0] : null;
}
function cuentaPorUid(uid) {
  var r = http_('post', itUrl_(':lookup'), { localId: [uid] });
  return r && r.users && r.users[0] ? r.users[0] : null;
}
/** Crea la cuenta con una contraseña aleatoria que nadie conoce. El registro abierto está desactivado: solo el procesador crea cuentas. */
function crearCuenta(correo, nombre) {
  var r = http_('post', itUrl_(''), {
    email: normCorreo(correo), emailVerified: false, displayName: String(nombre || '').slice(0, 80),
    password: contrasenaAleatoria(bytesAleatorios_()),
    disabled: false
  });
  return r.localId;
}
/** 64 bytes impredecibles (dos resúmenes SHA-256 de identificadores aleatorios). */
function bytesAleatorios_() {
  var a = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now() + Math.random());
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random());
  return a.concat(b);
}
function actualizarCuenta(uid, cambios) { return http_('post', itUrl_(':update'), Object.assign({ localId: uid }, cambios)); }
function deshabilitarCuenta(uid) {
  // validSince en segundos: invalida las sesiones abiertas.
  return actualizarCuenta(uid, { disableUser: true, validSince: String(Math.floor(Date.now() / 1000)) });
}

/** Manda el correo de Firebase para crear o restablecer la contraseña (enlace de un solo uso que caduca). Cuenta contra el límite diario. */
function enviarEnlaceContrasena(correo) {
  var p = PropertiesService.getScriptProperties(), hoy = Utilities.formatDate(new Date(), 'America/Monterrey', 'yyyy-MM-dd');
  var clave = 'ENVIOS_' + hoy, n = parseInt(p.getProperty(clave) || '0', 10);
  if (n >= cfg_().invitacionesDia) return false;   // se reintenta mañana
  var datos = { requestType: 'PASSWORD_RESET', email: normCorreo(correo), continueUrl: cfg_().acceso };
  try { http_('post', itUrl_(':sendOobCode'), datos); }
  catch (e) {
    // Si Firebase no acepta la dirección de regreso (dominio no autorizado), el correo sale igual, sin «Continuar».
    if (!/CONTINUE_URI|continueUrl|DOMAIN/i.test(String(e && e.message))) throw e;
    console.error('ACCESO_URL no autorizada en Firebase; el enlace sale sin botón «Continuar»: ' + cfg_().acceso);
    delete datos.continueUrl;
    http_('post', itUrl_(':sendOobCode'), datos);
  }
  p.setProperty(clave, String(n + 1));
  return true;
}
