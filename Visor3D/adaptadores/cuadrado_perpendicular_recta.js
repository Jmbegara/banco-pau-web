'use strict';
// PAU_OPACIDAD_SUPERFICIES_V1
var pauOpacityCtrl=null;
function pauSurfaceOpacity(id,original){return pauOpacityCtrl?.get(id) ?? original;}
function pauSurfaceAlpha(id,original,relative=1,fallback=original){const pct=pauSurfaceOpacity(id,fallback);const initial=original/100,p=pct/100;const blend=p<=initial?relative:relative+(1-relative)*(p-initial)/Math.max(1e-6,1-initial);return +(p*blend).toFixed(5);}

// PAU_PROYECCIONES_3D_EXTENSION_V2: proyecciones configurables sobre PH/PV.
const PAU_PROJ_ADAPTER_URL=document.currentScript?.src||'';
let pauProjectedLayers=null;

const ORIGINAL=document.getElementById('exercise-image').textContent.trim();
const sourceImage=new Image();sourceImage.src=ORIGINAL;
const $=id=>document.getElementById(id);
// MOTOR COMÚN · matemáticas de la escena (primer cuadrante: +Y delante del PV, +Z encima del PH)
const v=(x,y,z)=>({x,y,z});
const add=(a,b)=>v(a.x+b.x,a.y+b.y,a.z+b.z),sub=(a,b)=>v(a.x-b.x,a.y-b.y,a.z-b.z),mul=(a,k)=>v(a.x*k,a.y*k,a.z*k),dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x),norm=a=>Math.hypot(a.x,a.y,a.z),unit=a=>mul(a,1/norm(a));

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

// Correspondencia exacta con la captura: origen X=749 px, LT Y=491 px,
// P1=(749,676) y P2=(749,381), de donde P=(0,185,110).
// Un avance de 209 px en las dos proyecciones de r implica dr=(209,-121,-209).
const G=EXERCISE.geometria,PR=EXERCISE.proyeccion;
const P=v(...G.P),rdir=v(...G.direccionR),n=unit(rdir),k=v(0,0,1);
const U=unit(sub(k,mul(n,dot(k,n)))); // dirección del plano α perpendicular a su traza horizontal, hacia cotas positivas
const h=P.z/U.z;
const M=sub(P,mul(U,h)); // pie desde P a α∩PH
const E=unit(v(-n.y,n.x,0)); // dirección de la traza horizontal de α
const A=sub(M,mul(E,h)),B=add(M,mul(E,h)),C=add(B,mul(U,2*h)),D=add(A,mul(U,2*h));
const vertices=[A,B,C,D],names=['A','B','C','D'];
const LTfrom=v(-385,0,0),LTto=v(410,0,0);
const H1=sub(M,mul(E,370)),H2=add(M,mul(E,370));
// Recta α2=α∩PV (y=0): despejar z de n·(X-P)=0.
const onVT=x=>v(x,0,P.z-(n.x*(x-P.x)+n.y*(0-P.y))/n.z);
const T1=onVT(-260),T2=onVT(155);
const opts=Object.fromEntries(Object.entries(EXERCISE.capas).map(([k,c])=>[k,c.visible]));
let step=EXERCISE.pasos.length,showSolution=false,showOriginal=true;
const descriptions=EXERCISE.pasos.map(p=>p.explicacion);
const stepsName=EXERCISE.pasos.map(p=>p.titulo);
for(let i=1;i<=stepsName.length;i++){const b=document.createElement('button');b.className='step';b.innerHTML='<span class="num">0'+i+'</span><strong>'+stepsName[i-1]+'</strong>';b.addEventListener('click',()=>{step=i;updateStepUI();drawAll()});$('steps').appendChild(b)}
function updateStepUI(){[...$('steps').children].forEach((b,i)=>{b.classList.toggle('active',i+1===step);b.setAttribute('aria-pressed',String(i+1===step))});$('explain').innerHTML=descriptions[step-1]}
updateStepUI();
for(const [key,layer] of Object.entries(EXERCISE.capas)){
 const input=$(key);
 if(input){input.checked=layer.visible;const label=input.closest('label');if(label)label.lastChild.textContent=layer.nombre;}
}
Object.keys(opts).forEach(key=>$(key).addEventListener('change',e=>{opts[key]=e.target.checked;drawAll()}));
$('toggleSolution').onclick=()=>{showSolution=!showSolution;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';$('toggleSolution').classList.toggle('on',showSolution);drawProjection()};
$('toggleOriginal').onclick=()=>{showOriginal=!showOriginal;$('toggleOriginal').textContent=showOriginal?'Ocultar fondo':'Mostrar fondo';$('toggleOriginal').classList.toggle('on',!showOriginal);drawProjection()};
$('expand').onclick=()=>{const elem=$('sourceframe');if(document.fullscreenElement)document.exitFullscreen();else if(elem.requestFullscreen)elem.requestFullscreen()};
const CAMERA=EXERCISE.camara;
let az=CAMERA.azimut,el=CAMERA.elevacion,roll=0,zoom=1,camTarget=v(...CAMERA.centro),cam=undefined;
const ORBIT_CENTER_X=CAMERA.orbitaX,ORBIT_CENTER_Y=CAMERA.orbitaY;
function setView(a,e,z=1){az=a;el=e;roll=0;zoom=z;camTarget=v(...CAMERA.centro);drawAll()}
$('persp').onclick=()=>setView(CAMERA.azimut,CAMERA.elevacion);
$('top').onclick=()=>setView(0,Math.PI/2-.001);
$('front').onclick=()=>setView(0,.001);
// Los perfiles miran exactamente a lo largo del eje X (proyeccion ortografica lateral).
$('rightProfile').onclick=()=>setView(Math.PI/2,0,1.05);
$('leftProfile').onclick=()=>setView(-Math.PI/2,0,1.05);
$('reset').onclick=()=>{step=stepsName.length;updateStepUI();setView(CAMERA.azimut,CAMERA.elevacion)};
const cv=$('view3d'),g=cv.getContext('2d'),pvc=$('projection'),pctx=pvc.getContext('2d');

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


function init3dSize(){const rect=cv.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(rect.width*dpr));cv.height=Math.max(1,Math.round(rect.height*dpr));g.setTransform(dpr,0,0,dpr,0,0);return [rect.width,rect.height]}
function sceneCam(w,hh){const cp=add(camTarget,v(900*Math.sin(az)*Math.cos(el),900*Math.cos(az)*Math.cos(el),900*Math.sin(el)));const forward=unit(sub(camTarget,cp)),rightBase=unit(cross(k,forward)),upBase=unit(cross(forward,rightBase)),right=add(mul(rightBase,Math.cos(roll)),mul(upBase,Math.sin(roll))),up=add(mul(upBase,Math.cos(roll)),mul(rightBase,-Math.sin(roll)));cam={pos:cp,f:forward,right,up,scale:Math.min(w/840,hh/620)*zoom,w,hh};}
function proj(q){const d=sub(q,camTarget);return {x:cam.w*.52+dot(d,cam.right)*cam.scale,y:cam.hh*.56-dot(d,cam.up)*cam.scale,depth:dot(sub(q,cam.pos),cam.f)}}
function poly(points,fill,stroke,width=1){g.beginPath();points.forEach((p,i)=>{const q=proj(p);if(i===0)g.moveTo(q.x,q.y);else g.lineTo(q.x,q.y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}}
function line(a,b,color,width=1.5,dash=[]){const p=proj(a),q=proj(b);g.save();g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.restore()}
function circle(p,r,fill,stroke='#102039'){const q=proj(p);g.beginPath();g.arc(q.x,q.y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=1.3;g.stroke()}
function label(txt,p,color='#eef6ff',dx=10,dy=-9){const q=proj(p);g.font='600 14px system-ui, sans-serif';g.lineWidth=4;g.strokeStyle='#101b2be0';g.strokeText(txt,q.x+dx,q.y+dy);g.fillStyle=color;g.fillText(txt,q.x+dx,q.y+dy)}
// Componente compartido v2: prolongación de r y extensión del plano α.
const displayedLines=[{id:'recta',name:'r',symbol:'ᵣ',description:'Recta r',origin:P,dir:rdir,
  range:[-1.18*norm(rdir),.80*norm(rdir)],col:'#67d7ff',dark:'#147fae',minStep:1}];
const extCtrl=createExtensionController({
 lines:displayedLines,options:EXERCISE.prolongaciones,opts,
 plane:{name:'α',point:M,u:E,v:U,bounds:[-1.35*h,1.35*h,0,2.45*h],layer:'alpha',traceLayer:'trace',minStep:2,traceStep:3},
 getStep:()=>step,showLastStep:()=>{step=stepsName.length;updateStepUI()},
 basePoints:()=>[P,...vertices,add(P,mul(rdir,-1.18)),add(P,mul(rdir,.80))],
 canvas:cv,recalculateCamera:(w,hh)=>sceneCam(w,hh),getCamera:()=>cam,
 setTarget:p=>{camTarget=p},setZoom:z=>{zoom=z},baseScale:(w,hh)=>Math.min(w/840,hh/620),
 redraw:()=>drawAll(),redraw3d:()=>draw3d(),render3d:{line,point:circle,label},
 render2d:{width:PR.ancho,height:PR.alto,get ctx(){return pctx},project:{
 PH:q=>({x:PR.origenX+q.x,y:PR.lineaTierraY+q.y}),
 PV:q=>({x:PR.origenX+q.x,y:PR.lineaTierraY-q.z})}}
});
const extension=extCtrl.options;
function showStage(){return step>=1}
function draw3d(){const [w,hh]=init3dSize();sceneCam(w,hh);g.clearRect(0,0,w,hh);
 // Suelo y plano vertical, ordenados por distancia de su centro para la transparencia.
 const shapes=[];
 if(opts.ph)shapes.push({p:[v(-390,0,0),v(420,0,0),v(420,490,0),v(-390,490,0)],fill:'rgba(63,191,163,.11)',stroke:'rgba(78,201,168,.42)'});
 if(opts.pv)shapes.push({p:[v(-390,0,0),v(420,0,0),v(420,0,355),v(-390,0,355)],fill:'rgba(164,136,255,.12)',stroke:'rgba(183,161,254,.37)'});
 if(step>=2&&opts.alpha){const patch=extCtrl.planePatch();if(patch.length>=3)shapes.push({p:patch,fill:`rgba(77,190,249,${extension.planeOpacity/100})`,stroke:'rgba(94,207,255,.52)'})}
 if(step>=5){shapes.push({p:vertices,fill:`rgba(255,176,90,${pauSurfaceAlpha('square',36)})`,stroke:'rgba(255,190,111,.75)',square:true})}
 shapes.sort((a,b)=>{const middle=q=>mul(q.p.reduce((sum,x)=>add(sum,x),v(0,0,0)),1/q.p.length);return proj(middle(b)).depth-proj(middle(a)).depth});
 for(const s of shapes){poly(s.p,s.fill,s.stroke,s.square?2.5:1.2)}
 // Rejilla de PH y PV, tenue para interpretar los planos.
 if(opts.ph){for(let x=-350;x<=400;x+=100)line(v(x,0,0),v(x,490,0),'rgba(106,209,177,.13)',.75);for(let y=0;y<=490;y+=100)line(v(-390,y,0),v(420,y,0),'rgba(106,209,177,.13)',.75)}
 if(opts.pv){for(let x=-350;x<=400;x+=100)line(v(x,0,0),v(x,0,355),'rgba(183,161,255,.13)',.75);for(let z=0;z<=350;z+=100)line(v(-390,0,z),v(420,0,z),'rgba(183,161,255,.13)',.75)}
 line(LTfrom,LTto,'rgba(222,232,243,.88)',1.65);label('LT',v(-350,0,0),'#d7e0ed',-11,19);
 if(opts.ph)label('PH',v(-340,380,0),'#4ce1b7',0,0);
 if(opts.pv)label('PV',v(335,0,310),'#baa2ff',0,0);
 if(opts.recta){line(add(P,mul(rdir,-1.18)),add(P,mul(rdir,.80)),'#67d7ff',3);label('r',add(P,mul(rdir,-.97)),'#80e2ff',9,-3)}
 if(step>=2&&opts.alpha)label('α',add(M,add(mul(E,-.90*h),mul(U,1.76*h))),'#9addff',-13,0);
 if(step>=3&&opts.trace&&!extension.planeCuts){line(H1,H2,'#50eac1',3);label('α₁ = AB',add(M,mul(E,-1.2*h)),'#70f4d3',-9,13);line(T1,T2,'#c6a9ff',2.5);label('α₂',onVT(-150),'#d7c2ff',-8,-9)}
 if(opts.guides&&step>=6){for(let i=0;i<4;i++){const a=vertices[i];line(a,v(a.x,a.y,0),'rgba(91,225,189,.64)',1.25,[6,5]);line(a,v(a.x,0,a.z),'rgba(190,163,255,.74)',1.25,[6,5]);circle(v(a.x,a.y,0),3.5,'#6ce5bf');circle(v(a.x,0,a.z),3.5,'#c8b5ff')}}
 if(step>=4){line(M,P,'#ffefae',2.7,[8,4]);circle(M,5.1,'#f9e7aa');label('M',M,'#fff0bb',7,-12);if(step>=5){line(A,B,'#ffca7d',3.3);line(B,C,'#ffca7d',2.5);line(C,D,'#ffca7d',2.5);line(D,A,'#ffca7d',2.5);for(let i=0;i<4;i++){circle(vertices[i],5.4,'#ffb86d');label(names[i],vertices[i],'#ffd6a2',9,-9)}}}
 circle(P,6.1,'#ffffff');label('P',P,'#ffffff',9,-12);
 // Pictograma simple de ejes coordinados (y positivo va hacia delante del PV).
 const o=v(-336,430,0);line(o,add(o,v(45,0,0)),'#f1a7a7',2);line(o,add(o,v(0,45,0)),'#91d0f8',2);line(o,add(o,v(0,0,45)),'#d9e59d',2);
 extCtrl.draw3d();
 if(pauProjectedLayers)pauProjectedLayers.render();drawOrbitGuide(w,hh);
 }
function drawProjection(){pctx.clearRect(0,0,PR.ancho,PR.alto);if(showOriginal&&sourceImage.complete&&sourceImage.naturalWidth)pctx.drawImage(sourceImage,0,0,1449,955);else{pctx.fillStyle='#fff';pctx.fillRect(0,0,1449,955);pctx.strokeStyle='#777';pctx.lineWidth=2;pctx.beginPath();pctx.moveTo(212,491);pctx.lineTo(1135,491);pctx.stroke()}
 if(!showSolution)return;
 const p1=q=>({x:749+q.x,y:491+q.y}),p2=q=>({x:749+q.x,y:491-q.z});
 function seg(a,b,col,width=3,dash=[]){pctx.save();pctx.strokeStyle=col;pctx.lineWidth=width;pctx.setLineDash(dash);pctx.beginPath();pctx.moveTo(a.x,a.y);pctx.lineTo(b.x,b.y);pctx.stroke();pctx.restore()}
 function marker(q,text,col,dx=12,dy=-11){pctx.fillStyle='#fff';pctx.beginPath();pctx.arc(q.x,q.y,6.3,0,Math.PI*2);pctx.fill();pctx.strokeStyle=col;pctx.lineWidth=3;pctx.stroke();pctx.font='bold 20px system-ui,sans-serif';pctx.lineWidth=4;pctx.strokeStyle='#ffffffdd';pctx.strokeText(text,q.x+dx,q.y+dy);pctx.fillStyle=col;pctx.fillText(text,q.x+dx,q.y+dy)}
 if(step>=3){const t1=p1(H1),t2=p1(H2);seg(t1,t2,'#059e78',3.1,[13,7]);const v1=p2(onVT(-245)),v2=p2(onVT(175));seg(v1,v2,'#8c5cd5',3.1,[13,7]);pctx.fillStyle='#067e68';pctx.font='bold 22px system-ui,sans-serif';pctx.fillText('α₁',p1(add(M,mul(E,-1.34*h))).x-15,p1(add(M,mul(E,-1.34*h))).y+12);pctx.fillStyle='#8959cb';pctx.fillText('α₂',v1.x+14,v1.y-10)}
 if(step>=4){seg(p1(P),p1(M),'#e4ac19',3,[8,5]);seg(p2(P),p2(M),'#e4ac19',3,[8,5]);marker(p1(M),'M₁','#9b740e',-37,-12);marker(p2(M),'M₂','#9b740e',-37,-15)}
 if(step>=5){const px=vertices.map(p1),pz=vertices.map(p2);pctx.save();pctx.fillStyle='rgba(255,164,69,.13)';pctx.strokeStyle='#e86e21';pctx.lineWidth=4;for(const list of [px,pz]){pctx.beginPath();list.forEach((q,i)=>i?pctx.lineTo(q.x,q.y):pctx.moveTo(q.x,q.y));pctx.closePath();pctx.fill();pctx.stroke()}pctx.restore();vertices.forEach((pt,i)=>{const off1=[[-23,-6],[16,18],[13,15],[-21,-12]][i];const off2=[[-26,-12],[10,-11],[14,-10],[-24,-12]][i];marker(p1(pt),names[i]+'₁','#bc5213',...off1);marker(p2(pt),names[i]+'₂','#bc5213',...off2)})}
 if(step>=6&&opts.guides){vertices.forEach(pt=>seg(p2(pt),p1(pt),'#4380be',1.4,[6,7]))}
 extCtrl.draw2d();
 }
function drawAll(){draw3d();drawProjection()}
sourceImage.onload=drawProjection;
window.addEventListener('resize',drawAll);
if(typeof ResizeObserver!=='undefined'){new ResizeObserver(()=>draw3d()).observe(cv)}
drawAll();
// Comprobaciones geométricas que se pueden consultar en la consola.
const near=(a,b,t=1e-7)=>Math.abs(a-b)<t;
console.assert(near(dot(n,sub(A,P)),0)&&near(dot(n,sub(D,P)),0),'Los vértices deben pertenecer al plano α');
console.assert(near(A.z,0)&&near(B.z,0),'AB debe pertenecer a PH');
console.assert(near(norm(sub(A,B)),norm(sub(B,C))),'Todos los lados deben ser iguales');
console.assert(near(dot(sub(B,A),sub(C,B)),0),'AB y BC deben ser perpendiculares');
console.assert(near(norm(sub(P,mul(add(add(A,B),add(C,D)),.25))),0),'P debe ser el centro del cuadrado');
function pauProjectionGeometry(){
  const points=[{name:'P',p:P,type:'datos',step:1}];
  if(opts.alpha)points.push({name:'M',p:M,type:'auxiliares',step:4});
  if(opts.recta){/* r es un dato; P es su punto dado. */}
  for(let i=0;i<4;i++)points.push({name:names[i],p:vertices[i],type:'solucion',step:5});
  const segments=[];
  if(opts.recta)segments.push({a:add(P,mul(rdir,-1.18)),b:add(P,mul(rdir,.8)),type:'datos',step:1});
  if(opts.trace){segments.push({a:H1,b:H2,type:'auxiliares',step:3});segments.push({a:T1,b:T2,type:'auxiliares',step:3});}
  if(opts.alpha)segments.push({a:P,b:M,type:'auxiliares',step:4});
  for(let i=0;i<4;i++)segments.push({a:vertices[i],b:vertices[(i+1)%4],type:'solucion',step:5});
  return {points,segments};
}


// PAU_PROYECCIONES_3D_EXTENSION_V2: inicialización tardía del módulo compartido.
function pauLoadProjectionLayer(){
  if(!PAU_PROJ_ADAPTER_URL){console.warn('No hay URL del adaptador para proyecciones PH/PV');return;}
  const script=document.createElement('script');
  script.src=new URL('../componentes/proyecciones3d.js',PAU_PROJ_ADAPTER_URL).href;
  script.onload=()=>{try{
    pauProjectedLayers=window.PAUProyecciones3D.create({
      getGeometry:pauProjectionGeometry,getStage:()=>step,
      visiblePlane:plane=>plane==='PH'?opts.ph:opts.pv,
      draw:{line:line,point:circle,label},redraw:draw3d
    });
    draw3d();
  }catch(err){console.error('Error al cargar proyecciones PH/PV:',err);}};
  script.onerror=()=>console.error('No se encontró proyecciones3d.js');
  document.body.appendChild(script);
}
pauLoadProjectionLayer();

// PAU_OPACIDAD_SUPERFICIES_V1 - Modulo de opacidad compartido, carga opcional.
(function(){
 const adapterURL=document.currentScript?.src;
 if(!adapterURL){console.warn('Opacidad: no se encuentra la URL del adaptador');return;}
 const script=document.createElement('script');
 script.src=new URL('../componentes/opacidad_superficies.js',adapterURL).href;
 script.onload=()=>{
   try{
     pauOpacityCtrl=window.PAUOpacidadSuperficies.create({
       items:[{id:'square',label:'Cuadrado ABCD',value:36}],
       note:'La transparencia del plano α se regula por separado en la pestaña Prolongaciones.',
       onChange:(id,value)=>{draw3d();}
     });
     draw3d();
   }catch(err){console.error('Opacidad: fallo al iniciar el control',err);}
 };
 script.onerror=()=>console.warn('No se ha podido cargar el modulo opcional de opacidad de superficies');
 document.body.appendChild(script);
})();
