/* ─────────────────────────────────────────────────────────────
   LAED · ACCESO A COMUNIDAD LAED  (laed-auth.js)

   Modelo de la Fase 3 (aprobado por la coordinación):
   USUARIO = el correo de la persona. CONTRASEÑA = la que ella misma
   creó con el enlace de invitación (15 caracteres o más). La matrícula
   NUNCA es contraseña ni usuario.

   Requiere cargar antes laed-firebase-config.js.

   MODO CERRADO (enabled = false, sitio publicado):
   nadie entra. La página muestra que el acceso se abrirá cuando la
   coordinación dé de alta las cuentas; no pide ni recibe datos.

   MODO DEMOSTRACIÓN (enabled = false, solo en localhost):
   no valida contra ningún servidor; cualquier correo y una contraseña de
   15 caracteres o más entran. La sesión vive solo en sessionStorage.

   MODO FIREBASE (enabled = true):
   - Firebase Authentication con correo y contraseña (registro cerrado:
     las cuentas las crea el procesador desde el padrón o una solicitud aprobada).
   - El perfil sale de la ficha miembros/{uid}, que solo escribe el sistema:
     rol alumno / exlaed / profesor, estado «activa» y, si aplica, nivel de administración.
   - Persistencia de sesión solo por pestaña. App Check (reCAPTCHA Enterprise).
   - Firebase frena los intentos repetidos; aquí además se espera entre fallos.

   VISTA DE PRUEBA POR ROL (solo administrador propietario, admin == 'principal'):
   el propietario elige en el panel de administración uno de los roles que ya
   existen (alumno, ExLAED, profesor o administración auxiliar) y recorre el
   sitio como lo vería esa cuenta: navegación, secciones, botones y catálogos
   según la audiencia de cada rol. La simulación SOLO cambia lo que ve este
   navegador: no toca la ficha, los permisos ni las reglas de Firestore.
   Mientras está activa, las acciones (registros, postulaciones, cartas…) se
   guardan en un espacio de prueba de este navegador (LAEDAuth.demo = true) y
   nunca se escriben en Firestore. Si la cuenta verificada no es la del
   propietario, la simulación se descarta. Ver simAplicar().

   Interfaz pública (la usan las páginas y laed-ui.js):
   LAEDAuth.signIn, signOut, current, guard, firebase(), catalogo(), demo, prueba, cerrado, perfiles,
   simulacion.{roles, activa(), iniciar(rol), salir(), borrarDatos()}
   Perfiles de sesión: 'alumno', 'egresado' (ExLAED), 'profesor'.
   ───────────────────────────────────────────────────────────── */
(function (global) {
  var RAIZ_SITIO = (document.currentScript && document.currentScript.src || '').replace(/codigo\/js\/laed-auth\.js(\?.*)?$/, '');
  if (!/\/$/.test(RAIZ_SITIO)) RAIZ_SITIO = '';   // sin dirección reconocible: se usa opts.volver como antes
  var KEY = 'laed-session';
  var CFG = global.LAED_FIREBASE || { enabled: false };
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var DEMO = !CFG.enabled && LOCAL;
  var CERRADO = !CFG.enabled && !LOCAL;   // sin cuentas abiertas en esta dirección: no entra nadie
  var PERFIL = { alumno: 'Alumno actual', egresado: 'ExLAED', profesor: 'Profesor' };
  var DE_ROL = { alumno: 'alumno', exlaed: 'egresado', profesor: 'profesor' };   // rol de la ficha → perfil de sesión
  var MIN_CLAVE = 15;
  var fails = 0;

  /* ── Vista de prueba por rol (solo el propietario) ── */
  var SIM_KEY = 'laed-simulacion';
  // Los cuatro roles que existen en las fichas: tres roles y el nivel de administración auxiliar.
  var ROLES_SIM = {
    alumno:   { perfil: 'alumno',   admin: null,       nombre: 'Alumno',  rolFicha: 'alumno' },
    exlaed:   { perfil: 'egresado', admin: null,       nombre: 'ExLAED',  rolFicha: 'exlaed' },
    profesor: { perfil: 'profesor', admin: null,       nombre: 'Profesor', rolFicha: 'profesor' },
    auxiliar: { perfil: 'profesor', admin: 'auxiliar', nombre: 'Administración auxiliar', rolFicha: 'profesor' }
  };
  // Datos de prueba que guardan las páginas en este navegador mientras se simula.
  var SIM_DATOS = ['laed-practicas-demo-v2', 'laed-practicas-demo-ev-v2', 'laed-practicas-demo-v1'];
  function simLeer() {
    try { var x = JSON.parse(sessionStorage.getItem(SIM_KEY) || 'null'); return x && ROLES_SIM[x.rol] ? x : null; } catch (e) { return null; }
  }
  /* Convierte la sesión REAL en la sesión simulada. Solo si la sesión real es del propietario;
     cualquier otra cuenta que tenga la marca la pierde. La sesión real nunca se modifica. */
  function simAplicar(real) {
    var sim = simLeer();
    if (!real || !sim) return real;
    if (real.admin !== 'principal') { try { sessionStorage.removeItem(SIM_KEY); } catch (e) {} return real; }
    var r = ROLES_SIM[sim.rol];
    return { uid: real.uid, correo: real.correo, perfil: r.perfil, clave: 'PRUEBA-' + sim.rol.toUpperCase(), admin: r.admin,
      demo: true, prueba: true, simulacion: { rol: sim.rol, nombre: r.nombre, rolFicha: r.rolFicha }, desde: real.desde };
  }
  // Al cargar la página: ¿hay una simulación del propietario en curso? (se confirma otra vez en verify()).
  var vistaInicial = CERRADO ? null : simAplicar(read());
  var PRUEBA = !!(vistaInicial && vistaInicial.prueba);

  function E() { return (document.documentElement.lang || 'es').slice(0, 2) === 'en'; }
  function T(es, en) { return E() ? en : es; }
  function read() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function write(s) {
    try { s ? sessionStorage.setItem(KEY, JSON.stringify(s)) : sessionStorage.removeItem(KEY); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('laed:sesion', { detail: s || null })); } catch (e) {}   // avisa a la navegación (laed-ui.js)
  }

  /* ── Carga perezosa del SDK de Firebase (solo en modo Firebase) ── */
  var fbPromise = null;
  function firebase() {
    if (DEMO || CERRADO) return Promise.resolve(null);
    if (fbPromise) return fbPromise;
    var base = 'https://www.gstatic.com/firebasejs/' + (CFG.sdkVersion || '12.19.0') + '/';
    fbPromise = Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-auth.js'),
      import(base + 'firebase-firestore.js'),
      CFG.appCheckSiteKey ? import(base + 'firebase-app-check.js') : Promise.resolve(null)
    ]).then(function (m) {
      var app = m[0].initializeApp(CFG.config);
      if (m[3]) {
        m[3].initializeAppCheck(app, { provider: new m[3].ReCaptchaEnterpriseProvider(CFG.appCheckSiteKey), isTokenAutoRefreshEnabled: true });
      }
      var auth = m[1].getAuth(app);
      auth.languageCode = 'es';
      return m[1].setPersistence(auth, m[1].browserSessionPersistence).then(function () {
        return { app: app, auth: auth, authMod: m[1], db: m[2].getFirestore(app), fs: m[2] };
      });
    });
    return fbPromise;
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function correoOk(c) { return c.length <= 120 && /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(c); }

  /* Lee la ficha y arma la sesión. Devuelve null si la cuenta no está activa. */
  function sesionDe(fb, user) {
    if (!user || !user.emailVerified) return Promise.resolve(null);
    return fb.fs.getDoc(fb.fs.doc(fb.db, 'miembros', user.uid)).then(function (d) {
      var f = d.exists() ? d.data() : null;
      if (!f || f.estado !== 'activa' || !DE_ROL[f.rol]) return null;
      return { uid: user.uid, correo: user.email, perfil: DE_ROL[f.rol], clave: f.clave || null, admin: f.admin || null, demo: false, desde: Date.now() };
    }, function () { return null; });
  }

  function signIn(correo, password) {
    if (CERRADO) return Promise.reject(new Error(T('El acceso todavía no está abierto.', 'Access is not open yet.')));
    correo = String(correo || '').trim().toLowerCase();
    password = String(password || '');
    if (!correoOk(correo)) return Promise.reject(new Error(T('Escribe tu correo completo.', 'Enter your full email address.')));
    if (!password) return Promise.reject(new Error(T('Escribe tu contraseña.', 'Enter your password.')));
    // Espera creciente entre intentos fallidos (frena ataques de fuerza bruta).
    var delay = Math.min(8000, fails * 1500);

    if (DEMO) {
      if (password.length < MIN_CLAVE) return Promise.reject(new Error(T('Modo demostración: usa una contraseña de 15 caracteres o más.', 'Demo mode: use a password of 15 characters or more.')));
      return wait(350 + delay).then(function () {
        // «propietario» en el correo = propietario de demostración (solo localhost, sin servidor) para probar la vista por rol.
        var duenio = /propietario/.test(correo);
        var perfil = duenio || /profe/.test(correo) ? 'profesor' : /exlaed|egres/.test(correo) ? 'egresado' : 'alumno';
        var s = { uid: 'demo', correo: correo, perfil: perfil, clave: 'DEMO-' + perfil.toUpperCase(), admin: duenio ? 'principal' : null, demo: true, desde: Date.now() };
        write(s);
        return s;
      });
    }

    return wait(delay).then(firebase).then(function (fb) {
      return fb.authMod.signInWithEmailAndPassword(fb.auth, correo, password)
        .then(function (cred) { return sesionDe(fb, cred.user); })
        .then(function (s) {
          if (!s) {
            return fb.authMod.signOut(fb.auth).then(function () {
              throw new Error(T('Tu cuenta todavía no está activa. Si acabas de crear tu contraseña, espera 5 minutos y vuelve a intentarlo.',
                'Your account is not active yet. If you just created your password, wait 5 minutes and try again.'));
            });
          }
          fails = 0;
          write(s);
          return s;
        })
        .catch(function (e) {
          var c = e && e.code;
          if (!c) throw e;
          fails++;
          if (c === 'auth/too-many-requests') throw new Error(T('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.', 'Too many attempts. Wait a few minutes and try again.'));
          if (c === 'auth/network-request-failed') throw new Error(T('Sin conexión. Revisa tu internet.', 'No connection. Check your internet.'));
          throw new Error(T('Correo o contraseña incorrectos.', 'Incorrect email or password.'));
        });
    });
  }

  function signOut() {
    try { sessionStorage.removeItem(SIM_KEY); } catch (e) {}
    write(null);
    if (!DEMO && !CERRADO) firebase().then(function (fb) { fb && fb.authMod.signOut(fb.auth); });
  }
  function current() { return CERRADO ? null : simAplicar(read()); }

  /* En modo Firebase, confirma que la sesión guardada sigue viva y que la cuenta sigue activa. */
  function verify(s) {
    if (CERRADO) { write(null); return Promise.resolve(null); }
    if (DEMO) return Promise.resolve(simAplicar(s));
    /* Sin sesión guardada en esta página, se reutiliza la de Firebase si ya entraste en otra
       (por ejemplo, en el panel de administración): así no se pide la contraseña otra vez al cambiar de módulo. */
    return firebase().then(function (fb) {
      return new Promise(function (res) {
        var off = fb.authMod.onAuthStateChanged(fb.auth, function (u) {
          off();
          if (!u || (s && u.uid !== s.uid)) { write(null); res(null); return; }
          sesionDe(fb, u).then(function (s2) {
            write(s2);
            var vista = simAplicar(s2);
            // La página se cargó en un modo distinto al que corresponde a la cuenta verificada: se vuelve a cargar.
            if (!!(vista && vista.prueba) !== PRUEBA) { location.reload(); return; }
            res(vista);
          });
        });
      });
    }).catch(function () { return null; });
  }

  /* Catálogo de consulta (Firestore catalogos/{nombre}, un solo documento con el listado en JSON).
     En demostración se lee el archivo local de respaldo, si existe. */
  function catalogo(nombre, respaldo) {
    if (DEMO) return fetch(respaldo, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return firebase().then(function (fb) {
      if (!fb) throw new Error('cerrado');
      return fb.fs.getDoc(fb.fs.doc(fb.db, 'catalogos', nombre));
    }).then(function (d) {
      if (!d.exists()) throw new Error('sin catálogo');
      if (PRUEBA) {
        var v = simAplicar(read());
        // El propietario puede leer todos los catálogos; en la vista de prueba solo pasa lo que la regla real dejaría leer a ese rol.
        if (!v || (!v.admin && (d.data().audiencia || []).indexOf(v.simulacion.rolFicha) < 0)) {
          var e = new Error('Sin permiso para este rol'); e.code = 'permission-denied'; throw e;
        }
      }
      var x = d.data().datos;
      return typeof x === 'string' ? JSON.parse(x) : x;
    });
  }

  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* Pantalla de acceso. opts: { titulo, tituloEn, texto, textoEn, volver, soloPerfil, opciones:[perfiles permitidos], onReady(session) }
     Con 'opciones', solo esas cuentas pasan (p. ej. ['alumno','profesor']).
     titulo admite <span> para el acento; lo escribe el sitio, nunca el usuario. */
  function guard(opts) {
    opts = opts || {};
    document.documentElement.classList.add('laed-locked');
    verify(read()).then(function (s) {
      if (s && permitido(opts, s.perfil, s)) {
        abrir();
        opts.onReady && opts.onReady(s);
        return;
      }
      showGate(opts, s);
    });
  }

  function abrir() {
    document.documentElement.classList.remove('laed-locked');
    if (vigia) { vigia.disconnect(); vigia = null; }
    document.querySelectorAll('body>[data-laed-inerte]').forEach(function (e) { e.inert = false; e.removeAttribute('data-laed-inerte'); });
  }
  /* Lo que queda detrás de la pantalla de acceso no recibe foco ni lo leen los lectores de pantalla */
  var vigia = null;
  function cerrar(g) {
    if (!vigia) { vigia = new MutationObserver(function () { cerrar(g); }); vigia.observe(document.body, { childList: true }); }   // también lo que otros scripts agreguen después
    [].forEach.call(document.body.children, function (e) { if (e !== g && e.id !== 'laed-prueba' && !e.inert && !/^(SCRIPT|STYLE)$/.test(e.tagName)) { e.inert = true; e.setAttribute('data-laed-inerte', ''); } });
  }

  /* Raíz del sitio, tomada de la dirección de este script (codigo/js/laed-auth.js), igual que la barra (laed-ui).
     Antes se deducía de opts.volver: en las páginas a dos carpetas de la raíz (alumnos/hardware/, alumnos/referencias/…)
     «Olvidé mi contraseña» y «Solicita acceso» llevaban a /alumnos/acceso/, que no existe (404 de Firebase Hosting). */
  function raiz(opts) { return RAIZ_SITIO || String(opts.volver || '../index.html').replace(/index\.html$/, ''); }
  function cabecera(opts) {
    return '<a class="laed-gate-back" href="' + esc(opts.volver || '../index.html') + '">' + T('← Volver a LAED', '← Back to LAED') + '</a>' +
      '<div class="laed-gate-eye">' + T('Comunidad LAED · UDEM', 'LAED Community · UDEM') + '</div>' +
      '<h2 id="laed-gate-title" class="laed-gate-title">' + ((E() && opts.tituloEn) || opts.titulo || T('Ingresa a <span>Comunidad LAED</span>', 'Sign in to <span>LAED Community</span>')) + '</h2>';
  }

  /* Aviso del modo cerrado, en el idioma de la página */
  function avisoCerrado(g, opts) {
    g.innerHTML = '<div class="laed-gate-box" tabindex="-1">' + cabecera(opts) +
      '<p class="laed-gate-text">' + T('Esta sección requiere una cuenta. El acceso se abrirá cuando la coordinación de LAED dé de alta las cuentas.', 'This section requires an account. Access will open once LAED coordination sets up the accounts.') + '</p>' +
      '<p class="laed-gate-help">' + T('Por ahora no necesitas registrarte ni enviar datos.', 'There is nothing to sign up for or fill in yet.') + '</p></div>';
  }

  function permitido(opts, perfil, s) {
    // El administrador propietario conserva acceso a todos los módulos (no en la vista de prueba, que imita a otro rol).
    if (s && s.admin === 'principal' && !s.prueba) return true;
    if (opts.soloPerfil) return perfil === opts.soloPerfil;
    if (opts.opciones) return opts.opciones.indexOf(perfil) >= 0;
    return true;
  }
  function nombresPermitidos(opts) {
    var l = opts.soloPerfil ? [opts.soloPerfil] : (opts.opciones || []);
    return l.map(function (o) { return PERFIL[o]; }).join(T(' o ', ' or '));
  }

  function formulario(g, opts, sesionOtra) {
    var acceso = raiz(opts) + 'acceso/index.html';
    g.innerHTML =
      '<form class="laed-gate-box" novalidate autocomplete="on">' + cabecera(opts) +
        '<p class="laed-gate-text">' + esc((E() && opts.textoEn) || opts.texto || T('Este espacio es exclusivo para la comunidad LAED.', 'This space is only for the LAED community.')) + '</p>' +
        (sesionOtra ? '<p class="laed-gate-err" role="status">' + esc(T('Esta sección es solo para ', 'This section is only for ') + nombresPermitidos(opts) + '.') + '</p>' : '') +
        '<label class="laed-gate-field">' + T('Correo', 'Email') + '<input id="laed-correo" name="email" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="120" required></label>' +
        '<label class="laed-gate-field">' + T('Contraseña', 'Password') + '<input id="laed-pass" name="password" type="password" autocomplete="current-password" maxlength="128" required></label>' +
        '<p class="laed-gate-err" role="alert"></p>' +
        '<button type="submit" class="laed-gate-btn">' + T('Entrar', 'Sign in') + '</button>' +
        '<p class="laed-gate-help">' + (DEMO
          ? T('Modo demostración: cualquier correo y una contraseña de 15 caracteres o más entran. No se guarda nada.', 'Demo mode: any email and a password of 15+ characters work. Nothing is saved.')
          : '<a href="' + esc(acceso) + '#solicitar">' + T('¿Primera vez? Solicita acceso', 'First time? Request access') + '</a> · <a href="' + esc(acceso) + '#olvide">' + T('Olvidé mi contraseña', 'I forgot my password') + '</a>') + '</p>' +
        '<p class="laed-gate-help">' + T('LAED nunca te pedirá tu contraseña por correo, WhatsApp ni redes sociales. Entra solo desde esta página.', 'LAED will never ask for your password by email, WhatsApp or social media. Sign in only from this page.') + '</p>' +
      '</form>';
    var form = g.querySelector('form'), correo = g.querySelector('#laed-correo'), pass = g.querySelector('#laed-pass'),
      err = g.querySelector('.laed-gate-err[role=alert]'), btn = g.querySelector('.laed-gate-btn');
    setTimeout(function () { correo && correo.focus(); }, 50);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.textContent = ''; btn.disabled = true; btn.textContent = T('Entrando…', 'Signing in…');
      signIn(correo.value, pass.value).then(function (s) {
        pass.value = '';
        if (!permitido(opts, s.perfil, s)) {
          err.textContent = T('Esta sección es solo para ', 'This section is only for ') + nombresPermitidos(opts) + '.';
          btn.disabled = false; btn.textContent = T('Entrar', 'Sign in');
          return;
        }
        g.dataset.fin = '1'; g.remove();
        abrir();
        opts.onReady && opts.onReady(s);
      }).catch(function (ex) {
        err.textContent = ex.message; btn.disabled = false; btn.textContent = T('Entrar', 'Sign in');
      });
    });
  }

  function showGate(opts, sesionOtra) {
    var g = document.createElement('div');
    g.className = 'laed-gate';
    g.setAttribute('role', 'dialog');
    g.setAttribute('aria-modal', 'true');
    g.setAttribute('aria-labelledby', 'laed-gate-title');
    var pintar = CERRADO ? function () { avisoCerrado(g, opts); } : function () {
      if (g.dataset.fin) return;
      if (!g.querySelector('input') || (!g.querySelector('#laed-correo').value && !g.querySelector('#laed-pass').value)) formulario(g, opts, sesionOtra);
    };
    pintar();
    document.body.appendChild(g); cerrar(g);
    if (CERRADO) g.firstChild.focus();
    new MutationObserver(pintar).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  /* ── Banda de la vista de prueba: siempre visible mientras se simula ── */
  var simulacion = {
    roles: Object.keys(ROLES_SIM).map(function (k) { return { id: k, nombre: ROLES_SIM[k].nombre }; }),
    activa: function () { var v = simAplicar(read()); return v && v.prueba ? v.simulacion : null; },
    // Solo tiene efecto si la sesión real es del propietario; si no, simAplicar() la descarta.
    iniciar: function (rol) {
      var real = read();
      if (!ROLES_SIM[rol] || !real || real.admin !== 'principal') return false;
      sessionStorage.setItem(SIM_KEY, JSON.stringify({ rol: rol, desde: Date.now() }));
      return true;
    },
    salir: function () { try { sessionStorage.removeItem(SIM_KEY); } catch (e) {} simulacion.borrarDatos(); },
    borrarDatos: function () { SIM_DATOS.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} }); }
  };
  function bandaPrueba() {
    var v = simulacion.activa();
    if (!v || document.getElementById('laed-prueba')) return;
    var b = document.createElement('div');
    b.id = 'laed-prueba'; b.className = 'laed-prueba'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Vista de prueba por rol');
    b.innerHTML = '<span class="laed-prueba-k">Vista de prueba</span>' +
      '<label class="laed-prueba-rol">Viendo como <select aria-label="Rol simulado">' + simulacion.roles.map(function (r) {
        return '<option value="' + r.id + '"' + (r.id === v.rol ? ' selected' : '') + '>' + esc(r.nombre) + '</option>'; }).join('') + '</select></label>' +
      '<span class="laed-prueba-n">Nada de lo que hagas aquí cambia datos reales.</span>' +
      '<button type="button" data-p="borrar">Borrar datos de prueba</button>' +
      '<button type="button" data-p="salir" class="laed-prueba-salir">Volver a mi vista de propietario</button>';
    document.body.appendChild(b);
    document.documentElement.classList.add('laed-en-prueba');
    b.querySelector('select').addEventListener('change', function () { if (simulacion.iniciar(this.value)) location.reload(); });
    b.querySelector('[data-p=borrar]').addEventListener('click', function () {
      if (window.confirm('¿Borrar los registros de prueba guardados en este navegador?')) { simulacion.borrarDatos(); location.reload(); }
    });
    b.querySelector('[data-p=salir]').addEventListener('click', function () { simulacion.salir(); location.reload(); });
  }
  if (PRUEBA) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bandaPrueba); else bandaPrueba();
  }

  global.LAEDAuth = { signIn: signIn, signOut: signOut, current: current, guard: guard, firebase: firebase, catalogo: catalogo, demo: DEMO || PRUEBA, prueba: PRUEBA, cerrado: CERRADO, perfiles: PERFIL, simulacion: simulacion };
})(window);
