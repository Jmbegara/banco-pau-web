/* PAU · Sólidos 3D v1
 * Componente general para sólidos poliédricos convexos dibujados en Canvas.
 * Opacidad de caras y aristas ocultas según la cámara; sin WebGL ni dependencias.
 */
(function(root){
  'use strict';
  if(root.PAUSolidos3D)return;
  const modes=new Set(['todas','discontinuas','solo_vistas']);
  const $=id=>document.getElementById(id);
  const centroid=(pts)=>{
    let x=0,y=0,z=0;
    for(const p of pts){x+=p.x;y+=p.y;z+=p.z}
    return {x:x/pts.length,y:y/pts.length,z:z/pts.length};
  };
  const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
  const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
  function isFrontFace(indices,normal,vertices,camera){
    const p=centroid(indices.map(i=>vertices[i]));
    return dot(normal,sub(camera,p))>=-1e-8;
  }
  function isEdgeVisible(a,b,geometry){
    const {vertices,faces,normals,camera}=geometry;
    return faces.some((indices,k)=>indices.includes(a)&&indices.includes(b)&&isFrontFace(indices,normals[k],vertices,camera));
  }
  function isVertexVisible(i,geometry){
    const {vertices,faces,normals,camera}=geometry;
    return faces.some((indices,k)=>indices.includes(i)&&isFrontFace(indices,normals[k],vertices,camera));
  }
  function create(options){
    if(typeof options?.redraw!=='function')throw Error('PAUSolidos3D: falta redraw');
    const holder=$('tab-construction');
    if(!holder)throw Error('PAUSolidos3D: no existe la pestaña Construcción');
    const defaults={opacity:20,edges:'todas'};
    const state={...defaults,...(options.defaults||{})};
    const details=document.createElement('details');details.className='control-section';details.id='pau-solid-controls';
    const summary=document.createElement('summary');summary.textContent='Sólido: opacidad y aristas ocultas';
    const body=document.createElement('div');body.className='control-section-body';
    const note=document.createElement('p');note.textContent='Solo afecta al objeto 3D. No modifica las proyecciones sobre PH/PV ni la solución del enunciado.';
    note.style.cssText='margin:0 0 12px;color:#b6ccde;font-size:.8rem;line-height:1.4';
    const label=document.createElement('label');label.textContent='Opacidad de las caras';label.htmlFor='pau-solid-opacity';label.style.cssText='font-size:.84rem;color:#e0eef9;display:block;margin-bottom:8px';
    const sliderRow=document.createElement('div');sliderRow.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap';
    const slider=document.createElement('input');slider.type='range';slider.id='pau-solid-opacity';slider.min='0';slider.max='100';slider.step='5';slider.value=String(state.opacity);slider.style.cssText='flex:1;min-width:120px;accent-color:#eeb47c';
    const val=document.createElement('span');val.style.cssText='min-width:42px;text-align:right;font-weight:700;color:#fff';val.textContent=state.opacity+'%';
    sliderRow.append(slider,val);
    const buttons=document.createElement('div');buttons.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:9px 0 14px';
    function action(text,opacity){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=text;b.addEventListener('click',()=>{state.opacity=opacity;slider.value=String(opacity);val.textContent=opacity+'%';options.redraw()});return b;}
    buttons.append(action('Opaco 100%',100),action('Semitransparente 20%',20));
    slider.addEventListener('input',()=>{state.opacity=Number(slider.value);val.textContent=state.opacity+'%';options.redraw()});
    const edgeLabel=document.createElement('label');edgeLabel.textContent='Aristas del sólido';edgeLabel.htmlFor='pau-solid-edges';edgeLabel.style.cssText='font-size:.84rem;color:#e0eef9;display:block;margin:3px 0 8px';
    const sel=document.createElement('select');sel.id='pau-solid-edges';sel.style.cssText='width:100%;padding:9px;color:#e9f4ff;background:#1a2b40;border:1px solid #43546a;border-radius:8px;font:inherit';
    for(const [value,text] of [['todas','Todas continuas (actual)'],['discontinuas','Ocultas discontinuas'],['solo_vistas','Solo aristas vistas']]){const item=document.createElement('option');item.value=value;item.textContent=text;sel.appendChild(item)}
    sel.value=modes.has(state.edges)?state.edges:'todas';
    sel.addEventListener('change',()=>{state.edges=sel.value;options.redraw()});
    const reminder=document.createElement('p');reminder.style.cssText='font-size:.75rem;color:#9ebad0;line-height:1.42;margin:10px 0 0';
    reminder.textContent='Las aristas vistas y ocultas se recalculan al girar la cámara. Las líneas auxiliares se controlan desde sus casillas habituales.';
    body.append(note,label,sliderRow,buttons,edgeLabel,sel,reminder);details.append(summary,body);
    holder.appendChild(details);
    function drawEdges(geometry){
      if(!geometry||!Array.isArray(geometry.edges))return;
      const visible=[],hidden=[];
      for(const [a,b] of geometry.edges){(isEdgeVisible(a,b,geometry)?visible:hidden).push([a,b]);}
      const line=geometry.line;
      if(state.edges!=='solo_vistas')for(const [a,b] of hidden){
        const dash=state.edges==='discontinuas'?[8,6]:[];
        line(geometry.vertices[a],geometry.vertices[b],state.edges==='discontinuas'?'#9cb2c8':'#ffbd73',state.edges==='discontinuas'?1.8:2.1,dash);
      }
      for(const [a,b] of visible)line(geometry.vertices[a],geometry.vertices[b],'#ffbd73',2.25,[]);
    }
    return {state,drawEdges,isEdgeVisible,isVertexVisible,details};
  }
  root.PAUSolidos3D={create,isEdgeVisible,isVertexVisible};
})(window);
