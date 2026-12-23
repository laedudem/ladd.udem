/* ─────────────────────────────────────────────────────────────
   LAED · FORMULARIO "ACTUALIZA TUS DATOS"  (actualiza/actualiza.js)

   Capas de protección (de afuera hacia adentro):
   1. Acceso solo con cuenta del padrón LAED (laed-auth.js).
   2. Validación en el navegador (este archivo): formato, longitudes,
      sin enlaces en campos de texto, correo no desechable, portafolio
      solo https sin acortadores ni direcciones IP.
   3. Anti-bots: campo trampa invisible, tiempo mínimo de llenado,
      un envío por minuto y App Check (reCAPTCHA Enterprise).
   4. Reglas de Firestore (firebase/firestore.rules): repiten las
      validaciones en el servidor; cada quien solo escribe su propio
      registro y el perfil sale del token firmado, no del formulario.
   5. Cloud Function (firebase/functions): revisa de nuevo, marca
      registros sospechosos y envía el aviso por correo, con los
      enlaces desactivados para evitar phishing.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var DISCIPLINAS = ['Modelado 3D', 'Texturizado y materiales', 'Iluminación 3D', 'Animación 3D', 'Arte conceptual', 'Animación 2D', 'Storyboard', 'Game Art / 3D videojuegos', 'Unreal Engine', 'Rigging', 'Character FX', 'FX / VFX'];
  var DESECHABLES = ['mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com', 'dispostable.com', 'maildrop.cc', 'throwawaymail.com', 'fakeinbox.com', 'mintemail.com', 'emailondeck.com', 'mohmal.com', 'tempail.com', 'moakt.com'];
  var ACORTADORES = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 'tiny.cc', 'rb.gy', 'buff.ly'];
  var MIN_MS = 4000;          // menos de 4 s llenando = bot
  var ESPERA_MS = 60000;      // un envío por minuto (las reglas lo exigen también)
  var NOMBRE_RE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,80}$/;
  var TEXTO_RE = /^[^<>{}\\]{0,80}$/;
  var CORREO_RE = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
  var LINK_RE = /(https?:|www\.|@|\.com\b|\.net\b|\.ru\b)/i;

  var session = null, t0 = 0, existente = null;
  var form = $('f'), msg = $('msg'), btn = $('enviar');

  /* Chips de disciplinas */
  $('disciplinas').innerHTML = DISCIPLINAS.map(function (d, i) {
    return '<label><input type="checkbox" name="disciplinas" value="' + i + '"><span></span></label>';
  }).join('');
  Array.prototype.forEach.call($('disciplinas').querySelectorAll('span'), function (s, i) { s.textContent = DISCIPLINAS[i]; });
  $('disciplinas').addEventListener('change', function (e) {
    var on = this.querySelectorAll('input:checked');
    if (on.length > 5) { e.target.checked = false; setErr('disciplinas', 'Elige hasta 5.'); }
    else setErr('disciplinas', '');
  });
  $('generacion').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); });

  function setErr(id, text) {
    var el = id === 'disciplinas' || id === 'consentimiento' ? $('e-' + id) : $(id).parentNode.querySelector('.e');
    if (el) el.textContent = text || '';
    var fld = $(id) && $(id).closest('.fld');
    if (fld) fld.classList.toggle('bad', !!text);
  }
  function show(text, isErr) { msg.textContent = text; msg.classList.toggle('err', !!isErr); }
  function val(id) { return String($(id).value || '').normalize('NFC').trim().replace(/\s+/g, ' '); }

  function textoLimpio(id, req, max) {
    var v = val(id);
    if (!v) return req ? 'Campo obligatorio.' : null;
    if (v.length > max) return 'Máximo ' + max + ' caracteres.';
    if (!TEXTO_RE.test(v) || LINK_RE.test(v)) return 'No incluyas enlaces, correos ni símbolos especiales.';
    if (/(.)\1{4,}/.test(v)) return 'Revisa este campo.';
    return null;
  }

  function validarURL(v) {
    if (!v) return null;
    var u;
    try { u = new URL(v); } catch (e) { return 'Escribe el enlace completo, empezando con https://'; }
    if (u.protocol !== 'https:') return 'El enlace debe empezar con https://';
    if (u.username || u.password) return 'El enlace no puede incluir usuario o contraseña.';
    var h = u.hostname.toLowerCase();
    if (/^[\d.]+$/.test(h) || h.indexOf(':') >= 0 || h.indexOf('.') < 0) return 'Usa el dominio del sitio, no una dirección IP.';
    if (ACORTADORES.indexOf(h.replace(/^www\./, '')) >= 0) return 'Usa el enlace directo, sin acortadores.';
    if (v.length > 200) return 'Máximo 200 caracteres.';
    return null;
  }

  function validar() {
    var e = {}, p = session.perfil;
    var nombre = val('nombre');
    if (!nombre) e.nombre = 'Escribe tu nombre completo.';
    else if (!NOMBRE_RE.test(nombre) || /(.)\1{3,}/.test(nombre) || nombre.split(' ').length < 2) e.nombre = 'Escribe nombre y apellido, solo con letras.';

    var correo = val('correo').toLowerCase();
    var dom = correo.split('@')[1] || '';
    if (!CORREO_RE.test(correo) || correo.length > 120) e.correo = 'Escribe un correo válido.';
    else if (DESECHABLES.indexOf(dom) >= 0) e.correo = 'Usa un correo personal permanente, no uno temporal.';

    var tel = val('telefono').replace(/[\s().-]/g, '');
    if (tel && !/^\+?[0-9]{10,15}$/.test(tel)) e.telefono = 'Escribe 10 a 15 dígitos, con lada.';

    var c = textoLimpio('ciudad', false, 80); if (c) e.ciudad = c;

    var semestre = null, generacion = null, estudio = '', puesto = '';
    if (p === 'alumno') {
      semestre = parseInt($('semestre').value, 10);
      if (!(semestre >= 1 && semestre <= 10)) e.semestre = 'Elige tu semestre.';
    } else {
      generacion = parseInt(val('generacion'), 10);
      var y = new Date().getFullYear();
      if (!(generacion >= 1990 && generacion <= y)) e.generacion = 'Escribe un año entre 1990 y ' + y + '.';
      var se = textoLimpio('estudio', false, 80); if (se) e.estudio = se; else estudio = val('estudio');
      var sp = textoLimpio('puesto', false, 80); if (sp) e.puesto = sp; else puesto = val('puesto');
    }

    var portafolio = val('portafolio');
    var su = validarURL(portafolio); if (su) e.portafolio = su;

    var disc = Array.prototype.map.call($('disciplinas').querySelectorAll('input:checked'), function (i) { return DISCIPLINAS[+i.value]; });
    if (disc.length > 5) e.disciplinas = 'Elige hasta 5.';

    if (!$('consentimiento').checked) e.consentimiento = 'Necesitamos tu autorización para guardar tus datos.';

    var data = {
      matricula: session.matricula,
      perfil: p,
      nombre: nombre,
      correo: correo,
      telefono: tel,
      ciudad: val('ciudad'),
      disciplinas: disc,
      portafolio: portafolio,
      alertas: $('alertas').checked,
      consentimiento: true,
      origen: 'web'
    };
    if (p === 'alumno') data.semestre = semestre; else { data.generacion = generacion; data.estudio = estudio; data.puesto = puesto; }
    return { errores: e, data: data };
  }

  function rellenar(d) {
    ['nombre', 'correo', 'telefono', 'ciudad', 'estudio', 'puesto', 'portafolio'].forEach(function (k) { if (d[k] != null && $(k)) $(k).value = d[k]; });
    if (d.semestre) $('semestre').value = String(d.semestre);
    if (d.generacion) $('generacion').value = String(d.generacion);
    $('alertas').checked = d.alertas !== false;
    $('consentimiento').checked = !!d.consentimiento;
    (d.disciplinas || []).forEach(function (n) {
      var i = DISCIPLINAS.indexOf(n);
      if (i >= 0) $('disciplinas').querySelector('input[value="' + i + '"]').checked = true;
    });
  }

  function ultimoEnvio() { try { return +sessionStorage.getItem('laed-ultimo-envio') || 0; } catch (e) { return 0; } }
  function marcarEnvio() { try { sessionStorage.setItem('laed-ultimo-envio', String(Date.now())); } catch (e) {} }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    show('');
    // 1) Trampa anti-bots: se responde como si todo saliera bien, sin guardar nada.
    if ($('sitio_web').value) { show('Gracias. Tus datos quedaron registrados.'); form.reset(); return; }
    // 2) Llenado demasiado rápido.
    if (Date.now() - t0 < MIN_MS) { show('Revisa tus datos y vuelve a enviar.', true); return; }
    // 3) Un envío por minuto.
    var falta = ESPERA_MS - (Date.now() - ultimoEnvio());
    if (falta > 0) { show('Espera ' + Math.ceil(falta / 1000) + ' segundos antes de volver a guardar.', true); return; }

    var r = validar();
    ['nombre', 'correo', 'telefono', 'ciudad', 'semestre', 'generacion', 'estudio', 'puesto', 'portafolio', 'disciplinas', 'consentimiento'].forEach(function (k) { setErr(k, r.errores[k]); });
    var primero = Object.keys(r.errores)[0];
    if (primero) {
      show('Revisa los campos marcados.', true);
      var el = $(primero) || $('e-' + primero);
      el && el.focus && el.focus();
      return;
    }

    btn.disabled = true; btn.textContent = 'Guardando…';
    guardar(r.data).then(function (nuevo) {
      marcarEnvio();
      show(LAEDAuth.demo
        ? 'Modo demostración: tus datos pasaron todas las validaciones, pero no se guardaron porque la base de datos aún no está conectada.'
        : (nuevo ? 'Listo. Tus datos quedaron registrados en la comunidad LAED.' : 'Listo. Actualizamos tus datos.'));
    }).catch(function (e) {
      var c = e && e.code;
      show(c === 'permission-denied'
        ? 'No pudimos guardar: revisa los datos o espera un minuto si acabas de actualizar.'
        : 'No pudimos guardar en este momento. Inténtalo más tarde.', true);
    }).then(function () { btn.disabled = false; btn.textContent = 'Guardar mis datos'; });
  });

  function guardar(data) {
    if (LAEDAuth.demo) {
      $('demo-box').hidden = false;
      $('demo-out').textContent = JSON.stringify(data, null, 2);
      return new Promise(function (r) { setTimeout(function () { r(!existente); }, 500); });
    }
    return LAEDAuth.firebase().then(function (fb) {
      var fs = fb.fs, ref = fs.doc(fb.db, 'registros', data.matricula);
      data.actualizado = fs.serverTimestamp();
      if (existente) return fs.updateDoc(ref, data).then(function () { return false; });
      data.creado = fs.serverTimestamp();
      return fs.setDoc(ref, data).then(function () { existente = true; return true; });
    });
  }

  function init(s) {
    session = s;
    document.body.classList.add(s.perfil === 'alumno' ? 'p-alumno' : 'p-egresado');
    $('matricula').value = s.matricula;
    $('perfil').value = LAEDAuth.perfiles[s.perfil];
    $('who').textContent = 'Matrícula ' + s.matricula + ' · ' + LAEDAuth.perfiles[s.perfil];
    t0 = Date.now();
    if (!LAEDAuth.demo) {
      LAEDAuth.firebase().then(function (fb) {
        return fb.fs.getDoc(fb.fs.doc(fb.db, 'registros', s.matricula));
      }).then(function (snap) {
        if (snap.exists()) { existente = true; rellenar(snap.data()); }
      }).catch(function () {});
    }
  }

  $('out').addEventListener('click', function () { LAEDAuth.signOut(); location.reload(); });
  LAEDAuth.guard({
    titulo: 'Actualiza <span>tus datos</span>',
    texto: 'Exclusivo para ExLAED. Ingresa con tu nombre y tu matrícula UDEM para ver y actualizar tu registro. Los datos de alumnos actuales los administra la universidad en sus registros internos.',
    perfilDefault: 'egresado',
    soloPerfil: 'egresado',
    opciones: ['egresado'],
    onReady: init
  });
})();
