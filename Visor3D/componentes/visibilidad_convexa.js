// Cada cara delimita el semiespacio n·X <= h. Devuelve el intervalo exacto
// de P(t)=A+t(B-A) dentro del sólido o tapado por él en vista ortográfica.
window.PAUIntervaloConvexo=function(faces,A,B,eye=null){
 const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
 const upper=[],lower=[[0,0]],constraints=[];
 const eps=1e-9;
 for(const {n,h} of faces){
   const a=h-dot(n,A),b=dot(n,A)-dot(n,B),d=eye?dot(n,eye):0;
   // Existe una profundidad λ>=0 hacia la cámara si todas las cotas
   // inferiores de λ son menores o iguales que todas las superiores.
   if(Math.abs(d)<eps)constraints.push([a,b]);
   else (d>0?upper:lower).push([a/d,b/d]);
 }
 for(const [x,y] of upper)for(const [u,v] of lower)constraints.push([x-u,y-v]);
 let lo=0,hi=1;
 for(const [a,b] of constraints){
   if(Math.abs(b)<eps){if(a < -eps)return null}
   else if(b>0)lo=Math.max(lo,-a/b);
   else hi=Math.min(hi,-a/b);
 }
 return hi-lo>eps?[lo,hi]:null;
};
