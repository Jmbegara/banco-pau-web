window.PAU_VISOR_CONFIG = {"theme": "blue", "motion": false, "fullTheme": true, "visualizacion": {"planePH": null, "planePV": null, "orbit": null, "labels": null, "projectPH": null, "projectPV": null, "sheet3D": true, "sheetOpacity": 25, "surfaceOpacity": null, "solutionOverlay": false}, "center": "Banco PAU · Dibujo Técnico", "subtitle": "Laboratorio de geometría descriptiva", "logo": "assets/logo_defecto.svg", "publicSite": true};
// Solo se incorpora al configuracion.js de la copia pública.
(()=>{
  'use strict';
  const cfg=window.PAU_VISOR_CONFIG;
  const path=new URL('../../',document.currentScript.src).pathname;
  const key='pau:preferencias:1:'+path;
  const labels={sheet3D:'Enunciado en 3D',sheetOpacity:'Opacidad del enunciado',planePH:'Plano horizontal',
    planePV:'Plano vertical',orbit:'Órbita',labels:'Etiquetas',projectPH:'Proyecciones en PH',
    projectPV:'Proyecciones en PV',surfaceOpacity:'Opacidad de superficies'};
  const choices=k=>k==='sheetOpacity'?Array.from({length:19},(_,i)=>10+i*5):
    k==='surfaceOpacity'?[0,15,25,30,50,70,85,100]:[true,false];
  const base={...cfg.visualizacion};
  let saved={},available=true;
  try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{available=false}
  for(const k of Object.keys(labels)){
    if(choices(k).includes(saved[k]))cfg.visualizacion[k]=saved[k];
  }
  // Algunos visores antiguos cargan la configuración dos veces.
  function install(){
    if(document.getElementById('pau-student'))return;
    const button=document.createElement('button');
    button.id='pau-student';button.type='button';button.textContent='Mis ajustes';
    button.style.cssText='font:600 13px system-ui;color:#fff;background:#174565;border:1px solid #91c9e6;border-radius:8px;padding:8px 12px;cursor:pointer;flex:none;white-space:nowrap';
    const header=document.querySelector('header.portal-header,header.brand,.head-actions,header,.header');
    if(header)header.append(button);
    else{button.style.cssText+=';display:block;margin:6px 12px 6px auto';document.body.prepend(button)}
    const dialog=document.createElement('dialog');
    dialog.id='pau-prefs';
    dialog.setAttribute('aria-labelledby','pau-pref-title');
    dialog.innerHTML=`<style>
      #pau-prefs{font:15px/1.4 system-ui;color:#17364a;background:#f8fbff;border:0;border-radius:16px;padding:22px;width:min(470px,90vw);box-sizing:border-box;max-height:88dvh;overflow:auto}
      #pau-prefs::backdrop{background:#021522aa}
      #pau-prefs h2{color:#143951;font:700 21px system-ui;margin:0}
      #pau-prefs label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:9px 0;color:#17364a;font:14px system-ui;flex-wrap:wrap}
      #pau-prefs select,#pau-prefs button{font:14px system-ui;padding:8px;color:#143951;background:white;border:1px solid #acc1d1;border-radius:7px;cursor:pointer}
      #pau-prefs select{width:175px}
      #pau-prefs footer{display:flex;gap:7px;flex-wrap:wrap;margin-top:18px}
      #pau-prefs button[type=submit]{background:#145e57;color:white}
      </style><form><h2 id="pau-pref-title">Mis ajustes</h2>
      <p>Se guardan en este navegador para los visores compatibles. Guardar o restablecer recarga el ejercicio.</p>
      <div></div><footer><button type="submit">Guardar y recargar</button><button type="button" id="pau-reset">Restablecer</button><button type="button" id="pau-cancel">Cancelar</button></footer>
      <p role="status"></p></form>`;
    document.body.append(dialog);
    const form=dialog.querySelector('form');
    const text=v=>typeof v==='boolean'?(v?'Mostrar':'Ocultar'):v+' %';
    for(const [k,name] of Object.entries(labels)){
      const label=document.createElement('label'),select=document.createElement('select');
      label.textContent=name;select.name=k;
      select.add(new Option(base[k]==null?'Usar valor del visor':'Web · '+text(base[k]),''));
      for(const value of choices(k))select.add(new Option(text(value),String(value)));
      if(choices(k).includes(saved[k]))select.value=String(saved[k]);
      label.append(select);form.querySelector('div').append(label);
    }
    const warn=()=>dialog.querySelector('[role=status]').textContent='El navegador no permite guardar preferencias. Puedes cambiar los controles de este ejercicio.';
    if(!available)warn();
    button.onclick=()=>dialog.showModal();
    dialog.querySelector('#pau-cancel').onclick=()=>dialog.close();
    dialog.onclose=()=>{for(const select of form.querySelectorAll('select'))select.value=choices(select.name).includes(saved[select.name])?String(saved[select.name]):''};
    function persist(data){
      try{
        if(Object.keys(data).length)localStorage.setItem(key,JSON.stringify(data));
        else localStorage.removeItem(key);
      }catch{warn();return}
      location.reload();
    }
    form.onsubmit=e=>{
      e.preventDefault();
      const data={};
      for(const [k,v] of new FormData(form))if(v)data[k]=JSON.parse(v);
      persist(data);
    };
    dialog.querySelector('#pau-reset').onclick=()=>persist({});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});
  else install();
})();
