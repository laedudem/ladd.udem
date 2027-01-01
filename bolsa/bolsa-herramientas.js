/* ─────────────────────────────────────────────────────────────
   LAED · BOLSA DE TRABAJO · HERRAMIENTAS PERSONALES  (bolsa-herramientas.js)

   1. Mis postulaciones: bitácora privada (estado, fecha, notas, historial).
      Las tarjetas de vacantes muestran si ya la registraste.
   2. Cover letter: plantilla fija (no se modifica nunca) → copia editable
      de cada persona → vista previa → PDF → versiones guardadas en su cuenta.
   Datos: LAEDPersonal (bolsa-personal.js). Todo texto se pinta con textContent.
   ───────────────────────────────────────────────────────────── */
(function (global) {
  var P = global.LAEDPersonal, $ = function (id) { return document.getElementById(id); };
  var ESTADOS = P.postulaciones.ESTADOS, NOMBRE_ESTADO = {};
  ESTADOS.forEach(function (e) { NOMBRE_ESTADO[e[0]] = e[1]; });
  var mias = new Map();          // id → postulación
  var vacantes = new Map();      // id de la bolsa → vacante
  var sesion = null, listo = false;

  function el(tag, attrs, hijos) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'texto') e.textContent = attrs[k];
      else if (k === 'clase') e.className = attrs[k];
      else if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    });
    (hijos || []).forEach(function (h) { if (h) e.append(h); });
    return e;
  }
  function aviso(id, texto, tipo) { var a = $(id); if (!a) return; a.textContent = texto || ''; a.dataset.tipo = tipo || 'info'; }
  function fechaCorta(iso) {
    if (!iso) return '';
    var p = iso.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function selectEstados(valor, etiqueta) {
    var s = el('select', { 'aria-label': etiqueta || 'Estado del proceso' });
    ESTADOS.forEach(function (e) { var o = el('option', { value: e[0], texto: e[1] }); if (e[0] === valor) o.selected = true; s.append(o); });
    return s;
  }

  /* ═══════════════ 1. MIS POSTULACIONES ═══════════════ */
  /* Mensaje según el error de Firestore, para saber si falta permiso o conexión */
  function motivo(err) {
    var c = err && err.code ? String(err.code).replace(/^firestore\//, '') : '';
    if (c === 'permission-denied') return 'Sin permiso para guardar: avisa a la coordinación';
    if (c === 'unavailable' || c === 'deadline-exceeded') return 'Sin conexión: inténtalo de nuevo';
    return 'No se pudo registrar' + (c ? ' (' + c + ')' : '');
  }
  function idVacante(v) { return P.idDe({ vacanteId: v.id }); }

  function cargarPostulaciones() {
    aviso('mp-estado', 'Cargando tu seguimiento…');
    return P.postulaciones.listar().then(function (lista) {
      mias = new Map(lista.map(function (x) { return [x.id, x]; }));
      aviso('mp-estado', '');
      pintarPostulaciones(); decorarTarjetas();
    }, function () { aviso('mp-estado', 'No se pudo cargar tu seguimiento. Recarga la página para intentarlo de nuevo.', 'error'); });
  }

  function pintarPostulaciones() {
    var filtro = $('mp-filtro').value, lista = Array.from(mias.values());
    // Resumen por estado
    $('mp-resumen').replaceChildren.apply($('mp-resumen'), ESTADOS.map(function (e) {
      var n = lista.filter(function (x) { return x.estado === e[0]; }).length;
      return el('div', { clase: 'mp-n' + (n ? '' : ' cero') }, [el('b', { texto: String(n) }), el('span', { texto: e[1] })]);
    }));
    lista = lista.filter(function (x) { return !filtro || x.estado === filtro; })
      .sort(function (a, b) { return String(b.fechaAplicacion || '9999').localeCompare(String(a.fechaAplicacion || '9999')) || String(a.empresa).localeCompare(String(b.empresa)); });
    var ul = $('mp-lista');
    if (!mias.size) { ul.replaceChildren(el('li', { clase: 'empty', texto: 'Aún no das seguimiento a ninguna vacante. Usa «Dar seguimiento» en la tarjeta de una vacante o registra arriba una que hayas encontrado en otro lado.' })); return; }
    if (!lista.length) { ul.replaceChildren(el('li', { clase: 'empty', texto: 'Ninguna de tus postulaciones está en ese estado.' })); return; }
    ul.replaceChildren.apply(ul, lista.map(tarjetaPostulacion));
  }

  function tarjetaPostulacion(x) {
    var estado = selectEstados(x.estado), fecha = el('input', { type: 'date', value: x.fechaAplicacion || '', 'aria-label': 'Fecha en que aplicaste' });
    var notas = el('textarea', { rows: '3', maxlength: '2000', 'aria-label': 'Notas', placeholder: 'Reclutador, art test, fechas de entrevista…' });
    notas.value = x.notas || '';
    var msg = el('p', { clase: 'mp-msg', role: 'status' });
    var guardar = el('button', { type: 'button', clase: 'btn', texto: 'Guardar' });
    var borrar = el('button', { type: 'button', clase: 'btn sec', texto: 'Dejar de seguir' });
    guardar.addEventListener('click', function () {
      guardar.disabled = true; msg.textContent = 'Guardando…';
      P.postulaciones.actualizar(x, { estado: estado.value, fechaAplicacion: fecha.value, notas: notas.value }).then(function () {
        return cargarPostulaciones();
      }).catch(function () { msg.textContent = 'No se guardó. Revisa tu conexión e inténtalo de nuevo.'; guardar.disabled = false; });
    });
    borrar.addEventListener('click', function () {
      if (!confirm('¿Dejar de seguir «' + x.vacante + '»? Se borran también sus notas y su historial.')) return;
      P.postulaciones.borrar(x.id).then(cargarPostulaciones, function () { msg.textContent = 'No se pudo borrar. Inténtalo de nuevo.'; });
    });
    var hist = el('details', { clase: 'mp-hist' }, [el('summary', { texto: 'Historial (' + (x.historial || []).length + ')' }),
      el('ol', {}, (x.historial || []).map(function (h) { return el('li', { texto: fechaCorta(h.fecha) + ' · ' + (NOMBRE_ESTADO[h.estado] || h.estado) }); }))]);
    var titulo = el('div', {}, [el('div', { clase: 'studio', texto: x.empresa }), el('h3', { texto: x.vacante })]);
    var cab = el('div', { clase: 'top' }, [titulo, el('span', { clase: 'st mp-' + x.estado, texto: NOMBRE_ESTADO[x.estado] || x.estado })]);
    var enlace = x.url ? el('a', { href: x.url, target: '_blank', rel: 'noopener', texto: 'Abrir la vacante' }) : null;
    return el('li', { clase: 'job mp-item' }, [cab, enlace,
      el('div', { clase: 'mp-campos' }, [el('label', {}, ['Estado', estado]), el('label', {}, ['Fecha en que aplicaste', fecha])]),
      el('label', { clase: 'mp-notas' }, ['Notas', notas]),
      el('div', { clase: 'act' }, [guardar, borrar]), msg, hist]);
  }

  function registrar(v, estado) {
    return P.postulaciones.crear({ vacante: v.puesto, empresa: v.estudio, url: v.url, vacanteId: v.id, estado: estado || 'por_aplicar' });
  }

  /* Formulario de postulación manual (vacantes que no están en la bolsa) */
  function iniciarManual() {
    $('mp-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.currentTarget, url = f.url.value.trim();
      if (url && !/^https:\/\//.test(url)) { aviso('mp-form-aviso', 'El enlace debe empezar con https://', 'error'); return; }
      P.postulaciones.crear({ vacante: f.vacante.value.trim(), empresa: f.empresa.value.trim(), url: url, fechaAplicacion: f.fecha.value, estado: f.estado.value, notas: f.notas.value })
        .then(function (r) {
          if (r.existe) { aviso('mp-form-aviso', 'Ya das seguimiento a esa vacante: búscala abajo para actualizar su estado.', 'error'); return; }
          f.reset(); aviso('mp-form-aviso', 'Vacante registrada.', 'ok'); cargarPostulaciones();
        }, function (err) { console.warn('Seguimiento no guardado:', err && (err.code || err.message)); aviso('mp-form-aviso', err && err.code ? motivo(err) + '.' : (err && err.message) || 'No se pudo registrar.', 'error'); });
    });
    var sel = $('mp-form').estado;
    ESTADOS.forEach(function (e) { sel.append(el('option', { value: e[0], texto: e[1] })); });
    sel.value = 'aplicado';
    var filtro = $('mp-filtro');
    ESTADOS.forEach(function (e) { filtro.append(el('option', { value: e[0], texto: e[1] })); });
    filtro.addEventListener('change', pintarPostulaciones);
  }

  /* Marca en cada tarjeta de vacante si ya está en la bitácora y deja cambiar su estado ahí mismo */
  function decorarTarjetas() {
    if (!listo) return;
    document.querySelectorAll('#list [data-vid]').forEach(function (caja) {
      var v = vacantes.get(caja.dataset.vid); if (!v) return;
      var x = mias.get(idVacante(v)), art = caja.closest('.job');
      if (art) art.classList.toggle('mia', Boolean(x));
      if (!x) {
        var b = el('button', { type: 'button', clase: 'mini', texto: '+ Dar seguimiento' });
        b.addEventListener('click', function () {
          b.disabled = true;
          registrar(v).then(function (r) { if (r.existe) b.textContent = 'Ya le das seguimiento'; return cargarPostulaciones(); }, function (err) { console.warn('Seguimiento no guardado:', err && (err.code || err.message)); b.disabled = false; b.textContent = motivo(err); });
        });
        caja.replaceChildren(b);
        return;
      }
      var s = selectEstados(x.estado, 'Tu estado en esta vacante');
      s.addEventListener('change', function () { s.disabled = true; P.postulaciones.actualizar(x, { estado: s.value }).then(cargarPostulaciones, function () { s.disabled = false; }); });
      caja.replaceChildren(el('span', { clase: 'mia-tag', texto: '✓ En seguimiento' }), el('label', { clase: 'mia-estado' }, ['Tu estado', s]),
        el('a', { href: '#mis-postulaciones', texto: 'Ir al seguimiento' }));
    });
    document.querySelectorAll('#list [data-carta]').forEach(function (b) {
      if (b.dataset.listo) return; b.dataset.listo = '1';
      b.addEventListener('click', function () { var v = vacantes.get(b.dataset.carta); if (v) prepararCarta(v); });
    });
  }

  /* ═══════════════ 2. COVER LETTER ═══════════════ */
  /* Plantillas fijas: cada persona trabaja sobre una copia en su editor; estas nunca cambian.
     Estructura basada en lo que piden los estudios (ver la Guía): una página, dos o tres párrafos,
     dirigida al estudio y al puesto, con el enlace al reel y la contribución exacta en cada proyecto. */
  /* «a» o «an» según cómo suena la disciplina: an FX artist, a VFX artist, an environment artist */
  function articulo(d) {
    var p = String(d || '').trim().split(/\s+/)[0] || '';
    if (!p) return 'a ';
    if (/^[A-Z0-9]{2,}$/.test(p)) return /^[AEFHILMNORSX]/.test(p) ? 'an ' : 'a ';
    return /^[aeiou]/i.test(p) ? 'an ' : 'a ';
  }
  var FALTA = { en: function (t) { return '[' + t + ']'; }, es: function (t) { return '[' + t + ']'; } };
  var PLANTILLAS = Object.freeze({
    en: function (c, hoy) {
      var f = FALTA.en;
      return [
        c.nombre || f('Your full name'),
        [c.ciudad, c.correo].filter(Boolean).join(' · ') || f('City, country · email'),
        'Reel / portfolio: ' + (c.reel || f('link to your reel or portfolio')) + (c.clave ? ' (password: ' + c.clave + ')' : ''),
        c.linkedin || '',
        '',
        hoy,
        '',
        'Dear ' + (c.destinatario || (c.estudio ? c.estudio + ' Recruiting Team' : f('name of the recruiter or "Studio Recruiting Team"'))) + ',',
        '',
        'I am applying for the ' + (c.puesto || f('position title')) + ' position at ' + (c.estudio || f('studio')) + (c.fuente ? ', which I found on ' + c.fuente : '') + '. ' +
          (c.porque || f('One or two sentences on a specific project, style or pipeline of this studio that you know and why it connects with your work.')),
        '',
        'I am ' + articulo(c.disciplina) + (c.disciplina || f('discipline, e.g. FX artist')) + ' and a graduate of the Bachelor in Animation and Digital Effects (LAED) at Universidad de Monterrey. ' +
          (c.experiencia || f('Your most relevant projects for this role and exactly what you did in each one.')) +
          (c.software ? ' I work in ' + c.software + '.' : '') + (c.logro ? ' ' + c.logro : ''),
        '',
        'My reel' + (c.breakdown ? ' and shot breakdown' : '') + ' at ' + (c.reel || f('link')) + ' show' + (c.breakdown ? '' : 's') + ' this work in detail. ' +
          (c.elegibilidad || f('Where you are based and your work eligibility: e.g. remote from Mexico, or the visa you would need.')) + ' ' +
          (c.disponibilidad || f('When you can start.')),
        '',
        'Thank you for reviewing my reel. I would be glad to talk about the ' + (c.puesto || f('position title')) + ' role and to complete an art test if your process includes one.',
        '',
        'Sincerely,',
        c.nombre || f('Your full name')
      ].join('\n').replace(/\n{3,}/g, '\n\n');
    },
    es: function (c, hoy) {
      var f = FALTA.es;
      return [
        c.nombre || f('Tu nombre completo'),
        [c.ciudad, c.correo].filter(Boolean).join(' · ') || f('Ciudad, país · correo'),
        'Reel / portafolio: ' + (c.reel || f('enlace a tu reel o portafolio')) + (c.clave ? ' (contraseña: ' + c.clave + ')' : ''),
        c.linkedin || '',
        '',
        hoy,
        '',
        (c.destinatario ? 'Estimado(a) ' + c.destinatario : 'Estimado equipo de reclutamiento de ' + (c.estudio || f('estudio'))) + ':',
        '',
        'Me postulo para el puesto de ' + (c.puesto || f('puesto')) + ' en ' + (c.estudio || f('estudio')) + (c.fuente ? ', que encontré en ' + c.fuente : '') + '. ' +
          (c.porque || f('Una o dos frases sobre un proyecto, estilo o pipeline concreto del estudio que conoces y por qué se relaciona con tu trabajo.')),
        '',
        'Soy ' + (c.disciplina || f('disciplina, por ejemplo artista de FX')) + ' y egresado(a) de la Licenciatura en Animación y Efectos Digitales (LAED) de la Universidad de Monterrey. ' +
          (c.experiencia || f('Tus proyectos más relevantes para el puesto y qué hiciste exactamente en cada uno.')) +
          (c.software ? ' Trabajo con ' + c.software + '.' : '') + (c.logro ? ' ' + c.logro : ''),
        '',
        'Mi reel' + (c.breakdown ? ' y su desglose de tomas (shot breakdown)' : '') + ', en ' + (c.reel || f('enlace')) + ', ' + (c.breakdown ? 'muestran' : 'muestra') + ' este trabajo en detalle. ' +
          (c.elegibilidad || f('Dónde vives y si puedes trabajar para ellos: por ejemplo, remoto desde México o la visa que necesitarías.')) + ' ' +
          (c.disponibilidad || f('Cuándo puedes empezar.')),
        '',
        'Gracias por revisar mi reel. Me dará gusto conversar sobre el puesto de ' + (c.puesto || f('puesto')) + ' y presentar una prueba técnica si su proceso la incluye.',
        '',
        'Atentamente,',
        c.nombre || f('Tu nombre completo')
      ].join('\n').replace(/\n{3,}/g, '\n\n');
    }
  });
  var CAMPOS = ['idioma', 'nombre', 'correo', 'ciudad', 'reel', 'clave', 'linkedin', 'estudio', 'puesto', 'destinatario', 'fuente', 'porque',
    'disciplina', 'experiencia', 'software', 'logro', 'elegibilidad', 'disponibilidad', 'breakdown'];
  var versionActual = null, editado = false;

  function leerCampos() {
    var f = $('cl-form'), c = {};
    CAMPOS.forEach(function (k) { var i = f.elements[k]; if (!i) return; c[k] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
    return c;
  }
  function ponerCampos(c) {
    var f = $('cl-form');
    CAMPOS.forEach(function (k) { var i = f.elements[k]; if (!i || c[k] === undefined) return; if (i.type === 'checkbox') i.checked = Boolean(c[k]); else i.value = c[k]; });
  }
  function fechaHoy(idioma) {
    return new Date().toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function generar() {
    var c = leerCampos();
    $('cl-texto').value = PLANTILLAS[c.idioma === 'es' ? 'es' : 'en'](c, fechaHoy(c.idioma));
    editado = false; vista();
  }
  function vista() {
    var t = $('cl-texto').value;
    $('cl-vista').textContent = t;
    var palabras = (t.match(/\S+/g) || []).length, faltan = (t.match(/\[[^\]]+\]/g) || []).length;
    $('cl-cuenta').textContent = palabras + ' palabras' + (faltan ? ' · faltan ' + faltan + ' dato(s) entre [corchetes]' : ' · lista para revisar');
  }
  function prepararCarta(v) {
    var f = $('cl-form');
    f.elements.estudio.value = v.estudio || '';
    f.elements.puesto.value = v.puesto || '';
    f.elements.fuente.value = v.oficial ? 'your careers page' : '';
    versionActual = null; aviso('cl-aviso', 'Carta para ' + v.estudio + ' · ' + v.puesto + '. Completa tus datos y reescribe lo que haga falta.', 'ok');
    generar();
    $('cover-letter').scrollIntoView({ behavior: 'smooth' });
  }

  function cargarVersiones() {
    return P.cartas.listar().then(function (lista) {
      lista.sort(function (a, b) { return (b.actualizado && b.actualizado.toMillis ? b.actualizado.toMillis() : +b.actualizado || 0) - (a.actualizado && a.actualizado.toMillis ? a.actualizado.toMillis() : +a.actualizado || 0); });
      var ul = $('cl-versiones');
      if (!lista.length) { ul.replaceChildren(el('li', { clase: 'cl-vacio', texto: 'Todavía no guardas ninguna versión.' })); return; }
      ul.replaceChildren.apply(ul, lista.map(function (x) {
        var abrir = el('button', { type: 'button', clase: 'mini', texto: 'Abrir' }), quitar = el('button', { type: 'button', clase: 'mini sec', texto: 'Borrar' });
        abrir.addEventListener('click', function () {
          var c = {}; try { c = JSON.parse(x.campos || '{}'); } catch (e) {}
          ponerCampos(c); $('cl-texto').value = x.contenido; versionActual = x.id; editado = true; vista();
          aviso('cl-aviso', 'Abriste «' + x.titulo + '». «Guardar versión» la actualiza; «Guardar como otra» conserva esta y crea una nueva.', 'ok');
        });
        quitar.addEventListener('click', function () {
          if (!confirm('¿Borrar la versión «' + x.titulo + '»? No se puede recuperar.')) return;
          P.cartas.borrar(x.id).then(function () { if (versionActual === x.id) versionActual = null; cargarVersiones(); });
        });
        return el('li', {}, [el('span', { texto: x.titulo }), el('span', { clase: 'cl-acc' }, [abrir, quitar])]);
      }));
    }, function () { aviso('cl-aviso', 'No se pudieron cargar tus versiones guardadas.', 'error'); });
  }
  function guardar(nueva) {
    var c = leerCampos(), titulo = [c.estudio, c.puesto].filter(Boolean).join(' · ') || 'Cover letter';
    titulo += ' · ' + new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    aviso('cl-aviso', 'Guardando en tu cuenta…');
    return P.cartas.guardar({ titulo: titulo, contenido: $('cl-texto').value, campos: c, estudio: c.estudio, puesto: c.puesto }, nueva ? null : versionActual)
      .then(function (id) { versionActual = id; aviso('cl-aviso', 'Versión guardada.', 'ok'); return cargarVersiones(); },
        function (e) { aviso('cl-aviso', (e && e.message) || 'No se guardó. Revisa tu conexión e inténtalo de nuevo.', 'error'); });
  }

  /* PDF en tamaño carta, márgenes de 1 pulgada, Helvetica 11 pt. jsPDF se carga solo al descargar. */
  var jspdf = null;
  function cargarJsPDF() {
    if (global.jspdf) return Promise.resolve(global.jspdf);
    if (jspdf) return jspdf;
    jspdf = new Promise(function (ok, mal) {
      var s = document.createElement('script');
      s.src = '../codigo/vendor/jspdf/jspdf.umd.min.js';
      s.onload = function () { ok(global.jspdf); }; s.onerror = function () { jspdf = null; mal(new Error('No se pudo cargar el generador de PDF.')); };
      document.head.append(s);
    });
    return jspdf;
  }
  function descargarPDF() {
    var texto = $('cl-texto').value.trim();
    if (!texto) { aviso('cl-aviso', 'Escribe tu carta antes de descargarla.', 'error'); return; }
    if (/\[[^\]]+\]/.test(texto) && !confirm('Tu carta todavía tiene datos entre [corchetes] sin completar. ¿Descargarla así de todos modos?')) return;
    aviso('cl-aviso', 'Preparando el PDF…');
    cargarJsPDF().then(function (m) {
      var doc = new m.jsPDF({ unit: 'pt', format: 'letter' }), margen = 72, ancho = doc.internal.pageSize.getWidth() - margen * 2,
        alto = doc.internal.pageSize.getHeight(), y = margen, lineas = texto.split('\n');
      doc.setProperties({ title: 'Cover letter', creator: 'Comunidad LAED' });
      lineas.forEach(function (linea, i) {
        var tam = i === 0 ? 14 : 11, estilo = i === 0 ? 'bold' : 'normal';
        doc.setFont('helvetica', estilo); doc.setFontSize(tam);
        var partes = linea ? doc.splitTextToSize(linea, ancho) : [''];
        partes.forEach(function (p) {
          var paso = linea ? tam * 1.45 : 8;
          if (y + paso > alto - margen) { doc.addPage(); y = margen; }
          if (p) doc.text(p, margen, y + tam);
          y += paso;
        });
      });
      var c = leerCampos(), nombre = ['Cover letter', c.estudio, c.puesto].filter(Boolean).join(' - ').replace(/[^\p{L}\p{N} ._-]+/gu, '').slice(0, 90);
      doc.save(nombre + '.pdf');
      aviso('cl-aviso', 'PDF listo: revisa tu carpeta de descargas.', 'ok');
    }).catch(function (e) { aviso('cl-aviso', e.message, 'error'); });
  }

  function iniciarCarta() {
    var f = $('cl-form');
    f.addEventListener('input', function () { if (!editado) generar(); });
    f.addEventListener('submit', function (e) { e.preventDefault(); });
    $('cl-texto').addEventListener('input', function () { editado = true; vista(); });
    $('cl-plantilla').addEventListener('click', function () {
      if (editado && !confirm('Esto vuelve a armar la carta con la estructura base y tus datos; lo que reescribiste a mano se pierde. Tus versiones guardadas no cambian. ¿Continuar?')) return;
      generar();
    });
    $('cl-nueva').addEventListener('click', function () {
      if (editado && !confirm('¿Empezar otra carta? Lo que no hayas guardado de esta se pierde.')) return;
      f.reset(); versionActual = null; generar(); aviso('cl-aviso', '');
    });
    $('cl-guardar').addEventListener('click', function () { guardar(false); });
    $('cl-guardar-nueva').addEventListener('click', function () { guardar(true); });
    $('cl-pdf').addEventListener('click', descargarPDF);
    if (sesion && sesion.correo) f.elements.correo.value = sesion.correo;
    generar();
  }

  /* ═══════════════ Arranque ═══════════════ */
  global.LAEDBolsaHerr = {
    iniciar: function (s) {
      sesion = s;
      $('herramientas').hidden = false;
      iniciarManual(); iniciarCarta();
      return P.listo(s).then(function () { listo = true; return Promise.all([cargarPostulaciones(), cargarVersiones()]); });
    },
    /* La página de la bolsa avisa cuando carga o vuelve a pintar las vacantes */
    vacantes: function (lista) { vacantes = new Map(lista.map(function (v) { return [v.id, v]; })); },
    pintado: function () { decorarTarjetas(); }
  };
})(window);
