/* VisorPAU Visualizacion v0.3 — Defaults globales, excepciones locales de cada visor.
   No accede ni modifica motor, geometria, ni canvas. Cada visor decide si conecta una preferencia.
   Prioridad: cambio manual en la pestaña > excepcion especifica del ejercicio > valor global > valor original.
*/
(function(){
  'use strict';
  const fields={
    planePH:'boolean',planePV:'boolean',orbit:'boolean',labels:'boolean',
    projectPH:'boolean',projectPV:'boolean',sheet3D:'boolean',sheetOpacity:'number',solutionOverlay:'boolean',surfaceOpacity:'number'
  };
  const local=Object.create(null);
  const listeners=new Set();
  const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  const allowed=(key,val)=>{
    if(!own(fields,key))return false;
    if(val===null)return true;
    return fields[key]==='number' ? (Number.isInteger(val)&&val>=0&&val<=100) : typeof val==='boolean';
  };
  function globalDefaults(){
    const cfg=window.PAU_VISOR_CONFIG||{};
    return cfg.visualizacion && typeof cfg.visualizacion==='object' ? cfg.visualizacion : {};
  }
  function exerciseDefaults(){
    const val=window.PAU_VISOR_AJUSTES_EJERCICIO;
    return val && typeof val==='object'?val:{};
  }
  function resolved(key,originalValue){
    if(!own(fields,key))return {value:originalValue,origin:'original'};
    if(own(local,key)&&allowed(key,local[key])&&local[key]!==null)return {value:local[key],origin:'local'};
    const specific=exerciseDefaults();
    if(own(specific,key)&&allowed(key,specific[key])&&specific[key]!==null)return {value:specific[key],origin:'ejercicio'};
    const shared=globalDefaults();
    if(own(shared,key)&&allowed(key,shared[key])&&shared[key]!==null)return {value:shared[key],origin:'global'};
    return {value:originalValue,origin:'original'};
  }
  function notify(){listeners.forEach(callback=>{try{callback();}catch(e){console.error('Visualizacion: error en aviso de cambio',e)}})}
  function setLocal(key,value){
    if(!allowed(key,value))throw new Error('Preferencia de visualizacion no valida: '+key);
    if(value===null)delete local[key];else local[key]=value;
    notify();
  }
  function resetLocal(key){
    if(key===undefined){Object.keys(local).forEach(k=>delete local[k]);}
    else delete local[key];
    notify();
  }
  function onChange(callback){listeners.add(callback);return()=>listeners.delete(callback)}
  window.PAU_VISOR_PREFERENCIAS=Object.freeze({
    get:(key,originalValue)=>resolved(key,originalValue).value,
    resolve:resolved, setLocal,resetLocal,onChange,
    keys:Object.freeze(Object.keys(fields)),
    /* Convencion del motor diedrico: al activar el enunciado 3D, repartir sobre PH y PV. */
    sheetModeDefault:'ph_pv'
  });
})();
