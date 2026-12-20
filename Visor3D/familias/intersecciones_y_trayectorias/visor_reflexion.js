/* Banco PAU · visor de reflexión en espejo plano vertical · módulo aislado 1.0
   Coordenadas diédricas: X horizontal sobre LT; Y=alejamiento hacia el observador; Z=cota.
   Motor gráfico Canvas ortográfico; NO altera los motores de otras familias. */
(function(){'use strict';
const $=id=>document.getElementById(id);
const sourceImage=$('sourceImage');
const canvas=$('scene'),ctx=canvas.getContext('2d');
const sourceCanvas=$('source'),sctx=sourceCanvas.getContext('2d');
const data=window.PAU_REFLEXION_EJERCICIO;
if(!data)throw new Error('Falta la configuración geométrica de este ejercicio');
const {W,H,LT,X0}=data;
const vec=(x,y,z)=>({x,y,z});
const add=(a,b)=>vec(a.x+b.x,a.y+b.y,a.z+b.z);
const sub=(a,b)=>vec(a.x-b.x,a.y-b.y,a.z-b.z);
const mul=(a,t)=>vec(a.x*t,a.y*t,a.z*t);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const cross=(a,b)=>vec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
const norm=a=>Math.hypot(a.x,a.y,a.z);
const unit=a=>mul(a,1/norm(a));
const lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
const signed=(a,b)=>Math.max(-1,Math.min(1,dot(unit(a),unit(b))));
// El motor es reutilizable: los datos diédricos pertenecen exclusivamente al HTML de cada ejercicio.
const coord=p=>vec(p[0]-X0,p[1]-LT,LT-p[2]);  // [x, plantaY, alzadoY]
const [A,B,C,D]=data.mirror.map(coord);
const R=coord([data.r1Start[0],data.r1Start[1],data.r2Start[1]]);
const dx=data.r1End[0]-data.r1Start[0];
if(Math.abs(dx)<1e-9)throw new Error('Las proyecciones de r requieren otra parametrización');
const incident=vec(1,(data.r1End[1]-data.r1Start[1])/dx,-(data.r2End[1]-data.r2Start[1])/dx);
const normal=unit(cross(sub(C,B),sub(A,B)));
// Intersección de la recta incidente con el plano completo del espejo (sin aproximaciones gráficas).
const denom=dot(incident,normal);
if(Math.abs(denom)<1e-9)throw new Error('El rayo incidente es paralelo al plano del espejo');
const tImpact=dot(sub(A,R),normal)/denom;
const I=add(R,mul(incident,tImpact));
const reflected=sub(incident,mul(normal,2*dot(incident,normal)));
if(Math.abs(reflected.z)<1e-9)throw new Error('El rayo reflejado no corta PH en un punto finito');
const tPH=-I.z/reflected.z;
if(tPH<0)console.warn('El rayo reflejado alcanza PH solo en su prolongación contraria');
const T=add(I,mul(reflected,tPH));
const E=add(R,mul(incident,data.r1End[0]-data.r1Start[0])); // extremo del rayo impreso en el enunciado
// Imagen virtual de R en el plano del espejo (auxiliar geométrico, NO trayectoria real).
// El espejo es vertical: la reflexión conserva la cota, Rvirtual.z === R.z.
const signedR=dot(sub(R,A),normal);
const foot=sub(R,mul(normal,signedR));
const Rvirtual=sub(R,mul(normal,2*signedR));
console.assert(Math.abs(Rvirtual.z-R.z)<1e-8,'Cota conservada en espejo vertical');
console.assert(norm(sub(foot,lerp(R,Rvirtual,.5)))<1e-8,'El espejo biseca RR virtual');
const azDefault=-0.58,elDefault=0.46;
const steps=[
 {name:'Datos',description:'Identificamos el espejo vertical ABCD (en planta se reduce al segmento A₁C₁) y el rayo incidente r, definido por R₁ y R₂.'},
 {name:'Incidencia I',description:'Prolongamos r₁ hasta la planta del espejo A₁C₁: obtenemos I₁. Su proyectante corta r₂ en I₂. El punto I pertenece al espejo.'},
 {name:'Eje del espejo',description:'Para trabajar por simetría, usamos la planta A₁C₁ como eje. La perpendicular a ese eje por R₁ tiene pie K₁, y el mismo eje pasa por I₁.'},
 {name:'Simétrico R′₁',description:'Sobre la perpendicular R₁K₁, trasladamos la distancia K₁R₁ al otro lado de A₁C₁: K₁R′₁ = K₁R₁. R′₁ es un punto auxiliar virtual.'},
 {name:'Obtener R′₂',description:'El espejo es vertical y conserva las cotas: por R₂ trazamos una paralela a LT. Su corte con la proyectante que pasa por R′₁ determina R′₂ (misma cota que R₂).'},
 {name:'Recta reflejada',description:'Unimos I₁ con R′₁ e I₂ con R′₂. Esas alineaciones dan r′₁ y r′₂; la trayectoria física sale de I en el sentido opuesto al punto virtual R′.'},
 {name:'Corte con PH',description:'Prolongamos el rayo reflejado. Donde r′₂ corta LT tenemos T₂ (cota cero); su proyectante corta r′₁ en T₁. Así hallamos T = r′ ∩ PH.'},
 {name:'Resultado',description:'Resultado completo: r′₁, r′₂, I₁, I₂, T₁ y T₂. La construcción auxiliar con R′ justifica el alzado sin calcular ángulos; el rayo real va de I hacia T.'}
];
let stage=8,showSolution=false,showBackground=true,showOrbit=true,labels=true;
let cam={az:azDefault,el:elDefault,roll:0,zoom:1,center:vec(-27,158,103),panX:0,panY:0};
let viewport={w:900,h:550,dpr:1},playTimer=null;
let settings={ph:true,pv:true,mirror:true,incident:true,extension:true,normal:true,reflected:true,impact:true,hit:true,
 projectionsPH:false,projectionsPV:false,projectionData:true,projectionSolution:true,projectants:false,
 glassOpacity:36,color:'#74e6c1',sheetShow:false,sheetMode:'split',sheetOpacity:82,extras:false,beyond:false};
const EPS=1e-8;
console.assert(Math.abs(dot(normal,sub(C,B)))<EPS,'Normal al espejo');
console.assert(Math.abs(dot(reflected,normal)+dot(incident,normal))<EPS,'Reflexión especular');
console.assert(Math.abs(dot(reflected,sub(C,B))-dot(incident,sub(C,B)))<EPS,'Componente tangencial conservada');
console.assert(Math.abs(norm(reflected)-norm(incident))<EPS,'Longitud de dirección conservada');
console.assert(Math.abs(T.z)<EPS && I.z>0 && I.z<A.z,'La traza está en PH y el punto de incidencia en el espejo');
function rgba(hex,a){const h=hex.replace('#','');return `rgba(${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)},${a})`}
function basis(){
 if(cam.el>1.55){const c=Math.cos(cam.roll),s=Math.sin(cam.roll);return {right:vec(c,-s,0),up:vec(-s,-c,0),eye:vec(0,0,1)}}
 const eye=vec(Math.sin(cam.az)*Math.cos(cam.el),Math.cos(cam.az)*Math.cos(cam.el),Math.sin(cam.el));
 const f=mul(eye,-1);const right0=unit(cross(vec(0,0,1),f));const up0=unit(cross(f,right0));
 return {eye,right:add(mul(right0,Math.cos(cam.roll)),mul(up0,Math.sin(cam.roll))),up:add(mul(up0,Math.cos(cam.roll)),mul(right0,-Math.sin(cam.roll)))}
}
function projectWithBasis(p,b){const d=sub(p,cam.center);const sc=Math.min(viewport.w/780,viewport.h/610)*1.17*cam.zoom;
 return {x:viewport.w*.5+cam.panX+dot(d,b.right)*sc,y:viewport.h*.51+cam.panY-dot(d,b.up)*sc,depth:dot(d,b.eye)}}
let currentBasis;
function P(p){return projectWithBasis(p,currentBasis)}
function path3(points){ctx.beginPath();points.forEach((p,i)=>{const a=P(p);if(!i)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y)})}
function polygon3(points,fill,stroke,width=1){path3(points);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function segment3(a,b,color,width=2,dash=[],alpha=1){const p=P(a),q=P(b);ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.restore()}
function point3(p,color,label,dx=10,dy=-9){const q=P(p);ctx.beginPath();ctx.arc(q.x,q.y,5,0,Math.PI*2);ctx.fillStyle='#0c1b2b';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.stroke();if(labels&&label)label3(q,label,color,dx,dy)}
function label3(q,str,color='#d0edff',dx=8,dy=-7){ctx.font='700 13px system-ui';ctx.lineWidth=3.5;ctx.strokeStyle='#0c1929';ctx.strokeText(str,q.x+dx,q.y+dy);ctx.fillStyle=color;ctx.fillText(str,q.x+dx,q.y+dy)}
function gridOnPlanes(){if(settings.ph){polygon3([vec(-330,0,0),vec(290,0,0),vec(290,430,0),vec(-330,430,0)],'rgba(29,132,111,.16)','rgba(68,207,167,.46)',1.3);
 for(let x=-300;x<=270;x+=55)segment3(vec(x,0,0),vec(x,425,0),'rgba(88,216,185,.11)',.75);
 for(let y=0;y<=420;y+=55)segment3(vec(-325,y,0),vec(280,y,0),'rgba(88,216,185,.11)',.75);
 label3(P(vec(245,390,0)),'PH','#60deb6',0,8)}
 if(settings.pv){polygon3([vec(-330,0,0),vec(290,0,0),vec(290,0,255),vec(-330,0,255)],'rgba(125,94,189,.13)','rgba(185,147,245,.49)',1.3);
 for(let x=-300;x<=270;x+=55)segment3(vec(x,0,0),vec(x,0,247),'rgba(182,153,242,.12)',.75);
 for(let z=50;z<=240;z+=50)segment3(vec(-325,0,z),vec(280,0,z),'rgba(182,153,242,.11)',.75);
 label3(P(vec(253,0,238)),'PV','#d4b8ff',0,0)}
 if(settings.pv||settings.ph){segment3(vec(-325,0,0),vec(283,0,0),'rgba(224,243,250,.83)',1.5);label3(P(vec(-325,0,0)),'LT','#e4f6fd',3,-7)}
}
// Modo de lámina completa (enunciado desplegado) y modo sobre PH/PV.
function imageOnPlane(mode,opacity){if(!settings.sheetShow||!sourceImage.complete||!sourceImage.naturalWidth)return;
 ctx.save();ctx.globalAlpha=opacity/100;
 function paste(worldMap,yStart,hh){
  const a=P(worldMap(0,0)),bx=P(worldMap(1,0)),by=P(worldMap(0,1));
  // Multiplicamos la transformación por la del Canvas (escala de Windows/retina).
  // setTransform() la anulaba y desplazaba la lámina respecto de la escena 3D.
  ctx.save();ctx.transform(bx.x-a.x,bx.y-a.y,by.x-a.x,by.y-a.y,a.x,a.y);
  // La ventana de dibujo se recorta en coordenadas de la imagen antes de proyectarse.
  ctx.beginPath();ctx.rect(0,yStart,W,hh);ctx.clip();ctx.drawImage(sourceImage,0,0,W,H);ctx.restore();
 }
 if(mode==='split'){
   if(settings.pv)paste((x,y)=>vec(x-X0,-1,LT-y),0,LT);
   if(settings.ph)paste((x,y)=>vec(x-X0,y-LT,0.2),LT,H-LT);
 }else{paste((x,y)=>vec(x-X0,(y-LT)*.95,-3),0,H)}
 ctx.restore();}
function frameModel(){
 if(!settings.mirror)return;
 polygon3([A,B,C,D],rgba('#82cce9',settings.glassOpacity/100*.65),'rgba(117,215,255,.92)',2);
 const a=P(A),d=P(D);if(labels)label3({x:(a.x+d.x)/2,y:(a.y+d.y)/2},'Espejo ABCD','#b9efff',-35,-9);
 // Indicar aristas vistas de un plano de espesor despreciable, sin inventar aristas interiores.
 segment3(A,B,'#9bdefb',1.8);segment3(B,C,'#9bdefb',1.8);segment3(C,D,'#9bdefb',1.8);segment3(D,A,'#9bdefb',1.8);
}
function drawProjectedTraces(){
 const showP=settings.projectionsPH,showV=settings.projectionsPV;if(!showP&&!showV)return;
 const c=settings.color,aux='#d8a4ff';
 const ph=p=>vec(p.x,p.y,0),pv=p=>vec(p.x,0,p.z);
 const projectors=p=>{if(settings.projectants){if(showP)segment3(p,ph(p),'#92b9d4',.9,[4,5],.53);if(showV)segment3(p,pv(p),'#92b9d4',.9,[4,5],.53)}};
 if(settings.projectionData){
  if(showP){segment3(ph(R),ph(E),'#ffb96a',1.65);if(stage>=2)segment3(ph(E),ph(I),'#ffb96a',1.5,[5,4]);}
  if(showV){segment3(pv(R),pv(E),'#ffb96a',1.65);if(stage>=2)segment3(pv(E),pv(I),'#ffb96a',1.5,[5,4]);}
  if(labels){if(showP)point3(ph(R),'#ffb96a','R₁');if(showV)point3(pv(R),'#ffb96a','R₂')}projectors(R);
 }
 if(stage>=2){if(showP&&labels)point3(ph(I),'#ffedb3','I₁');if(showV&&labels)point3(pv(I),'#ffedb3','I₂');projectors(I)}
 if(stage>=3&&stage<=7&&showP)segment3(ph(B),ph(C),'#e3adfa',2.2,[8,5]);
 if(stage>=4&&stage<=7){
  if(showP){segment3(ph(R),ph(foot),aux,1.8,[5,4]);segment3(ph(foot),ph(Rvirtual),aux,1.8,[5,4]);point3(ph(foot),'#ddcaff',labels?'K₁':'');point3(ph(Rvirtual),aux,labels?'R′₁':'')}
  projectors(Rvirtual);
 }
 if(stage>=5&&stage<=7&&showV){
  segment3(pv(R),pv(Rvirtual),'#d0a6ed',1.6,[5,4]);
  point3(pv(Rvirtual),aux,labels?'R′₂':'');
 }
 if(stage>=6&&settings.projectionSolution){
  const q=stage>=7?T:lerp(I,T,.76);
  if(stage<=7){if(showP)segment3(ph(I),ph(Rvirtual),'#b783e6',1.4,[4,6],.75);if(showV)segment3(pv(I),pv(Rvirtual),'#b783e6',1.4,[4,6],.75)}
  if(showP)segment3(ph(I),ph(q),c,2.7);
  if(showV)segment3(pv(I),pv(q),c,2.7);
  if(stage>=7){if(showP)point3(ph(T),c,labels?'T₁':'');if(showV)point3(pv(T),c,labels?'T₂':'');projectors(T)}
 }
}
function draw3d(){
 resizeCanvas();currentBasis=basis();ctx.clearRect(0,0,viewport.w,viewport.h);
 const grad=ctx.createRadialGradient(viewport.w*.5,viewport.h*.43,5,viewport.w*.5,viewport.h*.43,Math.max(viewport.w,viewport.h)*.7);grad.addColorStop(0,'#1c3b52');grad.addColorStop(1,'#0c182b');ctx.fillStyle=grad;ctx.fillRect(0,0,viewport.w,viewport.h);
 // Los planos y su lámina se pintan antes de la geometría para permitir ver puntos y rayos.
 gridOnPlanes();imageOnPlane(settings.sheetMode,settings.sheetOpacity);
  frameModel();
  if(settings.incident){segment3(R,E,'#ffb568',3.3);if(labels)point3(R,'#ffb568','R')}
  if(stage>=2&&settings.extension)segment3(E,I,'#ffbf7e',2.4,[7,5]);
  if(stage>=2&&settings.impact)point3(I,'#ffe9a7','I');
  if(stage>=3&&settings.normal){segment3(add(I,mul(normal,-85)),add(I,mul(normal,85)),'#dbb9ff',2,[7,5]);if(labels)label3(P(add(I,mul(normal,85))),'n','#eacbff',5,-9)}
  if(stage>=4&&stage<=7){
   segment3(R,foot,'#cc9ae8',1.7,[5,5],.85);
   segment3(foot,Rvirtual,'#cc9ae8',1.7,[5,5],.85);
   if(labels)point3(foot,'#dec4ff','K');
   point3(Rvirtual,'#dab0ff',labels?'R′ (virtual)':'');
  }
  if(stage>=6&&settings.reflected){
   if(stage<=7)segment3(Rvirtual,I,'#b783e6',1.7,[5,5],.72); // prolongación virtual, no rayo físico
   const q=stage>=7?T:lerp(I,T,.76);
   segment3(I,q,'#63f1c5',3.8);
   if(labels)label3(P(lerp(I,q,.55)),"r′",'#7dfbd2',8,-10);
  }
  if(stage>=7&&settings.hit)point3(T,'#63f1c5','T',9,-9);
  if(stage>=8&&settings.beyond){segment3(T,add(T,mul(reflected,42)),'#63f1c5',1.5,[5,5],.6)}
  if(settings.extras){segment3(B,add(B,mul(sub(C,B),1.35)),'#a7dafa',1.2,[5,5],.66)}
  drawProjectedTraces();
if(showOrbit){const radius=Math.min(viewport.w,viewport.h)*.44;ctx.save();ctx.strokeStyle='rgba(158,194,225,.3)';ctx.lineWidth=1.1;ctx.setLineDash([6,7]);ctx.beginPath();ctx.ellipse(viewport.w*.5,viewport.h*.51,radius,radius,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.font='700 11px system-ui';ctx.fillStyle='#b8d4e5';ctx.textAlign='center';ctx.fillText('ÓRBITA VIRTUAL',viewport.w*.5,Math.max(20,viewport.h*.51-radius-12));ctx.restore()}
}
function point2(x,y,c,name,dx=8,dy=-8){sctx.beginPath();sctx.arc(x,y,5,0,Math.PI*2);sctx.fillStyle='#fff';sctx.fill();sctx.strokeStyle=c;sctx.lineWidth=2;sctx.stroke();if(name&&labels){sctx.font='bold 14px system-ui';sctx.lineWidth=3;sctx.strokeStyle='white';sctx.strokeText(name,x+dx,y+dy);sctx.fillStyle=c;sctx.fillText(name,x+dx,y+dy)}}
function line2(a,b,c,width=2,dash=[]){sctx.save();sctx.strokeStyle=c;sctx.lineWidth=width;sctx.setLineDash(dash);sctx.beginPath();sctx.moveTo(a[0],a[1]);sctx.lineTo(b[0],b[1]);sctx.stroke();sctx.restore()}
const screenXY=p=>[p.x+X0,p.y+LT];const screenXZ=p=>[p.x+X0,LT-p.z];
function drawSource(){
 sctx.clearRect(0,0,W,H);
 if(showBackground&&sourceImage.complete&&sourceImage.naturalWidth){sctx.drawImage(sourceImage,0,0,W,H)}
 else{sctx.fillStyle='#fff';sctx.fillRect(0,0,W,H);sctx.fillStyle='#555';sctx.fillRect(114,LT,670,1)}
 if(!showSolution)return;
 const c='#d97726',c2=settings.color,aux='#b45bbd',pale='#d4a0d9';
 const i1=screenXY(I),i2=screenXZ(I),t1=screenXY(T),t2=screenXZ(T);
 const r1=screenXY(R),r2=screenXZ(R),k1=screenXY(foot),rv1=screenXY(Rvirtual),rv2=screenXZ(Rvirtual);
 if(stage>=2){
  line2(screenXY(E),i1,c,2,[7,5]);line2(screenXZ(E),i2,c,2,[7,5]);
  line2([i1[0],LT],i1,'#c59550',1,[4,5]);line2([i2[0],LT],i2,'#c59550',1,[4,5]);
  point2(...i1,c,'I₁',7,-7);point2(...i2,c,'I₂',8,-8);
 }
 if(stage>=3&&stage<=7){
  line2(screenXY(B),screenXY(C),'#9855aa',2.8,[8,5]);
  // Nombra la traza horizontal del espejo sin modificar el segmento negro original.
  if(labels){sctx.font='bold 12px system-ui';sctx.fillStyle='#9244a3';sctx.fillText('Eje de simetría',593,557)}
 }
 if(stage>=4&&stage<=7){
  // Segmento perpendicular a la traza; su punto medio K₁ está en el espejo.
  line2(r1,k1,aux,1.7,[6,5]);line2(k1,rv1,aux,1.7,[6,5]);
  point2(...k1,aux,'K₁',-9,-14);point2(...rv1,aux,'R′₁',7,-7);
 }
 if(stage>=5&&stage<=7){
  // R′₂ se obtiene cruzando la proyectante de R′₁ con la horizontal por R₂.
  line2(rv1,rv2,'#9b81c3',1.35,[5,5]);
  line2(r2,rv2,'#b55bab',1.8,[6,4]);
  point2(...rv2,aux,'R′₂',7,-7);
  if(labels){sctx.font='bold 12px system-ui';sctx.fillStyle='#9e4d9d';sctx.fillText('misma cota',((r2[0]+rv2[0])/2)-30,r2[1]-10)}
 }
 if(stage>=6){
  const q=stage>=7?T:lerp(I,T,.76);
  if(stage<=7){line2(i1,rv1,'#b48ad0',1.3,[5,6]);line2(i2,rv2,'#b48ad0',1.3,[5,6])}
  line2(i1,screenXY(q),c2,3);line2(i2,screenXZ(q),c2,3);
  if(labels){sctx.font='bold 15px system-ui';sctx.fillStyle=c2;
   sctx.fillText('r′₁',(i1[0]+t1[0])/2-38,(i1[1]+t1[1])/2+7);
   sctx.fillText('r′₂',(i2[0]+t2[0])/2-36,(i2[1]+t2[1])/2-7);
  }
 }
 if(stage>=7){
  point2(...t1,c2,'T₁',-25,-9);point2(...t2,c2,'T₂',-27,-9);
  line2(t1,t2,'#83a0ac',1,[4,5]);
 }
}
function resizeCanvas(){const r=canvas.getBoundingClientRect();const dpr=Math.min(window.devicePixelRatio||1,2);
 const w=Math.max(100,Math.round(r.width)),h=Math.max(100,Math.round(r.height));if(viewport.w!==w||viewport.h!==h||viewport.dpr!==dpr){viewport={w,h,dpr};canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}ctx.setTransform(dpr,0,0,dpr,0,0)}
function draw(){draw3d();drawSource()}
function setView(a,e,zoom=1){cam.az=a;cam.el=e;cam.roll=0;cam.zoom=zoom;cam.panX=cam.panY=0;cam.center=vec(-27,158,103);draw();highlightViews()}
function highlightViews(id){['persp','top','front','right','left'].forEach(x=>$(x).classList.toggle('on',x===id))}
const controlBind=(id,field)=>{const el=$(id);if(!el)return;el.checked=!!settings[field];el.addEventListener('change',()=>{settings[field]=el.checked;draw()})};
function updateStage(){document.querySelectorAll('.step[data-step]').forEach(x=>x.classList.toggle('active',Number(x.dataset.step)===stage));$('stepExplain').textContent=steps[stage-1].description;$('stageInfo').textContent=`Etapa ${stage} de ${steps.length}`;draw()}
function setStage(v){stage=Math.max(1,Math.min(steps.length,v));updateStage()}
function stopPlay() {if(playTimer!==null){clearInterval(playTimer);playTimer=null}$('playSteps').textContent='▶ Reproducir'}
function bind(){
 steps.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.className='step';b.dataset.step=String(i+1);b.innerHTML=`<span class="num">${String(i+1).padStart(2,'0')}</span>${s.name}`;b.onclick=()=>{stopPlay();setStage(i+1)};$('stepRow').appendChild(b)});
 $('prevStep').onclick=()=>{stopPlay();setStage(stage-1)};$('nextStep').onclick=()=>{stopPlay();setStage(stage+1)};
 $('playSteps').onclick=()=>{if(playTimer!==null){stopPlay();return}setStage(1);$('playSteps').textContent='Ⅱ Pausar';playTimer=setInterval(()=>{if(stage>=steps.length){stopPlay();return}setStage(stage+1)},1450)};
 $('toggleExplain').onclick=()=>{const el=$('stepExplain');el.hidden=!el.hidden;$('toggleExplain').textContent=el.hidden?'Mostrar explicación':'Ocultar explicación'};
 ['ph','pv','mirror','incident','extension','normal','reflected','impact','hit','projectants','extras','beyond'].forEach(id=>controlBind(id,id));
 controlBind('projPH','projectionsPH');controlBind('projPV','projectionsPV');controlBind('projData','projectionData');controlBind('projSolution','projectionSolution');
 $('showLabels').checked=labels;$('showLabels').onchange=e=>{labels=e.target.checked;draw()};
 $('solidOpacity').value=settings.glassOpacity;$('opVal').textContent=settings.glassOpacity+' %';$('solidOpacity').oninput=e=>{settings.glassOpacity=Number(e.target.value);$('opVal').textContent=settings.glassOpacity+' %';draw()};
 $('projColor').value=settings.color;$('projColor').oninput=e=>{settings.color=e.target.value;draw()};
 $('sheetShow').checked=settings.sheetShow;$('sheetShow').onchange=e=>{settings.sheetShow=e.target.checked;if(settings.sheetShow){settings.sheetMode='split';$('splitSheet').checked=true}draw()};
 document.querySelectorAll('input[name="sheetMode"]').forEach(r=>r.onchange=e=>{if(e.target.checked){settings.sheetMode=e.target.value;draw()}});
 $('sheetOpacity').value=settings.sheetOpacity;$('sheetOpVal').textContent=settings.sheetOpacity+' %';$('sheetOpacity').oninput=e=>{settings.sheetOpacity=Number(e.target.value);$('sheetOpVal').textContent=settings.sheetOpacity+' %';draw()};
 $('toggleSolution').onclick=()=>{showSolution=!showSolution;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';$('toggleSolution').classList.toggle('on',showSolution);drawSource()};
 $('toggleOriginal').onclick=()=>{showBackground=!showBackground;$('toggleOriginal').textContent=showBackground?'Ocultar enunciado':'Mostrar enunciado';drawSource()};
 $('expand').onclick=()=>{const el=$('sourceFrame');if(document.fullscreenElement)document.exitFullscreen();else el.requestFullscreen?.()};
 document.querySelectorAll('button[data-tab]').forEach(b=>b.onclick=()=>{const key=b.dataset.tab;document.querySelectorAll('button[data-tab]').forEach(a=>a.classList.toggle('active',a===b));document.querySelectorAll('.tab-pane').forEach(p=>p.classList.toggle('active',p.id==='tab-'+key))});
 $('persp').onclick=()=>setView(azDefault,elDefault);$('top').onclick=()=>setView(0,Math.PI/2,1.1);$('front').onclick=()=>setView(0,0,1.1);$('right').onclick=()=>setView(Math.PI/2,0,1.1);$('left').onclick=()=>setView(-Math.PI/2,0,1.1);$('fit').onclick=()=>setView(azDefault,elDefault);
 ['persp','top','front','right','left'].forEach(id=>$(id).addEventListener('click',()=>highlightViews(id)));
 $('orbitToggle').onclick=()=>{showOrbit=!showOrbit;$('orbitToggle').textContent=showOrbit?'Ocultar órbita':'Mostrar órbita';$('orbitToggle').classList.toggle('on',showOrbit);draw()};
 $('resetLocal').onclick=()=>{settings.ph=settings.pv=settings.mirror=settings.incident=settings.extension=settings.normal=settings.reflected=settings.impact=settings.hit=true;settings.projectionsPH=settings.projectionsPV=false;settings.sheetShow=false;settings.sheetMode='split';settings.glassOpacity=36;settings.sheetOpacity=82;settings.projectionData=settings.projectionSolution=true;settings.projectants=settings.extras=settings.beyond=false;labels=true;showSolution=false;showBackground=true;showOrbit=true;
 ['ph','pv','mirror','incident','extension','normal','reflected','impact','hit','projectants','extras','beyond'].forEach(id=>$(id).checked=settings[id]);$('projPH').checked=$('projPV').checked=false;$('projData').checked=$('projSolution').checked=true;$('sheetShow').checked=false;$('splitSheet').checked=true;$('solidOpacity').value=36;$('opVal').textContent='36 %';$('sheetOpacity').value=82;$('sheetOpVal').textContent='82 %';$('showLabels').checked=true;$('toggleSolution').textContent='Mostrar solución';$('toggleOriginal').textContent='Ocultar enunciado';$('orbitToggle').textContent='Ocultar órbita';setView(azDefault,elDefault);draw()};
 let drag=null;canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);const r=canvas.getBoundingClientRect();const x=e.clientX-r.left,y=e.clientY-r.top;let type='orbit';if(e.button===1)type='pan';else if(e.button===2)type='roll';else if(Math.hypot(x-r.width/2,y-r.height*.51)>Math.min(r.width,r.height)*.44)type='roll';drag={x:e.clientX,y:e.clientY,type};e.preventDefault()});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
 if(drag.type==='pan'){cam.panX+=dx;cam.panY+=dy}else if(drag.type==='roll'){cam.roll+=(dx+dy)*.008}else{cam.az+=dx*.008;cam.el=Math.min(Math.PI/2,Math.max(-Math.PI/2+.01,cam.el+dy*.008))}draw();highlightViews()});
 const end=()=>{drag=null};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
 canvas.addEventListener('auxclick',e=>{if(e.button===1){e.preventDefault();setView(azDefault,elDefault)}});
 canvas.addEventListener('wheel',e=>{e.preventDefault();cam.zoom=Math.max(.4,Math.min(4,cam.zoom*Math.exp(-e.deltaY*.001)));draw()},{passive:false});
 const angle=Math.acos(Math.abs(signed(incident,normal)))*180/Math.PI;
 $('frontAnalysis').innerHTML=`<p><strong>Punto de incidencia I:</strong> (${I.x.toFixed(1)}, ${I.y.toFixed(1)}, ${I.z.toFixed(1)})</p><p><strong>Traza horizontal T:</strong> (${T.x.toFixed(1)}, ${T.y.toFixed(1)}, 0)</p><p><strong>Ley de reflexión:</strong> ángulo respecto a la normal ≈ ${angle.toFixed(1)}° en el rayo incidente y en el reflejado.</p><p><strong>Construcción diédrica:</strong> R′ es el simétrico virtual de R respecto al plano vertical del espejo. R′₁ se obtiene por simetría respecto de A₁C₁; R′₂ conserva la cota de R₂. Las alineaciones I–R′ determinan la recta reflejada, pero el rayo físico parte de I en sentido contrario a R′.</p><p>Unidades = píxeles del recorte, utilizados como escala relativa. Coordenadas con origen X en A₁ y cotas respecto de LT.</p>`;
 sourceCanvas.width=W;sourceCanvas.height=H;
 sourceImage.onload=()=>draw();window.addEventListener('resize',()=>draw());
 updateStage();highlightViews('persp');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();

// PAU_FULLSCREEN3D_V1: componente adicional, sin cambios geométricos.
try {
  const fs3dLoader=document.createElement('script');
  fs3dLoader.src=new URL('../../componentes/pantalla_completa_3d.js',document.currentScript.src).href;
  document.body.appendChild(fs3dLoader);
} catch (fs3dError) { console.warn('Pantalla completa opcional:', fs3dError); }
})();
