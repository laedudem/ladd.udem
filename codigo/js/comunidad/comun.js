// Comunidad LAED · inicialización compartida de Firebase y utilidades de las páginas de Comunidad LAED.
import { FIREBASE, RECAPTCHA_ENTERPRISE, SDK } from './config.js';

export const configurado = Boolean(FIREBASE.apiKey && FIREBASE.appId);
// Con la Comunidad cerrada no se descarga ni se inicia Firebase.
const { initializeApp } = configurado ? await import(`${SDK}/firebase-app.js`) : {};
const A = configurado ? await import(`${SDK}/firebase-auth.js`) : null;
const F = configurado ? await import(`${SDK}/firebase-firestore.js`) : null;
export const app = configurado ? initializeApp(FIREBASE) : null;

// App Check con reCAPTCHA Enterprise (Fraud Defense): clave web basada en puntuación, sin casilla.
// reCAPTCHA clásico (v3) ya no se acepta en proyectos nuevos.
if (app && RECAPTCHA_ENTERPRISE) {
  const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import(`${SDK}/firebase-app-check.js`);
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE), isTokenAutoRefreshEnabled: true });
}

export const auth = app ? A.getAuth(app) : null;
export const db = app ? F.getFirestore(app) : null;
if (auth) { auth.languageCode = 'es'; await A.setPersistence(auth, A.browserSessionPersistence); }
export { A, F };

// Espera a que pase un tiempo mínimo: todas las respuestas tardan lo mismo, exista o no la persona.
export const TIEMPO_FIJO = 1500;
export async function conTiempoFijo(inicio, ms = TIEMPO_FIJO) {
  const resta = ms - (performance.now() - inicio);
  if (resta > 0) await new Promise((r) => setTimeout(r, resta));
}

// Si la red bloquea Firestore, una escritura puede quedar esperando sin fin: se corta a los 8 s.
export function conLimite(promesa, ms = 8000) {
  return Promise.race([promesa, new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), ms))]);
}

// SHA-256 en hexadecimal del correo en minúsculas (id de la solicitud, igual que en las reglas).
export async function sha256(texto) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Validaciones idénticas a las de firestore.rules (validSolicitud).
export const valida = {
  nombre: (v) => /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,80}$/.test(v),
  clave: (v) => /^[A-Za-z0-9]{4,12}$/.test(v),
  correo: (v) => v.length <= 120 && /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(v),
  tipo: (v) => ['alumno', 'exlaed', 'profesor'].includes(v),
  mensaje: (v) => v.length <= 500 && !/[<>{}\\]/.test(v) &&
    !/(https?:|www\.|@|[0-9]{7,}|\.com\b|\.net\b|\.mx\b)/i.test(v)
};

// Ficha del miembro con sesión iniciada (o null).
export async function miFicha(user) {
  if (!user) return null;
  try {
    const s = await conLimite(F.getDoc(F.doc(db, 'miembros', user.uid)));
    return s.exists() ? s.data() : null;
  } catch (e) { return null; }
}

export function aviso(el, texto, tipo = 'info') {
  el.textContent = texto; el.dataset.tipo = tipo; el.hidden = !texto;
}
