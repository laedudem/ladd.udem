// Comunidad LAED · página de acceso (sitio)
// - Iniciar sesión con correo y contraseña. Solo entra una cuenta con ficha «activa» en miembros.
// - Solicitar acceso: crea solicitudes/{sha256(correo)}. El procesador la compara con el padrón cada 5 minutos.
//   El visitante recibe siempre el mismo mensaje y en el mismo tiempo, exista o no en el padrón,
//   y aunque ya haya enviado una solicitud antes (la regla rechaza la segunda y la página no lo dice).
// - Olvidé mi contraseña: correo de Firebase para restablecer; mismo mensaje y mismo tiempo en todos los casos.
import { configurado, auth, db, A, F, conTiempoFijo, conLimite, sha256, valida, miFicha, aviso } from './comun.js';
import { mostrarMenu, esAdmin } from './admin.js';
import { esPropietario, simulacionActiva, banda, iniciar as iniciarPrueba } from './prueba.js';

const $ = (id) => document.getElementById(id);
const NEUTRO_SOLICITUD = 'Recibimos tu solicitud. Si tus datos corresponden a la comunidad LAED, en los próximos minutos te llegará un correo con las instrucciones para crear tu contraseña. Si no llega, revisa tu carpeta de correo no deseado. Si la coordinación necesita revisar tu solicitud, puede tardar algunos días.';
const NEUTRO_OLVIDE = 'Si existe una cuenta con ese correo, te enviamos un enlace para crear una contraseña nueva. Revisa también tu carpeta de correo no deseado. El enlace caduca en 1 hora y solo se puede usar una vez; si caduca, pide otro aquí mismo.';
const ERROR_ENTRAR = 'Correo o contraseña incorrectos.';

/* ── Pestañas ── */
const tabs = ['entrar', 'solicitar', 'olvide'];
function mostrar(t, enfocar) {
  tabs.forEach((x) => {
    const on = x === t;
    $('t-' + x).setAttribute('aria-selected', on); $('t-' + x).tabIndex = on ? 0 : -1;
    $('p-' + x).hidden = !on;
  });
  if (enfocar) $('t-' + t).focus();
}
tabs.forEach((t) => $('t-' + t).addEventListener('click', () => mostrar(t)));
document.querySelector('.c-tabs').addEventListener('keydown', (e) => {
  const i = tabs.findIndex((t) => $('t-' + t).getAttribute('aria-selected') === 'true');
  const n = e.key === 'ArrowRight' ? (i + 1) % 3 : e.key === 'ArrowLeft' ? (i + 2) % 3 : e.key === 'Home' ? 0 : e.key === 'End' ? 2 : -1;
  if (n >= 0) { e.preventDefault(); mostrar(tabs[n], true); }
});
if (location.hash === '#solicitar') mostrar('solicitar');
if (location.hash === '#olvide') mostrar('olvide');
// Regreso desde la página de Firebase después de crear la contraseña
if (new URLSearchParams(location.search).get('listo') === '1') {
  mostrar('entrar');
  aviso($('a-entrar'), 'Tu contraseña quedó lista. Entra con tu correo y tu contraseña nueva. Si tu cuenta es nueva, se activa en unos 5 minutos.', 'ok');
  history.replaceState(null, '', location.pathname + location.hash);
}

// Comunidad cerrada en esta dirección: no se muestra ningún formulario ni se recibe ningún dato.
if (!configurado) {
  document.querySelectorAll('.c-tabs, .c-panel').forEach((el) => { el.hidden = true; });
  $('cerrado').hidden = false;
}

function ocupado(form, si) { const b = form.querySelector('button[type=submit]'); b.disabled = si; b.setAttribute('aria-busy', si); }
function errorCampo(id, txt) {
  const el = $(id); el.setAttribute('aria-invalid', txt ? 'true' : 'false'); $(id + '-e').textContent = txt || '';
  return !txt;
}

/* ── Iniciar sesión ── */
$('f-entrar').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!configurado) return;
  const f = e.currentTarget, inicio = performance.now();
  const correo = $('e-correo').value.trim().toLowerCase(), clave = $('e-clave').value;
  aviso($('a-entrar'), ''); ocupado(f, true);
  let msg = ERROR_ENTRAR, tipo = 'error';
  try {
    if (!valida.correo(correo) || !clave) throw new Error('datos');
    const cred = await A.signInWithEmailAndPassword(auth, correo, clave);
    const ficha = await miFicha(cred.user);
    if (!ficha || ficha.estado !== 'activa' || !cred.user.emailVerified) {
      // La contraseña era correcta: solo quien la conoce ve este mensaje.
      await A.signOut(auth);
      msg = 'Tu cuenta todavía no está activa o fue suspendida. Si acabas de crear tu contraseña, espera 5 minutos y vuelve a intentarlo. Si crees que es un error, escribe a la coordinación de LAED.';
    } else { msg = ''; }
  } catch (err) {
    if (err && err.code === 'auth/too-many-requests') msg = 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.';
  }
  await conTiempoFijo(inicio, 800);
  ocupado(f, false); $('e-clave').value = '';
  if (msg) aviso($('a-entrar'), msg, tipo);
});

if (auth) A.onAuthStateChanged(auth, async (user) => {
  const ficha = user ? await miFicha(user) : null;
  const dentro = Boolean(user && ficha && ficha.estado === 'activa' && user.emailVerified);
  $('f-entrar').hidden = dentro; $('sesion').hidden = !dentro;
  if (dentro) {
    const rol = { alumno: 'Alumno', exlaed: 'ExLAED', profesor: 'Profesor' }[ficha.rol] || '';
    $('a-sesion').textContent = `Sesión iniciada como ${user.email}${rol ? ' · ' + rol : ''}${ficha.admin ? ' · Administración ' + ficha.admin : ''}.`;
    $('ir-solicitudes').hidden = !['principal', 'auxiliar'].includes(ficha.admin);
  }
  const sim = dentro ? simulacionActiva(ficha) : null;
  const fichaVista = sim ? { ...ficha, admin: sim.rol === 'auxiliar' ? 'auxiliar' : null } : ficha;
  const admin = dentro && esAdmin(fichaVista);
  $('ir-historial').hidden = !admin;
  if (dentro) $('ir-solicitudes').hidden = !admin;
  mostrarMenu(admin, admin && fichaVista.admin === 'principal');
  // Selector de vista por rol: solo para el administrador propietario y fuera de una simulación.
  $('prueba-roles').hidden = !(dentro && esPropietario(ficha) && !sim);
  if (sim) banda(sim, user, ficha);
  $('prueba-ir').onclick = () => { if (dentro && esPropietario(ficha)) iniciarPrueba($('prueba-rol').value, user, ficha); };
});
$('salir').addEventListener('click', () => A.signOut(auth));

/* ── Solicitar acceso ── */
$('f-solicitar').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!configurado) return;
  const f = e.currentTarget;
  const d = {
    nombre: $('s-nombre').value.trim().replace(/\s+/g, ' '),
    clave: $('s-clave').value.trim(),
    correo: $('s-correo').value.trim().toLowerCase(),
    tipo: $('s-tipo').value,
    mensaje: $('s-mensaje').value.trim()
  };
  const ok = [
    errorCampo('s-nombre', valida.nombre(d.nombre) ? '' : 'Escribe tu nombre completo, solo con letras.'),
    errorCampo('s-clave', valida.clave(d.clave) ? '' : 'Escribe tu matrícula o tu número de nómina (de 4 a 12 letras o números).'),
    errorCampo('s-correo', valida.correo(d.correo) ? '' : 'Escribe un correo válido.'),
    errorCampo('s-tipo', valida.tipo(d.tipo) ? '' : 'Elige una opción.'),
    errorCampo('s-mensaje', valida.mensaje(d.mensaje) ? '' : 'El mensaje no puede llevar enlaces, correos, teléfonos ni los signos < > { } \\.')
  ].every(Boolean);
  if (!ok) { f.querySelector('[aria-invalid=true]').focus(); return; }

  const inicio = performance.now(); aviso($('a-solicitar'), ''); ocupado(f, true);
  try {
    const datos = { nombre: d.nombre, clave: d.clave, correo: d.correo, tipo: d.tipo, estado: 'nueva', creado: F.serverTimestamp() };
    if (d.mensaje) datos.mensaje = d.mensaje;
    await conLimite(F.setDoc(F.doc(db, 'solicitudes', await sha256(d.correo)), datos));
  } catch (err) {
    // Solicitud repetida o rechazada por las reglas: el visitante recibe el mismo mensaje.
  }
  await conTiempoFijo(inicio);
  ocupado(f, false); f.reset();
  aviso($('a-solicitar'), NEUTRO_SOLICITUD, 'ok');
});

/* ── Olvidé mi contraseña ── */
$('f-olvide').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!configurado) return;
  const f = e.currentTarget, correo = $('o-correo').value.trim().toLowerCase();
  if (!errorCampo('o-correo', valida.correo(correo) ? '' : 'Escribe un correo válido.')) { $('o-correo').focus(); return; }
  const inicio = performance.now(); aviso($('a-olvide'), ''); ocupado(f, true);
  // Al terminar, la página de Firebase ofrece «Continuar» y regresa aquí (este dominio está autorizado en Firebase).
  const regreso = { url: new URL('index.html?listo=1', location.href).href };
  try { await conLimite(A.sendPasswordResetEmail(auth, correo, regreso)); }
  catch (err) {
    // Dominio de regreso no autorizado (p. ej. una vista previa nueva): se manda sin «Continuar». Otros errores: mismo mensaje.
    if (err && /continue-uri|unauthorized-domain/.test(err.code || '')) { try { await conLimite(A.sendPasswordResetEmail(auth, correo)); } catch (e2) { /* igual */ } }
  }
  await conTiempoFijo(inicio);
  ocupado(f, false); f.reset();
  aviso($('a-olvide'), NEUTRO_OLVIDE, 'ok');
});
