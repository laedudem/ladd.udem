// Comunidad LAED · vista de prueba por rol en las páginas de administración (Inicio, Solicitudes, Historial).
// Es la misma simulación que usa laed-auth.js en el resto del sitio (misma marca en sessionStorage).
// Reglas:
// - Solo la activa y la usa la cuenta del administrador propietario (ficha.admin === 'principal'), leída de Firestore.
//   Cualquier otra cuenta que tenga la marca la pierde al cargar la página.
// - Solo cambia lo que muestra este navegador. No toca fichas, roles, permisos ni reglas.
// - En la vista de «Administración auxiliar» las páginas quedan en solo lectura: ninguna decisión se guarda.
const SIM_KEY = 'laed-simulacion', SESION_KEY = 'laed-session';
// Los cuatro roles que existen (los mismos de laed-auth.js → ROLES_SIM).
export const ROLES = [
  ['alumno', 'Alumno'], ['exlaed', 'ExLAED'], ['profesor', 'Profesor'], ['auxiliar', 'Administración auxiliar']
];
const NOMBRE = Object.fromEntries(ROLES);
// Página donde empieza el recorrido de cada rol.
const INICIO = { alumno: '../practicas/', exlaed: '../bolsa/', profesor: '../practicas/', auxiliar: './solicitudes.html' };
const DATOS_PRUEBA = ['laed-practicas-demo-v2', 'laed-practicas-demo-ev-v2', 'laed-practicas-demo-v1'];

export const esPropietario = (ficha) => Boolean(ficha && ficha.estado === 'activa' && ficha.admin === 'principal');

function leer() {
  try { const x = JSON.parse(sessionStorage.getItem(SIM_KEY) || 'null'); return x && NOMBRE[x.rol] ? x : null; } catch { return null; }
}
export function salir() {
  try { sessionStorage.removeItem(SIM_KEY); } catch {}
  DATOS_PRUEBA.forEach((k) => { try { localStorage.removeItem(k); } catch {} });
}

/* Devuelve la simulación vigente solo si la ficha verificada es la del propietario; si no, la borra. */
export function simulacionActiva(ficha) {
  const sim = leer();
  if (!sim) return null;
  if (!esPropietario(ficha)) { salir(); return null; }
  return { rol: sim.rol, nombre: NOMBRE[sim.rol] };
}

/* Inicia la vista de prueba y abre la página donde empieza ese rol.
   La sesión que guarda aquí es la del propio propietario (las demás páginas la vuelven a verificar con Firestore). */
export function iniciar(rol, user, ficha) {
  if (!NOMBRE[rol] || !esPropietario(ficha)) return;
  sessionStorage.setItem(SESION_KEY, JSON.stringify({ uid: user.uid, correo: user.email, perfil: 'profesor', clave: ficha.clave || null,
    admin: 'principal', demo: false, desde: Date.now() }));
  sessionStorage.setItem(SIM_KEY, JSON.stringify({ rol, desde: Date.now() }));
  location.href = INICIO[rol];
}

/* Banda fija: qué rol se simula, cambiar de rol y volver a la vista de propietario. */
export function banda(sim, user, ficha) {
  if (!sim || document.getElementById('laed-prueba')) return;
  const b = document.createElement('div');
  b.id = 'laed-prueba'; b.className = 'laed-prueba'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Vista de prueba por rol');
  const k = document.createElement('span'); k.className = 'laed-prueba-k'; k.textContent = 'Vista de prueba';
  const l = document.createElement('label'); l.className = 'laed-prueba-rol'; l.append('Viendo como ');
  const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Rol simulado');
  ROLES.forEach(([id, nombre]) => { const o = new Option(nombre, id, false, id === sim.rol); sel.add(o); });
  l.append(sel);
  const n = document.createElement('span'); n.className = 'laed-prueba-n'; n.textContent = 'Nada de lo que hagas aquí cambia datos reales.';
  const s = document.createElement('button'); s.type = 'button'; s.className = 'laed-prueba-salir'; s.textContent = 'Volver a mi vista de propietario';
  b.append(k, l, n, s);
  document.body.append(b);
  document.documentElement.classList.add('laed-en-prueba');
  sel.addEventListener('change', () => iniciar(sel.value, user, ficha));
  s.addEventListener('click', () => { salir(); location.href = './'; });
}
