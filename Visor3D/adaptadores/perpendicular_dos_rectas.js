'use strict';
// PAU_PROYECCIONES_3D_EXTENSION_V2: proyecciones configurables sobre PH/PV.
const PAU_PROJ_ADAPTER_URL=document.currentScript?.src||'';
let pauProjectedLayers=null;

const ORIGINAL=document.getElementById('exercise-image').textContent.trim();
const sourceImage=new Image();sourceImage.src=ORIGINAL;
const $=id=>document.getElementById(id);
// MOTOR COMÚN · matemáticas de la escena (primer cuadrante: +Y delante del PV, +Z encima del PH)
const v=(x,y,z)=>({x,y,z});
const add=(a,b)=>v(a.x+b.x,a.y+b.y,a.z+b.z),sub=(a,b)=>v(a.x-b.x,a.y-b.y,a.z-b.z),mul=(a,k)=>v(a.x*k,a.y*k,a.z*k),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x),norm=a=>Math.hypot(a.x,a.y,a.z),unit=a=>mul(a,1/norm(a));

// Conversión diédrica en el primer cuadrante (píxeles de la captura):
// X = x_img - 674; Y = y_planta - 480 (alejamiento hacia observador);
// Z = 480 - y_alzado (cota positiva). Línea de tierra: z = y = 0.
const G=EXERCISE.geometria,PR=EXERCISE.proyeccion;
const imgOrigin=v(PR.origenX,PR.lineaTierraY,0);
const P=v(...G.P);
const H=v(...G.H),hd=v(...G.direccionH); // h₂ horizontal; h₁ de (353,638) a (586,717)
const R=v(...G.R),rd=v(...G.direccionR); // r desde su traza horizontal a extremo superior (en alzado)
const hn=unit(hd),rn=unit(rd);
const sn=unit(cross(hd,rd)); // normal al plano auxiliar alfa; vector director de la recta solución s
const dotH=dot(sn,hn),dotR=dot(sn,rn);
// Plano α por P con dos vectores directores paralelos a h y r; normal sn.
const planeEquation=q=>dot(sn,sub(q,P));
// Trazas α₁ en PH, α₂ en PV. Definidas algebraicamente a partir de la ecuación del plano.
function tr1(x){return v(x,P.y+(-sn.x*(x-P.x)+sn.z*P.z)/sn.y,0)}
function tr2(x){return v(x,0,P.z+(-sn.x*(x-P.x)+sn.y*P.y)/sn.z)}
const xLT=(sn.y*P.y+sn.z*P.z+sn.x*P.x)/sn.x; // intersección de trazas con LT (comprobación)
const xLTreal=P.x+(sn.y*P.y+sn.z*P.z)/sn.x; // n·(x,0,0)=n·P
const interLT=v(xLTreal,0,0);
const onS=t=>add(P,mul(sn,t)),onHp=t=>add(P,mul(hn,t)),onRp=t=>add(P,mul(rn,t));
const h0=add(H,mul(hn,G.tramoH[0])),h1=add(H,mul(hn,G.tramoH[1]));
const r0=R,r1=add(R,mul(rd,G.factorFinR));
const s0=onS(G.tramoS[0]),s1=onS(G.tramoS[1]);
// Plano visible mediante un pequeño paralelogramo que se mantiene principalmente en el primer cuadrante.
function planePoint(a,b){return add(P,add(mul(hn,a),mul(rn,b)))}
const alphaQuad=[planePoint(G.parcheAlfa[0],G.parcheAlfa[2]),planePoint(G.parcheAlfa[1],G.parcheAlfa[2]),planePoint(G.parcheAlfa[1],G.parcheAlfa[3]),planePoint(G.parcheAlfa[0],G.parcheAlfa[3])];
let opts=Object.fromEntries(Object.entries(EXERCISE.capas).map(([k,c])=>[k,c.visible]));
let stage=EXERCISE.pasos.length,showSolution=false,showOriginal=true;
const stepsName=EXERCISE.pasos.map(p=>p.titulo);
const desc=EXERCISE.pasos.map(p=>p.explicacion);
for(let i=0;i<stepsName.length;i++){const b=document.createElement('button');b.className='step';b.innerHTML=`<span>0${i+1}</span><strong>${stepsName[i]}</strong>`;b.onclick=()=>{stage=i+1;updateUI();drawAll()};$('steps').appendChild(b)}
function updateUI(){[...$('steps').children].forEach((b,i)=>{b.classList.toggle('active',i+1===stage);b.setAttribute('aria-pressed',String(i+1===stage))});$('explain').innerHTML=desc[stage-1]};updateUI();
for(const [key,layer] of Object.entries(EXERCISE.capas)){
 const input=$(key);
 if(input){input.checked=layer.visible;const label=input.closest('label');if(label)label.lastChild.textContent=layer.nombre;}
}
for(const key of Object.keys(opts)){$(key).addEventListener('change',e=>{opts[key]=e.target.checked;drawAll()})}
$('toggleSolution').onclick=()=>{showSolution=!showSolution;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';$('toggleSolution').classList.toggle('on',showSolution);drawProjection()};
$('toggleOriginal').onclick=()=>{showOriginal=!showOriginal;$('toggleOriginal').textContent=showOriginal?'Ocultar enunciado':'Mostrar enunciado';$('toggleOriginal').classList.toggle('on',showOriginal);drawProjection()};
$('expand').onclick=()=>{let el=$('sourceframe');if(document.fullscreenElement)document.exitFullscreen();else el.requestFullscreen?.()};
// Azimut 0: desde delante del PV (Y positivo); elevación 0: alzado; elevación 90º: planta.
const CAMERA=EXERCISE.camara;
let az=CAMERA.azimut,el=CAMERA.elevacion,roll=0,zoom=1,camTarget=v(...CAMERA.centro),cam;
const ORBIT_CENTER_X=CAMERA.orbitaX,ORBIT_CENTER_Y=CAMERA.orbitaY;
const setView=(a,e,z=1)=>{az=a;el=e;roll=0;zoom=z;camTarget=v(...CAMERA.centro);drawAll()};
$('persp').onclick=()=>setView(CAMERA.azimut,CAMERA.elevacion);$('top').onclick=()=>setView(0,Math.PI/2-.0001,1.13);$('front').onclick=()=>setView(0,.0001,1.13);
// Los perfiles miran exactamente a lo largo del eje X (proyeccion ortografica lateral).
$('rightProfile').onclick=()=>setView(Math.PI/2,0,1.05);
$('leftProfile').onclick=()=>setView(-Math.PI/2,0,1.05);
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


function initSize(){let rect=cv.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(rect.width*dpr));cv.height=Math.max(1,Math.round(rect.height*dpr));g.setTransform(dpr,0,0,dpr,0,0);return [rect.width,rect.height]}
const k=v(0,0,1);
function initCam(w,h){let cp=add(camTarget,v(950*Math.sin(az)*Math.cos(el),950*Math.cos(az)*Math.cos(el),950*Math.sin(el))),f=unit(sub(camTarget,cp)),rightBase=unit(cross(k,f)),upBase=unit(cross(f,rightBase)),right=add(mul(rightBase,Math.cos(roll)),mul(upBase,Math.sin(roll))),up=add(mul(upBase,Math.cos(roll)),mul(rightBase,-Math.sin(roll)));cam={pos:cp,forward:f,right,up,w,h,scale:Math.min(w/1000,h/750)*zoom}}
function proj(p){let d=sub(p,camTarget);return {x:cam.w*.5+dot(d,cam.right)*cam.scale,y:cam.h*.53-dot(d,cam.up)*cam.scale,depth:dot(sub(p,cam.pos),cam.forward)}}
function line(a,b,color,width=2,dash=[]){let A=proj(a),B=proj(b);g.save();g.beginPath();g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.restore()}
function poly(points,fill,stroke,w=1){g.beginPath();points.forEach((p,i)=>{let q=proj(p);if(i===0)g.moveTo(q.x,q.y);else g.lineTo(q.x,q.y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}}
function pt(p,r,fill,stroke='#102034'){let q=proj(p);g.beginPath();g.arc(q.x,q.y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=1.4;g.stroke()}
function label(txt,p,color='#fff',dx=10,dy=-12){let q=proj(p);g.font='700 14px system-ui';g.lineWidth=4;g.strokeStyle='#0c1b2ddf';g.strokeText(txt,q.x+dx,q.y+dy);g.fillStyle=color;g.fillText(txt,q.x+dx,q.y+dy)}

// ---------------------- Motor común de prolongaciones v2 ----------------------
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
   // Las trazas pertenecen al plano matemático, no al parche dibujado.
   // Si no se han comunicado los límites de PH/PV, conservamos el
   // comportamiento previo para otros ejercicios aún no adaptados.
   if(!spec.getProjectionBounds){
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
   if(!plane)return {PH:null,PV:null};
   const n=cross(plane.u,plane.v),constant=dot(n,plane.point);
   const bounds=spec.getProjectionBounds();
   function cut(which){
     // En PH: n.x*x+n.y*y=constant. En PV: n.x*x+n.z*z=constant.
     const a=n.x,b=which==='PH'?n.y:n.z;
     if(Math.abs(a)<eps&&Math.abs(b)<eps)return null;
     const x0=bounds.xMin,x1=bounds.xMax;
     const t0=which==='PH'?bounds.yMin:bounds.zMin;
     const t1=which==='PH'?bounds.yMax:bounds.zMax;
     const make=(x,t)=>which==='PH'?v(x,t,0):v(x,0,t);
     const points=[];
     const addCandidate=(x,t)=>{
       if(x<x0-eps||x>x1+eps||t<t0-eps||t>t1+eps)return;
       const q=make(Math.max(x0,Math.min(x1,x)),Math.max(t0,Math.min(t1,t)));
       if(!points.some(p=>norm(sub(p,q))<1e-5))points.push(q);
     };
     if(Math.abs(b)>eps){
       addCandidate(x0,(constant-a*x0)/b);
       addCandidate(x1,(constant-a*x1)/b);
     }
     if(Math.abs(a)>eps){
       addCandidate((constant-b*t0)/a,t0);
       addCandidate((constant-b*t1)/a,t1);
     }
     let result=null,largest=eps;
     for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
       const d=norm(sub(points[i],points[j]));
       if(d>largest){largest=d;result=[points[i],points[j]]}
     }
     return result;
   }
   return {PH:cut('PH'),PV:cut('PV')};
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

const displayedLines=[
 {id:'h',name:'h',origin:H,dir:hn,range:G.tramoH,col:'#7cdaff',dark:'#147fae',minStep:1},
 {id:'r',name:'r',origin:R,dir:rd,range:[0,norm(rd)*G.factorFinR],col:'#c7a8ff',dark:'#8056bb',minStep:1},
 {id:'s',name:'s',origin:P,dir:sn,range:G.tramoS,col:'#ffb25b',dark:'#d46b19',minStep:5}
];
const extCtrl=createExtensionController({
 lines:displayedLines,options:EXERCISE.prolongaciones,opts,
 getProjectionBounds:()=>({
   xMin:sceneXMin(),xMax:510,
   yMin:0,yMax:560,
   zMin:extension.clipQ1?0:-sceneBelowLT(),zMax:500
 }),
 plane:{name:'α',point:P,u:hn,v:rn,bounds:G.parcheAlfa,layer:'alpha',traceLayer:'trace',minStep:4,traceStep:4},
 getStep:()=>stage,showLastStep:()=>{stage=stepsName.length;updateUI()},
 basePoints:()=>[h0,h1,r0,r1,P,...(stage>=5&&opts.s?[s0,s1]:[])],
 canvas:cv,recalculateCamera:(w,h)=>initCam(w,h),getCamera:()=>cam,
 setTarget:p=>{camTarget=p},setZoom:z=>{zoom=z},baseScale:(w,h)=>Math.min(w/1000,h/750),
 redraw:()=>drawAll(),redraw3d:()=>draw3d(),
 render3d:{line,point:pt,label},
 render2d:{ctx:()=>pctx,width:PR.ancho,height:PR.alto,project:{
  PH:q=>({x:PR.origenX+q.x,y:PR.lineaTierraY+q.y}),
  PV:q=>({x:PR.origenX+q.x,y:PR.lineaTierraY-q.z})}}
});
const extension=extCtrl.options;
function getAlphaPatch(){return extCtrl.planePatch()}
function drawExtensions3d(){extCtrl.draw3d()}
function drawExtensionsProjection(){extCtrl.draw2d()}
function sceneXMin(){return extension.lines&&extension.toPV&&opts.h&&extension.mode!=='clean'?-885:-540}
function sceneBelowLT(){return extension.lines&&extension.toPV&&opts.r?90:0}
// ---------------------- fin del componente compartido ----------------------

function draw3d(){let [w,h]=initSize();initCam(w,h);g.clearRect(0,0,w,h);
const surfaces=[];
if(opts.ph)surfaces.push({p:[v(sceneXMin(),0,0),v(510,0,0),v(510,560,0),v(sceneXMin(),560,0)],fill:'rgba(42,190,154,.13)',stroke:'rgba(78,208,173,.42)'});
if(opts.pv)surfaces.push({p:[v(sceneXMin(),0,-sceneBelowLT()),v(510,0,-sceneBelowLT()),v(510,0,500),v(sceneXMin(),0,500)],fill:'rgba(168,133,255,.14)',stroke:'rgba(187,163,251,.43)'});
if(stage>=4&&opts.alpha)surfaces.push({p:getAlphaPatch(),fill:`rgba(83,195,247,${extension.planeOpacity/100})`,stroke:'rgba(102,211,251,.68)'});
surfaces.sort((a,b)=>{const avg=t=>mul(t.p.reduce((s,p)=>add(s,p),v(0,0,0)),1/t.p.length);return proj(avg(b)).depth-proj(avg(a)).depth});
surfaces.forEach(s=>poly(s.p,s.fill,s.stroke,1.35));
if(opts.ph){for(let x=Math.ceil(sceneXMin()/100)*100;x<=500;x+=100)line(v(x,0,0),v(x,560,0),'rgba(88,205,170,.13)',.8);for(let y=0;y<=550;y+=100)line(v(sceneXMin(),y,0),v(510,y,0),'rgba(88,205,170,.13)',.8)}
if(opts.pv){for(let x=Math.ceil(sceneXMin()/100)*100;x<=500;x+=100)line(v(x,0,-sceneBelowLT()),v(x,0,500),'rgba(191,159,252,.13)',.8);for(let z=-Math.floor(sceneBelowLT()/100)*100;z<=500;z+=100)line(v(sceneXMin(),0,z),v(510,0,z),'rgba(191,159,252,.13)',.8)}
line(v(sceneXMin(),0,0),v(510,0,0),'#d0ddea',1.8);label('LT',v(-505,0,0),'#dae5f0',-7,19);
if(opts.ph)label('PH',v(-460,430,0),'#56f0bc');if(opts.pv)label('PV',v(405,0,415),'#c6abff');
if(opts.h){line(h0,h1,'#7cdaff',3.6);label('h',add(H,mul(hn,30)),'#a3eaff',0,-14)}
if(opts.r){line(r0,r1,'#bfa0ff',3.6);label('r',add(R,mul(rd,.70)),'#d3beff',10,-8)}
if(stage>=2&&opts.aux){line(onHp(-245),onHp(255),'#fde48a',2,[8,6]);label('h′',onHp(-215),'#ffe898',-12,-9)}
if(stage>=3&&opts.aux){line(onRp(-255),onRp(220),'#e8d391',2,[8,6]);label('r′',onRp(175),'#fff0b7',10,-10)}
if(stage>=4&&opts.trace&&!extension.planeCuts){line(tr1(-111.94),tr1(410),'#53f0bd',2.8);line(tr2(-495),tr2(-112),'#cf9dff',2.8);label('α₁',tr1(260),'#80ffd8',4,18);label('α₂',tr2(-355),'#e1baff',7,-6)}
if(stage>=4&&opts.alpha)label('α',planePoint(155,80),'#a8e9ff');
if(opts.guides){let all=[P,H,add(H,hd),R,add(R,rd)];if(stage>=5&&opts.s)all.push(onS(-175),onS(135));for(let q of all){if(q.z!==0)line(q,v(q.x,q.y,0),'rgba(92,214,179,.49)',1,[5,6]);if(q.y!==0)line(q,v(q.x,0,q.z),'rgba(201,172,255,.50)',1,[5,6])}}
if(stage>=5&&opts.s){line(s0,s1,'#ffb25b',4.6);label('s ⟂ h, r',onS(150),'#ffd094',11,-13)}
pt(P,6.2,'#ffffff');label('P',P,'#fff',12,-12);
if(stage>=5&&opts.s)pt(P,5.6,'#fff4d4');
drawExtensions3d();
if(pauProjectedLayers)pauProjectedLayers.render();drawOrbitGuide(w,h);
}
const pc=$('projection'),pctx=pc.getContext('2d');const W=PR.ancho,HIMG=PR.alto;
const p1=q=>({x:PR.origenX+q.x,y:PR.lineaTierraY+q.y}),p2=q=>({x:PR.origenX+q.x,y:PR.lineaTierraY-q.z});
function seg(A,B,c,w=3,dash=[]){pctx.save();pctx.beginPath();pctx.moveTo(A.x,A.y);pctx.lineTo(B.x,B.y);pctx.strokeStyle=c;pctx.lineWidth=w;pctx.setLineDash(dash);pctx.stroke();pctx.restore()}
function txt(s,x,y,c,sz=21){pctx.save();pctx.font=`bold ${sz}px system-ui`;pctx.lineJoin='round';pctx.lineWidth=5;pctx.strokeStyle='#ffffffeb';pctx.strokeText(s,x,y);pctx.fillStyle=c;pctx.fillText(s,x,y);pctx.restore()}
function circle(q,c,r=6){pctx.beginPath();pctx.arc(q.x,q.y,r,0,2*Math.PI);pctx.fillStyle='white';pctx.fill();pctx.strokeStyle=c;pctx.lineWidth=3;pctx.stroke()}
function rightAngle(q,dir1,dir2,size,color){let a=unit(v(dir1.x,dir1.y,0)),b=unit(v(dir2.x,dir2.y,0));let x=q.x,y=q.y;seg({x:x+a.x*size,y:y+a.y*size},{x:x+(a.x+b.x)*size,y:y+(a.y+b.y)*size},color,2);seg({x:x+(a.x+b.x)*size,y:y+(a.y+b.y)*size},{x:x+b.x*size,y:y+b.y*size},color,2)}
function drawProjection(){pctx.clearRect(0,0,W,HIMG);if(showOriginal&&sourceImage.complete&&sourceImage.naturalWidth){pctx.drawImage(sourceImage,0,0,W,HIMG)}else{pctx.fillStyle='#fff';pctx.fillRect(0,0,W,HIMG);seg({x:173,y:480},{x:1205,y:480},'#aaa',2);seg(p1(H),p1(add(H,hd)),'#75d7ff',3);seg(p2(H),p2(add(H,hd)),'#75d7ff',3);seg(p1(R),p1(add(R,rd)),'#ad89f3',3);seg(p2(R),p2(add(R,rd)),'#ad89f3',3);circle(p1(P),'#456');circle(p2(P),'#456')}
if(!showSolution)return;
if(stage>=2&&opts.aux){seg(p1(onHp(-255)),p1(onHp(235)),'#d9a128',2.5,[12,7]);seg(p2(onHp(-255)),p2(onHp(235)),'#d9a128',2.5,[12,7]);txt('h′₁',p1(onHp(220)).x+5,p1(onHp(220)).y+20,'#ac7b12',18);txt('h′₂',p2(onHp(220)).x+5,p2(onHp(220)).y+20,'#ac7b12',18)}
if(stage>=3&&opts.aux){seg(p1(onRp(-255)),p1(onRp(240)),'#b78a18',2.5,[9,7]);seg(p2(onRp(-255)),p2(onRp(240)),'#b78a18',2.5,[9,7]);txt('r′₁',p1(onRp(210)).x+8,p1(onRp(210)).y-10,'#ad7e14',18);txt('r′₂',p2(onRp(200)).x+10,p2(onRp(200)).y-10,'#ad7e14',18)}
if(stage>=4&&opts.trace){seg(p1(tr1(-375)),p1(tr1(390)),'#079c7b',3.1,[12,6]);seg(p2(tr2(-455)),p2(interLT),'#8055c9',3.1,[12,6]);txt('α₁',p1(tr1(270)).x+5,p1(tr1(270)).y-14,'#088c70',23);txt('α₂',p2(tr2(-385)).x-18,p2(tr2(-385)).y-15,'#7951b5',23)}
if(stage>=5&&opts.s){seg(p1(s0),p1(s1),'#ed7920',4.3);seg(p2(s0),p2(s1),'#ed7920',4.3);txt('s₁',p1(onS(-195)).x-37,p1(onS(-195)).y+6,'#cc5d0a',23);txt('s₂',p2(onS(148)).x+13,p2(onS(148)).y-12,'#cc5d0a',23)}
if(stage>=6&&opts.s){const pc1=p1(P),pcc=p2(P);circle(pc1,'#ed7920',6.5);circle(pcc,'#ed7920',6.5);rightAngle(pc1,{x:hn.x,y:hn.y},{x:sn.x,y:sn.y},16,'#b45118');}
if(opts.guides&&stage>=5&&opts.s){const v1=onS(140),v2=onS(-210);for(const point of [v1,v2])seg(p1(point),p2(point),'#6a91b4',1.8,[7,7])}
drawExtensionsProjection();
}
function drawAll(){draw3d();drawProjection()}
sourceImage.onload=drawProjection;
window.addEventListener('resize',drawAll);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>draw3d()).observe(cv);
// Valores en grados, para verificación independiente.
const angle1=Math.acos(Math.max(-1,Math.min(1,Math.abs(dotH))))*180/Math.PI;
const angle2=Math.acos(Math.max(-1,Math.min(1,Math.abs(dotR))))*180/Math.PI;
$('anglecheck').textContent=`✓ Ángulos entre direcciones: s–h = ${angle1.toFixed(2)}° · s–r = ${angle2.toFixed(2)}°`;
console.assert(Math.abs(dotH)<1e-12&&Math.abs(dotR)<1e-12,'La dirección de s debe ser perpendicular a ambas rectas');
console.assert(Math.abs(planeEquation(onHp(100)))<1e-8&&Math.abs(planeEquation(onRp(100)))<1e-8,'Plano α pasa por P y tiene las direcciones h y r');
console.assert(Math.abs(planeEquation(tr1(120)))<1e-8&&Math.abs(planeEquation(tr2(-215)))<1e-8,'Las trazas deben pertenecer a α');
console.assert(Math.abs(tr1(xLTreal).y)<1e-7&&Math.abs(tr2(xLTreal).z)<1e-7,'Trazas se unen en línea de tierra');
drawAll();
function pauProjectionGeometry(){
  const points=[{name:'P',p:P,type:'datos',step:1}];
  const segments=[];
  if(opts.h)segments.push({a:h0,b:h1,type:'datos',step:1});
  if(opts.r)segments.push({a:r0,b:r1,type:'datos',step:1});
  if(opts.aux){
    segments.push({a:onHp(-245),b:onHp(255),type:'auxiliares',step:2});
    segments.push({a:onRp(-255),b:onRp(220),type:'auxiliares',step:3});
  }
  if(opts.trace){segments.push({a:tr1(-111.94),b:tr1(410),type:'auxiliares',step:4});segments.push({a:tr2(-495),b:tr2(-112),type:'auxiliares',step:4});}
  if(opts.s)segments.push({a:s0,b:s1,type:'solucion',step:5});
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
