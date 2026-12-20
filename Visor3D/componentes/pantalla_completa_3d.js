/* Banco PAU · Componente de pantalla completa 3D v0.1.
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
.pau-fs-host:fullscreen,.pau-fs-host:-webkit-full-screen,
.pau-fs-host.pau-fs-fallback{box-sizing:border-box!important;display:flex!important;flex-direction:column!important;width:100vw!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;border-radius:0!important;overflow:hidden!important;background:#0b1727!important;}
.pau-fs-host.pau-fs-fallback{position:fixed!important;inset:0!important;z-index:2147483640!important;}
.pau-fs-host.pau-fs-on .viewport,.pau-fs-host.pau-fs-on .stage,
.pau-fs-host.pau-fs-on .view-wrap,.pau-fs-host.pau-fs-on .scene-wrap{flex:1 1 0%!important;min-height:0!important;max-height:none!important;height:auto!important;position:relative!important;}
.pau-fs-host.pau-fs-on canvas#scene,.pau-fs-host.pau-fs-on canvas#view3d{display:block;width:100%!important;height:100%!important;max-height:none!important;}
.pau-fs-host.pau-fs-on .panel-head,.pau-fs-host.pau-fs-on .head{flex:0 0 auto;}
.pau-fs-host .pau-fs-open,.pau-fs-host .pau-fs-close,.pau-fs-host .pau-fs-steps button{font:600 12px system-ui,Arial,sans-serif;cursor:pointer;color:#edfaff;background:#1a435c;border:1px solid #4693b4;border-radius:7px;padding:8px 11px;}
.pau-fs-host .pau-fs-open:hover,.pau-fs-host .pau-fs-close:hover,.pau-fs-host .pau-fs-steps button:hover{background:#236383;}
.pau-fs-host .pau-fs-steps{display:none;position:absolute;bottom:15px;left:50%;transform:translateX(-50%);z-index:10001;align-items:center;gap:8px;padding:7px 10px;border:1px solid #577992;border-radius:12px;background:#081929e8;box-shadow:0 5px 25px #0008;white-space:nowrap;max-width:calc(100% - 24px);}
.pau-fs-host.pau-fs-on .pau-fs-steps{display:flex;}
.pau-fs-host .pau-fs-close{background:#743a43;border-color:#ab7383;}
.pau-fs-host .pau-fs-note{font:12px system-ui;color:#d6e5f6;}
.pau-fs-host .pau-fs-open{flex-shrink:0;}
.pau-fs-host.pau-fs-on .pau-fs-open{display:none;}
@media(max-width:680px){.pau-fs-host .pau-fs-steps{gap:4px;padding:5px}.pau-fs-host .pau-fs-steps button{padding:7px}.pau-fs-host .pau-fs-note{display:none}}
`;
    document.head.appendChild(st);
  }
  let initialized=false;
  function init(){
    if(initialized)return;
    const cv=document.querySelector('canvas#scene,canvas#view3d');
    if(!cv){return;}
    const viewport=cv.closest('.viewport,.stage,.view-wrap,.scene-wrap')||cv.parentElement;
    const host=viewport.closest('section.panel,.panel')||viewport.parentElement;
    if(!host||host.contains(document.getElementById('source'))&&host===document.body)return;
    initialized=true;host.classList.add('pau-fs-host');
    const header=host.querySelector('.panel-head,.head');
    const toolbar=(header&&header.querySelector('.tools'))||header||host;
    const open=document.createElement('button');open.type='button';open.className='pau-fs-open';open.title='Ampliar 3D a pantalla completa (doble clic sobre el dibujo)';open.textContent='⛶ Pantalla completa';open.setAttribute('aria-label','Abrir visor 3D en pantalla completa');
    toolbar.appendChild(open);
    const overlay=document.createElement('div');overlay.className='pau-fs-steps';
    overlay.innerHTML='<button type="button" class="pau-fs-prev" aria-label="Paso anterior">◀ Anterior</button><button type="button" class="pau-fs-next" aria-label="Paso siguiente">Siguiente ▶</button><button type="button" class="pau-fs-play" aria-label="Reproducir o pausar pasos">▶ / ❚❚</button><span class="pau-fs-note">Doble clic para salir · Esc</span><button type="button" class="pau-fs-close" aria-label="Salir de pantalla completa">✕ Salir</button>';
    host.appendChild(overlay);
    // La barra de pasos auténtica permanece fuera: reutilizamos sus botones, sin duplicar la lógica.
    const prev=()=>document.querySelector('#prevStep,#prev')?.click();
    const next=()=>document.querySelector('#nextStep,#next')?.click();
    overlay.querySelector('.pau-fs-prev').addEventListener('click',prev);
    overlay.querySelector('.pau-fs-next').addEventListener('click',next);
    overlay.querySelector('.pau-fs-play').addEventListener('click',()=>document.querySelector('#playSteps,#play')?.click());
    const stepBar=document.querySelector('.stepbar,.step-panel,.persistent-steps');
    const noSteps=!(document.querySelector('#prevStep,#prev')&&document.querySelector('#nextStep,#next'));
    if(noSteps){overlay.querySelector('.pau-fs-prev').hidden=true;overlay.querySelector('.pau-fs-next').hidden=true;overlay.querySelector('.pau-fs-play').hidden=true;}
    if(!document.querySelector('#playSteps,#play'))overlay.querySelector('.pau-fs-play').hidden=true;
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
      scheduleRedraw();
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
    open.addEventListener('click',enter);
    overlay.querySelector('.pau-fs-close').addEventListener('click',leave);
    // Solo en el lienzo, no en botones ni en casillas.
    cv.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();toggle()});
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
      if(e.key==='ArrowRight'&&document.querySelector('#nextStep,#next')){e.preventDefault();next();}
      if(e.key==='ArrowLeft'&&document.querySelector('#prevStep,#prev')){e.preventDefault();prev();}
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
