/* LAED · Acordeones con el mismo comportamiento que las etapas de la Trayectoria (plan.js):
   - Secciones informativas (#saber): perfil de ingreso y de egreso, preguntas frecuentes, 8 razones y competencias.
   - Líneas de especialización del encabezado (Animación 2D, Animación 3D, Videojuegos).
   Todas inician contraídas; cada una se abre y se cierra de forma independiente.
   Un enlace a una sección contraída (menú, tarjetas de Comunidad, #faq en la dirección) la abre al llegar. */
(function () {
  var raiz = document.documentElement;
  raiz.classList.add('acc-js');
  function abrir(cont, on) {
    var b = cont.querySelector('.pl-area-h, .tray-h'); if (!b) return;
    b.setAttribute('aria-expanded', on ? 'true' : 'false');
    cont.classList.toggle('abierta', on);
  }
  [].forEach.call(document.querySelectorAll('.acc-item, .tray-card'), function (cont) {
    var b = cont.querySelector('.pl-area-h, .tray-h'); if (!b) return;
    b.addEventListener('click', function () { abrir(cont, b.getAttribute('aria-expanded') !== 'true'); });
    // Tarjetas de especialización: tocar cualquier parte de la tarjeta también la abre o cierra
    if (cont.classList.contains('tray-card')) {
      cont.addEventListener('click', function (e) {
        if (e.target.closest('.tray-h, a, button')) return;
        if (window.getSelection && String(window.getSelection()).length) return;
        abrir(cont, b.getAttribute('aria-expanded') !== 'true');
      });
    }
  });
  /* Llegar a una sección contraída por enlace o por la dirección (#faq) la despliega */
  function porHash(h) {
    if (!h || h.length < 2) return;
    var el; try { el = document.querySelector(h); } catch (e) { return; }
    var cont = el && (el.closest('.acc-item') || el.closest('.tray-card'));
    if (cont) abrir(cont, true);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'); if (a) porHash(a.getAttribute('href'));
  });
  window.addEventListener('hashchange', function () { porHash(location.hash); });
  porHash(location.hash);
})();
