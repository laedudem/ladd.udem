// Comunidad LAED · navegación y acceso de las páginas de administración (Inicio, Solicitudes, Historial).
// El menú es el mismo en todas: siempre hay una ruta de regreso al inicio y una forma de cerrar sesión.
import { configurado, auth, A, miFicha, aviso } from './comun.js';
import { simulacionActiva, banda } from './prueba.js';

const ADMIN = ['principal', 'auxiliar'];
export const esAdmin = (ficha) => Boolean(ficha && ficha.estado === 'activa' && ADMIN.includes(ficha.admin));

// Muestra u oculta los enlaces que solo ve la administración y conecta «Cerrar sesión».
export function mostrarMenu(admin, propietario = false) {
  document.querySelectorAll('[data-solo-admin]').forEach((el) => { el.hidden = !admin; });
  document.querySelectorAll('[data-solo-propietario]').forEach((el) => { el.hidden = !(admin && propietario); });
}
document.querySelectorAll('[data-salir]').forEach((b) => b.addEventListener('click', async () => {
  try { await A.signOut(auth); } finally { location.href = './'; }
}));

// Protege una página de administración: llama a alEntrar(user, ficha) solo con una cuenta de administración activa.
export function protegerAdmin(estado, alEntrar, alSalir) {
  if (!configurado) { aviso(estado, 'El acceso a Comunidad LAED todavía no está abierto.', 'error'); return; }
  A.onAuthStateChanged(auth, async (user) => {
    let ficha = await miFicha(user);
    // Vista de prueba del propietario: la página se comporta como para el rol simulado.
    const sim = simulacionActiva(ficha);
    if (sim) {
      banda(sim, user, ficha);
      if (sim.rol !== 'auxiliar') ficha = { ...ficha, admin: null };            // los demás roles no son administración
      else { ficha = { ...ficha, admin: 'auxiliar' }; window.LAEDPruebaSoloLectura = true; document.body.classList.add('c-solo-lectura'); }
    }
    if (!user || !esAdmin(ficha)) {
      mostrarMenu(false);
      if (alSalir) alSalir();
      aviso(estado, 'Esta sección es solo para la administración. Vuelve al inicio e inicia sesión con una cuenta de administración.', 'error');
      return;
    }
    mostrarMenu(true, ficha.admin === 'principal');
    alEntrar(user, ficha);
  });
}

// Protege una página que solo usa el administrador propietario (Cuentas, Contactos de estudios).
// Las reglas de Firestore repiten esta restricción: aunque alguien abra la página, no puede leer ni escribir nada.
export function protegerPropietario(estado, alEntrar, alSalir) {
  protegerAdmin(estado, (user, ficha) => {
    if (ficha.admin !== 'principal') {
      if (alSalir) alSalir();
      aviso(estado, 'Esta sección es solo para el administrador propietario de Comunidad LAED.', 'error');
      return;
    }
    alEntrar(user, ficha);
  }, alSalir);
}
