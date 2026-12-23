/* LAED · Enlaces internos (#seccion): desplazamiento suave y dirección actualizada */
document.querySelectorAll('a[href^="#"]').forEach(function (a) {
  a.addEventListener('click', function (e) {
    var h = this.getAttribute('href');
    if (h.length < 2) return;
    var target = document.getElementById(h.slice(1));
    if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); if (history.replaceState) history.replaceState(null, '', h); }
  });
});
