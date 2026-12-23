/* LAED · Idioma ES / EN: cambia textos (data-i18n) y atributos (data-en-*); recuerda la elección */
(function(){
  var EN = window.LAED_EN || {};
  var TITLE = {es: document.title, en: 'Bachelor’s in Animation and Digital Effects · UDEM'};
  var ATTRS = ['alt','placeholder','aria-label','title'];
  function setLang(lang){
    document.querySelectorAll('[data-i18n]').forEach(function(el){
      if (el._es === undefined) el._es = el.innerHTML;
      el.innerHTML = lang === 'en' ? EN[el.getAttribute('data-i18n')] : el._es;
    });
    ATTRS.forEach(function(a){
      document.querySelectorAll('[data-en-' + a + ']').forEach(function(el){
        if (el['_es_' + a] === undefined) el['_es_' + a] = el.getAttribute(a);
        el.setAttribute(a, lang === 'en' ? el.getAttribute('data-en-' + a) : el['_es_' + a]);
      });
    });
    document.documentElement.lang = lang;
    document.title = TITLE[lang];
    document.querySelectorAll('.lang-btn').forEach(function(b){
      var on = b.getAttribute('data-lang') === lang;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    try { localStorage.setItem('laed-lang', lang); } catch(e) {}
  }
  document.querySelectorAll('.lang-btn').forEach(function(b){
    b.addEventListener('click', function(){ setLang(b.getAttribute('data-lang')); });
  });
  var start = 'es';
  var q = /[?&]lang=(en|es)/.exec(location.search);
  if (q) start = q[1];
  else { try { start = localStorage.getItem('laed-lang') || 'es'; } catch(e) {} }
  if (start === 'en') setLang('en');
})();
