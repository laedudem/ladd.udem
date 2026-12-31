/* Comunidad LAED · Recursos de profesores (Guías y herramientas).
   - Todos los perfiles con cuenta ven los recursos PUBLICADOS cuya audiencia incluye su rol.
   - Solo los profesores autorizados por el administrador propietario (perfiles_docentes/{uid}.subir) suben,
     editan, ordenan, reemplazan y eliminan SUS recursos. Las reglas de Firestore repiten cada restricción.
   - El archivo se manda en partes a subidas/{id}; el procesador lo guarda en la carpeta institucional de Drive,
     pone la miniatura de PDF y documentos y deja una evaluación que solo ve el administrador.
   - Nada se publica sin la revisión del administrador. Esta página nunca lee la evaluación ni notas internas. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var ROL = { alumno: 'alumno', egresado: 'exlaed', profesor: 'profesor' };
  var TIPOS = { guia: 'Guía', tutorial: 'Tutorial', plantilla: 'Plantilla', documento: 'Documento', video: 'Video', docente: 'Material docente' };
  var DISCIPLINAS = ['Modelado 3D', 'Texturizado y materiales', 'Iluminación 3D', 'Animación 3D', 'Arte conceptual', 'Animación 2D', 'Storyboard',
    'Game Art / 3D videojuegos', 'Unreal Engine', 'Rigging', 'Character FX', 'FX / VFX'];
  var SOFTWARE = ['Autodesk Maya', 'Blender', 'Maxon ZBrush', 'Adobe Substance 3D Painter', 'Adobe Substance 3D Designer', 'Houdini', 'Marvelous Designer',
    'Unreal Engine 5', 'SpeedTree', 'Gaea', 'Toon Boom Harmony', 'Katana', 'Arnold', 'RenderMan', 'Nuke', 'Adobe After Effects', 'Adobe Photoshop', 'Perforce'];
  var ALCANCE = { comunidad: 'Toda la comunidad LAED', materia: 'Una materia', grupo: 'Un grupo o clase' };
  /* Estado tal como lo ve el profesor: sin evaluación ni notas internas */
  var ESTADO = { borrador: 'Borrador', subiendo: 'Procesando el archivo', en_revision: 'En revisión', publicado: 'Publicado',
    restringido: 'No publicado en la comunidad', ajustes: 'Requiere ajustes', archivado: 'Archivado', eliminar: 'Eliminando' };
  /* Formatos que la plataforma muestra (vista previa de Drive) y límite por tipo; iguales a los del procesador */
  var MB = 1048576, LIMITE = { image: 10 * MB, video: 50 * MB, audio: 25 * MB, application: 25 * MB, text: 5 * MB };
  var ACEPTA = '.pdf,.jpg,.jpeg,.png,.webp,.gif,.mp4,.mov,.webm,.mp3,.wav,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip';
  var MIME_EXT = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
    mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', txt: 'text/plain', zip: 'application/zip',
    doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  var PARTE = 650000;   // bytes por parte (en base64 quedan < 900 000 caracteres, el límite de las reglas)

  var S, FB, LISTA = [], MIOS = [], filtro = '', editando = null;

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function driveId(r) { return r && r.archivo && /^[A-Za-z0-9_-]{10,80}$/.test(r.archivo.driveId || '') ? r.archivo.driveId : ''; }
  function https(u) { return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>"']*)?$/.test(u || '') ? u : ''; }
  function mini(u) { return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : ''; }
  function kb(b) { return b >= MB ? (b / MB).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function ms(t) { return t && t.toMillis ? t.toMillis() : 0; }

  function iniciar(s) {
    S = s;
    var sec = $('recursos-profes'); if (!sec) return;
    sec.hidden = false;
    if (LAEDAuth.demo) {
      $('rp-lista').innerHTML = '<div class="empty"><b>Vista de demostración o de prueba.</b><p>Aquí aparecen los recursos que publican los profesores autorizados. En esta vista no se muestran datos reales.</p></div>';
      return;
    }
    LAEDAuth.firebase().then(function (fb) { FB = fb; return cargar(); })
      .then(function () { if (S.perfil === 'profesor') return autorizado(); });
  }

  /* ── Recursos publicados (todos los perfiles) ── */
  function cargar() {
    var f = FB.fs;
    var q = f.query(f.collection(FB.db, 'recursos'), f.where('estado', '==', 'publicado'), f.where('audiencia', 'array-contains', ROL[S.perfil] || 'alumno'));
    return f.getDocs(q).then(function (snap) {
      LISTA = snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }).filter(function (x) { return x.origen === 'carga'; })
        .sort(function (a, b) { return ms(b.actualizado) - ms(a.actualizado); });
      pintar();
    }).catch(function () {
      $('rp-lista').innerHTML = '<div class="empty"><b>No se pudieron cargar los recursos.</b><p>Revisa tu conexión y recarga la página.</p></div>';
    });
  }
  function pintar() {
    var usadas = {}; LISTA.forEach(function (x) { if (x.disciplina) usadas[x.disciplina] = 1; });
    var ds = DISCIPLINAS.filter(function (d) { return usadas[d]; });
    $('rp-filtro').innerHTML = ds.length > 1 ? ['<button type="button" data-d="" aria-pressed="' + (filtro === '') + '">Todas</button>'].concat(ds.map(function (d) {
      return '<button type="button" data-d="' + esc(d) + '" aria-pressed="' + (filtro === d) + '">' + esc(d) + '</button>';
    })).join('') : '';
    var l = LISTA.filter(function (x) { return !filtro || x.disciplina === filtro; });
    $('rp-cuenta').textContent = l.length ? l.length + (l.length === 1 ? ' recurso' : ' recursos') : '';
    $('rp-lista').innerHTML = l.length ? l.map(tarjeta).join('') :
      '<div class="empty"><b>Todavía no hay recursos de profesores.</b><p>Cuando la coordinación publique los materiales que suben los profesores, aparecerán aquí.</p></div>';
  }
  function tarjeta(x) {
    var m = mini(x.miniatura), video = /^video\//.test((x.archivo || {}).mime || '');
    var meta = [x.autorNombre, x.disciplina, x.software, x.semestre ? x.semestre + '.º semestre' : ''].filter(Boolean).join(' · ');
    return '<article class="gr-card">' +
      '<div class="gr-mini' + (m ? '' : ' vacia') + '" data-ini="' + esc((TIPOS[x.tipo] || 'R').slice(0, 2).toUpperCase()) + '"' + (video ? ' data-video' : '') + '>' + (m ? '<img src="' + m + '" alt="" loading="lazy">' : '') + '</div>' +
      '<div class="gr-cuerpo"><p class="gr-rol">' + esc(TIPOS[x.tipo] || 'Recurso') + '</p><h3>' + esc(x.titulo) + '</h3>' +
      (meta ? '<p class="gr-meta">' + esc(meta) + '</p>' : '') + (x.resumen ? '<p class="gr-obs">' + esc(x.resumen) + '</p>' : '<p class="gr-obs"></p>') +
      '<div class="gr-acc">' + (driveId(x) ? '<button type="button" class="gr-ver" data-ver="' + esc(x.id) + '">Ver recurso</button>' : '') +
      (https(x.enlace) ? '<a class="gr-fuente" href="' + esc(x.enlace) + '" target="_blank" rel="noopener noreferrer">Abrir o descargar ↗</a>' : '') + '</div></div></article>';
  }

  /* Visor (laed-visor.css): vista previa de Drive dentro de la página */
  function ver(x) {
    var d = $('gr-visor'), id = driveId(x); if (!d || !id) return;
    $('gr-v-marco').innerHTML = '<iframe src="https://drive.google.com/file/d/' + id + '/preview" title="' + esc(x.titulo) + '" allow="autoplay; fullscreen" loading="lazy"></iframe>';
    var meta = [TIPOS[x.tipo], x.autorNombre, x.disciplina, x.software].filter(Boolean).join(' · ');
    $('gr-v-info').innerHTML = '<h3 id="gr-v-nombre">' + esc(x.titulo) + '</h3>' + (meta ? '<p class="gr-v-meta">' + esc(meta) + '</p>' : '') +
      (x.resumen ? '<p>' + esc(x.resumen) + '</p>' : '') +
      '<div class="gr-v-enlaces">' + (https(x.enlace) ? '<a href="' + esc(x.enlace) + '" target="_blank" rel="noopener noreferrer">Abrir o descargar ↗</a>' : '') + '</div>';
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    $('gr-v-cerrar').focus();
  }
  function cerrarVisor() { var d = $('gr-visor'); if (d && d.open) d.close(); if ($('gr-v-marco')) $('gr-v-marco').innerHTML = ''; }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var b = t.closest && t.closest('#rp-filtro [data-d]'); if (b) { filtro = b.getAttribute('data-d'); pintar(); return; }
    var v = t.closest && t.closest('[data-ver]');
    if (v) { var x = LISTA.concat(MIOS).filter(function (r) { return r.id === v.getAttribute('data-ver'); })[0]; if (x) ver(x); return; }
    if (t.id === 'gr-v-cerrar') { cerrarVisor(); return; }
    if (t.id === 'gr-visor') cerrarVisor();
  });
  document.addEventListener('close', function (e) { if (e.target && e.target.id === 'gr-visor') $('gr-v-marco').innerHTML = ''; }, true);

  /* ── Profesor autorizado: Mis recursos ── */
  function autorizado() {
    var f = FB.fs;
    return f.getDoc(f.doc(FB.db, 'perfiles_docentes', S.uid)).then(function (d) {
      if (!(d.exists() && d.data().subir === true)) return;
      $('rp-mios').hidden = false;
      formulario();
      return misRecursos();
    }).catch(function () {});
  }

  function opciones(lista, sel, vacio) {
    return (vacio ? '<option value="">' + vacio + '</option>' : '') + lista.map(function (x) { var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x; return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
  }
  function formulario(x) {
    editando = x || null;
    var r = x || { tipo: 'guia', alcance: 'comunidad', audiencia: ['alumno', 'profesor'] };
    var aud = function (v, t) { return '<label><input type="checkbox" name="aud" value="' + v + '"' + ((r.audiencia || []).indexOf(v) >= 0 ? ' checked' : '') + '> ' + t + '</label>'; };
    $('rp-form').innerHTML =
      '<h3 id="rp-form-t">' + (x ? 'Editar recurso' : 'Subir un recurso') + '</h3>' +
      '<p class="aca-msg">' + (x ? 'Al guardar cambios, el recurso vuelve a revisión. Para cambiar solo el archivo, usa «Reemplazar archivo».'
        : 'PDF, imágenes, videos, documentos de Office, audio, texto o ZIP. Imágenes hasta 10 MB, videos hasta 50 MB y lo demás hasta 25 MB. La coordinación lo revisa antes de publicarlo.') + '</p>' +
      '<form class="aca-form" id="rp-f" novalidate>' +
        (x ? '' : '<label class="ancho">Archivo<input type="file" name="archivo" accept="' + ACEPTA + '" required aria-describedby="rp-archivo-ayuda"><small id="rp-archivo-ayuda" class="rp-ayuda">Se genera una miniatura al elegir el archivo.</small></label>' +
          '<div class="ancho rp-previa" id="rp-previa" hidden></div>') +
        '<label class="ancho">Título<input name="titulo" maxlength="120" required value="' + esc(r.titulo || '') + '"></label>' +
        '<label class="ancho">Descripción para alumnos<textarea name="resumen" maxlength="600" rows="3">' + esc(r.resumen || '') + '</textarea></label>' +
        '<label>Tipo<select name="tipo">' + opciones(Object.keys(TIPOS).map(function (k) { return [k, TIPOS[k]]; }), r.tipo) + '</select></label>' +
        '<label>Disciplina<select name="disciplina">' + opciones(DISCIPLINAS, r.disciplina, 'Sin disciplina') + '</select></label>' +
        '<label>Software<select name="software">' + opciones(SOFTWARE, r.software, 'Sin software') + '</select></label>' +
        '<label>Semestre<select name="semestre">' + opciones([1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return [String(n), n + '.º']; }), r.semestre ? String(r.semestre) : '', 'Cualquiera') + '</select></label>' +
        '<label>¿Para quién es?<select name="alcance">' + opciones(Object.keys(ALCANCE).map(function (k) { return [k, ALCANCE[k]]; }), r.alcance) + '</select></label>' +
        '<label>Materia (opcional)<input name="materia" maxlength="80" value="' + esc(r.materia || '') + '"></label>' +
        '<fieldset class="ancho"><legend>Quién podrá verlo cuando se publique</legend>' + aud('alumno', 'Alumnos') + aud('profesor', 'Profesores') + aud('exlaed', 'ExLAED') + '</fieldset>' +
        '<div class="ancho rp-barra" id="rp-barra" hidden><progress id="rp-prog" max="100" value="0"></progress><span id="rp-pct" aria-live="polite"></span></div>' +
        '<p class="aca-msg ancho" id="rp-m" role="status" aria-live="polite"></p>' +
        '<div class="go-row ancho">' + (x ? '<button class="go ghost" type="button" id="rp-cancelar">Cancelar</button>' : '') +
          '<button class="go" type="submit">' + (x ? 'Guardar y enviar a revisión' : 'Subir y enviar a revisión') + '</button></div>' +
      '</form>';
    var fm = $('rp-f');
    fm.addEventListener('submit', x ? guardarEdicion : subirNuevo);
    if (x) $('rp-cancelar').addEventListener('click', function () { formulario(); });
    if (fm.archivo) fm.archivo.addEventListener('change', function () { previa(fm.archivo.files[0]); });
  }

  function campos(fm) {
    var v = { titulo: fm.titulo.value.trim(), resumen: fm.resumen.value.trim(), tipo: fm.tipo.value, alcance: fm.alcance.value, materia: fm.materia.value.trim(),
      audiencia: [].slice.call(fm.querySelectorAll('[name=aud]:checked')).map(function (i) { return i.value; }) };
    if (fm.disciplina.value) v.disciplina = fm.disciplina.value;
    if (fm.software.value) v.software = fm.software.value;
    if (fm.semestre.value) v.semestre = parseInt(fm.semestre.value, 10);
    return v;
  }
  function errorDeCampos(v) {
    if (v.titulo.length < 3) return 'Escribe un título de al menos 3 caracteres.';
    if (/[<>{}\\]/.test(v.titulo + v.resumen + v.materia)) return 'El texto no puede llevar < > { } ni \\.';
    if (!v.audiencia.length) return 'Elige al menos quién podrá verlo.';
    return '';
  }
  function tipoDe(file) {
    var ext = (String(file.name).split('.').pop() || '').toLowerCase();
    return MIME_EXT[ext] || '';
  }
  function errorDeArchivo(file) {
    if (!file) return 'Elige un archivo.';
    var mime = tipoDe(file), fam = mime.split('/')[0];
    if (!mime) return 'Ese formato no se puede mostrar en la plataforma. Usa PDF, imagen, video, audio, Office, texto o ZIP.';
    if (file.size > LIMITE[fam]) return 'El archivo pesa ' + kb(file.size) + '; el máximo para este tipo es ' + kb(LIMITE[fam]) + '. Para videos más largos, súbelo a YouTube o Drive y comparte el enlace con la coordinación.';
    if (file.size === 0) return 'El archivo está vacío.';
    return '';
  }

  /* Miniatura en el navegador: imágenes y el primer segundo de los videos. PDF y documentos: la pone el procesador desde Drive. */
  function miniatura(file) {
    var mime = tipoDe(file);
    var dibujar = function (fuente, w, h) {
      var ancho = 480, alto = Math.round(ancho * h / w) || 270, c = document.createElement('canvas');
      c.width = ancho; c.height = Math.min(alto, 480);
      c.getContext('2d').drawImage(fuente, 0, 0, c.width, c.height);
      var d = c.toDataURL('image/jpeg', 0.72);
      if (d.length > 140000) d = c.toDataURL('image/jpeg', 0.5);
      return d.length <= 140000 ? d : '';
    };
    return new Promise(function (res) {
      var url = URL.createObjectURL(file), fin = function (d) { URL.revokeObjectURL(url); res(d || ''); };
      if (/^image\/(jpeg|png|webp|gif)$/.test(mime)) {
        var img = new Image(); img.onload = function () { try { fin(dibujar(img, img.naturalWidth, img.naturalHeight)); } catch (e) { fin(''); } }; img.onerror = function () { fin(''); }; img.src = url;
      } else if (/^video\//.test(mime)) {
        var v = document.createElement('video'); v.muted = true; v.preload = 'metadata'; v.playsInline = true;
        v.onloadeddata = function () { try { v.currentTime = Math.min(1, (v.duration || 2) / 2); } catch (e) { fin(''); } };
        v.onseeked = function () { try { fin(dibujar(v, v.videoWidth, v.videoHeight)); } catch (e) { fin(''); } };
        v.onerror = function () { fin(''); }; setTimeout(function () { fin(''); }, 6000); v.src = url;
      } else fin('');
    });
  }
  var MINI_LISTA = '';
  function previa(file) {
    var box = $('rp-previa'), m = $('rp-m'); MINI_LISTA = '';
    var err = errorDeArchivo(file);
    m.className = 'aca-msg ancho' + (err ? ' err' : ''); m.textContent = err;
    if (err || !file) { box.hidden = true; return; }
    box.hidden = false; box.innerHTML = '<span class="rp-ayuda">Preparando la miniatura…</span>';
    miniatura(file).then(function (d) {
      MINI_LISTA = d;
      box.innerHTML = (d ? '<img src="' + d + '" alt="">' : '<span class="gr-mini vacia" data-ini="' + esc(tipoDe(file).split('/')[1].slice(0, 3).toUpperCase()) + '"></span>') +
        '<span><b>' + esc(file.name) + '</b><br><span class="rp-ayuda">' + esc(kb(file.size)) + (d ? ' · miniatura lista' : ' · la miniatura se genera al recibir el archivo') + '</span></span>';
    });
  }

  function aBase64(buf) {
    var b = new Uint8Array(buf), s = '', paso = 0x8000;
    for (var i = 0; i < b.length; i += paso) s += String.fromCharCode.apply(null, b.subarray(i, i + paso));
    return btoa(s);
  }
  function idSubida() {
    var a = new Uint8Array(12); crypto.getRandomValues(a);
    return 'sub_' + [].map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  /* Manda el archivo en partes y marca la subida «lista». El procesador hace el resto. */
  function enviarArchivo(rid, file, mime, sufijo) {
    sufijo = sufijo || '';
    var f = FB.fs, sid = idSubida(), total = Math.ceil(file.size / PARTE);
    var barra = $('rp-barra' + sufijo), prog = $('rp-prog' + sufijo), pct = $('rp-pct' + sufijo);
    if (barra) barra.hidden = false;
    var marca = function (i) { var p = Math.round(i / total * 100); if (prog) prog.value = p; if (pct) pct.textContent = 'Subiendo ' + p + ' %'; };
    return f.setDoc(f.doc(FB.db, 'subidas', sid), { autor: S.uid, recurso: rid, nombre: file.name.slice(0, 140), mime: mime, bytes: file.size, partes: total, estado: 'cargando', creado: f.serverTimestamp() })
      .then(function () {
        var i = 0;
        var sig = function () {
          if (i >= total) return Promise.resolve();
          return file.slice(i * PARTE, (i + 1) * PARTE).arrayBuffer().then(function (buf) {
            return f.setDoc(f.doc(FB.db, 'subidas', sid, 'partes', String(i)), { d: aBase64(buf) });
          }).then(function () { i++; marca(i); return sig(); });
        };
        marca(0); return sig();
      })
      .then(function () { return f.updateDoc(f.doc(FB.db, 'subidas', sid), { estado: 'lista' }); });
  }

  function subirNuevo(e) {
    e.preventDefault();
    var fm = $('rp-f'), m = $('rp-m'), btn = fm.querySelector('[type=submit]'), file = fm.archivo.files[0];
    var v = campos(fm), err = errorDeArchivo(file) || errorDeCampos(v);
    m.className = 'aca-msg ancho err'; m.textContent = err; if (err) return;
    btn.disabled = true; m.className = 'aca-msg ancho'; m.textContent = 'Preparando…';
    var f = FB.fs, mime = tipoDe(file), ref = f.doc(f.collection(FB.db, 'recursos'));
    var orden = MIOS.reduce(function (a, r) { return Math.max(a, r.orden || 0); }, 0) + 1;
    var doc = Object.assign(v, { estado: 'subiendo', enlace: '', origen: 'carga', archivo: { nombre: file.name.slice(0, 140), mime: mime, bytes: file.size },
      orden: Math.min(orden, 9999), autor: S.uid, creado: f.serverTimestamp(), actualizado: f.serverTimestamp() });
    (MINI_LISTA ? Promise.resolve(MINI_LISTA) : miniatura(file)).then(function (d) {
      if (d) doc.miniatura = d;
      return f.setDoc(ref, doc);
    }).then(function () { return enviarArchivo(ref.id, file, mime); }).then(function () {
      MINI_LISTA = ''; formulario();
      $('rp-m').className = 'aca-msg ancho'; $('rp-m').textContent = 'Archivo enviado. En unos minutos queda procesado y pasa a revisión de la coordinación.';
      return misRecursos();
    }).catch(function () {
      btn.disabled = false; m.className = 'aca-msg ancho err';
      m.textContent = 'No se pudo subir. Revisa tu conexión e inténtalo de nuevo; si se cortó, el recurso queda en «Procesando el archivo» y puedes reemplazar el archivo.';
      misRecursos();
    });
  }

  function guardarEdicion(e) {
    e.preventDefault();
    var fm = $('rp-f'), m = $('rp-m'), btn = fm.querySelector('[type=submit]'), x = editando;
    var v = campos(fm), err = errorDeCampos(v);
    m.className = 'aca-msg ancho err'; m.textContent = err; if (err || !x) return;
    var f = FB.fs, del = f.deleteField();
    var cambios = Object.assign(v, { estado: 'en_revision', actualizado: f.serverTimestamp() });
    ['disciplina', 'software', 'semestre'].forEach(function (k) { if (!(k in v) && k in x) cambios[k] = del; });
    btn.disabled = true;
    f.updateDoc(f.doc(FB.db, 'recursos', x.id), cambios).then(function () {
      formulario(); $('rp-m').className = 'aca-msg ancho'; $('rp-m').textContent = 'Cambios guardados. El recurso está otra vez en revisión.';
      return misRecursos();
    }).catch(function () { btn.disabled = false; m.textContent = 'No se pudieron guardar los cambios.'; });
  }

  /* Reemplazar el archivo: mismo recurso, archivo nuevo; el anterior va a la papelera de Drive al procesarse */
  function reemplazar(x) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = ACEPTA;
    inp.addEventListener('change', function () {
      var file = inp.files[0], err = errorDeArchivo(file), m = $('rp-mios-m');
      m.className = 'aca-msg' + (err ? ' err' : ''); m.textContent = err || 'Preparando el reemplazo de «' + x.titulo + '»…';
      if (err) return;
      var f = FB.fs, mime = tipoDe(file);
      miniatura(file).then(function (d) {
        var c = { archivo: { nombre: file.name.slice(0, 140), mime: mime, bytes: file.size }, estado: 'subiendo', actualizado: f.serverTimestamp(), miniatura: d || f.deleteField() };
        return f.updateDoc(f.doc(FB.db, 'recursos', x.id), c);
      }).then(function () {
        $('rp-barra-l').hidden = false;
        return enviarArchivo(x.id, file, mime, '-l');
      }).then(function () {
        m.className = 'aca-msg'; m.textContent = 'Archivo nuevo enviado. En unos minutos reemplaza al anterior y el recurso pasa a revisión.';
        $('rp-barra-l').hidden = true; return misRecursos();
      }).catch(function () { m.className = 'aca-msg err'; m.textContent = 'No se pudo reemplazar el archivo. Inténtalo de nuevo.'; $('rp-barra-l').hidden = true; });
    });
    inp.click();
  }
  function misRecursos() {
    var f = FB.fs;
    return f.getDocs(f.query(f.collection(FB.db, 'recursos'), f.where('autor', '==', S.uid))).then(function (snap) {
      MIOS = snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; })
        .filter(function (x) { return x.origen === 'carga' && x.estado !== 'eliminar'; })
        .sort(function (a, b) { return (a.orden || 0) - (b.orden || 0) || ms(b.creado) - ms(a.creado); });
      var ul = $('rp-mios-lista');
      ul.innerHTML = MIOS.length ? MIOS.map(function (x, i) {
        var m = mini(x.miniatura), est = x.estado;
        var acc = [];
        if (est !== 'subiendo') {
          acc.push('<button class="go ghost" type="button" data-acc="editar" data-id="' + esc(x.id) + '">Editar</button>');
          acc.push('<button class="go ghost" type="button" data-acc="reemplazar" data-id="' + esc(x.id) + '">Reemplazar archivo</button>');
          if (est === 'archivado' || est === 'restringido' || est === 'ajustes' || est === 'borrador') acc.push('<button class="go ghost" type="button" data-acc="revision" data-id="' + esc(x.id) + '">Enviar a revisión</button>');
          else if (est !== 'archivado') acc.push('<button class="go ghost" type="button" data-acc="archivar" data-id="' + esc(x.id) + '">Archivar</button>');
        } else acc.push('<button class="go ghost" type="button" data-acc="reemplazar" data-id="' + esc(x.id) + '">Volver a subir</button>');
        if (driveId(x)) acc.push('<button class="go ghost" type="button" data-ver="' + esc(x.id) + '">Ver</button>');
        acc.push('<button class="go ghost rp-borrar" type="button" data-acc="eliminar" data-id="' + esc(x.id) + '">Eliminar</button>');
        return '<li class="rp-mio">' +
          '<span class="rp-mini' + (m ? '' : ' vacia') + '">' + (m ? '<img src="' + m + '" alt="" loading="lazy">' : esc((TIPOS[x.tipo] || 'R').slice(0, 2).toUpperCase())) + '</span>' +
          '<span class="rp-dato"><b>' + esc(x.titulo) + '</b><span class="rp-estado" data-estado="' + esc(est) + '">' + esc(ESTADO[est] || est) + '</span>' +
            '<span class="rp-ayuda">' + esc([TIPOS[x.tipo], x.disciplina, x.archivo ? x.archivo.nombre + ' · ' + kb(x.archivo.bytes || 0) : ''].filter(Boolean).join(' · ')) + '</span>' +
            (est === 'ajustes' && x.mensaje ? '<span class="rp-nota">Coordinación: ' + esc(x.mensaje) + '</span>' : '') + '</span>' +
          '<span class="rp-orden"><button type="button" class="rp-mover" data-acc="subir" data-id="' + esc(x.id) + '" aria-label="Subir «' + esc(x.titulo) + '»"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="rp-mover" data-acc="bajar" data-id="' + esc(x.id) + '" aria-label="Bajar «' + esc(x.titulo) + '»"' + (i === MIOS.length - 1 ? ' disabled' : '') + '>↓</button></span>' +
          '<span class="go-row rp-acc">' + acc.join('') + '</span></li>';
      }).join('') : '<li class="rp-vacio">Todavía no subes recursos.</li>';
    }).catch(function () { $('rp-mios-lista').innerHTML = '<li class="rp-vacio">No se pudieron cargar tus recursos.</li>'; });
  }

  function cambiarEstado(x, estado, texto) {
    var f = FB.fs, m = $('rp-mios-m');
    return f.updateDoc(f.doc(FB.db, 'recursos', x.id), { estado: estado, actualizado: f.serverTimestamp() }).then(function () {
      m.className = 'aca-msg'; m.textContent = texto; return Promise.all([misRecursos(), cargar()]);
    }).catch(function () { m.className = 'aca-msg err'; m.textContent = 'No se pudo hacer el cambio. Inténtalo de nuevo.'; });
  }
  function mover(x, dir) {
    var i = MIOS.indexOf(x), j = i + dir, y = MIOS[j]; if (!y) return;
    var f = FB.fs, a = x.orden || i + 1, b = y.orden || j + 1; if (a === b) { a = i + 1; b = j + 1; }
    var lote = f.writeBatch(FB.db), ts = f.serverTimestamp();
    lote.update(f.doc(FB.db, 'recursos', x.id), { orden: b, actualizado: ts });
    lote.update(f.doc(FB.db, 'recursos', y.id), { orden: a, actualizado: ts });
    lote.commit().then(misRecursos).catch(function () { $('rp-mios-m').className = 'aca-msg err'; $('rp-mios-m').textContent = 'No se pudo cambiar el orden.'; });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#rp-mios [data-acc]'); if (!b) return;
    var x = MIOS.filter(function (r) { return r.id === b.getAttribute('data-id'); })[0]; if (!x) return;
    var a = b.getAttribute('data-acc');
    if (a === 'editar') { formulario(x); $('rp-form').scrollIntoView({ block: 'start' }); $('rp-f').titulo.focus(); }
    else if (a === 'reemplazar') reemplazar(x);
    else if (a === 'archivar') cambiarEstado(x, 'archivado', 'Recurso archivado: ya no se muestra en la comunidad.');
    else if (a === 'revision') cambiarEstado(x, 'en_revision', 'Enviado a revisión.');
    else if (a === 'subir') mover(x, -1);
    else if (a === 'bajar') mover(x, 1);
    else if (a === 'eliminar') confirmarEliminar(x);
  });

  function confirmarEliminar(x) {
    var d = $('rp-confirmar'); if (!d) return;
    $('rp-confirmar-t').textContent = '¿Eliminar «' + x.titulo + '»?';
    d.dataset.id = x.id;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  document.addEventListener('DOMContentLoaded', function () {
    var d = $('rp-confirmar'); if (!d) return;
    d.addEventListener('close', function () {
      if (d.returnValue !== 'si') return;
      var x = MIOS.filter(function (r) { return r.id === d.dataset.id; })[0];
      if (x) cambiarEstado(x, 'eliminar', 'Recurso eliminado. El archivo se borra de la carpeta en unos minutos.');
    });
  });

  window.LAEDRecursosProfes = { iniciar: iniciar };
})();
