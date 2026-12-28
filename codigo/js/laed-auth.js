/* ─────────────────────────────────────────────────────────────
   LAED · ACCESO A COMUNIDAD LAED  (laed-auth.js)

   USUARIO = nombre de la persona (como lo dio de alta la coordinación;
   da igual mayúsculas, acentos o espacios). CONTRASEÑA = su matrícula
   la primera vez; al entrar, el sitio le pide crear una contraseña
   propia (se puede desactivar por cuenta desde el script de alta).

   Requiere cargar antes laed-firebase-config.js.

   MODO CERRADO (LAED_FIREBASE.enabled = false, sitio publicado):
   nadie entra. La página muestra que el acceso se abrirá cuando la
   coordinación dé de alta las cuentas; no pide ni recibe datos.

   MODO DEMOSTRACIÓN (enabled = false, solo en localhost):
   no valida contra ningún servidor. Acepta cualquier nombre y una
   matrícula de 5 a 8 dígitos como contraseña. La sesión vive solo en
   sessionStorage y se borra al cerrar la pestaña.

   MODO FIREBASE (enabled = true):
   - Firebase Authentication con la cuenta <usuario>@<authEmailDomain>,
     donde <usuario> es el nombre normalizado (p. ej. regina.garza.lopez).
     Esas cuentas solo las crea la coordinación desde el padrón
     (firebase/admin/crear-cuentas.mjs): nadie puede registrarse solo.
   - El perfil (alumno / egresado) viene del token firmado por Firebase
     (custom claim), no de lo que el usuario elija en pantalla.
   - Persistencia de sesión solo por pestaña.
   - App Check (reCAPTCHA Enterprise) si hay appCheckSiteKey.
   - Firebase bloquea por sí mismo los intentos repetidos
     (auth/too-many-requests); aquí además se espera entre fallos.

   Interfaz pública (no cambia entre modos):
   LAEDAuth.signIn, signOut, current, guard, firebase(), demo
   ───────────────────────────────────────────────────────────── */
(function (global) {
  var KEY = 'laed-session';
  var CFG = global.LAED_FIREBASE || { enabled: false };
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var DEMO = !CFG.enabled && LOCAL;
  var CERRADO = !CFG.enabled && !LOCAL;   // publicado sin cuentas: el acceso no abre para nadie
  var PERFIL = { alumno: 'Alumno actual', egresado: 'ExLAED', profesor: 'Profesor' };
  var OPC = { alumno: ['Alumno actual', 'Inscrito en LAED'], egresado: ['ExLAED', 'Egresado'], profesor: ['Profesor', 'Docente o coordinación LAED'] };
  var fails = 0;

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
    var base = 'https://www.gstatic.com/firebasejs/' + (CFG.sdkVersion || '10.12.2') + '/';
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
      return m[1].setPersistence(auth, m[1].browserSessionPersistence).then(function () {
        return { app: app, auth: auth, authMod: m[1], db: m[2].getFirestore(app), fs: m[2] };
      });
    });
    return fbPromise;
  }

  /* Nombre → usuario técnico. DEBE ser idéntica a usuarioDe() en admin/crear-cuentas.mjs */
  function usuarioDe(nombre) {
    var u = String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/ñ/g, 'n').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').replace(/\.{2,}/g, '.');
    return u.slice(0, 60).replace(/\.+$/, '');
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function signIn(nombre, password, perfil) {
    if (CERRADO) return Promise.reject(new Error('El acceso todavía no está abierto.'));
    var usuario = usuarioDe(nombre);
    password = String(password || '');
    perfil = PERFIL[perfil] ? perfil : 'egresado';
    if (usuario.length < 3) return Promise.reject(new Error('Escribe tu nombre como lo registró la coordinación de LAED.'));
    if (password.length < 5) return Promise.reject(new Error('Escribe tu contraseña. La primera vez es tu matrícula UDEM.'));
    // Espera creciente entre intentos fallidos (frena ataques de fuerza bruta).
    var delay = Math.min(8000, fails * 1500);

    if (DEMO) {
      if (!/^\d{5,8}$/.test(password)) return Promise.reject(new Error('Modo demostración: usa tu matrícula (5 a 8 dígitos) como contraseña.'));
      return wait(350 + delay).then(function () {
        var s = { matricula: password, usuario: usuario, perfil: perfil, demo: true, desde: Date.now() };
        write(s);
        return s;
      });
    }

    return wait(delay).then(firebase).then(function (fb) {
      var email = usuario + '@' + CFG.authEmailDomain;
      return fb.authMod.signInWithEmailAndPassword(fb.auth, email, password)
        .then(function (cred) { return cred.user.getIdTokenResult(true); })
        .then(function (tok) {
          var real = tok.claims.perfil, mat = tok.claims.matricula;
          if (!mat || !PERFIL[real]) {
            return fb.authMod.signOut(fb.auth).then(function () { throw new Error('Tu cuenta no está activa en el padrón de LAED. Escribe a la coordinación.'); });
          }
          if (real !== perfil) {
            return fb.authMod.signOut(fb.auth).then(function () {
              throw new Error('Tu cuenta está registrada como ' + PERFIL[real] + '. Elige esa opción para entrar.');
            });
          }
          fails = 0;
          var s = { matricula: mat, usuario: usuario, perfil: real, demo: false, desde: Date.now() };
          // ¿Debe crear su propia contraseña? (la coordinación lo marca al dar de alta la cuenta)
          return fb.fs.getDoc(fb.fs.doc(fb.db, 'claves', fb.auth.currentUser.uid)).then(function (d) {
            s.cambiarClave = !!(d.exists() && d.data().pendiente === true);
            if (!s.cambiarClave) write(s);
            return s;
          }, function () { write(s); return s; });
        })
        .catch(function (e) {
          fails++;
          var c = e && e.code;
          if (c === 'auth/too-many-requests') throw new Error('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.');
          if (c === 'auth/network-request-failed') throw new Error('Sin conexión. Revisa tu internet.');
          if (c && c.indexOf('auth/') === 0) throw new Error('Nombre o contraseña incorrectos.');
          throw e;
        });
    });
  }

  /* Primer ingreso: reemplaza la matrícula por una contraseña propia */
  function cambiarClave(s, nueva) {
    nueva = String(nueva || '');
    if (nueva.length < 8) return Promise.reject(new Error('Usa al menos 8 caracteres.'));
    if (nueva === s.matricula || nueva.indexOf(s.matricula) >= 0) return Promise.reject(new Error('Tu nueva contraseña no puede contener tu matrícula.'));
    if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(nueva) || !/\d/.test(nueva)) return Promise.reject(new Error('Combina letras y números.'));
    if (DEMO) { delete s.cambiarClave; write(s); return Promise.resolve(s); }
    return firebase().then(function (fb) {
      var u = fb.auth.currentUser;
      if (!u) throw new Error('Tu sesión expiró. Vuelve a entrar.');
      return fb.authMod.updatePassword(u, nueva).then(function () {
        return fb.fs.updateDoc(fb.fs.doc(fb.db, 'claves', u.uid), { pendiente: false, cambiada: fb.fs.serverTimestamp() });
      }).then(function () { delete s.cambiarClave; write(s); return s; });
    });
  }

  function signOut() {
    write(null);
    if (!DEMO && !CERRADO) firebase().then(function (fb) { fb && fb.authMod.signOut(fb.auth); });
  }
  function current() { return CERRADO ? null : read(); }

  /* En modo Firebase, confirma que la sesión guardada sigue viva. */
  function verify(s) {
    if (CERRADO) { write(null); return Promise.resolve(null); }
    if (DEMO || !s) return Promise.resolve(s);
    return firebase().then(function (fb) {
      return new Promise(function (res) {
        var off = fb.authMod.onAuthStateChanged(fb.auth, function (u) {
          off();
          if (!u || u.email !== s.usuario + '@' + CFG.authEmailDomain) { write(null); res(null); } else res(s);
        });
      });
    }).catch(function () { return null; });
  }

  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* Pantalla de acceso. opts: { titulo, tituloEn, texto, volver, perfilDefault, soloPerfil, opciones:[perfiles a mostrar], onReady(session) }
     Con 'opciones', solo esas cuentas pasan (p. ej. ['alumno','profesor']).
     titulo admite <span> para el acento; lo escribe el sitio, nunca el usuario. */
  function guard(opts) {
    opts = opts || {};
    document.documentElement.classList.add('laed-locked');
    verify(read()).then(function (s) {
      if (s && permitido(opts, s.perfil)) {
        abrir();
        opts.onReady && opts.onReady(s);
        return;
      }
      showGate(opts);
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
    [].forEach.call(document.body.children, function (e) { if (e !== g && !e.inert && !/^(SCRIPT|STYLE)$/.test(e.tagName)) { e.inert = true; e.setAttribute('data-laed-inerte', ''); } });
  }

  /* Aviso del modo cerrado, en el idioma de la página */
  function avisoCerrado(g, opts) {
    var E = (document.documentElement.lang || 'es').slice(0, 2) === 'en';
    g.innerHTML = '<div class="laed-gate-box" tabindex="-1">' +
      '<a class="laed-gate-back" href="' + esc(opts.volver || '../index.html') + '">' + (E ? '← Back to LAED' : '← Volver a LAED') + '</a>' +
      '<div class="laed-gate-eye">' + (E ? 'LAED Community · UDEM' : 'Comunidad LAED · UDEM') + '</div>' +
      '<h1 id="laed-gate-title" class="laed-gate-title">' + ((E && opts.tituloEn) || opts.titulo || 'Comunidad <span>LAED</span>') + '</h1>' +
      '<p class="laed-gate-text">' + (E ? 'This section requires an account. Access will open once LAED coordination sets up the accounts.' : 'Esta sección requiere una cuenta. El acceso se abrirá cuando la coordinación de LAED dé de alta las cuentas.') + '</p>' +
      '<p class="laed-gate-help">' + (E ? 'There is nothing to sign up for or fill in yet.' : 'Por ahora no necesitas registrarte ni enviar datos.') + '</p></div>';
  }

  function permitido(opts, perfil) {
    if (opts.soloPerfil) return perfil === opts.soloPerfil;
    if (opts.opciones) return opts.opciones.indexOf(perfil) >= 0;
    return true;
  }

  function showGate(opts) {
    var g = document.createElement('div');
    g.className = 'laed-gate';
    g.setAttribute('role', 'dialog');
    g.setAttribute('aria-modal', 'true');
    g.setAttribute('aria-labelledby', 'laed-gate-title');
    if (CERRADO) {
      avisoCerrado(g, opts);
      document.body.appendChild(g); cerrar(g);
      g.firstChild.focus();
      new MutationObserver(function () { avisoCerrado(g, opts); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
      return;
    }
    var opciones = (opts.opciones || ['alumno', 'egresado']).filter(function (o) { return PERFIL[o]; });
    var pd = opciones.indexOf(opts.perfilDefault) >= 0 ? opts.perfilDefault : opciones[0];
    g.innerHTML =
      '<form class="laed-gate-box" novalidate autocomplete="on">' +
        '<a class="laed-gate-back" href="' + esc(opts.volver || '../index.html') + '">← Volver a LAED</a>' +
        '<div class="laed-gate-eye">Comunidad LAED · UDEM</div>' +
        '<h1 id="laed-gate-title" class="laed-gate-title">' + (opts.titulo || 'Ingresa a <span>Comunidad LAED</span>') + '</h1>' +
        '<p class="laed-gate-text">' + esc(opts.texto || 'Este espacio es exclusivo para la comunidad LAED.') + '</p>' +
        '<fieldset class="laed-gate-seg' + (opciones.length === 1 ? ' uno' : '') + '"><legend>¿Cómo entras?</legend>' +
          opciones.map(function (o) { return '<label><input type="radio" name="perfil" value="' + o + '"' + (pd === o ? ' checked' : '') + '><span><b>' + OPC[o][0] + '</b><small>' + OPC[o][1] + '</small></span></label>'; }).join('') +
        '</fieldset>' +
        '<label class="laed-gate-field">Usuario: tu nombre completo<input id="laed-mat" name="usuario" autocomplete="username" autocapitalize="words" spellcheck="false" maxlength="80" placeholder="Ej. Regina Garza López" required></label>' +
        '<label class="laed-gate-field">Contraseña <small>(la primera vez, tu ' + (opciones.indexOf('profesor') >= 0 ? 'matrícula o nómina' : 'matrícula') + ' UDEM)</small><input id="laed-pass" name="password" type="password" autocomplete="current-password" minlength="5" maxlength="128" required></label>' +
        '<p class="laed-gate-err" role="alert"></p>' +
        '<button type="submit" class="laed-gate-btn">Entrar</button>' +
        '<p class="laed-gate-help">' + (DEMO
          ? 'Modo demostración: cualquier nombre y una matrícula de 5 a 8 dígitos entran. El acceso real se activa con Firebase.'
          : 'Tu cuenta la da de alta la coordinación de LAED. Si tu nombre no entra o olvidaste tu contraseña, escribe a la coordinación desde tu correo.') + '</p>' +
        '<p class="laed-gate-help">LAED nunca te pedirá tu contraseña por correo, WhatsApp ni redes sociales. Entra solo desde esta página.</p>' +
      '</form>';
    document.body.appendChild(g); cerrar(g);
    var form = g.querySelector('form'), mat = g.querySelector('#laed-mat'), pass = g.querySelector('#laed-pass'), err = g.querySelector('.laed-gate-err'), btn = g.querySelector('.laed-gate-btn');
    setTimeout(function () { var m = g.querySelector('#laed-mat'); m && m.focus(); }, 50);
    form.addEventListener('submit', onLogin);
    function onLogin(e) {
      e.preventDefault();
      err.textContent = ''; btn.disabled = true; btn.textContent = 'Entrando…';
      var perfil = (form.querySelector('input[name=perfil]:checked') || {}).value;
      signIn(mat.value, pass.value, perfil).then(function (s) {
        pass.value = '';
        if (s.cambiarClave) return pedirClave(s);
        if (!permitido(opts, s.perfil)) {
          err.textContent = 'Esta sección es solo para ' + (opts.soloPerfil ? PERFIL[opts.soloPerfil] : (opts.opciones || []).map(function (o) { return PERFIL[o]; }).join(' o ')) + '.';
          btn.disabled = false; btn.textContent = 'Entrar';
          return;
        }
        entrar(s);
      }).catch(function (ex) {
        err.textContent = ex.message; btn.disabled = false; btn.textContent = 'Entrar';
      });
    }
    function entrar(s) {
      g.remove();
      abrir();
      opts.onReady && opts.onReady(s);
    }
    /* Paso obligatorio del primer ingreso: crear contraseña propia */
    function pedirClave(s) {
      form.removeEventListener('submit', onLogin);
      form.innerHTML =
        '<div class="laed-gate-eye">Primer ingreso</div>' +
        '<h1 id="laed-gate-title" class="laed-gate-title">Crea tu <span>contraseña</span></h1>' +
        '<p class="laed-gate-text">Entraste con tu matrícula. Para proteger tu cuenta, elige una contraseña propia: al menos 8 caracteres, con letras y números, sin tu matrícula.</p>' +
        '<input type="text" name="usuario" autocomplete="username" value="' + esc(s.usuario) + '" hidden>' +
        '<label class="laed-gate-field">Nueva contraseña<input id="laed-n1" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>' +
        '<label class="laed-gate-field">Confírmala<input id="laed-n2" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>' +
        '<p class="laed-gate-err" role="alert"></p>' +
        '<button type="submit" class="laed-gate-btn">Guardar y entrar</button>';
      var n1 = form.querySelector('#laed-n1'), n2 = form.querySelector('#laed-n2'), e2 = form.querySelector('.laed-gate-err'), b2 = form.querySelector('.laed-gate-btn');
      setTimeout(function () { n1.focus(); }, 50);
      form.onsubmit = function (ev) {
        ev.preventDefault();
        e2.textContent = '';
        if (n1.value !== n2.value) { e2.textContent = 'Las contraseñas no coinciden.'; return; }
        b2.disabled = true; b2.textContent = 'Guardando…';
        cambiarClave(s, n1.value).then(function (s2) { n1.value = n2.value = ''; entrar(s2); })
          .catch(function (x) { e2.textContent = x.message; b2.disabled = false; b2.textContent = 'Guardar y entrar'; });
      };
    }
  }

  global.LAEDAuth = { signIn: signIn, cambiarClave: cambiarClave, usuarioDe: usuarioDe, signOut: signOut, current: current, guard: guard, firebase: firebase, demo: DEMO, cerrado: CERRADO, perfiles: PERFIL };
})(window);
