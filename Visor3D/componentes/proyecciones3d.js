/* Banco PAU - Proyecciones 3D sobre PH y PV, módulo común v2.
   Funciona desde file://. Colores de solución seleccionables por el profesor. */
(function (root) {
  'use strict';
  if (root.PAUProyecciones3D) return;
  const defaults={datos:false,solucion:false,auxiliares:false,ph:true,pv:true,etiquetas:true,proyectantes:false,ocultas:true,colorSolucion:'#ffb875'};
  const captions={ph:'Dibujar sobre PH',pv:'Dibujar sobre PV',datos:'Datos del enunciado',solucion:'Proyecciones de la solución',auxiliares:'Auxiliares',proyectantes:'Proyectantes desde el objeto',etiquetas:'Etiquetas A₁, A₂…',ocultas:'Aristas ocultas discontinuas'};
  const styles={datos:{PH:'#65e9c5',PV:'#c9adff',weight:2.5},solucion:{PH:'#ffb875',PV:'#ffb875',weight:2.3},auxiliares:{PH:'#b1e5e1',PV:'#ded4ff',weight:1.5}};
  const labelSuffix={PH:'₁',PV:'₂'};
  const project=(p,plane)=>plane==='PH'?{x:p.x,y:p.y,z:0}:{x:p.x,y:0,z:p.z};
  function makeCheck(key,value,onChange){
    const label=document.createElement('label');label.className='check';label.style.cssText='display:flex;align-items:center;gap:8px;min-height:28px;cursor:pointer';
    const input=document.createElement('input');input.type='checkbox';input.checked=value;input.id='projection3d-'+key;
    const text=document.createElement('span');text.textContent=captions[key];label.append(input,text);
    input.addEventListener('change',()=>onChange(key,input.checked));return label;
  }
  function initUI(state,onChange){
    const holder=document.getElementById('tab-construction');if(!holder)throw Error('No se encuentra pestaña Construcción');
    const pane=document.createElement('details');pane.className='control-section pau-3d-projections';pane.open=false;pane.id='projection3d-panel';
    const summary=document.createElement('summary');summary.textContent='Proyecciones sobre PH y PV';
    const body=document.createElement('div');body.className='control-section-body';
    const note=document.createElement('p');note.textContent='Muestra el diédrico sobre PH y PV. La solución superpuesta al enunciado se controla independientemente.';
    note.style.cssText='color:#bad5e9;font-size:.8rem;line-height:1.45;margin:0 0 11px';body.appendChild(note);
    const checks=document.createElement('div');checks.className='checks';checks.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 13px';
    for(const key of ['ph','pv','datos','solucion','auxiliares','proyectantes','etiquetas','ocultas'])checks.appendChild(makeCheck(key,state[key],onChange));
    body.appendChild(checks);
    const colorRow=document.createElement('div');colorRow.style.cssText='display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:13px 0 4px';
    const colorLabel=document.createElement('label');colorLabel.textContent='Color de las proyecciones de solución';colorLabel.htmlFor='projection3d-color';colorLabel.style.cssText='font-size:.83rem;color:#dcecf8';
    const color=document.createElement('input');color.type='color';color.id='projection3d-color';color.value=state.colorSolucion;color.title='Cambiar color de la solución sobre PH y PV';color.style.cssText='width:49px;height:30px;padding:2px;cursor:pointer;background:transparent;border:1px solid #637c91;border-radius:6px';
    color.addEventListener('input',()=>onChange('colorSolucion',color.value));
    const reset=document.createElement('button');reset.type='button';reset.textContent='Color original';reset.className='btn';reset.style.cssText='font-size:.78rem;padding:6px 9px';
    reset.addEventListener('click',()=>{color.value=defaults.colorSolucion;onChange('colorSolucion',color.value)});
    colorRow.append(colorLabel,color,reset);body.appendChild(colorRow);
    const legend=document.createElement('p');legend.style.cssText='margin:10px 0 0;font-size:.75rem;color:#a8c7d9;line-height:1.45';legend.textContent='Datos: verde agua/violeta · Solución: color configurable · Auxiliares: tono suave. Respeta el paso de construcción.';
    body.appendChild(legend);pane.append(summary,body);holder.appendChild(pane);return pane;
  }
  function create(config){
    if(!config||typeof config.getGeometry!=='function'||typeof config.getStage!=='function'||!config.draw)throw Error('Faltan los parámetros de las proyecciones 3D');
    const state={...defaults,...(config.defaults||{})};
    const refresh=()=>{if(typeof config.redraw==='function')config.redraw()};
    const panel=initUI(state,(key,val)=>{state[key]=val;refresh()});
    const stats={points:0,segments:0,projectors:0};
    function render(){
      Object.keys(stats).forEach(key=>stats[key]=0);
      if((!state.datos&&!state.solucion&&!state.auxiliares)||(!state.ph&&!state.pv))return;
      const geometry=config.getGeometry();if(!geometry)return;
      const points=Array.isArray(geometry.points)?geometry.points:[];
      const segments=Array.isArray(geometry.segments)?geometry.segments:[];
      const stage=Number(config.getStage());
      for(const plane of ['PH','PV']){
        if(!state[plane.toLowerCase()])continue;
        if(typeof config.visiblePlane==='function'&&!config.visiblePlane(plane))continue;
        function sty(type){return type==='solucion'?{[plane]:state.colorSolucion,weight:styles.solucion.weight}:styles[type]||styles.solucion}
        for(const item of segments){
          const type=item.type||'solucion';if(!state[type]||Number(item.step||1)>stage)continue;
          if(Array.isArray(item.planes)&&!item.planes.includes(plane))continue;
          const hidden=Boolean(plane==='PH'?item.hiddenPH:item.hiddenPV);if(hidden&&!state.ocultas)continue;
          const dash=hidden?[7,6]:(type==='auxiliares'?[4,5]:[]),style=sty(type);
          config.draw.line(project(item.a,plane),project(item.b,plane),style[plane],style.weight,dash);stats.segments++;
        }
        const grouped=new Map();
        for(const item of points){
          const type=item.type||'solucion';if(!state[type]||Number(item.step||1)>stage)continue;
          if(Array.isArray(item.planes)&&!item.planes.includes(plane))continue;
          const q=project(item.p,plane),key=[q.x,q.y,q.z].map(x=>Math.round(x*1000)).join(':');
          const existing=grouped.get(key);
          if(existing){if(!existing.names.includes(item.name))existing.names.push(item.name);if(type==='solucion')existing.type=type;}
          else grouped.set(key,{p:q,names:[item.name],type});
          if(state.proyectantes&&type!=='auxiliares'&&Math.hypot(item.p.x-q.x,item.p.y-q.y,item.p.z-q.z)>1e-6){
            config.draw.line(item.p,q,plane==='PH'?'rgba(92,226,190,.48)':'rgba(197,166,255,.52)',1.15,[5,5]);stats.projectors++;
          }
        }
        for(const g of grouped.values()){
          const style=sty(g.type);config.draw.point(g.p,4.3,style[plane]);stats.points++;
          if(state.etiquetas)config.draw.label(g.names.join('≡')+labelSuffix[plane],g.p,style[plane],7,plane==='PH'?16:-11);
        }
      }
    }
    return {state,panel,render,stats};
  }
  root.PAUProyecciones3D={create,project};
})(window);
