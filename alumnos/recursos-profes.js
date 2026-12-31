/* Comunidad LAED · Recursos de profesores (Guías y herramientas).
   - Todos los perfiles con cuenta ven los recursos PUBLICADOS cuya audiencia incluye su rol.
   - Solo los profesores autorizados por el administrador propietario (perfiles_docentes/{uid}.subir) suben,
     editan, ordenan, reemplazan y eliminan SUS recursos. Las reglas de Firestore repiten cada restricción.
   - Documentos (PDF, Office, texto) e imágenes: el archivo se manda en partes a subidas/{id}; el procesador lo guarda
     en la carpeta institucional de Drive, pone la miniatura y deja una evaluación que solo ve el administrador.
   - Videos: no se suben. El profesor pega el enlace de Google Drive u OneDrive (laed-video.js) y solo se guarda eso;
     el procesador revisa los permisos de los de Drive.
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
  /* Formatos admitidos y límites (31/12/2026): iguales a los de las reglas y el procesador.
     Documentos hasta 20 MB; imágenes sueltas (infografías, láminas) hasta 10 MB. Videos, audio y ZIP no se suben. */
  var MB = 1048576, LIMITE_DOC = 20 * MB, LIMITE_IMG = 10 * MB;
  var ACEPTA = '.pdf,.docx,.pptx,.xlsx,.txt,.md,.jpg,.jpeg,.png,.webp';
  var MIME_EXT = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
    txt: 'text/plain', md: 'text/markdown',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  var NO_ADMITIDOS = /^(mp4|mov|m4v|avi|mkv|webm|wmv|mp3|wav|m4a|aac|zip|rar|7z|exe|dmg|doc|ppt|xls|gif|heic|psd|ai|blend|ma|mb|fbx|obj)$/;
  var V = window.LAEDVideo;
  var PARTE = 650000;   // bytes por parte (en base64 quedan < 900 000 caracteres, el límite de las reglas)

  var S, FB, LISTA = [], MIOS = [], filtro = '', editando = null, modo = 'doc';

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function driveId(r) { return r && r.archivo && /^[A-Za-z0-9_-]{10,80}$/.test(r.archivo.driveId || '') ? r.archivo.driveId : ''; }
  function https(u) { return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>"']*)?$/.test(u || '') ? u : ''; }
  function mini(u) { return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : V.miniaturaExterna(u); }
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
    var m = mini(x.miniatura), video = !!x.video, dentro = video ? V.insertar(x.video) : '', fuera = video ? V.abrir(x.video) : '';
    var meta = [x.autorNombre, x.disciplina, x.software, x.semestre ? x.semestre + '.º semestre' : ''].filter(Boolean).join(' · ');
    return '<article class="gr-card">' +
      '<div class="gr-mini' + (m ? '' : ' vacia') + '" data-ini="' + esc((TIPOS[x.tipo] || 'R').slice(0, 2).toUpperCase()) + '"' + (video ? ' data-video' : '') + '>' + (m ? '<img src="' + m + '" alt="" loading="lazy">' : '') + '</div>' +
      '<div class="gr-cuerpo"><p class="gr-rol">' + esc(TIPOS[x.tipo] || 'Recurso') + '</p><h3>' + esc(x.titulo) + '</h3>' +
      (meta ? '<p class="gr-meta">' + esc(meta) + '</p>' : '') + (x.resumen ? '<p class="gr-obs">' + esc(x.resumen) + '</p>' : '<p class="gr-obs"></p>') +
      '<div class="gr-acc">' + (video
        ? (dentro ? '<button type="button" class="gr-ver" data-ver="' + esc(x.id) + '">Ver video</button>' : '') +
          (fuera ? '<a class="gr-fuente" href="' + esc(fuera) + '" target="_blank" rel="noopener noreferrer">Abrir en ' + esc(V.nombre(x.video)) + ' ↗</a>' : '')
        : (driveId(x) ? '<button type="button" class="gr-ver" data-ver="' + esc(x.id) + '">Ver recurso</button>' : '') +
          (https(x.enlace) ? '<a class="gr-fuente" href="' + esc(x.enlace) + '" target="_blank" rel="noopener noreferrer">Abrir o descargar ↗</a>' : '')) + '</div></div></article>';
  }

  /* Visor (laed-visor.css): vista previa de Drive dentro de la página */
  function ver(x) {
    var d = $('gr-visor'), src = x.video ? V.insertar(x.video) : (driveId(x) ? 'https://drive.google.com/file/d/' + driveId(x) + '/preview' : '');
    if (!d || !src) return;
    $('gr-v-marco').innerHTML = '<iframe src="' + esc(src) + '" title="' + esc(x.titulo) + '" allow="autoplay; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    var fuera = x.video ? V.abrir(x.video) : https(x.enlace);
    var meta = [TIPOS[x.tipo], x.autorNombre, x.disciplina, x.software].filter(Boolean).join(' · ');
    $('gr-v-info').innerHTML = '<h3 id="gr-v-nombre">' + esc(x.titulo) + '</h3>' + (meta ? '<p class="gr-v-meta">' + esc(meta) + '</p>' : '') +
      (x.resumen ? '<p>' + esc(x.resumen) + '</p>' : '') +
      (x.video ? '<p class="gr-v-meta">Si el video no carga, ábrelo en ' + esc(V.nombre(x.video)) + '.</p>' : '') +
      '<div class="gr-v-enlaces">' + (fuera ? '<a href="' + esc(fuera) + '" target="_blank" rel="noopener noreferrer">' + (x.video ? 'Abrir en ' + esc(V.nombre(x.video)) : 'Abrir o descargar') + ' ↗</a>' : '') + '</div>';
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
  /* Ayuda para compartir videos sin errores de permisos */
  var AYUDA_VIDEO =
    '<details class="ancho rp-como"><summary>Cómo compartir el video para que se vea aquí</summary>' +
    '<div><p><b>Google Drive (recomendado)</b></p><ol>' +
      '<li>Sube el video a tu Drive y espera a que termine de procesarse (en Drive ya se reproduce).</li>' +
      '<li>Clic derecho en el video → <b>Compartir</b> → en «Acceso general» elige <b>Cualquier persona con el enlace</b> y el rol <b>Lector</b>.</li>' +
      '<li><b>Copiar enlace</b> y pégalo aquí.</li></ol>' +
      '<p>Si lo dejas «Restringido» o «Solo UDEM», a muchas personas les aparecerá «Necesitas permiso». Nunca lo compartas como «Editor».</p>' +
    '<p><b>OneDrive de UDEM</b></p><ol>' +
      '<li>En OneDrive (web), selecciona el video → <b>⋯</b> → <b>Insertar</b> → <b>Generar</b>.</li>' +
      '<li>Copia el código que aparece y pégalo aquí completo.</li></ol>' +
      '<p>Solo lo verán dentro de la página quienes tengan abierta su cuenta de Microsoft UDEM; en Safari y iPhone suele abrirse en OneDrive. Si solo pegas un enlace de «Compartir», aparecerá el botón «Abrir en OneDrive».</p>' +
    '<p><b>OneDrive personal</b>: igual que arriba, con <b>Insertar</b>. Los enlaces cortos 1drv.ms solo se abren en OneDrive.</p>' +
    '<p><b>YouTube (solo videos propios)</b></p><ol>' +
      '<li>Únicamente videos que tú desarrollaste, exclusivos para UDEM y sin distribución externa.</li>' +
      '<li>En YouTube Studio → <b>Visibilidad</b> elige <b>No listado</b> (no «Privado»: los privados no se pueden ver aquí) y deja activada la opción <b>Permitir inserción</b>.</li>' +
      '<li>En el video: <b>Compartir → Copiar</b> y pégalo aquí. Marca la declaración de autoría.</li></ol></div></details>';

  function formulario(x) {
    editando = x || null;
    if (x) modo = x.video ? 'video' : 'doc';
    var esVideo = modo === 'video';
    var r = x || { tipo: esVideo ? 'video' : 'guia', alcance: 'comunidad', audiencia: ['alumno', 'profesor'] };
    var aud = function (v, t) { return '<label><input type="checkbox" name="aud" value="' + v + '"' + ((r.audiencia || []).indexOf(v) >= 0 ? ' checked' : '') + '> ' + t + '</label>'; };
    var tipos = Object.keys(TIPOS).filter(function (k) { return esVideo ? k === 'video' || k === 'tutorial' : k !== 'video'; });
    var pestanas = x ? '' :
      '<div class="c-tabs rp-modo" role="tablist" aria-label="Qué vas a compartir">' +
        '<button class="c-tab" type="button" role="tab" id="rp-m-doc" aria-selected="' + !esVideo + '" tabindex="' + (esVideo ? -1 : 0) + '" aria-controls="rp-f">Documento o guía</button>' +
        '<button class="c-tab" type="button" role="tab" id="rp-m-video" aria-selected="' + esVideo + '" tabindex="' + (esVideo ? 0 : -1) + '" aria-controls="rp-f">Video de Drive u OneDrive</button></div>';
    var reglas = esVideo
      ? '<div class="rp-reglas"><p><b>Los videos no se suben a la plataforma.</b> Pega el enlace de Google Drive u OneDrive; el video sigue en tu cuenta y aquí solo se muestra.</p>' +
        '<p class="rp-ayuda">Se admiten: Google Drive (recomendado), OneDrive de UDEM, OneDrive personal y YouTube solo para videos propios, exclusivos para UDEM y sin distribución externa. No se admiten: archivos de video ni otros sitios.</p></div>'
      : '<div class="rp-reglas"><p><b>Se admiten:</b> PDF (recomendado), Word (.docx), PowerPoint (.pptx), Excel (.xlsx) y texto (.txt, .md) hasta 20 MB; imágenes JPG, PNG o WebP hasta 10 MB.</p>' +
        '<p class="rp-ayuda"><b>No se admiten:</b> videos (compártelos como enlace en «Video de Drive u OneDrive»), audio, ZIP, formatos antiguos de Office (.doc, .ppt, .xls) ni archivos de software 3D.</p></div>';
    $('rp-form').innerHTML =
      '<h3 id="rp-form-t">' + (x ? (esVideo ? 'Editar video' : 'Editar recurso') : 'Compartir un recurso') + '</h3>' + pestanas + reglas +
      '<p class="aca-msg">' + (x ? 'Al guardar cambios, el recurso vuelve a revisión.' + (esVideo ? '' : ' Para cambiar solo el archivo, usa «Reemplazar archivo».') : 'La coordinación revisa cada recurso antes de publicarlo.') + '</p>' +
      '<form class="aca-form" id="rp-f" novalidate>' +
        (esVideo
          ? '<label class="ancho">Enlace del video<textarea name="video" rows="2" maxlength="1200" required aria-describedby="rp-video-ayuda" placeholder="https://drive.google.com/file/d/…">' + esc(x && x.video ? V.comoTexto(x.video) : '') + '</textarea>' +
              '<small id="rp-video-ayuda" class="rp-ayuda">Enlace de «Compartir» de Drive, o el código «Insertar» de OneDrive.</small></label>' +
            '<label class="ancho rp-propio" id="rp-propio-l" hidden><input type="checkbox" name="propio"' + (x && x.video && x.video.propio ? ' checked' : '') + '> ' +
              '<span>Declaro que este video es <b>de mi autoría</b> (lo desarrollé yo), es <b>exclusivo para la comunidad UDEM</b> y <b>no tiene distribución externa</b>. En YouTube está como «No listado».</span></label>' +
            AYUDA_VIDEO + '<div class="ancho rp-previa rp-previa-video" id="rp-previa" hidden></div>'
          : (x ? '' : '<label class="ancho">Archivo<input type="file" name="archivo" accept="' + ACEPTA + '" required aria-describedby="rp-archivo-ayuda"><small id="rp-archivo-ayuda" class="rp-ayuda">PDF, Word, PowerPoint, Excel o texto hasta 20 MB; imagen hasta 10 MB.</small></label>' +
            '<div class="ancho rp-previa" id="rp-previa" hidden></div>')) +
        '<label class="ancho">Título<input name="titulo" maxlength="120" required value="' + esc(r.titulo || '') + '"></label>' +
        '<label class="ancho">Descripción para alumnos<textarea name="resumen" maxlength="600" rows="3">' + esc(r.resumen || '') + '</textarea></label>' +
        '<label>Tipo<select name="tipo">' + opciones(tipos.map(function (k) { return [k, TIPOS[k]]; }), tipos.indexOf(r.tipo) >= 0 ? r.tipo : tipos[0]) + '</select></label>' +
        '<label>Disciplina<select name="disciplina">' + opciones(DISCIPLINAS, r.disciplina, 'Sin disciplina') + '</select></label>' +
        '<label>Software<select name="software">' + opciones(SOFTWARE, r.software, 'Sin software') + '</select></label>' +
        '<label>Semestre<select name="semestre">' + opciones([1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return [String(n), n + '.º']; }), r.semestre ? String(r.semestre) : '', 'Cualquiera') + '</select></label>' +
        '<label>¿Para quién es?<select name="alcance">' + opciones(Object.keys(ALCANCE).map(function (k) { return [k, ALCANCE[k]]; }), r.alcance) + '</select></label>' +
        '<label>Materia (opcional)<input name="materia" maxlength="80" value="' + esc(r.materia || '') + '"></label>' +
        '<fieldset class="ancho"><legend>Quién podrá verlo cuando se publique</legend>' + aud('alumno', 'Alumnos') + aud('profesor', 'Profesores') + aud('exlaed', 'ExLAED') + '</fieldset>' +
        '<div class="ancho rp-barra" id="rp-barra" hidden><progress id="rp-prog" max="100" value="0"></progress><span id="rp-pct" aria-live="polite"></span></div>' +
        '<p class="aca-msg ancho" id="rp-m" role="status" aria-live="polite"></p>' +
        '<div class="go-row ancho">' + (x ? '<button class="go ghost" type="button" id="rp-cancelar">Cancelar</button>' : '') +
          '<button class="go" type="submit">' + (x ? 'Guardar y enviar a revisión' : esVideo ? 'Guardar y enviar a revisión' : 'Subir y enviar a revisión') + '</button></div>' +
      '</form>';
    var fm = $('rp-f');
    fm.addEventListener('submit', x ? guardarEdicion : (esVideo ? guardarVideo : subirNuevo));
    if (x) $('rp-cancelar').addEventListener('click', function () { modo = 'doc'; formulario(); });
    if (fm.archivo) fm.archivo.addEventListener('change', function () { previa(fm.archivo.files[0]); });
    if (fm.video) {
      var t = null;
      fm.video.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { previaVideo(fm.video.value); }, 400); });
      if (fm.video.value) previaVideo(fm.video.value);
    }
    if (!x) {
      var cambiar = function (m) { if (m === modo) return; modo = m; formulario(); $(m === 'video' ? 'rp-m-video' : 'rp-m-doc').focus(); };
      $('rp-m-doc').addEventListener('click', function () { cambiar('doc'); });
      $('rp-m-video').addEventListener('click', function () { cambiar('video'); });
      document.querySelector('.rp-modo').addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') { e.preventDefault(); cambiar(e.key === 'Home' ? 'doc' : e.key === 'End' ? 'video' : (modo === 'doc' ? 'video' : 'doc')); }
      });
    }
  }

  /* Vista previa del video tal como se verá publicado */
  function previaVideo(texto) {
    var box = $('rp-previa'), m = $('rp-m'), r = V.leer(texto), pl = $('rp-propio-l');
    if (pl) pl.hidden = !(r.video && r.video.proveedor === 'youtube');
    if (!String(texto || '').trim()) { box.hidden = true; m.textContent = ''; return null; }
    m.className = 'aca-msg ancho' + (r.error ? ' err' : ''); m.textContent = r.error || '';
    if (r.error) { box.hidden = true; return null; }
    var src = V.insertar(Object.assign({}, r.video, r.video.proveedor === 'youtube' ? { propio: true } : {})), fuera = V.abrir(Object.assign({}, r.video, { propio: true }));
    box.hidden = false;
    box.innerHTML = src
      ? '<div class="rp-marco"><iframe src="' + esc(src) + '" title="Vista previa del video" allow="autoplay; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' +
        '<p class="rp-ayuda">' + esc(V.nombre(r.video)) + ' · Si aquí aparece «Necesitas permiso» o un recuadro en blanco, revisa cómo está compartido el video.' +
        (r.video.proveedor === 'drive' ? ' Al recibirlo, la plataforma revisa que esté como «Cualquier persona con el enlace · Lector».' : '') +
        (r.video.proveedor === 'youtube' ? ' Si dice «Video privado» o «no disponible», cámbialo a «No listado» y permite la inserción.' : '') + '</p>'
      : '<p class="rp-ayuda"><b>' + esc(V.nombre(r.video)) + ':</b> este enlace no se puede mostrar dentro de la página; se publicará con el botón «Abrir en ' + esc(V.nombre(r.video)) + '». Para verlo dentro, usa el código «Insertar».</p>' +
        '<p><a href="' + esc(fuera) + '" target="_blank" rel="noopener noreferrer">Probar el enlace ↗</a></p>';
    return r.video;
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
    var ext = (String(file.name).split('.').pop() || '').toLowerCase(), mime = tipoDe(file);
    if (!mime) {
      if (/^(mp4|mov|m4v|avi|mkv|webm|wmv)$/.test(ext)) return 'Los videos no se suben: compártelo como enlace en la pestaña «Video de Drive u OneDrive».';
      if (/^(doc|ppt|xls)$/.test(ext)) return 'Ese es un formato antiguo de Office. Guárdalo como .' + ext + 'x o como PDF.';
      return 'Ese formato no se admite' + (NO_ADMITIDOS.test(ext) ? '' : ' (.' + ext + ')') + '. Usa PDF, Word, PowerPoint, Excel, texto o una imagen JPG, PNG o WebP.';
    }
    if (file.size === 0) return 'El archivo está vacío.';
    var tope = /^image\//.test(mime) ? LIMITE_IMG : LIMITE_DOC;
    if (file.size > tope) return 'El archivo pesa ' + kb(file.size) + '; el máximo es ' + kb(tope) + (/^image\//.test(mime) ? ' por imagen.' : '. Si es un PDF, expórtalo con menor calidad de imagen o divídelo.');
    return '';
  }

  /* Miniatura en el navegador para imágenes; PDF y documentos: la pone el procesador desde Drive. */
  function miniatura(file) {
    var mime = tipoDe(file);
    return new Promise(function (res) {
      if (!/^image\/(jpeg|png|webp)$/.test(mime)) { res(''); return; }
      var url = URL.createObjectURL(file), fin = function (d) { URL.revokeObjectURL(url); res(d || ''); };
      var img = new Image();
      img.onload = function () {
        try {
          var ancho = 480, c = document.createElement('canvas');
          c.width = ancho; c.height = Math.min(Math.round(ancho * img.naturalHeight / img.naturalWidth) || 270, 480);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var d = c.toDataURL('image/jpeg', 0.72); if (d.length > 140000) d = c.toDataURL('image/jpeg', 0.5);
          fin(d.length <= 140000 ? d : '');
        } catch (e) { fin(''); }
      };
      img.onerror = function () { fin(''); }; img.src = url;
    });
  }
  var MINI_LISTA = '';
  function previa(file) {
    var box = $('rp-previa'), m = $('rp-m'); MINI_LISTA = '';
    var err = errorDeArchivo(file);
    m.className = 'aca-msg ancho' + (err ? ' err' : ''); m.textContent = err;
    if (err || !file) { box.hidden = true; return; }
    box.hidden = false; box.innerHTML = '<span class="rp-ayuda">Preparando la vista previa…</span>';
    miniatura(file).then(function (d) {
      MINI_LISTA = d;
      box.innerHTML = (d ? '<img src="' + d + '" alt="">' : '<span class="gr-mini vacia" data-ini="' + esc((String(file.name).split('.').pop() || '').slice(0, 4).toUpperCase()) + '"></span>') +
        '<span><b>' + esc(file.name) + '</b><br><span class="rp-ayuda">' + esc(kb(file.size)) + ' · formato admitido' + (d ? ' · miniatura lista' : ' · la miniatura se genera al recibir el archivo') + '</span></span>';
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

  /* YouTube: solo con la declaración de autoría y exclusividad marcada */
  function conDeclaracion(fm, lv) {
    if (lv.error || lv.video.proveedor !== 'youtube') return lv;
    if (!(fm.propio && fm.propio.checked)) return { error: 'Para usar YouTube, marca la declaración: el video es de tu autoría, exclusivo para UDEM y sin distribución externa.' };
    return { video: { proveedor: 'youtube', id: lv.video.id, propio: true } };
  }

  /* Video enlazado: no hay archivo; se guarda el enlace y pasa directo a revisión */
  function guardarVideo(e) {
    e.preventDefault();
    var fm = $('rp-f'), m = $('rp-m'), btn = fm.querySelector('[type=submit]');
    var lv = conDeclaracion(fm, V.leer(fm.video.value)), v = campos(fm), err = lv.error || errorDeCampos(v);
    m.className = 'aca-msg ancho err'; m.textContent = err; if (err) return;
    btn.disabled = true; m.className = 'aca-msg ancho'; m.textContent = 'Guardando…';
    var f = FB.fs, ref = f.doc(f.collection(FB.db, 'recursos'));
    var orden = MIOS.reduce(function (a, r) { return Math.max(a, r.orden || 0); }, 0) + 1;
    var doc = Object.assign(v, { estado: 'en_revision', enlace: '', origen: 'carga', video: lv.video,
      orden: Math.min(orden, 9999), autor: S.uid, creado: f.serverTimestamp(), actualizado: f.serverTimestamp() });
    f.setDoc(ref, doc).then(function () {
      modo = 'video'; formulario();
      $('rp-m').className = 'aca-msg ancho'; $('rp-m').textContent = 'Video guardado. Pasa a revisión de la coordinación' + (lv.video.proveedor === 'drive' ? '; en unos minutos la plataforma revisa sus permisos de Drive.' : lv.video.proveedor === 'youtube' ? '; en unos minutos la plataforma revisa que se pueda insertar.' : '.');
      return misRecursos();
    }).catch(function () { btn.disabled = false; m.className = 'aca-msg ancho err'; m.textContent = 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.'; });
  }

  function guardarEdicion(e) {
    e.preventDefault();
    var fm = $('rp-f'), m = $('rp-m'), btn = fm.querySelector('[type=submit]'), x = editando;
    var v = campos(fm), lv = fm.video ? conDeclaracion(fm, V.leer(fm.video.value)) : null, err = (lv && lv.error) || errorDeCampos(v);
    m.className = 'aca-msg ancho err'; m.textContent = err; if (err || !x) return;
    var f = FB.fs, del = f.deleteField();
    var cambios = Object.assign(v, { estado: 'en_revision', actualizado: f.serverTimestamp() });
    if (lv) cambios.video = lv.video;
    ['disciplina', 'software', 'semestre'].forEach(function (k) { if (!(k in v) && k in x) cambios[k] = del; });
    btn.disabled = true;
    f.updateDoc(f.doc(FB.db, 'recursos', x.id), cambios).then(function () {
      modo = 'doc'; formulario(); $('rp-m').className = 'aca-msg ancho'; $('rp-m').textContent = 'Cambios guardados. El recurso está otra vez en revisión.';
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
          if (!x.video) acc.push('<button class="go ghost" type="button" data-acc="reemplazar" data-id="' + esc(x.id) + '">Reemplazar archivo</button>');
          if (est === 'archivado' || est === 'restringido' || est === 'ajustes' || est === 'borrador') acc.push('<button class="go ghost" type="button" data-acc="revision" data-id="' + esc(x.id) + '">Enviar a revisión</button>');
          else if (est !== 'archivado') acc.push('<button class="go ghost" type="button" data-acc="archivar" data-id="' + esc(x.id) + '">Archivar</button>');
        } else acc.push('<button class="go ghost" type="button" data-acc="reemplazar" data-id="' + esc(x.id) + '">Volver a subir</button>');
        if (x.video ? V.insertar(x.video) : driveId(x)) acc.push('<button class="go ghost" type="button" data-ver="' + esc(x.id) + '">Ver</button>');
        else if (x.video && V.abrir(x.video)) acc.push('<a class="go ghost" href="' + esc(V.abrir(x.video)) + '" target="_blank" rel="noopener noreferrer">Abrir ↗</a>');
        acc.push('<button class="go ghost rp-borrar" type="button" data-acc="eliminar" data-id="' + esc(x.id) + '">Eliminar</button>');
        return '<li class="rp-mio">' +
          '<span class="rp-mini' + (m ? '' : ' vacia') + '">' + (m ? '<img src="' + m + '" alt="" loading="lazy">' : esc((TIPOS[x.tipo] || 'R').slice(0, 2).toUpperCase())) + '</span>' +
          '<span class="rp-dato"><b>' + esc(x.titulo) + '</b><span class="rp-estado" data-estado="' + esc(est) + '">' + esc(ESTADO[est] || est) + '</span>' +
            '<span class="rp-ayuda">' + esc([TIPOS[x.tipo], x.disciplina, x.video ? 'Video en ' + V.nombre(x.video) : x.archivo ? x.archivo.nombre + ' · ' + kb(x.archivo.bytes || 0) : ''].filter(Boolean).join(' · ')) + '</span>' +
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
