/* Banco PAU · Componente de pantalla completa 3D v0.2.
   No modifica cálculos ni captura eventos de arrastre/rueda.
   Compatible con visores comunes y autónomos. */
(() => {
  'use strict';
  if (window.__PAU_FULLSCREEN_3D_READY__) return;
  window.__PAU_FULLSCREEN_3D_READY__ = true;
  const STYLE_ID='pau-fullscreen3d-style';
  if(!document.getElementById(STYLE_ID)){
    const st=document.createElement('style');st.id=STYLE_ID;
    st.textContent=`
.pau-fs-host.pau-fs-on{box-sizing:border-box!important;display:flex!important;flex-direction:column!important;width:100vw!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;border-radius:0!important;overflow:hidden!important;background:#0b1727!important}
.pau-fs-host.pau-fs-fallback{position:fixed!important;inset:0!important;z-index:2147483640!important}
.pau-fs-on .pau-fs-stage{flex:1 1 0%!important;min-height:0!important;max-height:none!important;height:auto!important;position:relative!important}
.pau-fs-on .pau-fs-stage canvas{display:block;width:100%!important;height:100%!important;min-height:0!important;max-height:none!important}
.pau-fs-on .floating,.pau-fs-on .pau-fs-open,.pau-fs-controls,.pau-fs-dock{display:none!important}
.pau-fs-on .pau-fs-controls{display:flex!important;align-items:center;gap:6px;flex-wrap:wrap}
.pau-fs-host .pau-fs-controls button,.pau-fs-host .pau-fs-open{font:600 12px system-ui;cursor:pointer;color:#edfaff;background:#1a435c;border:1px solid #4693b4;border-radius:7px;padding:7px 10px}
.pau-fs-host button.pau-fs-close{background:#743a43;border-color:#ab7383}
.pau-fs-on .pau-fs-dock:not([hidden]){display:block!important;flex:0 0 auto;max-height:32dvh;overflow:auto;background:#102036}
.pau-fs-on .pau-fs-dock>section{position:static!important;margin:0!important;width:100%!important;box-sizing:border-box}
.pau-fs-on .pau-fs-dock .stepcard{background:white;color:#19354b;padding:10px 16px}
.pau-fs-on .pau-fs-dock :is(#stepRow,#steps){overflow-x:auto;min-width:0}
.pau-fs-on .pau-fs-head{flex:0 0 auto!important;flex-wrap:wrap;max-height:29dvh;overflow:auto}
.pau-fs-on .view-controls{max-height:21dvh;overflow:auto;flex:none}
@media(max-width:760px),(max-height:590px){
 .pau-fs-on .pau-fs-dock :is(#stepRow,#steps){display:flex!important;flex-wrap:nowrap!important}
 .pau-fs-on .pau-fs-dock :is(#stepRow,#steps)>button{flex:1 0 106px}
 .pau-fs-on .pau-fs-head{padding:5px!important}
 .pau-fs-on .pau-fs-controls{order:-1}
 .pau-fs-on .pau-fs-dock :is(.step-dock-top,.step-top,.rail-header)>span{display:none}
}

`;
    document.head.appendChild(st);
  }
  let initialized=false;
  function init(){
    if(initialized)return;
    const cv=document.querySelector('canvas#scene,canvas#view3d,canvas#c3,canvas#world');
    if(!cv){return;}
    const viewport=cv.closest('.viewport,.stage,.view-wrap,.scene-wrap')||cv.parentElement;
    const host=viewport.closest('section.panel,.panel,section.view')||viewport.parentElement;
    if(!host||host.contains(document.getElementById('source'))&&host===document.body)return;
    initialized=true;host.classList.add('pau-fs-host');
    viewport.classList.add('pau-fs-stage');
    const header=host.querySelector('.panel-head,.head,.panelHead,.view-head');
    header?.classList.add('pau-fs-head');
    const toolbar=(header&&header.querySelector('.tools,.rowflex'))||header||host;
    const existing=document.querySelector('#fsButton,#fullscreen');
    const open=existing||document.createElement('button');
    if(!existing){
      open.type='button';open.title='Doble clic sobre el dibujo';open.textContent='⛶ Pantalla completa';
      toolbar.appendChild(open);
    }
    open.classList.add('pau-fs-open');
    const overlay=document.createElement('div');overlay.className='pau-fs-controls';
    overlay.innerHTML='<button type="button" class="pau-fs-toggle" aria-expanded="true" aria-controls="pau-fs-dock">Ocultar pasos</button><button type="button" class="pau-fs-close">Salir ×</button>';
    toolbar.appendChild(overlay);
    const dock=document.createElement('div');dock.className='pau-fs-dock';dock.id='pau-fs-dock';
    host.appendChild(dock);
    const fold=overlay.querySelector('.pau-fs-toggle');
    const marker=document.createComment('Posición original de la secuencia');
    let bar=null;
    function moveBar(active){
      if(active&&!bar){
        bar=document.querySelector('.step-dock,.stepcard,.step-rail,.stepbar');
        fold.hidden=!bar;
        if(!bar)return;
        bar.before(marker);dock.appendChild(bar);
        dock.hidden=false;
        updateFold();
        observer.observe(bar,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-pressed']});
        reveal();
      }else if(!active&&bar){
        observer.disconnect();
        marker.replaceWith(bar);bar=null;
      }
    }
    function reveal(){
      const row=bar?.querySelector('#steps,#stepRow');
      const current=row?.querySelector('.active,[aria-pressed=true],.on,.selected');
      if(!current||dock.hidden)return;
      const a=current.getBoundingClientRect(),b=row.getBoundingClientRect();
      if(a.left<b.left||a.right>b.right)row.scrollLeft+=a.left-b.left+(a.width-b.width)/2;
    }
    const observer=new MutationObserver(reveal);
    function updateFold(){
      fold.textContent=dock.hidden?'Mostrar pasos':'Ocultar pasos';
      fold.setAttribute('aria-expanded',String(!dock.hidden));
    }
    fold.onclick=()=>{dock.hidden=!dock.hidden;updateFold();reveal();scheduleRedraw()};
    function navigate(delta){
      const control=bar?.querySelector(delta<0?'#prevStep,#prev':'#nextStep,#next');
      if(control){control.click();return}
      const steps=Array.from(bar?.querySelectorAll('#steps button,#stepRow button')||[]);
      const i=steps.findIndex(b=>b.matches('.active,[aria-pressed=true],.on,.selected'));
      if(i>=0)steps[i+delta]?.click();
    }
    // Actualiza canvas tras cambios de tamaño, sin forzar dimensiones ni escalar la geometría.
    function redraw(){
      try{window.dispatchEvent(new Event('resize'));}catch(_){}
    }
    function scheduleRedraw(){
      requestAnimationFrame(()=>{redraw();requestAnimationFrame(redraw)});
      setTimeout(redraw,100);
    }
    let fallback=false;
    function isOpen(){return document.fullscreenElement===host||fallback;}
    function changed(){
      const active=isOpen();host.classList.toggle('pau-fs-on',active);
      if(!active){fallback=false;host.classList.remove('pau-fs-fallback');}
      moveBar(active);scheduleRedraw();
    }
    async function enter(){
      if(isOpen())return;
      try{
        if(host.requestFullscreen){await host.requestFullscreen();}
        else throw new Error('Fullscreen API no disponible');
      }catch(err){fallback=true;host.classList.add('pau-fs-fallback');}
      changed();
    }
    async function leave(){
      if(document.fullscreenElement===host){try{await document.exitFullscreen();}catch(_){}}
      fallback=false;host.classList.remove('pau-fs-fallback');changed();
    }
    function toggle(){isOpen()?leave():enter();}
    if(existing)open.onclick=toggle;else open.addEventListener('click',enter);
    overlay.querySelector('.pau-fs-close').addEventListener('click',leave);
    // Solo en el lienzo, no en botones ni en casillas.
    cv.addEventListener('dblclick',e=>{e.preventDefault();e.stopImmediatePropagation();toggle()},true);
    // Doble clic en fondo del escenario también, pero no en leyenda/controles.
    viewport.addEventListener('dblclick',e=>{
      if(e.target!==viewport)return;
      e.preventDefault();toggle();
    });
    document.addEventListener('fullscreenchange',changed);
    document.addEventListener('webkitfullscreenchange',changed);
    document.addEventListener('keydown',e=>{
      if(!isOpen())return;
      if(e.key==='Escape'){e.preventDefault();leave();return;}
      if(e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return;
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();navigate(e.key==='ArrowRight'?1:-1);
      }
    });
    if(window.ResizeObserver){new ResizeObserver(()=>{if(isOpen())scheduleRedraw()}).observe(host);}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
  // El motor común compone el DOM dinámicamente.
  if(!initialized){
    let tries=0;
    const tryInit=()=>{
      init();if(initialized||++tries>60){observer.disconnect();clearInterval(timer);}
    };
    const observer=new MutationObserver(tryInit);
    observer.observe(document.documentElement,{childList:true,subtree:true});
    const timer=setInterval(tryInit,500);
  }
})();
