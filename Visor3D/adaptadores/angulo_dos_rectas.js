'use strict';
// PAU_PROYECCIONES_3D_EXTENSION_V2: proyecciones configurables sobre PH/PV.
const PAU_PROJ_ADAPTER_URL=document.currentScript?.src||'';
let pauProjectedLayers=null;

// Madrid 2024–2025 Ordinaria 2.1. Reconstrucción en píxeles, sin cotas originales.
const ORIGINAL=document.getElementById('exercise-image').textContent.trim();
const sourceImage=new Image();sourceImage.src=ORIGINAL;
const $=id=>document.getElementById(id);
// MOTOR COMÚN · matemáticas de la escena (primer cuadrante: +Y delante del PV, +Z encima del PH)
const v=(x,y,z)=>({x,y,z});
const add=(a,b)=>v(a.x+b.x,a.y+b.y,a.z+b.z),sub=(a,b)=>v(a.x-b.x,a.y-b.y,a.z-b.z),mul=(a,k)=>v(a.x*k,a.y*k,a.z*k),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x),norm=a=>Math.hypot(a.x,a.y,a.z),unit=a=>mul(a,1/norm(a));

const G=EXERCISE.geometria, PR=EXERCISE.proyeccion;
const H=v(...G.H), F=v(...G.F), P=v(...G.Paux);
const hd=v(...G.direccionH),fd=v(...G.direccionF);
const hn=unit(hd),fn=unit(fd);
const theta=Math.acos(Math.min(1,Math.max(-1,dot(hn,fn))));
const thetaDeg=theta*180/Math.PI;
const planeNormal=unit(cross(hn,fn));
const onH=t=>add(H,mul(hd,t));
const onF=t=>add(F,mul(fd,t));
const onHp=t=>add(P,mul(hn,t));
const onFp=t=>add(P,mul(fn,t));
function alphaPoint(a,b){return add(P,add(mul(hn,a),mul(fn,b)))}
let opts=Object.fromEntries(Object.entries(EXERCISE.capas).map(([k,c])=>[k,c.visible]));
let stage=EXERCISE.pasos.length,showSolution=false,showOriginal=true;
const stepsName=EXERCISE.pasos.map(s=>s.titulo),descs=EXERCISE.pasos.map(s=>s.explicacion);
for(let i=0;i<stepsName.length;i++){
  const b=document.createElement('button');b.className='step';
  b.innerHTML=`<span>${String(i+1).padStart(2,'0')}</span><strong>${stepsName[i]}</strong>`;
  b.onclick=()=>{stage=i+1;updateUI();drawAll()};$('steps').appendChild(b);
}
function updateUI(){[...$('steps').children].forEach((b,i)=>{b.classList.toggle('active',i+1===stage);b.setAttribute('aria-pressed',String(i+1===stage))});$('explain').innerHTML=descs[stage-1]}
updateUI();
for(const [key,layer] of Object.entries(EXERCISE.capas)){
 const input=$(key);if(!input)continue;
 input.checked=layer.visible;const label=input.closest('label');if(label)label.lastChild.textContent=layer.nombre;
 input.addEventListener('change',e=>{opts[key]=e.target.checked;drawAll()});
}
$('toggleSolution').onclick=()=>{showSolution=!showSolution;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';$('toggleSolution').classList.toggle('on',showSolution);drawProjection()};
$('toggleOriginal').onclick=()=>{showOriginal=!showOriginal;$('toggleOriginal').textContent=showOriginal?'Ocultar enunciado':'Mostrar enunciado';$('toggleOriginal').classList.toggle('on',showOriginal);drawProjection()};
$('expand').onclick=()=>{const target=$('sourceframe');if(document.fullscreenElement)document.exitFullscreen();else target.requestFullscreen?.()};
const CAMERA=EXERCISE.camara;
let az=CAMERA.azimut,el=CAMERA.elevacion,roll=0,zoom=1,camTarget=v(...CAMERA.centro),cam;
const ORBIT_CENTER_X=CAMERA.orbitaX,ORBIT_CENTER_Y=CAMERA.orbitaY;
function setView(a,e,z=1){az=a;el=e;roll=0;zoom=z;camTarget=v(...CAMERA.centro);drawAll()}
$('persp').onclick=()=>setView(CAMERA.azimut,CAMERA.elevacion);
$('top').onclick=()=>setView(0,Math.PI/2-.0001,1.13);
$('front').onclick=()=>setView(0,.0001,1.13);
$('rightProfile').onclick=()=>setView(Math.PI/2,0,1.08);
$('leftProfile').onclick=()=>setView(-Math.PI/2,0,1.08);
$('reset').onclick=()=>{stage=stepsName.length;updateUI();setView(CAMERA.azimut,CAMERA.elevacion)};
const cv=$('view3d'),g=cv.getContext('2d');
// MOTOR COMÚN · navegación CAD, compartido por B2 y cuadrado.
// Controles CAD: órbita virtual (izquierdo dentro), giro axial (izquierdo fuera),
// encuadre (rueda pulsada) y zoom (rueda girada).
let orbitGuideVisible=true, hoverZone='', activePointer=null;
function orbitGuideMetrics(){
  const r=cv.getBoundingClientRect();
  return {cx:r.width*ORBIT_CENTER_X,cy:r.height*ORBIT_CENTER_Y,radius:Math.min(r.width,r.height)*.385};
}
function cursorPos(e){const r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
function pointerZone(e){const {x,y}=cursorPos(e),q=orbitGuideMetrics();return Math.hypot(x-q.cx,y-q.cy)<=q.radius?'orbit':'roll'}
function deltaAngle(a){return Math.atan2(Math.sin(a),Math.cos(a))}
function drawOrbitGuide(w,h){
  if(!orbitGuideVisible)return;
  const o=orbitGuideMetrics(),zone=activePointer?.mode||hoverZone;
  const accent=zone==='roll'?'#ffcc8d':'#8ee8ff';
  g.save();
  g.setLineDash([7,7]);g.lineWidth=zone?2.15:1.35;
  g.strokeStyle=zone?accent:'rgba(189,218,237,.40)';
  g.beginPath();g.arc(o.cx,o.cy,o.radius,0,Math.PI*2);g.stroke();
  g.setLineDash([]);
  for(const t of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
    const u=Math.cos(t),v=Math.sin(t);
    g.lineWidth=1.75;g.strokeStyle='rgba(202,228,244,.65)';
    g.beginPath();g.moveTo(o.cx+u*(o.radius-7),o.cy+v*(o.radius-7));g.lineTo(o.cx+u*(o.radius+7),o.cy+v*(o.radius+7));g.stroke();
  }
  g.lineWidth=1;g.strokeStyle='rgba(180,212,232,.42)';
  g.beginPath();g.moveTo(o.cx-8,o.cy);g.lineTo(o.cx+8,o.cy);g.moveTo(o.cx,o.cy-8);g.lineTo(o.cx,o.cy+8);g.stroke();
  g.font='600 12px system-ui';g.textAlign='center';
  const text=activePointer?.mode==='orbit'?'ÓRBITA 3D':activePointer?.mode==='roll'?'GIRO SOBRE LA VISTA':activePointer?.mode==='pan'?'ENCUADRE': 'ÓRBITA VIRTUAL';
  const tw=g.measureText(text).width+23;
  g.fillStyle='rgba(12,25,41,.85)';g.beginPath();g.roundRect(o.cx-tw/2,o.cy-o.radius-31,tw,23,6);g.fill();
  g.fillStyle=activePointer?accent:'#bfdbed';g.fillText(text,o.cx,o.cy-o.radius-15);
  g.restore();
}
$('orbitToggle').addEventListener('click',()=>{
  orbitGuideVisible=!orbitGuideVisible;
  $('orbitToggle').classList.toggle('on',orbitGuideVisible);
  $('orbitToggle').setAttribute('aria-pressed',String(orbitGuideVisible));
  $('orbitToggle').textContent=orbitGuideVisible?'Ocultar órbita':'Mostrar órbita';
  draw3d();
});
cv.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.button!==1)return;
  e.preventDefault();
  const q=cursorPos(e),o=orbitGuideMetrics();
  const mode=e.button===1?'pan':pointerZone(e);
  activePointer={id:e.pointerId,mode,lastX:e.clientX,lastY:e.clientY,lastAngle:Math.atan2(q.y-o.cy,q.x-o.cx)};
  cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';
  draw3d();
});
cv.addEventListener('pointermove',e=>{
  if(activePointer && e.pointerId===activePointer.id){
    e.preventDefault();
    const p=activePointer,dx=e.clientX-p.lastX,dy=e.clientY-p.lastY;
    if(p.mode==='orbit'){
      az+=dx*.008;
      el=Math.max(-1.42,Math.min(1.55,el+dy*.007));
    }else if(p.mode==='roll'){
      const q=cursorPos(e),o=orbitGuideMetrics();
      const a=Math.atan2(q.y-o.cy,q.x-o.cx);
      roll=deltaAngle(roll+deltaAngle(a-p.lastAngle));
      p.lastAngle=a;
    }else if(p.mode==='pan'){
      // El objeto acompaña al movimiento del cursor, expresado en los ejes de cámara.
      camTarget=add(sub(camTarget,mul(cam.right,dx/cam.scale)),mul(cam.up,dy/cam.scale));
    }
    p.lastX=e.clientX;p.lastY=e.clientY;
    draw3d();
    return;
  }
  if(e.pointerType==='mouse'){
    let zone=pointerZone(e);
    cv.style.cursor=zone==='roll'?'crosshair':'grab';
    if(hoverZone!==zone){hoverZone=zone;draw3d()}
  }
});
function endOrbitPointer(e){
  if(!activePointer||activePointer.id!==e.pointerId)return;
  activePointer=null;
  hoverZone=pointerZone(e);cv.style.cursor=hoverZone==='roll'?'crosshair':'grab';
  if(cv.hasPointerCapture(e.pointerId))cv.releasePointerCapture(e.pointerId);
  draw3d();
}
cv.addEventListener('pointerup',endOrbitPointer);
cv.addEventListener('pointercancel',endOrbitPointer);
cv.addEventListener('lostpointercapture',e=>{if(activePointer?.id===e.pointerId){activePointer=null;draw3d()}});
cv.addEventListener('pointerleave',()=>{if(!activePointer&&hoverZone){hoverZone='';draw3d()}});
cv.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
cv.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault()});
cv.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.45,Math.min(3.9,zoom*Math.exp(-e.deltaY*.001)));draw3d()},{passive:false});


function initSize(){const rect=cv.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
 cv.width=Math.max(1,Math.round(rect.width*dpr));cv.height=Math.max(1,Math.round(rect.height*dpr));g.setTransform(dpr,0,0,dpr,0,0);return [rect.width,rect.height]}
const k=v(0,0,1);
function initCam(w,h){const cp=add(camTarget,v(600*Math.sin(az)*Math.cos(el),600*Math.cos(az)*Math.cos(el),600*Math.sin(el)));
 const forward=unit(sub(camTarget,cp)),rightBase=unit(cross(k,forward)),upBase=unit(cross(forward,rightBase));
 const right=add(mul(rightBase,Math.cos(roll)),mul(upBase,Math.sin(roll))),up=add(mul(upBase,Math.cos(roll)),mul(rightBase,-Math.sin(roll)));
 cam={pos:cp,forward,right,up,w,h,scale:Math.min(w/590,h/485)*zoom};}
function proj(p){const d=sub(p,camTarget);return {x:cam.w*.5+dot(d,cam.right)*cam.scale,y:cam.h*.53-dot(d,cam.up)*cam.scale,depth:dot(sub(p,cam.pos),cam.forward)}}
function line(a,b,color,width=2,dash=[]){const A=proj(a),B=proj(b);g.save();g.beginPath();g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);g.lineWidth=width;g.strokeStyle=color;g.setLineDash(dash);g.stroke();g.restore()}
function poly(points,fill,stroke,w=1){if(points.length<3)return;g.beginPath();points.forEach((p,i)=>{const q=proj(p);if(i===0)g.moveTo(q.x,q.y);else g.lineTo(q.x,q.y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}}
function pt(p,r,col,stroke='#142238'){const q=proj(p);g.beginPath();g.arc(q.x,q.y,r,0,2*Math.PI);g.fillStyle=col;g.fill();g.lineWidth=1.5;g.strokeStyle=stroke;g.stroke()}
function label(text,p,color='#fff',dx=10,dy=-12){const q=proj(p);g.save();g.font='700 14px system-ui';g.lineWidth=4;g.strokeStyle='#102030';g.strokeText(text,q.x+dx,q.y+dy);g.fillStyle=color;g.fillText(text,q.x+dx,q.y+dy);g.restore()}
const pc=$('projection'),pctx=pc.getContext('2d');
const p1=q=>({x:PR.origenX+q.x,y:PR.lineaTierraY+q.y}),p2=q=>({x:PR.origenX+q.x,y:PR.lineaTierraY-q.z});
function seg2(a,b,col,width=2,dash=[]){pctx.save();pctx.beginPath();pctx.moveTo(a.x,a.y);pctx.lineTo(b.x,b.y);pctx.strokeStyle=col;pctx.lineWidth=width;pctx.setLineDash(dash);pctx.stroke();pctx.restore()}
function label2(text,q,col){pctx.save();pctx.font='bold 12px system-ui';pctx.lineWidth=3;pctx.strokeStyle='#fff';pctx.strokeText(text,q.x+5,q.y-5);pctx.fillStyle=col;pctx.fillText(text,q.x+5,q.y-5);pctx.restore()}
function dot2(q,c='#f3a759'){pctx.save();pctx.beginPath();pctx.arc(q.x,q.y,3,0,2*Math.PI);pctx.fillStyle='#fff';pctx.fill();pctx.strokeStyle=c;pctx.stroke();pctx.restore()}
// MOTOR COMÚN · trazas de rectas sobre PH y PV
// Intersección analítica L(t)=A+t·d con PH (z=0) o PV (y=0).
// 'contained' no es una traza única; 'parallel' no corta de manera finita.
function linePlaneTrace(A,d,coord){
 const b=coord==='PH'?'z':'y',q=A[b],db=d[b],eps=1e-10;
 if(Math.abs(db)<eps)return {kind:Math.abs(q)<eps?'contained':'parallel',at:null,t:null};
 const t=-q/db,at=add(A,mul(d,t));
 return {kind:'point',at,t};
}

// MOTOR COMPARTIDO v2 · Prolongaciones de rectas, trazas, planos y panel de control.
// Solo recibe geometría (objetos, base del plano, proyección/cámara) del adaptador.
function createExtensionController(spec){
 const $=id=>document.getElementById(id);
 const defaults={lines:true,toPH:true,toPV:true,lineMarks:true,extra:0,planePH:true,planePV:true,
                 planeCuts:true,clipQ1:true,planeSize:1,planeOpacity:23,mode:'teach'};
 const options=Object.assign({},defaults,spec.options||{});
 const lines=spec.lines.map(L=>({...L,dir:unit(L.dir)}));
 const plane=spec.plane;
 const eps=1e-8;
 const midpoint=(a,b)=>mul(add(a,b),.5);
 const planePoint=(a,b)=>add(plane.point,add(mul(plane.u,a),mul(plane.v,b)));
 function activeLines(){return lines.filter(L=>spec.opts[L.id] && spec.getStep()>=L.minStep)}
 function trace(L){return {PH:linePlaneTrace(L.origin,L.dir,'PH'),PV:linePlaneTrace(L.origin,L.dir,'PV')}}
 function extensionSegments(L){
   const [lo,hi]=L.range;let min=lo,max=hi;
   if(options.lines){
    const ts=trace(L);
    for(const [which,on] of [['PH',options.toPH],['PV',options.toPV]]){
      if(on&&ts[which].kind==='point'){min=Math.min(min,ts[which].t);max=Math.max(max,ts[which].t)}
    }
    const extra=options.extra/100*(hi-lo);min-=extra;max+=extra;
   }
   const at=t=>add(L.origin,mul(L.dir,t));
   return [[min,lo],[hi,max]].filter(([a,b])=>b-a>eps).map(([a,b])=>[at(a),at(b)]);
 }
 function clipHalfspace(poly,coord){
   if(poly.length<3)return [];
   const out=[];
   for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],p=a[coord],q=b[coord],ina=p>=-eps,inb=q>=-eps;
      if(ina&&inb)out.push(b);
      else if(ina&&!inb)out.push(add(a,mul(sub(b,a),p/(p-q))));
      else if(!ina&&inb){out.push(add(a,mul(sub(b,a),p/(p-q))));out.push(b)}
   }
   return out;
 }
 function planePatch(){
    if(!plane)return [];
    const base=plane.bounds;const f=options.planeSize;
    let a0=base[0]*f,a1=base[1]*f,b0=base[2]*f,b1=base[3]*f;
    const targets=[];
    // Calcula el punto más cercano al centro del parche que pertenece a cada traza.
    const nearest=(coord)=>{
       const cu=plane.u[coord],cv=plane.v[coord],c0=plane.point[coord],den=cu*cu+cv*cv;
       if(den<eps)return null;
       return [-c0*cu/den,-c0*cv/den];
    };
    if(options.planePH){const pt=nearest('z');if(pt)targets.push(pt)}
    if(options.planePV){const pt=nearest('y');if(pt)targets.push(pt)}
    // Prolongación a la línea de tierra: es el encuentro de ambas trazas.
    if(options.planePH&&options.planePV){
      const det=plane.u.y*plane.v.z-plane.v.y*plane.u.z;
      if(Math.abs(det)>eps){
        const aa=(-plane.point.y*plane.v.z+plane.point.z*plane.v.y)/det;
        const bb=(-plane.u.y*plane.point.z+plane.u.z*plane.point.y)/det;
        targets.push([aa,bb]);
      }
    }
    const margin=Math.max(18,Math.min(75,Math.max(Math.abs(base[1]-base[0]),Math.abs(base[3]-base[2]))*.1));
    for(const [a,b] of targets){a0=Math.min(a0,a-margin);a1=Math.max(a1,a+margin);b0=Math.min(b0,b-margin);b1=Math.max(b1,b+margin)}
    let poly=[planePoint(a0,b0),planePoint(a1,b0),planePoint(a1,b1),planePoint(a0,b1)];
    if(options.clipQ1){poly=clipHalfspace(poly,'y');poly=clipHalfspace(poly,'z')}
    return poly;
 }
 function planeCuts(){
   const patch=planePatch();
   function crossSection(axis){
      const found=[];
      if(patch.length<2)return null;
      for(let i=0;i<patch.length;i++){
        const a=patch[i],b=patch[(i+1)%patch.length],pa=a[axis],pb=b[axis];
        if(Math.abs(pa)<eps)found.push(a);
        if(pa*pb<0)found.push(add(a,mul(sub(b,a),pa/(pa-pb))));
      }
      let best=null,dist=eps;
      for(let i=0;i<found.length;i++)for(let j=i+1;j<found.length;j++){
         const d=norm(sub(found[i],found[j]));if(d>dist){best=[found[i],found[j]];dist=d}
      }
      return best;
   }
   return {PH:crossSection('z'),PV:crossSection('y')};
 }
 function draw3d(){
   const api=spec.render3d;
   if(plane && spec.getStep()>=plane.traceStep && spec.opts[plane.layer] && spec.opts[plane.traceLayer] && options.planeCuts){
      const cuts=planeCuts();
      if(cuts.PH){api.line(...cuts.PH,'#53f0bd',4);api.label('α₁',midpoint(...cuts.PH),'#99ffe0',8,-9)}
      if(cuts.PV){api.line(...cuts.PV,'#ca9eff',4);api.label('α₂',midpoint(...cuts.PV),'#ecd2ff',8,-9)}
   }
   if(!options.lines)return;
   for(const L of activeLines()){
     for(const [a,b] of extensionSegments(L))api.line(a,b,L.col,2,[8,7]);
     if(!options.lineMarks)continue;
     for(const [which,mark,col] of [['PH','H','#5bf0bc'],['PV','V','#ff7caa']]){
       if(which==='PH'&&!options.toPH || which==='PV'&&!options.toPV)continue;
       const t=trace(L)[which];if(t.kind!=='point')continue;
       api.point(t.at,5.9,col);api.label(mark+(L.symbol||L.name),t.at,col,8,-13);
     }
   }
 }
 function draw2d(){
   if(!options.lines)return;
   const api=spec.render2d,ctx=(typeof api.ctx==='function'?api.ctx():api.ctx),project=api.project;
   const drawSeg=(a,b,col,w=2.8)=>{
      ctx.save();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.setLineDash([10,7]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore();
   };
   function marker(q,txt,col){
      if(q.x<25||q.x>api.width-25||q.y<25||q.y>api.height-25)return;
      ctx.save();ctx.beginPath();ctx.arc(q.x,q.y,6.4,0,2*Math.PI);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=2.6;ctx.strokeStyle=col;ctx.stroke();
      ctx.font='bold 18px system-ui';ctx.lineWidth=4;ctx.strokeStyle='#fffd';ctx.strokeText(txt,q.x+9,q.y-12);ctx.fillStyle=col;ctx.fillText(txt,q.x+9,q.y-12);ctx.restore();
   }
   for(const L of activeLines()){
      for(const [a,b] of extensionSegments(L)){
        drawSeg(project.PH(a),project.PH(b),L.dark);
        drawSeg(project.PV(a),project.PV(b),L.dark);
      }
      if(!options.lineMarks)continue;
      for(const [which,mark,col] of [['PH','H','#048e73'],['PV','V','#bd4163']]){
        if(which==='PH'&&!options.toPH || which==='PV'&&!options.toPV)continue;
        const t=trace(L)[which];if(t.kind!=='point')continue;
        marker(project.PH(t.at),mark+(L.symbol||L.name),col);
        marker(project.PV(t.at),mark+(L.symbol||L.name),col);
      }
   }
 }
 function traceStatuses(){
    const list=$('traceStatus');if(!list)return;
    list.replaceChildren();
    for(const L of lines){
       const ts=trace(L),card=document.createElement('div');card.className='trace-stat';
       const heading=document.createElement('strong');heading.textContent=L.description||L.name;card.append(heading);
       for(const [which,name] of [['PH','H'],['PV','V']]){
          const val=ts[which],row=document.createElement('div');
          row.textContent=which+': '+(val.kind==='point'?'✓ Traza '+name+' calculada'+(which==='PV'&&val.at.z<0?' (debajo de PH)':''):
                                   val.kind==='parallel'?'— Sin corte: paralela':'∈ Contenida en el plano');
          card.append(row);
       }
       list.append(card);
    }
 }
 const mapping={extLines:'lines',lineToPH:'toPH',lineToPV:'toPV',markLineTraces:'lineMarks',
                planeToPH:'planePH',planeToPV:'planePV',planeCuts:'planeCuts',clipQ1:'clipQ1'};
 function sync(){
   for(const [id,key] of Object.entries(mapping))if($(id))$(id).checked=options[key];
   $('lineExtra').value=options.extra;$('lineExtraOut').textContent=options.extra+' %';
   $('planeSize').value=String(options.planeSize);$('planeOpacity').value=options.planeOpacity;
   $('planeOpacityOut').textContent=options.planeOpacity+' %';
   for(const [id,mode] of [['modeClean','clean'],['modeTeach','teach'],['modeAnalysis','analysis']]){
     $(id).classList.toggle('active-mode',mode===options.mode);$(id).setAttribute('aria-pressed',String(mode===options.mode));
   }
 }
 function markCustom(){options.mode='custom';sync()}
 function mode(which){
   options.mode=which;
   if(which==='clean'){
      Object.assign(options,{lines:false,lineMarks:false,planePH:false,planePV:false,planeCuts:false,
                            extra:0,planeSize:.75,planeOpacity:14});
   }else if(which==='teach'){
      Object.assign(options,{lines:true,toPH:true,toPV:true,lineMarks:true,planePH:true,planePV:true,
                            planeCuts:true,clipQ1:true,extra:0,planeSize:1,planeOpacity:23});
   }else{
      Object.assign(options,{lines:true,toPH:true,toPV:true,lineMarks:true,planePH:true,planePV:true,
                            planeCuts:true,clipQ1:true,extra:50,planeSize:1.5,planeOpacity:30});
   }
   const presets={clean:{alpha:false,trace:false,aux:false,guides:false},
                  teach:{alpha:true,trace:true,aux:true,guides:false},
                  analysis:{alpha:true,trace:true,aux:true,guides:true}};
   for(const [key,value] of Object.entries(presets[which]))if(key in spec.opts)spec.opts[key]=value;
   for(const [key,value] of Object.entries(spec.opts))if($(key))$(key).checked=value;
   spec.showLastStep();sync();spec.redraw();
 }
 function fit(){
   const parts=[...spec.basePoints()];
   if(options.lines)for(const L of activeLines()){
      for(const segment of extensionSegments(L))parts.push(...segment);
      const ts=trace(L);
      if(options.toPH&&ts.PH.kind==='point')parts.push(ts.PH.at);
      if(options.toPV&&ts.PV.kind==='point')parts.push(ts.PV.at);
   }
   if(plane&&spec.opts[plane.layer]&&spec.getStep()>=plane.minStep)parts.push(...planePatch());
   if(parts.length<1)return;
   const lows=['x','y','z'].map(c=>Math.min(...parts.map(p=>p[c]))), highs=['x','y','z'].map(c=>Math.max(...parts.map(p=>p[c])));
   const center=v(...lows.map((num,i)=>(num+highs[i])/2));spec.setTarget(center);
   const rect=spec.canvas.getBoundingClientRect();spec.recalculateCamera(rect.width,rect.height);
   const axes=spec.getCamera(),u=parts.map(p=>dot(sub(p,center),axes.right)),vv=parts.map(p=>dot(sub(p,center),axes.up));
   const width=Math.max(...u)-Math.min(...u),height=Math.max(...vv)-Math.min(...vv);
   const zoom=Math.min(rect.width*.78/Math.max(width,1),rect.height*.72/Math.max(height,1))/spec.baseScale(rect.width,rect.height);
   spec.setZoom(Math.max(.08,Math.min(4,zoom)));spec.redraw3d();
 }
 for(const [id,key] of Object.entries(mapping))$(id).addEventListener('change',e=>{options[key]=e.target.checked;markCustom();spec.redraw()});
 $('lineExtra').addEventListener('input',e=>{options.extra=Number(e.target.value);$('lineExtraOut').textContent=options.extra+' %';markCustom();spec.redraw()});
 $('planeSize').addEventListener('change',e=>{options.planeSize=Number(e.target.value);markCustom();spec.redraw()});
 $('planeOpacity').addEventListener('input',e=>{options.planeOpacity=Number(e.target.value);markCustom();spec.redraw3d()});
 $('modeClean').onclick=()=>mode('clean');$('modeTeach').onclick=()=>mode('teach');$('modeAnalysis').onclick=()=>mode('analysis');
 $('fitTraces').onclick=fit;$('fitTracesBottom').onclick=fit;
 $('extensionLineNames').textContent=lines.map(L=>L.name).join(', ');
 $('extensionPlaneName').textContent=plane?.name||'—';
 traceStatuses();sync();
 for(const L of lines){const ts=trace(L);for(const [which,t] of Object.entries(ts)){
     if(t.kind==='point')console.assert(Math.abs(t.at[which==='PH'?'z':'y'])<1e-6,'Traza de recta correcta');
 }}
 return {options,trace,lines,planePatch,planeCuts,draw3d,draw2d,fit,mode,extensionSegments};
}

// Las trazas se calculan en el plano paralelo a las dos direcciones, no a partir de dibujos aparentes.
const extCtrl=createExtensionController({
 lines:[{id:'h',name:'h',origin:H,dir:hn,range:[0,norm(hd)],col:'#75d7ff',dark:'#147fae',minStep:1},
        {id:'f',name:'f',origin:F,dir:fn,range:[-norm(fd),0],col:'#c3a5ff',dark:'#8056bb',minStep:1}],
 plane:{name:'α',point:P,u:hn,v:fn,bounds:G.parcheAlfa,layer:'alpha',traceLayer:'trace',minStep:4,traceStep:4},
 options:EXERCISE.prolongaciones,opts,getStep:()=>stage,
 showLastStep:()=>{stage=stepsName.length;updateUI()},
 basePoints:()=>[H,onH(1),F,onF(-1),P,onHp(100),onFp(100)],
 canvas:cv,recalculateCamera:(w,h)=>initCam(w,h),getCamera:()=>cam,
 setTarget:p=>{camTarget=p},setZoom:z=>{zoom=z},baseScale:(w,h)=>Math.min(w/590,h/485),
 redraw:()=>drawAll(),redraw3d:()=>draw3d(),
 render3d:{line,point:pt,label},
 render2d:{ctx:()=>pctx,width:PR.ancho,height:PR.alto,project:{PH:p1,PV:p2}}
});
const extension=extCtrl.options;
const n=unit(sub(fn,mul(hn,dot(fn,hn))));
function arcPoint(t,r=59){return add(P,mul(add(mul(hn,Math.cos(t)),mul(n,Math.sin(t))),r))}
function arc3d(){let prev=arcPoint(0);for(let i=1;i<=40;i++){const next=arcPoint(theta*i/40);line(prev,next,'#ffb25b',3.5);prev=next}}
function draw3d(){const [w,h]=initSize();initCam(w,h);g.clearRect(0,0,w,h);
 const xmin=-245,xmax=300,ymax=310,zmax=260;
 const surfaces=[];
 if(opts.ph)surfaces.push({p:[v(xmin,0,0),v(xmax,0,0),v(xmax,ymax,0),v(xmin,ymax,0)],f:'rgba(42,190,154,.14)',s:'rgba(78,208,173,.44)'});
 if(opts.pv)surfaces.push({p:[v(xmin,0,0),v(xmax,0,0),v(xmax,0,zmax),v(xmin,0,zmax)],f:'rgba(168,133,255,.14)',s:'rgba(187,163,251,.43)'});
 if(stage>=4&&opts.alpha)surfaces.push({p:extCtrl.planePatch(),f:`rgba(83,195,247,${extension.planeOpacity/100})`,s:'rgba(102,211,251,.68)'});
 surfaces.sort((a,b)=>{const av=t=>mul(t.p.reduce((s,p)=>add(s,p),v(0,0,0)),1/Math.max(1,t.p.length));return proj(av(b)).depth-proj(av(a)).depth});
 for(const S of surfaces)poly(S.p,S.f,S.s,1.25);
 if(opts.ph)for(let x=-200;x<=300;x+=50)line(v(x,0,0),v(x,ymax,0),'rgba(88,205,170,.12)',.8);
 if(opts.pv)for(let z=50;z<=250;z+=50)line(v(xmin,0,z),v(xmax,0,z),'rgba(191,159,252,.13)',.8);
 if(opts.ph||opts.pv){line(v(xmin,0,0),v(xmax,0,0),'#c7d7e8',1.7);label('LT',v(xmin+5,0,0),'#d3e6f8',0,18)}
 if(stage>=1&&opts.h){line(onH(0),onH(1),'#75d7ff',3.7);label('h',onH(.66),'#9aeaff')}
 if(stage>=1&&opts.f){line(onF(-1),onF(0),'#c3a5ff',3.7);label('f',onF(-.68),'#dfcaff')}
 if(stage>=2&&opts.aux){line(onHp(-120),onHp(115),'#ffd15e',2.3,[8,7]);label('h′',onHp(110),'#ffe1a0')}
 if(stage>=3&&opts.aux){line(onFp(-120),onFp(115),'#ffd15e',2.3,[8,7]);label('f′',onFp(110),'#ffe1a0')}
 if(stage>=5&&opts.angle){line(P,arcPoint(0,95),'#ffb25b',2.8);line(P,arcPoint(theta,95),'#ffb25b',2.8);arc3d();label('θ ≈ '+thetaDeg.toFixed(1)+'°',arcPoint(theta*.53,70),'#ffd68e',10,-14)}
 if(stage>=2){pt(P,5.8,'#fff');label('P',P,'#fff',9,-11)}
 if(opts.guides&&stage>=2){for(const q of [P,onHp(90),onFp(90)]){line(q,v(q.x,q.y,0),'rgba(110,227,184,.55)',1,[5,6]);line(q,v(q.x,0,q.z),'rgba(198,157,255,.5)',1,[5,6])}}
 extCtrl.draw3d();if(pauProjectedLayers)pauProjectedLayers.render();drawOrbitGuide(w,h);
}
function drawProjection(){pctx.clearRect(0,0,PR.ancho,PR.alto);
 if(showOriginal&&sourceImage.complete&&sourceImage.naturalWidth)pctx.drawImage(sourceImage,0,0,PR.ancho,PR.alto);
 else{pctx.fillStyle='#fff';pctx.fillRect(0,0,PR.ancho,PR.alto);seg2({x:116,y:186},{x:451,y:186},'#999');}
 if(!showSolution)return;
 const length=95;
 if(stage>=2&&opts.aux){seg2(p1(onHp(-length)),p1(onHp(length)),'#dc9a2f',2,[7,4]);seg2(p2(onHp(-length)),p2(onHp(length)),'#dc9a2f',2,[7,4]);label2('h′₁',p1(onHp(length)),'#b46f19');label2('h′₂',p2(onHp(length)),'#b46f19')}
 if(stage>=3&&opts.aux){seg2(p1(onFp(-length)),p1(onFp(length)),'#d59338',2,[7,4]);seg2(p2(onFp(-length)),p2(onFp(length)),'#d59338',2,[7,4]);label2('f′₁',p1(onFp(length)),'#b46f19');label2('f′₂',p2(onFp(length)),'#b46f19')}
 if(stage>=2){dot2(p1(P));dot2(p2(P));label2('P₁',p1(P),'#b46f19');label2('P₂',p2(P),'#b46f19')}
 if(stage>=5&&opts.angle){pctx.save();pctx.fillStyle='#be6a13';pctx.font='bold 14px system-ui';pctx.fillText('θ ≈ '+thetaDeg.toFixed(1)+'° (VG espacial)',340,320);pctx.restore()}
 extCtrl.draw2d();
}
function drawAll(){draw3d();drawProjection()}
sourceImage.onload=drawProjection;
window.addEventListener('resize',drawAll);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(draw3d).observe(cv);
$('anglecheck').textContent='✓ Ángulo menor entre direcciones: ≈ '+thetaDeg.toFixed(1)+'°';
console.assert(Math.abs(hd.z)<1e-9&&Math.abs(fd.y)<1e-9,'h debe ser horizontal y f frontal');
console.assert(Math.abs(dot(planeNormal,hn))<1e-10&&Math.abs(dot(planeNormal,fn))<1e-10,'Plano auxiliar contiene las dos direcciones');
drawAll();

function pauProjectionGeometry(){
  const points=[{name:'H',p:onH(0),type:'datos',step:1},{name:'F',p:onF(0),type:'datos',step:1}];
  const segments=[];
  if(opts.h)segments.push({a:onH(0),b:onH(1),type:'datos',step:1});
  if(opts.f)segments.push({a:onF(-1),b:onF(0),type:'datos',step:1});
  if(opts.aux){points.push({name:'P',p:P,type:'auxiliares',step:2});
    segments.push({a:onHp(-120),b:onHp(115),type:'auxiliares',step:2});
    segments.push({a:onFp(-120),b:onFp(115),type:'auxiliares',step:3});
  }
  if(opts.angle){segments.push({a:P,b:arcPoint(0,95),type:'solucion',step:5},{a:P,b:arcPoint(theta,95),type:'solucion',step:5});
    for(let i=1;i<=40;i++)segments.push({a:arcPoint(theta*(i-1)/40),b:arcPoint(theta*i/40),type:'solucion',step:5});
  }
  return {points,segments};
}


// PAU_PROYECCIONES_3D_EXTENSION_V2: inicialización tardía del módulo compartido.
function pauLoadProjectionLayer(){
  if(!PAU_PROJ_ADAPTER_URL){console.warn('No hay URL del adaptador para proyecciones PH/PV');return;}
  const script=document.createElement('script');
  script.src=new URL('../componentes/proyecciones3d.js',PAU_PROJ_ADAPTER_URL).href;
  script.onload=()=>{try{
    pauProjectedLayers=window.PAUProyecciones3D.create({
      getGeometry:pauProjectionGeometry,getStage:()=>stage,
      visiblePlane:plane=>plane==='PH'?opts.ph:opts.pv,
      draw:{line:line,point:pt,label},redraw:draw3d
    });
    draw3d();
  }catch(err){console.error('Error al cargar proyecciones PH/PV:',err);}};
  script.onerror=()=>console.error('No se encontró proyecciones3d.js');
  document.body.appendChild(script);
}
pauLoadProjectionLayer();
