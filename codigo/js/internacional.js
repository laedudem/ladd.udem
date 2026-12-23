/* LAED · Experiencias internacionales: ventana de convenios, carruseles de fotos, pestañas de eventos y entrevistas Global Community Professor */
/* Ventana de convenios internacionales (dialog nativo: foco, Esc y regreso del foco) */
(function () {
  var d = document.getElementById('dlg-convenios'); if (!d) return;
  var abrir = document.querySelector('.intl-open');
  if (typeof d.showModal !== 'function') { if (abrir) abrir.hidden = true; return; }
  abrir.addEventListener('click', function () { d.showModal(); abrir.setAttribute('aria-expanded', 'true'); });
  d.addEventListener('close', function () { abrir.setAttribute('aria-expanded', 'false'); abrir.focus(); });
  d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-cerrar]')) d.close(); });
})();
/* Carruseles de fotografías (visitas y eventos) y pestañas de eventos */
(function () {
  function iniciar(mc) {
    var track = mc.querySelector('.mc-track'), slides = [].slice.call(track.children), i = 0;
    var prev = mc.querySelector('.mc-prev'), next = mc.querySelector('.mc-next'), count = mc.querySelector('.mc-count');
    function ir(n) {
      i = (n + slides.length) % slides.length;
      track.style.transform = 'translateX(' + (-100 * i) + '%)';
      slides.forEach(function (s, k) { s.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
      count.textContent = (i + 1) + ' / ' + slides.length;
      if (window.LAEDCargaImg && !mc.closest('[hidden]')) [i, i + 1, i - 1].forEach(function (k) { var s = slides[(k + slides.length) % slides.length]; if (s) window.LAEDCargaImg(s); });
    }
    mc._ir = function () { ir(i); };
    var una = slides.length < 2; prev.hidden = una; next.hidden = una; count.hidden = una;
    prev.addEventListener('click', function () { ir(i - 1); });
    next.addEventListener('click', function () { ir(i + 1); });
    mc.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { e.preventDefault(); ir(i - 1); } if (e.key === 'ArrowRight') { e.preventDefault(); ir(i + 1); } });
    var x0 = null, y0 = null;
    track.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    track.addEventListener('touchend', function (e) {
      if (x0 === null || una) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) ir(i + (dx < 0 ? 1 : -1));
    });
    ir(0);
  }
  [].forEach.call(document.querySelectorAll('.mc'), iniciar);
  /* Pestañas de eventos (patrón tablist: clic o flechas) */
  [].forEach.call(document.querySelectorAll('.ev-tabs'), function (tl) {
    var tabs = [].slice.call(tl.querySelectorAll('[role="tab"]'));
    function elegir(t, foco) {
      tabs.forEach(function (o) {
        var on = o === t; o.setAttribute('aria-selected', on ? 'true' : 'false'); o.tabIndex = on ? 0 : -1;
        var p = document.getElementById(o.getAttribute('aria-controls')); p.hidden = !on;
        if (on) { var m = p.querySelector('.mc'); if (m && m._ir) m._ir(); }
      });
      if (foco) t.focus();
    }
    tl.addEventListener('click', function (e) { var t = e.target.closest('[role="tab"]'); if (t) elegir(t); });
    tl.addEventListener('keydown', function (e) {
      var k = tabs.indexOf(document.activeElement); if (k < 0) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); elegir(tabs[(k + 1) % tabs.length], true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); elegir(tabs[(k - 1 + tabs.length) % tabs.length], true); }
    });
  });
})();
/* Entrevistas: el reproductor de YouTube se carga solo al pulsar */
document.addEventListener('click',function(e){
  var b=e.target.closest('.gcp-play'); if(!b) return;
  var id=b.getAttribute('data-yt'); if(!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
  var f=document.createElement('iframe');
  f.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0';
  f.title=b.getAttribute('aria-label');
  f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  f.allowFullscreen=true; f.referrerPolicy='strict-origin-when-cross-origin';
  b.replaceWith(f); f.focus();
});
