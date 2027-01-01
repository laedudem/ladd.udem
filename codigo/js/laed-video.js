/* Comunidad LAED · Videos enlazados de Google Drive y OneDrive (Guías y herramientas).
   Los videos no se suben a la plataforma: el profesor pega el enlace (o el código «Insertar») y aquí solo se guarda
   lo necesario para mostrarlo. Las reglas de Firestore aceptan exactamente los mismos formatos.
   - Google Drive: se guarda solo el ID del archivo y se muestra con /preview (necesita «Cualquier persona con el enlace · Lector").
   - OneDrive personal: el código «Insertar» (onedrive.live.com/embed?…) se muestra dentro; los enlaces 1drv.ms solo se abren.
   - OneDrive UDEM (udemedumx-my.sharepoint.com): el código «Insertar» (…/_layouts/15/embed.aspx…) se muestra dentro si la
     persona tiene sesión de Microsoft UDEM en ese navegador; cualquier otro enlace de ahí solo se abre en OneDrive.
   - YouTube: solo videos propios del profesor, exclusivos para UDEM y sin distribución externa (el profesor lo declara;
     se recomienda visibilidad «No listado»). Se muestra con youtube-nocookie.com. */
(function (global) {
  'use strict';
  var SP = 'udemedumx-my.sharepoint.com';
  var LIMPIO = /^[^\s<>"'`\\]+$/;

  /* Del texto pegado (enlace o <iframe src="…">) saca la dirección */
  function direccion(texto) {
    var t = String(texto || '').trim();
    var m = t.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
    if (m) t = m[1];
    return t.replace(/&amp;/g, '&');
  }

  /* Devuelve { video } o { error } con un mensaje para el profesor */
  function leer(texto) {
    var u = direccion(texto), url;
    if (!u) return { error: 'Pega el enlace del video.' };
    try { url = new URL(u); } catch (e) { return { error: 'Eso no parece un enlace. Cópialo completo desde Drive u OneDrive.' }; }
    if (url.protocol !== 'https:' || !LIMPIO.test(u)) return { error: 'El enlace debe empezar con https:// y no llevar espacios.' };
    var host = url.hostname.toLowerCase();
    if (host === 'drive.google.com') {
      if (/\/folders\//.test(url.pathname)) return { error: 'Ese enlace es de una carpeta. Abre el video y copia el enlace del archivo.' };
      var id = (url.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{20,80})/) || [])[1] || (/^\/(open|uc)$/.test(url.pathname) ? url.searchParams.get('id') : '');
      if (!id || !/^[A-Za-z0-9_-]{20,80}$/.test(id)) return { error: 'No reconocemos ese enlace de Drive. Usa «Compartir → Copiar enlace» sobre el video.' };
      return { video: { proveedor: 'drive', id: id } };
    }
    if (/^(www\.|m\.)?youtube(-nocookie)?\.com$/.test(host) || host === 'youtu.be') {
      var yt = host === 'youtu.be' ? url.pathname.slice(1) : (url.pathname === '/watch' ? url.searchParams.get('v') : (url.pathname.match(/^\/(embed|shorts|live)\/([^/?#]+)/) || [])[2]);
      if (/\/playlist/.test(url.pathname) || (!yt && url.searchParams.get('list'))) return { error: 'Ese enlace es de una lista de reproducción. Abre el video y copia su enlace.' };
      if (!yt || !/^[A-Za-z0-9_-]{11}$/.test(yt)) return { error: 'No reconocemos ese enlace de YouTube. Usa «Compartir → Copiar» en el video.' };
      return { video: { proveedor: 'youtube', id: yt } };
    }
    if (host === 'docs.google.com') return { error: 'Ese enlace es de un documento de Google, no de un video de Drive.' };
    if (host === 'onedrive.live.com' || host === '1drv.ms') {
      if (u.length > 600) return { error: 'El enlace es demasiado largo.' };
      return { video: { proveedor: 'onedrive', url: u } };
    }
    if (host === SP) {
      if (u.length > 800) return { error: 'El enlace es demasiado largo.' };
      return { video: { proveedor: 'sharepoint', url: u } };
    }
    if (/sharepoint\.com$/.test(host)) return { error: 'Solo se aceptan videos del OneDrive de UDEM (' + SP + ').' };
    return { error: 'Solo se aceptan videos de Google Drive, OneDrive o YouTube (propios). Para otros sitios, escribe a la coordinación.' };
  }

  function valido(v) {
    if (!v || typeof v !== 'object') return false;
    if (v.proveedor === 'drive') return /^[A-Za-z0-9_-]{20,80}$/.test(v.id || '');
    if (v.proveedor === 'youtube') return /^[A-Za-z0-9_-]{11}$/.test(v.id || '') && v.propio === true;
    if (v.proveedor === 'onedrive') return /^https:\/\/(onedrive\.live\.com|1drv\.ms)\/[^\s<>"'`\\]{1,590}$/.test(v.url || '');
    if (v.proveedor === 'sharepoint') return /^https:\/\/udemedumx-my\.sharepoint\.com\/[^\s<>"'`\\]{1,790}$/.test(v.url || '');
    return false;
  }
  /* Dirección para mostrarlo dentro de la página, o '' si el proveedor no lo permite con ese enlace */
  function insertar(v) {
    if (!valido(v)) return '';
    if (v.proveedor === 'drive') return 'https://drive.google.com/file/d/' + v.id + '/preview';
    if (v.proveedor === 'youtube') return 'https://www.youtube-nocookie.com/embed/' + v.id + '?rel=0';
    if (v.proveedor === 'onedrive') return /^https:\/\/onedrive\.live\.com\/embed\?/.test(v.url) ? v.url : '';
    return /\/_layouts\/15\/embed\.aspx\?/i.test(v.url) ? v.url : '';
  }
  /* Dirección para abrirlo en el sitio del proveedor */
  function abrir(v) {
    if (!valido(v)) return '';
    if (v.proveedor === 'drive') return 'https://drive.google.com/file/d/' + v.id + '/view';
    if (v.proveedor === 'youtube') return 'https://www.youtube.com/watch?v=' + v.id;
    return v.url;   // el reproductor de OneDrive también se abre bien en una pestaña nueva
  }
  function nombre(v) { return !v ? '' : v.proveedor === 'drive' ? 'Google Drive' : v.proveedor === 'youtube' ? 'YouTube' : v.proveedor === 'sharepoint' ? 'OneDrive UDEM' : 'OneDrive'; }
  /* Para mostrar el enlace guardado en el campo al editar */
  function comoTexto(v) { return !valido(v) ? '' : v.proveedor === 'drive' ? 'https://drive.google.com/file/d/' + v.id + '/view' : v.proveedor === 'youtube' ? abrir(v) : v.url; }
  /* Miniatura que el procesador toma de YouTube (oEmbed) */
  function miniaturaExterna(u) { return /^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/[a-z0-9_]+\.jpg$/.test(u || '') ? u : ''; }

  global.LAEDVideo = { leer: leer, valido: valido, insertar: insertar, abrir: abrir, nombre: nombre, comoTexto: comoTexto, miniaturaExterna: miniaturaExterna, SHAREPOINT: SP };
})(window);
