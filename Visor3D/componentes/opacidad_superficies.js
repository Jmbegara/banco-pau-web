/* Banco PAU · Control compartido de opacidad de superficies, version 1.
   Solo UI y valores; la geometria de cada adaptador sigue siendo independiente.
   Compatible con scripts locales file:// (no fetch). */
(function(root){
  'use strict';
  if(root.PAUOpacidadSuperficies)return;
  function cap(n){return Math.max(0,Math.min(100,Number(n)||0));}
  function create(config){
    const host=document.getElementById('tab-construction');
    if(!host)throw new Error('No existe la pestaña Construccion');
    if(host.querySelector('#pau-opacity-panel'))throw new Error('El panel de opacidad ya existe');
    if(!config||!Array.isArray(config.items)||!config.items.length)throw new Error('Faltan superficies configuradas');
    const values=Object.create(null),sliders=Object.create(null),outputs=Object.create(null);
    const panel=document.createElement('details');panel.id='pau-opacity-panel';panel.className='control-section';panel.open=false;
    const header=document.createElement('summary');header.textContent='Opacidad de superficies 3D';
    const body=document.createElement('div');body.className='control-section-body';
    const description=document.createElement('p');description.textContent='Afecta solo a las superficies del visor espacial; no cambia las proyecciones sobre PH/PV ni las soluciones dibujadas en el enunciado.';
    description.style.cssText='color:#b7ccdf;font-size:.82rem;line-height:1.5;margin:0 0 12px';body.appendChild(description);
    function update(id,v,fire){
      values[id]=cap(v);
      if(sliders[id])sliders[id].value=String(values[id]);
      if(outputs[id])outputs[id].textContent=values[id]+' %';
      if(fire&&typeof config.onChange==='function')config.onChange(id,values[id]);
    }
    for(const item of config.items){
      const id=String(item.id);
      if(Object.prototype.hasOwnProperty.call(values,id))throw new Error('Opacidad duplicada: '+id);
      values[id]=cap(item.value);
      const row=document.createElement('div');row.style.cssText='margin-bottom:16px';
      const label=document.createElement('label');label.textContent=item.label;label.htmlFor='pau-opacity-'+id;label.style.cssText='color:#eef5ff;display:block;font-size:.88rem;margin-bottom:8px';
      const controls=document.createElement('div');controls.style.cssText='display:flex;gap:12px;align-items:center';
      const slider=document.createElement('input');slider.type='range';slider.id='pau-opacity-'+id;slider.min='0';slider.max='100';slider.step='1';slider.value=String(values[id]);slider.style.cssText='width:100%;flex:1;accent-color:#6dd2f7';
      const output=document.createElement('output');output.style.cssText='min-width:48px;text-align:right;color:#f1f7fc;font-weight:700';output.textContent=values[id]+' %';
      slider.addEventListener('input',()=>update(id,slider.value,true));sliders[id]=slider;outputs[id]=output;
      controls.append(slider,output);
      const buttons=document.createElement('div');buttons.style.cssText='display:flex;flex-wrap:wrap;gap:7px;margin-top:8px';
      for(const [title,pct] of [['Opaco',100],['Transparente',0],['Original',values[id]]]){
        const btn=document.createElement('button');btn.type='button';btn.textContent=title;btn.className='btn';
        btn.style.cssText='font-size:.75rem;padding:6px 9px';btn.addEventListener('click',()=>update(id,pct,true));buttons.appendChild(btn);
      }
      row.append(label,controls,buttons);body.appendChild(row);
    }
    if(config.note){const n=document.createElement('p');n.textContent=config.note;n.style.cssText='font-size:.76rem;color:#acc6da;line-height:1.5;margin:0';body.appendChild(n)}
    panel.append(header,body);host.appendChild(panel);
    return {panel,get:id=>values[id],set:(id,value,notify=false)=>{
      if(!Object.prototype.hasOwnProperty.call(values,id))return;
      update(id,value,notify);
    }};
  }
  // Para los conos, mantiene los dos tonos existentes al abrir; al llegar a 100%, ambos son opacos.
  function alpha(id,initial,current,secondaryRatio=1){
    const p=cap(current)/100,p0=cap(initial)/100,r=Math.max(0,Math.min(1,secondaryRatio));
    const blend=p<=p0?r:r+(1-r)*(p-p0)/Math.max(1e-6,1-p0);
    return +(p*blend).toFixed(5);
  }
  root.PAUOpacidadSuperficies={create,alpha};
})(window);
