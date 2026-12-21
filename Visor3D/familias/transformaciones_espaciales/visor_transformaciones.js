(() => {
  'use strict';
  // Componente común de transformaciones rígidas. No requiere fetch ni modifica visor.js.
  const scriptURL = document.currentScript && document.currentScript.src;
  const asset = name => new URL('assets/' + name, scriptURL).href;
  const cfg = window.PAU_TRANSFORM_CONFIG;
  if (!cfg || !cfg.geometria || cfg.tipo !== 'giro_rigido_en_torno_recta') {
    throw Error('Configuración incompatible: se requiere giro_rigido_en_torno_recta');
  }
  const $ = id => document.getElementById(id);
  const vertices = cfg.geometria.vertices;
  const names = Object.keys(vertices);
  const steps = cfg.pasos;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k);
  const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>Math.hypot(...a);
  const unit=a=>mul(a,1/norm(a));
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const rotate=(p,angle)=>{
    const N=vertices.N, M=vertices.M, axis=unit(sub(M,N)), v=sub(p,N),t=-angle*Math.PI/180;
    return add(N,add(add(mul(v,Math.cos(t)),mul(cross(axis,v),Math.sin(t))),mul(axis,dot(axis,v)*(1-Math.cos(t)))));
  };
  const lerp=(a,b,t)=>a+(b-a)*t;
  const stageAngles=[0,0,45,90,90,90];
  const colors={fixed:'#64d6fb',mobile:'#f7b66f',axis:'#ffe17c',ph:'#55ddba',pv:'#b6a4f9',proj:'#ff8269'};
  let stage=6, angle=90, animating=false, showSolution=false,showOriginalImage=true,showOrbit=true, opacity=78;
  const vis={fixed:true,mobile:true,axis:true,ph:true,pv:true,original:false,projPH:false,projPV:false,projectors:false,labels:true};
  let az=-0.60,el=.49,roll=0,zoom=1,panX=0,panY=0;
  let activeTab='statement';
  const scene=$('view3d'),ctx=scene.getContext('2d');
  const source=$('sourceCanvas'),ctx2=source.getContext('2d');
  const img=new Image(),official=new Image(),criteria=new Image();
  img.src=asset('enunciado_expandido.png');official.src=asset('solucion_oficial.png');criteria.src=asset('criterios.png');
  img.onload=()=>drawProjection();
  const sheet=window.PAULaminaVistas?.($('resetView').parentNode,img,draw3D,'El enunciado permanece fijo en PH y PV al plegar la pletina.');
  if(sheet){
    const fit=document.createElement('button');
    fit.className='view-btn';
    fit.textContent='Encuadrar lámina';
    $('sheetShow').closest('div').appendChild(fit);
    fit.onclick=()=>{
      if(!$('sheetShow').checked)$('sheetShow').click();
      const {w,h,origenX:x,lineaTierraY:t}=cfg.image;
      zoom=1;panX=panY=0;
      const corners=[-x,w-x].flatMap(a=>[[a,0,t],[a,0,0],[a,h-t,0]]);
      const points=corners.concat(Object.values(currentVertices())).map(p2);
      const size=[scene.clientWidth,scene.clientHeight];
      const min=size.map((_,i)=>Math.min(...points.map(p=>p[i])));
      const max=size.map((_,i)=>Math.max(...points.map(p=>p[i])));
      zoom=.91*Math.min(...size.map((n,i)=>n/(max[i]-min[i])));
      const {cx,cy}=orbit();
      [panX,panY]=size.map((n,i)=>n/2-[cx,cy][i]-zoom*((min[i]+max[i])/2-[cx,cy][i]));
      draw3D();
    };
  }
  let C3D={};
  const fixedPoly=cfg.geometria.poligonoFijo,mobilePoly=cfg.geometria.poligonoMovil;
  function currentVertices(){
    C3D={};for(const name of names) C3D[name]=(name==='C'||name==='D')?rotate(vertices[name],angle):vertices[name];
    return C3D;
  }
  // Validación matemática, independiente del proceso gráfico.
  const a=vertices.N,b=vertices.M;
  const dist=(p,q)=>norm(sub(p,q));
  function geometricVerification(){
    const V=currentVertices();
    const fixedError=Math.max(dist(V.N,a),dist(V.M,b));
    const lengthError=Math.max(Math.abs(dist(V.C,V.D)-dist(vertices.C,vertices.D)),Math.abs(dist(V.D,V.N)-dist(vertices.D,vertices.N)),Math.abs(dist(V.C,V.M)-dist(vertices.C,vertices.M)));
    const d90=rotate(vertices.D,90),c90=rotate(vertices.C,90);
    const phCollinearity=Math.abs((d90[0]-a[0])*(b[1]-a[1])-(d90[1]-a[1])*(b[0]-a[0]))/dist(a,b);
    return {fixedError,lengthError,phCollinearity,c90,d90};
  }
  const validate=geometricVerification();
  if(validate.fixedError>1e-7 || validate.lengthError>1e-6 || validate.phCollinearity>1e-6) throw Error('Falló comprobación geométrica del giro');
  $('checksOutput').innerHTML=`Eje NM fijo: <b>OK</b><br>Distancias conservadas (error máximo): <b>${validate.lengthError.toExponential(1)}</b><br>Planta de D′ sobre NM (desviación): <b>${validate.phCollinearity.toExponential(1)}</b><br>Giro final: <b>90°</b>`;

  function drawSteps(){
    $('steps').innerHTML='';
    steps.forEach((s,i)=>{
      const b=document.createElement('button');b.className='step'+(i+1===stage?' active':'');
      b.innerHTML=`<span class="num">${String(i+1).padStart(2,'0')}</span><span>${s.titulo}</span>`;
      b.onclick=()=>setStage(i+1);$('steps').appendChild(b);
    });
    $('stepExplanation').textContent=steps[stage-1].descripcion;
  }
  function setStage(n){
    stopAnim();stage=n;angle=stageAngles[n-1];$('angle').value=angle;$('angleOut').textContent=angle+'°';drawSteps();drawAll();
  }
  $('toggleExplanation').onclick=()=>{
    const e=$('stepExplanation'),hide=e.classList.toggle('hidden');$('toggleExplanation').textContent=hide?'Mostrar explicación':'Ocultar explicación';
  };
  $('angle').oninput=e=>{stopAnim();stage=Math.max(stage,3);angle=+e.target.value;$('angleOut').textContent=angle+'°';drawSteps();drawAll();};
  $('resetAngle').onclick=()=>{stopAnim();stage=6;angle=90;$('angle').value=90;$('angleOut').textContent='90°';drawSteps();drawAll();};
  let frameToken=0;
  function stopAnim(){animating=false;frameToken++;$('playFold').textContent='Animar plegado';}
  $('playFold').onclick=()=>{
    if(animating){stopAnim();return;}
    stage=3;angle=0;drawSteps();animating=true;$('playFold').textContent='Detener';const token=++frameToken, start=performance.now();
    const loop=now=>{if(!animating||token!==frameToken)return;angle=Math.round(clamp((now-start)/3500*90,0,90));$('angle').value=angle;$('angleOut').textContent=angle+'°';drawAll();if(angle<90)requestAnimationFrame(loop);else{stopAnim();stage=6;drawSteps();}};
    requestAnimationFrame(loop);
  };
  for(const [id,key] of [['showFixed','fixed'],['showMobile','mobile'],['showAxis','axis'],['showPH','ph'],['showPV','pv'],['showOriginal','original'],['projPH','projPH'],['projPV','projPV'],['projectors','projectors'],['labels','labels']]){
    $(id).checked=vis[key];$(id).onchange=e=>{vis[key]=e.target.checked;draw3D();};
  }
  $('opacity').oninput=e=>{opacity=+e.target.value;$('opacityOut').textContent=opacity+'%';draw3D();};
  const tabs={statement:'panel-statement',construction:'panel-construction',details:'panel-details'};
  function openTab(name){activeTab=name;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));for(const [key,id] of Object.entries(tabs)) $(id).classList.toggle('active',key===name);if(name==='statement')drawProjection();}
  document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>openTab(b.dataset.tab));
  $('toggleSolution').onclick=()=>{showSolution=!showSolution;$('toggleSolution').textContent=showSolution?'Ocultar solución':'Mostrar solución';drawProjection();};
  $('toggleOriginal').onclick=()=>{showOriginalImage=!showOriginalImage;$('toggleOriginal').textContent=showOriginalImage?'Ocultar enunciado':'Mostrar enunciado';drawProjection();};
  $('expand').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else $('sourceframe').requestFullscreen?.();};
  $('showOfficial').onclick=()=>{const box=$('extraImage');box.innerHTML='';const im=new Image();im.src=asset('solucion_oficial.png');im.alt='Solución gráfica oficial';box.appendChild(im);};
  $('showCriteria').onclick=()=>{const box=$('extraImage');box.innerHTML='';const im=new Image();im.src=asset('criterios.png');im.alt='Criterios oficiales de corrección';box.appendChild(im);};
  $('returnStatement').onclick=()=>openTab('statement');

  function projection2D(P,plane){return plane==='PH'?[P[0],P[1],0]:[P[0],0,P[2]];}
  const bottomToImage=p=>[cfg.image.origenX+p[0],cfg.image.lineaTierraY+p[1]];
  const frontToImage=p=>[cfg.image.origenX+p[0],cfg.image.lineaTierraY-p[2]];
  function path2D(c,pts,closed=false){if(!pts.length)return;c.beginPath();c.moveTo(...pts[0]);for(const q of pts.slice(1))c.lineTo(...q);if(closed)c.closePath();}
  function drawProjection(){
    const w=source.width,h=source.height;ctx2.setTransform(1,0,0,1,0,0);ctx2.fillStyle='white';ctx2.fillRect(0,0,w,h);
    if(showOriginalImage && img.complete && img.naturalWidth) ctx2.drawImage(img,0,0,w,h);
    if(!showSolution)return;
    const V=currentVertices(), all=[V.N,V.M,V.C,V.D];
    const transform=fn=>all.map(fn);
    ctx2.save();ctx2.strokeStyle='#f3343b';ctx2.lineWidth=3.4;ctx2.lineCap='round';ctx2.lineJoin='round';
    if(stage>=3){
      const basePH=transform(bottomToImage),basePV=transform(frontToImage);
      // Planta completa de la pieza móvil; después de 90° se ve de canto.
      path2D(ctx2,basePH,true);ctx2.stroke();path2D(ctx2,basePV,true);ctx2.stroke();
    }
    if(stage>=4){
      ctx2.font='bold 22px Arial';ctx2.fillStyle='#ed2939';
      for(const k of ['C','D']){
        const p=V[k],p1=bottomToImage(p),p2=frontToImage(p);
        for (const [x,y] of [p1,p2]){ctx2.beginPath();ctx2.arc(x,y,5,0,2*Math.PI);ctx2.fill();}
        ctx2.fillText(`${k}′₁`,p1[0]+10,p1[1]+24);ctx2.fillText(`${k}′₂`,p2[0]+12,p2[1]-11);
      }
      if(stage>=5){
        ctx2.lineWidth=1.1;ctx2.strokeStyle='#ff6f6f';ctx2.setLineDash([7,6]);
        for(const k of ['C','D']){const p=V[k],p1=bottomToImage(p),p2=frontToImage(p);path2D(ctx2,[[p1[0],p1[1]],[p1[0],cfg.image.lineaTierraY],[p2[0],p2[1]]]);ctx2.stroke();}
      }
    }
    ctx2.restore();
  }
  // Camera and 3D rendering
  const orbit=()=>{const r=scene.getBoundingClientRect();return {cx:r.width*.5+panX,cy:r.height*.48+panY,radius:Math.min(r.width,r.height)*.42};};
  function camera(){
    const n=[Math.sin(az)*Math.cos(el),Math.cos(az)*Math.cos(el),Math.sin(el)];
    let right=[Math.cos(az),-Math.sin(az),0],up=cross(right,n);
    const rr=add(mul(right,Math.cos(roll)),mul(up,Math.sin(roll)));
    const uu=add(mul(up,Math.cos(roll)),mul(right,-Math.sin(roll)));
    return {n,right:rr,up:uu};
  }
  function proj(p){const ca=camera(),center=[290,215,94],r=orbit(),scale=Math.min(scene.clientWidth/850,scene.clientHeight/690)*zoom;
    const d=sub(p,center);return {x:r.cx+dot(d,ca.right)*scale,y:r.cy-dot(d,ca.up)*scale,z:dot(d,ca.n)};
  }
  const p2=p=>{const pp=proj(p);return [pp.x,pp.y];};
  function drawPolyline(points,color,width=2,dash=[],closed=false,alpha=1){
    if(points.length<2)return;
    ctx.save();ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.setLineDash(dash);
    path2D(ctx,points.map(p2),closed);ctx.stroke();ctx.restore();
  }
  function drawFace(points,color,opacityPercent){
    if(points.length<3)return;
    ctx.save();ctx.fillStyle=color;ctx.globalAlpha=opacityPercent/100;path2D(ctx,points.map(p2),true);ctx.fill();ctx.restore();
  }
  function drawLabel(p,label,color){const q=proj(p);ctx.save();ctx.font='bold 13px Arial';ctx.lineWidth=3;ctx.strokeStyle='#0e2035';ctx.strokeText(label,q.x+8,q.y-8);ctx.fillStyle=color;ctx.fillText(label,q.x+8,q.y-8);ctx.restore();}
  function drawPlane(kind){
    const p=kind==='PH'?[[-110,-80,0],[720,-80,0],[720,560,0],[-110,560,0]]:[[-110,0,-80],[720,0,-80],[720,0,425],[-110,0,425]];
    drawFace(p,kind==='PH'?colors.ph:colors.pv,kind==='PH'?10:9);
    drawPolyline(p,kind==='PH'?'#338d81':'#7163a5',1.1,[],true,.8);
    if(kind==='PH'){for(let x=-100;x<=700;x+=100)drawPolyline([[x,0,0],[x,530,0]],'#49787d',.6,[],false,.24);for(let y=0;y<=500;y+=100)drawPolyline([[-100,y,0],[700,y,0]],'#49787d',.6,[],false,.24);}else{for(let x=-100;x<=700;x+=100)drawPolyline([[x,0,0],[x,0,400]],'#656e96',.6,[],false,.2);for(let z=0;z<=400;z+=100)drawPolyline([[-100,0,z],[700,0,z]],'#656e96',.6,[],false,.2);}
    drawLabel(kind==='PH'?[680,420,0]:[680,0,410],kind,kind==='PH'?colors.ph:colors.pv);
  }
  function draw3D(){
    const W=scene.clientWidth,H=scene.clientHeight,dpr=window.devicePixelRatio||1;
    if(W<3||H<3)return;
    if(scene.width!==Math.round(W*dpr)||scene.height!==Math.round(H*dpr)){scene.width=Math.round(W*dpr);scene.height=Math.round(H*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    if(showOrbit){const b=orbit();ctx.save();ctx.strokeStyle='#f2be75';ctx.lineWidth=1.3;ctx.setLineDash([7,8]);ctx.beginPath();ctx.arc(b.cx,b.cy,b.radius,0,Math.PI*2);ctx.stroke();ctx.restore();}
    if(vis.pv)drawPlane('PV');if(vis.ph)drawPlane('PH');
    const {w,h,origenX:x0,lineaTierraY:lt}=cfg.image;
    if(vis.pv)sheet?.paint(ctx,p2,[0,0,w,lt],(x,y)=>[x-x0,0,lt-y]);
    if(vis.ph)sheet?.paint(ctx,p2,[0,lt,w,h-lt],(x,y)=>[x-x0,y-lt,0]);
    const V=currentVertices();
    if(vis.original && angle>0){drawPolyline(mobilePoly.map(k=>vertices[k]),'#a4b9d4',1.6,[6,6],true,.7);}
    const faces=[];
    if(vis.fixed)faces.push({poly:fixedPoly.map(k=>V[k]),color:colors.fixed});
    if(vis.mobile)faces.push({poly:mobilePoly.map(k=>V[k]),color:colors.mobile});
    const ca=camera();faces.sort((a,b)=>dot(a.poly[0],ca.n)-dot(b.poly[0],ca.n));
    for(const f of faces){drawFace(f.poly,f.color,opacity);drawPolyline(f.poly,'#ffdb9c',2.4,[],true,.98);}
    if(vis.axis && stage>=2){drawPolyline([V.N,V.M],colors.axis,4.3,[],false,1);}
    if(stage>=5&&(vis.projPH||vis.projPV)){
      const P=['N','M','C','D'];
      for(const kind of ['PH','PV']){
        if((kind==='PH'&&!vis.projPH)||(kind==='PV'&&!vis.projPV)) continue;
        const q=P.map(k=>projection2D(V[k],kind));
        drawPolyline(q,kind==='PH'?'#ffa9a0':'#fe776e',2.5,[3,4],true,1);
        if(vis.projectors){for(const k of ['C','D'])drawPolyline([V[k],projection2D(V[k],kind)],'#b4d2ef',1,[5,6],false,.9);}
        if(vis.labels){for(const k of ['C','D'])drawLabel(projection2D(V[k],kind),k+(kind==='PH'?'₁':'₂'),'#ffa99c');}
      }
    }
    if(vis.labels){for(const k of names){if(k==='C'||k==='D') {if(stage<3)continue;} if(k==='M'||k==='N'||stage>=6) drawLabel(V[k],(k==='C'||k==='D')&&angle>0?k+'′':k,(k==='C'||k==='D')?colors.mobile:'#e2f0ff');}}
    // Indicación numérica de la rotación.
    ctx.save();ctx.font='bold 15px Arial';ctx.fillStyle='#fff0c6';ctx.fillText(`Giro: ${angle}°`,24,26);ctx.restore();
  }
  function drawAll(){draw3D();drawProjection();}
  function setView(type){
    stopAnim();roll=0;panX=panY=0;zoom=1;
    const views={perspective:[-.60,.49],top:[0,Math.PI/2-.0001],front:[0,.00001],right:[Math.PI/2,.00001],left:[-Math.PI/2,.00001]};
    [az,el]=views[type]||views.perspective;
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===type));draw3D();
  }
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
  $('orbitToggle').onclick=()=>{showOrbit=!showOrbit;$('orbitToggle').textContent=showOrbit?'Ocultar órbita':'Mostrar órbita';$('orbitLabel').style.display=showOrbit?'':'none';draw3D();};
  $('resetView').onclick=()=>setView('perspective');
  let drag=null;
  scene.addEventListener('pointerdown',e=>{scene.setPointerCapture(e.pointerId);const b=orbit(),dx=e.offsetX-b.cx,dy=e.offsetY-b.cy;drag={x:e.clientX,y:e.clientY,mode:e.button===1?'pan':Math.hypot(dx,dy)>b.radius?'roll':'orbit'};});
  scene.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    if(drag.mode==='pan'){panX+=dx;panY+=dy;}
    else if(drag.mode==='roll'){roll+=dx*.006;}
    else{az+=dx*.007;el=clamp(el+dy*.006,-1.48,1.48);}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.remove('active'));draw3D();
  });
  scene.addEventListener('pointerup',()=>drag=null);scene.addEventListener('pointercancel',()=>drag=null);
  scene.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0014),.35,3);draw3D();},{passive:false});
  scene.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('resize',()=>drawAll());
  drawSteps();drawAll();
})();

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
