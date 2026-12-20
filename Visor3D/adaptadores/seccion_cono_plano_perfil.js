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

const G=EXERCISE.geometria,PR=EXERCISE.proyeccion,CAMERA=EXERCISE.camara;
const ctr=v(...G.centroBase),R=G.radio,H=G.altura,d=G.planoX,apex=add(ctr,v(0,0,H));
const zMax=H*(1-d/R),baseHalf=Math.sqrt(R*R-d*d);
const sectionY=z=>Math.sqrt(Math.max(0,(R*(1-z/H))**2-d*d));
let sliceZ=G.nivelIntermedio;
function pointOnSection(y,z){return v(d,ctr.y+y,z)}
function fivePoints(){const half=sectionY(sliceZ);return [
  {name:'T',point:pointOnSection(0,zMax),atStep:5},
  {name:'A',point:pointOnSection(-half,sliceZ),atStep:3},
  {name:'B',point:pointOnSection(half,sliceZ),atStep:3},
  {name:'C',point:pointOnSection(-baseHalf,0),atStep:4},
  {name:'D',point:pointOnSection(baseHalf,0),atStep:4}
]}
function conicAt(t){const y=-baseHalf+2*baseHalf*t;const z=H*(1-Math.sqrt(d*d+y*y)/R);return pointOnSection(y,z)}
const sectionCurve=Array.from({length:151},(_,i)=>conicAt(i/150));
const steps=EXERCISE.pasos,opts=Object.fromEntries(Object.entries(EXERCISE.capas).map(([k,x])=>[k,x.visible]));
let stage=steps.length,showSolution=false,showOriginal=true;
function updateUI(){[...$('steps').children].forEach((b,i)=>{b.classList.toggle('active',i+1===stage);b.setAttribute('aria-pressed',String(i+1===stage))});$('explain').innerHTML=steps[stage-1].explicacion}
steps.forEach((item,i)=>{let b=document.createElement('button');b.type='button';b.className='step';b.innerHTML=`<span class="num">${String(i+1).padStart(2,'0')}</span><strong>${item.titulo}</strong>`;b.onclick=()=>{stage=i+1;updateUI();drawAll()};$('steps').append(b)});
updateUI();
for(const [key,layer] of Object.entries(EXERCISE.capas)){
 const input=$(key);if(input){input.checked=layer.visible;input.closest('label').lastChild.textContent=layer.nombre;input.onchange=e=>{opts[key]=e.target.checked;drawAll()}}
}
$('toggleSolution').onclick=()=>{showSolution=!showSolution;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';$('toggleSolution').classList.toggle('on',showSolution);drawProjection()};
$('toggleOriginal').onclick=()=>{showOriginal=!showOriginal;$('toggleOriginal').textContent=showOriginal?'Ocultar fondo':'Mostrar fondo';$('toggleOriginal').classList.toggle('on',!showOriginal);drawProjection()};
$('expand').onclick=()=>{const el=$('sourceframe');if(document.fullscreenElement)document.exitFullscreen();else el.requestFullscreen?.()};
$('sliceLevel').max=Math.floor(zMax)-1;$('sliceLevel').value=sliceZ;
$('sliceLevelOut').textContent=sliceZ.toFixed(0);
$('sliceLevel').oninput=e=>{sliceZ=Math.max(2,Math.min(zMax-1,Number(e.target.value)));$('sliceLevelOut').textContent=sliceZ.toFixed(0);drawAll()};
const near=(a,b,tol=1e-7)=>Math.abs(a-b)<tol;
console.assert(Math.abs((R*(1-zMax/H))-d)<1e-6,'El plano debe ser tangente a la sección horizontal superior');
console.assert(ctr.y-baseHalf>0,'La sección debe quedar completamente en el primer cuadrante');
for(const {point:p} of fivePoints())console.assert(near(p.x,d) && near(Math.hypot(p.x,p.y-ctr.y),R*(1-p.z/H),1e-6),'Punto perteneciente al cono y a α');
$('verification').innerHTML=`<span><b>Tipo:</b> hipérbola (plano α vertical y paralelo al eje del cono).</span><span><b>Sección superior:</b> tangente al plano a cota ${zMax.toFixed(1)} unidades reconstruidas.</span><span><b>Cuadrantes:</b> la rama visible queda delante de PV y encima de PH.</span>`;
let az=CAMERA.azimut,el=CAMERA.elevacion,roll=0,zoom=1,camTarget=v(...CAMERA.centro),cam;
const ORBIT_CENTER_X=CAMERA.orbitaX,ORBIT_CENTER_Y=CAMERA.orbitaY;
function setView(a,e,z=1){az=a;el=e;roll=0;zoom=z;camTarget=v(...CAMERA.centro);drawAll()}
$('persp').onclick=()=>setView(CAMERA.azimut,CAMERA.elevacion);
$('top').onclick=()=>setView(0,Math.PI/2-.0001,1.18);
$('front').onclick=()=>setView(0,.0001,1.18);
$('rightProfile').onclick=()=>setView(Math.PI/2,.0001,1.2);
$('leftProfile').onclick=()=>setView(-Math.PI/2,.0001,1.2);
$('showProfile').onclick=()=>$('rightProfile').click();
$('reset').onclick=()=>{stage=steps.length;updateUI();setView(CAMERA.azimut,CAMERA.elevacion)};
const cv=$('view3d'),g=cv.getContext('2d'),pc=$('projection'),pctx=pc.getContext('2d'),profileCanvas=$('profile'),profile=profileCanvas.getContext('2d');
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


function init3dSize(){const r=cv.getBoundingClientRect(),ratio=Math.min(window.devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(r.width*ratio));cv.height=Math.max(1,Math.round(r.height*ratio));g.setTransform(ratio,0,0,ratio,0,0);return [r.width,r.height]}
const k=v(0,0,1);
function sceneCam(w,h){const cp=add(camTarget,v(1000*Math.sin(az)*Math.cos(el),1000*Math.cos(az)*Math.cos(el),1000*Math.sin(el)));
const forward=unit(sub(camTarget,cp)),rightBase=unit(cross(k,forward)),upBase=unit(cross(forward,rightBase));
const right=add(mul(rightBase,Math.cos(roll)),mul(upBase,Math.sin(roll))),up=add(mul(upBase,Math.cos(roll)),mul(rightBase,-Math.sin(roll)));
cam={pos:cp,forward,right,up,w,h,scale:Math.min(w/800,h/650)*zoom}}
function proj(p){const q=sub(p,camTarget);return {x:cam.w*.5+dot(q,cam.right)*cam.scale,y:cam.h*.53-dot(q,cam.up)*cam.scale,depth:dot(sub(p,cam.pos),cam.forward)}}
function line(a,b,col='#eef6ff',width=2,dash=[]){const A=proj(a),B=proj(b);g.save();g.beginPath();g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);g.strokeStyle=col;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.restore()}
function poly(points,fill,stroke,width=1){if(points.length<3)return;g.beginPath();points.forEach((p,i)=>{const q=proj(p);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}}
function pt(p,rad=5,color='#ffbd6f',stroke='#10263a'){const q=proj(p);g.beginPath();g.arc(q.x,q.y,rad,0,2*Math.PI);g.fillStyle=color;g.fill();g.lineWidth=1.4;g.strokeStyle=stroke;g.stroke()}
function label(t,p,col='#f1f7ff',dx=10,dy=-10){const q=proj(p);g.save();g.font='bold 14px system-ui';g.lineWidth=4;g.strokeStyle='#0c192fdc';g.strokeText(t,q.x+dx,q.y+dy);g.fillStyle=col;g.fillText(t,q.x+dx,q.y+dy);g.restore()}
function circlePoints(center,r,z,count=80){return Array.from({length:count+1},(_,i)=>v(center.x+r*Math.cos(2*Math.PI*i/count),center.y+r*Math.sin(2*Math.PI*i/count),z))}
function drawPolyline(list,col,width=2,dash=[]){for(let i=1;i<list.length;i++)line(list[i-1],list[i],col,width,dash)}
const extCtrl=createExtensionController({
 lines:[],options:EXERCISE.prolongaciones,opts,
 plane:{name:'α',point:v(d,0,0),u:v(0,1,0),v:v(0,0,1),bounds:[0,520,-20,365],layer:'alpha',traceLayer:'trace',minStep:2,traceStep:2},
 getStep:()=>stage,showLastStep:()=>{stage=steps.length;updateUI()},
 basePoints:()=>[ctr,apex,...fivePoints().map(item=>item.point)],canvas:cv,
 recalculateCamera:(w,h)=>sceneCam(w,h),getCamera:()=>cam,setTarget:p=>camTarget=p,setZoom:z=>zoom=z,
 baseScale:(w,h)=>Math.min(w/800,h/650),redraw:()=>drawAll(),redraw3d:()=>draw3d(),
 render3d:{line,point:pt,label},render2d:{ctx:()=>pctx,width:PR.ancho,height:PR.alto,project:{PH:q=>({x:PR.origenX+q.x,y:PR.lineaTierraY+q.y}),PV:q=>({x:PR.origenX+q.x,y:PR.lineaTierraY-q.z})}}
});
// No hay rectas dadas: el componente general sigue funcionando, pero se ocultan los controles irrelevantes.
$('extensionLineNames').closest('fieldset').style.display='none';
const extension=extCtrl.options;
function draw3d(){const [w,h]=init3dSize();sceneCam(w,h);g.clearRect(0,0,w,h);
 const surfaces=[];
 if(opts.ph)surfaces.push({p:[v(-260,0,0),v(260,0,0),v(260,515,0),v(-260,515,0)],fill:'rgba(42,189,154,.10)',stroke:'rgba(88,217,180,.35)'});
 if(opts.pv)surfaces.push({p:[v(-260,0,0),v(260,0,0),v(260,0,390),v(-260,0,390)],fill:'rgba(170,139,255,.10)',stroke:'rgba(189,170,255,.36)'});
 if(stage>=2&&opts.alpha){const patch=extCtrl.planePatch();if(patch.length>=3)surfaces.push({p:patch,fill:`rgba(76,188,251,${extension.planeOpacity/100})`,stroke:'rgba(112,216,255,.52)'})}
 if(opts.cone){
  const bands=8,sectors=46;
  for(let j=0;j<bands;j++)for(let i=0;i<sectors;i++){
    const a=i*2*Math.PI/sectors,b=(i+1)*2*Math.PI/sectors;
    const low=j/bands,hi=(j+1)/bands;
    const xyz=(ang,s)=>v(R*(1-s)*Math.cos(ang),ctr.y+R*(1-s)*Math.sin(ang),H*s);
    surfaces.push({p:[xyz(a,low),xyz(b,low),xyz(b,hi),xyz(a,hi)],fill:(i%3===0?`rgba(62,167,211,${pauSurfaceAlpha('cone',17)})`:`rgba(82,189,222,${pauSurfaceAlpha('cone',17,12/17)})`),stroke:null});
  }
 }
 const avg=list=>mul(list.reduce((s,p)=>add(s,p),v(0,0,0)),1/list.length);
 surfaces.sort((a,b)=>proj(avg(b.p)).depth-proj(avg(a.p)).depth);
 for(const s of surfaces)poly(s.p,s.fill,s.stroke,1.15);
 if(opts.ph){for(let x=-200;x<=200;x+=100)line(v(x,0,0),v(x,510,0),'rgba(102,220,186,.1)',.8);for(let y=0;y<=500;y+=100)line(v(-260,y,0),v(260,y,0),'rgba(102,220,186,.1)',.8)}
 if(opts.pv){for(let x=-200;x<=200;x+=100)line(v(x,0,0),v(x,0,390),'rgba(184,161,252,.12)',.8);for(let z=0;z<390;z+=100)line(v(-260,0,z),v(260,0,z),'rgba(184,161,252,.12)',.8)}
 line(v(-260,0,0),v(260,0,0),'#dce8f5',1.6);label('LT',v(-250,0,0),'#c6d8e9',0,19);
 if(opts.ph)label('PH',v(-215,447,0),'#69ecbd');if(opts.pv)label('PV',v(205,0,353),'#c7aaff');
 if(opts.wire){drawPolyline(circlePoints(ctr,R,0),'#76d3ec',2);
  for(let i=0;i<12;i++){const a=2*Math.PI*i/12;line(apex,v(R*Math.cos(a),ctr.y+R*Math.sin(a),0),'rgba(153,218,240,.35)',1.2)}
  line(ctr,apex,'rgba(225,237,249,.72)',1.55,[7,6]);label('V',apex,'#eefaff',9,-14)}
 if(stage>=2&&opts.alpha)label('α',v(d,370,250),'#a4e8ff',8,-5);
 if(stage>=3&&opts.aux){drawPolyline(circlePoints(ctr,R*(1-sliceZ/H),sliceZ),'#f6e184',2.25,[7,5]);label('Sección auxiliar',v(0,ctr.y-R*(1-sliceZ/H),sliceZ),'#ffe6a6',-85,-11)}
 if(stage>=4&&opts.aux)drawPolyline(circlePoints(ctr,R,0),'rgba(250,223,136,.87)',2,[7,5]);
 if(stage>=5&&opts.aux)drawPolyline(circlePoints(ctr,d,zMax),'#e8d58b',2,[4,6]);
 if(stage>=6&&opts.curve)drawPolyline(sectionCurve,'#ffb564',5);
 if(stage>=3&&opts.marks){for(const it of fivePoints())if(stage>=it.atStep){pt(it.point,6.1,it.name==='T'?'#fff2ba':'#ffba71');label(it.name,it.point,'#ffe0b2',9,-12)}}
 if(stage>=3&&opts.guides)for(const it of fivePoints())if(stage>=it.atStep){const p=it.point;line(p,v(p.x,p.y,0),'rgba(95,226,179,.65)',1.1,[6,5]);line(p,v(p.x,0,p.z),'rgba(192,155,250,.7)',1.1,[6,5])}
 extCtrl.draw3d();if(pauProjectedLayers)pauProjectedLayers.render();drawOrbitGuide(w,h);
}
function p1(q){return {x:PR.origenX+q.x,y:PR.lineaTierraY+q.y}}
function p2(q){return {x:PR.origenX+q.x,y:PR.lineaTierraY-q.z}}
function overlaySeg(A,B,c,width=3,dash=[]){pctx.save();pctx.beginPath();pctx.moveTo(A.x,A.y);pctx.lineTo(B.x,B.y);pctx.lineWidth=width;pctx.strokeStyle=c;pctx.setLineDash(dash);pctx.stroke();pctx.restore()}
function overlayPoint(q,col){pctx.beginPath();pctx.arc(q.x,q.y,6.3,0,2*Math.PI);pctx.fillStyle='white';pctx.fill();pctx.lineWidth=2.6;pctx.strokeStyle=col;pctx.stroke()}
function overlayText(t,x,y,col='#b85d1c',size=18){pctx.save();pctx.font=`bold ${size}px system-ui`;pctx.lineWidth=4.5;pctx.strokeStyle='white';pctx.lineJoin='round';pctx.strokeText(t,x,y);pctx.fillStyle=col;pctx.fillText(t,x,y);pctx.restore()}
function drawProjection(){pctx.clearRect(0,0,PR.ancho,PR.alto);
 if(showOriginal&&sourceImage.complete&&sourceImage.naturalWidth)pctx.drawImage(sourceImage,0,0,PR.ancho,PR.alto);
 else{pctx.fillStyle='#fff';pctx.fillRect(0,0,PR.ancho,PR.alto);overlaySeg({x:110,y:497},{x:1253,y:497},'#555',2);overlaySeg({x:586,y:151},{x:586,y:974},'#93a4ba',2);overlayText('α₁=α₂',603,158,'#344d64',21)}
 if(!showSolution)return;
 const points=fivePoints();
 if(stage>=3&&opts.aux){const rad=R*(1-sliceZ/H);overlaySeg(p2(v(-rad,ctr.y,sliceZ)),p2(v(rad,ctr.y,sliceZ)),'#e6ad25',2,[11,6]);const cc=p1(ctr);pctx.save();pctx.beginPath();pctx.arc(cc.x,cc.y,rad,0,2*Math.PI);pctx.strokeStyle='#dca42b';pctx.lineWidth=2.7;pctx.setLineDash([9,6]);pctx.stroke();pctx.restore()}
 if(stage>=5&&opts.aux){const cc=p1(ctr);pctx.save();pctx.beginPath();pctx.arc(cc.x,cc.y,d,0,2*Math.PI);pctx.strokeStyle='#d8c050';pctx.lineWidth=2;pctx.setLineDash([4,7]);pctx.stroke();pctx.restore()}
 if(stage>=6&&opts.curve){overlaySeg(p1(pointOnSection(-baseHalf,0)),p1(pointOnSection(baseHalf,0)),'#ed7c2b',5.5);
 overlaySeg(p2(pointOnSection(0,zMax)),p2(pointOnSection(0,0)),'#ed7c2b',5.5)}
 if(stage>=3&&opts.marks){
  for(const it of points){if(stage<it.atStep)continue;overlayPoint(p1(it.point),it.name==='T'?'#ba8c13':'#d65c14')}
  const projected=points.filter(it=>it.atStep<=stage);
  const elevPairs=[['A','B'],['C','D']];
  for(const it of projected){if(it.name==='B'||it.name==='D')continue;overlayPoint(p2(it.point),'#d65c14')}
  for(const it of projected){const a=p1(it.point);overlayText(it.name+'₁',a.x+13,a.y+(it.name==='C'||it.name==='A'?-10:23),'#b65416',18)}
  for(const it of projected){if(it.name==='B'||it.name==='D')continue;const a=p2(it.point);const lab=it.name==='A'?'A₂=B₂':it.name==='C'?'C₂=D₂':'T₂';overlayText(lab,a.x+13,a.y-10,'#b65416',18)}
 }
 extCtrl.draw2d();
}
function drawProfile(){const W=760,HH=360;profile.clearRect(0,0,W,HH);profile.fillStyle='#101d30';profile.fillRect(0,0,W,HH);
 const scale=.93,cy=185,baseY=320;
 const q=(a,z)=>({x:W/2+(a-ctr.y)*scale,y:baseY-z*scale});
 function straight(A,B,color,width=2,dash=[]){profile.save();profile.beginPath();profile.moveTo(A.x,A.y);profile.lineTo(B.x,B.y);profile.strokeStyle=color;profile.lineWidth=width;profile.setLineDash(dash);profile.stroke();profile.restore()}
 function dotPoint(p,n,c){const a=q(p.y,p.z);profile.beginPath();profile.arc(a.x,a.y,5.7,0,2*Math.PI);profile.fillStyle=c;profile.fill();profile.lineWidth=1.6;profile.strokeStyle='#071727';profile.stroke();profile.fillStyle='#f3f7ff';profile.font='bold 14px system-ui';profile.fillText(n,a.x+8,a.y-11)}
 profile.strokeStyle='rgba(116,155,183,.23)';profile.lineWidth=1;for(let z=0;z<=H;z+=50)straight(q(ctr.y-240,z),q(ctr.y+240,z),'rgba(116,155,183,.14)',1);
 straight(q(ctr.y-R,0),q(ctr.y, H),'#63bddb',2.6);straight(q(ctr.y,H),q(ctr.y+R,0),'#63bddb',2.6);straight(q(ctr.y-R,0),q(ctr.y+R,0),'#85b9ce',2);
 straight(q(ctr.y,0),q(ctr.y,H),'#8fadc8',1.3,[6,6]);
 if(stage>=3&&opts.aux)straight(q(ctr.y-R*(1-sliceZ/H),sliceZ),q(ctr.y+R*(1-sliceZ/H),sliceZ),'#e5c764',1.6,[7,5]);
 if(stage>=6&&opts.curve){profile.beginPath();sectionCurve.forEach((p,i)=>{const a=q(p.y,p.z);i?profile.lineTo(a.x,a.y):profile.moveTo(a.x,a.y)});profile.strokeStyle='#ffb563';profile.lineWidth=4.5;profile.stroke()}
 if(stage>=3&&opts.marks){for(const it of fivePoints())if(stage>=it.atStep)dotPoint(it.point,it.name,'#ffbd71')}
 profile.fillStyle='#a9c0d6';profile.font='13px system-ui';profile.fillText('PH · base del cono',28,336);profile.fillText('Eje del cono',W/2+9,42);
 profile.fillStyle='#f7d3a9';profile.font='bold 15px system-ui';profile.fillText('Sección hiperbólica',W-207,38);
}
function drawAll(){draw3d();drawProjection();drawProfile()}
sourceImage.onload=drawProjection;window.addEventListener('resize',drawAll);
if(typeof ResizeObserver!=='undefined'){new ResizeObserver(()=>draw3d()).observe(cv)}
drawAll();

function pauProjectionGeometry(){
  const points=[{name:'V',p:apex,type:'datos',step:1}];
  const segments=[];
  if(opts.cone||opts.wire){
    const n=64,baseRing=Array.from({length:n+1},(_,i)=>v(R*Math.cos(i*2*Math.PI/n),ctr.y+R*Math.sin(i*2*Math.PI/n),0));
    for(let i=1;i<baseRing.length;i++)segments.push({a:baseRing[i-1],b:baseRing[i],type:'datos',step:1});
    segments.push({a:baseRing[0],b:apex,type:'datos',step:1},{a:baseRing[n/2],b:apex,type:'datos',step:1});
  }
  if(opts.aux){
    const n=48,rad=R*(1-sliceZ/H);
    const ring=Array.from({length:n+1},(_,i)=>v(rad*Math.cos(i*2*Math.PI/n),ctr.y+rad*Math.sin(i*2*Math.PI/n),sliceZ));
    for(let i=1;i<ring.length;i++)segments.push({a:ring[i-1],b:ring[i],type:'auxiliares',step:3});
  }
  if(opts.marks)for(const item of fivePoints())points.push({name:item.name,p:item.point,type:'solucion',step:item.atStep});
  if(opts.curve)for(let i=1;i<sectionCurve.length;i++)segments.push({a:sectionCurve[i-1],b:sectionCurve[i],type:'solucion',step:6});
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

// PAU_OPACIDAD_SUPERFICIES_V1 - Modulo de opacidad compartido, carga opcional.
(function(){
 const adapterURL=document.currentScript?.src;
 if(!adapterURL){console.warn('Opacidad: no se encuentra la URL del adaptador');return;}
 const script=document.createElement('script');
 script.src=new URL('../componentes/opacidad_superficies.js',adapterURL).href;
 script.onload=()=>{
   try{
     pauOpacityCtrl=window.PAUOpacidadSuperficies.create({
       items:[{id:'cone',label:'Superficie del cono',value:17}],
       note:'El plano secante α conserva su regulador original en Prolongaciones.',
       onChange:(id,value)=>{draw3d();}
     });
     draw3d();
   }catch(err){console.error('Opacidad: fallo al iniciar el control',err);}
 };
 script.onerror=()=>console.warn('No se ha podido cargar el modulo opcional de opacidad de superficies');
 document.body.appendChild(script);
})();
