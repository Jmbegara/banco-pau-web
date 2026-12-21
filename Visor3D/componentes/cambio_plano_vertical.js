// Proyección ortogonal sobre un plano vertical y giro rígido alrededor de su LT.
// normal apunta al lado del abatimiento. Las coordenadas usan Z como cota.
window.PAUCambioVertical = function (origen, normal) {
  const size = Math.hypot(normal.x, normal.y);
  if (!size || normal.z !== 0 || origen.z !== 0) throw Error('Se requiere una normal horizontal y origen en PH');
  const nx = normal.x / size, ny = normal.y / size;
  function pie(p) {
    const d = (p.x-origen.x)*nx + (p.y-origen.y)*ny;
    return {x:p.x-d*nx,y:p.y-d*ny,z:0};
  }
  function girar(p, fraccion, cotaEje=0) {
    const angulo = Math.PI/2 * fraccion;
    const avance = (p.z-cotaEje)*Math.sin(angulo);
    return {x:p.x+avance*nx,y:p.y+avance*ny,z:cotaEje+(p.z-cotaEje)*Math.cos(angulo)};
  }
  function proyectar(p, fraccion=0) {
    return girar({...pie(p),z:p.z},fraccion);
  }
  return {pie, girar, proyectar};
};
