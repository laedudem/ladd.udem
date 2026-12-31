/* ─────────────────────────────────────────────────────────────
   Manual de hardware LAED (alumnos/hardware/hardware.js)
   Scripts del original (laedudem/HARDWARE-LAED) sin cambios en datos ni textos:
   etapas de la carrera, fichas de equipos y comparador. Solo se quitaron los
   manejadores en línea (onclick / onerror) y la barra con menú de hamburguesa,
   que ahora resuelve guia-recurso.js.
   ───────────────────────────────────────────────────────────── */
function setStage(key){
  /* Mismo comportamiento del original (una etapa visible a la vez); el aspecto lo dan las pestañas de Comunidad (.c-tabs) */
  document.querySelectorAll('.stage-tab').forEach(function(b){
    var active = b.getAttribute('data-stage')===key;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
    b.tabIndex = active ? 0 : -1;
  });
  document.querySelectorAll('[data-stage-panel]').forEach(function(p){
    p.classList.toggle('active', p.getAttribute('data-stage-panel')===key);
  });
}

/* Antes onclick="setStage('n1')" en cada botón: ahora un solo escuchador (la política de seguridad no permite scripts en línea).
   Teclado como en las demás pestañas de Comunidad: flechas, Inicio y Fin. */
(function(){
  var tabs=[].slice.call(document.querySelectorAll('.stage-tab[data-stage]'));
  tabs.forEach(function(b,i){
    b.tabIndex = b.getAttribute('aria-selected')==='true' ? 0 : -1;
    b.addEventListener('click', function(){ setStage(b.getAttribute('data-stage')); });
    b.addEventListener('keydown', function(e){
      var n = e.key==='ArrowRight' ? i+1 : e.key==='ArrowLeft' ? i-1 : e.key==='Home' ? 0 : e.key==='End' ? tabs.length-1 : null;
      if(n===null) return; e.preventDefault(); n=(n+tabs.length)%tabs.length;
      setStage(tabs[n].getAttribute('data-stage')); tabs[n].focus();
    });
  });
})();


const EQUIPOS_DATA = {"laptops": [{"id": "loq15-4050", "nivel": "inicial", "nivelLabel": "Inicial", "color": "#22c55e", "marca": "Lenovo", "modelo": "LOQ 15 (RTX 4050)", "imagen": "https://p1-ofp.static.pub//fes/cms/2024/04/24/88iuizand3no2fhudggqym71mf7s8j982517.png?width=700&height=700", "cpu": "AMD Ryzen 7 / Intel Core i7 (según config.)", "gpu": "NVIDIA RTX 4050", "vram": "6 GB GDDR6", "ram": "32 GB (ampliable)", "storage": "SSD NVMe 1 TB", "precioMin": 22000, "precioMax": 31500, "materias": ["Fundamentos de animación", "Modelado 3D inorgánico/orgánico", "Dibujo y representación"], "software": "Maya, ZBrush, Photoshop, Illustrator — uso ligero-medio", "rango": "Primeros semestres (1°–3°)", "paraQuien": "Alumnos que inician la carrera y buscan la mejor relación precio-rendimiento.", "quePuedeHacer": "Modelado básico, esculpido en ZBrush, dibujo digital y proyectos de los primeros semestres sin cuellos de botella.", "cuandoActualizar": "Al llegar a 4°-5° semestre, cuando empiece el texturizado PBR intensivo y Unreal Engine, la VRAM de 6 GB puede quedarse corta.", "fabricante": "https://www.lenovo.com/mx/es/c/laptops/loq-series/", "tienda": "https://www.cyberpuerta.mx/Laptop-Lenovo-LOQ/"}, {"id": "tuf-a15-4060", "nivel": "inicial", "nivelLabel": "Inicial-Intermedio", "color": "#3b82f6", "marca": "ASUS", "modelo": "TUF Gaming A15 / A16 (RTX 4060)", "imagen": "https://www.asus.com/media/global/gallery/ibht3480pzgjpbde_setting_xxx_0_90_end_800.png", "cpu": "AMD Ryzen 7 7735HS", "gpu": "NVIDIA RTX 4060", "vram": "8 GB GDDR6", "ram": "32 GB DDR5", "storage": "SSD NVMe 1 TB", "precioMin": 24000, "precioMax": 32000, "materias": ["Materiales y texturizado 3D", "Animación 3D", "Efectos visuales 3D"], "software": "Maya, ZBrush, Substance Painter, Unreal Engine — uso medio-alto", "rango": "Toda la carrera (1°–9°)", "paraQuien": "Alumnos que quieren un solo equipo robusto para toda la licenciatura, con excelente refrigeración.", "quePuedeHacer": "Texturizado PBR completo, animación de personajes, escenas de complejidad media en Unreal Engine.", "cuandoActualizar": "En proyectos de cortometraje 3D avanzado (6°-7°) con escenas Nanite densas, 8 GB de VRAM empieza a ser el límite.", "fabricante": "https://www.asus.com/mx/laptops/for-gaming/tuf-gaming/", "tienda": "https://www.cyberpuerta.mx/Laptops-Gamer-NVIDIA-GeForce-RTX/"}, {"id": "loq-4060", "nivel": "intermedio", "nivelLabel": "Recomendación principal", "color": "#a78bfa", "marca": "Lenovo", "modelo": "LOQ (RTX 4060)", "imagen": "https://www.cyberpuerta.mx/img/product/XL/CP-LENOVO-83JC005SLM-1.png", "cpu": "AMD Ryzen 7 8845HS o equivalente", "gpu": "NVIDIA RTX 4060", "vram": "8 GB GDDR6", "ram": "32 GB DDR5", "storage": "SSD NVMe 1 TB", "precioMin": 22000, "precioMax": 27000, "materias": ["Creación y ambientación de escenarios 3D", "Houdini/Gaea (procedural)", "Cortometraje 3D I"], "software": "Maya, Unreal Engine, Houdini — uso medio-alto", "rango": "Toda la carrera, especialmente 4°–7°", "paraQuien": "La mayoría de los estudiantes de LAED — mejor relación precio/rendimiento para el pipeline completo.", "quePuedeHacer": "Combinar Maya + Substance + Unreal Engine en un mismo proyecto sin cuellos de botella graves.", "cuandoActualizar": "Al entrar a proyectos de titulación con simulaciones Houdini pesadas o composición 4K en Nuke.", "fabricante": "https://www.lenovo.com/mx/es/c/laptops/loq-series/", "tienda": "https://www.cyberpuerta.mx/Laptop-Lenovo-LOQ/"}, {"id": "legion-pro5-4070", "nivel": "avanzado", "nivelLabel": "Avanzado", "color": "#f97316", "marca": "Lenovo", "modelo": "Legion Pro 5 (RTX 4070)", "imagen": "https://www.cyberpuerta.mx/img/product/XL/CP-LENOVO-82WK00AFLM-1.png", "cpu": "AMD Ryzen 9 / Intel Core i9", "gpu": "NVIDIA RTX 4070", "vram": "8 GB GDDR6", "ram": "32–64 GB DDR5", "storage": "SSD NVMe 1–2 TB", "precioMin": 33000, "precioMax": 42000, "materias": ["Efectos visuales 3D avanzados", "Proyecto de cortometraje 3D II", "Gestión y producción de animación"], "software": "Houdini, Unreal Engine, Nuke — uso alto", "rango": "Semestres 6°–9°, proyectos de VFX y videojuegos AAA", "paraQuien": "Estudiantes que producen proyectos complejos de animación, VFX o videojuegos en etapas avanzadas.", "quePuedeHacer": "Simulaciones Houdini de tamaño medio-alto, escenas Unreal densas, composición en Nuke sin saturar la RAM.", "cuandoActualizar": "Rara vez necesita actualización durante la carrera; en vida profesional, la GPU es lo primero a subir de gama.", "fabricante": "https://www.lenovo.com/mx/es/c/laptops/legion-laptops/legion-pro-series/", "tienda": "https://www.cyberpuerta.mx/Laptop-Lenovo-Legion/"}, {"id": "thinkpad-p16", "nivel": "profesional", "nivelLabel": "Workstation profesional", "color": "#f43f5e", "marca": "Lenovo", "modelo": "ThinkPad P16", "imagen": "https://www.cyberpuerta.mx/img/product/XL/CP-LENOVO-21FB000GLM-2579f9.png", "cpu": "Intel Core i9 / Core Ultra (según config.)", "gpu": "NVIDIA RTX profesional (RTX 3500 Ada o similar)", "vram": "12 GB+ GDDR6/Ada", "ram": "64 GB DDR5", "storage": "SSD NVMe 1–2 TB", "precioMin": 70000, "precioMax": 105000, "materias": ["Proyecto de titulación / PEF", "Portafolio profesional", "Pipeline completo multi-software"], "software": "Todo el pipeline LAED con certificación ISV — uso extremo", "rango": "Titulación y producción profesional (8°–9° y posgrado)", "paraQuien": "Alumnos que buscan una estación de trabajo móvil certificada, lista para producción profesional inmediata.", "quePuedeHacer": "Ejecutar el pipeline completo (Maya, Houdini, Nuke, Katana) de forma estable en proyectos de titulación pesados.", "cuandoActualizar": "Diseñada para durar más allá de la carrera; la inversión más alta del catálogo con mayor vida útil.", "fabricante": "https://www.lenovo.com/mx/es/c/laptops/thinkpad/thinkpadp/", "tienda": "https://www.cyberpuerta.mx/Laptop-Lenovo-Thinkpad/"}], "desktops": [{"id": "pc-nivel1", "nivel": "inicial", "nombre": "Ensamble Inicial", "sub": "Entrada escalable", "color": "#22c55e", "cpu": "AMD Ryzen 5 7600 / Intel Core i5-14400F", "gpu": "RTX 5060 8 GB GDDR7", "mobo": "B650/B760 con slots libres de RAM y M.2 adicional", "ram": "32 GB DDR5 5600 MHz (2×16 GB, 2 slots libres)", "ssd": "1 TB NVMe SSD Gen4", "psu": "650 W 80+ Bronze (con margen para GPU futura)", "cooling": "Mid-tower con buen flujo de aire, espacio para AIO", "precioMin": 24000, "precioMax": 29000, "rendimiento": "Medio", "etapa": "Semestres 1°–3°", "paraQuien": "Estudiantes de primeros semestres que quieren empezar con escritorio y ampliarlo poco a poco.", "quePuedeHacer": "Modelado, animación 2D y proyectos de los primeros semestres sin sacrificar compatibilidad futura.", "software": "Maya, ZBrush, Photoshop, Illustrator", "cuandoActualizar": "RAM primero (a 64 GB) al llegar a texturizado 3D intensivo; luego GPU al entrar a Unreal Engine."}, {"id": "pc-nivel2", "nivel": "intermedio", "nombre": "Ensamble Intermedio", "sub": "Producción intermedia", "color": "#3b82f6", "cpu": "AMD Ryzen 7 9700X / Intel Core i7-14700K", "gpu": "RTX 5070 12 GB GDDR7", "mobo": "B650/Z790 gama media, buen VRM para sostener carga", "ram": "32–64 GB DDR5 6000 MHz", "ssd": "1–2 TB NVMe SSD Gen4", "psu": "750 W 80+ Gold", "cooling": "AIO 240–280 mm, mínimo 3 ventiladores de flujo de aire", "precioMin": 38000, "precioMax": 46000, "rendimiento": "Medio-Alto", "etapa": "Semestres 4°–5°", "paraQuien": "Estudiantes a mitad de carrera que trabajan constantemente con Maya, Unreal Engine y Houdini.", "quePuedeHacer": "Unreal Engine, Maya y Substance Painter simultáneos sin saturar la VRAM.", "software": "Maya, Substance 3D, Unreal Engine, Houdini (inicio)", "cuandoActualizar": "GPU a 16 GB de VRAM al entrar a ambientación de escenarios 3D con Nanite denso (6° semestre)."}, {"id": "pc-nivel3", "nivel": "avanzado", "nombre": "Ensamble Avanzado", "sub": "Producción avanzada", "color": "#f97316", "cpu": "AMD Ryzen 7 9800X3D / Intel Core i7-14700K", "gpu": "RTX 5070 Ti 16 GB GDDR7", "mobo": "B650/Z790 gama alta, buen sistema de fases", "ram": "64 GB DDR5 6000 MHz", "ssd": "2 TB NVMe SSD Gen4 + bahía libre adicional", "psu": "850 W 80+ Gold", "cooling": "AIO 280–360 mm, gabinete de alto flujo de aire", "precioMin": 55000, "precioMax": 68000, "rendimiento": "Alto", "etapa": "Semestre 6°", "paraQuien": "Estudiantes de últimos semestres que producen VFX, simulaciones en Houdini o portafolio pesado.", "quePuedeHacer": "Simulaciones Houdini pesadas, composición en Nuke y escenas Unreal complejas sin cuellos de botella.", "software": "Houdini, Unreal Engine (a fondo), Nuke (inicio)", "cuandoActualizar": "Diseñado para escalar directo a GPU de gama superior sin cambiar fuente ni gabinete."}, {"id": "pc-nivel4", "nombre": "Ensamble Producción / Titulación", "nivel": "profesional", "sub": "Workstation / Producción profesional", "color": "#f43f5e", "cpu": "AMD Ryzen 9 9950X / Intel Core i9-14900K", "gpu": "RTX 5080 16 GB (escalable a RTX 5090 32 GB)", "mobo": "X670E/Z790 tope de gama, 4 slots de RAM", "ram": "64–128 GB DDR5 6000 MHz+", "ssd": "2–4 TB NVMe SSD Gen5", "psu": "1000–1200 W 80+ Platinum", "cooling": "AIO 360 mm, gabinete full-tower con flujo optimizado", "precioMin": 85000, "precioMax": 115000, "rendimiento": "Extremo", "etapa": "Semestres 7°–9°, titulación", "paraQuien": "Proyectos finales, reels de titulación y quienes buscan producción profesional lista.", "quePuedeHacer": "Render, simulación y composición extremas; pipeline completo (Maya→Houdini→Nuke→Katana) sin límites prácticos.", "software": "Todo el pipeline LAED — Nuke, Katana, Houdini, Unreal a fondo", "cuandoActualizar": "Fuente y gabinete preparados para el consumo de una GPU tope de gama sin modificaciones futuras."}]};
// Texto sobre fondo oscuro: los tonos 500 y 600 no llegan a 4.5:1, así que el texto usa el mismo tono más claro (bordes y fondos conservan el original).
const TINTA = {'#3b82f6':'#93c5fd','#2563eb':'#60a5fa','#f43f5e':'#fb7185','#7c3aed':'#a78bfa','#8b5cf6':'#c4b5fd'};
const tinta = (c) => TINTA[String(c).toLowerCase()] || c;

function fmtPrecio(min, max){
  return "$" + min.toLocaleString('es-MX') + " – $" + max.toLocaleString('es-MX') + " MXN";
}
function nivelOrder(n){ return {inicial:1, intermedio:2, avanzado:3, profesional:4}[n] || 0; }

function renderLaptopCard(l){
  return `
  <div class="equipo-card" style="border-top:3px solid ${l.color}">
    <img src="${l.imagen}" alt="${l.marca} ${l.modelo}" loading="lazy" data-oculta-si-falla/>
    <div style="padding:20px;display:flex;flex-direction:column;gap:14px;flex:1">
      <div>
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px">
          <h4 style="font-size:17px;font-weight:700">${l.marca} ${l.modelo}</h4>
          <span style="background:${l.color}22;color:${tinta(l.color)};padding:3px 10px;border-radius:var(--radius);font-size:11px;font-family:'DM Mono',monospace;white-space:nowrap">${l.nivelLabel}</span>
        </div>
        <div style="font-size:13px;color:${tinta(l.color)};font-weight:600">${fmtPrecio(l.precioMin, l.precioMax)}</div>
      </div>
      <div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">CPU</span><span class="equipo-spec-val">${l.cpu}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">GPU</span><span class="equipo-spec-val">${l.gpu}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">VRAM</span><span class="equipo-spec-val">${l.vram}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">RAM</span><span class="equipo-spec-val">${l.ram}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">Storage</span><span class="equipo-spec-val">${l.storage}</span></div>
      </div>
      <div class="tip-box" style="margin:0;padding:12px 14px">
        <div class="mini-qa"><b>¿Para quién es?</b> ${l.paraQuien}</div>
        <div class="mini-qa"><b>¿Qué puede hacer?</b> ${l.quePuedeHacer}</div>
        <div class="mini-qa"><b>Software cómodo:</b> ${l.software}</div>
        <div class="mini-qa" style="margin-bottom:0"><b>¿Cuándo actualizar?</b> ${l.cuandoActualizar}</div>
      </div>
      <div style="font-size:12px;color:var(--text-muted)">📚 ${l.materias.join(' · ')}</div>
      <div style="display:flex;gap:10px;margin-top:auto;padding-top:6px">
        <a href="${l.fabricante}" target="_blank" rel="noopener noreferrer" class="c-btn ghost" style="flex:1">Fabricante</a>
        <a href="${l.tienda}" target="_blank" rel="noopener noreferrer" class="c-btn" style="flex:1">Ver en tienda</a>
      </div>
    </div>
  </div>`;
}

function renderDesktopCard(d){
  return `
  <div class="equipo-card" style="border-top:3px solid ${d.color}">
    <div style="padding:20px;display:flex;flex-direction:column;gap:14px;flex:1">
      <div>
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px">
          <h4 style="font-size:17px;font-weight:700">${d.nombre}</h4>
          <span style="background:${d.color}22;color:${tinta(d.color)};padding:3px 10px;border-radius:var(--radius);font-size:11px;font-family:'DM Mono',monospace;white-space:nowrap">${d.rendimiento}</span>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">${d.sub} · ${d.etapa}</div>
        <div style="font-size:13px;color:${tinta(d.color)};font-weight:600">${fmtPrecio(d.precioMin, d.precioMax)}</div>
      </div>
      <div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">CPU</span><span class="equipo-spec-val">${d.cpu}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">GPU</span><span class="equipo-spec-val">${d.gpu}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">Motherboard</span><span class="equipo-spec-val">${d.mobo}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">RAM</span><span class="equipo-spec-val">${d.ram}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">SSD</span><span class="equipo-spec-val">${d.ssd}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">Fuente</span><span class="equipo-spec-val">${d.psu}</span></div>
        <div class="equipo-spec-row"><span class="equipo-spec-label">Refrig. / Gabinete</span><span class="equipo-spec-val">${d.cooling}</span></div>
      </div>
      <div class="tip-box" style="margin:0;padding:12px 14px">
        <div class="mini-qa"><b>¿Para quién es?</b> ${d.paraQuien}</div>
        <div class="mini-qa"><b>¿Qué puede hacer?</b> ${d.quePuedeHacer}</div>
        <div class="mini-qa"><b>Software cómodo:</b> ${d.software}</div>
        <div class="mini-qa" style="margin-bottom:0"><b>¿Cuándo actualizar?</b> ${d.cuandoActualizar}</div>
      </div>
    </div>
  </div>`;
}

function initEquipos(){
  document.getElementById('laptops-grid').innerHTML = EQUIPOS_DATA.laptops.map(renderLaptopCard).join('');
  document.getElementById('desktops-grid').innerHTML = EQUIPOS_DATA.desktops.map(renderDesktopCard).join('');
  renderComparador();
  if (window.LAEDGuia) LAEDGuia.ocultarRotas(document.getElementById('laptops-grid'));

  document.getElementById('filter-tipo').addEventListener('change', renderComparador);
  document.getElementById('filter-nivel').addEventListener('change', renderComparador);
  document.getElementById('sort-by').addEventListener('change', renderComparador);
}

function renderComparador(){
  const tipoF = document.getElementById('filter-tipo').value;
  const nivelF = document.getElementById('filter-nivel').value;
  const sortBy = document.getElementById('sort-by').value;

  let rows = [];
  EQUIPOS_DATA.laptops.forEach(l => rows.push({
    tipo:'laptop', tipoLabel:'Laptop', nombre: l.marca+' '+l.modelo, cpu:l.cpu, gpu:l.gpu, vram:l.vram, ram:l.ram, ssd:l.storage,
    nivel:l.nivel, nivelLabel:l.nivelLabel, precioMin:l.precioMin, precioMax:l.precioMax, color:l.color
  }));
  EQUIPOS_DATA.desktops.forEach(d => rows.push({
    tipo:'desktop', tipoLabel:'Ensamble', nombre: d.nombre, cpu:d.cpu, gpu:d.gpu, vram:'—', ram:d.ram, ssd:d.ssd,
    nivel:d.nivel, nivelLabel:d.rendimiento, precioMin:d.precioMin, precioMax:d.precioMax, color:d.color
  }));

  if(tipoF) rows = rows.filter(r => r.tipo === tipoF);
  if(nivelF) rows = rows.filter(r => r.nivel === nivelF);

  if(sortBy === 'precio-asc') rows.sort((a,b) => a.precioMin - b.precioMin);
  else if(sortBy === 'precio-desc') rows.sort((a,b) => b.precioMin - a.precioMin);
  else if(sortBy === 'ram-desc') rows.sort((a,b) => parseInt(b.ram) - parseInt(a.ram));
  else if(sortBy === 'nivel') rows.sort((a,b) => nivelOrder(a.nivel) - nivelOrder(b.nivel));

  document.getElementById('comparador-body').innerHTML = rows.map(r => `
    <tr>
      <td style="color:var(--text-primary);font-weight:600;white-space:nowrap">${r.nombre}</td>
      <td>${r.tipoLabel}</td>
      <td>${r.cpu}</td>
      <td>${r.gpu}</td>
      <td>${r.vram}</td>
      <td>${r.ram}</td>
      <td>${r.ssd}</td>
      <td><span style="background:${r.color}22;color:${tinta(r.color)};padding:3px 10px;border-radius:var(--radius);font-size:12px;font-family:'DM Mono',monospace;white-space:nowrap">${r.nivelLabel}</span></td>
      <td style="white-space:nowrap">${fmtPrecio(r.precioMin, r.precioMax)}</td>
    </tr>
  `).join('');
}

initEquipos();
