'use strict';
// PAU_SOLIDOS_3D_OCTAEDRO_V2: controles opcionales para la representación 3D del octaedro.
const PAU_SOLID_ADAPTER_URL=document.currentScript?.src||'';
let pauSolidControls=null;

// PAU_PROYECCIONES_3D_OCTAEDRO_V1 - Datos enlazados al módulo común.
const PAU_OCT_ADAPTER_URL = document.currentScript?.src || '';
let pauProjectedLayers = null;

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

const G=EXERCISE.geometria,PR=EXERCISE.proyeccion;
const A=v(...G.A),B=v(...G.B);
const Z=v(0,0,1),AB=sub(B,A),side=norm(AB),u=unit(AB);
const D=add(A,mul(Z,side)),C=add(B,mul(Z,side));
const O=mul(add(A,C),.5),normal=unit(cross(u,Z));
const halfDiagonal=side/Math.SQRT2;
const E=add(O,mul(normal,halfDiagonal)),F=sub(O,mul(normal,halfDiagonal));
const all=[A,B,C,D,E,F],names=['A','B','C','D','E','F'];
const square=[A,B,C,D],apex=[E,F],squareEdges=[[0,1],[1,2],[2,3],[3,0]],allEdges=[...squareEdges];
for(const idx of [4,5])for(let j=0;j<4;j++)allEdges.push([j,idx]);
const faceLoops=[];for(let j=0;j<4;j++){faceLoops.push([4,j,(j+1)%4]);faceLoops.push([5,(j+1)%4,j])}
const faceNormals=faceLoops.map(ids=>{
 const a=all[ids[0]],b=all[ids[1]],c=all[ids[2]];
 let n=cross(sub(b,a),sub(c,a));
 const centroid=mul(add(add(a,b),c),1/3);
 if(dot(n,sub(centroid,O))<0)n=mul(n,-1);
 return unit(n);
});
function edgeIsVisible(a,b,dir){
 return faceLoops.some((ids,i)=>ids.includes(a)&&ids.includes(b)&&dot(faceNormals[i],dir)>1e-8);
}
const opts=Object.fromEntries(Object.entries(EXERCISE.capas).map(([k,t])=>[k,t.visible]));
let stage=EXERCISE.pasos.length,showSolution=false,showOriginal=true;
for(const [i,p] of EXERCISE.pasos.entries()){
 const button=document.createElement('button');button.className='step';
 button.innerHTML=`<span class="num">${String(i+1).padStart(2,'0')}</span><strong>${p.titulo}</strong>`;
 button.onclick=()=>{stage=i+1;updateSteps();drawAll()};$('steps').appendChild(button);
}
function updateSteps(){[...$('steps').children].forEach((b,i)=>{b.classList.toggle('active',i+1===stage);b.setAttribute('aria-pressed',String(i+1===stage))});$('explain').innerHTML=EXERCISE.pasos[stage-1].explicacion}
updateSteps();
for(const [id,layer] of Object.entries(EXERCISE.capas)){
 const input=$(id);if(!input)continue;input.checked=layer.visible;
 const label=input.closest('label');if(label)label.lastChild.textContent=layer.nombre;
 input.addEventListener('change',e=>{opts[id]=e.target.checked;drawAll()});
}
$('toggleSolution').onclick=()=>{showSolution=!showSolution;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';$('toggleSolution').classList.toggle('on',showSolution);drawProjection()};
$('toggleOriginal').onclick=()=>{showOriginal=!showOriginal;$('toggleOriginal').textContent=showOriginal?'Ocultar enunciado':'Mostrar enunciado';$('toggleOriginal').classList.toggle('on',showOriginal);drawProjection()};
$('expand').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else $('sourceframe').requestFullscreen?.()};
const camDef=EXERCISE.camara;
let az=camDef.azimut,el=camDef.elevacion,roll=0,zoom=1,camTarget=v(...camDef.centro),cam;
const ORBIT_CENTER_X=camDef.orbitaX,ORBIT_CENTER_Y=camDef.orbitaY;
const cv=$('view3d'),g=cv.getContext('2d'),pc=$('projection'),pctx=pc.getContext('2d');
function setView(a,e,z=1){az=a;el=e;roll=0;zoom=z;camTarget=v(...camDef.centro);drawAll()}
$('persp').onclick=()=>setView(camDef.azimut,camDef.elevacion);
$('top').onclick=()=>setView(0,Math.PI/2-.00001,1.13);
$('front').onclick=()=>setView(0,.00001,1.13);
$('rightProfile').onclick=()=>setView(Math.PI/2,0,1.1);
$('leftProfile').onclick=()=>setView(-Math.PI/2,0,1.1);
$('reset').onclick=()=>{stage=EXERCISE.pasos.length;updateSteps();setView(camDef.azimut,camDef.elevacion)};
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


function initSize(){const r=cv.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(r.width*dpr));cv.height=Math.max(1,Math.round(r.height*dpr));g.setTransform(dpr,0,0,dpr,0,0);return[r.width,r.height]}
function initCam(w,h){const camPos=add(camTarget,v(700*Math.sin(az)*Math.cos(el),700*Math.cos(az)*Math.cos(el),700*Math.sin(el)));const forward=unit(sub(camTarget,camPos)),rightBase=unit(cross(Z,forward)),upBase=unit(cross(forward,rightBase));const right=add(mul(rightBase,Math.cos(roll)),mul(upBase,Math.sin(roll))),up=add(mul(upBase,Math.cos(roll)),mul(rightBase,-Math.sin(roll)));cam={pos:camPos,f:forward,right,up,w,h,scale:Math.min(w/580,h/540)*zoom}}
function proj(p){const d=sub(p,camTarget);return{x:cam.w*.5+dot(d,cam.right)*cam.scale,y:cam.h*.54-dot(d,cam.up)*cam.scale,depth:dot(sub(p,cam.pos),cam.f)}}
function line(a,b,col='#9addf5',width=2,dash=[]){const P=proj(a),Q=proj(b);g.save();g.beginPath();g.moveTo(P.x,P.y);g.lineTo(Q.x,Q.y);g.lineWidth=width;g.strokeStyle=col;g.setLineDash(dash);g.stroke();g.restore()}
function poly(pts,fill,stroke,width=1){if(pts.length<3)return;g.beginPath();pts.forEach((p,i)=>{const q=proj(p);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}}
function point(q,r,c){const P=proj(q);g.beginPath();g.arc(P.x,P.y,r,0,2*Math.PI);g.fillStyle=c;g.fill();g.strokeStyle='#152539';g.lineWidth=1.5;g.stroke()}
function label(txt,p,col='#fff',dx=9,dy=-11){const q=proj(p);g.save();g.font='700 14px system-ui';g.lineWidth=4;g.strokeStyle='#101b2b';g.strokeText(txt,q.x+dx,q.y+dy);g.fillStyle=col;g.fillText(txt,q.x+dx,q.y+dy);g.restore()}
const p1=q=>({x:PR.origenX+q.x,y:PR.lineaTierraY+q.y}),p2=q=>({x:PR.origenX+q.x,y:PR.lineaTierraY-q.z});
function seg2(a,b,col,w=2,dash=[]){pctx.save();pctx.beginPath();pctx.moveTo(a.x,a.y);pctx.lineTo(b.x,b.y);pctx.strokeStyle=col;pctx.lineWidth=w;pctx.setLineDash(dash);pctx.stroke();pctx.restore()}
function dot2(q,col='#e89239'){pctx.save();pctx.beginPath();pctx.arc(q.x,q.y,5.2,0,Math.PI*2);pctx.fillStyle='#fff';pctx.fill();pctx.lineWidth=2;pctx.strokeStyle=col;pctx.stroke();pctx.restore()}
function text2(s,p,col='#ae5f14',dx=9,dy=-8){pctx.save();pctx.font='bold 18px system-ui';pctx.lineWidth=4;pctx.strokeStyle='#fff';pctx.strokeText(s,p.x+dx,p.y+dy);pctx.fillStyle=col;pctx.fillText(s,p.x+dx,p.y+dy);pctx.restore()}
const extCtrl=createExtensionController({
 lines:[],plane:{name:'α (sección principal)',point:O,u,v:Z,bounds:[-side*.9,side*.9,-side*.8,side*.8],layer:'alpha',traceLayer:'trace',minStep:2,traceStep:2},
 options:EXERCISE.prolongaciones,opts,getStep:()=>stage,
 showLastStep:()=>{stage=EXERCISE.pasos.length;updateSteps()},
 basePoints:()=>[...all],canvas:cv,
 recalculateCamera:(w,h)=>initCam(w,h),getCamera:()=>cam,
 setTarget:p=>{camTarget=p},setZoom:z=>{zoom=z},baseScale:(w,h)=>Math.min(w/580,h/540),
 redraw:()=>drawAll(),redraw3d:()=>draw3d(),render3d:{line,point,label},
 render2d:{ctx:()=>pctx,width:PR.ancho,height:PR.alto,project:{PH:p1,PV:p2}}
});
const extension=extCtrl.options;
// Este ejercicio no incluye rectas independientes que prolongar.
const lineField=$('extLines')?.closest('fieldset');if(lineField)lineField.style.display='none';
function draw3d(){const[w,h]=initSize();initCam(w,h);g.clearRect(0,0,w,h);
 const xmin=-180,xmax=345,ymax=365,zmax=325;
 const surfaces=[];
 if(opts.ph)surfaces.push({pts:[v(xmin,0,0),v(xmax,0,0),v(xmax,ymax,0),v(xmin,ymax,0)],fill:'rgba(40,192,151,.13)',stroke:'rgba(87,213,173,.4)'});
 if(opts.pv)surfaces.push({pts:[v(xmin,0,0),v(xmax,0,0),v(xmax,0,zmax),v(xmin,0,zmax)],fill:'rgba(168,133,255,.14)',stroke:'rgba(187,163,251,.42)'});
 if(stage>=2&&opts.alpha)surfaces.push({pts:extCtrl.planePatch(),fill:`rgba(91,188,244,${extension.planeOpacity/100})`,stroke:'rgba(119,209,253,.68)'});
 surfaces.sort((a,b)=>{const cent=q=>mul(q.pts.reduce((s,t)=>add(s,t),v(0,0,0)),1/q.pts.length);return proj(cent(b)).depth-proj(cent(a)).depth});
 for(const s of surfaces)poly(s.pts,s.fill,s.stroke);
 if(opts.ph)for(let x=-150;x<=330;x+=60)line(v(x,0,0),v(x,ymax,0),'rgba(91,220,178,.13)',.8);
 if(opts.pv)for(let z=50;z<=300;z+=50)line(v(xmin,0,z),v(xmax,0,z),'rgba(193,159,249,.13)',.8);
 if(opts.ph||opts.pv){line(v(xmin,0,0),v(xmax,0,0),'#dde8f4',1.6);label('LT',v(xmin+12,0,0),'#d3e7f3',0,20)}
 if(stage>=5 && opts.faces){
   const pauFaceOpacity=Math.max(0,Math.min(1,(pauSolidControls?.state.opacity ?? 20)/100));
   const pauFaceBlueOpacity=pauFaceOpacity*(.875+.125*pauFaceOpacity);

   const faces=faceLoops.map((idx,i)=>({points:idx.map(t=>all[t]),i}));
   faces.sort((a,b)=>{const mid=face=>mul(face.points.reduce((s,p)=>add(s,p),v(0,0,0)),1/3);return proj(mid(b)).depth-proj(mid(a)).depth});
   for(const f of faces)poly(f.points,f.i%2?`rgba(255,175,97,${pauFaceOpacity})`:`rgba(82,177,236,${pauFaceBlueOpacity})`,null);
 }
 if(stage>=2&&opts.square&&!(stage>=5&&opts.faces&&(pauSolidControls?.state.opacity??20)>=100)){poly(square,'rgba(255,188,119,.19)','#ffbf83',2.8)}
 if(stage>=1&&opts.square&&!(stage>=5&&opts.faces&&(pauSolidControls?.state.opacity??20)>=100)){line(A,B,'#ffbe77',3.3)}
 if(stage>=3){if(opts.normal)line(sub(O,mul(normal,halfDiagonal*1.14)),add(O,mul(normal,halfDiagonal*1.14)),'#d8b5ff',2,[8,5]);if(opts.marks){point(O,5,'#fff');label('O',O)}}
 if(stage>=4&&opts.normal){line(E,F,'#ddaaff',2,[7,5])}
 if(stage>=4&&opts.marks)for(const [q,s] of [[E,'E'],[F,'F']]){point(q,6.2,'#69d9ff');label(s,q,'#a2eaff')}
 if(stage>=5&&opts.faces){if(pauSolidControls)pauSolidControls.drawEdges({vertices:all,edges:allEdges,faces:faceLoops,normals:faceNormals,camera:cam.pos,line});else for(const[a,b] of allEdges)line(all[a],all[b],'#ffbd73',2.1)}
 if(opts.marks){const max=stage>=2?4:2;for(let i=0;i<max;i++){point(all[i],5.5,'#ffbb77');label(names[i],all[i],'#ffd7a7')}}
 if(opts.guides&&stage>=2)for(const q of all.slice(0,stage>=4?6:4)){line(q,v(q.x,q.y,0),'rgba(90,221,181,.48)',1.15,[5,6]);line(q,v(q.x,0,q.z),'rgba(197,163,255,.5)',1.15,[5,6])}
 extCtrl.draw3d();if(pauProjectedLayers)pauProjectedLayers.render();drawOrbitGuide(w,h);
}
function drawProjection(){pctx.clearRect(0,0,PR.ancho,PR.alto);
 if(showOriginal&&sourceImage.complete&&sourceImage.naturalWidth)pctx.drawImage(sourceImage,0,0,PR.ancho,PR.alto);
 else{pctx.fillStyle='#fff';pctx.fillRect(0,0,PR.ancho,PR.alto);seg2({x:150,y:PR.lineaTierraY},{x:1181,y:PR.lineaTierraY},'#999',1.5)}
 if(!showSolution)return;
 if(stage>=2){
   for(const[a,b] of squareEdges){seg2(p1(all[a]),p1(all[b]),'#dd9b37',2.2);seg2(p2(all[a]),p2(all[b]),'#dd9b37',2.2)}
   for(const [q,txt]of [[D,'D'],[C,'C']]){dot2(p2(q));text2(txt+'₂',p2(q))}
   text2('A₁≡D₁',p1(A),'#a15b13',-28,25);text2('B₁≡C₁',p1(B),'#a15b13',10,-14);
 }
 if(stage>=3){for(const [p,s] of [[p1(O),'O₁'],[p2(O),'O₂']]){dot2(p,'#4b91b9');text2(s,p,'#236b9a')}}
 if(stage>=4){seg2(p1(E),p1(F),'#9953b5',2,[8,6]);seg2(p2(E),p2(F),'#9953b5',2,[8,6]);for(const[q,s]of[[E,'E'],[F,'F']]){dot2(p1(q),'#1f8cac');dot2(p2(q),'#1f8cac');text2(s+'₁',p1(q),'#0a7d9e');text2(s+'₂',p2(q),'#0a7d9e')}}
 if(stage>=5&&opts.faces){
   // Para cada proyección, trazamos primero aristas ocultas y luego visibles.
   // La visibilidad se deduce de las normales exteriores de las caras del sólido.
   for(const [projection,eye] of [[p1,Z],[p2,v(0,1,0)]]){
     const edges=allEdges.map(([a,b])=>({a,b,visible:edgeIsVisible(a,b,eye)}));
     edges.sort((a,b)=>Number(a.visible)-Number(b.visible));
     for(const e of edges)seg2(projection(all[e.a]),projection(all[e.b]),e.visible?'#ce802c':'#477da5',2.2,e.visible?[]:[9,6]);
   }
 }
 extCtrl.draw2d();
}
function drawAll(){draw3d();drawProjection()}
sourceImage.onload=drawProjection;
window.addEventListener('resize',drawAll);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(draw3d).observe(cv);
const edgeLengths=allEdges.map(([i,j])=>norm(sub(all[i],all[j])));
console.assert(edgeLengths.every(d=>Math.abs(d-side)<1e-7),'Todas las aristas tienen igual longitud');
console.assert(Math.abs(dot(normal,u))<1e-8 && Math.abs(dot(normal,Z))<1e-8,'EF normal a la sección cuadrada');
$('verification').textContent='✓ 12 aristas iguales ('+side.toFixed(1)+' u) · 8 caras triangulares congruentes';
drawAll();

function pauOctahedronProjectionGeometry(){
  const pts=[
    {name:'A',p:A,type:'datos',step:1},{name:'B',p:B,type:'datos',step:1},
    {name:'C',p:C,type:'solucion',step:2},{name:'D',p:D,type:'solucion',step:2},
    {name:'O',p:O,type:'auxiliares',step:3},
    {name:'E',p:E,type:'solucion',step:4},{name:'F',p:F,type:'solucion',step:4}
  ];
  const seg=[{a:A,b:B,type:'datos',step:1}];
  for(const [i,j] of squareEdges){
    if(i===0&&j===1)continue;
    seg.push({a:all[i],b:all[j],type:'solucion',step:2});
  }
  seg.push({a:E,b:F,type:'auxiliares',step:4});
  for(let idx=4;idx<6;idx++)for(let i=0;i<4;i++){
    seg.push({a:all[idx],b:all[i],type:'solucion',step:5,
      hiddenPH:!edgeIsVisible(idx,i,Z),
      hiddenPV:!edgeIsVisible(idx,i,v(0,1,0))});
  }
  return {points:pts,segments:seg};
}
function pauOctahedronLoadProjections(){
  if(!PAU_OCT_ADAPTER_URL){console.warn('Sin URL del adaptador octaedro para cargar proyecciones 3D');return;}
  const script=document.createElement('script');
  script.src=new URL('../componentes/proyecciones3d.js',PAU_OCT_ADAPTER_URL).href;
  script.onload=()=>{
    try{
      pauProjectedLayers=window.PAUProyecciones3D.create({
        getGeometry:pauOctahedronProjectionGeometry,
        getStage:()=>stage,
        visiblePlane:plane=>plane==='PH'?opts.ph:opts.pv,
        draw:{line,point,label},redraw:draw3d
      });
      draw3d();
    }catch(err){console.error('No se pudieron inicializar las proyecciones sobre PH/PV:',err);}
  };
  script.onerror=()=>console.error('No se pudo cargar el módulo común proyecciones3d.js');
  document.body.appendChild(script);
}
pauOctahedronLoadProjections();

// PAU_SOLIDOS_3D_OCTAEDRO_V2: modulo compartido, carga sin bloquear el visor.
function pauLoadSolidControls(){
 if(!PAU_SOLID_ADAPTER_URL){console.warn('No se pudo localizar la URL del adaptador octaedro');return;}
 const script=document.createElement('script');
 script.src=new URL('../componentes/solidos3d.js',PAU_SOLID_ADAPTER_URL).href;
 script.onload=()=>{
   try{pauSolidControls=window.PAUSolidos3D.create({
     redraw:draw3d,defaults:{opacity:20,edges:'todas'}
   });draw3d();}
   catch(error){console.error('Error iniciando solidos3d:',error);}
 };
 script.onerror=()=>console.error('No se ha podido cargar solidos3d.js');
 document.body.appendChild(script);
}
pauLoadSolidControls();
