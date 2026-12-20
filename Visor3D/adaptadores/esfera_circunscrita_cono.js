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

const G=EXERCISE.geometria,PR=EXERCISE.proyeccion,CAMERA=EXERCISE.camara;
const base=v(...G.centroBase),r=G.radioBase,h=G.altura;
const V=add(base,v(0,0,h)),A=add(base,v(r,0,0)),B=add(base,v(-r,0,0));
const zO=(h*h-r*r)/(2*h),radius=h-zO;
const O=add(base,v(0,0,zO)),M=mul(add(V,A),.5);
// Ecuación de la mediatriz del segmento VA, en la sección axial xz:
// z(x) = zO + (r/h) x. Al cruzar el eje x=0 aparece O.
const middleLine=x=>v(x,base.y,zO+(r/h)*x);
const near=(x,y,t=1e-7)=>Math.abs(x-y)<t;
console.assert(near(norm(sub(O,V)),radius) && near(norm(sub(O,A)),radius) && near(norm(sub(O,B)),radius),'La esfera debe pasar por V, A y B');
console.assert(near(radius*radius,r*r+zO*zO),'Sección meridiana circunscrita');
const steps=EXERCISE.pasos,opts=Object.fromEntries(Object.entries(EXERCISE.capas).map(([key,value])=>[key,value.visible]));
let stage=steps.length,showSolution=false,showOriginal=true;
let showBelowPH=EXERCISE.superficie.mostrarBajoPH,showEquator=EXERCISE.superficie.mostrarEcuador;
let opacity=Number(EXERCISE.superficie.opacidad);
function updateUI(){[...$('steps').children].forEach((button,index)=>{button.classList.toggle('active',index+1===stage);button.setAttribute('aria-pressed',String(index+1===stage))});$('explain').innerHTML=steps[stage-1].explicacion}
steps.forEach((step,index)=>{const button=document.createElement('button');button.type='button';button.className='step';button.innerHTML=`<span class="num">${String(index+1).padStart(2,'0')}</span><strong>${step.titulo}</strong>`;button.onclick=()=>{stage=index+1;updateUI();drawAll()};$('steps').appendChild(button)});
updateUI();
for(const [key,layer] of Object.entries(EXERCISE.capas)){const checkbox=$(key);if(!checkbox)continue;checkbox.checked=layer.visible;checkbox.closest('label').lastChild.textContent=layer.nombre;checkbox.onchange=e=>{opts[key]=e.target.checked;drawAll()}}
$('toggleSolution').onclick=()=>{showSolution=!showSolution;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';$('toggleSolution').classList.toggle('on',showSolution);drawProjection()};
$('toggleOriginal').onclick=()=>{showOriginal=!showOriginal;$('toggleOriginal').textContent=showOriginal?'Ocultar fondo':'Mostrar fondo';$('toggleOriginal').classList.toggle('on',!showOriginal);drawProjection()};
$('expand').onclick=()=>{const element=$('sourceframe');if(document.fullscreenElement)document.exitFullscreen();else element.requestFullscreen?.()};
$('railExtensions').textContent='Superficies';$('railExtensions').title='Parámetros de representación de superficies';
$('belowPH').checked=showBelowPH;$('equator').checked=showEquator;$('sphereOpacity').value=opacity;$('opacityOut').textContent=opacity+' %';
$('belowPH').onchange=e=>{showBelowPH=e.target.checked;draw3d()};
$('equator').onchange=e=>{showEquator=e.target.checked;draw3d()};
$('sphereOpacity').oninput=e=>{opacity=Number(e.target.value);$('opacityOut').textContent=opacity+' %';pauOpacityCtrl?.set('sphere',opacity);draw3d()};
$('verification').innerHTML=`<span><b>Altura reconstruida:</b> h = ${h.toFixed(1)}; radio base r = ${r.toFixed(1)} unidades de la imagen.</span><span><b>Centro:</b> O a ${zO.toFixed(2)} unidades por encima de PH; <b>radio esférico:</b> R = ${radius.toFixed(2)}.</span><span><b>Comprobación:</b> OV = OA = OB = ${radius.toFixed(2)}. La esfera alcanza ${Math.abs(zO-radius).toFixed(2)} unidades por debajo del PH.</span>`;
let az=CAMERA.azimut,el=CAMERA.elevacion,roll=0,zoom=1,camTarget=v(...CAMERA.centro),cam;
const ORBIT_CENTER_X=CAMERA.orbitaX,ORBIT_CENTER_Y=CAMERA.orbitaY;
function setView(a,e,z=1){az=a;el=e;roll=0;zoom=z;camTarget=v(...CAMERA.centro);drawAll()}
$('persp').onclick=()=>setView(CAMERA.azimut,CAMERA.elevacion);
$('top').onclick=()=>setView(0,Math.PI/2-.0001,1.12);
$('front').onclick=()=>setView(0,.0001,1.12);
$('rightProfile').onclick=()=>setView(Math.PI/2,.0001,1.12);
$('leftProfile').onclick=()=>setView(-Math.PI/2,.0001,1.12);
$('reset').onclick=()=>{stage=steps.length;updateUI();setView(CAMERA.azimut,CAMERA.elevacion)};
const cv=$('view3d'),g=cv.getContext('2d'),pc=$('projection'),pctx=pc.getContext('2d'),mc=$('profile'),mctx=mc.getContext('2d');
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


function init3dSize(){const bounds=cv.getBoundingClientRect(),scale=Math.min(window.devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(bounds.width*scale));cv.height=Math.max(1,Math.round(bounds.height*scale));g.setTransform(scale,0,0,scale,0,0);return [bounds.width,bounds.height]}
const k=v(0,0,1);
function sceneCam(w,hh){const eye=add(camTarget,v(1000*Math.sin(az)*Math.cos(el),1000*Math.cos(az)*Math.cos(el),1000*Math.sin(el)));
const forward=unit(sub(camTarget,eye)),rb=unit(cross(k,forward)),ub=unit(cross(forward,rb));
cam={pos:eye,forward,right:add(mul(rb,Math.cos(roll)),mul(ub,Math.sin(roll))),up:add(mul(ub,Math.cos(roll)),mul(rb,-Math.sin(roll))),w,h:hh,scale:Math.min(w/730,hh/610)*zoom}}
function proj(p){const q=sub(p,camTarget);return{x:cam.w/2+dot(q,cam.right)*cam.scale,y:cam.h*.53-dot(q,cam.up)*cam.scale,depth:dot(sub(p,cam.pos),cam.forward)}}
function seg(a,b,col='#eef6ff',width=2,dash=[]){const x=proj(a),y=proj(b);g.save();g.beginPath();g.moveTo(x.x,x.y);g.lineTo(y.x,y.y);g.strokeStyle=col;g.lineWidth=width;g.setLineDash(dash);g.stroke();g.restore()}
function poly(points,fill,stroke=null,width=1){if(points.length<3)return;g.save();g.beginPath();points.forEach((p,i)=>{const q=proj(p);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)});g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}g.restore()}
function point(p,rad=5.5,fill='#fff0c4'){const q=proj(p);g.beginPath();g.arc(q.x,q.y,rad,0,2*Math.PI);g.fillStyle=fill;g.fill();g.strokeStyle='#0c1c30';g.lineWidth=1.4;g.stroke()}
function label(t,p,col='#f1f7ff',dx=9,dy=-10){const q=proj(p);g.save();g.font='bold 14px system-ui';g.lineWidth=4;g.strokeStyle='#09182add';g.strokeText(t,q.x+dx,q.y+dy);g.fillStyle=col;g.fillText(t,q.x+dx,q.y+dy);g.restore()}
function polyline(arr,color,width=2,dash=[]){for(let i=1;i<arr.length;i++)seg(arr[i-1],arr[i],color,width,dash)}
function circleXY(center,rad,z,n=100){return Array.from({length:n+1},(_,i)=>v(center.x+rad*Math.cos(2*Math.PI*i/n),center.y+rad*Math.sin(2*Math.PI*i/n),z))}
function spherePoint(theta,phi){return add(O,v(radius*Math.sin(theta)*Math.cos(phi),radius*Math.sin(theta)*Math.sin(phi),radius*Math.cos(theta)))}
function sphereLimit(){return showBelowPH?Math.PI:Math.acos(-zO/radius)}
function draw3d(){const [w,hh]=init3dSize();sceneCam(w,hh);g.clearRect(0,0,w,hh);
 const faces=[];
 if(opts.ph)faces.push({pts:[v(-285,0,0),v(285,0,0),v(285,540,0),v(-285,540,0)],fill:'rgba(37,184,141,.13)',stroke:'rgba(81,219,179,.34)'});
 if(opts.pv)faces.push({pts:[v(-285,0,-108),v(285,0,-108),v(285,0,350),v(-285,0,350)],fill:'rgba(153,120,247,.1)',stroke:'rgba(194,165,255,.35)'});
 if(opts.cone){const bands=9,sectors=38;for(let j=0;j<bands;j++)for(let i=0;i<sectors;i++){
   const a=i*2*Math.PI/sectors,b=(i+1)*2*Math.PI/sectors,low=j/bands,high=(j+1)/bands;
   const xyz=(phi,t)=>v(r*(1-t)*Math.cos(phi),base.y+r*(1-t)*Math.sin(phi),h*t);
   faces.push({pts:[xyz(a,low),xyz(b,low),xyz(b,high),xyz(a,high)],fill:`rgba(59,163,207,${pauSurfaceAlpha('cone',9)})`});
 }}
 if(stage>=6&&opts.sphere&&opacity>0){const nT=19,nF=36,maxTheta=sphereLimit();for(let i=0;i<nT;i++)for(let j=0;j<nF;j++){
   const p1=i/nT*maxTheta,p2=(i+1)/nT*maxTheta,q1=j/nF*2*Math.PI,q2=(j+1)/nF*2*Math.PI;
   faces.push({pts:[spherePoint(p1,q1),spherePoint(p2,q1),spherePoint(p2,q2),spherePoint(p1,q2)],fill:`rgba(254,191,111,${pauSurfaceAlpha('sphere',Number(EXERCISE.superficie.opacidad),.74,opacity)})`});
 }}
 const center=pts=>mul(pts.reduce((s,p)=>add(s,p),v(0,0,0)),1/pts.length);
 faces.sort((a,b)=>proj(center(b.pts)).depth-proj(center(a.pts)).depth);
 for(const f of faces)poly(f.pts,f.fill,f.stroke);
 if(opts.ph){for(let x=-200;x<=200;x+=100)seg(v(x,0,0),v(x,535,0),'rgba(90,220,187,.10)',.9);for(let y=0;y<=500;y+=100)seg(v(-280,y,0),v(280,y,0),'rgba(90,220,187,.10)',.9)}
 if(opts.pv){for(let x=-200;x<=200;x+=100)seg(v(x,0,-100),v(x,0,345),'rgba(177,156,245,.12)',.8);for(let z=-100;z<=300;z+=100)seg(v(-280,0,z),v(280,0,z),'rgba(177,156,245,.12)',.8)}
 seg(v(-280,0,0),v(280,0,0),'#d8e8f7',1.7);label('LT',v(-267,0,0),'#dce9f7',0,18);
 if(opts.ph)label('PH',v(-240,465,0),'#5ef0bb');if(opts.pv)label('PV',v(230,0,305),'#cba7ff');
 if(opts.wire){polyline(circleXY(base,r,0),'#7ccde9',2.15);for(let i=0;i<12;i++){let phi=2*Math.PI*i/12;seg(V,v(r*Math.cos(phi),base.y+r*Math.sin(phi),0),'rgba(130,210,239,.4)',1.2)}}
 if(opts.guides||opts.wire){seg(base,V,'#c9daeb',1.3,[7,6]);label('V',V,'#f2f5ff')}
 if(stage>=2&&opts.meridian){poly([V,A,B],'rgba(105,217,239,.12)','#73d4ed',1.8);seg(A,B,'#64b7d8',2)}
 if(stage>=3&&opts.bisector){seg(middleLine(-100),middleLine(200),'#ffe083',2.8,[8,6]);point(M,4.6,'#ffe3a8');label('M',M,'#ffe3a8')}
 if(stage>=4&&opts.center){point(O,6.4,'#fff2b1');label('O',O,'#fff2b1');seg(v(0,base.y,0),V,'rgba(244,225,159,.5)',1.7,[6,6])}
 if(stage>=5&&opts.radii){seg(O,V,'#ffe087',3);seg(O,A,'#ffe087',3);seg(O,B,'#ffe087',2.2,[7,5]);label('R',mul(add(O,V),.5),'#ffe7ab');}
 if(stage>=6&&opts.silhouette){
  const contour=Array.from({length:181},(_,i)=>add(O,add(mul(cam.right,radius*Math.cos(2*Math.PI*i/180)),mul(cam.up,radius*Math.sin(2*Math.PI*i/180)))));
  // El contorno completo muestra la esfera geométrica; si se recorta por PH, omitir el tramo inferior.
  for(let i=1;i<contour.length;i++)if(showBelowPH|| (contour[i-1].z>=-1e-8&&contour[i].z>=-1e-8))seg(contour[i-1],contour[i],'#ffd08a',2.7);
  if(!showBelowPH){const cutRadius=Math.sqrt(Math.max(0,radius*radius-zO*zO));polyline(circleXY(base,cutRadius,0),'#ffc479',2.1)}
 }
 if(stage>=6&&showEquator&&opts.sphere)polyline(circleXY(O,radius,zO),'rgba(254,204,127,.9)',1.9,[7,6]);
 if(opts.wire)point(V,4.6,'#edfaff');if(pauProjectedLayers)pauProjectedLayers.render();drawOrbitGuide(w,hh);
}
function p1(q){return{x:PR.origenX+q.x,y:PR.lineaTierraY+q.y}}
function p2(q){return{x:PR.origenX+q.x,y:PR.lineaTierraY-q.z}}
function overlaySeg(a,b,col='#e0a345',width=2.4,dash=[]){pctx.save();pctx.beginPath();pctx.moveTo(a.x,a.y);pctx.lineTo(b.x,b.y);pctx.lineWidth=width;pctx.strokeStyle=col;pctx.setLineDash(dash);pctx.stroke();pctx.restore()}
function overlayCirc(c,rad,color,width=3,dash=[]){pctx.save();pctx.beginPath();pctx.arc(c.x,c.y,rad,0,2*Math.PI);pctx.strokeStyle=color;pctx.lineWidth=width;pctx.setLineDash(dash);pctx.stroke();pctx.restore()}
function overlayPoint(a,color='#f0aa40',size=5.5){pctx.beginPath();pctx.arc(a.x,a.y,size,0,2*Math.PI);pctx.fillStyle='#fff';pctx.fill();pctx.strokeStyle=color;pctx.lineWidth=2.5;pctx.stroke()}
function overlayLabel(t,a,col='#b66012',dx=10,dy=-8){pctx.save();pctx.font='bold 18px system-ui';pctx.lineWidth=4;pctx.strokeStyle='white';pctx.strokeText(t,a.x+dx,a.y+dy);pctx.fillStyle=col;pctx.fillText(t,a.x+dx,a.y+dy);pctx.restore()}
function drawProjection(){pctx.clearRect(0,0,PR.ancho,PR.alto);if(showOriginal&&sourceImage.complete&&sourceImage.naturalWidth)pctx.drawImage(sourceImage,0,0,PR.ancho,PR.alto);else{pctx.fillStyle='#fff';pctx.fillRect(0,0,PR.ancho,PR.alto);overlaySeg({x:180,y:PR.lineaTierraY},{x:1200,y:PR.lineaTierraY},'#555',2)}
 if(!showSolution)return;
 const A2=p2(A),V2=p2(V),O2=p2(O),M2=p2(M),B2=p2(B);
 if(stage>=2&&opts.meridian){overlaySeg(A2,B2,'#62afd6',2,[8,6]);overlaySeg(A2,V2,'#68b8df',2,[8,6]);overlaySeg(B2,V2,'#68b8df',2,[8,6])}
 if(stage>=3&&opts.bisector){overlaySeg(p2(middleLine(-102)),p2(middleLine(200)),'#cf9a26',2.9,[10,7]);overlayPoint(M2,'#bd8b13',4);overlayLabel('M₂',M2,'#b0780b')}
 if(stage>=4&&opts.center){overlayPoint(O2,'#e58e22',6);overlayLabel('O₂',O2,'#b45b0d');overlayPoint(p1(O),'#df8719',5);overlayLabel('O₁',p1(O),'#b45b0d',13,-16)}
 if(stage>=5&&opts.radii){overlaySeg(O2,V2,'#d87b19',3.6);overlaySeg(O2,A2,'#d87b19',3.1);overlayLabel('R',p2(mul(add(O,V),.5)),'#ac5813')}
 if(stage>=6&&opts.sphere){overlayCirc(O2,radius,'#ee8d2e',4);overlayCirc(p1(O),radius,'#ee8d2e',4)}
}
function drawMeridian(){const W=mc.width,HH=mc.height;mctx.clearRect(0,0,W,HH);mctx.fillStyle='#101d30';mctx.fillRect(0,0,W,HH);
 const scale=.82,ox=W*.51,ground=300;
 const q=(x,z)=>({x:ox+x*scale,y:ground-z*scale});
 function line(a,b,col,width=2,dash=[]){mctx.save();mctx.beginPath();mctx.moveTo(a.x,a.y);mctx.lineTo(b.x,b.y);mctx.strokeStyle=col;mctx.lineWidth=width;mctx.setLineDash(dash);mctx.stroke();mctx.restore()}
 function mark(t,p,col='#f9d595'){const a=q(p.x,p.z);mctx.beginPath();mctx.arc(a.x,a.y,4.2,0,2*Math.PI);mctx.fillStyle=col;mctx.fill();mctx.fillStyle='#fff';mctx.font='bold 14px system-ui';mctx.fillText(t,a.x+8,a.y-8)}
 line(q(-240,0),q(240,0),'#579f8e',1.5);line(q(0,-80),q(0,h+25),'rgba(218,228,244,.55)',1.2,[5,6]);
 line(q(-r,0),q(0,h),'#77cae9',2.3);line(q(0,h),q(r,0),'#77cae9',2.3);line(q(-r,0),q(r,0),'#77cae9',2.3);
 if(stage>=2&&opts.meridian){mctx.fillStyle='rgba(85,195,225,.09)';mctx.beginPath();mctx.moveTo(q(0,h).x,q(0,h).y);mctx.lineTo(q(-r,0).x,q(-r,0).y);mctx.lineTo(q(r,0).x,q(r,0).y);mctx.closePath();mctx.fill()}
 if(stage>=3&&opts.bisector){line(q(-120,middleLine(-120).z),q(190,middleLine(190).z),'#ffe088',2.3,[7,5]);mark('M',M)}
 if(stage>=4&&opts.center)mark('O',O,'#fff1b3');
 if(stage>=5&&opts.radii){line(q(0,zO),q(0,h),'#ffc575',2.8);line(q(0,zO),q(r,0),'#ffc575',2.7)}
 if(stage>=6&&opts.sphere){mctx.beginPath();mctx.arc(q(0,zO).x,q(0,zO).y,radius*scale,0,2*Math.PI);mctx.strokeStyle='#ffbd72';mctx.lineWidth=3.3;mctx.stroke()}
 mark('V',V);mark('A',A);mark('B',B);mctx.fillStyle='#b8ccdb';mctx.font='13px system-ui';mctx.fillText('PH · base',24,ground+17);mctx.fillText('Sección meridiana: circunferencia circunscrita al triángulo axial',19,HH-14)
}
function fit(){camTarget=v(0,base.y,80);zoom=1;draw3d()}
$('fitTraces').onclick=fit;$('fitTraces').textContent='Encuadrar esfera';$('fitTracesBottom').onclick=fit;
function drawAll(){draw3d();drawProjection();drawMeridian()}
sourceImage.onload=drawProjection;window.addEventListener('resize',drawAll);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(draw3d).observe(cv);
drawAll();

function pauProjectionGeometry(){
  const points=[{name:'V',p:V,type:'datos',step:1},{name:'A',p:A,type:'datos',step:1},{name:'B',p:B,type:'datos',step:1}];
  const segments=[];
  if(opts.cone||opts.wire){
    const n=72,ring=Array.from({length:n+1},(_,i)=>v(r*Math.cos(2*Math.PI*i/n),base.y+r*Math.sin(2*Math.PI*i/n),0));
    for(let i=1;i<ring.length;i++)segments.push({a:ring[i-1],b:ring[i],type:'datos',step:1});
    segments.push({a:V,b:A,type:'datos',step:1},{a:V,b:B,type:'datos',step:1});
  }
  if(opts.meridian)segments.push({a:A,b:B,type:'auxiliares',step:2});
  if(opts.bisector)segments.push({a:middleLine(-100),b:middleLine(200),type:'auxiliares',step:3});
  if(opts.center)points.push({name:'O',p:O,type:'solucion',step:4});
  if(opts.radii){segments.push({a:O,b:V,type:'auxiliares',step:5},{a:O,b:A,type:'auxiliares',step:5});}
  if(opts.sphere){
    const n=96;
    // Dos circunferencias 3D distintas para las siluetas ortogonales de la esfera.
    // Cada circunferencia se dibuja solo en su plano de proyección correspondiente.
    for(let i=1;i<=n;i++){
      const a=2*Math.PI*(i-1)/n,b=2*Math.PI*i/n;
      const x=t=>O.x+radius*Math.cos(t);
      segments.push({a:v(x(a),O.y+radius*Math.sin(a),O.z),b:v(x(b),O.y+radius*Math.sin(b),O.z),type:'solucion',step:6,planes:['PH']});
      segments.push({a:v(x(a),O.y,O.z+radius*Math.sin(a)),b:v(x(b),O.y,O.z+radius*Math.sin(b)),type:'solucion',step:6,planes:['PV']});
    }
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
      draw:{line:seg,point:point,label},redraw:draw3d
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
       items:[{id:'cone',label:'Superficie del cono',value:9},{id:'sphere',label:'Esfera circunscrita',value:Number(EXERCISE.superficie.opacidad)}],
       note:'El regulador antiguo de la esfera en Superficies sigue disponible y sincronizado.',
       onChange:(id,value)=>{if(id==='sphere'){opacity=value;const oldSlider=$('sphereOpacity');if(oldSlider)oldSlider.value=String(value);const oldText=$('opacityOut');if(oldText)oldText.textContent=value+' %';}draw3d();}
     });
     draw3d();
   }catch(err){console.error('Opacidad: fallo al iniciar el control',err);}
 };
 script.onerror=()=>console.warn('No se ha podido cargar el modulo opcional de opacidad de superficies');
 document.body.appendChild(script);
})();
