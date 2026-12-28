// Comunidad LAED · configuración de Firebase.
// Estos valores identifican al proyecto; no son secretos (Firebase los publica en cada página que lo usa).
// La seguridad la dan las reglas de Firestore, el registro abierto desactivado y App Check.
// Cópialos de la consola: Configuración del proyecto > General > Tus apps > App web > Configuración del SDK.
//
// Dos proyectos:
//   comunidad-laed-pruebas  entorno de prueba (comunidad-laed-pruebas.web.app y pruebas locales)
//   comunidad-laed          proyecto definitivo (Querétaro), para el sitio publicado
const PROYECTOS = {
  pruebas: {
    firebase: {
      apiKey: 'AIzaSyAecqwNhmV8OKjUCNuwZsuTGqyd1GS_gaE',
      authDomain: 'comunidad-laed-pruebas.firebaseapp.com',
      projectId: 'comunidad-laed-pruebas',
      appId: '1:1098612509572:web:f4f382e9cd2c622c1d2bd1',
      messagingSenderId: '1098612509572'
    },
    recaptcha: '6LelRVMuAAAAANX8axPUtcXw0O-nj40BTcyG-V6d'
  },
  definitivo: {
    firebase: {
      apiKey: 'AIzaSyAvI98-BxiLVm81e_bPW0Byjq9JMsuH9Cw',
      authDomain: 'comunidad-laed.firebaseapp.com',
      projectId: 'comunidad-laed',
      appId: '1:266410677469:web:a382fe21e914c171e47734',
      messagingSenderId: '266410677469'
    },
    recaptcha: ''   // pendiente: clave web de reCAPTCHA Enterprise del proyecto definitivo
  }
};

// El entorno de prueba se elige por dirección; cualquier otra dirección usa el definitivo.
const host = typeof location !== 'undefined' ? location.hostname : '';
export const ENTORNO = /^comunidad-laed-pruebas\./.test(host) || host === 'localhost' || host === '127.0.0.1' ? 'pruebas' : 'definitivo';
export const FIREBASE = PROYECTOS[ENTORNO].firebase;
// Clave web de reCAPTCHA Enterprise (Fraud Defense) para App Check. Es pública. Vacía = App Check apagado en el navegador.
export const RECAPTCHA_ENTERPRISE = PROYECTOS[ENTORNO].recaptcha;
// Versión del SDK de Firebase que se carga desde gstatic.
export const SDK = 'https://www.gstatic.com/firebasejs/12.19.0';
