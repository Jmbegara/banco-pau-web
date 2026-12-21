// Proyección afín de recortes del enunciado sobre planos de una cámara ortográfica.
// Las coordenadas de la imagen se conservan al girar y al cambiar el zoom.
window.PAULaminaVistas = function(anchor, image, redraw, title, separated=false){
  const row=document.createElement('div');
  row.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;font:13px system-ui;color:inherit;padding:5px 0;flex-basis:100%';
  row.innerHTML='<label><input id="sheetShow" type="checkbox" checked> Enunciado 3D</label>'+
    '<label style="display:flex;align-items:center;gap:6px">Opacidad <input style="width:92px" id="sheetOpacity" type="range" min="10" max="100" step="5" value="25"><output>25 %</output></label>'+
    (separated?'<label><input type="checkbox" id="sheetSeparate"> Separar vistas</label>':'');
  row.title=title;
  anchor.parentNode.insertBefore(row,anchor.nextSibling);
  const visible=row.querySelector('#sheetShow'), alpha=row.querySelector('#sheetOpacity');
  row.oninput=()=>{row.querySelector('output').textContent=alpha.value+' %';redraw()};
  image.addEventListener('load',redraw);
  function paint(ctx,project,rect,world){
    if(!visible.checked||!image.naturalWidth)return;
    const [x,y,w,h]=rect;
    const [a,b]=project(world(x,y)),[c,d]=project(world(x+w,y)),[e,f]=project(world(x,y+h));
    if(Math.abs((c-a)*(f-b)-(d-b)*(e-a))<0.01)return;
    ctx.save();
    ctx.globalAlpha=Number(alpha.value)/100;
    ctx.transform((c-a)/w,(d-b)/w,(e-a)/h,(f-b)/h,a,b);
    ctx.drawImage(image,x,y,w,h,0,0,w,h);
    ctx.restore();
  }
  return {paint, separated:()=>row.querySelector('#sheetSeparate')?.checked};
};
