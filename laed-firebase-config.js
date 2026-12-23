/* ─────────────────────────────────────────────────────────────
   LAED · CONFIGURACIÓN DE FIREBASE  (laed-firebase-config.js)

   Mientras enabled = false, el sitio funciona en MODO DEMOSTRACIÓN:
   el acceso con nombre y matrícula es simulado y el formulario
   "Actualiza tus datos" valida todo pero NO guarda nada.

   Para activarlo (ver firebase/README.md):
   1. Crea el proyecto en Firebase y una app web.
   2. Copia aquí los valores de firebaseConfig.
   3. Registra el sitio en reCAPTCHA Enterprise (App Check) y pega
      la clave de sitio en appCheckSiteKey.
   4. Cambia enabled a true.

   Estos valores NO son secretos (Firebase los expone en cualquier
   app web). La protección real está en firebase/firestore.rules,
   App Check y las cuentas creadas solo desde el padrón de LAED.
   ───────────────────────────────────────────────────────────── */
window.LAED_FIREBASE = {
  enabled: false,
  config: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    appId: ''
  },
  appCheckSiteKey: '',
  // Las cuentas se crean con el correo técnico <matricula>@<authEmailDomain>.
  // Debe coincidir con AUTH_EMAIL_DOMAIN en firebase/admin/crear-cuentas.mjs
  // y con authEmailDomain() en firebase/firestore.rules.
  authEmailDomain: 'laed.udem',
  sdkVersion: '10.12.2'
};
