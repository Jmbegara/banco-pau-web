/* Banco PAU. Familia independiente: reconstruccion espacial a partir de vistas.
 * No modifica ni invoca visor.js del sistema diedrico. Funciona con file://.
 */
(()=>{
'use strict';
const $=id=>document.getElementById(id), script=document.currentScript;
const root=new URL('.',script.src);
let data;
try{data=JSON.parse($('exercise-data').textContent);}catch(e){$('app').textContent='Error en los datos geométricos: '+e.message;return;}
const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('visor_vistas3d.css',root).href;document.head.append(css);
const id=data.id,levels=data.geometria.niveles;
const app=$('app');
app.innerHTML=`<main class="page">
<header class="portal-header"><div class="portal-brand"><img id="portalLogo" alt="Emblema Banco PAU"><div><strong>Banco PAU · Dibujo Técnico</strong><small>Portal local · Consulta · Revisor · Generador</small></div></div><div class="portal-module">VISOR 3D · VISTAS → ESPACIO</div></header>
<div class="exercise-context"><div class="overline">RECONSTRUCCIÓN ESPACIAL A PARTIR DE VISTAS · EJERCICIO INTERACTIVO</div><h1>3.1 · Edificio en isométrico, sin reducción</h1><p class="intro">Madrid · 2024-2025 · Ordinaria Coincidencias · Solo aristas vistas</p></div>
<section class="step-dock"><div class="step-dock-top"><strong>Pasos de construcción</strong><span>Elige un paso para ver la construcción en el 3D y en el enunciado.</span><button class="btn" id="hideExplanation">Ocultar explicación</button></div><div class="steps-line"><button class="step-arrow" id="prev">‹</button><div class="steps" id="steps"></div><button class="step-arrow" id="next">›</button></div><div class="explain" id="explain"></div></section>
<div class="grid" id="mainGrid"><section class="panel"><div class="panel-head"><div><h2>Espacio tridimensional</h2><small>Órbita CAD · reconstrucción de tres niveles</small></div><div class="tools"><button class="btn primary" id="persp">Isométrica</button><button class="btn" id="top">Planta</button><button class="btn" id="front">Alzado</button><button class="btn" id="rightProfile">Perfil derecho</button><button class="btn" id="otherProfile">Perfil izquierdo</button><button class="btn on" id="orbitToggle">Ocultar órbita</button><button class="btn" id="reset">Restablecer</button><button class="btn" id="railShow" hidden>Mostrar panel</button></div></div><div class="stage"><canvas id="view3d" aria-label="Reconstrucción tridimensional del edificio"></canvas><div class="floating"><div><span class="dot" style="background:#5c9bd0"></span>Base</div><div><span class="dot" style="background:#4fc7a7"></span>Cuerpo intermedio</div><div><span class="dot" style="background:#e7ae6a"></span>Prisma triangular</div></div><div class="hud">Dentro de la órbita: girar · Fuera: roll · Rueda pulsada: encuadrar · Rueda: zoom</div></div></section>
<section class="panel right-rail"><div class="rail-tabs"><button class="rail-tab is-active" data-tab="enunciado">Enunciado</button><button class="rail-tab" data-tab="construction">Construcción</button><button class="rail-tab" data-tab="details">Detalles</button><button class="rail-hide" id="railHide" title="Ocultar panel derecho">×</button></div>
<div id="pane-enunciado" class="rail-content"><div class="source-actions"><button class="btn" id="toggleSolution">Mostrar solución</button><button class="btn on" id="toggleOriginal">Ocultar enunciado</button><button class="btn" id="expand">Ampliar</button></div><div class="source-wrap"><div class="source-frame" id="sourceframe"><canvas class="source-canvas" id="projection" width="1450" height="955" aria-label="Enunciado y perspectiva isométrica superpuesta"></canvas></div></div><p class="source-note"><b>Construcción:</b> los tres contornos de planta definen las huellas de tres prismas escalonados. Sus alturas se obtienen de alzado y perfil. La solución del visor es una reconstrucción geométrica aproximada de la imagen y requiere contrastar el PDF oficial.</p></div>
<div id="pane-construction" class="rail-content" hidden><details class="control-section" open><summary>Visibilidad de elementos</summary><div class="control-section-body"><div class="checks"><label class="check"><input type="checkbox" id="showBase" checked>Base</label><label class="check"><input type="checkbox" id="showMid" checked>Cuerpo intermedio</label><label class="check"><input type="checkbox" id="showHigh" checked>Prisma triangular</label><label class="check"><input type="checkbox" id="showFaces" checked>Caras</label><label class="check"><input type="checkbox" id="showEdges" checked>Aristas vistas</label><label class="check"><input type="checkbox" id="showAxes" checked>Ejes XYZ</label><label class="check"><input type="checkbox" id="showLabels">Etiquetas de niveles</label><label class="check"><input type="checkbox" id="showGuide">Huella auxiliar</label></div></div></details><details class="control-section" open><summary>Comprobaciones</summary><div class="control-section-body"><p class="hint"><b>Alzado:</b> anchura total de seis módulos; alturas sucesivas 1, 2 y 3.</p><p class="hint"><b>Perfil:</b> anchura de 3,6 módulos; cuerpo alto en la zona de mayor profundidad.</p><p class="hint"><b>Planta:</b> contornos pentagonales y núcleo triangular.</p></div></details></div>
<div id="pane-details" class="rail-content" hidden><details class="control-section" open><summary>Opacidad de superficies</summary><div class="control-section-body"><div class="range-row"><label for="opacity">Opacidad de las caras <b id="opacityVal">100 %</b></label><input type="range" id="opacity" min="0" max="100" step="5" value="100"></div><button class="btn" id="opaque">Opaco 100 %</button> <button class="btn" id="semitrans">Semitransparente 35 %</button></div></details><details class="control-section" open><summary>Representación técnica</summary><div class="control-section-body"><label class="check"><input id="hiddenEdges" type="checkbox">Mostrar además las aristas ocultas discontinuas (experimental)</label><p class="hint">La representación predeterminada usa <b>solo aristas vistas</b>. Para esta familia la ocultación se evalúa por intersección geométrica de rayos con las caras del sólido.</p></div></details><details class="control-section"><summary>Notas sobre el modelo</summary><div class="control-section-body"><p class="hint">${data.advertencia}</p><p class="hint">Los controles y la geometría de esta familia están aislados del motor general de sistema diédrico.</p></div></details></div></section></div>
<div class="footer">Banco PAU · Madrid · 2024-2025 · Ordinaria Coincidencias · Ejercicio 3.1 · Familia: vistas → 3D</div></main>`;
$('portalLogo').src=new URL('../../assets/logo_portal.png',root).href;
const source=new Image();source.src=new URL(data.sourceImage,root).href;
const cv=$('view3d'),ctx=cv.getContext('2d'),pv=$('projection'),pg=pv.getContext('2d');pv.width=data.imageWidth;pv.height=data.imageHeight;
const P=(x,y,z)=>[x,y,z],plus=(a,b)=>a.map((v,i)=>v+b[i]),minus=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>Math.hypot(...a),unit=a=>mul(a,1/(norm(a)||1));
let stage=6,showSolution=false,showOriginal=true,opacity=100,showHidden=false;
const checkNames=['showBase','showMid','showHigh','showFaces','showEdges','showAxes','showLabels','showGuide'];
const enabled=Object.fromEntries(checkNames.map(n=>[n,$(n).checked]));
function visibleLevel(i){return i<stage-2&&enabled[['showBase','showMid','showHigh'][i]];}
for(const [i,step] of data.pasos.entries()){const b=document.createElement('button');b.className='step';b.innerHTML=`<b>${String(i+1).padStart(2,'0')}</b>${step.titulo}`;b.onclick=()=>{stage=i+1;showSolution=true;updateSteps();drawAll()};$('steps').append(b)}
function updateSteps(){$('steps').querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('active',i===stage-1);b.setAttribute('aria-pressed',String(i===stage-1))});$('explain').textContent=data.pasos[stage-1].texto;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';$('toggleSolution').classList.toggle('on',showSolution)}
$('prev').onclick=()=>{$('steps').children[Math.max(0,stage-2)].click()};$('next').onclick=()=>{$('steps').children[Math.min(5,stage)].click()};$('hideExplanation').onclick=()=>{$('explain').hidden=!$('explain').hidden;$('hideExplanation').textContent=$('explain').hidden?'Mostrar explicación':'Ocultar explicación'};
checkNames.forEach(n=>$(n).addEventListener('change',e=>{enabled[n]=e.target.checked;drawAll()}));
$('opacity').oninput=e=>{opacity=+e.target.value;$('opacityVal').textContent=opacity+' %';drawAll()};
function changeOpacity(q){opacity=q;$('opacity').value=q;$('opacityVal').textContent=q+' %';drawAll()}
$('opaque').onclick=()=>changeOpacity(100);$('semitrans').onclick=()=>changeOpacity(35);
$('hiddenEdges').onchange=e=>{showHidden=e.target.checked;drawAll()};
$('toggleOriginal').onclick=()=>{showOriginal=!showOriginal;$('toggleOriginal').textContent=showOriginal?'Ocultar enunciado':'Mostrar enunciado';drawOverlay()};
$('toggleSolution').onclick=()=>{showSolution=!showSolution;updateSteps();drawOverlay()};
$('expand').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else $('sourceframe').requestFullscreen?.()};
const sheet=window.PAULaminaVistas?.($('railShow').parentNode,source,draw3d,'Planta en XY, alzado en XZ y perfil en YZ.',true);
source.onload=drawOverlay;source.onerror=()=>{console.warn('Imagen del enunciado no encontrada');drawOverlay()};
const railButtons=document.querySelectorAll('.rail-tab');
railButtons.forEach(b=>b.onclick=()=>{railButtons.forEach(z=>z.classList.toggle('is-active',z===b));['enunciado','construction','details'].forEach(s=>{$('pane-'+s).hidden=s!==b.dataset.tab})});
$('railHide').onclick=()=>{$('mainGrid').classList.add('rail-collapsed');$('railShow').hidden=false;draw3d()};$('railShow').onclick=()=>{$('mainGrid').classList.remove('rail-collapsed');$('railShow').hidden=true;draw3d()};
// Geometría 3D determinista: cada nivel es un prisma vertical convexo.
const parts=levels.map((lev,layer)=>{
  const b=lev.poligono.map(([x,y])=>P(x,y,lev.z0)),t=lev.poligono.map(([x,y])=>P(x,y,lev.z1));
  const triangles=[];const addTri=(a,b,c)=>triangles.push([a,b,c]);
  for(let j=1;j<t.length-1;j++){addTri(t[0],t[j],t[j+1]);addTri(b[0],b[j+1],b[j])}
  for(let j=0;j<b.length;j++){const k=(j+1)%b.length;addTri(b[j],b[k],t[k]);addTri(b[j],t[k],t[j])}
  const edges=[];for(let j=0;j<b.length;j++){const k=(j+1)%b.length;edges.push([b[j],b[k]],[t[j],t[k]],[b[j],t[j]])}
  return {layer,name:lev.nombre,color:lev.color,triangles,edges,top:t,bottom:b,center:lev.poligono.reduce((acc,[x,y])=>plus(acc,[x,y,0]),[0,0,0]).map((v,i)=>i<2?v/lev.poligono.length:lev.z1)};
});
const rad=Math.PI/180;
let az=45*rad,el=35.26438968*rad,roll=0,zoom=1,target=[3,1.8,1.45];let cam={};
function setCamera(a,e,z=1){az=a;el=e;zoom=z;roll=0;target=[3,1.8,1.45];draw3d()}
$('persp').onclick=()=>setCamera(45*rad,35.26438968*rad,1);
$('top').onclick=()=>setCamera(90*rad,Math.PI/2-.0001,1.12);
$('front').onclick=()=>setCamera(90*rad,.0001,1.1);
$('rightProfile').onclick=()=>setCamera(180*rad,.0001,1.1);
$('otherProfile').onclick=()=>setCamera(0,.0001,1.1);
$('reset').onclick=()=>{stage=6;showSolution=false;changeOpacity(100);updateSteps();drawOverlay();setCamera(45*rad,35.26438968*rad,1)};
let orbitShown=true,active=null,hover='';
function resize(){const rect=cv.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(rect.width*dpr));cv.height=Math.max(1,Math.round(rect.height*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);return [rect.width,rect.height]}
function updateCamera(w,h){const camera=[Math.sin(az)*Math.cos(el),Math.cos(az)*Math.cos(el),Math.sin(el)];const f=mul(unit(camera),-1),r0=unit(cross([0,0,1],f)),u0=unit(cross(f,r0));const r=plus(mul(r0,Math.cos(roll)),mul(u0,Math.sin(roll))),u=plus(mul(u0,Math.cos(roll)),mul(r0,-Math.sin(roll)));cam={eye:plus(target,mul(camera,1000)),look:camera,r,u,scale:Math.min(w/10.5,h/7.3)*zoom,w,h};}
function project(q){const d=minus(q,target);return [cam.w*.5+dot(d,cam.r)*cam.scale,cam.h*.52-dot(d,cam.u)*cam.scale]}
function path3(a,b){const p=project(a),q=project(b);ctx.moveTo(...p);ctx.lineTo(...q)}
function line3(a,b,color='#fff',width=2,dash=[]){ctx.save();ctx.beginPath();path3(a,b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.restore()}
function polygon3(points,color){ctx.beginPath();points.forEach((p,i)=>{const q=project(p);i?ctx.lineTo(...q):ctx.moveTo(...q)});ctx.closePath();ctx.fillStyle=color;ctx.fill()}
function label3(text,q,color='#fff'){const xy=project(q);ctx.save();ctx.font='700 14px system-ui';ctx.strokeStyle='#0b1c2e';ctx.lineWidth=4;ctx.strokeText(text,xy[0]+7,xy[1]-7);ctx.fillStyle=color;ctx.fillText(text,xy[0]+7,xy[1]-7);ctx.restore()}
// Intersección rayo-triángulo, doble cara. Evita la clasificación heurística por normales.
function rayHit(origin,dir,tri){const a=tri[0],b=tri[1],c=tri[2],ab=minus(b,a),ac=minus(c,a),p=cross(dir,ac),det=dot(ab,p);if(Math.abs(det)<1e-9)return Infinity;const inv=1/det,tv=minus(origin,a),u=dot(tv,p)*inv;if(u< -1e-7||u>1+1e-7)return Infinity;const q=cross(tv,ab),v=dot(dir,q)*inv;if(v< -1e-7||u+v>1+1e-7)return Infinity;const t=dot(ac,q)*inv;return t>1e-4?t:Infinity}
let mesh=[];function rebuildMesh(){mesh=parts.filter(p=>visibleLevel(p.layer)).flatMap(p=>p.triangles)}
function edgeVisible(p,eye=cam.eye){const ray=unit(minus(eye,p));for(const t of mesh){if(rayHit(p,ray,t)<999.9)return false}return true}
// Eliminación de aristas falsas: una junta entre dos prismas no se dibuja
// si la superficie exterior a ambos lados es un mismo plano.
// Se comprueba la ocupación a izquierda/derecha y arriba/abajo del segmento.
function inside2D(pt,polygon){
  const [x,y]=pt;let yes=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
function filled3D(p){
  return levels.some(l=>p[2]>l.z0+1e-8&&p[2]<l.z1-1e-8&&inside2D(p,l.poligono));
}
function genuineEdge(p,a,b){
  // Aristas verticales y oblicuas: conservar los vértices reales.
  if(Math.abs(a[2]-b[2])>1e-8)return true;
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  if(len<1e-8)return false;
  const nx=-dy/len,ny=dx/len,eps=0.003;
  const around=(side,above)=>filled3D([p[0]+side*nx*eps,p[1]+side*ny*eps,p[2]+above*eps]);
  const belowMinus=around(-1,-1),belowPlus=around(1,-1);
  const aboveMinus=around(-1,1),abovePlus=around(1,1);
  // Sin cambio entre niveles: la pared vertical continúa sin arista de unión.
  if(belowMinus===aboveMinus&&belowPlus===abovePlus)return false;
  // Sin cambio lateral: es un plano horizontal liso, sin pliegue real.
  if(belowMinus===belowPlus&&aboveMinus===abovePlus)return false;
  return true;
}
function drawEdgeSamples(a,b,visibleColor,overlay=false,eye=cam.eye){const n=34;let running=false;const screenPoint=q=>overlay?projectIso(q):project(q),gc=overlay?pg:ctx;for(let k=0;k<n;k++){const u=k/n,v=(k+1)/n,p=plus(a,mul(minus(b,a),u)),q=plus(a,mul(minus(b,a),v));let show=edgeVisible(plus(p,mul(unit(minus(eye,p)),.0005)),eye);let show2=edgeVisible(plus(q,mul(unit(minus(eye,q)),.0005)),eye);const seen=show||show2;if(!genuineEdge(mul(plus(p,q),.5),a,b))continue;if(!seen&&!showHidden){running=false;continue}gc.save();gc.beginPath();gc.moveTo(...screenPoint(p));gc.lineTo(...screenPoint(q));gc.strokeStyle=seen?visibleColor:(overlay?'#b89470':'#8ba4b7');gc.lineWidth=overlay?2.8:2.25;gc.setLineDash(seen?[]:[7,5]);gc.stroke();gc.restore();}}
function rgba(hex,alpha,bright=1){const m=hex.match(/\w\w/g).map(h=>Math.min(255,Math.round(parseInt(h,16)*bright)));return `rgba(${m.join(',')},${alpha})`}
function drawOrbitGuide(){if(!orbitShown)return;const w=cam.w,h=cam.h,cx=w*.5,cy=h*.51,rad=Math.min(w,h)*.39;ctx.save();ctx.strokeStyle=hover==='roll'?'#ffcc8d':hover==='orbit'?'#8ee8ff':'rgba(190,218,238,.43)';ctx.lineWidth=1.5;ctx.setLineDash([8,8]);ctx.beginPath();ctx.arc(cx,cy,rad,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);for(let k=0;k<4;k++){const t=k*Math.PI/2;ctx.beginPath();ctx.moveTo(cx+Math.cos(t)*(rad-7),cy+Math.sin(t)*(rad-7));ctx.lineTo(cx+Math.cos(t)*(rad+7),cy+Math.sin(t)*(rad+7));ctx.stroke()}ctx.fillStyle='#0b2033ce';ctx.fillRect(cx-66,cy-rad-38,132,27);ctx.fillStyle='#c5e3f3';ctx.font='700 12px system-ui';ctx.textAlign='center';ctx.fillText('ÓRBITA VIRTUAL',cx,cy-rad-20);ctx.restore()}
$('orbitToggle').onclick=()=>{orbitShown=!orbitShown;$('orbitToggle').textContent=orbitShown?'Ocultar órbita':'Mostrar órbita';$('orbitToggle').classList.toggle('on',orbitShown);draw3d()};
const cursor=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
function zone(e){const [x,y]=cursor(e),r=cv.getBoundingClientRect(),d=Math.hypot(x-r.width*.5,y-r.height*.51);return d<Math.min(r.width,r.height)*.39?'orbit':'roll'}
cv.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==1)return;e.preventDefault();const [x,y]=cursor(e),r=cv.getBoundingClientRect();active={id:e.pointerId,type:e.button===1?'pan':zone(e),x:e.clientX,y:e.clientY,angle:Math.atan2(y-r.height*.51,x-r.width*.5)};cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!active){const z=zone(e);if(z!==hover){hover=z;draw3d()}return}if(e.pointerId!==active.id)return;const dx=e.clientX-active.x,dy=e.clientY-active.y;if(active.type==='orbit'){az+=dx*.008;el=Math.max(-1.45,Math.min(1.5,el+dy*.007))}else if(active.type==='pan'){target=plus(minus(target,mul(cam.r,dx/cam.scale)),mul(cam.u,dy/cam.scale))}else{const [x,y]=cursor(e),r=cv.getBoundingClientRect(),a=Math.atan2(y-r.height*.51,x-r.width*.5);roll+=Math.atan2(Math.sin(a-active.angle),Math.cos(a-active.angle));active.angle=a}active.x=e.clientX;active.y=e.clientY;draw3d()});
for(const type of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(type,e=>{if(active?.id===e.pointerId){active=null;draw3d()}});
cv.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.48,Math.min(4.5,zoom*Math.exp(-e.deltaY*.001)));draw3d()},{passive:false});cv.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()});cv.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
function faceDrawOrder(){let out=[];for(const p of parts){if(!visibleLevel(p.layer))continue;for(let ti=0;ti<p.triangles.length;ti++){const t=p.triangles[ti];const avg=t.reduce((a,b)=>plus(a,b),[0,0,0]).map(x=>x/3);out.push({q:t,depth:dot(minus(avg,target),cam.look),color:p.color,layer:p.layer})}}out.sort((a,b)=>a.depth-b.depth);return out}
function draw3d(){const [w,h]=resize();updateCamera(w,h);rebuildMesh();ctx.clearRect(0,0,w,h);
 // Las tres vistas comparten módulo en el original. X crece hacia abajo en planta.
 if(sheet&&data.laminas){
   const {modulo:m,planta,alzado,perfil}=data.laminas;
   const gap=sheet.separated()?1.35:0;
   sheet.paint(ctx,project,planta.rect,(x,y)=>[(y-planta.oy)/m,(planta.ox-x)/m,-gap]);
   sheet.paint(ctx,project,alzado.rect,(x,y)=>[(x-alzado.ox)/m,-gap,(alzado.oy-y)/m]);
   sheet.paint(ctx,project,perfil.rect,(x,y)=>[-gap,(perfil.ox-x)/m,(perfil.oy-y)/m]);
 }
 if(enabled.showAxes){const o=[0,0,0];line3(o,[6.8,0,0],'#da8090',1.35);line3(o,[0,4.2,0],'#70d7bb',1.35);line3(o,[0,0,4],'#92bffe',1.35);label3('X',[6.8,0,0],'#f5b5bd');label3('Y',[0,4.2,0],'#a5e9d6');label3('Z',[0,0,4],'#a5d4ff')}
 if(enabled.showGuide&&stage>=2){for(const p of parts.slice(0,1)){for(let i=0;i<p.bottom.length;i++)line3(p.bottom[i],p.bottom[(i+1)%p.bottom.length],'#d4e8f8',1.2,[4,6])}}
 if(enabled.showFaces&&stage>=3){for(const f of faceDrawOrder()){const bright=Math.max(.4,Math.abs(dot(unit(cross(minus(f.q[1],f.q[0]),minus(f.q[2],f.q[0]))),cam.look)));polygon3(f.q,rgba(f.color,opacity/100,.73+.27*bright))}}
 if(stage===2){const p=parts[0];for(let i=0;i<p.bottom.length;i++)line3(p.bottom[i],p.bottom[(i+1)%p.bottom.length],'#7fc2ed',3)}
 if(enabled.showEdges){for(const p of parts){if(!visibleLevel(p.layer))continue;for(const [a,b] of p.edges)drawEdgeSamples(a,b,'#f5ddb2')}}
 if(enabled.showLabels&&stage>=3){parts.filter(p=>visibleLevel(p.layer)).forEach(p=>label3(p.name.split(' ')[0],p.center,p.color))}drawOrbitGuide();}
// Proyección isométrica SIN reducción, directamente sobre los ejes dados.
function projectIso(q){const [x,y,z]=q;const [ox,oy]=data.isometrica.origen,k=data.isometrica.escala;return [ox+k*Math.sqrt(3)/2*(x-y),oy+k*(.5*(x+y)-z)]}
function drawOverlay(){const w=data.imageWidth,h=data.imageHeight;pg.clearRect(0,0,w,h);if(showOriginal&&source.complete&&source.naturalWidth){pg.drawImage(source,0,0,w,h)}else{pg.fillStyle='#fff';pg.fillRect(0,0,w,h)}if(!showSolution)return;
 // Proyección isométrica desde los ejes oficiales: la solución se dibuja en su cuadrante, sin escalar el dibujo de partida.
 rebuildMesh();const isoEye=[580,580,580];
 if(stage===2){const p=parts[0];for(let i=0;i<p.bottom.length;i++){const a=projectIso(p.bottom[i]),b=projectIso(p.bottom[(i+1)%p.bottom.length]);pg.beginPath();pg.moveTo(...a);pg.lineTo(...b);pg.lineWidth=3;pg.strokeStyle='#d68624';pg.stroke()}}
 else if(stage>=3){for(const p of parts){if(!visibleLevel(p.layer))continue;for(const [a,b] of p.edges)drawEdgeSamples(a,b,'#d48023',true,isoEye)}}
}
function drawAll(){draw3d();drawOverlay()}
window.addEventListener('resize',draw3d);if(window.ResizeObserver)new ResizeObserver(draw3d).observe(cv);
// Comprobaciones de consistencia: niveles encadenados, triangulación con polígonos convexos.
console.assert(levels.length===3&&levels.every((l,i)=>i===0||Math.abs(l.z0-levels[i-1].z1)<1e-8),'Alturas de los tres niveles');
updateSteps();drawAll();
})()

/* PAU_PREFERENCIAS_GLOBALES_V1: conexión opcional, sin modificar la geometría. */
;(()=>{
  try{
    const current=document.currentScript;
    if(!current?.src)return;
    const script=document.createElement('script');
    script.src=new URL('../../personalizacion/puente_visores.js',current.src).href;
    script.onerror=()=>console.warn('PAU: preferencias globales no disponibles');
    document.head.appendChild(script);
  }catch(err){console.warn('PAU: preferencias opcionales desactivadas',err)}

// PAU_FULLSCREEN3D_V1: componente adicional, sin cambios geométricos.
try {
  const fs3dLoader=document.createElement('script');
  fs3dLoader.src=new URL('../../componentes/pantalla_completa_3d.js',document.currentScript.src).href;
  document.body.appendChild(fs3dLoader);
} catch (fs3dError) { console.warn('Pantalla completa opcional:', fs3dError); }
})();
