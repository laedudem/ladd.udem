/* LAED · Herramientas: categoría de cada programa y programas agregados desde img/software (ver img/software/LEEME.md) */
(function(){
  if(!window.LAEDSoftware) return;
  var lista=document.getElementById('tool-list'); if(!lista) return;
  var D=null;
  function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function en(){return document.documentElement.lang==='en';}
  function cat(id){var c=D.categorias.filter(function(x){return x.id===id;})[0];return c?(en()?c.en:c.es):'';}
  function pintar(){
    D.software.forEach(function(s){
      var fila=lista.querySelector('[data-sw="'+s.slug+'"]');
      if(!fila){
        fila=document.createElement('div');fila.className='tool-row';fila.setAttribute('data-sw',s.slug);fila.setAttribute('data-auto','');
        fila.innerHTML='<div class="tool-icon-box">'+(s.logo?'<img src="'+esc(s.logo)+'" alt="'+esc(s.nombre)+'" loading="lazy">':'<span class="sw-mono" aria-hidden="true">'+esc(LAEDSoftware.iniciales(s.nombre))+'</span>')+'</div><div><div class="tool-name">'+esc(s.nombre)+'</div><div class="tool-desc"></div></div>';
        lista.appendChild(fila);
      }
      if(fila.hasAttribute('data-auto')) fila.querySelector('.tool-desc').textContent=(en()?s.en:s.es)||cat(s.categoria);
      var nom=fila.querySelector('.tool-name'), t=nom.querySelector('.tool-cat');
      if(!t){t=document.createElement('span');t.className='tool-cat';nom.appendChild(t);}
      t.textContent=cat(s.categoria);
    });
  }
  LAEDSoftware.cargar().then(function(d){D=d;pintar();
    new MutationObserver(pintar).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }).catch(function(){});
})();
