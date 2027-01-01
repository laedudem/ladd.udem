/* Guía paso a paso para profesores: cómo agregar un recurso dentro de Comunidad LAED.
   Ayuda contextual: se abre desde «Compartir un recurso» y desde «Para profesores».
   Las imágenes son capturas reales del formulario (img/tutorial-recursos/). No guarda nada. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var IMG = './img/tutorial-recursos/';
  var DIM = {'paso1-crear':[1200,438],'paso2-datos':[1200,819],'paso3-documento':[1200,299],'paso3-guia':[1200,1273],'paso3-video':[1200,1040],'paso4-vista':[1200,897],'paso5-publicar':[1200,1033],'paso6-administrar':[1200,248]};   // ancho y alto de cada captura
  var PASOS = [
    { corto: 'Crear', titulo: 'Crear el recurso', img: 'paso1-crear', alt: 'Formulario «Compartir un recurso» con las pestañas Documento, Video y Guía o proceso',
      pie: 'Las tres pestañas de «Compartir un recurso».',
      intro: 'Todo se hace en esta misma página, en <b>Guías → Recursos de profesores</b>. Baja hasta «Compartir un recurso» y elige qué vas a compartir:',
      lista: ['<b>Documento:</b> PDF, Word, PowerPoint, Excel, texto o una imagen, como una infografía o una lámina.',
        '<b>Video:</b> un enlace de Google Drive, OneDrive o un video propio de YouTube. El video no se sube: sigue en tu cuenta.',
        '<b>Guía o proceso:</b> varias partes en orden, como un tutorial por capítulos, un flujo de trabajo, una serie por volúmenes o una guía completa.'],
      nota: 'Si no ves «Compartir un recurso», la coordinación todavía no activa la carga de recursos en tu cuenta. Pídeselo y recarga la página.' },
    { corto: 'Información', titulo: 'Información general', img: 'paso2-datos', alt: 'Campos del formulario: título, descripción, tipo, disciplina, software, semestre, para quién es y quién podrá verlo',
      pie: 'Los números coinciden con la lista.',
      intro: 'Estos datos ayudan a que cada alumno encuentre tu recurso en su disciplina y su semestre.',
      lista: ['<b>Título:</b> claro y específico, por ejemplo «Iluminación de tres puntos en Maya».',
        '<b>Descripción:</b> qué se aprende y para qué sirve, en una o dos frases.',
        '<b>Tipo, disciplina y software:</b> con ellos aparece en los filtros de la biblioteca.',
        '<b>Semestre y «¿Para quién es?»:</b> toda la comunidad, una materia o un grupo. Si es para una materia, escribe su nombre.',
        '<b>Quién podrá verlo:</b> alumnos, profesores o ExLAED, cuando se publique.'] },
    { corto: 'Contenido', titulo: 'Agregar el contenido', sub: [
      { id: 'doc', nombre: 'Documento', img: 'paso3-documento', alt: 'Campo «Archivo» con un PDF elegido, su nombre y su tamaño',
        pie: 'El archivo elegido, listo para subir.',
        intro: 'El archivo se guarda en la carpeta institucional de LAED; no necesitas subirlo a ningún otro lado.',
        lista: ['En <b>Archivo</b>, elige el documento desde tu computadora. PDF es lo más recomendable: hasta 20 MB, e imágenes hasta 10 MB.',
          'Al enviarlo, la plataforma lo sube por partes y muestra el avance. No cierres la página hasta que termine.'],
        nota: 'No se admiten videos, audio, ZIP ni archivos de software 3D. Los formatos antiguos (.doc, .ppt, .xls) tampoco: guárdalos como .docx, .pptx o .xlsx.' },
      { id: 'video', nombre: 'Video', img: 'paso3-video', alt: 'Pestaña Video con un enlace de Google Drive pegado y el reproductor de vista previa debajo',
        pie: 'Al pegar el enlace aparece el reproductor.',
        intro: 'Los videos se quedan en tu Drive u OneDrive; aquí solo se muestran.',
        lista: ['En Google Drive: clic derecho en el video → <b>Compartir</b> → «Cualquier persona con el enlace», rol <b>Lector</b>. Copia el enlace.',
          'Pégalo en <b>Enlace del video</b>. Si el reproductor aparece abajo y el video se ve, los permisos están bien.',
          'En OneDrive de UDEM usa <b>⋯ → Insertar → Generar</b> y pega el código completo. De YouTube, solo videos propios en «No listado», y marca la declaración de autoría.'],
        nota: 'Si el reproductor dice «Necesitas permiso», el video está como «Restringido». Cámbialo en Drive y vuelve a pegar el enlace.' },
      { id: 'grupo', nombre: 'Guía por partes', img: 'paso3-guia', alt: 'Editor de una guía por capítulos con tres capítulos en orden y el formulario para agregar el siguiente',
        pie: 'El editor de la guía: partes en orden y formulario para la siguiente.',
        intro: 'En la pestaña <b>Guía o proceso</b> reúnes varias partes en un solo recurso. Los alumnos lo ven con índice y avance.',
        lista: ['Elige la <b>estructura</b>: tutorial por capítulos, flujo de trabajo, serie por volúmenes o guía completa. Escribe título y descripción, agrega una imagen si quieres y toca <b>Crear y agregar partes</b>.',
          'Agrega cada parte con su título y un video o un documento, y toca <b>Agregar a la guía</b>.',
          'Ordena las partes con <b>↑ ↓</b>. Cuando esté completa, toca <b>Enviar a revisión</b>. Mientras tanto queda en borrador y solo tú la ves.'] }
    ] },
    { corto: 'Vista previa', titulo: 'Revisar la vista previa', img: 'paso4-vista', alt: 'Ventana de una guía por capítulos como la ven los alumnos: índice, avance y capítulo abierto',
      pie: 'Así ven los alumnos una guía por capítulos.',
      intro: 'Antes de enviar, revisa cómo se verá:',
      lista: ['<b>Documento:</b> al elegir el archivo aparece su miniatura o su tipo, con el nombre y el tamaño.',
        '<b>Video:</b> el reproductor aparece debajo del enlace. Dale play para confirmar que se ve.',
        '<b>Guía:</b> en el editor ves las partes en orden; con <b>Ver</b> abres cada una.',
        'Ya publicada, los alumnos la abren con índice, avance y los botones Anterior y Siguiente, como en la imagen.'] },
    { corto: 'Publicar', titulo: 'Guardar y publicar', img: 'paso5-publicar', alt: 'Lista «Mis recursos» con los estados Procesando el archivo, En revisión, Publicado y Requiere ajustes',
      pie: 'Cada recurso muestra su estado en «Mis recursos».',
      intro: 'Al tocar <b>Subir y enviar a revisión</b> (o <b>Guardar y enviar a revisión</b>), el recurso queda guardado y pasa a la coordinación. En «Mis recursos» ves en qué va:',
      lista: ['<b>Procesando el archivo:</b> se está guardando en la carpeta institucional. Tarda unos minutos.',
        '<b>En revisión:</b> la coordinación lo está revisando.',
        '<b>Publicado:</b> ya aparece en «Recursos de profesores» y en «Toda la biblioteca», solo para quienes elegiste.',
        '<b>Requiere ajustes:</b> lee la nota de la coordinación, corrige y vuelve a enviarlo.'],
      nota: 'Nada se publica sin la aprobación de la coordinación.' },
    { corto: 'Administrar', titulo: 'Administrar tus recursos', img: 'paso6-administrar', alt: 'Un recurso en «Mis recursos» con los botones Editar, Reemplazar archivo, Archivar, Ver, Eliminar y las flechas para ordenar',
      pie: 'Los botones de cada recurso en «Mis recursos».',
      intro: 'En «Mis recursos» manejas todo lo que compartiste:',
      lista: ['<b>Editar:</b> cambia los datos. Al guardar, vuelve a revisión.',
        '<b>Reemplazar archivo:</b> sube una versión nueva sin perder los datos.',
        '<b>↑ ↓:</b> cambia el orden de tus recursos, o de las partes dentro de una guía.',
        '<b>Archivar:</b> lo retira de la biblioteca sin borrarlo. Con <b>Enviar a revisión</b> puede volver.',
        '<b>Eliminar</b> (en una guía, <b>Retirar</b> para una parte): lo quita de la plataforma y el archivo pasa a la papelera. Pide confirmación.'] }
  ];
  var actual = 0, sub = 'doc', dlg = null;

  function crear() {
    dlg = document.createElement('dialog');
    dlg.className = 'gr-visor rp-tuto'; dlg.id = 'rp-tuto'; dlg.setAttribute('aria-labelledby', 'rp-t-h');
    dlg.innerHTML = '<div class="gr-v-caja">' +
      '<button type="button" class="gr-v-cerrar" id="rp-t-cerrar" aria-label="Cerrar la guía">×</button>' +
      '<header class="rp-t-cab"><p class="gr-rol">Guía para profesores</p><h2 id="rp-t-h">Cómo agregar un recurso</h2>' +
        '<ol class="rp-t-pasos" id="rp-t-pasos">' + PASOS.map(function (p, i) {
          return '<li><button type="button" data-t-ir="' + i + '"><span class="rp-g-n">' + (i + 1) + '</span><span class="rp-t-corto">' + p.corto + '</span></button></li>';
        }).join('') + '</ol>' +
        '<div class="rp-avance"><span id="rp-t-barra"></span></div></header>' +
      '<section class="rp-t-cuerpo" id="rp-t-cuerpo"></section>' +
      '<footer class="rp-t-pie"><button type="button" class="go ghost" id="rp-t-ant">Anterior</button>' +
        '<span class="rp-ayuda" id="rp-t-cuenta" aria-live="polite"></span>' +
        '<button type="button" class="go" id="rp-t-sig">Siguiente</button></footer></div>';
    document.body.appendChild(dlg);
    $('rp-t-cerrar').addEventListener('click', function () { dlg.close(); });
    $('rp-t-ant').addEventListener('click', function () { ir(actual - 1); });
    $('rp-t-sig').addEventListener('click', function () {
      if (actual < PASOS.length - 1) return ir(actual + 1);
      dlg.close();
      var R = window.LAEDRecursosProfes;
      if (R && R.puede && R.puede()) R.irACrear();
    });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) { dlg.close(); return; }
      var b = e.target.closest('[data-t-ir]'); if (b) ir(+b.getAttribute('data-t-ir'));
      var s = e.target.closest('[data-t-sub]'); if (s) { sub = s.getAttribute('data-t-sub'); pintar(); var t = $('rp-t-s-' + sub); if (t) t.focus(); }
    });
    dlg.addEventListener('keydown', function (e) {
      if (e.target.closest('input,textarea,select')) return;
      if (e.target.closest('.rp-t-subs') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        var ids = PASOS[2].sub.map(function (x) { return x.id; }), k = ids.indexOf(sub);
        sub = ids[(k + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]; pintar(); $('rp-t-s-' + sub).focus(); e.preventDefault(); return;
      }
      if (e.key === 'ArrowRight' && actual < PASOS.length - 1) { ir(actual + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft' && actual > 0) { ir(actual - 1); e.preventDefault(); }
    });
  }

  function figura(x) {
    return '<figure class="rp-t-fig"><img src="' + IMG + x.img + '.webp" alt="' + x.alt + '" width="' + DIM[x.img][0] + '" height="' + DIM[x.img][1] + '" loading="lazy" decoding="async">' +
      '<figcaption class="rp-ayuda">' + x.pie + '</figcaption></figure>';
  }
  function lista(l) {
    return '<ol class="rp-t-lista">' + l.map(function (t, i) { return '<li><span class="rp-t-marca" aria-hidden="true">' + (i + 1) + '</span><span>' + t + '</span></li>'; }).join('') + '</ol>';
  }

  function pintar() {
    var p = PASOS[actual], x = p.sub ? p.sub.filter(function (s) { return s.id === sub; })[0] || p.sub[0] : p;
    var subs = p.sub ? '<div class="c-tabs rp-modo rp-t-subs" role="tablist" aria-label="Tipo de contenido">' + p.sub.map(function (s) {
      return '<button class="c-tab" type="button" role="tab" id="rp-t-s-' + s.id + '" data-t-sub="' + s.id + '" aria-selected="' + (s === x) + '" tabindex="' + (s === x ? 0 : -1) + '" aria-controls="rp-t-panel">' + s.nombre + '</button>';
    }).join('') + '</div>' : '';
    var puede = window.LAEDRecursosProfes && window.LAEDRecursosProfes.puede && window.LAEDRecursosProfes.puede();
    $('rp-t-cuerpo').innerHTML =
      '<div class="rp-t-texto"><p class="rp-t-num">Paso ' + (actual + 1) + ' de ' + PASOS.length + '</p>' +
        '<h3 id="rp-t-titulo" tabindex="-1">' + p.titulo + '</h3>' + subs +
        '<div id="rp-t-panel"' + (p.sub ? ' role="tabpanel" aria-labelledby="rp-t-s-' + x.id + '"' : '') + '>' +
          '<p>' + x.intro + '</p>' + lista(x.lista) + (x.nota ? '<p class="rp-t-nota">' + x.nota + '</p>' : '') +
          (actual === PASOS.length - 1 && !puede ? '<p class="rp-t-nota">Para compartir recursos, la coordinación debe activar la carga en tu cuenta.</p>' : '') +
        '</div></div>' + figura(x);
    [].forEach.call(dlg.querySelectorAll('#rp-t-pasos li'), function (li, i) {
      li.classList.toggle('hecho', i < actual);
      var b = li.querySelector('button');
      if (i === actual) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.setAttribute('aria-label', 'Paso ' + (i + 1) + ': ' + PASOS[i].titulo);
    });
    $('rp-t-barra').style.width = Math.round((actual + 1) / PASOS.length * 100) + '%';
    $('rp-t-ant').disabled = actual === 0;
    $('rp-t-cuenta').textContent = 'Paso ' + (actual + 1) + ' de ' + PASOS.length;
    $('rp-t-sig').textContent = actual < PASOS.length - 1 ? 'Siguiente: ' + PASOS[actual + 1].corto.toLowerCase() : (puede ? 'Compartir un recurso' : 'Terminar');
  }

  function ir(i) {
    if (i < 0 || i >= PASOS.length) return;
    actual = i; pintar();
    var c = $('rp-t-cuerpo'); if (c) c.scrollTop = 0;
    var t = $('rp-t-titulo'); if (t) t.focus({ preventScroll: true });
  }

  /* paso: 0–5; tipo: 'doc' | 'video' | 'grupo' para el paso 3 */
  function abrir(paso, tipo) {
    if (!dlg) crear();
    if (tipo) sub = tipo;
    actual = Math.max(0, Math.min(PASOS.length - 1, paso || 0));
    pintar();
    if (!dlg.open) dlg.showModal();
    var t = $('rp-t-titulo'); if (t) t.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tutorial]'); if (!b) return;
    e.preventDefault();
    var v = (b.getAttribute('data-tutorial') || '').split(':');
    abrir(+v[0] || 0, v[1] || '');
  });
  window.LAEDTutorialRecursos = { abrir: abrir };
})();
