/* Movido del HTML de la página (29/12/2026) para poder usar una política de seguridad de contenido (CSP) sin scripts en línea. */
{
const D=["Modelado 3D","Texturizado y materiales","Iluminación 3D","Animación 3D","Arte conceptual","Animación 2D","Storyboard","Game Art / 3D videojuegos","Unreal Engine Artist (Junior)","Rigging Artist","Character FX Artist (Junior)","FX / VFX Artist"];
const NE="No especificado";
/* Las vacantes son el catálogo «vacantes» de Firestore, que publica cada día .github/workflows/actualizar-vacantes.yml */
let J=[];
const MXL={g:"Confirmado",y:"Ubicación por confirmar",r:"No elegible sin visa"};
const today=new Date();today.setHours(0,0,0,0);
const pd=s=>{if(!s)return null;const[a,b,c]=s.split("-").map(Number);return new Date(a,b-1,c)};
const days=d=>Math.round((d-today)/864e5);
const fmt=s=>s?pd(s).toLocaleDateString("es-MX",{day:"numeric",month:"short",year:"numeric"}):NE;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const prep=()=>J.forEach(j=>{const p=pd(j.pub),c=pd(j.cierre);j.soft=j.soft||[];j.disc=j.disc||[];j.url=j.url||"";
  j.estado=(c&&days(c)<0)||j.enlace==="caido"?"Vencida":p&&days(p)>=-7?"Nueva":c&&days(c)<=7?"Por vencer":"Activa";
  j.remInt=j.modo==="Remoto internacional";});

let S={tab:"todas",disc:"",q:"",sort:"new",nivel:"",pais:"",modo:"",mx:"",estado:""};
const $=i=>document.getElementById(i);
const opts=(id,label,vals)=>{$(id).innerHTML=`<option value="">${label}</option>`+vals.map(v=>`<option>${esc(v)}</option>`).join("")};
opts("nivel","Todos",["Internship","Graduate","Entry Level","Junior","Mid",NE]);

opts("modo","Todas",["Remoto internacional","Remoto México/LATAM","Híbrido","Presencial (México)","Presencial (extranjero)","No especificada (México)"]);
$("mx").innerHTML='<option value="">Todas</option><option value="g">Confirmado</option><option value="y">Ubicación por confirmar</option><option value="r">No elegible sin visa</option>';
opts("estado","Todos",["Nueva","Activa","Por vencer","Vencida"]);

const TABS=[["todas","Nivel inicial"],["practicas","Prácticas profesionales"],["mexico","Abiertas a México"],["remoto","Remotas internacionales"],["prueba","Con prueba técnica"]];
const inTab=(j,k)=>k==="practicas"?j.nivel==="Internship"&&j.mx==="g"&&j.estado!=="Vencida":k==="mexico"?j.mx==="g":k==="remoto"?j.remInt&&j.nivel!=="Mid":k==="prueba"?!!j.test:j.nivel!=="Mid";
const base=()=>J.filter(j=>inTab(j,S.tab));
function filt(){const q=S.q.trim().toLowerCase();
  let r=base().filter(j=>(!S.disc||j.disc.includes(S.disc))&&(!S.nivel||j.nivel===S.nivel)&&(!S.pais||j.pais===S.pais)&&(!S.modo||j.modo===S.modo)&&(!S.mx||j.mx===S.mx)&&(!S.estado||j.estado===S.estado)&&(!q||[j.estudio,j.puesto,j.soft.join(" "),j.req,j.disc.join(" ")].join(" ").toLowerCase().includes(q)));
  const t=s=>s?pd(s).getTime():null;
  r.sort((a,b)=>{if(S.sort==="close"){const x=t(a.cierre)??9e15,y=t(b.cierre)??9e15;return x-y}
    const x=t(a.pub)??-1,y=t(b.pub)??-1;return S.sort==="new"?y-x:x-y});
  /* En Prácticas van primero las confirmadas para México y, dentro de cada grupo, las remotas */
  if(S.tab==="practicas"){const rk=j=>(j.mx==="g"?0:2)+(/^Remoto/.test(j.modo)?0:1);r.sort((a,b)=>rk(a)-rk(b))}
  return r}
function card(j){return `<article class="job${j.estado==="Vencida"?" off":""}">
  <div class="top"><div><div class="studio">${esc(j.estudio)}</div><h3>${esc(j.puesto)}</h3></div><span class="st ${j.estado.replace(" ","")}">${j.estado}</span></div>${j.verif?"":`<div class="nv">${j.oficial?"Tomada del portal oficial del estudio":"Tomada de la hoja comunitaria, sin verificar en la fuente original"}</div>`}
  <div class="tags">${j.disc.map(d=>`<span>${esc(d)}</span>`).join("")}<span>${esc(j.nivel)}</span><span>${esc(j.modo)}</span></div>
  <div class="mx ${j.mx}"><i></i><div><b>Desde México: ${MXL[j.mx]}.</b> ${esc(j.mxn)}</div></div>
  <dl><dt>País</dt><dd>${esc(j.pais)}${j.ciudad?" · "+esc(j.ciudad):""}</dd>
  <dt>Requisitos</dt><dd>${esc(j.req)}</dd>
  <dt>Software</dt><dd>${j.soft.length?esc(j.soft.join(", ")):NE}</dd>
  <dt>Experiencia</dt><dd>${esc(j.exp)}</dd>${j.pago?`<dt>Pago</dt><dd>${esc(j.pago)}</dd>`:""}
  <dt>Publicada</dt><dd>${j.pub?(j.pub_aprox?"Aprox. ":"")+fmt(j.pub):NE}</dd>${j.verif&&j.verificado?`<dt>Verificada</dt><dd>${fmt(j.verificado)}</dd>`:""}
  <dt>Cierre</dt><dd>${j.cierre?fmt(j.cierre):"No especificado"}</dd></dl>
  ${j.test?`<div class="test"><b>Prueba técnica:</b> ${esc(j.test)}</div>`:""}
  <div class="mia-caja" data-vid="${esc(j.id)}"></div>
  <div class="act">${j.url?`<a class="go" href="${esc(j.url)}" target="_blank" rel="noopener">Aplicar</a>`:j.contacto?`<span class="go">${esc(j.contacto)}</span>`:""}${j.enlace==="caido"?`<span class="src">El enlace ya no responde: la vacante pudo cerrarse.</span>`:""}<button type="button" class="mini" data-carta="${esc(j.id)}">Escribir cover letter</button><span class="src">Fuente: ${esc(j.fuente)}</span></div>
</article>`}
function render(){
  $("tabs").innerHTML=TABS.map(([k,l])=>{const n=J.filter(j=>inTab(j,k)).length;return `<button role="tab" data-t="${k}" aria-selected="${S.tab===k}">${l}<small>${n}</small></button>`}).join("");requestAnimationFrame(()=>bordesTabs());
  const b=base();
  $("disc").innerHTML=`<button data-d="" aria-pressed="${!S.disc}">Todas<em>${b.length}</em></button>`+D.map(d=>`<button data-d="${esc(d)}" aria-pressed="${S.disc===d}">${esc(d)}<em>${b.filter(j=>j.disc.includes(d)).length}</em></button>`).join("");
  const r=filt();
  $("intro").textContent=S.tab==="practicas"?"Prácticas profesionales e internships que aceptan candidatos en México por escrito o son en México. Las internships que no lo aclaran, o que piden permiso de trabajo en otro país, no aparecen aquí. Muchas piden estar inscrito en la universidad: revisa los requisitos en la publicación original.":S.tab==="mexico"?"Vacantes que confirman por escrito que aceptan candidatos en México, LATAM o de todo el mundo. Incluye puestos Mid que piden experiencia previa.":S.tab==="remoto"?"Vacantes remotas con sede fuera de México. Revisa el semáforo: la mayoría no dice si acepta candidatos mexicanos.":S.tab==="prueba"?"Vacantes que piden una prueba técnica o art test, con el tipo de evaluación.":`${r.length} vacantes de nivel inicial con los filtros actuales. Los puestos Mid abiertos a México están en su propia pestaña.`;
  $("list").innerHTML=r.length?r.map(card).join(""):`<div class="empty">Ninguna vacante activa coincide con estos filtros${S.disc?" en "+esc(S.disc):""}. Quita alguno o vuelve en unos días: la bolsa se renueva cada mañana.</div>`;
  const act=J.filter(j=>j.estado!=="Vencida");
  $("stats").innerHTML=[[act.filter(j=>j.nivel!=="Mid").length,"nivel inicial"],[J.filter(j=>j.estado==="Nueva").length,"nuevas"],[J.filter(j=>j.mx==="g").length,"confirmadas MX"]].map(([n,l])=>`<div><b>${n}</b><span>${l}</span></div>`).join("");
  window.LAEDBolsaHerr&&LAEDBolsaHerr.pintado();
  $("cg").innerHTML=D.map(d=>{const n=act.filter(j=>j.disc.includes(d)).length;return `<button data-d="${esc(d)}" class="${n?"":"z"}"><span>${esc(d)}<small>${n?"vacantes activas":"Sin vacantes activas"}</small></span><b>${n}</b></button>`}).join("");
}
$("tabs").addEventListener("click",e=>{const t=e.target.closest("[data-t]");if(t){S.tab=t.dataset.t;S.disc="";render();bordesTabs(true)}});
/* Barra de pestañas en móvil: indica si hay más a los lados y mantiene visible la pestaña activa */
function bordesTabs(centrar){
  const w=$("tabs"),box=$("tabs-in");if(!w||!box)return;
  box.classList.toggle("mas-izq",w.scrollLeft>4);
  box.classList.toggle("mas-der",w.scrollLeft+w.clientWidth<w.scrollWidth-4);
  if(centrar){const a=w.querySelector('[aria-selected="true"]');if(a&&w.scrollWidth>w.clientWidth)w.scrollTo({left:a.offsetLeft-(w.clientWidth-a.offsetWidth)/2,behavior:"smooth"})}
}
$("tabs").addEventListener("scroll",()=>bordesTabs(),{passive:true});
window.addEventListener("resize",()=>bordesTabs());
document.querySelectorAll(".tabs-arrow").forEach(b=>b.addEventListener("click",()=>{const w=$("tabs");w.scrollBy({left:(b.classList.contains("izq")?-1:1)*w.clientWidth*.7,behavior:"smooth"})}));
/* Flechas ← → entre pestañas (patrón de tablist accesible) */
$("tabs").addEventListener("keydown",e=>{if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;const bs=[...$("tabs").querySelectorAll("[data-t]")];const i=bs.findIndex(b=>b.getAttribute("aria-selected")==="true");const n=bs[(i+(e.key==="ArrowRight"?1:-1)+bs.length)%bs.length];e.preventDefault();n.click();$("tabs").querySelector('[aria-selected="true"]').focus()});
$("disc").addEventListener("click",e=>{const t=e.target.closest("[data-d]");if(t){S.disc=t.dataset.d;render()}});
$("cg").addEventListener("click",e=>{const t=e.target.closest("[data-d]");if(t){S.tab="todas";S.disc=t.dataset.d;render();window.scrollTo({top:0,behavior:"smooth"})}});
$("q").addEventListener("input",e=>{S.q=e.target.value;render()});
["sort","nivel","pais","modo","mx","estado"].forEach(k=>$(k).addEventListener("change",e=>{S[k]=e.target.value;render()}));
const T=(location.hash||"").slice(1);if(["practicas","mexico","remoto","prueba"].includes(T))S.tab=T;
const fechaLarga=iso=>new Date(iso).toLocaleString("es-MX",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
const start=()=>{
  $("list").innerHTML=`<div class="empty">Cargando vacantes…</div>`;
  LAEDAuth.catalogo("vacantes","./vacantes.json").then(data=>{
    J=Array.isArray(data.vacantes)?data.vacantes:[];prep();window.LAEDBolsaHerr&&LAEDBolsaHerr.vacantes(J);
    opts("pais","Todos",[...new Set(J.map(j=>j.pais))].sort());
    const vieja=(Date.now()-new Date(data.generado).getTime())>36*36e5;const est=Array.isArray(data.estudios)?data.estudios:[];
    $("upd").innerHTML=`Última actualización: <b>${esc(fechaLarga(data.generado))}</b> · se renueva cada mañana con los portales de empleo de los estudios${est.length?` (hoy respondieron ${est.filter(x=>x.ok).length} de ${est.length})`:""}, la <a href="${esc((data.fuentes&&data.fuentes[0]&&data.fuentes[0].url)||"#")}" target="_blank" rel="noopener">hoja comunitaria</a> y las vacantes que verifica LAED. Solo aparecen publicaciones de los últimos ${data.ventana_dias||30} días.`+(vieja?` <b class="warn">La actualización automática lleva más de un día sin correr: algunas vacantes pueden haber cerrado.</b>`:"");
    $("q").value=S.q;["sort","nivel","pais","modo","mx","estado"].forEach(k=>$(k).value=S[k]);render();
  }).catch(()=>{$("list").innerHTML=`<div class="empty">No se pudieron cargar las vacantes. Revisa tu conexión y recarga la página en unos minutos.</div>`;});
};
LAEDAuth.guard({titulo:'Vacantes y <span>bolsa de trabajo</span>',texto:'Entra con tu cuenta ExLAED para ver vacantes de animación, VFX y videojuegos y llevar el seguimiento de tus postulaciones. Si eres alumno, a partir de 7.º semestre tu espacio es Prácticas profesionales.',textoEn:'Sign in with your LAED Community alumni account to see animation, VFX and games openings. Current students from 7th semester on use Internships.',opciones:['egresado'],onReady:s=>{$("who").textContent=s.correo+" · "+LAEDAuth.perfiles[s.perfil];$("herr-nav").hidden=false;start();LAEDBolsaHerr.iniciar(s).catch(()=>{})}});
$("out").addEventListener("click",()=>{LAEDAuth.signOut();location.reload()});
}
