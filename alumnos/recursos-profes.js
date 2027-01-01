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
  /* Guías y procesos agrupados: el grupo es un recurso con «estructura»; sus partes son recursos con «grupo» y «parte» */
  var ESTRUCTURA = {
    capitulos: { nombre: 'Tutorial por capítulos', parte: 'Capítulo', partes: 'capítulos' },
    flujo: { nombre: 'Flujo de trabajo', parte: 'Paso', partes: 'pasos' },
    serie: { nombre: 'Serie por volúmenes', parte: 'Volumen', partes: 'volúmenes' },
    guia_completa: { nombre: 'Guía completa', parte: 'Sección', partes: 'secciones' }
  };
  var PARTES_PUB = {}, AVANCE = {}, GUIA = null, VISIBLES = [], EDITOR = null, PUEDE = false;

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
      var todos = snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }).filter(function (x) { return x.origen === 'carga'; });
      // Las partes no se listan sueltas: viven dentro de su guía. Una guía aparece cuando tiene al menos una parte publicada.
      PARTES_PUB = {};
      todos.forEach(function (x) { if (x.grupo) (PARTES_PUB[x.grupo] = PARTES_PUB[x.grupo] || []).push(x); });
      Object.keys(PARTES_PUB).forEach(function (g) { PARTES_PUB[g].sort(function (a, b) { return (a.parte || 0) - (b.parte || 0); }); });
      LISTA = todos.filter(function (x) { return !x.grupo && (!x.estructura || (PARTES_PUB[x.id] || []).length); })
        .sort(function (a, b) { return ms(b.actualizado) - ms(a.actualizado); });
      pintar(); avisarBiblioteca();
      return cargarAvance();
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
    if (x.estructura) return tarjetaGuia(x);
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
    var g = t.closest && t.closest('[data-guia]');
    if (g) { var gx = LISTA.filter(function (r) { return r.id === g.getAttribute('data-guia'); })[0]; if (gx) abrirGuia(gx, -1); return; }
    var v = t.closest && t.closest('[data-ver]');
    if (v) { var x = LISTA.concat(MIOS).filter(function (r) { return r.id === v.getAttribute('data-ver'); })[0]; if (x) ver(x); return; }
    if (t.id === 'gr-v-cerrar') { cerrarVisor(); return; }
    if (t.id === 'gr-visor') cerrarVisor();
  });
  document.addEventListener('close', function (e) { if (e.target && e.target.id === 'gr-visor') $('gr-v-marco').innerHTML = ''; }, true);

  /* ── Guías y procesos agrupados: tarjeta, índice y navegación entre partes ── */
  function avanceDe(g) {
    var hechas = AVANCE[g.id] || [], partes = PARTES_PUB[g.id] || [];
    return partes.filter(function (p) { return hechas.indexOf(p.id) >= 0; }).length;
  }
  function tarjetaGuia(x) {
    var E = ESTRUCTURA[x.estructura] || ESTRUCTURA.guia_completa, partes = PARTES_PUB[x.id] || [], hechas = avanceDe(x), m = mini(x.miniatura);
    var meta = [x.autorNombre, x.disciplina, x.software, x.semestre ? x.semestre + '.º semestre' : ''].filter(Boolean).join(' · ');
    return '<article class="gr-card rp-guia-card">' +
      '<div class="gr-mini' + (m ? '' : ' vacia') + '" data-ini="' + esc(E.parte.slice(0, 2).toUpperCase()) + '">' + (m ? '<img src="' + m + '" alt="" loading="lazy">' : '') +
        '<span class="gr-nivel">' + esc(E.nombre) + '</span></div>' +
      '<div class="gr-cuerpo"><p class="gr-rol">' + partes.length + ' ' + esc(partes.length === 1 ? E.parte.toLowerCase() : E.partes) + '</p><h3>' + esc(x.titulo) + '</h3>' +
      (meta ? '<p class="gr-meta">' + esc(meta) + '</p>' : '') + '<p class="gr-obs">' + esc(x.resumen || '') + '</p>' +
      '<div class="rp-avance" aria-label="Avance: ' + hechas + ' de ' + partes.length + '"><span style="width:' + Math.round(hechas / Math.max(1, partes.length) * 100) + '%"></span></div>' +
      '<p class="rp-ayuda">' + (hechas ? hechas + ' de ' + partes.length + ' completados' : 'Sin empezar') + '</p>' +
      '<div class="gr-acc"><button type="button" class="gr-ver" data-guia="' + esc(x.id) + '">' + (hechas && hechas < partes.length ? 'Continuar' : 'Abrir') + '</button></div></div></article>';
  }
  function cargarAvance() {
    if (!S || !S.uid) return Promise.resolve();
    var f = FB.fs;
    return f.getDoc(f.doc(FB.db, 'avance_recursos', S.uid)).then(function (d) {
      AVANCE = d.exists() && d.data().grupos && typeof d.data().grupos === 'object' ? d.data().grupos : {};
      pintar(); avisarBiblioteca();
    }).catch(function () {});
  }
  function guardarAvance() {
    var f = FB.fs;
    return f.setDoc(f.doc(FB.db, 'avance_recursos', S.uid), { grupos: AVANCE, actualizado: f.serverTimestamp() }).catch(function () {
      var m = $('rp-g-m'); if (m) m.textContent = 'No se pudo guardar tu avance. Revisa tu conexión.';
    });
  }
  function srcParte(p) {
    if (p.video) return V.insertar(p.video);
    var id = driveId(p); return id ? 'https://drive.google.com/file/d/' + id + '/preview' : '';
  }
  function fueraParte(p) { return p.video ? V.abrir(p.video) : https(p.enlace); }
  /* i = -1: índice general del proceso; 0..n-1: la parte i */
  function abrirGuia(g, i) {
    var d = $('rp-guia'); if (!d) return;
    GUIA = { g: g, i: i };
    pintarGuia();
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    var foco = i < 0 ? $('rp-g-empezar') : $('rp-g-titulo-parte'); if (foco) foco.focus();
  }
  function pintarGuia() {
    var g = GUIA.g, i = GUIA.i, E = ESTRUCTURA[g.estructura] || ESTRUCTURA.guia_completa, partes = PARTES_PUB[g.id] || [], hechas = AVANCE[g.id] || [];
    $('rp-g-tipo').textContent = E.nombre + ' · ' + partes.length + ' ' + (partes.length === 1 ? E.parte.toLowerCase() : E.partes);
    $('rp-g-titulo').textContent = g.titulo;
    var n = avanceDe(g);
    $('rp-g-resumen').textContent = 'Índice · ' + n + ' de ' + partes.length + ' completados';
    $('rp-g-lista').innerHTML = partes.map(function (p, k) {
      var ok = hechas.indexOf(p.id) >= 0;
      return '<li' + (k === i ? ' aria-current="step"' : '') + '><button type="button" data-g-ir="' + k + '">' +
        '<span class="rp-g-n' + (ok ? ' hecho' : '') + '" aria-hidden="true">' + (ok ? '✓' : k + 1) + '</span>' +
        '<span><b>' + esc(E.parte + ' ' + (k + 1)) + '</b>' + esc(p.titulo) + '<small>' + (p.video ? 'Video' : 'Documento') + (ok ? ' · completado' : '') + '</small></span></button></li>';
    }).join('');
    var det = $('rp-g-det'); if (det && window.matchMedia('(max-width: 899px)').matches) det.open = i < 0;
    var c = $('rp-g-parte');
    if (i < 0) {
      var sig = partes.filter(function (p) { return hechas.indexOf(p.id) < 0; })[0], k0 = sig ? partes.indexOf(sig) : 0;
      var meta = [g.autorNombre, g.disciplina, g.software, g.semestre ? g.semestre + '.º semestre' : ''].filter(Boolean).join(' · ');
      c.innerHTML = (mini(g.miniatura) ? '<img class="rp-g-portada" src="' + mini(g.miniatura) + '" alt="">' : '') +
        (meta ? '<p class="gr-v-meta">' + esc(meta) + '</p>' : '') + (g.resumen ? '<p>' + esc(g.resumen) + '</p>' : '') +
        '<div class="rp-avance grande"><span style="width:' + Math.round(n / Math.max(1, partes.length) * 100) + '%"></span></div>' +
        '<p class="rp-ayuda">' + (n === partes.length && n ? 'Completaste todo el proceso.' : n ? 'Vas en ' + E.parte.toLowerCase() + ' ' + (k0 + 1) + ': «' + esc(partes[k0].titulo) + '».' : 'Empieza por ' + E.parte.toLowerCase() + ' 1 o elige una parte del índice.') + '</p>' +
        '<div class="go-row"><button type="button" class="go" id="rp-g-empezar" data-g-ir="' + k0 + '">' + (n && n < partes.length ? 'Continuar con ' + E.parte.toLowerCase() + ' ' + (k0 + 1) : 'Empezar') + '</button></div>';
      return;
    }
    var p = partes[i], src = srcParte(p), fuera = fueraParte(p), ok = hechas.indexOf(p.id) >= 0, sigP = partes[i + 1];
    c.innerHTML =
      '<p class="gr-v-meta">' + esc(E.parte + ' ' + (i + 1) + ' de ' + partes.length) + '</p>' +
      '<h3 id="rp-g-titulo-parte" tabindex="-1">' + esc(p.titulo) + '</h3>' +
      (src ? '<div class="rp-marco"><iframe src="' + esc(src) + '" title="' + esc(p.titulo) + '" allow="autoplay; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'
        : '<p class="rp-ayuda">Esta parte se abre en ' + esc(p.video ? V.nombre(p.video) : 'Drive') + '.</p>') +
      (p.resumen ? '<p>' + esc(p.resumen) + '</p>' : '') +
      (fuera ? '<p><a class="gr-fuente" href="' + esc(fuera) + '" target="_blank" rel="noopener noreferrer">' + (p.video ? 'Abrir en ' + esc(V.nombre(p.video)) : 'Abrir o descargar el documento') + ' ↗</a></p>' : '') +
      '<p class="aca-msg" id="rp-g-m" role="status" aria-live="polite"></p>' +
      '<div class="rp-g-nav">' +
        '<button type="button" class="go ghost" data-g-ir="' + (i - 1) + '"' + (i === 0 ? ' disabled' : '') + '>← Anterior</button>' +
        '<button type="button" class="go ghost" id="rp-g-hecho" aria-pressed="' + ok + '">' + (ok ? '✓ Completado' : 'Marcar como completado') + '</button>' +
        (sigP ? '<button type="button" class="go" data-g-ir="' + (i + 1) + '">Siguiente: ' + esc(sigP.titulo) + ' →</button>'
          : '<button type="button" class="go" data-g-ir="-1">Volver al índice</button>') +
      '</div>' +
      (sigP ? '<p class="rp-g-volver"><button type="button" class="rp-g-link" data-g-ir="-1">Volver al índice del proceso</button></p>' : '');
  }
  document.addEventListener('click', function (e) {
    var t = e.target; if (!GUIA || !t.closest) return;
    var ir = t.closest('#rp-guia [data-g-ir]');
    if (ir) { var k = parseInt(ir.getAttribute('data-g-ir'), 10); GUIA.i = isNaN(k) ? -1 : k; pintarGuia(); var h = GUIA.i < 0 ? $('rp-g-empezar') : $('rp-g-titulo-parte'); if (h) h.focus(); $('rp-g-parte').scrollIntoView({ block: 'nearest' }); return; }
    if (t.closest('#rp-g-hecho')) {
      var p = (PARTES_PUB[GUIA.g.id] || [])[GUIA.i]; if (!p) return;
      var l = (AVANCE[GUIA.g.id] || []).slice(), j = l.indexOf(p.id);
      if (j >= 0) l.splice(j, 1); else l.push(p.id);
      AVANCE[GUIA.g.id] = l; guardarAvance(); pintarGuia(); pintar();
      var b = $('rp-g-hecho'); if (b) b.focus();
      return;
    }
    if (t.id === 'rp-g-cerrar' || t.id === 'rp-guia') { var d = $('rp-guia'); if (d.open) d.close(); }
  });
  document.addEventListener('close', function (e) { if (e.target && e.target.id === 'rp-guia') { $('rp-g-parte').innerHTML = ''; GUIA = null; } }, true);

  /* ── Profesor autorizado: Mis recursos ── */
  function autorizado() {
    var f = FB.fs;
    return f.getDoc(f.doc(FB.db, 'perfiles_docentes', S.uid)).then(function (d) {
      if (!(d.exists() && d.data().subir === true)) return;
      PUEDE = true; $('rp-mios').hidden = false;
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

  function VER_COMO(t) { return '<p><button type="button" class="rp-g-link" data-tutorial="2:' + t + '" aria-haspopup="dialog">Ver cómo, paso a paso</button></p>'; }

  function formulario(x) {
    editando = x || null;
    if (x) modo = x.estructura ? 'grupo' : x.video ? 'video' : 'doc';
    var esVideo = modo === 'video', esGrupo = modo === 'grupo';
    var r = x || { tipo: esVideo ? 'video' : 'guia', alcance: 'comunidad', audiencia: ['alumno', 'profesor'], estructura: 'capitulos' };
    var aud = function (v, t) { return '<label><input type="checkbox" name="aud" value="' + v + '"' + ((r.audiencia || []).indexOf(v) >= 0 ? ' checked' : '') + '> ' + t + '</label>'; };
    var tipos = Object.keys(TIPOS).filter(function (k) { return esVideo ? k === 'video' || k === 'tutorial' : k !== 'video'; });
    var pest = function (m, t) { return '<button class="c-tab" type="button" role="tab" id="rp-m-' + m + '" aria-selected="' + (modo === m) + '" tabindex="' + (modo === m ? 0 : -1) + '" aria-controls="rp-f">' + t + '</button>'; };
    var pestanas = x ? '' :
      '<div class="c-tabs rp-modo" role="tablist" aria-label="Qué vas a compartir">' + pest('doc', 'Documento') + pest('video', 'Video') + pest('grupo', 'Guía o proceso') + '</div>';
    var reglas = esGrupo
      ? '<div class="rp-reglas"><p><b>Una guía o proceso reúne varias partes en orden:</b> capítulos de un tutorial, pasos de un flujo de trabajo, volúmenes de una serie o secciones de una guía.</p>' +
        '<p class="rp-ayuda">Primero crea la guía con su título, descripción e imagen; después agregas sus partes (videos de Drive, OneDrive o YouTube propio, y documentos PDF u Office) y las ordenas. Los alumnos la ven como un solo proceso, con índice y avance.</p>' + VER_COMO('grupo') + '</div>'
      : esVideo
      ? '<div class="rp-reglas"><p><b>Los videos no se suben a la plataforma.</b> Pega el enlace de Google Drive u OneDrive; el video sigue en tu cuenta y aquí solo se muestra.</p>' +
        '<p class="rp-ayuda">Se admiten: Google Drive (recomendado), OneDrive de UDEM, OneDrive personal y YouTube solo para videos propios, exclusivos para UDEM y sin distribución externa. No se admiten: archivos de video ni otros sitios.</p>' + VER_COMO('video') + '</div>'
      : '<div class="rp-reglas"><p><b>Se admiten:</b> PDF (recomendado), Word (.docx), PowerPoint (.pptx), Excel (.xlsx) y texto (.txt, .md) hasta 20 MB; imágenes JPG, PNG o WebP hasta 10 MB.</p>' +
        '<p class="rp-ayuda"><b>No se admiten:</b> videos (compártelos como enlace en la pestaña «Video»), audio, ZIP, formatos antiguos de Office (.doc, .ppt, .xls) ni archivos de software 3D.</p>' + VER_COMO('doc') + '</div>';
    $('rp-form').innerHTML =
      '<div class="rp-form-cab"><h3 id="rp-form-t">' + (x ? (esGrupo ? 'Editar datos de la guía' : esVideo ? 'Editar video' : 'Editar recurso') : 'Compartir un recurso') + '</h3>' +
        '<button type="button" class="rp-t-ayuda" data-tutorial="' + (x ? '5' : '0') + '" aria-haspopup="dialog">Guía paso a paso</button></div>' + pestanas + reglas +
      '<p class="aca-msg">' + (x ? (esGrupo ? (x.estado === 'borrador' ? 'La guía sigue en borrador hasta que la envíes a revisión.' : 'Al guardar cambios, la guía vuelve a revisión.') : 'Al guardar cambios, el recurso vuelve a revisión.' + (esVideo ? '' : ' Para cambiar solo el archivo, usa «Reemplazar archivo».')) : 'La coordinación revisa cada recurso antes de publicarlo.') + '</p>' +
      '<form class="aca-form" id="rp-f" novalidate>' +
        (esGrupo
          ? '<label class="ancho">Estructura<select name="estructura">' + opciones(Object.keys(ESTRUCTURA).map(function (k) { return [k, ESTRUCTURA[k].nombre]; }), r.estructura) + '</select>' +
              '<small class="rp-ayuda">Tutorial: varios videos de una misma explicación. Flujo: pasos que se siguen en orden. Serie: entregas o volúmenes. Guía completa: secciones de un tema.</small></label>' +
            '<label class="ancho">Imagen representativa (opcional)<input type="file" name="imagen" accept=".jpg,.jpeg,.png,.webp"><small class="rp-ayuda">JPG, PNG o WebP hasta 10 MB. Solo se guarda una miniatura.</small></label>' +
            '<div class="ancho rp-previa" id="rp-previa"' + (mini(r.miniatura) ? '' : ' hidden') + '>' + (mini(r.miniatura) ? '<img src="' + mini(r.miniatura) + '" alt=""><span class="rp-ayuda">Imagen actual</span>' : '') + '</div>'
          : esVideo
          ? '<label class="ancho">Enlace del video<textarea name="video" rows="2" maxlength="1200" required aria-describedby="rp-video-ayuda" placeholder="https://drive.google.com/file/d/…">' + esc(x && x.video ? V.comoTexto(x.video) : '') + '</textarea>' +
              '<small id="rp-video-ayuda" class="rp-ayuda">Enlace de «Compartir» de Drive, o el código «Insertar» de OneDrive.</small></label>' +
            '<label class="ancho rp-propio" id="rp-propio-l" hidden><input type="checkbox" name="propio"' + (x && x.video && x.video.propio ? ' checked' : '') + '> ' +
              '<span>Declaro que este video es <b>de mi autoría</b> (lo desarrollé yo), es <b>exclusivo para la comunidad UDEM</b> y <b>no tiene distribución externa</b>. En YouTube está como «No listado».</span></label>' +
            AYUDA_VIDEO + '<div class="ancho rp-previa rp-previa-video" id="rp-previa" hidden></div>'
          : (x ? '' : '<label class="ancho">Archivo<input type="file" name="archivo" accept="' + ACEPTA + '" required aria-describedby="rp-archivo-ayuda"><small id="rp-archivo-ayuda" class="rp-ayuda">PDF, Word, PowerPoint, Excel o texto hasta 20 MB; imagen hasta 10 MB.</small></label>' +
            '<div class="ancho rp-previa" id="rp-previa" hidden></div>')) +
        '<label class="ancho">' + (esGrupo ? 'Título de la guía o proceso' : 'Título') + '<input name="titulo" maxlength="120" required value="' + esc(r.titulo || '') + '"></label>' +
        '<label class="ancho">' + (esGrupo ? 'Descripción del proceso (qué se aprende y en qué orden)' : 'Descripción para alumnos') + '<textarea name="resumen" maxlength="600" rows="3">' + esc(r.resumen || '') + '</textarea></label>' +
        (esGrupo ? '<input type="hidden" name="tipo" value="' + esc(r.tipo === 'tutorial' ? 'tutorial' : 'guia') + '">'
          : '<label>Tipo<select name="tipo">' + opciones(tipos.map(function (k) { return [k, TIPOS[k]]; }), tipos.indexOf(r.tipo) >= 0 ? r.tipo : tipos[0]) + '</select></label>') +
        '<label>Disciplina<select name="disciplina">' + opciones(DISCIPLINAS, r.disciplina, 'Sin disciplina') + '</select></label>' +
        '<label>Software<select name="software">' + opciones(SOFTWARE, r.software, 'Sin software') + '</select></label>' +
        '<label>Semestre<select name="semestre">' + opciones([1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return [String(n), n + '.º']; }), r.semestre ? String(r.semestre) : '', 'Cualquiera') + '</select></label>' +
        '<label>¿Para quién es?<select name="alcance">' + opciones(Object.keys(ALCANCE).map(function (k) { return [k, ALCANCE[k]]; }), r.alcance) + '</select></label>' +
        '<label>Materia (opcional)<input name="materia" maxlength="80" value="' + esc(r.materia || '') + '"></label>' +
        '<fieldset class="ancho"><legend>Quién podrá verlo cuando se publique</legend>' + aud('alumno', 'Alumnos') + aud('profesor', 'Profesores') + aud('exlaed', 'ExLAED') + '</fieldset>' +
        '<div class="ancho rp-barra" id="rp-barra" hidden><progress id="rp-prog" max="100" value="0"></progress><span id="rp-pct" aria-live="polite"></span></div>' +
        '<p class="aca-msg ancho" id="rp-m" role="status" aria-live="polite"></p>' +
        '<div class="go-row ancho">' + (x ? '<button class="go ghost" type="button" id="rp-cancelar">Cancelar</button>' : '') +
          '<button class="go" type="submit">' + (esGrupo ? (x ? 'Guardar datos' : 'Crear y agregar partes') : x ? 'Guardar y enviar a revisión' : esVideo ? 'Guardar y enviar a revisión' : 'Subir y enviar a revisión') + '</button></div>' +
      '</form>';
    var fm = $('rp-f');
    fm.addEventListener('submit', esGrupo ? guardarGrupo : x ? guardarEdicion : (esVideo ? guardarVideo : subirNuevo));
    if (x) $('rp-cancelar').addEventListener('click', function () { modo = 'doc'; if (x.estructura) editorGrupo(x.id); else formulario(); });
    if (fm.imagen) fm.imagen.addEventListener('change', function () {
      var file = fm.imagen.files[0], box = $('rp-previa'), m = $('rp-m'); MINI_LISTA = '';
      if (!file) return;
      var err = /^image\//.test(tipoDe(file)) ? (file.size > LIMITE_IMG ? 'La imagen pesa ' + kb(file.size) + '; el máximo es 10 MB.' : '') : 'Elige una imagen JPG, PNG o WebP.';
      m.className = 'aca-msg ancho' + (err ? ' err' : ''); m.textContent = err; if (err) return;
      miniatura(file).then(function (d) { MINI_LISTA = d; box.hidden = !d; box.innerHTML = d ? '<img src="' + d + '" alt=""><span class="rp-ayuda">Miniatura lista</span>' : ''; });
    });
    if (fm.archivo) fm.archivo.addEventListener('change', function () { previa(fm.archivo.files[0]); });
    if (fm.video) {
      var t = null;
      fm.video.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { previaVideo(fm.video.value); }, 400); });
      if (fm.video.value) previaVideo(fm.video.value);
    }
    if (!x) {
      var MODOS = ['doc', 'video', 'grupo'];
      var cambiar = function (m) { if (m === modo) return; modo = m; formulario(); $('rp-m-' + m).focus(); };
      MODOS.forEach(function (m) { $('rp-m-' + m).addEventListener('click', function () { cambiar(m); }); });
      document.querySelector('.rp-modo').addEventListener('keydown', function (e) {
        var i = MODOS.indexOf(modo), n = e.key === 'ArrowRight' ? (i + 1) % 3 : e.key === 'ArrowLeft' ? (i + 2) % 3 : e.key === 'Home' ? 0 : e.key === 'End' ? 2 : -1;
        if (n >= 0) { e.preventDefault(); cambiar(MODOS[n]); }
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
      VISIBLES = MIOS.filter(function (x) { return !x.grupo; });   // las partes se administran dentro de su guía
      if (EDITOR) editorGrupo(EDITOR, true);
      var ul = $('rp-mios-lista');
      ul.innerHTML = VISIBLES.length ? VISIBLES.map(function (x, i) {
        var m = mini(x.miniatura), est = x.estado;
        var acc = [], partes = x.estructura ? partesDe(x.id) : [];
        if (x.estructura) {
          acc.push('<button class="go" type="button" data-acc="partes" data-id="' + esc(x.id) + '">Partes (' + partes.length + ')</button>');
          acc.push('<button class="go ghost" type="button" data-acc="editar" data-id="' + esc(x.id) + '">Editar datos</button>');
          if (est === 'archivado' || est === 'restringido' || est === 'ajustes' || est === 'borrador') { if (partes.length) acc.push('<button class="go ghost" type="button" data-acc="revision" data-id="' + esc(x.id) + '">Enviar a revisión</button>'); }
          else acc.push('<button class="go ghost" type="button" data-acc="archivar" data-id="' + esc(x.id) + '">Archivar</button>');
        } else if (est !== 'subiendo') {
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
            '<span class="rp-ayuda">' + esc(x.estructura
              ? [(ESTRUCTURA[x.estructura] || {}).nombre, partes.length + ' ' + (partes.length === 1 ? 'parte' : 'partes'), pendientes(partes) ? pendientes(partes) + ' en revisión o por ajustar' : ''].filter(Boolean).join(' · ')
              : [TIPOS[x.tipo], x.disciplina, x.video ? 'Video en ' + V.nombre(x.video) : x.archivo ? x.archivo.nombre + ' · ' + kb(x.archivo.bytes || 0) : ''].filter(Boolean).join(' · ')) + '</span>' +
            (est === 'ajustes' && x.mensaje ? '<span class="rp-nota">Coordinación: ' + esc(x.mensaje) + '</span>' : '') + '</span>' +
          '<span class="rp-orden"><button type="button" class="rp-mover" data-acc="subir" data-id="' + esc(x.id) + '" aria-label="Subir «' + esc(x.titulo) + '»"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="rp-mover" data-acc="bajar" data-id="' + esc(x.id) + '" aria-label="Bajar «' + esc(x.titulo) + '»"' + (i === VISIBLES.length - 1 ? ' disabled' : '') + '>↓</button></span>' +
          '<span class="go-row rp-acc">' + acc.join('') + '</span></li>';
      }).join('') : '<li class="rp-vacio">Todavía no subes recursos.</li>';
    }).catch(function () { $('rp-mios-lista').innerHTML = '<li class="rp-vacio">No se pudieron cargar tus recursos.</li>'; });
  }

  /* ── Guías y procesos: crear el grupo y administrar sus partes ── */
  function partesDe(gid) { return MIOS.filter(function (x) { return x.grupo === gid; }).sort(function (a, b) { return (a.parte || 0) - (b.parte || 0); }); }
  function pendientes(partes) { return partes.filter(function (p) { return p.estado !== 'publicado'; }).length; }

  function guardarGrupo(e) {
    e.preventDefault();
    var fm = $('rp-f'), m = $('rp-m'), btn = fm.querySelector('[type=submit]'), x = editando;
    var v = campos(fm), err = errorDeCampos(v);
    m.className = 'aca-msg ancho err'; m.textContent = err; if (err) return;
    v.estructura = fm.estructura.value; v.tipo = v.estructura === 'capitulos' ? 'tutorial' : 'guia';
    var f = FB.fs; btn.disabled = true;
    var listo;
    if (x) {
      var del = f.deleteField(), c = Object.assign(v, { estado: x.estado === 'borrador' ? 'borrador' : 'en_revision', actualizado: f.serverTimestamp() });
      ['disciplina', 'software', 'semestre'].forEach(function (k) { if (!(k in v) && k in x) c[k] = del; });
      if (MINI_LISTA) c.miniatura = MINI_LISTA;
      listo = f.updateDoc(f.doc(FB.db, 'recursos', x.id), c).then(function () { return x.id; });
    } else {
      var ref = f.doc(f.collection(FB.db, 'recursos'));
      var orden = VISIBLES.reduce(function (a, r) { return Math.max(a, r.orden || 0); }, 0) + 1;
      var doc = Object.assign(v, { estado: 'borrador', enlace: '', origen: 'carga', orden: Math.min(orden, 9999), autor: S.uid, creado: f.serverTimestamp(), actualizado: f.serverTimestamp() });
      if (MINI_LISTA) doc.miniatura = MINI_LISTA;
      listo = f.setDoc(ref, doc).then(function () { return ref.id; });
    }
    listo.then(function (id) { MINI_LISTA = ''; EDITOR = id; return misRecursos(); })
      .then(function () { var mm = $('rp-g-msj'); if (mm) mm.textContent = x ? 'Datos guardados.' : 'Guía creada. Ahora agrega sus partes.'; })
      .catch(function () { btn.disabled = false; m.className = 'aca-msg ancho err'; m.textContent = 'No se pudo guardar la guía. Inténtalo de nuevo.'; });
  }

  /* Editor de la guía: datos generales, partes en orden y formulario para agregar o editar una parte */
  function editorGrupo(gid, conservar) {
    var g = MIOS.filter(function (r) { return r.id === gid; })[0];
    if (!g) { EDITOR = null; formulario(); return; }
    var abierto = conservar && $('rp-pf') ? { id: $('rp-pf').dataset.id || '', html: null } : null;
    EDITOR = gid; editando = null;
    var E = ESTRUCTURA[g.estructura] || ESTRUCTURA.guia_completa, partes = partesDe(gid), est = g.estado;
    $('rp-form').innerHTML =
      '<p class="rp-g-volver"><button type="button" class="rp-g-link" id="rp-e-salir">← Compartir otro recurso</button>' +
        '<button type="button" class="rp-t-ayuda" data-tutorial="2:grupo" aria-haspopup="dialog">Guía paso a paso</button></p>' +
      '<p class="gr-rol">' + esc(E.nombre) + '</p><h3 id="rp-form-t">' + esc(g.titulo) + '</h3>' +
      '<p><span class="rp-estado" data-estado="' + esc(est) + '">' + esc(ESTADO[est] || est) + '</span></p>' +
      (est === 'ajustes' && g.mensaje ? '<p class="rp-nota">Coordinación: ' + esc(g.mensaje) + '</p>' : '') +
      '<p class="aca-msg" id="rp-g-msj" role="status" aria-live="polite">' + (est === 'publicado' ? 'La guía está publicada. Las partes que agregues o edites pasan a revisión y aparecen cuando la coordinación las apruebe.' : est === 'borrador' ? 'Agrega las partes en orden y, cuando esté completa, envíala a revisión.' : '') + '</p>' +
      '<div class="go-row"><button type="button" class="go ghost" data-acc="editar" data-id="' + esc(gid) + '">Editar datos</button>' +
        ((est === 'borrador' || est === 'ajustes' || est === 'restringido' || est === 'archivado') && partes.length ? '<button type="button" class="go" id="rp-e-enviar">Enviar a revisión</button>' : '') + '</div>' +
      '<h4 class="rp-e-sub">' + esc(E.partes.charAt(0).toUpperCase() + E.partes.slice(1)) + ' (' + partes.length + ')</h4>' +
      (partes.length ? '<ol class="rp-partes">' + partes.map(function (p, k) {
        return '<li><span class="rp-g-n">' + (k + 1) + '</span><span class="rp-dato"><b>' + esc(p.titulo) + '</b>' +
          '<span class="rp-ayuda">' + esc((p.video ? 'Video · ' + V.nombre(p.video) : p.archivo ? 'Documento · ' + p.archivo.nombre : 'Documento')) + ' · <span class="rp-estado" data-estado="' + esc(p.estado) + '">' + esc(ESTADO[p.estado] || p.estado) + '</span></span>' +
          (p.estado === 'ajustes' && p.mensaje ? '<span class="rp-nota">Coordinación: ' + esc(p.mensaje) + '</span>' : '') + '</span>' +
          '<span class="rp-orden"><button type="button" class="rp-mover" data-pacc="subir" data-id="' + esc(p.id) + '" aria-label="Subir «' + esc(p.titulo) + '»"' + (k === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" class="rp-mover" data-pacc="bajar" data-id="' + esc(p.id) + '" aria-label="Bajar «' + esc(p.titulo) + '»"' + (k === partes.length - 1 ? ' disabled' : '') + '>↓</button></span>' +
          '<span class="go-row rp-acc"><button type="button" class="go ghost" data-pacc="editar" data-id="' + esc(p.id) + '">Editar</button>' +
          ((p.video ? V.insertar(p.video) : driveId(p)) ? '<button type="button" class="go ghost" data-ver="' + esc(p.id) + '">Ver</button>' : '') +
          ((p.estado === 'ajustes' || p.estado === 'restringido' || p.estado === 'archivado') ? '<button type="button" class="go ghost" data-pacc="revision" data-id="' + esc(p.id) + '">Enviar a revisión</button>' : '') +
          '<button type="button" class="go ghost rp-borrar" data-acc="eliminar" data-id="' + esc(p.id) + '">Retirar</button></span></li>';
      }).join('') + '</ol>' : '<p class="rp-ayuda">Todavía no tiene partes.</p>') +
      '<div id="rp-pf-caja"></div>';
    $('rp-e-salir').addEventListener('click', function () { EDITOR = null; modo = 'doc'; formulario(); });
    if ($('rp-e-enviar')) $('rp-e-enviar').addEventListener('click', function () {
      cambiarEstado(g, 'en_revision', 'Guía enviada a revisión con sus ' + partes.length + ' partes.');
    });
    formParte(g, abierto && abierto.id ? MIOS.filter(function (r) { return r.id === abierto.id; })[0] : null);
  }

  var MODO_PARTE = 'video';
  function formParte(g, p) {
    var E = ESTRUCTURA[g.estructura] || ESTRUCTURA.guia_completa, n = partesDe(g.id).length;
    if (p) MODO_PARTE = p.video ? 'video' : 'doc';
    var esV = MODO_PARTE === 'video';
    $('rp-pf-caja').innerHTML =
      '<form class="aca-form rp-pf" id="rp-pf" data-id="' + esc(p ? p.id : '') + '" novalidate aria-labelledby="rp-pf-t">' +
        '<h4 class="ancho rp-e-sub" id="rp-pf-t">' + (p ? 'Editar ' + E.parte.toLowerCase() + ' ' + p.parte : 'Agregar ' + E.parte.toLowerCase() + ' ' + (n + 1)) + '</h4>' +
        (p ? '' : '<div class="ancho c-tabs rp-modo rp-modo-2" role="tablist" aria-label="Tipo de parte">' +
          '<button class="c-tab" type="button" role="tab" id="rp-pm-video" aria-selected="' + esV + '" tabindex="' + (esV ? 0 : -1) + '">Video</button>' +
          '<button class="c-tab" type="button" role="tab" id="rp-pm-doc" aria-selected="' + !esV + '" tabindex="' + (esV ? -1 : 0) + '">Documento</button></div>') +
        '<label class="ancho">Título de la parte<input name="titulo" maxlength="120" required value="' + esc(p ? p.titulo : '') + '"></label>' +
        '<label class="ancho">Descripción (qué se ve en esta parte)<textarea name="resumen" maxlength="600" rows="2">' + esc(p ? p.resumen || '' : '') + '</textarea></label>' +
        (esV
          ? '<label class="ancho">Enlace del video<textarea name="video" rows="2" maxlength="1200" required placeholder="Drive, OneDrive o YouTube propio">' + esc(p && p.video ? V.comoTexto(p.video) : '') + '</textarea></label>' +
            '<label class="ancho rp-propio" id="rp-propio-l" hidden><input type="checkbox" name="propio"' + (p && p.video && p.video.propio ? ' checked' : '') + '> <span>Declaro que este video es <b>de mi autoría</b>, es <b>exclusivo para UDEM</b> y <b>no tiene distribución externa</b> («No listado» en YouTube).</span></label>' +
            AYUDA_VIDEO + '<div class="ancho rp-previa rp-previa-video" id="rp-previa" hidden></div>'
          : (p ? '<label class="ancho">Reemplazar el archivo (opcional)<input type="file" name="archivo" accept="' + ACEPTA + '"></label>'
               : '<label class="ancho">Archivo<input type="file" name="archivo" accept="' + ACEPTA + '" required><small class="rp-ayuda">PDF, Word, PowerPoint, Excel o texto hasta 20 MB; imagen hasta 10 MB.</small></label>') +
            '<div class="ancho rp-previa" id="rp-previa" hidden></div>') +
        '<div class="ancho rp-barra" id="rp-barra" hidden><progress id="rp-prog" max="100" value="0"></progress><span id="rp-pct" aria-live="polite"></span></div>' +
        '<p class="aca-msg ancho" id="rp-m" role="status" aria-live="polite"></p>' +
        '<div class="go-row ancho">' + (p ? '<button class="go ghost" type="button" id="rp-pf-cancelar">Cancelar</button>' : '') +
          '<button class="go" type="submit">' + (p ? 'Guardar parte' : 'Agregar a la guía') + '</button></div></form>';
    var fm = $('rp-pf');
    fm.addEventListener('submit', function (e) { e.preventDefault(); guardarParte(g, p); });
    if (p) $('rp-pf-cancelar').addEventListener('click', function () { formParte(g, null); });
    if (fm.video) {
      var t = null;
      fm.video.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { previaVideo(fm.video.value); }, 400); });
      if (fm.video.value) previaVideo(fm.video.value);
    }
    if (fm.archivo) fm.archivo.addEventListener('change', function () { previa(fm.archivo.files[0]); });
    if (!p) ['video', 'doc'].forEach(function (k) { $('rp-pm-' + k).addEventListener('click', function () { if (MODO_PARTE !== k) { MODO_PARTE = k; formParte(g, null); $('rp-pm-' + k).focus(); } }); });
  }

  function guardarParte(g, p) {
    var fm = $('rp-pf'), m = $('rp-m'), btn = fm.querySelector('[type=submit]'), f = FB.fs;
    var titulo = fm.titulo.value.trim(), resumen = fm.resumen.value.trim();
    var err = titulo.length < 3 ? 'Escribe un título de al menos 3 caracteres.' : /[<>{}\\]/.test(titulo + resumen) ? 'El texto no puede llevar < > { } ni \\.' : '';
    var lv = fm.video ? conDeclaracion(fm, V.leer(fm.video.value)) : null, file = fm.archivo ? fm.archivo.files[0] : null;
    if (!err && lv && lv.error) err = lv.error;
    if (!err && fm.archivo && (file || !p)) err = errorDeArchivo(file);
    m.className = 'aca-msg ancho err'; m.textContent = err; if (err) return;
    btn.disabled = true; m.className = 'aca-msg ancho'; m.textContent = 'Guardando…';
    var base = { titulo: titulo, resumen: resumen, actualizado: f.serverTimestamp() }, listo;
    if (p) {
      var c = Object.assign(base, { estado: 'en_revision' });
      if (lv) c.video = lv.video;
      if (file) { c.archivo = { nombre: file.name.slice(0, 140), mime: tipoDe(file), bytes: file.size }; c.estado = 'subiendo'; }
      listo = (file ? miniatura(file).then(function (d) { c.miniatura = d || f.deleteField(); }) : Promise.resolve())
        .then(function () { return f.updateDoc(f.doc(FB.db, 'recursos', p.id), c); })
        .then(function () { if (file) return enviarArchivo(p.id, file, tipoDe(file)); });
    } else {
      var ref = f.doc(f.collection(FB.db, 'recursos')), n = partesDe(g.id).reduce(function (a, x) { return Math.max(a, x.parte || 0); }, 0) + 1;
      var doc = Object.assign(base, { tipo: lv ? 'video' : 'documento', audiencia: g.audiencia, alcance: g.alcance || 'comunidad', origen: 'carga', enlace: '',
        grupo: g.id, parte: Math.min(n, 200), orden: Math.min(n, 9999), autor: S.uid, creado: f.serverTimestamp(), estado: lv ? 'en_revision' : 'subiendo' });
      ['disciplina', 'software', 'semestre', 'materia'].forEach(function (k) { if (g[k]) doc[k] = g[k]; });
      if (lv) doc.video = lv.video; else doc.archivo = { nombre: file.name.slice(0, 140), mime: tipoDe(file), bytes: file.size };
      listo = (file ? (MINI_LISTA ? Promise.resolve(MINI_LISTA) : miniatura(file)) : Promise.resolve(''))
        .then(function (d) { if (d) doc.miniatura = d; return f.setDoc(ref, doc); })
        .then(function () { if (file) return enviarArchivo(ref.id, file, tipoDe(file)); });
    }
    listo.then(function () { MINI_LISTA = ''; if ($('rp-pf')) $('rp-pf').dataset.id = ''; return misRecursos(); })
      .then(function () { var mm = $('rp-g-msj'); if (mm) mm.textContent = p ? 'Parte guardada; pasa a revisión.' : 'Parte agregada.' + (file ? ' El archivo se procesa en unos minutos.' : ''); })
      .catch(function () { btn.disabled = false; m.className = 'aca-msg ancho err'; m.textContent = 'No se pudo guardar la parte. Revisa tu conexión e inténtalo de nuevo.'; });
  }

  function moverParte(p, dir) {
    var l = partesDe(p.grupo), i = l.indexOf(p), q = l[i + dir]; if (!q) return;
    var f = FB.fs, lote = f.writeBatch(FB.db), ts = f.serverTimestamp(), a = p.parte, b = q.parte;
    if (a === b) { a = i + 1; b = i + 1 + dir; }
    lote.update(f.doc(FB.db, 'recursos', p.id), { parte: b, actualizado: ts });
    lote.update(f.doc(FB.db, 'recursos', q.id), { parte: a, actualizado: ts });
    lote.commit().then(misRecursos).then(function () { var bt = document.querySelector('[data-pacc="' + (dir < 0 ? 'subir' : 'bajar') + '"][data-id="' + p.id + '"]'); if (bt && !bt.disabled) bt.focus(); })
      .catch(function () { var mm = $('rp-g-msj'); if (mm) { mm.className = 'aca-msg err'; mm.textContent = 'No se pudo cambiar el orden.'; } });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#rp-form [data-pacc]'); if (!b) return;
    var p = MIOS.filter(function (r) { return r.id === b.getAttribute('data-id'); })[0]; if (!p) return;
    var a = b.getAttribute('data-pacc'), g = MIOS.filter(function (r) { return r.id === p.grupo; })[0];
    if (a === 'subir') moverParte(p, -1);
    else if (a === 'bajar') moverParte(p, 1);
    else if (a === 'editar' && g) { formParte(g, p); $('rp-pf').scrollIntoView({ block: 'nearest' }); $('rp-pf').titulo.focus(); }
    else if (a === 'revision') cambiarEstado(p, 'en_revision', 'Parte enviada a revisión.');
  });

  function cambiarEstado(x, estado, texto) {
    var f = FB.fs, m = $('rp-mios-m');
    return f.updateDoc(f.doc(FB.db, 'recursos', x.id), { estado: estado, actualizado: f.serverTimestamp() }).then(function () {
      m.className = 'aca-msg'; m.textContent = texto; return Promise.all([misRecursos(), cargar()]);
    }).catch(function () { m.className = 'aca-msg err'; m.textContent = 'No se pudo hacer el cambio. Inténtalo de nuevo.'; });
  }
  function mover(x, dir) {
    var i = VISIBLES.indexOf(x), j = i + dir, y = VISIBLES[j]; if (!y) return;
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
    if (a === 'editar') { EDITOR = null; formulario(x); $('rp-form').scrollIntoView({ block: 'start' }); $('rp-f').titulo.focus(); }
    else if (a === 'partes') { editorGrupo(x.id); $('rp-form').scrollIntoView({ block: 'start' }); }
    else if (a === 'reemplazar') reemplazar(x);
    else if (a === 'archivar') cambiarEstado(x, 'archivado', 'Recurso archivado: ya no se muestra en la comunidad.');
    else if (a === 'revision') cambiarEstado(x, 'en_revision', 'Enviado a revisión.');
    else if (a === 'subir') mover(x, -1);
    else if (a === 'bajar') mover(x, 1);
    else if (a === 'eliminar') confirmarEliminar(x);
  });

  function confirmarEliminar(x) {
    var d = $('rp-confirmar'); if (!d) return;
    $('rp-confirmar-t').textContent = x.estructura ? '¿Eliminar la guía «' + x.titulo + '» y todas sus partes?' : x.grupo ? '¿Retirar «' + x.titulo + '» de la guía?' : '¿Eliminar «' + x.titulo + '»?';
    d.dataset.id = x.id;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  document.addEventListener('DOMContentLoaded', function () {
    var d = $('rp-confirmar'); if (!d) return;
    d.addEventListener('close', function () {
      if (d.returnValue !== 'si') return;
      var x = MIOS.filter(function (r) { return r.id === d.dataset.id; })[0];
      if (x) cambiarEstado(x, 'eliminar', x.estructura ? 'Guía eliminada. Sus partes y archivos se borran en unos minutos.' : x.grupo ? 'Parte retirada de la guía.' : 'Recurso eliminado. El archivo se borra de la carpeta en unos minutos.');
    });
  });

  /* La biblioteca principal («Toda la biblioteca», disciplinas, software y búsqueda) también muestra lo publicado por
     los profesores; se abre con la misma ventana de esta sección. */
  function avisarBiblioteca() { try { document.dispatchEvent(new CustomEvent('laed:recursos-profes')); } catch (e) {} }
  function publicados() {
    return LISTA.map(function (x) { var o = Object.assign({}, x); if (x.estructura) { o.partes = (PARTES_PUB[x.id] || []).length; o.hechas = avanceDe(x); } return o; });
  }
  function abrir(id) {
    var x = LISTA.filter(function (r) { return r.id === id; })[0]; if (!x) return;
    if (x.estructura) abrirGuia(x, -1);
    else if (x.video ? V.insertar(x.video) : driveId(x)) ver(x);
    else { var u = x.video ? V.abrir(x.video) : https(x.enlace); if (u) window.open(u, '_blank', 'noopener'); }
  }
  /* Para la guía paso a paso: saber si la cuenta puede cargar y llevar al formulario */
  function irACrear() {
    if (!PUEDE) return;
    if (EDITOR) { EDITOR = null; modo = 'doc'; formulario(); }
    var c = $('rp-form'); if (!c) return;
    c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    var t = $('rp-m-' + modo) || c.querySelector('input,select,textarea'); if (t) t.focus({ preventScroll: true });
  }
  window.LAEDRecursosProfes = { iniciar: iniciar, publicados: publicados, abrir: abrir, ESTRUCTURA: ESTRUCTURA,
    puede: function () { return PUEDE; }, irACrear: irACrear };
})();
