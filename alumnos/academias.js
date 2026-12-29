/* Comunidad LAED · Materiales de las academias (Guías).
   Lee de Firestore los recursos publicados que tienen academia y cuya audiencia incluye el rol de la persona.
   Los líderes de academia (perfiles_docentes/{uid}.lider, asignado por el administrador propietario)
   publican, guardan como borrador o archivan materiales de SU academia. Ser líder no da otros permisos.
   En demostración y en la vista de prueba no se leen ni se escriben datos reales. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var ROL = { alumno: 'alumno', egresado: 'exlaed', profesor: 'profesor' };
  var TIPOS = { guia: 'Guía', tutorial: 'Tutorial', plantilla: 'Plantilla', documento: 'Documento', video: 'Video', enlace: 'Enlace', docente: 'Material docente' };
  var S, FB, ACA = {}, LISTA = [], filtro = '', LIDER = [];

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function url(u) { return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>"']*)?$/.test(u || '') ? u : ''; }

  function iniciar(s) {
    S = s;
    var sec = $('academias'); if (!sec) return;
    sec.hidden = false;
    if (LAEDAuth.demo) {
      $('aca-lista').innerHTML = '<div class="empty"><b>Vista de demostración o de prueba.</b><p>Aquí aparecen los materiales que publican los líderes de academia. En esta vista no se muestran datos reales.</p></div>';
      return;
    }
    LAEDAuth.firebase().then(function (fb) {
      FB = fb;
      return FB.fs.getDocs(FB.fs.collection(FB.db, 'academias')).then(function (snap) {
        snap.docs.forEach(function (d) { ACA[d.id] = d.data(); });
      }).catch(function () {});
    }).then(cargar).then(function () { if (S.perfil === 'profesor') return formularioLider(); });
  }

  function cargar() {
    var f = FB.fs;
    var q = f.query(f.collection(FB.db, 'recursos'), f.where('estado', '==', 'publicado'), f.where('audiencia', 'array-contains', ROL[S.perfil] || 'alumno'));
    return f.getDocs(q).then(function (snap) {
      LISTA = snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }).filter(function (x) { return x.academia; })
        .sort(function (a, b) { return (b.actualizado && b.actualizado.toMillis ? b.actualizado.toMillis() : 0) - (a.actualizado && a.actualizado.toMillis ? a.actualizado.toMillis() : 0); });
      pintar();
    }).catch(function () {
      $('aca-lista').innerHTML = '<div class="empty"><b>No se pudieron cargar los materiales.</b><p>Revisa tu conexión y recarga la página.</p></div>';
    });
  }

  function nombre(id) { return (ACA[id] && ACA[id].nombre) || id; }

  function pintar() {
    var usadas = {}; LISTA.forEach(function (x) { usadas[x.academia] = 1; });
    var ids = Object.keys(usadas).sort(function (a, b) { return ((ACA[a] || {}).orden || 99) - ((ACA[b] || {}).orden || 99); });
    $('aca-filtro').innerHTML = ids.length > 1 ? ['<button type="button" data-a="" aria-pressed="' + (filtro === '') + '">Todas</button>'].concat(ids.map(function (id) {
      return '<button type="button" data-a="' + esc(id) + '" aria-pressed="' + (filtro === id) + '">' + esc(nombre(id)) + '</button>';
    })).join('') : '';
    var l = LISTA.filter(function (x) { return !filtro || x.academia === filtro; });
    $('aca-lista').innerHTML = l.length ? l.map(function (x) {
      var u = url(x.enlace);
      return '<article class="aca-card"><small>' + esc(nombre(x.academia)) + ' · ' + esc(TIPOS[x.tipo] || x.tipo) + '</small><h3>' + esc(x.titulo) + '</h3>' +
        (x.resumen ? '<p>' + esc(x.resumen) + '</p>' : '') +
        (u ? '<div class="go-row"><a class="go ghost" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">Abrir material</a></div>' : '') + '</article>';
    }).join('') : '<div class="empty"><b>Todavía no hay materiales de las academias.</b><p>Cuando los líderes de academia publiquen guías o plantillas, aparecerán aquí.</p></div>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#aca-filtro [data-a]'); if (!b) return;
    filtro = b.getAttribute('data-a'); pintar();
  });

  /* ── Líder de academia ── */
  function formularioLider() {
    var f = FB.fs;
    return f.getDoc(f.doc(FB.db, 'perfiles_docentes', S.uid)).then(function (d) {
      LIDER = d.exists() ? (d.data().lider || []) : [];
      if (!LIDER.length) return;
      var box = $('aca-lider'); box.hidden = false;
      box.innerHTML = '<h3>Publicar material de tu academia</h3>' +
        '<p class="aca-msg">Eres líder de ' + esc(LIDER.map(nombre).join(', ')) + '. Lo que publiques aparece aquí para las personas que elijas. Comparte un enlace a la guía, la plantilla o el video (Google Drive, YouTube u otra página con https).</p>' +
        '<form class="aca-form" id="aca-f" novalidate>' +
          '<label>Academia<select name="academia">' + LIDER.map(function (id) { return '<option value="' + esc(id) + '">' + esc(nombre(id)) + '</option>'; }).join('') + '</select></label>' +
          '<label>Tipo<select name="tipo">' + Object.keys(TIPOS).map(function (k) { return '<option value="' + k + '">' + TIPOS[k] + '</option>'; }).join('') + '</select></label>' +
          '<label class="ancho">Título<input name="titulo" maxlength="120" required></label>' +
          '<label class="ancho">Descripción breve<textarea name="resumen" maxlength="600" rows="3"></textarea></label>' +
          '<label class="ancho">Enlace (https)<input name="enlace" type="url" inputmode="url" required placeholder="https://"></label>' +
          '<fieldset class="ancho"><legend>Quién lo ve</legend>' +
            '<label><input type="checkbox" name="aud" value="alumno" checked> Alumnos</label>' +
            '<label><input type="checkbox" name="aud" value="profesor" checked> Profesores</label>' +
            '<label><input type="checkbox" name="aud" value="exlaed"> ExLAED</label></fieldset>' +
          '<p class="aca-msg ancho" id="aca-m" role="status" aria-live="polite"></p>' +
          '<div class="go-row ancho"><button class="go ghost" type="submit" data-estado="borrador">Guardar borrador</button><button class="go" type="submit" data-estado="publicado">Publicar</button></div>' +
        '</form><b>Tus materiales</b><ul class="aca-mios" id="aca-mios"></ul>';
      $('aca-f').addEventListener('submit', publicar);
      return misMateriales();
    }).catch(function () {});
  }

  function publicar(e) {
    e.preventDefault();
    var fm = $('aca-f'), m = $('aca-m'), estado = (e.submitter && e.submitter.getAttribute('data-estado')) || 'borrador';
    var v = { academia: fm.academia.value, tipo: fm.tipo.value, titulo: fm.titulo.value.trim(), resumen: fm.resumen.value.trim(), enlace: fm.enlace.value.trim() };
    var aud = [].slice.call(fm.querySelectorAll('[name=aud]:checked')).map(function (i) { return i.value; });
    m.className = 'aca-msg ancho err';
    if (LIDER.indexOf(v.academia) < 0) { m.textContent = 'Elige una academia de la que seas líder.'; return; }
    if (v.titulo.length < 3) { m.textContent = 'Escribe un título de al menos 3 caracteres.'; return; }
    if (!url(v.enlace)) { m.textContent = 'El enlace debe empezar con https:// y no llevar espacios.'; return; }
    if (!aud.length) { m.textContent = 'Elige al menos a quién va dirigido.'; return; }
    if (/[<>{}]/.test(v.titulo + v.resumen)) { m.textContent = 'El texto no puede llevar < > { }.'; return; }
    var f = FB.fs, ahora = f.serverTimestamp();
    var doc = Object.assign(v, { audiencia: aud, estado: estado, autor: S.uid, creado: ahora, actualizado: ahora });
    var ref = f.doc(f.collection(FB.db, 'recursos'));
    conBitacora(estado === 'publicado' ? 'publicar_recurso' : 'editar_recurso', ref.id,
      (estado === 'publicado' ? 'Material publicado: ' : 'Borrador guardado: ') + v.titulo + ' (' + nombre(v.academia) + ').', function (lote, id) {
        doc.ultimaAccion = id; lote.set(ref, doc);
      }).then(function () {
      fm.reset(); m.className = 'aca-msg ancho'; m.textContent = estado === 'publicado' ? 'Material publicado.' : 'Borrador guardado.';
      return Promise.all([cargar(), misMateriales()]);
    }).catch(function () { m.textContent = 'No se pudo guardar. Revisa los datos y tu conexión.'; });
  }

  function misMateriales() {
    var f = FB.fs;
    return f.getDocs(f.query(f.collection(FB.db, 'recursos'), f.where('autor', '==', S.uid))).then(function (snap) {
      var l = snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }).filter(function (x) { return x.academia && LIDER.indexOf(x.academia) >= 0; });
      var EST = { borrador: 'Borrador', publicado: 'Publicado', archivado: 'Archivado' };
      $('aca-mios').innerHTML = l.length ? l.map(function (x) {
        var acc = x.estado === 'publicado' ? ['archivado', 'Archivar'] : ['publicado', x.estado === 'archivado' ? 'Volver a publicar' : 'Publicar'];
        return '<li><span>' + esc(x.titulo) + ' · ' + esc(nombre(x.academia)) + ' · ' + esc(EST[x.estado] || x.estado) + '</span>' +
          '<button class="go ghost" type="button" data-rec="' + esc(x.id) + '" data-est="' + acc[0] + '">' + acc[1] + '</button></li>';
      }).join('') : '<li>Todavía no publicas materiales.</li>';
      [].forEach.call($('aca-mios').querySelectorAll('[data-rec]'), function (b) {
        b.addEventListener('click', function () {
          b.disabled = true;
          var rid = b.getAttribute('data-rec'), est = b.getAttribute('data-est'), x = l.filter(function (r) { return r.id === rid; })[0] || {};
          conBitacora(est === 'archivado' ? 'archivar_recurso' : 'publicar_recurso', rid, (est === 'archivado' ? 'Material archivado: ' : 'Material publicado: ') + (x.titulo || ''),
            function (lote, id) { lote.update(f.doc(FB.db, 'recursos', rid), { estado: est, actualizado: f.serverTimestamp(), ultimaAccion: id }); })
            .then(function () { return Promise.all([cargar(), misMateriales()]); })
            .catch(function () { b.disabled = false; $('aca-m').className = 'aca-msg ancho err'; $('aca-m').textContent = 'No se pudo cambiar el estado.'; });
        });
      });
    });
  }

  // Cada publicación o cambio de estado queda en la bitácora de la administración, en la misma escritura.
  function conBitacora(accion, rid, detalle, cambios) {
    var f = FB.fs, lote = f.writeBatch(FB.db);
    var id = 'acc_' + (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 24) : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
    lote.set(f.doc(FB.db, 'auditoria', id), { accion: accion, actor: S.uid, objetivo: 'recursos/' + rid, detalle: String(detalle).slice(0, 500), fecha: f.serverTimestamp() });
    cambios(lote, id);
    return lote.commit();
  }

  window.LAEDAcademias = { iniciar: iniciar };
})();
