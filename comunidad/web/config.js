// Comunidad LAED · configuración del proyecto de Firebase de PRUEBAS.
// Estos valores identifican al proyecto; no son secretos (Firebase los publica en cada página que lo usa).
// La seguridad la dan las reglas de Firestore, el registro abierto desactivado y App Check.
// Cópialos de la consola: Configuración del proyecto > General > Tus apps > App web > Configuración del SDK.
export const FIREBASE = {
  apiKey: 'AIzaSyAecqwNhmV8OKjUCNuwZsuTGqyd1GS_gaE',
  authDomain: 'comunidad-laed-pruebas.firebaseapp.com',
  projectId: 'comunidad-laed-pruebas',
  appId: '1:1098612509572:web:f4f382e9cd2c622c1d2bd1',
  messagingSenderId: '1098612509572'
};
// Clave web de reCAPTCHA Enterprise (Fraud Defense) para App Check. Es pública. Vacía = App Check apagado en el navegador.
export const RECAPTCHA_ENTERPRISE = '6LelRVMuAAAAANX8axPUtcXw0O-nj40BTcyG-V6d';
// Versión del SDK de Firebase que se carga desde gstatic.
export const SDK = 'https://www.gstatic.com/firebasejs/12.19.0';
