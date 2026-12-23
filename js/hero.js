/* LAED · Encabezado: el título ocupa exactamente el ancho del contenido, en una línea */
(function () {
  var h = document.querySelector('#hero h1.htitle'); if (!h) return;
  function ajusta() {   // el texto ocupa exactamente el ancho del contenedor común (el mismo de las tarjetas de trayectoria)
    h.style.fontSize = '';
    var cont = h.parentNode, cs = getComputedStyle(cont), disp = cont.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var r = document.createRange(); r.selectNodeContents(h);
    var w = r.getBoundingClientRect().width, fs = parseFloat(getComputedStyle(h).fontSize);
    if (w > 0) h.style.fontSize = (Math.floor(fs * disp / w * 100) / 100) + 'px';
  }
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(ajusta, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajusta); else ajusta();
  new MutationObserver(function () { setTimeout(ajusta, 0); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
