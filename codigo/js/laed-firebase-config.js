/* ─────────────────────────────────────────────────────────────
   LAED · CONFIGURACIÓN DE FIREBASE  (laed-firebase-config.js)

   Dos proyectos (los valores NO son secretos: Firebase los expone en
   cualquier app web; la protección real está en las reglas de Firestore,
   el registro cerrado, App Check y el padrón):
     pruebas     comunidad-laed-pruebas  → vista previa en comunidad-laed-pruebas.web.app
     definitivo  comunidad-laed          → sitio publicado (laedudem.github.io)
                                           y piloto en comunidad-laed.web.app

   Piloto (Fase 5, paso 6): el proyecto definitivo se abre SOLO en su propia
   dirección de Firebase Hosting (comunidad-laed.web.app), con piloto = true.
   El sitio publicado sigue cerrado mientras enabled = false. Entran solo las
   personas del padrón del piloto (la hoja que lee el procesador de producción).

   enabled = false  → en esa dirección NADIE entra: las páginas con acceso
                      muestran que se abrirán cuando se den de alta las cuentas.
   En localhost, con enabled = false, hay MODO DEMOSTRACIÓN sin servidor.

   Para abrir la Comunidad en el sitio publicado (Fase 5, paso 7, con
   autorización de la coordinación): cambiar enabled a true en «definitivo».
   La clave de App Check del definitivo ya está puesta.

   Las cuentas son el correo de cada persona con una contraseña propia de
   15 caracteres o más. Las crea el procesador (Apps Script) desde el padrón
   o desde una solicitud aprobada; nadie puede registrarse solo.
   ───────────────────────────────────────────────────────────── */
(function (global) {
  var PROYECTOS = {
    pruebas: {
      enabled: true,
      config: {
        apiKey: 'AIzaSyAecqwNhmV8OKjUCNuwZsuTGqyd1GS_gaE',
        authDomain: 'comunidad-laed-pruebas.firebaseapp.com',
        projectId: 'comunidad-laed-pruebas',
        appId: '1:1098612509572:web:f4f382e9cd2c622c1d2bd1',
        messagingSenderId: '1098612509572'
      },
      appCheckSiteKey: '6LelRVMuAAAAANX8axPUtcXw0O-nj40BTcyG-V6d'
    },
    definitivo: {
      enabled: true,    // ← sitio publicado abierto (paso 7, autorizado por la coordinación el 31/12/2026)
      piloto: true,     // ← abierto solo en comunidad-laed.web.app para el piloto (paso 6)
      config: {
        apiKey: 'AIzaSyAvI98-BxiLVm81e_bPW0Byjq9JMsuH9Cw',
        authDomain: 'comunidad-laed.firebaseapp.com',
        projectId: 'comunidad-laed',
        appId: '1:266410677469:web:a382fe21e914c171e47734',
        messagingSenderId: '266410677469'
      },
      appCheckSiteKey: '6LeVHFQuAAAAALb0UTJA1shotRRKEBPYA-Lw0Hf7'   // reCAPTCHA Enterprise «Comunidad LAED web» (29/12/2026): comunidad-laed.web.app, comunidad-laed.firebaseapp.com, laedudem.github.io
    }
  };
  var host = location.hostname;
  var entorno = /^comunidad-laed-pruebas\./.test(host) ? 'pruebas'
    : /^comunidad-laed\.(web\.app|firebaseapp\.com)$/.test(host) ? 'piloto' : 'definitivo';
  var p = PROYECTOS[entorno === 'piloto' ? 'definitivo' : entorno];
  global.LAED_FIREBASE = {
    entorno: entorno,
    // En localhost se conserva el modo de demostración (sin servidor) aunque el sitio publicado esté abierto
    enabled: /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host) ? false : entorno === 'piloto' ? (p.enabled || !!p.piloto) : p.enabled,
    config: p.config,
    appCheckSiteKey: p.appCheckSiteKey,
    sdkVersion: '12.19.0'
  };
})(window);
