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

const G=EXERCISE.geometria, PR=EXERCISE.proyeccion;

// Se reconstruye r con una misma abscisa para sus dos proyecciones.
const O=v(...G.centro),Z=v(0,0,1),Y=v(0,1,0);
const V=add(O,mul(Z,G.altura*G.radio/(G.radio-G.superior)));
const mix=(p,q,t)=>add(p,mul(sub(q,p),t));
const value=([[x,y],[X1,Y1]],a)=>y+(Y1-y)*(a-x)/(X1-x);
const atX=x=>v(x,value(G.planta,x),value(G.alzado,x));
const R=atX(G.alzado[0][0]),T=atX(G.alzado[1][0]),dir=sub(T,R);
const onLine=t=>mix(R,T,t);
// La horizontal por V y VA dan la misma dirección de traza horizontal.
const exit=G.altura/dir.z,J=onLine(exit),P=onLine(V.z/dir.z),K=mix(V,J,V.z/(V.z-J.z));
const u=unit(sub(P,V)),w=sub(R,O),b=dot(w,u);
const delta=Math.sqrt(b*b-dot(w,w)+G.radio**2);
const [foot,F]=[-b-delta,-b+delta].map(t=>add(R,mul(u,t)));
const lidPoint=p=>mix(p,V,G.altura/V.z);
const section=[foot,F,lidPoint(F),lidPoint(foot)];
// Inserta las dos generatrices exactas en la malla usada para la oclusión.
const angles=Array.from({length:144},(_,i)=>i*Math.PI/72);
for(const p of [foot,F])angles.push((Math.atan2(p.y-O.y,p.x-O.x)+2*Math.PI)%(2*Math.PI));
const base=angles.sort((a,b)=>a-b).map(t=>add(O,v(G.radio*Math.cos(t),G.radio*Math.sin(t),0)));
const lid=base.map(lidPoint),vertices=[...base,...lid],N=base.length;
const faces=[base.slice().reverse(),lid,...base.map((p,i)=>[p,base[(i+1)%N],lid[(i+1)%N],lid[i]])].map(ps=>{
 const n=unit(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])));
 return {ps,n,h:dot(n,ps[0])};
});
const edges=[base,lid].flatMap(ps=>ps.map((p,i)=>[p,ps[(i+1)%N]]));
const interval=eye=>window.PAUIntervaloConvexo(faces,R,T,eye);
const entry=(foot.y-R.y)/(foot.y-O.y)*V.z/dir.z,I=onLine(entry);
let alternate=false,frame=0,timer=null,turn=0,probe=false;
const plane={name:'α · V y r',point:J,u,v:unit(cross(cross(u,dir),u)),bounds:[-155,136,-96,110],layer:'alpha',traceLayer:'trace',minStep:3,traceStep:3};
function configure(){
 plane.u=alternate?unit(sub(K,R)):u;
}
configure();
const mint='#56e3bf',gray='#bad2e8';
const blue='#75d7ff',purple='#c3a5ff',orange='#ffb25b';
let opts=Object.fromEntries(Object.entries(EXERCISE.capas).map(([k,c])=>[k,c.visible]));
let stage=1,showSolution=false,showOriginal=true;

const stepsName=EXERCISE.pasos.map(p=>p.titulo);
const buttons=stepsName.map((_,i)=>{
 const btn=document.createElement('button');btn.className='step';
 btn.onclick=()=>{stop();select(i+1)};
 $('steps').appendChild(btn);
 return btn;
});
function stop(){
 clearTimeout(timer);timer=null;
 cancelAnimationFrame(frame);frame=0;
 const play=$('playSteps');if(play)play.textContent='Reproducir';

 $('travel').textContent='Recorrer r';
}
function select(n){
 stage=n;
 showSolution=n>1;

 probe=false;turn=0;
 updateUI();drawAll();
}
function updateUI(){

 const steps=alternate?EXERCISE.alternativo:EXERCISE.pasos;
 $('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';
 $('toggleSolution').classList.toggle('on',showSolution);

 $('subtitle').textContent=alternate?'Traza mediante VA':'Horizontal por V';
 $('anglecheck').textContent=stage===5?'BA oculto en planta y alzado':'Recta frontal · bases horizontales';
 buttons.forEach((b,i)=>{
   b.innerHTML='<span>0'+(i+1)+'</span><strong>'+steps[i].titulo+'</strong>';
   b.classList.toggle('active',i+1===stage);
   b.setAttribute('aria-pressed',String(i+1===stage));
 });
 for(const id of ['change','verticalMethod']){
   const active=(id==='verticalMethod')===alternate;
   $(id).classList.toggle('on',active);
   $(id).setAttribute('aria-pressed',String(active));
   $(id).style.boxShadow=active?'inset 0 -3px #ffd26b':'';
 }

 $('explain').textContent=steps[stage-1].explicacion;
}
function method(value){
 alternate=value;stop();configure();select(stage);
}
$('change').onclick=()=>method(false);
$('verticalMethod').onclick=()=>method(true);
updateUI();
for(const [key,layer] of Object.entries(EXERCISE.capas)){
 const input=$(key);if(!input)continue;
 input.checked=layer.visible;const label=input.closest('label');if(label)label.lastChild.textContent=layer.nombre;
 input.addEventListener('change',e=>{opts[key]=e.target.checked;drawAll()});
}

$('toggleSolution').onclick=()=>{stop();select(showSolution?1:5)};
$('trace').addEventListener('change',()=>{
 if(opts.trace){
   if(!opts.alpha)$('alpha').click();
   if(!$('planeCuts').checked)$('planeCuts').click();
 }
});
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

$('reset').onclick=()=>{stop();select(1);$('persp').click()};
const cv=$('view3d'),g=cv.getContext('2d');

$('sectionView').onclick=()=>{
 stop();select(Math.max(stage,3));
 const n=unit(cross(plane.v,plane.u));setView(Math.atan2(n.x,n.y),Math.asin(n.z),1.25);
};
$('turn').oninput=e=>{
 const x=+e.target.value/1000;
 stop();if(stage!==5)select(5);
 probe=true;turn=x;drawAll();
};
$('travel').onclick=()=>{
 const pause=!!frame;
 stop();
 if(pause){$('travel').textContent='Continuar';return}
 if(stage!==5)select(5);
 probe=true;
 const start=performance.now(),from=turn>=1?0:turn;
 $('travel').textContent='Pausar';
 function tick(now){
   turn=Math.min(1,from+Math.max(0,now-start)/9000);
   drawAll();
   if(turn===1)stop();else frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
};
const quick=$('sheetQuick');
quick.onclick=()=>{
 const box=document.querySelector('[data-lam=show]');
 if(box){box.click();if(box.checked)setView(CAMERA.azimut,CAMERA.elevacion,.72);}
};
document.addEventListener('change',e=>{
 if(e.target.matches('[data-lam=show]')){
   quick.classList.toggle('on',e.target.checked);
   quick.setAttribute('aria-pressed',String(e.target.checked));
 }
});
const play=document.createElement('button');
play.className='btn';play.textContent='Reproducir';play.id='playSteps';
document.querySelector('.step-dock-top').appendChild(play);

play.onclick=()=>{
 if(timer||frame){stop();return}
 if(stage===5)select(1);
 play.textContent='Pausar';
 function advance(){

   select(stage+1);
   if(stage===5)stop();else timer=setTimeout(advance,5600);
 }
 timer=setTimeout(advance,4500);
};
$('opacity').oninput=$('hiddenMode').onchange=()=>draw3d();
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
 cam={pos:cp,forward,right,up,w,h,scale:Math.min(w/450,h/335)*zoom};}
function proj(p){const d=sub(p,camTarget);return {x:cam.w*.5+dot(d,cam.right)*cam.scale,y:cam.h*.53-dot(d,cam.up)*cam.scale,depth:dot(sub(p,cam.pos),cam.forward)}}
function line(a,b,color,width=2,dash=[]){const A=proj(a),B=proj(b);g.save();g.beginPath();g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);g.lineWidth=width;g.strokeStyle=color;g.setLineDash(dash);g.stroke();g.restore()}
function poly(points,fill,stroke,w=1){if(points.length<3)return;g.beginPath();points.forEach((p,i)=>{const q=proj(p);if(i===0)g.moveTo(q.x,q.y);else g.lineTo(q.x,q.y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}}
function pt(p,r,col,stroke='#142238'){const q=proj(p);g.beginPath();g.arc(q.x,q.y,r,0,2*Math.PI);g.fillStyle=col;g.fill();g.lineWidth=1.5;g.strokeStyle=stroke;g.stroke()}
function label(text,p,color='#fff',dx=10,dy=-12){if(!opts.labels)return;const q=proj(p);g.save();g.font='700 14px system-ui';g.lineWidth=4;g.strokeStyle='#102030';g.strokeText(text,q.x+dx,q.y+dy);g.fillStyle=color;g.fillText(text,q.x+dx,q.y+dy);g.restore()}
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


const extCtrl=createExtensionController({

 lines:[{id:'r',name:'r',origin:R,dir,range:[0,norm(dir)],col:blue,dark:'#147fae',minStep:1}],
 plane,
 getProjectionBounds:()=>({xMin:-PR.origenX,xMax:PR.ancho-PR.origenX,yMin:0,yMax:PR.alto-PR.lineaTierraY,zMin:0,zMax:PR.lineaTierraY}),
 options:EXERCISE.prolongaciones,opts,getStep:()=>stage,
 showLastStep:()=>{stop();select(5)},
 basePoints:()=>[R,T,...vertices,...section],
 canvas:cv,recalculateCamera:(w,h)=>initCam(w,h),getCamera:()=>cam,
 setTarget:p=>{camTarget=p},setZoom:z=>{zoom=z},baseScale:(w,h)=>Math.min(w/450,h/335),
 redraw:()=>drawAll(),redraw3d:()=>draw3d(),
 render3d:{line,point:pt,label},
 render2d:{ctx:()=>pctx,width:PR.ancho,height:PR.alto,project:{PH:p1,PV:p2}}
});
const extension=extCtrl.options;

const ring=(ps,fn)=>ps.forEach((p,i)=>fn(p,ps[(i+1)%ps.length]));
function spans(eye,draw){
 const range=interval(eye);
 if(!range)return draw(R,T,false);
 const [lo,hi]=range;
 if(lo>0)draw(R,onLine(lo),false);
 draw(onLine(lo),onLine(hi),true);
 if(hi<1)draw(onLine(hi),T,false);
}
// En un sólido convexo una arista es vista si alguna cara adyacente mira al observador.
function visible(a,b,eye){
 return faces.some(f=>f.ps.includes(a)&&f.ps.includes(b)&&dot(f.n,eye)>1e-7);
}
function surface(eye){
 const opacity=+$('opacity').value/100;
 const mode=$('hiddenMode').value;
 const sorted=faces.slice().sort((a,b)=>dot(a.n,eye)-dot(b.n,eye));
 for(const f of sorted){
   if(dot(f.n,eye)<=0)continue;
   const shade=dot(f.n,unit(v(-1,1,2)));
   poly(f.ps,'rgba(78,'+Math.round(147+47*shade)+',215,'+opacity+')',null);
 }
 for(const [a,b] of edges){
   const seen=visible(a,b,eye);
   if(seen||mode!=='hide')line(a,b,seen?'#ccedf9':'#89a4c2',seen?2.1:1.3,seen||mode==='all'?[]:[5,5]);
 }
 for(let i=0;i<N;i++){
   const front=j=>dot(faces[2+j].n,eye)>0;
   if(front(i)!==front((i+N-1)%N))line(base[i],lid[i],'#ccedf9',2);
 }
}
function draw3d(){
 const [width,height]=initSize();initCam(width,height);g.clearRect(0,0,width,height);
 const x=-PR.origenX,X=x+PR.ancho,Y=PR.alto-PR.lineaTierraY,Z=PR.lineaTierraY;
 const sheet=document.querySelector('[data-lam=show]')?.checked;
 const lt=v(x,0,0),rt=v(X,0,0);
 if(opts.ph)poly([lt,rt,v(X,Y,0),v(x,Y,0)],'rgba(42,190,154,.12)','#449881');
 if(opts.pv)poly([lt,rt,v(X,0,Z),v(x,0,Z)],'rgba(168,133,255,.12)','#907cc1');
 if(opts.ph||opts.pv){line(lt,rt,'#ccdcee',1.5);label('LT',lt)}
 if(!sheet){
   if(opts.ph)for(let i=-200;i<X;i+=50)line(v(i,0,0),v(i,Y,0),'#58ccaa29',1);
   if(opts.pv)for(let j=50;j<Z;j+=50)line(v(x,0,j),v(X,0,j),'#b88ef929',1);
 }

 $('turn').value=Math.round(turn*1000);

 const eye=mul(cam.forward,-1);
 $('alphaOut').textContent=$('opacity').value+' %';
 const inside=turn>entry&&turn<exit;
 const hidden=opts.solid&&interval(eye);
 const behind=hidden&&turn>hidden[0]&&turn<hidden[1];
 $('turnOut').textContent=probe?(inside?'Interior · oculto':behind?'Exterior · detrás':'Exterior · visto'):'Explorar';
 if(opts.alpha&&stage>=3)poly(extCtrl.planePatch(),'rgba(180,141,255,'+extension.planeOpacity/100+')',purple);
 if(opts.solid)surface(eye);
 if(opts.aux&&stage>=2){
   line(O,V,gray,1,[6,4]);label('V',V);
   for(const p of [base[0],base.find(p=>p.x<O.x-G.radio+.001)])line(lidPoint(p),V,gray,1.3,[5,4]);
   label('H',R,mint);
   if(stage>=3){
     const q=alternate?K:P;
     line(V,q,mint,2);label(alternate?'K':'P',q,mint);
     if(!alternate)line(T,P,blue,1.6,[5,3]);
     line(R,F,mint,2);label('s',mix(R,foot,.5),mint);
     poly(section,'rgba(128,89,222,.32)',purple,2);
     for(const p of [foot,F]){
       line(lidPoint(p),V,purple,1.5,[5,3]);label(p===foot?'G':'F',p,purple,0,18);
     }
   }
 }
 if(opts.r){
   if(!opts.solid||stage<5)line(R,T,blue,3.2);
   else spans(eye,(a,b,back)=>{
     const mode=$('hiddenMode').value;
     if(back&&mode==='hide')return;
     line(a,b,back?orange:blue,3.4,back&&mode==='dash'?[7,6]:[]);
   });
   label('r',onLine(.08),blue);
 }
 if(opts.cuts&&stage>=2){
   [I,J].forEach((p,i)=>{
     if(!i&&stage<4)return;
     pt(p,5,orange);label('BA'[i],p,orange,i?8:-15,-10);
     if(opts.guides){
       if(opts.ph)line(p,v(p.x,p.y,0),mint,1,[4,4]);
       if(opts.pv)line(p,v(p.x,0,p.z),purple,1,[4,4]);
     }
   });
 }
 if(probe)pt(onLine(turn),6,inside?orange:'#fff');
 extCtrl.draw3d();pauProjectedLayers?.render();drawOrbitGuide(width,height);
}
function drawProjection(){
 pctx.setTransform(pc.width/PR.ancho,0,0,pc.height/PR.alto,0,0);
 pctx.fillStyle='white';pctx.fillRect(0,0,PR.ancho,PR.alto);
 if(showOriginal&&sourceImage.naturalWidth)pctx.drawImage(sourceImage,0,0,PR.ancho,PR.alto);
 if(!showSolution)return;
 const red='#bd3328',green='#007567',cyan='#106da2';
 const mark=(text,p,color,dx=0,dy=0)=>label2(text,{x:p.x+dx,y:p.y+dy},color);
 if(!showOriginal){
   seg2({x:80,y:PR.lineaTierraY},{x:410,y:PR.lineaTierraY},'#333',1);

   for(const [a,b] of edges)for(const f of [p1,p2])seg2(f(a),f(b),'#333',1.4);
   for(const i of [0,base.findIndex(p=>p.x<O.x-G.radio+.001)])seg2(p2(base[i]),p2(lid[i]),'#333',1.4);
 }
 if(stage>=2&&opts.r){
   for(const [f,eye] of [[p1,Z],[p2,Y]]){
     if(stage<5)seg2(f(R),f(T),cyan,1.25);
     else spans(eye,(a,b,back)=>seg2(f(a),f(b),red,back?1.7:2.1,back?[5,4]:[]));
   }
 }
 if(stage>=2&&opts.aux){
   for(const i of [0,base.findIndex(p=>p.x<O.x-G.radio+.001)])seg2(p2(lid[i]),p2(V),green,1,[4,3]);
   for(const f of [p1,p2]){
     mark(f===p1?'V₁':'V₂',f(V),green);mark(f===p1?'H₁':'H₂',f(R),green,-22);
   }
   if(stage>=3){
     const q=alternate?K:P;
     if(!alternate)seg2(p2(T),p2(P),cyan,1);
     for(const f of [p1,p2]){
       seg2(f(V),f(q),green,1.3);
       mark((alternate?'K':'P')+(f===p1?'₁':'₂'),f(q),green,0,f===p1?21:0);
     }
     seg2(p1(q),p2(q),green,.8,[3,4]);
     seg2(p1(R),p1(add(F,mul(u,48))),green,1.4);
     mark('s₁',p1(add(F,mul(u,22))),green,0,18);
     for(const p of [foot,F]){
       seg2(p1(p),p2(p),cyan,.85,[3,4]);
       for(const f of [p1,p2]){
         seg2(f(p),f(V),green,p===foot?1.5:1,p===foot?[]:[4,3]);
         mark((p===foot?'G':'F')+(f===p1?'₁':'₂'),f(p),green,p===foot?-21:0,f===p1?17:0);
       }
     }
   }
 }
 if(stage>=2&&opts.cuts)[I,J].forEach((p,i)=>{
     if(!i&&stage<4)return;
   if(stage<5||opts.guides)seg2(p1(p),p2(p),cyan,1,[4,4]);
   for(const f of [p1,p2]){
     dot2(f(p),red);
     mark('BA'[i]+(f===p1?'₁':'₂'),f(p),red,i?0:-14,f===p1?19:(i?-4:20));
   }
 });
 if(probe)for(const f of [p1,p2])dot2(f(onLine(turn)),'#da8900');
 extCtrl.draw2d();
}
function drawAll(){draw3d();drawProjection()}
sourceImage.onload=drawProjection;
window.addEventListener('resize',drawAll);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(draw3d).observe(cv);
drawAll();
function pauProjectionGeometry(){
 const points=[],segments=[];
 function group(ps,names,type,step){
   ps.forEach((p,i)=>{
     if(names[i])points.push({p,name:names[i],type,step});
     if(i)segments.push({a:ps[i-1],b:p,type,step});
   });
 }


 if(opts.solid){
   for(const pair of edges)group(pair,[],'datos',1);
   for(const i of [0,base.findIndex(p=>p.x<O.x-G.radio+.001)])segments.push({a:base[i],b:lid[i],planes:['PV'],type:'datos',step:1});
 }
 if(opts.aux)group([foot,V,F], 'GVF','auxiliares',3);
 if(opts.r){
   if(stage<5)group([R,T],[],'datos',1);
   else {group([R,I],[],'datos',1);group([J,T],[],'datos',1)}
 }
 if(opts.cuts){
   group([I],'B','solucion',4);group([J],'A','solucion',2);
   segments.push({a:I,b:J,type:'solucion',step:5,hiddenPH:true,hiddenPV:true});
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
