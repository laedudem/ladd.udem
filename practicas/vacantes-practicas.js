/* ─────────────────────────────────────────────────────────────
   LAED · VACANTES DE PRÁCTICAS PROFESIONALES (pestaña «Vacantes de prácticas»)

   Muestra el catálogo «practicas-vacantes» (Firestore catalogos/practicas-vacantes),
   que publica cada mañana .github/workflows/actualizar-vacantes.yml con
   scripts/actualizar-practicas.mjs. Lo leen alumnos y profesores con sesión.

   Primero van las prácticas que aceptan candidatos en México y, dentro de cada
   grupo, las remotas. «Ubicación por confirmar» = la publicación no dice si
   acepta residentes en México. Las vencidas no se muestran.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var NE = 'No especificado';
  var D = null, V = { vista: 'todas', q: '', disc: '', modo: '', pago: '', orden: 'prioridad' };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>"']*)?$/.test(u || '') ? u : ''; }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  function dia(s) { if (!s) return null; var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function dias(s) { var d = dia(s); return d ? Math.round((d - hoy) / 864e5) : null; }
  function fmt(s) { var d = dia(s); return d ? d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : NE; }
  function remota(p) { return /^Remoto/.test(p.modo || ''); }
  function estado(p) {
    var c = dias(p.cierre), n = dias(p.pub);
    if (c != null && c < 0) return 'Vencida';
    if (c != null && c <= 7) return 'Por vencer';
    if (n != null && n >= -7) return 'Nueva';
    return 'Activa';
  }
  var MX = { g: 'Abierta a México', y: 'Ubicación por confirmar' };
  var VISTAS = [
    ['todas', 'Todas', function () { return true; }],
    ['remotas', 'Remotas abiertas a México', function (p) { return p.mx === 'g' && remota(p); }],
    ['mexico', 'En México', function (p) { return p.pais === 'México'; }],
    ['confirmar', 'Ubicación por confirmar', function (p) { return p.mx === 'y'; }]
  ];
  function pagoTipo(p) { return /^Pagada/.test(p.pago || '') ? 'Pagada' : p.pago === 'No pagada' ? 'No pagada' : NE; }
  function lista() { return (D.practicas || []).filter(function (p) { return p.mx !== 'r' && estado(p) !== 'Vencida'; }); }

  function iniciar() {
    var cont = $('#vpLista');
    if (!cont || !window.LAEDAuth) return;
    LAEDAuth.catalogo('practicas-vacantes', './vacantes-practicas.json').then(function (d) {
      D = d || { practicas: [] };
      preparar(); pintar();
    }).catch(function () {
      cont.innerHTML = '<p class="pp-empty">Todavía no hay vacantes de prácticas publicadas o no se pudieron cargar. Recarga la página; si sigue igual, avisa a la coordinación.</p>';
    });
  }

  function preparar() {
    var discs = {}, modos = {};
    lista().forEach(function (p) { (p.disc || []).forEach(function (x) { discs[x] = 1; }); modos[p.modo] = 1; });
    $('#vpDisc').insertAdjacentHTML('beforeend', Object.keys(discs).sort().map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''));
    $('#vpModo').insertAdjacentHTML('beforeend', Object.keys(modos).sort().map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''));
    [['#vpQ', 'q'], ['#vpDisc', 'disc'], ['#vpModo', 'modo'], ['#vpPago', 'pago'], ['#vpOrden', 'orden']].forEach(function (a) {
      var el = $(a[0]);
      el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', function () { V[a[1]] = el.value; pintar(); });
    });
    $('#vpVistas').addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'); if (!b) return;
      V.vista = b.getAttribute('data-v'); pintar();
    });
    var g = D.generado ? new Date(D.generado) : null;
    $('#vpAct').textContent = g && !isNaN(g) ? 'Actualizado el ' + g.toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' }) + ' · se renueva cada mañana' : '';
  }

  function filtrar() {
    var vista = VISTAS.filter(function (v) { return v[0] === V.vista; })[0][2], q = norm(V.q);
    var r = lista().filter(function (p) {
      if (!vista(p)) return false;
      if (V.disc && (p.disc || []).indexOf(V.disc) < 0) return false;
      if (V.modo && p.modo !== V.modo) return false;
      if (V.pago && pagoTipo(p) !== V.pago) return false;
      if (q) {
        var rq = p.req || {};
        if (norm([p.estudio, p.puesto, p.pais, p.ciudad, (p.disc || []).join(' '), (rq.software || []).join(' ')].join(' ')).indexOf(q) < 0) return false;
      }
      return true;
    });
    var t = function (s) { var d = dia(s); return d ? d.getTime() : null; };
    var rango = function (p) { return (p.mx === 'g' ? 0 : 2) + (remota(p) ? 0 : 1); };
    r.sort(function (a, b) {
      if (V.orden === 'cierre') { var x = t(a.cierre), y = t(b.cierre); return (x == null ? 9e15 : x) - (y == null ? 9e15 : y); }
      if (V.orden === 'recientes') return (b.pub || '').localeCompare(a.pub || '');
      return rango(a) - rango(b) || (b.pub || '').localeCompare(a.pub || '');
    });
    return r;
  }

  function fila(et, val) { return val ? '<dt>' + et + '</dt><dd>' + val + '</dd>' : ''; }
  function tarjeta(p) {
    var rq = p.req || {}, st = estado(p), url = safeUrl(p.url);
    var port = rq.portafolio === true ? 'Sí, pide portafolio o demo reel' : '';
    return '<article class="vp-card">' +
      '<div class="vp-top"><div><div class="vp-est">' + esc(p.estudio) + '</div><h3>' + esc(p.puesto) + '</h3></div>' +
      '<span class="vp-st vp-' + st.replace(' ', '') + '">' + st + '</span></div>' +
      '<div class="pp-chips">' + (p.disc || []).map(function (x) { return '<span class="chip">' + esc(x) + '</span>'; }).join('') +
      '<span class="chip">' + esc(p.tipo || 'Internship') + '</span><span class="chip">' + esc(p.modo || NE) + '</span></div>' +
      '<div class="vp-mx vp-' + p.mx + '"><i aria-hidden="true"></i><div><b>' + MX[p.mx] + '.</b> ' + esc(p.mxn) + '</div></div>' +
      '<dl class="pp-dl vp-dl">' +
      fila('País', esc(p.pais || NE) + (p.ciudad ? ' · ' + esc(p.ciudad) : '')) +
      fila('Pago', esc(p.pago || NE)) +
      fila('Publicada', p.pub ? fmt(p.pub) : NE) +
      fila('Cierre', p.cierre ? fmt(p.cierre) : 'No especificado en la publicación') +
      fila('Estudios', (rq.estudios || []).length ? esc(rq.estudios.join(' · ')) : NE) +
      fila('Disponibilidad', (rq.disponibilidad || []).length ? esc(rq.disponibilidad.join(' · ')) : NE) +
      fila('Idioma', (rq.idioma || []).length ? esc(rq.idioma.join(', ')) : NE) +
      fila('Software', (rq.software || []).length ? esc(rq.software.join(', ')) : NE) +
      fila('Portafolio', port || NE) +
      fila('Qué harás', rq.nota ? esc(rq.nota) : '') +
      '</dl>' +
      '<div class="vp-foot">' + (url ? '<a class="go" href="' + esc(url) + '" target="_blank" rel="noopener">Ver publicación original</a>' : p.contacto ? '<span class="pp-meta">Contacto: ' + esc(p.contacto) + '</span>' : '') +
      '<span class="pp-meta">Fuente: ' + esc(p.fuente) + (p.verif && p.verificado ? ' · verificada por LAED el ' + fmt(p.verificado) : p.leida && p.revisado ? ' · publicación revisada el ' + fmt(p.revisado) : '') + '</span></div>' +
      '</article>';
  }

  function pintar() {
    var base = lista();
    $('#vpVistas').innerHTML = VISTAS.map(function (v) {
      var n = base.filter(v[2]).length;
      return '<button type="button" data-v="' + v[0] + '" aria-pressed="' + (V.vista === v[0]) + '">' + v[1] + '<em>' + n + '</em></button>';
    }).join('');
    var r = filtrar();
    $('#vpCuenta').textContent = r.length + (r.length === 1 ? ' práctica' : ' prácticas') + ' con estos filtros';
    $('#vpLista').innerHTML = r.length ? r.map(tarjeta).join('') :
      '<p class="pp-empty">Ninguna práctica activa coincide con estos filtros. Quita alguno o vuelve mañana: la lista se renueva cada día.</p>';
    var desc = D.descartadas || [];
    $('#vpDesc').hidden = !desc.length;
    if (desc.length) {
      $('#vpDescN').textContent = desc.length;
      $('#vpDescL').innerHTML = desc.map(function (x) {
        var u = safeUrl(x.url);
        return '<li><b>' + esc(x.estudio) + '</b> · ' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(x.puesto) + '</a>' : esc(x.puesto)) + ' <span>(' + esc(x.pais) + ')</span><br><small>' + esc(x.motivo) + '</small></li>';
      }).join('');
    }
  }

  window.LAEDVacantesPracticas = { iniciar: iniciar };
})();
