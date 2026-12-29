/* ─────────────────────────────────────────────────────────────
   LAED · PRÁCTICAS PROFESIONALES (practicas.js)

   Flujo:  Alumno aplica → Profesor revisa y aprueba → Se envía al estudio.
   Estados: pendiente → en_revision → aprobada → enviando → enviada → respuesta
            (también: devuelta, rechazada, retirada, error_envio)

   Regla principal: el navegador NUNCA envía nada a un estudio. El profesor
   pasa la solicitud a "enviando" y el procesador de Comunidad LAED (Apps Script)
   comprueba que quien aprobó y quien autorizó son profesores activos y que el
   estudio tiene un contacto activo en estudios_privado; solo entonces manda el
   correo y la marca "enviada" (o "error_envio"). Las reglas de Firestore impiden
   que un alumno apruebe o envíe, y solo aceptan alumnos desde 7.º semestre.

   La solicitud guarda la clave de la ficha (miembros/{uid}.clave) en el campo
   «matricula», que es el que leen las reglas y el procesador.
   El portafolio va como enlace https: sin archivos (no hay Storage en el plan sin costo).
   El directorio de estudios es el catálogo privado «estudios» (Firestore catalogos/estudios).

   Modo demostración (solo en localhost): todo se guarda en localStorage de
   este navegador y no sale ningún correo.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var ESTADOS = {
    pendiente:   'Pendiente',
    en_revision: 'En revisión',
    devuelta:    'Devuelta para corregir',
    aprobada:    'Aprobada',
    enviando:    'Enviando al estudio',
    enviada:     'Enviada al estudio',
    respuesta:   'Respuesta del estudio',
    rechazada:   'No aprobada',
    retirada:    'Retirada',
    error_envio: 'Error al enviar'
  };
  var RESPUESTAS = { entrevista: 'Te invitan a entrevista', aceptada: 'Aceptada', no_seleccionada: 'No seleccionada', sin_respuesta: 'Sin respuesta' };
  var PASOS = ['pendiente', 'en_revision', 'aprobada', 'enviada', 'respuesta'];
  var ACTIVAS = ['pendiente', 'en_revision', 'devuelta', 'aprobada', 'enviando', 'enviada'];
  var MAX_ACTIVAS = 3;
  var DEMO_KEY = 'laed-practicas-demo-v1';
  var COOLDOWN_MS = 60 * 1000;

  var S = null;           // sesión (S.clave = clave de la ficha)
  var DATA = null;        // catálogo de estudios
  var APPS = [];          // solicitudes visibles
  var cargaInicio = 0;    // anti-bots: tiempo mínimo de llenado
  var estudioActual = null;
  var filtroKpi = '';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>"']*)?$/.test(u || '') ? u : ''; }
  function fecha(ms) { try { return new Date(ms).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function abrir(d) { if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function cerrar(d) { if (d.close) d.close(); else d.removeAttribute('open'); }
  function estudio(id) { return (DATA.estudios || []).filter(function (e) { return e.id === id; })[0]; }
  function esProf() { return S && S.perfil === 'profesor'; }
  function F(n) { return document.querySelector('#fSol [name="' + n + '"]'); }   // campos del formulario por nombre

  /* ── ALMACÉN ───────────────────────────────────────────────── */
  var Store = LAEDAuth.demo ? demoStore() : fireStore();

  function demoStore() {
    function leer() { try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || []; } catch (e) { return []; } }
    function guardar(a) { try { localStorage.setItem(DEMO_KEY, JSON.stringify(a)); } catch (e) {} }
    return {
      listar: function () {
        var a = leer();
        return Promise.resolve(esProf() ? a : a.filter(function (x) { return x.matricula === S.clave; }));
      },
      crear: function (doc) {
        var a = leer();
        doc.id = 'demo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        a.push(doc); guardar(a);
        return Promise.resolve(doc);
      },
      cambiar: function (app, cambios) {
        var a = leer();
        a.forEach(function (x, i) { if (x.id === app.id) a[i] = Object.assign({}, x, cambios); });
        // En la demo no hay servidor: "enviando" se marca como enviada sin mandar correo.
        a.forEach(function (x, i) {
          if (x.id === app.id && x.estado === 'enviando') {
            a[i].estado = 'enviada';
            a[i].historial = x.historial.concat([{ estado: 'enviada', por: 'Sistema', fecha: Date.now(), nota: 'Demostración: no se envió ningún correo al estudio.' }]);
          }
        });
        guardar(a);
        return Promise.resolve();
      }
    };
  }

  function fireStore() {
    return {
      listar: function () {
        return LAEDAuth.firebase().then(function (fb) {
          var f = fb.fs, col = f.collection(fb.db, 'practicas');
          // Del alumno: solo un filtro (sin orderBy) para no requerir un índice compuesto; se ordena aquí.
          var q = esProf() ? f.query(col, f.orderBy('actualizado', 'desc'), f.limit(500))
                           : f.query(col, f.where('matricula', '==', S.clave));
          return f.getDocs(q).then(function (snap) {
            return snap.docs.map(function (d) {
              var x = d.data(); x.id = d.id;
              ['creado', 'actualizado'].forEach(function (k) { if (x[k] && x[k].toMillis) x[k] = x[k].toMillis(); });
              (x.historial || []).forEach(function (h) { if (h.fecha && h.fecha.toMillis) h.fecha = h.fecha.toMillis(); });
              return x;
            });
          });
        });
      },
      crear: function (doc) {
        return LAEDAuth.firebase().then(function (fb) {
          var f = fb.fs, ahora = f.serverTimestamp();
          var d = Object.assign({}, doc, { creado: ahora, actualizado: ahora });
          d.historial = [{ estado: 'pendiente', por: S.clave, fecha: f.Timestamp.now(), nota: '' }];
          return f.addDoc(f.collection(fb.db, 'practicas'), d).then(function (ref) { doc.id = ref.id; return doc; });
        });
      },
      cambiar: function (app, cambios, evento) {
        return LAEDAuth.firebase().then(function (fb) {
          var f = fb.fs;
          var c = Object.assign({}, cambios, { actualizado: f.serverTimestamp(), historial: f.arrayUnion(Object.assign({}, evento, { fecha: f.Timestamp.now() })) });
          return f.updateDoc(f.doc(fb.db, 'practicas', app.id), c);
        });
      }
    };
  }

  /* ── ARRANQUE ──────────────────────────────────────────────── */
  LAEDAuth.guard({
    titulo: 'Prácticas <span>profesionales</span>',
    texto: 'Entra con tu cuenta de Comunidad LAED. Si eres alumno de 7.º semestre en adelante, aquí eliges estudio y mandas tu solicitud; si eres profesor, aquí revisas las de tus alumnos.',
    textoEn: 'Sign in with your LAED Community account. Students from 7th semester on apply here; faculty review applications here.',
    opciones: ['alumno', 'profesor'],
    onReady: iniciar
  });

  function iniciar(sesion) {
    S = sesion;
    $('#who').textContent = S.correo + ' · ' + (esProf() ? 'Profesor' : 'Alumno');
    // Las vacantes de prácticas no dependen de la clave del padrón: se pueden consultar aunque falte.
    $$('.pp-tabs [role=tab]').forEach(function (b) { b.addEventListener('click', function () { tab(b.id); }); });
    if (window.LAEDVacantesPracticas) LAEDVacantesPracticas.iniciar();
    if ((location.hash || '') === '#vacantes') tab('t-vac');
    if (!S.clave) {
      $$('[data-rol]').forEach(function (b) { b.hidden = true; });
      $('#gConv').innerHTML = '<p class="pp-empty">Tu cuenta no tiene clave asignada en el padrón, así que no puede mandar ni revisar solicitudes. Escribe a la coordinación de LAED.</p>';
      return;
    }
    $('#out').addEventListener('click', function () { LAEDAuth.signOut(); location.reload(); });
    $('#demoNote').hidden = !LAEDAuth.demo;
    $$('[data-rol]').forEach(function (b) { b.hidden = b.getAttribute('data-rol') !== S.perfil; });
    $$('[data-close]').forEach(function (b) { b.addEventListener('click', function () { cerrar(b.closest('dialog')); }); });

    LAEDAuth.catalogo('estudios', './estudios.json').then(function (d) {
      DATA = d;
      prepararFiltros();
      pintarEstudios();
      if (window.LAEDVacantesPracticas) LAEDVacantesPracticas.repintar();
      recargar().then(function () {
        if (esProf() && location.hash !== '#vacantes') tab('t-panel');
        var h = (location.hash || '').slice(1);
        if (h === 'mis' && !esProf()) tab('t-mias');
        else if (h && estudio(h)) verEstudio(h);
      });
    }).catch(function () {
      $('#gConv').innerHTML = '<p class="pp-empty">No se pudo cargar el directorio de estudios. Recarga la página; si sigue igual, avisa a la coordinación.</p>';
    });
  }

  function tab(id) {
    $$('.pp-tabs [role=tab]').forEach(function (b) {
      var on = b.id === id; b.setAttribute('aria-selected', on);
      $('#' + b.getAttribute('aria-controls')).hidden = !on;
    });
  }

  function recargar() {
    return Store.listar().then(function (a) {
      APPS = a.sort(function (x, y) { return (y.actualizado || 0) - (x.actualizado || 0); });
      pintarMias(); pintarPanel();
    }).catch(function () {
      var m = '<p class="pp-empty">No se pudieron cargar las solicitudes. Revisa tu conexión y recarga la página.</p>';
      $('#listaMias').innerHTML = m; $('#listaPanel').innerHTML = m;
    });
  }

  /* ── EXPLORAR ──────────────────────────────────────────────── */
  function prepararFiltros() {
    var areas = $('#fArea'), ciudades = $('#fCiudad'), set = {};
    (DATA.areas || []).forEach(function (a) { areas.insertAdjacentHTML('beforeend', '<option>' + esc(a) + '</option>'); });
    DATA.estudios.forEach(function (e) { var c = (e.ciudad || '').split(/[,(]/)[0].trim(); if (c && c !== 'Por confirmar') set[c] = 1; });
    Object.keys(set).sort().forEach(function (c) { ciudades.insertAdjacentHTML('beforeend', '<option>' + esc(c) + '</option>'); });
    ['#q', '#fArea', '#fCiudad', '#fConv'].forEach(function (s) { $(s).addEventListener('input', pintarEstudios); $(s).addEventListener('change', pintarEstudios); });
  }

  // Un solo manejador para tarjetas, ventanas y vacantes: ver estudio, solicitar o ver la solicitud propia.
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-ver],[data-solicitar],[data-mia]'); if (!t || t.disabled) return;
    if (t.hasAttribute('data-ver')) verEstudio(t.getAttribute('data-ver'));
    else if (t.hasAttribute('data-solicitar')) solicitar(t.getAttribute('data-solicitar'), t.getAttribute('data-opcion'));
    else detalle(t.getAttribute('data-mia'));
  });

  function vigente(e) {
    if (!e.convenio) return 'sin';
    if (!e.vigencia) return 'porconfirmar';
    return new Date(e.vigencia + 'T23:59:59') >= new Date() ? 'vigente' : 'vencido';
  }

  function pintarEstudios() {
    var q = norm($('#q').value), area = $('#fArea').value, ciudad = $('#fCiudad').value, soloConv = $('#fConv').checked;
    var lista = DATA.estudios.filter(function (e) {
      if (vigente(e) === 'vencido') return false;           // un convenio vencido no se muestra como convenio
      if (soloConv && !e.convenio) return false;
      if (area && (e.areas || []).indexOf(area) < 0) return false;
      if (ciudad && (e.ciudad || '').indexOf(ciudad) !== 0) return false;
      if (q && norm([e.nombre, e.ciudad, e.tipo, e.perfil, (e.areas || []).join(' '), (e.software || []).join(' ')].join(' ')).indexOf(q) < 0) return false;
      return true;
    });
    var conv = lista.filter(function (e) { return e.convenio; }), otros = lista.filter(function (e) { return !e.convenio; });
    $('#gConv').innerHTML = conv.map(tarjeta).join('') || '<p class="pp-empty">Ningún estudio con convenio coincide con estos filtros.</p>';
    $('#gOtros').innerHTML = otros.map(tarjeta).join('');
    $('#hOtros').hidden = !otros.length;
    $('#cuenta').textContent = lista.length + ' de ' + DATA.estudios.length + ' estudios · ' + conv.length + ' con convenio LAED';
  }

  /* Logo del estudio: PNG/SVG transparente en img/practicas/logos/<id>. Si no está declarado,
     se busca por id (svg → png); mientras no exista, se muestran sus iniciales. */
  function iniciales(n) {
    return n.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(function (w) { return w && !/^(de|del|la|el|y)$/i.test(w); })
      .slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }
  function logo(e) {
    var src = e.logo || '../img/practicas/logos/' + e.id + '.svg';
    return '<span class="pp-logo' + (e.logo ? '' : ' ini') + '" data-ini="' + esc(iniciales(e.nombre)) + '">' +
      '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async"' + (e.logo ? '' : ' data-auto="1"') + ' onload="LAEDLogoAjusta(this)" onerror="LAEDLogoFalla(this)"></span>';
  }
  /* Tamaño óptico: cada logo ocupa ~70 % del área útil de su placa, sin deformarse ni salirse.
     Así un logo ancho (Wabisabi) y uno cuadrado (Mr. Machin) pesan lo mismo visualmente. */
  window.LAEDLogoAjusta = function (img) {
    var r = img.naturalWidth / img.naturalHeight;
    if (!r || !isFinite(r)) return;
    var BW = 2, BH = 1, A = 0.7 * BW * BH;   // área útil de la placa (2:1), en unidades relativas
    var w = Math.sqrt(A * r), h = w / r;
    if (w > BW) { w = BW; h = w / r; }
    if (h > BH) { h = BH; w = h * r; }
    img.style.width = (w / BW * 100).toFixed(1) + '%';
    img.style.height = (h / BH * 100).toFixed(1) + '%';
    img.parentNode.classList.add('ok');
  };
  window.LAEDLogoFalla = function (img) {
    if (img.dataset.auto === '1') { img.dataset.auto = '2'; img.src = img.src.replace(/\.svg$/, '.png'); return; }
    var t = img.parentNode; t.classList.add('ini'); img.remove();
  };
  function insignia(e) {
    var v = vigente(e);
    return v === 'vigente' ? '<span class="badge b-conv">Convenio LAED · vigente</span>'
         : v === 'porconfirmar' ? '<span class="badge b-conv">Convenio LAED</span> <span class="badge b-pend">Vigencia por confirmar</span>'
         : '<span class="badge b-sin">Sin convenio</span>';
  }
  /* ¿Puede este alumno solicitar en este estudio ahora? (convenio u opción abierta, sin otra solicitud activa ahí) */
  function abiertas(e) { return (e.opciones || []).filter(function (o) { return o.abierta !== false; }); }
  function activaEn(e) { return APPS.filter(function (a) { return a.estudio_id === e.id && ACTIVAS.indexOf(a.estado) >= 0; })[0]; }
  function botonSolicitar(e, opcion, clase) {
    if (!abiertas(e).length) return '';
    var attrs = ' data-solicitar="' + esc(e.id) + '"' + (opcion ? ' data-opcion="' + esc(opcion) + '"' : '');
    if (esProf()) return '<button class="go ' + (clase || '') + '" type="button" disabled title="Solo los alumnos de 7.º semestre en adelante pueden solicitar">Solicitar prácticas aquí</button>';
    return '<button class="go ' + (clase || '') + '" type="button"' + attrs + '>Solicitar prácticas aquí</button>';
  }
  function tarjeta(e) {
    var mia = activaEn(e);
    var accion = e.convenio && !mia ? botonSolicitar(e, '', 'pp-sol') : '';
    return '<article class="pp-card' + (e.convenio ? ' conv' : '') + '" data-id="' + esc(e.id) + '">' +
      '<button type="button" class="pp-card-main" data-ver="' + esc(e.id) + '" aria-label="Ver ' + esc(e.nombre) + '">' +
      '<span class="pp-top">' + logo(e) + '<span><h3>' + esc(e.nombre) + '</h3><span class="pp-meta">' + esc(e.ciudad) + ' · ' + esc(e.tipo) + '</span></span></span>' +
      '<p>' + esc(e.perfil) + '</p>' +
      '<span class="pp-chips">' + (e.areas || []).slice(0, 4).map(function (a) { return '<span class="chip">' + esc(a) + '</span>'; }).join('') + '</span>' +
      '</button>' +
      '<span class="pp-foot"><span>' + insignia(e) + '</span>' +
      (mia ? '<button type="button" class="st st-' + mia.estado + ' pp-st-btn" data-mia="' + esc(mia.id) + '">' + esc(ESTADOS[mia.estado]) + '</button>' : accion || '<span class="pp-meta">' + abiertas(e).length + ' opción' + (abiertas(e).length === 1 ? '' : 'es') + '</span>') +
      '</span></article>';
  }
  /* Abre el formulario de un estudio desde cualquier parte (tarjeta, ventana o vacantes de prácticas). */
  function solicitar(id, opcion) {
    var e = estudio(id); if (!e || esProf()) return;
    var mia = activaEn(e);
    if (mia) { detalle(mia.id); return; }
    cerrar($('#dEstudio'));
    formulario(e);
    if (opcion) F('opcion').value = opcion;
  }
  window.LAEDPracticas = {
    convenioDe: function (nombre) {
      if (!DATA) return null;
      var n = norm(nombre).replace(/[^a-z0-9]+/g, ' ').trim();
      return (DATA.estudios || []).filter(function (e) {
        return e.convenio && vigente(e) !== 'vencido' && abiertas(e).length &&
          [e.nombre, e.bolsa].some(function (x) { return x && norm(x).replace(/[^a-z0-9]+/g, ' ').trim() === n; });
      })[0] || null;
    },
    botonSolicitar: function (e) { return botonSolicitar(e, '', ''); },
    solicitar: solicitar
  };

  function verEstudio(id) {
    var e = estudio(id); if (!e) return;
    estudioActual = e;
    var activa = APPS.filter(function (a) { return a.estudio_id === e.id && ACTIVAS.indexOf(a.estado) >= 0; })[0];
    var sitio = safeUrl(e.sitio);
    var dd = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
    $('#deCuerpo').innerHTML =
      '<button type="button" class="pp-x" data-close aria-label="Cerrar">×</button>' +
      '<div class="pp-top">' + logo(e) + '<div><div class="lbl" style="margin:0">' + esc(e.tipo) + '</div><h2 id="deTitulo">' + esc(e.nombre) + '</h2></div></div>' +
      '<div>' + insignia(e) + '</div>' +
      '<p>' + esc(e.perfil) + '</p>' +
      '<dl class="pp-dl">' +
        dd('Ciudad', esc(e.ciudad)) +
        dd('Áreas de trabajo', (e.areas || []).length ? (e.areas || []).map(esc).join(' · ') : 'Por confirmar con la coordinación') +
        dd('Software', (e.software || []).map(esc).join(' · ')) +
        dd('Vigencia del convenio', e.convenio ? (e.vigencia ? 'Hasta ' + esc(e.vigencia) : 'Por confirmar con la coordinación') : '') +
        dd('Sitio', sitio ? '<a href="' + esc(sitio) + '" target="_blank" rel="noopener noreferrer">' + esc(sitio.replace(/^https:\/\//, '')) + '</a>' : '') +
      '</dl>' +
      '<div class="lbl" style="margin:6px 0 0">Opciones de prácticas</div>' +
      '<div class="pp-opc">' + (e.opciones || []).map(function (o) {
        return '<div><b>' + esc(o.titulo) + '</b><span>' + esc([o.area, o.modalidad].filter(Boolean).join(' · ')) + '</span><p style="font-size:14px;margin-top:6px">' + esc(o.descripcion) + '</p>' +
          (o.abierta !== false && !activa && (e.opciones || []).length > 1 ? '<div class="pp-opc-go">' + botonSolicitar(e, o.id, 'ghost') + '</div>' : '') + '</div>';
      }).join('') + '</div>' +
      (esProf() && abiertas(e).length ? '<p class="pp-note">Los alumnos de 7.º semestre en adelante ven aquí el botón «Solicitar prácticas aquí»; su solicitud llega a «Revisión de solicitudes» antes de enviarse al estudio.</p>' : '') +
      '<div class="pp-actions">' + (esProf()
        ? '<button class="go ghost" type="button" data-close>Cerrar</button>' + botonSolicitar(e, '', '')
        : activa
          ? '<button class="go ghost" type="button" id="verMia">Ver mi solicitud (' + esc(ESTADOS[activa.estado]) + ')</button>'
          : '<button class="go" type="button" id="aplicar">Solicitar prácticas aquí</button>') + '</div>';
    $$('[data-close]', $('#deCuerpo')).forEach(function (b) { b.addEventListener('click', function () { cerrar($('#dEstudio')); }); });
    var ap = $('#aplicar'); if (ap) ap.addEventListener('click', function () { cerrar($('#dEstudio')); formulario(e); });
    var vm = $('#verMia'); if (vm) vm.addEventListener('click', function () { cerrar($('#dEstudio')); detalle(activa.id); });
    abrir($('#dEstudio'));
  }

  /* ── SOLICITUD (ALUMNO) ───────────────────────────────────── */
  function formulario(e, previa) {
    var f = $('#fSol');
    f.reset();
    f.setAttribute('data-estudio', e.id);
    f.setAttribute('data-previa', previa ? previa.id : '');
    $('#dsTitulo').textContent = e.nombre;
    F('opcion').innerHTML = (e.opciones || []).filter(function (o) { return o.abierta !== false; }).map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.titulo) + '</option>'; }).join('');
    var areas = (e.areas && e.areas.length) ? e.areas : DATA.areas;
    F('area').innerHTML = '<option value="">Elige</option>' + areas.map(function (a) { return '<option>' + esc(a) + '</option>'; }).join('');
    if (previa) {
      ['nombre', 'correo', 'portafolio', 'motivo', 'area'].forEach(function (k) { if (F(k)) F(k).value = previa[k] || ''; });
      F('semestre').value = String(previa.semestre || '');
      F('opcion').value = previa.opcion_id || '';
    }
    $('#solErr').textContent = '';
    $('#solBtn').disabled = false; $('#solBtn').textContent = previa ? 'Mandar de nuevo a revisión' : 'Mandar a revisión';
    if (!previa && /@udem\.edu(\.mx)?$/.test(S.correo || '')) F('correo').value = S.correo;
    cargaInicio = Date.now();
    abrir($('#dSolicitud'));
  }

  var DESECHABLES = /@(mailinator|yopmail|guerrillamail|10minutemail|tempmail|temp-mail|trashmail|sharklasers|getnada|dispostable|maildrop|throwawaymail|fakeinbox)\./i;
  var ACORTADORES = /(bit\.ly|tinyurl|t\.co\/|goo\.gl|ow\.ly|is\.gd|buff\.ly|cutt\.ly|rebrand\.ly|shorturl)/i;
  var NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,80}$/;

  function validar(f) {
    var v = {
      nombre: F('nombre').value.trim().replace(/\s+/g, ' '),
      correo: F('correo').value.trim().toLowerCase(),
      semestre: parseInt(F('semestre').value, 10),
      opcion_id: F('opcion').value,
      area: F('area').value,
      portafolio: F('portafolio').value.trim(),
      motivo: F('motivo').value.trim()
    };
    if (F('sitio_web').value) return { error: 'No se pudo enviar la solicitud.' };                 // honeypot
    if (Date.now() - cargaInicio < 4000) return { error: 'Revisa tus datos antes de enviar.' };   // demasiado rápido
    if (!NOMBRE.test(v.nombre)) return { error: 'Escribe tu nombre completo (solo letras).', campo: 'nombre' };
    if (!/^[^@\s]+@udem\.edu(\.mx)?$/.test(v.correo)) return { error: 'Usa tu correo institucional (@udem.edu o @udem.edu.mx).', campo: 'correo' };
    if (DESECHABLES.test(v.correo)) return { error: 'Ese correo no es válido.', campo: 'correo' };
    if (!(v.semestre >= 7 && v.semestre <= 10)) return { error: 'Las prácticas son para alumnos desde 7.º semestre: elige tu semestre.', campo: 'semestre' };
    if (!v.opcion_id) return { error: 'Elige una opción de prácticas.', campo: 'opcion' };
    if (!v.area) return { error: 'Elige el área que te interesa.', campo: 'area' };
    if (!safeUrl(v.portafolio) || ACORTADORES.test(v.portafolio)) return { error: 'El portafolio debe ser un enlace https directo, sin acortadores como bit.ly.', campo: 'portafolio' };
    if (v.motivo.length < 80 || v.motivo.length > 1500) return { error: 'Tu motivo debe tener entre 80 y 1500 caracteres.', campo: 'motivo' };
    if (/(https?:|www\.|[<>{}])/i.test(v.motivo)) return { error: 'No incluyas enlaces ni símbolos < > { } en el motivo; el portafolio va en su campo.', campo: 'motivo' };
    if (!F('consent').checked) return { error: 'Marca la casilla de autorización: sin ella tu profesor no puede revisar ni enviar la solicitud.', campo: 'consent' };
    return { v: v };
  }

  $('#fSol').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = this, err = $('#solErr'), btn = $('#solBtn');
    var e = estudio(f.getAttribute('data-estudio')), previaId = f.getAttribute('data-previa');
    var r = validar(f);
    if (r.error) { err.textContent = r.error; if (r.campo && F(r.campo) && F(r.campo).focus) F(r.campo).focus(); return; }
    var mias = APPS.filter(function (a) { return a.matricula === S.clave; });
    if (!previaId) {
      if (mias.some(function (a) { return a.estudio_id === e.id && ACTIVAS.indexOf(a.estado) >= 0; })) { err.textContent = 'Ya tienes una solicitud activa con este estudio.'; return; }
      if (mias.filter(function (a) { return ACTIVAS.indexOf(a.estado) >= 0; }).length >= MAX_ACTIVAS) { err.textContent = 'Puedes tener hasta ' + MAX_ACTIVAS + ' solicitudes en curso. Retira una para mandar otra.'; return; }
      var ultima = Math.max.apply(null, [0].concat(mias.map(function (a) { return a.creado || 0; })));
      if (Date.now() - ultima < COOLDOWN_MS) { err.textContent = 'Espera un minuto antes de mandar otra solicitud.'; return; }
    }
    btn.disabled = true; btn.textContent = 'Mandando…'; err.textContent = '';
    Promise.resolve().then(function () {
      var v = r.v;
      if (previaId) {
        var prev = APPS.filter(function (a) { return a.id === previaId; })[0];
        var cambios = Object.assign({}, v, { estado: 'pendiente' });
        if (LAEDAuth.demo) { cambios.historial = prev.historial.concat([{ estado: 'pendiente', por: S.clave, fecha: Date.now(), nota: 'Corregida y enviada de nuevo' }]); cambios.actualizado = Date.now(); }
        return Store.cambiar(prev, cambios, { estado: 'pendiente', por: S.clave, nota: 'Corregida y enviada de nuevo' });
      }
      var doc = Object.assign({}, v, {
        matricula: S.clave, estudio_id: e.id, estudio_nombre: e.nombre, convenio: !!e.convenio,
        estado: 'pendiente', respuesta: null, revisor: null, aprobado_por: null
      });
      if (LAEDAuth.demo) { doc.creado = doc.actualizado = Date.now(); doc.historial = [{ estado: 'pendiente', por: S.clave, fecha: Date.now(), nota: '' }]; }
      return Store.crear(doc);
    }).then(function () {
      cerrar($('#dSolicitud'));
      return recargar();
    }).then(function () {
      pintarEstudios(); tab('t-mias');
    }).catch(function (ex) {
      var c = ex && ex.code ? String(ex.code).replace(/^firestore\//, '') : '';
      err.textContent = c === 'permission-denied' ? 'No se pudo guardar: revisa que tu semestre sea 7.º o más y que tu portafolio sea un enlace https. Si todo está bien, avisa a la coordinación.'
        : 'No se pudo guardar la solicitud. Revisa tu conexión e inténtalo de nuevo.';
      btn.disabled = false; btn.textContent = previaId ? 'Mandar de nuevo a revisión' : 'Mandar a revisión';
    });
  });

  /* ── SEGUIMIENTO ──────────────────────────────────────────── */
  function pasos(a) {
    var idx = { pendiente: 0, devuelta: 0, en_revision: 1, aprobada: 2, enviando: 2, error_envio: 2, enviada: 3, respuesta: 4 }[a.estado];
    if (idx == null) return '';
    return '<ol class="pp-steps" aria-label="Seguimiento">' + PASOS.map(function (p, i) {
      return '<li class="' + (i < idx ? 'done' : i === idx ? 'now' : '') + '"' + (i === idx ? ' aria-current="step"' : '') + '>' + esc(ESTADOS[p]) + '</li>';
    }).join('') + '</ol>';
  }
  function chipEstado(a) {
    var t = ESTADOS[a.estado] + (a.estado === 'respuesta' && a.respuesta ? ': ' + RESPUESTAS[a.respuesta] : '');
    return '<span class="st st-' + esc(a.estado) + '">' + esc(t) + '</span>';
  }
  function ultimaNota(a) {
    var h = (a.historial || []).filter(function (x) { return x.nota; }); return h.length ? h[h.length - 1] : null;
  }

  function pintarMias() {
    if (esProf()) return;
    var mias = APPS.filter(function (a) { return a.matricula === S.clave; });
    $('#nMias').textContent = mias.length ? mias.length : '';
    $('#listaMias').innerHTML = mias.length ? mias.map(function (a) {
      var n = ultimaNota(a);
      return '<article class="pp-app"><div class="pp-app-h"><h3>' + esc(a.estudio_nombre) + '</h3>' + chipEstado(a) + '</div>' +
        pasos(a) +
        (n && (a.estado === 'devuelta' || a.estado === 'rechazada' || a.estado === 'respuesta') ? '<p class="pp-msg"><b>Nota:</b> ' + esc(n.nota) + '</p>' : '') +
        '<div class="pp-app-h"><span class="pp-meta">' + esc(a.area) + ' · actualizada ' + esc(fecha(a.actualizado)) + '</span>' +
        '<button class="go ghost" type="button" data-det="' + esc(a.id) + '">Ver detalle</button></div></article>';
    }).join('') : '<p class="pp-empty">Todavía no mandas ninguna solicitud. En «Estudios» elige uno y abre su ficha para aplicar.</p>';
    $$('[data-det]', $('#listaMias')).forEach(function (b) { b.addEventListener('click', function () { detalle(b.getAttribute('data-det')); }); });
  }

  /* ── PANEL DEL PROFESOR ───────────────────────────────────── */
  function pintarPanel() {
    if (!esProf()) return;
    var sel = $('#pEstado');
    if (sel.options.length === 1) {
      Object.keys(ESTADOS).forEach(function (k) { sel.insertAdjacentHTML('beforeend', '<option value="' + k + '">' + esc(ESTADOS[k]) + '</option>'); });
      $('#pq').addEventListener('input', pintarPanel);
      sel.addEventListener('change', function () { filtroKpi = ''; pintarPanel(); });
    }
    var cuenta = {}; APPS.forEach(function (a) { cuenta[a.estado] = (cuenta[a.estado] || 0) + 1; });
    var porRevisar = (cuenta.pendiente || 0) + (cuenta.en_revision || 0);
    $('#nPanel').textContent = porRevisar ? porRevisar : '';
    $('#kpis').innerHTML = [['pendiente', 'Pendientes'], ['en_revision', 'En revisión'], ['aprobada', 'Aprobadas sin enviar'], ['enviada', 'Enviadas'], ['respuesta', 'Con respuesta']].map(function (k) {
      return '<button type="button" data-k="' + k[0] + '" aria-pressed="' + (filtroKpi === k[0]) + '"><b>' + (cuenta[k[0]] || 0) + '</b><span>' + k[1] + '</span></button>';
    }).join('');
    $$('#kpis button').forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-k'); filtroKpi = filtroKpi === k ? '' : k; $('#pEstado').value = filtroKpi; pintarPanel(); }); });
    var q = norm($('#pq').value), est = $('#pEstado').value;
    var lista = APPS.filter(function (a) {
      if (est && a.estado !== est) return false;
      return !q || norm([a.nombre, a.correo, a.estudio_nombre, a.area].join(' ')).indexOf(q) >= 0;
    });
    // Primero lo que necesita acción del profesor.
    var prio = { pendiente: 0, en_revision: 1, aprobada: 2, error_envio: 2, enviada: 3 };
    lista.sort(function (x, y) { return (prio[x.estado] == null ? 9 : prio[x.estado]) - (prio[y.estado] == null ? 9 : prio[y.estado]) || (x.creado || 0) - (y.creado || 0); });
    $('#listaPanel').innerHTML = lista.length ? lista.map(function (a) {
      return '<article class="pp-app"><div class="pp-app-h"><h3>' + esc(a.nombre) + ' <small class="pp-meta">' + esc(a.semestre) + '.º semestre</small></h3>' + chipEstado(a) + '</div>' +
        '<div class="pp-app-h"><span class="pp-meta">' + esc(a.estudio_nombre) + (a.convenio ? ' · convenio' : ' · sin convenio') + ' · ' + esc(a.area) + ' · recibida ' + esc(fecha(a.creado)) + '</span>' +
        '<button class="go' + (a.estado === 'pendiente' || a.estado === 'en_revision' || a.estado === 'aprobada' ? '' : ' ghost') + '" type="button" data-det="' + esc(a.id) + '">' + (a.estado === 'pendiente' ? 'Revisar' : 'Abrir') + '</button></div></article>';
    }).join('') : '<p class="pp-empty">Ninguna solicitud coincide con este filtro.</p>';
    $$('[data-det]', $('#listaPanel')).forEach(function (b) { b.addEventListener('click', function () { detalle(b.getAttribute('data-det')); }); });
  }

  /* ── DETALLE Y ACCIONES ───────────────────────────────────── */
  function detalle(id) {
    var a = APPS.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    var e = estudio(a.estudio_id) || { nombre: a.estudio_nombre };
    var port = safeUrl(a.portafolio);
    var dd = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
    var acciones = '';
    if (esProf()) acciones = accionesProfesor(a);
    else if (a.estado === 'pendiente') acciones = '<div class="pp-actions"><button class="go bad" type="button" data-acc="retirar">Retirar solicitud</button></div>';
    else if (a.estado === 'devuelta') acciones = '<div class="pp-actions"><button class="go bad" type="button" data-acc="retirar">Retirar</button><button class="go" type="button" data-acc="corregir">Corregir y reenviar</button></div>';

    $('#ddCuerpo').innerHTML =
      '<button type="button" class="pp-x" data-close aria-label="Cerrar">×</button>' +
      '<div class="lbl" style="margin:0">Solicitud · ' + esc(e.nombre) + '</div>' +
      '<h2 id="ddTitulo">' + esc(esProf() ? a.nombre : ESTADOS[a.estado]) + '</h2>' +
      '<div>' + chipEstado(a) + '</div>' + pasos(a) +
      '<dl class="pp-dl">' +
        dd('Alumno', esc(a.nombre)) +
        dd('Correo', esc(a.correo)) +
        dd('Semestre', esc(a.semestre)) +
        dd('Estudio', esc(e.nombre) + (a.convenio ? ' (convenio LAED)' : ' (sin convenio)')) +
        dd('Opción', esc(((e.opciones || []).filter(function (o) { return o.id === a.opcion_id; })[0] || {}).titulo || a.opcion_id)) +
        dd('Área', esc(a.area)) +
        dd('Portafolio', port ? '<a href="' + esc(port) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(port.replace(/^https:\/\//, '')) + '</a>' : 'Enlace no válido') +
        dd('Motivo', esc(a.motivo)) +
        dd('Respuesta', a.respuesta ? esc(RESPUESTAS[a.respuesta]) : '') +
      '</dl>' +
      '<div class="lbl" style="margin:4px 0 0">Historial</div>' +
      '<ul class="pp-hist">' + (a.historial || []).map(function (h) {
        return '<li><b>' + esc(ESTADOS[h.estado] || h.estado) + '</b> · ' + esc(quien(h, a)) + ' · ' + esc(fecha(h.fecha)) + (h.nota ? '<br>' + esc(h.nota) : '') + '</li>';
      }).join('') + '</ul>' + acciones;

    $$('[data-close]', $('#ddCuerpo')).forEach(function (b) { b.addEventListener('click', function () { cerrar($('#dDetalle')); }); });
    $$('[data-acc]', $('#ddCuerpo')).forEach(function (b) { b.addEventListener('click', function () { accion(a, b.getAttribute('data-acc')); }); });
    var chk = $('#confEnvio'); if (chk) chk.addEventListener('change', function () { $('[data-acc=enviar]').disabled = !chk.checked; });
    abrir($('#dDetalle'));
  }

  /* El historial guarda la clave de quien actuó; en pantalla se muestra su papel, no su clave */
  function quien(h, a) {
    if (h.por === 'Sistema') return 'Sistema';
    if (h.por === a.matricula) return 'Alumno';
    return h.por === S.clave ? 'Tú (profesor)' : 'Profesor';
  }

  function accionesProfesor(a) {
    var nota = '<label style="display:grid;gap:6px;font-size:14px">Nota para el alumno <small class="pp-meta">(obligatoria al devolver o no aprobar)</small><textarea id="nota" maxlength="800" rows="3"></textarea></label>';
    var err = '<p class="pp-err" role="alert" id="accErr"></p>';
    switch (a.estado) {
      case 'pendiente':
        return '<div class="pp-actions"><button class="go" type="button" data-acc="tomar">Empezar revisión</button></div>';
      case 'en_revision':
        return nota + err + '<div class="pp-actions"><button class="go bad" type="button" data-acc="rechazar">No aprobar</button><button class="go ghost" type="button" data-acc="devolver">Devolver para corregir</button><button class="go" type="button" data-acc="aprobar">Aprobar</button></div>';
      case 'aprobada':
      case 'error_envio':
        var e = estudio(a.estudio_id) || {};
        return '<div class="pp-guard"><b>Enviar al estudio</b>' +
          '<p class="pp-note">Al confirmar, la solicitud se envía a ' + esc(e.nombre || a.estudio_nombre) + ' con el portafolio del alumno. ' +
          (a.convenio ? 'El correo va al contacto de prácticas que registró la coordinación, con copia a la coordinación.' : 'Este estudio no tiene convenio: la coordinación debe registrar un contacto antes de enviar.') + '</p>' +
          (a.estado === 'error_envio' ? '<p class="pp-msg">El último envío no salió. ' + esc((ultimaNota(a) || {}).nota || '') + ' Revísalo con la coordinación y vuelve a intentarlo.</p>' : '') +
          '<label class="pp-check"><input type="checkbox" id="confEnvio"> Revisé el portafolio y autorizo enviar esta solicitud al estudio.</label>' + err +
          '<div class="pp-actions"><button class="go ghost" type="button" data-acc="regresar">Regresar a revisión</button><button class="go" type="button" data-acc="enviar" disabled>Enviar al estudio</button></div></div>';
      case 'enviada':
      case 'respuesta':
        return '<label style="display:grid;gap:6px;font-size:14px">Respuesta del estudio<select id="resp" style="min-height:46px;background:var(--card);color:var(--white);border:1px solid var(--rule);border-radius:3px;padding:0 10px">' +
          Object.keys(RESPUESTAS).map(function (k) { return '<option value="' + k + '"' + (a.respuesta === k ? ' selected' : '') + '>' + esc(RESPUESTAS[k]) + '</option>'; }).join('') + '</select></label>' +
          nota + err + '<div class="pp-actions"><button class="go" type="button" data-acc="respuesta">Guardar respuesta</button></div>';
      default: return '';
    }
  }

  // Transiciones permitidas en el navegador (las reglas de Firestore repiten esta tabla).
  var TRANS = {
    alumno:   { retirar: [['pendiente', 'devuelta'], 'retirada'] },
    profesor: {
      tomar: [['pendiente'], 'en_revision'], aprobar: [['en_revision'], 'aprobada'], devolver: [['en_revision'], 'devuelta'],
      rechazar: [['en_revision'], 'rechazada'], regresar: [['aprobada', 'error_envio'], 'en_revision'],
      enviar: [['aprobada', 'error_envio'], 'enviando'], respuesta: [['enviada', 'respuesta'], 'respuesta']
    }
  };

  function accion(a, acc) {
    if (acc === 'corregir') { cerrar($('#dDetalle')); formulario(estudio(a.estudio_id), a); return; }
    var t = (TRANS[S.perfil] || {})[acc];
    if (!t || t[0].indexOf(a.estado) < 0) return;
    var nota = ($('#nota') && $('#nota').value.trim()) || '';
    var err = $('#accErr');
    if ((acc === 'devolver' || acc === 'rechazar') && nota.length < 10) { if (err) err.textContent = 'Escribe una nota de al menos 10 caracteres para el alumno.'; return; }
    if (/[<>{}]/.test(nota)) { if (err) err.textContent = 'La nota no puede llevar < > { }.'; return; }
    if (acc === 'enviar' && !($('#confEnvio') && $('#confEnvio').checked)) { if (err) err.textContent = 'Confirma que revisaste y autorizas el envío.'; return; }
    if (acc === 'retirar' && !window.confirm('¿Retirar esta solicitud? Ya no se revisará.')) return;

    var cambios = { estado: t[1] };
    if (acc === 'tomar') cambios.revisor = S.clave;
    if (acc === 'aprobar') cambios.aprobado_por = S.clave;
    if (acc === 'enviar') cambios.envio_autorizado_por = S.clave;
    if (acc === 'respuesta') cambios.respuesta = $('#resp').value;
    var evento = { estado: t[1], por: S.clave, nota: nota.slice(0, 800) };   // las reglas exigen la clave de quien actúa
    if (acc === 'enviar') evento.nota = 'Envío autorizado por el profesor.' + (nota ? ' ' + nota : '');
    if (LAEDAuth.demo) { cambios.historial = (a.historial || []).concat([Object.assign({ fecha: Date.now() }, evento)]); cambios.actualizado = Date.now(); }

    $$('[data-acc]', $('#ddCuerpo')).forEach(function (b) { b.disabled = true; });
    Store.cambiar(a, cambios, evento).then(recargar).then(function () {
      pintarEstudios(); detalle(a.id);
    }).catch(function () {
      if (err) err.textContent = 'No se guardó el cambio. Quizá otro profesor la movió antes; recarga la página para ver su estado actual.';
      $$('[data-acc]', $('#ddCuerpo')).forEach(function (b) { b.disabled = false; });
    });
  }

})();
