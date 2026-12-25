// SlimeFableWeb src/slime/mobile-body.ts (mobile base mesh)
export function template(sides:number, bands:number) {
  const points:number[]=[];
  function point(i:number,j:number) {
    const a=i*2*Math.PI/sides,b=j*Math.PI/bands,y=Math.cos(b),r=Math.sin(b);
    points.push(r*Math.cos(a),y,r*Math.sin(a),1-.21*y, .11*Math.cos(6*a)*r*r);
  }
  for(let j=0;j<bands;j++)for(let i=0;i<sides;i++){
    if(j>0){point(i,j);point(i+1,j);point(i,j+1)}
    if(j<bands-1){point(i+1,j);point(i+1,j+1);point(i,j+1)}
  }
  return new Float32Array(points);
}
