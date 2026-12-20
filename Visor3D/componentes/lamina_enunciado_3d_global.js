/* Banco PAU · Lámina del enunciado en PH/PV · capa común 1.0
 * Esta pieza no modifica las construcciones, las proyecciones ni las cámaras.
 * Se instala DESPUES del adaptador y se limita a su propio lienzo 3D.
 * En visores diédricos el primer modo al activar es siempre PH/PV.
 */
(function(){
  'use strict';
  if (window.PAU_LAMINA_GLOBAL) return;
  const CSS = `
.pau-lam-global{margin:12px 10px 16px;border:1px solid #36536b;border-radius:10px;overflow:hidden;background:rgba(19,39,60,.96);color:#e5f4ff;font-family:inherit}
.pau-lam-global summary{cursor:pointer;padding:13px 16px;background:#213c55;font-weight:750;user-select:none}
.pau-lam-global .pau-lam-body{padding:12px 15px 15px;display:grid;gap:10px}
.pau-lam-global .pau-lam-row{display:flex;align-items:center;flex-wrap:wrap;gap:10px;font-size:.9rem}
.pau-lam-global label{cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.pau-lam-global input{accent-color:#54caed}
.pau-lam-global input[type=range]{min-width:110px;flex:1}
.pau-lam-global output{font-size:.85rem;min-width:52px;text-align:right;font-variant-numeric:tabular-nums}
.pau-lam-global .pau-lam-note{color:#b5cadd;font-size:.81rem;line-height:1.45}
.pau-lam-global .pau-lam-hide{display:none!important}
`;
  function install({exercise}={}){
    const conf=exercise || window.EXERCISE || {};
    const PR=conf.proyeccion;
    const cv=document.getElementById('view3d');
    const holder=document.getElementById('tab-construction');
    const imgNode=document.getElementById('exercise-image');
    if(!PR || !cv || !holder || !imgNode || !imgNode.textContent.trim()){
      console.info('PAU lamina: faltan datos de proyeccion o el visor no usa el motor diedrico comun');
      return false;
    }
    if(document.getElementById('pau-lam-global-panel')) return true;
    if(!Number.isFinite(+PR.origenX)||!Number.isFinite(+PR.lineaTierraY)||
       !(+PR.ancho>0)||!(+PR.alto>0)||!(+PR.lineaTierraY>0)||!(+PR.lineaTierraY<+PR.alto)){
      console.info('PAU lamina: referencia de LT no valida; la geometria original se conserva');
      return false;
    }
    const ctx=cv.getContext('2d');
    if(!ctx || typeof ctx.clearRect!=='function')return false;
    const style=document.createElement('style');style.id='pau-lam-global-styles';style.textContent=CSS;
    if(!document.getElementById(style.id))document.head.appendChild(style);
    const state={visible:false,mode:'split',opacity:70,scale:55};
    const panel=document.createElement('details');panel.id='pau-lam-global-panel';panel.className='pau-lam-global';
    const summary=document.createElement('summary');summary.textContent='Enunciado sobre los planos de proyección';
    const body=document.createElement('div');body.className='pau-lam-body';
    body.innerHTML=`
<label class="pau-lam-row"><input data-lam="show" type="checkbox"><strong>Mostrar enunciado en el 3D</strong></label>
<div class="pau-lam-row"><label><input data-lam="mode" name="pau-lam-global-mode" type="radio" value="split" checked> Distribuir en PH / PV</label><label><input data-lam="mode" name="pau-lam-global-mode" type="radio" value="sheet"> Lámina completa</label></div>
<div class="pau-lam-row"><label for="pau-lam-opacity">Opacidad</label><input id="pau-lam-opacity" data-lam="opacity" type="range" min="10" max="100" step="5" value="70"><output data-lam="opacity-label">70 %</output></div>
<div class="pau-lam-row pau-lam-hide" data-lam="scale-row"><label for="pau-lam-scale">Tamaño</label><input id="pau-lam-scale" data-lam="scale" type="range" min="30" max="100" step="5" value="55"><output data-lam="scale-label">55 %</output></div>
<div class="pau-lam-note" data-lam="info">Las proyecciones originales se colocan sobre PH y PV a escala geométrica 1:1 respecto a la reconstrucción. La línea de tierra queda alineada. La lámina está oculta al inicio.</div>`;
    panel.append(summary,body);holder.appendChild(panel);
    const find=key=>body.querySelector('[data-lam="'+key+'"]');
    const radio=mode=>body.querySelector('input[name="pau-lam-global-mode"][value="'+mode+'"]');
    const image=new Image();image.decoding='async';
    let rendering=false;
    const baseClear=ctx.clearRect;
    function requestRender(){
      try{window.dispatchEvent(new Event('resize'));}catch(e){console.warn('PAU lamina: no se pudo actualizar la escena',e);}
    }
    function affineImage(source,verts,project,opacity){
      const [sx,sy,sw,sh]=source;
      if(sw<=0||sh<=0)return;
      const [a,b,c]=verts.map(project);
      if(![a,b,c].every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)))return;
      ctx.save();
      try{
        ctx.globalAlpha=opacity;
        ctx.transform((b.x-a.x)/sw,(b.y-a.y)/sw,(c.x-a.x)/sh,(c.y-a.y)/sh,a.x,a.y);
        // Coordenadas de imagen escaladas si el PNG tiene otra resolución.
        const fx=image.naturalWidth/(+PR.ancho),fy=image.naturalHeight/(+PR.alto);
        ctx.drawImage(image,sx*fx,sy*fy,sw*fx,sh*fy,0,0,sw,sh);
      }finally{ctx.restore();}
    }
    function drawSheet(project){
      const W=+PR.ancho,H=+PR.alto,ox=+PR.origenX,lt=+PR.lineaTierraY;
      const p=(x,y,z)=>({x,y,z}),alpha=state.opacity/100;
      if(state.mode==='split'){
        // PV: la parte por encima de LT se eleva; PH: la planta se despliega hacia +Y.
        // 1.5 unidades separan la imagen de los planos para evitar z-fighting.
        affineImage([0,0,W,lt],[p(-ox,-1.5,lt),p(W-ox,-1.5,lt),p(-ox,-1.5,0)],project,alpha);
        affineImage([0,lt,W,H-lt],[p(-ox,0,1.5),p(W-ox,0,1.5),p(-ox,H-lt,1.5)],project,alpha);
      }else{
        const s=state.scale/100;
        affineImage([0,0,W,H],[p(-ox*s,12,2),p((W-ox)*s,12,2),p(-ox*s,12+H*s,2)],project,alpha);
      }
    }
    // Se intercepta solo clearRect del canvas 3D; ni Canvas2D global ni otros lienzos.
    // Los adaptadores configuran su cámara ANTES de borrar el canvas. El enunciado
    // se dibuja justo después del borrado y ANTES de las caras/aristas del sólido.
    const wrapper=function(...args){
      const result=baseClear.apply(this,args);
      if(this!==ctx || !state.visible || rendering || !image.complete || !image.naturalWidth)return result;
      // Los adaptadores de diédrico del motor PAU exponen proj() globalmente.
      if(typeof window.proj!=='function')return result;
      rendering=true;
      try{drawSheet(window.proj)}catch(e){console.warn('PAU lamina: fallo de dibujo (el visor continua)',e)}
      finally{rendering=false;}
      return result;
    };
    try{ctx.clearRect=wrapper;if(ctx.clearRect!==wrapper)throw Error('Canvas no admite capa local');}
    catch(e){panel.remove();console.warn('PAU lamina: no se puede conectar sin alterar el visor',e);return false;}
    find('show').addEventListener('change',e=>{
      state.visible=e.target.checked;
      if(state.visible){
        state.mode='split'; // Preferencia global para todo visor diédrico.
        radio('split').checked=true;
        updateMode();
      }
      requestRender();
    });
    function updateMode(){
      find('scale-row').classList.toggle('pau-lam-hide',state.mode!=='sheet');
      find('info').textContent=state.mode==='split'
       ? 'PH y PV reproducen las proyecciones originales y comparten la línea de tierra. La construcción espacial se dibuja encima.'
       : 'Lámina completa sobre un plano horizontal, como referencia gráfica. Este modo no representa el plegado diédrico.';
    }
    body.querySelectorAll('[data-lam="mode"]').forEach(node=>node.addEventListener('change',e=>{
      if(!e.target.checked)return;state.mode=e.target.value;updateMode();requestRender();
    }));
    find('opacity').addEventListener('input',e=>{state.opacity=Number(e.target.value);find('opacity-label').textContent=state.opacity+' %';requestRender();});
    find('scale').addEventListener('input',e=>{state.scale=Number(e.target.value);find('scale-label').textContent=state.scale+' %';requestRender();});
    image.addEventListener('load',()=>{if(state.visible)requestRender();});
    image.addEventListener('error',()=>console.warn('PAU lamina: imagen original no disponible'));
    image.src=imgNode.textContent.trim();
    updateMode();
    return true;
  }
  window.PAU_LAMINA_GLOBAL={version:'1.0',install};
})();
