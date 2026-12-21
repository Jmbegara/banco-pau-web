/* PAU Ajustes globales v1 | Puente único, no altera cálculos ni geometría.
   Cargado DESPUÉS de inicializar el adaptador de cada familia.
   La configuración es solo el valor inicial; las acciones manuales prevalecen.
*/
(function(){
  'use strict';
  const ownScript=document.currentScript;
  if(!ownScript?.src || window.__PAU_GLOBAL_PREFS_BOOTED__)return;
  window.__PAU_GLOBAL_PREFS_BOOTED__=true;
  const base=new URL('.',ownScript.src);
  function load(name){return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL(name,base).href;
    script.onload=()=>resolve(true);
    script.onerror=()=>reject(new Error('No se pudo cargar '+name));
    document.head.appendChild(script);
  });}
  const $=id=>document.getElementById(id);
  function checkbox(controls,desired){
    const input=controls.map(id=>$(id)).find(el=>el?.type==='checkbox');
    if(!input || input.checked===desired)return !!input;
    input.click();
    return true;
  }
  function solutionOverlay(visible){
    const btn=$('toggleSolution');if(!btn || typeof btn.onclick!=='function')return false;
    // La etiqueta inicial del motor diédrico v6 puede no reflejar aún el
    // estado interno de su adaptador. Un clic sincroniza la etiqueta con el estado.
    btn.click();
    const current=/^ocultar\s+soluci[oó]n/i.test((btn.textContent||'').trim());
    if(current!==visible)btn.click();
    return true;
  }
  function orbit(visible){
    const btn=$('orbitToggle');if(!btn||typeof btn.onclick!=='function')return false;
    const currentlyShown=/ocultar/i.test(btn.textContent||'');
    if(currentlyShown!==visible)btn.click();
    return true;
  }
  function opacity(value){
    const ids=['opacity','sphereOpacity','solidOpacity','coneOpacity'];
    const inputs=ids.map($).filter(el=>el && el.type==='range');
    if(inputs.length!==1)return false; // No imponer una sola opacidad si hay varias superficies.
    const el=inputs[0];
    const min=Number(el.min)||0,max=Number(el.max)||100,step=Math.max(1,Number(el.step)||1);
    const clamped=Math.min(max,Math.max(min,value));
    const snapped=Math.min(max,Math.max(min,min+Math.round((clamped-min)/step)*step));
    el.value=String(snapped);
    el.dispatchEvent(new Event('input',{bubbles:true}));
    return true;
  }
  function sheet3d(visible,alpha){
    const el=document.querySelector('#pau-lam-global-panel input[data-lam="show"]')||$('sheetShow')||$('sheetVisible')||$('chkLayer');
    if(!el)return false;
    if(alpha!=null){
      const slider=$('pau-lam-opacity')||$('sheetOpacity')||$('sheetAlpha')||$('layerOpacity');
      if(!slider)return false;
      slider.value=String(alpha);
      slider.dispatchEvent(new Event('input',{bubbles:true}));
    }
    if(visible!=null&&el.checked!==visible)el.click();
    if(visible){
      const split=document.querySelector('#pau-lam-global-panel input[data-lam="mode"][value="split"]');
      if(split&&!split.checked)split.click();
    }
    return true;
  }
  function get(key){
    const prefs=window.PAU_VISOR_PREFERENCIAS;
    if(prefs && typeof prefs.get==='function')return prefs.get(key,null);
    const v=window.PAU_VISOR_CONFIG?.visualizacion;
    return v && Object.prototype.hasOwnProperty.call(v,key)?v[key]:null;
  }
  const rules={
    planePH:value=>checkbox(['ph','showPH'],value),
    planePV:value=>checkbox(['pv','showPV'],value),
    orbit,
    labels:value=>checkbox(['showLabels','labels'],value),
    projectPH:value=>checkbox(['projPH','projectionPH','showProjectionPH','projectionsPH'],value),
    projectPV:value=>checkbox(['projPV','projectionPV','showProjectionPV','projectionsPV'],value),
    surfaceOpacity:opacity,
    solutionOverlay
  };
  function apply(){
    const names=ownScript.hasAttribute('data-sheet-only')?[]:Object.keys(rules);
    for(const key of names){
      const value=get(key);
      if(value===null||value===undefined)continue;
      try{rules[key](value)}catch(e){console.warn('PAU preferencias: no aplicado '+key,e)}
    }
    const sheet=get('sheet3D'),alpha=get('sheetOpacity');
    if(sheet!=null||alpha!=null){
      if(!sheet3d(sheet,alpha)){
        // La lámina es un componente opcional que puede terminar de cargar
        // después del motor; observarla sin interferir en su ciclo de dibujo.
        const node=$('app')||document.body;
        let obs=new MutationObserver(()=>{if(sheet3d(sheet,alpha))obs.disconnect()});
        obs.observe(node,{childList:true,subtree:true});
        setTimeout(()=>obs.disconnect(),5000);
      }
    }
  }
  function addReset(){
    const parent=$('tab-construction')||$('pane-construction')||$('panel-construction');
    if(!parent||document.getElementById('paubrand-reset-local'))return;
    const box=document.createElement('div');box.className='paubrand-reapply';
    const button=document.createElement('button');button.type='button';button.id='paubrand-reset-local';button.textContent='Usar valores globales';
    button.onclick=apply;
    const hint=document.createElement('small');hint.textContent='Los cambios manuales de este visor no modifican los ajustes comunes.';
    box.append(button,hint);parent.appendChild(box);
  }
  async function boot(){
    try{await load('configuracion.js');}catch(e){console.warn('PAU: no hay ajustes guardados; visores sin cambios',e);return;}
    try{await load('visualizacion.js');}catch(e){console.warn('PAU: preferencias visuales opcionales no disponibles',e)}
    // Un fallo de CSS no detiene la carga del visor ni de sus dibujos.
    try{await load('apariencia.js');}catch(e){console.warn('PAU: apariencia opcional no disponible',e)}
    try{apply();addReset()}catch(e){console.warn('PAU: se mantienen los valores originales del visor',e)}
  }
  boot();
})();
