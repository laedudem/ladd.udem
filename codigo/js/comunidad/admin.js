// Comunidad LAED · navegación y acceso de las páginas de administración (Inicio, Solicitudes, Historial).
// El menú es el mismo en todas: siempre hay una ruta de regreso al inicio y una forma de cerrar sesión.
import { configurado, auth, A, miFicha, aviso } from './comun.js';

const ADMIN = ['principal', 'auxiliar'];
export const esAdmin = (ficha) => Boolean(ficha && ficha.estado === 'activa' && ADMIN.includes(ficha.admin));

// Muestra u oculta los enlaces que solo ve la administración y conecta «Cerrar sesión».
export function mostrarMenu(admin) {
  document.querySelectorAll('[data-solo-admin]').forEach((el) => { el.hidden = !admin; });
}
document.querySelectorAll('[data-salir]').forEach((b) => b.addEventListener('click', async () => {
  try { await A.signOut(auth); } finally { location.href = './'; }
}));

// Protege una página de administración: llama a alEntrar(user, ficha) solo con una cuenta de administración activa.
export function protegerAdmin(estado, alEntrar, alSalir) {
  if (!configurado) { aviso(estado, 'El acceso a Comunidad LAED todavía no está abierto.', 'error'); return; }
  A.onAuthStateChanged(auth, async (user) => {
    const ficha = await miFicha(user);
    if (!user || !esAdmin(ficha)) {
      mostrarMenu(false);
      if (alSalir) alSalir();
      aviso(estado, 'Esta sección es solo para la administración. Vuelve al inicio e inicia sesión con una cuenta de administración.', 'error');
      return;
    }
    mostrarMenu(true);
    alEntrar(user, ficha);
  });
}
