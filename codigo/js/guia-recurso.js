/* ─────────────────────────────────────────────────────────────
   LAED · GUÍAS INTEGRADAS EN GUÍAS Y HERRAMIENTAS  (guia-recurso.js)
   Manual de hardware, Render en UE5 (CVars) y Proyectos en UE5.

   Sustituye los scripts en línea de las guías originales (la política de seguridad
   de Comunidad no los permite) con el mismo comportamiento:
   - acceso con la cuenta de Comunidad (como Guías y herramientas);
   - el índice marca la sección que estás leyendo (aria-current) y, en móvil, la mantiene a la vista;
   - botones «COPIAR» de los bloques de código;
   - aparición suave de tarjetas al desplazarse (no ocurre con movimiento reducido);
   - imágenes externas que no cargan se ocultan, como en el original.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var cuerpo = document.body, raiz = document.getElementById('contenido');
  if (!raiz) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Acceso: alumnos, ExLAED y profesores, igual que Guías y herramientas */
  if (window.LAEDAuth) {
    var t = cuerpo.getAttribute('data-titulo') || 'Guías y herramientas';
    LAEDAuth.guard({
      titulo: t, texto: 'Ingresa con tu cuenta de Comunidad LAED para consultar esta guía.',
      opciones: ['alumno', 'egresado', 'profesor'], volver: '../index.html',
      onReady: function (ses) {
        var who = document.getElementById('who'), out = document.getElementById('out');
        if (who && ses) who.textContent = ses.correo + ' · ' + (LAEDAuth.perfiles[ses.perfil] || '');
        if (out) out.addEventListener('click', function () { LAEDAuth.signOut(); location.reload(); });
      }
    });
  }

  /* Índice: sección actual (lateral en escritorio, barra deslizable en móvil y barra del manual) */
  var enlaces = [].slice.call(raiz.querySelectorAll('.rec-lado a[href^="#"], #main-nav a[href^="#"]'));
  var porId = {};
  enlaces.forEach(function (a) { var id = a.getAttribute('href').slice(1); (porId[id] = porId[id] || []).push(a); });
  var secciones = Object.keys(porId).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  var actual = '';
  function marcar(id) {
    if (!id || id === actual) return;
    actual = id;
    enlaces.forEach(function (a) {
      var si = a.getAttribute('href') === '#' + id;
      a.classList.toggle('active', si);
      if (si) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    var barra = (porId[id] && porId[id][0]) ? porId[id][0].closest('.lu-desl-c') : null;
    if (barra && barra.scrollWidth > barra.clientWidth + 2 && window.LAEDUI) LAEDUI.desliza(barra, true);
  }
  if (secciones.length && 'IntersectionObserver' in window) {
    var visibles = {};
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { visibles[e.target.id] = e.isIntersecting; });
      for (var i = secciones.length - 1; i >= 0; i--) {
        var r = secciones[i].getBoundingClientRect();
        if (r.top <= window.innerHeight * 0.35) { marcar(secciones[i].id); return; }
      }
      marcar(secciones[0].id);
    }, { rootMargin: '-20% 0px -60% 0px', threshold: [0, 1] });
    secciones.forEach(function (s) { io.observe(s); });
  }
  enlaces.forEach(function (a) { a.addEventListener('click', function () { marcar(a.getAttribute('href').slice(1)); }); });

  /* Copiar bloques de código: mismo texto y mismo aviso que el original */
  raiz.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copiar]'); if (!b) return;
    var bloque = b.closest('.code-block'), pre = bloque && bloque.querySelector('pre');
    if (!pre || !navigator.clipboard) return;
    var txt = b.textContent;
    navigator.clipboard.writeText(pre.innerText || pre.textContent).then(function () {
      b.textContent = 'COPIADO!'; b.classList.add('copied');
      setTimeout(function () { b.textContent = txt; b.classList.remove('copied'); }, 2000);
    });
  });
  [].forEach.call(raiz.querySelectorAll('[data-copiar]'), function (b) { b.type = 'button'; b.setAttribute('aria-live', 'polite'); });

  /* Aparición de tarjetas (Render en UE5): solo si el sistema no pide menos movimiento */
  var tarjetas = raiz.querySelectorAll('.cvar-block, .card, .preset-card, .tier');
  if (!reduce && tarjetas.length && 'IntersectionObserver' in window && cuerpo.getAttribute('data-guia') === 'unreal-render') {
    var ver = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('gr-visto'); ver.unobserve(e.target); } });
    }, { threshold: 0.05 });
    [].forEach.call(tarjetas, function (el) { el.classList.add('gr-aparece'); ver.observe(el); });
  }

  /* Imágenes externas que no cargan: se ocultan (antes onerror en línea) */
  window.LAEDGuia = {
    ocultarRotas: function (cont) {
      [].forEach.call((cont || raiz).querySelectorAll('img[data-oculta-si-falla]'), function (img) {
        function fuera() { img.style.display = 'none'; }
        if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) fuera();
        else img.addEventListener('error', fuera, { once: true });
      });
    }
  };
  LAEDGuia.ocultarRotas();
})();
