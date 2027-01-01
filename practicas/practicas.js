/* ─────────────────────────────────────────────────────────────
   LAED · PRÁCTICAS PROFESIONALES (practicas.js)

   El portal es una herramienta de REGISTRO, EVIDENCIA Y SEGUIMIENTO.
   No envía solicitudes a ningún estudio ni aplica en nombre del alumno:
   el alumno escribe o aplica por su cuenta y después registra lo que envió.

   Dos modalidades:
   · convenio  El alumno escribió a un estudio con convenio LAED y NO tuvo respuesta.
               Registra ese contacto con evidencia y su profesor da continuidad al caso.
   · externa   El alumno aplicó por su cuenta a otra empresa o vacante.
               Registra la aplicación con evidencia y su profesor la coteja.

   Estados (las reglas de Firestore repiten esta tabla):
     registrado ─profesor→ en_seguimiento ─profesor→ cerrada (con resultado)
         │   └─profesor→ devuelta ─alumno (con evidencia nueva)→ registrado
         └─profesor→ no_valida            alumno: registrado|devuelta → retirada → registrado
   Nada avanza solo: cada cambio lo hace una persona y queda en el historial.

   Cada registro nace con su evidencia (practicas/{id}/evidencias/{eid}): imagen o PDF
   pequeño guardado en Firestore (el plan sin costo no incluye Storage). El id del
   registro es «clave__modalidad-estudio» o «clave__externa-empresa-puesto»: no hay duplicados.
   Los registros anteriores al 29/12/2026 (formato v1) se muestran como historial, sin acciones.

   Modo demostración (solo en localhost): todo se guarda en localStorage de este navegador.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var ESTADOS = {
    registrado:     'Por revisar',
    devuelta:       'Devuelto para completar',
    en_seguimiento: 'En seguimiento',
    cerrada:        'Seguimiento cerrado',
    no_valida:      'Evidencia no válida',
    retirada:       'Retirado por el alumno'
  };
  // Formato anterior (solo lectura).
  var ESTADOS_V1 = { pendiente: 'Pendiente', en_revision: 'En revisión', devuelta: 'Devuelta', aprobada: 'Aprobada', enviando: 'Enviando',
    enviada: 'Enviada', respuesta: 'Con respuesta', rechazada: 'No aprobada', retirada: 'Retirada', error_envio: 'Error al enviar' };
  var RESULTADOS = { respondio: 'El estudio respondió', entrevista: 'Entrevista', aceptada: 'Aceptado en prácticas', no_seleccionada: 'No seleccionado', sin_respuesta: 'Sin respuesta del estudio' };
  var MEDIOS = { correo: 'Correo electrónico', plataforma: 'Plataforma o portal de empleo', formulario: 'Formulario del estudio o empresa', otro: 'Otro' };
  var MODALIDAD = { convenio: 'Convenio LAED · contacto sin respuesta', externa: 'Aplicación externa' };
  var PASOS = [['registrado', 'Registrado'], ['revision', 'Cotejo del profesor'], ['en_seguimiento', 'En seguimiento'], ['cerrada', 'Cerrado']];
  var DEMO_KEY = 'laed-practicas-demo-v2', DEMO_EV = 'laed-practicas-demo-ev-v2';
  var COOLDOWN_MS = 60 * 1000;
  var MAX_PDF = 650000, MAX_DATOS = 900000;

  var S = null, DATA = null, APPS = [];
  var cargaInicio = 0, filtroKpi = '';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>"']*)?$/.test(u || '') ? u : ''; }
  function fecha(ms) { try { return new Date(ms).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } }
  function dia(ms) { try { return new Date(ms).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function slug(t, max) { return norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max || 40).replace(/-+$/, ''); }
  function abrir(d) { if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function cerrar(d) { if (!d) return; if (d.close) d.close(); else d.removeAttribute('open'); }
  function estudio(id) { return DATA ? (DATA.estudios || []).filter(function (e) { return e.id === id; })[0] : null; }
  function esProf() { return S && S.perfil === 'profesor'; }
  function esDuenio() { return S && S.admin === 'principal'; }
  // Semestres de prácticas: PER.actual es el semestre en curso (los registros nuevos quedan en él);
  // PER.mios son los semestres donde este profesor es responsable. Solo ellos ven y atienden esos registros.
  var PER = { actual: null, mios: [], nombres: {} };
  // Atiende el responsable del semestre en curso: los registros de su semestre y los abiertos de semestres anteriores.
  // El responsable de un semestre anterior conserva la consulta de los suyos, sin acciones.
  function responsableDe(a) {
    return esProf() && !!PER.actual && PER.mios.indexOf(PER.actual) >= 0 && esV2(a)
      && (a.periodo === PER.actual || ['registrado', 'devuelta', 'en_seguimiento'].indexOf(a.estado) >= 0);
  }
  function nombrePeriodo(id) {
    if (!id) return 'Sin semestre asignado';
    if (/^(PR|OT)\d{2}$/.test(id)) return (id.slice(0, 2) === 'PR' ? 'Primavera 20' : 'Otoño 20') + id.slice(2) + ' (' + id + ')';
    return PER.nombres[id] || id;
  }
  var PLAZO_HABILES = 5;   // días hábiles para cotejar un registro nuevo
  function habilesDesde(ms) {
    if (!ms) return 0; var d = new Date(ms), hoy = new Date(), n = 0; d.setHours(0, 0, 0, 0); hoy.setHours(0, 0, 0, 0);
    while (d < hoy) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) n++; }
    return n;
  }
  function atrasado(a) {
    if (!esV2(a) || a.estado !== 'registrado') return 0;
    var h = (a.historial || []).filter(function (x) { return x.estado === 'registrado'; }).pop();
    var n = habilesDesde(h ? h.fecha : a.creado); return n > PLAZO_HABILES ? n : 0;
  }
  function F(n) { return document.querySelector('#fReg [name="' + n + '"]'); }
  function esV2(a) { return a && a.v === 2; }
  function mios() { return APPS.filter(function (a) { return a.matricula === S.clave; }); }
  // El id lleva el semestre: no se registra dos veces lo mismo en un semestre, pero sí un nuevo intento en otro.
  function idRegistro(clave) { return S.clave + '__' + clave + '__' + PER.actual; }
  function claveConvenio(e) { return 'convenio-' + e.id; }
  function claveExterna(empresa, puesto) { return 'externa-' + (slug(empresa, 40) || 'empresa') + '-' + (slug(puesto, 40) || 'puesto'); }
  function registroDe(id) { return APPS.filter(function (a) { return a.id === id; })[0]; }
  function abierto(a) { return esV2(a) && ['registrado', 'devuelta', 'en_seguimiento'].indexOf(a.estado) >= 0; }
  /* Registro vigente del alumno con este estudio o empresa: el abierto o retirado (se retoma ese mismo),
     o el de este semestre. Si solo hay registros cerrados de semestres anteriores, puede registrar un nuevo intento. */
  function vigenteDe(clave) {
    return mios().filter(function (a) { return a.clave_registro === clave || a.id === S.clave + '__' + clave; })
      .sort(function (a, b) { return (b.actualizado || 0) - (a.actualizado || 0); })
      .filter(function (a) { return abierto(a) || a.estado === 'retirada' || (a.periodo && a.periodo === PER.actual); })[0] || null;
  }

  /* ── ALMACÉN ───────────────────────────────────────────────── */
  var Store = LAEDAuth.demo ? demoStore() : fireStore();

  function demoStore() {
    function leer(k) { try { return JSON.parse(localStorage.getItem(k)) || (k === DEMO_EV ? {} : []); } catch (e) { return k === DEMO_EV ? {} : []; } }
    function guardar(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
    return {
      listar: function () { var a = leer(DEMO_KEY); return Promise.resolve(esProf() ? a : a.filter(function (x) { return x.matricula === S.clave; })); },
      crear: function (id, doc, evid) {
        var a = leer(DEMO_KEY);
        if (a.some(function (x) { return x.id === id; })) return Promise.reject({ code: 'permission-denied' });
        var ev = leer(DEMO_EV); ev[id + '/' + evid.id] = evid.doc; guardar(DEMO_EV, ev);
        doc.id = id; doc.creado = doc.actualizado = Date.now(); doc.periodo = doc.periodo || 'PR27';
        doc.historial = [{ estado: 'registrado', por: S.clave, fecha: Date.now(), nota: doc._nota || '' }]; delete doc._nota;
        a.push(doc); guardar(DEMO_KEY, a);
        return Promise.resolve(doc);
      },
      cambiar: function (app, cambios, evento, evid) {
        var a = leer(DEMO_KEY);
        if (evid) { var ev = leer(DEMO_EV); ev[app.id + '/' + evid.id] = evid.doc; guardar(DEMO_EV, ev); }
        a.forEach(function (x, i) {
          if (x.id !== app.id) return;
          var c = Object.assign({}, cambios);
          if (evid) c.evidencias = (x.evidencias || []).concat([evid.id]);
          c.historial = (x.historial || []).concat([Object.assign({ fecha: Date.now() }, evento)]);
          c.actualizado = Date.now();
          a[i] = Object.assign({}, x, c);
        });
        guardar(DEMO_KEY, a);
        return Promise.resolve();
      },
      evidencia: function (app, eid) { return Promise.resolve(leer(DEMO_EV)[app.id + '/' + eid] || null); },
      contactos: function () { return Promise.resolve(null); },   // en demostración y vista de prueba no se leen contactos reales
      periodos: function () { return Promise.resolve({ actual: 'PR27', mios: esProf() ? ['PR27'] : [], nombres: {} }); }
    };
  }

  function fireStore() {
    function aMs(x) {
      ['creado', 'actualizado', 'fecha_envio'].forEach(function (k) { if (x[k] && x[k].toMillis) x[k] = x[k].toMillis(); });
      (x.historial || []).forEach(function (h) { if (h.fecha && h.fecha.toMillis) h.fecha = h.fecha.toMillis(); });
      return x;
    }
    return {
      listar: function () {
        return LAEDAuth.firebase().then(function (fb) {
          var f = fb.fs, col = f.collection(fb.db, 'practicas');
          var docs = function (snap) { return snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return aMs(x); }); };
          // Alumno: solo los suyos. Un filtro sin orderBy para no requerir un índice compuesto; se ordena aquí.
          if (!esProf()) return f.getDocs(f.query(col, f.where('matricula', '==', S.clave))).then(docs);
          // Propietario: todos, para consultar. Solo atiende los de semestres donde es responsable.
          if (esDuenio()) return f.getDocs(f.query(col, f.orderBy('actualizado', 'desc'), f.limit(500))).then(docs);
          // Profesor: solo los registros de los semestres donde es responsable (las reglas no le dejan leer otros).
          // Profesor: los registros de los semestres de los que es responsable y, si es el responsable del semestre en curso,
          // también los abiertos de semestres anteriores (prácticas que siguen de un semestre al siguiente).
          var qs = PER.mios.map(function (id) { return f.query(col, f.where('periodo', '==', id)); });
          if (PER.actual && PER.mios.indexOf(PER.actual) >= 0) ['registrado', 'devuelta', 'en_seguimiento'].forEach(function (e) { qs.push(f.query(col, f.where('estado', '==', e))); });
          return Promise.all(qs.map(function (q) { return f.getDocs(q).then(docs); })).then(function (l) {
            var vistos = {}; return [].concat.apply([], l).filter(function (a) { if (vistos[a.id]) return false; vistos[a.id] = 1; return true; });
          });
        });
      },
      // Registro y evidencia se escriben juntos: las reglas no aceptan uno sin el otro.
      crear: function (id, doc, evid) {
        return LAEDAuth.firebase().then(function (fb) {
          var f = fb.fs, b = f.writeBatch(fb.db), ahora = f.serverTimestamp();
          var nota = doc._nota || ''; delete doc._nota;
          var d = Object.assign({}, doc, { creado: ahora, actualizado: ahora, fecha_envio: f.Timestamp.fromMillis(doc.fecha_envio),
            historial: [{ estado: 'registrado', por: S.clave, fecha: f.Timestamp.now(), nota: nota }] });
          b.set(f.doc(fb.db, 'practicas', id), d);
          b.set(f.doc(fb.db, 'practicas', id, 'evidencias', evid.id), Object.assign({}, evid.doc, { creado: ahora }));
          return b.commit().then(function () { doc.id = id; return doc; });
        });
      },
      cambiar: function (app, cambios, evento, evid) {
        return LAEDAuth.firebase().then(function (fb) {
          var f = fb.fs, b = f.writeBatch(fb.db);
          var c = Object.assign({}, cambios, { actualizado: f.serverTimestamp(), historial: f.arrayUnion(Object.assign({}, evento, { fecha: f.Timestamp.now() })) });
          if (c.fecha_envio) c.fecha_envio = f.Timestamp.fromMillis(c.fecha_envio);
          if (evid) {
            c.evidencias = (app.evidencias || []).concat([evid.id]);
            b.set(f.doc(fb.db, 'practicas', app.id, 'evidencias', evid.id), Object.assign({}, evid.doc, { creado: f.serverTimestamp() }));
          }
          b.update(f.doc(fb.db, 'practicas', app.id), c);
          return b.commit();
        });
      },
      periodos: function () {
        return LAEDAuth.firebase().then(function (fb) {
          var f = fb.fs, r = { actual: null, mios: [], nombres: {} };
          var act = f.getDoc(f.doc(fb.db, 'sistema', 'periodo_practicas')).then(function (d) { r.actual = d.exists() ? d.data().id : null; }).catch(function () {});
          var mis = !esProf() ? Promise.resolve() : f.getDocs(f.query(f.collection(fb.db, 'periodos'), f.where('responsable', '==', S.uid))).then(function (snap) {
            snap.docs.forEach(function (d) { r.mios.push(d.id); r.nombres[d.id] = d.data().nombre; });
          });
          var todos = esDuenio() ? f.getDocs(f.collection(fb.db, 'periodos')).then(function (snap) { snap.docs.forEach(function (d) { r.nombres[d.id] = d.data().nombre; }); }) : Promise.resolve();
          return Promise.all([act, mis, todos]).then(function () {
            if (r.actual && !r.nombres[r.actual]) return f.getDoc(f.doc(fb.db, 'periodos', r.actual)).then(function (d) { if (d.exists()) r.nombres[r.actual] = d.data().nombre; return r; });
            return r;
          });
        });
      },
      evidencia: function (app, eid) {
        return LAEDAuth.firebase().then(function (fb) {
          return fb.fs.getDoc(fb.fs.doc(fb.db, 'practicas', app.id, 'evidencias', eid)).then(function (d) { return d.exists() ? d.data() : null; });
        });
      },
      // Contactos activos del estudio con convenio (los administra el propietario; las reglas solo dejan leerlos a profesores).
      contactos: function (estudioId) {
        return LAEDAuth.firebase().then(function (fb) {
          var f = fb.fs;
          return f.getDocs(f.query(f.collection(fb.db, 'estudios_privado', estudioId, 'contactos'), f.where('estado', '==', 'activo')))
            .then(function (q) { return q.docs.map(function (d) { return d.data(); }); });
        });
      }
    };
  }

  /* ── ARRANQUE ──────────────────────────────────────────────── */
  LAEDAuth.guard({
    titulo: 'Prácticas <span>profesionales</span>',
    texto: 'Entra con tu cuenta de Comunidad LAED. Si eres alumno de 7.º semestre en adelante, aquí registras los contactos y aplicaciones que ya enviaste; si eres profesor, aquí revisas su evidencia y das seguimiento.',
    textoEn: 'Sign in with your LAED Community account. Students from 7th semester on log the contacts and applications they already sent; faculty review the evidence and follow up.',
    opciones: ['alumno', 'profesor'],
    onReady: iniciar
  });

  function iniciar(sesion) {
    S = sesion;
    $('#who').textContent = S.correo + ' · ' + (esProf() ? 'Profesor' : 'Alumno');
    $$('.pp-tabs [role=tab]').forEach(function (b) { b.addEventListener('click', function () { tab(b.id); }); });
    // Flechas, Inicio y Fin recorren las pestañas visibles (patrón de tablist de la WAI-ARIA, como en Bolsa y Festivales)
    document.querySelector('.pp-tabs').addEventListener('keydown', function (e) {
      var l = $$('.pp-tabs [role=tab]').filter(function (b) { return !b.hidden; }), i = l.indexOf(document.activeElement), k = -1;
      if (i < 0) return;
      if (e.key === 'ArrowRight') k = (i + 1) % l.length; else if (e.key === 'ArrowLeft') k = (i - 1 + l.length) % l.length;
      else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = l.length - 1; else return;
      e.preventDefault(); l[k].focus(); tab(l[k].id);
    });
    if (window.LAEDVacantesPracticas) LAEDVacantesPracticas.iniciar();
    if ((location.hash || '') === '#vacantes') tab('t-vac');
    $('#out').addEventListener('click', function () { LAEDAuth.signOut(); location.reload(); });
    $('#demoNote').hidden = !LAEDAuth.demo || !!LAEDAuth.prueba;   // en la vista de prueba del propietario ya hay una banda
    $$('[data-close]').forEach(function (b) { b.addEventListener('click', function () { cerrar(b.closest('dialog')); }); });
    if (!S.clave) {
      $$('[data-rol]').forEach(function (b) { b.hidden = true; });
      $('#gConv').innerHTML = '<p class="pp-empty">Tu cuenta no tiene clave asignada en el padrón, así que no puede registrar ni revisar prácticas. Escribe a la coordinación de LAED.</p>';
      return;
    }
    $$('[data-rol]').forEach(function (b) { b.hidden = b.getAttribute('data-rol') !== S.perfil; });
    var nueva = $('#nuevaExterna'); if (nueva) nueva.addEventListener('click', function () { formulario({ modalidad: 'externa' }); });

    LAEDAuth.catalogo('estudios', './estudios.json').then(function (d) {
      DATA = d;
      prepararFiltros();
      pintarEstudios();
      return Store.periodos().catch(function () { return PER; }).then(function (p) { PER = p; avisoPeriodo(); return recargar(); }).then(function () {
        if (window.LAEDVacantesPracticas) LAEDVacantesPracticas.repintar();
        var h = (location.hash || '').slice(1);
        if (esProf() && h !== 'vacantes') tab('t-panel');
        if (h === 'mis' && !esProf()) tab('t-mias');
        else if (h && estudio(h)) verEstudio(h);
      });
    }).catch(function () {
      $('#gConv').innerHTML = '<p class="pp-empty">No se pudo cargar el directorio de estudios. Recarga la página; si sigue igual, avisa a la coordinación.</p>';
    });
  }

  function avisoPeriodo() {
    var box = $('#pPeriodo'); if (!box) return;
    if (!esProf()) {
      box.hidden = !!PER.actual;
      box.textContent = 'La coordinación todavía no abre el semestre de prácticas en el portal. Puedes revisar los estudios y las vacantes; podrás registrar tus contactos y aplicaciones cuando se abra.';
      return;
    }
    box.hidden = false;
    box.textContent = PER.mios.length
      ? (PER.mios.indexOf(PER.actual) >= 0
          ? 'Eres responsable de prácticas de ' + nombrePeriodo(PER.actual) + '. Atiendes sus registros y los que siguen abiertos de semestres anteriores.'
          : 'Este semestre no eres responsable de prácticas.')
        + (PER.mios.filter(function (p) { return p !== PER.actual; }).length ? ' Consultas, sin acciones, los registros de ' + PER.mios.filter(function (p) { return p !== PER.actual; }).map(nombrePeriodo).join(', ') + '.' : '')
        + (esDuenio() ? ' Como administrador propietario también ves los demás registros, solo para consulta.' : '')
      : esDuenio() ? 'No eres responsable de prácticas en ningún semestre. Ves todos los registros solo para consulta; para el seguimiento completo usa «Supervisión» en el panel de administración.'
      : 'No eres responsable de prácticas en ningún semestre, así que no tienes registros que revisar. El administrador propietario asigna a los responsables de cada semestre.';
  }

  function tab(id) {
    $$('.pp-tabs [role=tab]').forEach(function (b) {
      var on = b.id === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
      $('#' + b.getAttribute('aria-controls')).hidden = !on;
    });
  }

  function recargar() {
    return Store.listar().then(function (a) {
      APPS = a.sort(function (x, y) { return (y.actualizado || 0) - (x.actualizado || 0); });
      pintarMias(); pintarPanel(); if (DATA) pintarEstudios();
    }).catch(function () {
      var m = '<p class="pp-empty">No se pudieron cargar los registros. Revisa tu conexión y recarga la página.</p>';
      $('#listaMias').innerHTML = m; $('#listaPanel').innerHTML = m;
    });
  }

  /* ── ESTUDIOS ──────────────────────────────────────────────── */
  function prepararFiltros() {
    var areas = $('#fArea'), ciudades = $('#fCiudad'), set = {};
    (DATA.areas || []).forEach(function (a) { areas.insertAdjacentHTML('beforeend', '<option>' + esc(a) + '</option>'); });
    DATA.estudios.forEach(function (e) { var c = (e.ciudad || '').split(/[,(]/)[0].trim(); if (c && c !== 'Por confirmar') set[c] = 1; });
    Object.keys(set).sort().forEach(function (c) { ciudades.insertAdjacentHTML('beforeend', '<option>' + esc(c) + '</option>'); });
    ['#q', '#fArea', '#fCiudad', '#fConv'].forEach(function (s) { $(s).addEventListener('input', pintarEstudios); $(s).addEventListener('change', pintarEstudios); });
  }

  // Un solo manejador para tarjetas, ventanas, vacantes y listas.
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-ver],[data-registrar],[data-det]'); if (!t || t.disabled) return;
    if (t.hasAttribute('data-ver')) verEstudio(t.getAttribute('data-ver'));
    else if (t.hasAttribute('data-det')) { cerrar(t.closest('dialog')); detalle(t.getAttribute('data-det')); }
    else registrarDesde(t);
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
    if (window.LAEDVacantesPracticas) LAEDVacantesPracticas.repintar();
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
      '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async"' + (e.logo ? '' : ' data-auto="1"') + ' data-logo="1"></span>';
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
  // Sin manejadores en línea (CSP): load y error no burbujean, así que se escuchan en fase de captura.
  document.addEventListener('load', function (e) { var i = e.target; if (i && i.matches && i.matches('img[data-logo]')) window.LAEDLogoAjusta(i); }, true);
  document.addEventListener('error', function (e) { var i = e.target; if (i && i.matches && i.matches('img[data-logo]')) window.LAEDLogoFalla(i); }, true);
  function insignia(e) {
    var v = vigente(e);
    return v === 'vigente' ? '<span class="badge b-conv">Convenio LAED · vigente</span>'
         : v === 'porconfirmar' ? '<span class="badge b-conv">Convenio LAED</span> <span class="badge b-pend">Vigencia por confirmar</span>'
         : '<span class="badge b-sin">Sin convenio</span>';
  }
  /* Registro existente de este alumno con este estudio (para no duplicar y mostrar su estado). */
  function registroConvenio(e) { return S && S.clave ? vigenteDe(claveConvenio(e)) : null; }

  function tarjeta(e) {
    var r = !esProf() && registroConvenio(e);
    return '<article class="pp-card' + (e.convenio ? ' conv' : '') + '" data-id="' + esc(e.id) + '">' +
      '<button type="button" class="pp-card-main" data-ver="' + esc(e.id) + '" aria-label="Ver ' + esc(e.nombre) + ' y cómo postularte">' +
      '<span class="pp-top">' + logo(e) + '<span><h3>' + esc(e.nombre) + '</h3><span class="pp-meta">' + esc(e.ciudad) + ' · ' + esc(e.tipo) + '</span></span></span>' +
      '<p>' + esc(e.perfil) + '</p>' +
      '<span class="pp-chips">' + (e.areas || []).slice(0, 4).map(function (a) { return '<span class="chip">' + esc(a) + '</span>'; }).join('') + '</span>' +
      '</button>' +
      '<span class="pp-foot"><span>' + insignia(e) + '</span>' +
      (r ? '<button type="button" class="st st-' + esc(r.estado) + ' pp-st-btn" data-det="' + esc(r.id) + '">' + esc(ESTADOS[r.estado] || r.estado) + '</button>'
         : '<button type="button" class="go ghost pp-sol" data-ver="' + esc(e.id) + '">Cómo postularte</button>') +
      '</span></article>';
  }

  /* Pasos que ve el alumno en la ficha de cada estudio. Nunca dicen que LAED envía o gestiona la solicitud. */
  function pasosEstudio(e) {
    var cp = e.contacto_publico || {};
    var correo = cp.correo && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(cp.correo) ? cp.correo : '', url = safeUrl(cp.url), sitio = safeUrl(e.sitio);
    var dondeContacto = correo ? 'Contacto que publica el estudio: <b>' + esc(correo) + '</b>.'
      : url ? 'El estudio recibe solicitudes en <a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">su página de vacantes</a>.'
      : sitio ? 'Busca su contacto de prácticas o vacantes en <a href="' + esc(sitio) + '" target="_blank" rel="noopener noreferrer">su sitio web</a>.'
      : 'Busca su contacto de prácticas o vacantes en su sitio web o redes.';
    if (e.convenio) {
      return '<ol class="pp-pasos">' +
        '<li><b>Escríbele tú al estudio</b> desde tu correo UDEM, con el enlace a tu portafolio o demo reel y el área que te interesa. ' + dondeContacto + '</li>' +
        '<li><b>Guarda la evidencia</b>: una captura o PDF del correo enviado donde se vean el destinatario, la fecha y el asunto.</li>' +
        '<li><b>Si no recibes respuesta</b>, registra aquí ese contacto. Tu profesor revisa la evidencia y da continuidad al caso.</li>' +
        '</ol><p class="pp-note">Si el estudio te responde, sigue la conversación directamente con él. No necesitas registrar nada.</p>';
    }
    return '<ol class="pp-pasos">' +
      '<li><b>Aplica por tu cuenta</b>: este estudio no tiene convenio con LAED. ' + dondeContacto + '</li>' +
      '<li><b>Guarda la evidencia</b>: el correo enviado o la confirmación de la plataforma.</li>' +
      '<li><b>Registra tu aplicación aquí</b> y adjunta la evidencia. Tu profesor la coteja y actualiza el seguimiento.</li>' +
      '</ol>';
  }
  function botonEstudio(e) {
    if (esProf()) return '<button class="go" type="button" disabled title="Solo los alumnos registran contactos y aplicaciones">' + (e.convenio ? 'Registrar contacto sin respuesta' : 'Registrar aplicación') + '</button>';
    var r = e.convenio ? registroConvenio(e) : null;
    if (r && esV2(r)) return '<button class="go ghost" type="button" data-det="' + esc(r.id) + '">Ver mi registro (' + esc(ESTADOS[r.estado]) + ')</button>';
    return e.convenio
      ? '<button class="go" type="button" data-registrar="convenio" data-estudio="' + esc(e.id) + '">Registrar contacto sin respuesta</button>'
      : '<button class="go" type="button" data-registrar="externa" data-empresa="' + esc(e.nombre) + '">Registrar aplicación</button>';
  }

  function verEstudio(id) {
    var e = estudio(id); if (!e) return;
    var sitio = safeUrl(e.sitio);
    var dd = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
    $('#deCuerpo').innerHTML =
      '<button type="button" class="pp-x" data-close aria-label="Cerrar">×</button>' +
      '<div class="pp-top">' + logo(e) + '<div><div class="lbl" style="margin:0">' + esc(e.tipo) + '</div><h2 id="deTitulo">' + esc(e.nombre) + '</h2></div></div>' +
      '<div>' + insignia(e) + '</div>' +
      '<p>' + esc(e.perfil) + '</p>' +
      '<dl class="pp-dl">' +
        dd('Ciudad', esc(e.ciudad)) +
        dd('Áreas de trabajo', (e.areas || []).length ? (e.areas || []).map(esc).join(' · ') : '') +
        dd('Software', (e.software || []).map(esc).join(' · ')) +
        dd('Vigencia del convenio', e.convenio ? (e.vigencia ? 'Hasta ' + esc(e.vigencia) : 'Por confirmar con la coordinación') : '') +
        dd('Sitio', sitio ? '<a href="' + esc(sitio) + '" target="_blank" rel="noopener noreferrer">' + esc(sitio.replace(/^https:\/\//, '')) + '</a>' : '') +
      '</dl>' +
      '<div class="lbl" style="margin:6px 0 0">Cómo postularte</div>' + pasosEstudio(e) +
      (esProf() ? '<p class="pp-note">Los alumnos registran aquí ' + (e.convenio ? 'los contactos sin respuesta con este estudio' : 'sus aplicaciones a este estudio') + ', con evidencia. Los ves en «Seguimiento».</p>' : '') +
      '<div class="pp-actions"><button class="go ghost" type="button" data-close>Cerrar</button>' + botonEstudio(e) + '</div>';
    $$('[data-close]', $('#deCuerpo')).forEach(function (b) { b.addEventListener('click', function () { cerrar($('#dEstudio')); }); });
    abrir($('#dEstudio'));
  }

  /* Botón para las vacantes de prácticas (vacantes-practicas.js). */
  function convenioDe(nombre) {
    if (!DATA) return null;
    var n = norm(nombre).replace(/[^a-z0-9]+/g, ' ').trim();
    return (DATA.estudios || []).filter(function (e) {
      return e.convenio && vigente(e) !== 'vencido' && [e.nombre, e.bolsa].some(function (x) { return x && norm(x).replace(/[^a-z0-9]+/g, ' ').trim() === n; });
    })[0] || null;
  }
  function botonVacante(p) {
    var conv = convenioDe(p.estudio);
    if (conv) return botonEstudio(conv);
    if (esProf()) return '';
    var r = S && S.clave ? vigenteDe(claveExterna(p.estudio, p.puesto)) : null;
    if (r) return '<button class="go ghost" type="button" data-det="' + esc(r.id) + '">Ver mi registro (' + esc(ESTADOS[r.estado] || r.estado) + ')</button>';
    return '<button class="go ghost" type="button" data-registrar="externa" data-empresa="' + esc(p.estudio) + '" data-puesto="' + esc(p.puesto) + '" data-url="' + esc(safeUrl(p.url)) + '">Ya apliqué: registrar aplicación</button>';
  }
  window.LAEDPracticas = { convenioDe: convenioDe, botonVacante: botonVacante };

  function registrarDesde(t) {
    if (esProf()) return;
    cerrar($('#dEstudio'));
    if (t.getAttribute('data-registrar') === 'convenio') formulario({ modalidad: 'convenio', estudio: estudio(t.getAttribute('data-estudio')) });
    else formulario({ modalidad: 'externa', empresa: t.getAttribute('data-empresa') || '', puesto: t.getAttribute('data-puesto') || '', url: t.getAttribute('data-url') || '' });
  }

  /* ── REGISTRO (ALUMNO) ─────────────────────────────────────── */
  var EVID = null;   // evidencia lista para guardar: { id, doc }
  function formulario(o, previa) {
    var f = $('#fReg'), conv = o.modalidad === 'convenio';
    if (conv && !o.estudio) return;
    if (!previa) {
      var ya = (o.empresa || conv) && vigenteDe(conv ? claveConvenio(o.estudio) : claveExterna(o.empresa, o.puesto));
      if (ya && esV2(ya)) { detalle(ya.id); return; }
    }
    f.reset(); EVID = null;
    f.setAttribute('data-modalidad', o.modalidad);
    f.setAttribute('data-estudio', conv ? o.estudio.id : '');
    f.setAttribute('data-previa', previa ? previa.id : '');
    $('#frLbl').textContent = MODALIDAD[o.modalidad];
    $('#frTitulo').textContent = previa ? 'Completar registro · ' + previa.empresa : conv ? o.estudio.nombre : 'Registrar aplicación';
    $('#frIntro').innerHTML = conv
      ? 'Registra este contacto <b>solo si ya escribiste al estudio y no te ha respondido</b>. Tu profesor revisará la evidencia y dará continuidad al caso. El portal no envía nada al estudio.'
      : 'Registra tu aplicación <b>después de enviarla</b>. Tu profesor cotejará la evidencia con los datos que escribas aquí. El portal no envía nada a la empresa.';
    $$('[data-solo]', f).forEach(function (el) { el.hidden = el.getAttribute('data-solo') !== o.modalidad; });
    F('empresa').value = conv ? o.estudio.nombre : (previa ? previa.empresa : o.empresa || '');
    F('empresa').readOnly = conv || !!previa;
    F('puesto').value = previa ? previa.puesto || '' : o.puesto || '';
    F('puesto').readOnly = false;
    F('vacante_url').value = previa ? previa.vacante_url || '' : o.url || '';
    F('contacto').placeholder = conv ? 'practicas@estudio.com' : 'Correo, plataforma o formulario donde aplicaste';
    $('#frContactoLbl').firstChild.textContent = conv ? 'Correo o contacto al que escribiste' : 'Dónde aplicaste';
    var hoy = new Date(); F('fecha_envio').max = hoy.toISOString().slice(0, 10);
    if (previa) {
      ['nombre', 'correo', 'contacto', 'portafolio'].forEach(function (k) { if (previa[k]) F(k).value = previa[k]; });
      F('semestre').value = String(previa.semestre || '');
      F('medio').value = previa.medio || 'correo';
      if (previa.fecha_envio) F('fecha_envio').value = new Date(previa.fecha_envio).toISOString().slice(0, 10);
    } else if (/@udem\.edu(\.mx)?$/.test(S.correo || '')) F('correo').value = S.correo;
    $('#frEvMsg').textContent = '';
    $('#frErr').textContent = '';
    $('#frBtn').disabled = false; $('#frBtn').textContent = previa ? 'Registrar de nuevo' : conv ? 'Registrar contacto' : 'Registrar aplicación';
    cargaInicio = Date.now();
    abrir($('#dRegistro'));
  }

  /* Evidencia: imagen (se reduce en el navegador) o PDF pequeño. Se guarda como data URL. */
  function leerComo(file) { return new Promise(function (ok, mal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = mal; r.readAsDataURL(file); }); }
  function reducirImagen(dataUrl) {
    return new Promise(function (ok, mal) {
      var img = new Image();
      img.onload = function () {
        var lado = 1800, calidad = 0.85, out;
        do {
          var k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
          var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          out = c.toDataURL('image/jpeg', calidad);
          lado = Math.round(lado * 0.85); calidad = Math.max(0.5, calidad - 0.08);
        } while (out.length > MAX_DATOS && lado > 500);
        out.length > MAX_DATOS ? mal(new Error('grande')) : ok(out);
      };
      img.onerror = function () { mal(new Error('imagen')); };
      img.src = dataUrl;
    });
  }
  function prepararEvidencia(file) {
    EVID = null;
    var msg = $('#frEvMsg');
    if (!file) { msg.textContent = ''; return Promise.resolve(); }
    var esPdf = file.type === 'application/pdf', esImg = /^image\/(jpeg|png|webp)$/.test(file.type);
    if (!esPdf && !esImg) { msg.textContent = 'Sube una imagen JPG, PNG o WebP, o un PDF.'; return Promise.resolve(); }
    if (esPdf && file.size > MAX_PDF) { msg.textContent = 'El PDF pesa más de 650 KB. Exporta solo la página del correo o sube una captura de pantalla.'; return Promise.resolve(); }
    msg.textContent = 'Preparando la evidencia…';
    return leerComo(file).then(function (d) { return esPdf ? d : reducirImagen(d); }).then(function (datos) {
      var id = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      EVID = { id: id, doc: { matricula: S.clave, tipo: esPdf ? 'pdf' : 'imagen', nombre: file.name.replace(/[<>{}\\]/g, '').slice(0, 120) || 'evidencia', datos: datos, bytes: Math.round(datos.length * 0.75) } };
      msg.textContent = 'Evidencia lista: ' + EVID.doc.nombre + ' (' + Math.round(EVID.doc.bytes / 1024) + ' KB).';
    }).catch(function () { msg.textContent = 'No se pudo leer el archivo. Prueba con una captura de pantalla en JPG o PNG.'; });
  }
  $('#fReg [name="evidencia"]').addEventListener('change', function () { prepararEvidencia(this.files[0]); });

  var DESECHABLES = /@(mailinator|yopmail|guerrillamail|10minutemail|tempmail|temp-mail|trashmail|sharklasers|getnada|dispostable|maildrop|throwawaymail|fakeinbox)\./i;
  var ACORTADORES = /(bit\.ly|tinyurl|t\.co\/|goo\.gl|ow\.ly|is\.gd|buff\.ly|cutt\.ly|rebrand\.ly|shorturl)/i;
  var NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{2,80}$/;
  var SIN_SIMBOLOS = /[<>{}\\]/;

  function validar(conv, previa) {
    var fe = F('fecha_envio').value ? new Date(F('fecha_envio').value + 'T12:00:00').getTime() : NaN;
    var v = {
      nombre: F('nombre').value.trim().replace(/\s+/g, ' '),
      correo: F('correo').value.trim().toLowerCase(),
      semestre: parseInt(F('semestre').value, 10),
      empresa: F('empresa').value.trim(),
      puesto: F('puesto').value.trim(),
      vacante_url: F('vacante_url').value.trim(),
      contacto: F('contacto').value.trim(),
      medio: F('medio').value,
      fecha_envio: fe,
      portafolio: F('portafolio').value.trim(),
      nota_alumno: F('nota').value.trim()
    };
    if (F('sitio_web').value) return { error: 'No se pudo registrar.' };                         // honeypot
    if (Date.now() - cargaInicio < 4000) return { error: 'Revisa tus datos antes de registrar.' };
    if (!NOMBRE.test(v.nombre)) return { error: 'Escribe tu nombre completo (solo letras).', campo: 'nombre' };
    if (!/^[^@\s]+@udem\.edu(\.mx)?$/.test(v.correo) || DESECHABLES.test(v.correo)) return { error: 'Usa tu correo institucional (@udem.edu o @udem.edu.mx).', campo: 'correo' };
    if (!(v.semestre >= 7 && v.semestre <= 10)) return { error: 'Las prácticas son para alumnos desde 7.º semestre: elige tu semestre.', campo: 'semestre' };
    if (!conv && (v.empresa.length < 2 || SIN_SIMBOLOS.test(v.empresa))) return { error: 'Escribe el nombre de la empresa o estudio.', campo: 'empresa' };
    if (!conv && (v.puesto.length < 2 || SIN_SIMBOLOS.test(v.puesto))) return { error: 'Escribe el puesto o la convocatoria a la que aplicaste.', campo: 'puesto' };
    if (v.vacante_url && (!safeUrl(v.vacante_url) || ACORTADORES.test(v.vacante_url))) return { error: 'El enlace a la vacante debe ser un enlace https directo.', campo: 'vacante_url' };
    if (v.contacto.length < 3 || SIN_SIMBOLOS.test(v.contacto)) return { error: conv ? 'Escribe el correo o contacto al que le escribiste al estudio.' : 'Escribe dónde aplicaste: correo, plataforma o formulario.', campo: 'contacto' };
    if (!MEDIOS[v.medio]) return { error: 'Elige cómo enviaste tu solicitud.', campo: 'medio' };
    if (!(v.fecha_envio > 0) || v.fecha_envio > Date.now() + 864e5 || v.fecha_envio < Date.now() - 395 * 864e5) return { error: 'Escribe la fecha en que enviaste tu solicitud (no puede ser futura).', campo: 'fecha_envio' };
    if (v.portafolio && (!safeUrl(v.portafolio) || ACORTADORES.test(v.portafolio))) return { error: 'El portafolio debe ser un enlace https directo, sin acortadores.', campo: 'portafolio' };
    if (v.nota_alumno.length > 800 || /(https?:|www\.|[<>{}])/i.test(v.nota_alumno)) return { error: 'El comentario no puede llevar enlaces ni símbolos < > { } y debe tener menos de 800 caracteres.', campo: 'nota' };
    if (!EVID) return { error: 'Adjunta la evidencia del envío: sin ella no se puede registrar.', campo: 'evidencia' };
    if (conv && !F('sin_respuesta').checked) return { error: 'Registra el contacto solo si ya escribiste al estudio y no te respondió: marca la casilla.', campo: 'sin_respuesta' };
    if (!F('confirmo').checked) return { error: 'Confirma que tú enviaste la solicitud y que la evidencia corresponde a ese envío.', campo: 'confirmo' };
    return { v: v };
  }

  $('#fReg').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = this, err = $('#frErr'), btn = $('#frBtn');
    var conv = f.getAttribute('data-modalidad') === 'convenio';
    var e = conv ? estudio(f.getAttribute('data-estudio')) : null;
    var previa = registroDe(f.getAttribute('data-previa'));
    var r = validar(conv, previa);
    if (r.error) { err.textContent = r.error; if (r.campo && F(r.campo) && F(r.campo).focus) F(r.campo).focus(); return; }
    var v = r.v;
    var clave = previa ? previa.clave_registro : conv ? claveConvenio(e) : claveExterna(v.empresa, v.puesto);
    var id = previa ? previa.id : idRegistro(clave);
    if (!previa && !PER.actual) { err.textContent = 'La coordinación todavía no abre el semestre de prácticas en el portal. Inténtalo más adelante o pregunta a tu profesor.'; return; }
    if (!previa) {
      var ya = vigenteDe(clave) || registroDe(id);
      if (ya) { err.textContent = 'Ya registraste ' + (conv ? 'un contacto con este estudio' : 'esta aplicación') + '. Ábrelo en «Mis registros».'; return; }
      var ultima = Math.max.apply(null, [0].concat(mios().map(function (a) { return a.creado || 0; })));
      if (Date.now() - ultima < COOLDOWN_MS) { err.textContent = 'Espera un minuto antes de hacer otro registro.'; return; }
    }
    btn.disabled = true; btn.textContent = 'Registrando…'; err.textContent = '';
    var datos = {
      nombre: v.nombre, correo: v.correo, semestre: v.semestre, contacto: v.contacto, medio: v.medio, fecha_envio: v.fecha_envio,
      portafolio: v.portafolio || null, nota_alumno: v.nota_alumno, puesto: conv ? '' : v.puesto, vacante_url: v.vacante_url || null
    };
    var op = previa
      ? Store.cambiar(previa, Object.assign({ estado: 'registrado' }, datos), { estado: 'registrado', por: S.clave, nota: v.nota_alumno || 'Registro completado con evidencia nueva.' }, EVID)
      : Store.crear(id, Object.assign({
          v: 2, modalidad: conv ? 'convenio' : 'externa', clave_registro: clave, matricula: S.clave, periodo: PER.actual,
          estudio_id: conv ? e.id : null, empresa: conv ? e.nombre : v.empresa, sin_respuesta: conv,
          evidencias: [EVID.id], estado: 'registrado', resultado: null, revisor: null, _nota: v.nota_alumno
        }, datos), EVID);
    op.then(function () { cerrar($('#dRegistro')); return recargar(); }).then(function () {
      tab('t-mias'); detalle(id);
    }).catch(function (ex) {
      var c = ex && ex.code ? String(ex.code).replace(/^firestore\//, '') : '';
      err.textContent = c === 'permission-denied'
        ? 'No se pudo registrar. Revisa que tu semestre sea 7.º o más, que la fecha no sea futura y que no hayas registrado esto antes. Si todo está bien, avisa a tu profesor.'
        : 'No se pudo registrar. Revisa tu conexión e inténtalo de nuevo.';
      btn.disabled = false; btn.textContent = previa ? 'Registrar de nuevo' : conv ? 'Registrar contacto' : 'Registrar aplicación';
    });
  });

  /* ── LISTAS ────────────────────────────────────────────────── */
  function etiqueta(a) { return esV2(a) ? ESTADOS[a.estado] || a.estado : 'Registro anterior · ' + (ESTADOS_V1[a.estado] || a.estado); }
  function chipEstado(a) {
    var t = etiqueta(a) + (a.estado === 'cerrada' && a.resultado ? ': ' + RESULTADOS[a.resultado] : '');
    return '<span class="st st-' + esc(esV2(a) ? a.estado : 'anterior') + '">' + esc(t) + '</span>';
  }
  function pasos(a) {
    if (!esV2(a) || ['no_valida', 'retirada'].indexOf(a.estado) >= 0) return '';
    var idx = { registrado: 1, devuelta: 1, en_seguimiento: 2, cerrada: 3 }[a.estado];
    return '<ol class="pp-steps pp-steps4" aria-label="Seguimiento">' + PASOS.map(function (p, i) {
      return '<li class="' + (i < idx ? 'done' : i === idx ? 'now' : '') + '"' + (i === idx ? ' aria-current="step"' : '') + '>' + esc(p[1]) + '</li>';
    }).join('') + '</ol>';
  }
  function ultimaNota(a) { var h = (a.historial || []).filter(function (x) { return x.nota && x.por !== a.matricula; }); return h.length ? h[h.length - 1] : null; }
  function nombreRegistro(a) { return esV2(a) ? a.empresa + (a.puesto ? ' · ' + a.puesto : '') : (a.estudio_nombre || 'Solicitud anterior'); }

  function pintarMias() {
    if (esProf()) return;
    var mias = mios();
    var pend = mias.filter(function (a) { return a.estado === 'devuelta'; }).length;
    $('#nMias').textContent = pend ? pend : mias.length ? mias.length : '';
    $('#listaMias').innerHTML = mias.length ? mias.map(function (a) {
      var n = ultimaNota(a);
      return '<article class="pp-app"><div class="pp-app-h"><h3>' + esc(nombreRegistro(a)) + '</h3>' + chipEstado(a) + '</div>' +
        '<span class="pp-meta">' + esc(esV2(a) ? MODALIDAD[a.modalidad] : 'Formato anterior') + '</span>' + pasos(a) +
        (n && ['devuelta', 'no_valida', 'en_seguimiento', 'cerrada'].indexOf(a.estado) >= 0 ? '<p class="pp-msg"><b>Nota de tu profesor:</b> ' + esc(n.nota) + '</p>' : '') +
        '<div class="pp-app-h"><span class="pp-meta">Actualizado ' + esc(fecha(a.actualizado)) + '</span>' +
        '<button class="go' + (a.estado === 'devuelta' ? '' : ' ghost') + '" type="button" data-det="' + esc(a.id) + '">' + (a.estado === 'devuelta' ? 'Completar' : 'Ver detalle') + '</button></div></article>';
    }).join('') : '<p class="pp-empty">Todavía no registras ningún contacto ni aplicación. Primero escribe al estudio o aplica a la vacante; después registra aquí lo que enviaste, con su evidencia.</p>';
  }

  /* ── SEGUIMIENTO (PROFESOR) ────────────────────────────────── */
  function pintarPanel() {
    if (!esProf()) return;
    var sel = $('#pEstado');
    if (sel.options.length === 1) {
      Object.keys(ESTADOS).forEach(function (k) { sel.insertAdjacentHTML('beforeend', '<option value="' + k + '">' + esc(ESTADOS[k]) + '</option>'); });
      sel.insertAdjacentHTML('beforeend', '<option value="atrasado">Más de ' + PLAZO_HABILES + ' días hábiles sin cotejar</option><option value="anterior">Registros anteriores</option>');
      $('#pq').addEventListener('input', pintarPanel);
      $('#pMod').addEventListener('change', pintarPanel);
      sel.addEventListener('change', function () { filtroKpi = ''; pintarPanel(); });
    }
    var v2s = APPS.filter(esV2), cuenta = {};
    var atr = v2s.filter(atrasado).length;
    v2s.forEach(function (a) { cuenta[a.estado] = (cuenta[a.estado] || 0) + 1; });
    $('#nPanel').textContent = cuenta.registrado ? cuenta.registrado : '';
    cuenta.atrasado = atr;
    $('#kpis').innerHTML = [['registrado', 'Por revisar'], ['atrasado', 'Más de ' + PLAZO_HABILES + ' días hábiles sin cotejar'], ['devuelta', 'Devueltos al alumno'], ['en_seguimiento', 'En seguimiento'], ['cerrada', 'Cerrados'], ['no_valida', 'No válidos']].map(function (k) {
      return '<button type="button" data-k="' + k[0] + '" aria-pressed="' + (filtroKpi === k[0]) + '"><b>' + (cuenta[k[0]] || 0) + '</b><span>' + k[1] + '</span></button>';
    }).join('');
    $$('#kpis button').forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-k'); filtroKpi = filtroKpi === k ? '' : k; $('#pEstado').value = filtroKpi; pintarPanel(); }); });
    var q = norm($('#pq').value), est = $('#pEstado').value, mod = $('#pMod').value;
    var lista = APPS.filter(function (a) {
      if (est === 'atrasado' ? !atrasado(a) : est === 'anterior' ? esV2(a) : est && (!esV2(a) || a.estado !== est)) return false;
      if (mod && (!esV2(a) || a.modalidad !== mod)) return false;
      return !q || norm([a.nombre, a.correo, a.empresa, a.puesto, a.estudio_nombre].join(' ')).indexOf(q) >= 0;
    });
    var prio = { registrado: 0, en_seguimiento: 1, devuelta: 2 };
    lista.sort(function (x, y) { return (esV2(x) && prio[x.estado] != null ? prio[x.estado] : 9) - (esV2(y) && prio[y.estado] != null ? prio[y.estado] : 9) || (x.creado || 0) - (y.creado || 0); });
    $('#listaPanel').innerHTML = lista.length ? lista.map(function (a) {
      var tipo = esV2(a) ? '<span class="pp-mod pp-mod-' + a.modalidad + '">' + (a.modalidad === 'convenio' ? 'Convenio LAED' : 'Externa') + '</span>' : '<span class="pp-mod">Anterior</span>';
      return '<article class="pp-app"><div class="pp-app-h"><h3>' + esc(a.nombre) + ' <small class="pp-meta">' + esc(a.semestre) + '.º semestre</small></h3>' + chipEstado(a) + '</div>' +
        '<div class="pp-app-h"><span class="pp-meta">' + tipo + ' ' + esc(nombreRegistro(a)) + ' · registrado ' + esc(fecha(a.creado)) + ' · ' + esc(nombrePeriodo(a.periodo)) +
        (atrasado(a) ? ' · <b class="pp-atraso">' + atrasado(a) + ' días hábiles sin cotejar</b>' : '') + '</span>' +
        (responsableDe(a) && a.estado === 'registrado' && esV2(a) ? '<button class="go" type="button" data-det="' + esc(a.id) + '">Cotejar evidencia</button>' : '<button class="go ghost" type="button" data-det="' + esc(a.id) + '">' + (responsableDe(a) ? 'Abrir' : 'Consultar') + '</button>') + '</div></article>';
    }).join('') : '<p class="pp-empty">Ningún registro coincide con este filtro.</p>';
  }

  /* ── DETALLE Y ACCIONES ───────────────────────────────────── */
  function detalle(id) {
    var a = registroDe(id); if (!a) return;
    var dd = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
    var enlace = function (u) { u = safeUrl(u); return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(u.replace(/^https:\/\//, '')) + '</a>' : ''; };
    var conv = esV2(a) && a.modalidad === 'convenio';
    $('#ddCuerpo').innerHTML =
      '<button type="button" class="pp-x" data-close aria-label="Cerrar">×</button>' +
      '<div class="lbl" style="margin:0">' + esc(esV2(a) ? MODALIDAD[a.modalidad] : 'Registro anterior (formato previo)') + '</div>' +
      '<h2 id="ddTitulo">' + esc(esProf() ? a.nombre : nombreRegistro(a)) + '</h2>' +
      '<div>' + chipEstado(a) + '</div>' + pasos(a) +
      (esV2(a) ? '' : '<p class="pp-note">Este registro es del formato anterior del portal. Se conserva como historial y ya no admite cambios.</p>') +
      '<dl class="pp-dl">' +
        dd('Alumno', esc(a.nombre) + ' · ' + esc(a.semestre) + '.º semestre') +
        dd('Correo UDEM', esc(a.correo)) +
        dd(conv ? 'Estudio con convenio' : 'Empresa', esc(a.empresa || a.estudio_nombre)) +
        dd('Puesto', esc(a.puesto)) +
        dd('Vacante', enlace(a.vacante_url)) +
        dd(conv ? 'Escribió a' : 'Aplicó en', esc(a.contacto)) +
        dd('Medio', esc(MEDIOS[a.medio])) +
        dd('Fecha de envío', a.fecha_envio ? esc(dia(a.fecha_envio)) : '') +
        dd('Sin respuesta', conv ? 'El alumno declara que escribió al estudio y no recibió respuesta.' : '') +
        dd('Portafolio', enlace(a.portafolio)) +
        dd('Resultado', a.resultado ? esc(RESULTADOS[a.resultado]) : '') +
        dd('Periodo de prácticas', esc(nombrePeriodo(a.periodo))) +
      '</dl>' +
      (esV2(a) ? '<div class="lbl" style="margin:4px 0 0">Evidencia del envío</div><div class="pp-evs" id="ddEvs">' +
        (a.evidencias || []).map(function (eid, i) { return '<button type="button" class="go ghost" data-ev="' + esc(eid) + '">Ver evidencia ' + (i + 1) + (i === a.evidencias.length - 1 && a.evidencias.length > 1 ? ' (la más reciente)' : '') + '</button>'; }).join('') +
        '</div><div class="pp-ev" id="ddEv" hidden></div>' : '') +
      '<div class="lbl" style="margin:4px 0 0">Historial</div>' +
      '<ul class="pp-hist">' + (a.historial || []).map(function (h) {
        return '<li><b>' + esc(esV2(a) ? ESTADOS[h.estado] || h.estado : ESTADOS_V1[h.estado] || h.estado) + '</b> · ' + esc(quien(h, a)) + ' · ' + esc(fecha(h.fecha)) + (h.nota ? '<br>' + esc(h.nota) : '') + '</li>';
      }).join('') + '</ul>' + (esV2(a) ? (esProf() ? (responsableDe(a) ? accionesProfesor(a) : '<p class="pp-note">Solo consulta. Lo coteja y le da seguimiento el responsable de prácticas del semestre en curso.</p>') : accionesAlumno(a)) : '');

    $$('[data-close]', $('#ddCuerpo')).forEach(function (b) { b.addEventListener('click', function () { cerrar($('#dDetalle')); }); });
    $$('[data-acc]', $('#ddCuerpo')).forEach(function (b) { b.addEventListener('click', function () { accion(a, b.getAttribute('data-acc')); }); });
    $$('[data-ev]', $('#ddCuerpo')).forEach(function (b) { b.addEventListener('click', function () { verEvidencia(a, b.getAttribute('data-ev')); }); });
    var chk = $('#cotejo'); if (chk) chk.addEventListener('change', function () { $('[data-acc=validar]').disabled = !chk.checked; });
    if (responsableDe(a) && conv && ['registrado', 'en_seguimiento'].indexOf(a.estado) >= 0 && a.estudio_id) pintarContactos(a);
    abrir($('#dDetalle'));
  }

  var REL = { practicas: 'Contacto de prácticas', responsable_convenio: 'Responsable del convenio', reclutamiento: 'Reclutamiento o RR. HH.', otro: 'Otro' };
  function pintarContactos(a) {
    var box = document.createElement('div'); box.className = 'pp-guard'; box.id = 'ddContactos';
    box.innerHTML = '<b>Contactos del estudio para dar seguimiento</b><p class="pp-meta">Solo los ven los profesores. Los administra el administrador propietario.</p><p class="pp-meta">Cargando…</p>';
    var ref = $('#ddCuerpo .pp-guard') || $('#ddCuerpo .pp-hist');
    ref.parentNode.insertBefore(box, ref.nextSibling);
    Store.contactos(a.estudio_id).then(function (lista) {
      var p = box.lastChild;
      if (lista === null) { p.textContent = 'En la vista de prueba o de demostración no se muestran los contactos reales.'; return; }
      if (!lista.length) { p.textContent = 'Este estudio todavía no tiene contactos activos. Pide al administrador propietario que los registre en el panel.'; return; }
      var ul = document.createElement('ul'); ul.className = 'pp-hist';
      lista.forEach(function (c) {
        var li = document.createElement('li');
        var b = document.createElement('b'); b.textContent = c.nombre;
        li.appendChild(b);
        li.appendChild(document.createTextNode(' · ' + [REL[c.relacion], c.cargo].filter(Boolean).join(' · ')));
        li.appendChild(document.createElement('br'));
        var m = document.createElement('a'); m.href = 'mailto:' + encodeURIComponent(c.correo).replace('%40', '@'); m.textContent = c.correo;
        li.appendChild(m);
        if (c.telefono) li.appendChild(document.createTextNode(' · ' + c.telefono));
        if (c.otros) { li.appendChild(document.createElement('br')); li.appendChild(document.createTextNode(c.otros)); }
        ul.appendChild(li);
      });
      box.replaceChild(ul, p);
    }).catch(function () { box.lastChild.textContent = 'No se pudieron cargar los contactos. Revisa tu conexión.'; });
  }

  function verEvidencia(a, eid) {
    var box = $('#ddEv'); box.hidden = false; box.innerHTML = '<p class="pp-meta">Cargando evidencia…</p>';
    Store.evidencia(a, eid).then(function (d) {
      if (!d || !/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(d.datos || '')) { box.innerHTML = '<p class="pp-err">No se encontró esta evidencia.</p>'; return; }
      if (d.tipo === 'imagen') { box.innerHTML = '<img src="' + d.datos + '" alt="Evidencia del envío: ' + esc(d.nombre) + '"><p class="pp-meta">' + esc(d.nombre) + '</p>'; return; }
      // PDF: se abre en otra pestaña como archivo temporal (los navegadores bloquean abrir data: directamente).
      fetch(d.datos).then(function (r) { return r.blob(); }).then(function (b) {
        var u = URL.createObjectURL(b);
        box.innerHTML = '<p><a class="go ghost" href="' + u + '" target="_blank" rel="noopener">Abrir PDF: ' + esc(d.nombre) + '</a></p>';
      });
    }).catch(function () { box.innerHTML = '<p class="pp-err">No se pudo cargar la evidencia. Revisa tu conexión.</p>'; });
  }

  /* El historial guarda la clave de quien actuó; en pantalla se muestra su papel, no su clave. */
  function quien(h, a) {
    if (h.por === 'Sistema') return 'Sistema';
    if (h.por === a.matricula) return 'Alumno';
    return h.por === S.clave ? 'Tú (profesor)' : 'Profesor';
  }

  function campoNota(etq, ayuda) {
    return '<label class="pp-campo">' + etq + (ayuda ? ' <small class="pp-meta">' + ayuda + '</small>' : '') + '<textarea id="nota" maxlength="800" rows="3"></textarea></label>';
  }
  var ERR = '<p class="pp-err" role="alert" id="accErr"></p>';

  function accionesAlumno(a) {
    switch (a.estado) {
      case 'registrado':
        return '<p class="pp-note">Tu profesor revisará la evidencia. Si falta algo, te devolverá el registro con una nota.</p><div class="pp-actions"><button class="go bad" type="button" data-acc="retirar">Retirar registro</button></div>';
      case 'devuelta':
        return '<p class="pp-note">Tu profesor necesita que completes el registro: lee su nota en el historial, adjunta una evidencia nueva y regístralo de nuevo.</p><div class="pp-actions"><button class="go bad" type="button" data-acc="retirar">Retirar registro</button><button class="go" type="button" data-acc="corregir">Completar y registrar de nuevo</button></div>';
      case 'retirada':
        return '<p class="pp-note">Retiraste este registro. Si volviste a escribir o a aplicar, puedes registrarlo de nuevo con la evidencia del nuevo envío.</p><div class="pp-actions"><button class="go ghost" type="button" data-acc="corregir">Registrar de nuevo</button></div>';
      case 'en_seguimiento':
        return campoNota('Novedad para tu profesor', '(por ejemplo, si el estudio o la empresa ya te respondió)') + ERR + '<div class="pp-actions"><button class="go" type="button" data-acc="novedad">Agregar novedad</button></div>';
      default: return '';
    }
  }

  function accionesProfesor(a) {
    var conv = a.modalidad === 'convenio';
    switch (a.estado) {
      case 'registrado':
        return '<div class="pp-guard"><b>Cotejo de evidencia</b>' +
          '<p class="pp-note">Abre la evidencia y comprueba que muestre el envío del alumno: ' + (conv ? 'el correo dirigido al estudio' : 'el correo o la confirmación de la plataforma') + ', la fecha registrada y ' + (conv ? 'el estudio' : 'la empresa y el puesto') + '. ' +
          (conv ? 'Si coincide, el caso pasa a seguimiento: el alumno escribió y no tuvo respuesta, y te toca darle continuidad.' : 'Si coincide, queda cotejada y registras el resultado cuando lo conozcas.') + '</p>' +
          '<label class="pp-check"><input type="checkbox" id="cotejo"> Revisé la evidencia y corresponde a este envío del alumno.</label>' +
          campoNota('Nota', '(obligatoria para devolver o marcar como no válida)') + ERR +
          '<div class="pp-actions"><button class="go bad" type="button" data-acc="no_valida">Evidencia no válida</button><button class="go ghost" type="button" data-acc="devolver">Devolver para completar</button>' +
          '<button class="go" type="button" data-acc="validar" disabled>' + (conv ? 'Evidencia válida: dar seguimiento' : 'Evidencia válida: registrar cotejo') + '</button></div></div>';
      case 'en_seguimiento':
        return campoNota('Nota de seguimiento', '(qué hiciste o qué sigue; el alumno la ve)') + ERR +
          '<div class="pp-actions"><button class="go ghost" type="button" data-acc="nota">Agregar nota</button></div>' +
          '<div class="pp-guard"><b>Cerrar seguimiento</b><label class="pp-campo">Resultado<select id="resultado">' +
          Object.keys(RESULTADOS).map(function (k) { return '<option value="' + k + '">' + esc(RESULTADOS[k]) + '</option>'; }).join('') + '</select></label>' +
          '<div class="pp-actions"><button class="go" type="button" data-acc="cerrar">Cerrar con este resultado</button></div></div>';
      default: return '';
    }
  }

  // Transiciones permitidas en el navegador (las reglas de Firestore repiten esta tabla).
  var TRANS = {
    alumno:   { retirar: [['registrado', 'devuelta'], 'retirada'], novedad: [['en_seguimiento'], 'en_seguimiento'] },
    profesor: { validar: [['registrado'], 'en_seguimiento'], devolver: [['registrado'], 'devuelta'], no_valida: [['registrado'], 'no_valida'],
                nota: [['en_seguimiento'], 'en_seguimiento'], cerrar: [['en_seguimiento'], 'cerrada'] }
  };
  var MINIMO_NOTA = { devolver: 10, no_valida: 10, nota: 10, novedad: 5 };

  function accion(a, acc) {
    if (acc === 'corregir') {
      cerrar($('#dDetalle'));
      formulario(a.modalidad === 'convenio' ? { modalidad: 'convenio', estudio: estudio(a.estudio_id) || { id: a.estudio_id, nombre: a.empresa } } : { modalidad: 'externa', empresa: a.empresa, puesto: a.puesto, url: a.vacante_url }, a);
      return;
    }
    if (esProf() && !responsableDe(a)) return;
    var t = (TRANS[S.perfil] || {})[acc];
    if (!t || t[0].indexOf(a.estado) < 0) return;
    var nota = ($('#nota') && $('#nota').value.trim()) || '', err = $('#accErr');
    if (MINIMO_NOTA[acc] && nota.length < MINIMO_NOTA[acc]) { if (err) err.textContent = 'Escribe una nota de al menos ' + MINIMO_NOTA[acc] + ' caracteres.'; return; }
    if (/[<>{}]/.test(nota)) { if (err) err.textContent = 'La nota no puede llevar < > { }.'; return; }
    if (acc === 'validar' && !($('#cotejo') && $('#cotejo').checked)) { if (err) err.textContent = 'Confirma que revisaste la evidencia.'; return; }
    if (acc === 'retirar' && !window.confirm('¿Retirar este registro? Tu profesor ya no lo revisará.')) return;

    var cambios = {};
    if (t[1] !== a.estado) cambios.estado = t[1];
    if (acc === 'validar') { cambios.revisor = S.clave; nota = nota || 'Evidencia cotejada.'; }
    if (acc === 'cerrar') cambios.resultado = $('#resultado').value;
    var evento = { estado: t[1], por: S.clave, nota: nota.slice(0, 800) };   // las reglas exigen la clave de quien actúa

    $$('[data-acc]', $('#ddCuerpo')).forEach(function (b) { b.disabled = true; });
    Store.cambiar(a, cambios, evento).then(recargar).then(function () { detalle(a.id); }).catch(function () {
      if (err) err.textContent = 'No se guardó el cambio. Quizá otra persona lo modificó antes; recarga la página para ver su estado actual.';
      $$('[data-acc]', $('#ddCuerpo')).forEach(function (b) { b.disabled = false; });
    });
  }
})();
