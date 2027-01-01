// Comunidad LAED · configuración para las páginas de acceso del sitio.
// Toma los valores de laed-firebase-config.js (que se carga antes, como script normal), así el sitio
// tiene una sola configuración: el proyecto de pruebas en comunidad-laed-pruebas.web.app y el
// definitivo en el sitio publicado. Si en esa dirección la Comunidad está cerrada (enabled = false),
// las páginas no inician Firebase ni muestran formularios.
const C = (typeof window !== 'undefined' && window.LAED_FIREBASE) || {};
export const ENTORNO = C.entorno || 'definitivo';
export const FIREBASE = C.enabled ? C.config : {};
export const RECAPTCHA_ENTERPRISE = C.enabled ? (C.appCheckSiteKey || '') : '';
export const SDK = 'https://www.gstatic.com/firebasejs/' + (C.sdkVersion || '12.19.0');
