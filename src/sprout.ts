import * as T from 'three'
// Longitudinal cross-sections manually verified against the 852 x 1846 supplied artwork.
// Each row contains the x, top and bottom of the leaf blade in the original painting.
const large=[
 [507,1216,1222],[512,1196,1221],[516,1183,1219],[520,1176,1216],[528,1165,1211],
 [536,1157,1207],[544,1151,1205],[552,1146,1203],[560,1142,1201],[568,1139,1200],
 [576,1137,1199],[584,1135,1199],[592,1134,1199],[600,1133,1199],[608,1133,1198],
 [616,1133,1197],[624,1134,1195],[632,1135,1193],[640,1135,1190],[648,1135,1186],
 [656,1135,1181],[664,1134,1174],[672,1132,1166],[680,1130,1155],[688,1126,1142],
 [696,1123,1133],[704,1120,1125],[712,1118.5,1120],[715,1118,1118]]
const small=[
 [508,1228,1239],[516,1225,1234],[520,1222,1231],[528,1219,1227],[536,1217,1224],
 [544,1215,1223],[552,1214,1223],[560,1215,1224],[568,1215,1227],[576,1213,1231],
 [584,1211,1236],[592,1209,1240],[600,1207,1244],[608,1207,1246],[616,1207,1248],
 [624,1207,1249],[632,1209,1249],[640,1211,1248],[648,1214,1246],[656,1217,1242],
 [664,1218,1238],[672,1218,1233],[680,1217,1227],[688,1215,1222],[696,1214,1216],[698,1214,1214]]
const stem=[[483,1246,1251],[489,1239,1252],[496,1231,1249],[504,1220,1241],
 [509,1210,1237],[513,1204,1233],[518,1202,1226],[522,1202,1214]]
function blade(rows:number[][],map:T.Texture,kind:number){
 const geo=new T.BufferGeometry(),positions:number[]=[],index:number[]=[],coords:number[]=[]
 const bands=8, stride=bands+1
 rows.forEach(([x,top,bottom],i)=>{
   for(let k=0;k<=bands;k++){
     const v=k/bands,y=top+(bottom-top)*v
     const length=(x-rows[0][0])/(rows.at(-1)![0]-rows[0][0])
     const z=(bottom-top)*Math.sin(v*Math.PI)*.18+18*Math.sin(length*Math.PI)+(kind===1?1:-1)*(v-.5)*Math.sin(length*Math.PI)*26
     positions.push(x-488,1248-y,z)
     coords.push(x/852,1-y/1846)
     if(i&&k){const j=i*stride+k;index.push(j-stride-1,j-stride,j,j-stride-1,j,j-1)}
   }
 })
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
 geo.setIndex(index)
 const u={art:{value:map},flex:{value:0},kind:{value:kind}}
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
 vertexShader:`varying vec2 coord;
 uniform float flex,kind;
 void main(){
   coord=uv;
   vec3 p=position;
   float s=clamp((p.x-22.)/200.,0.,1.);
   p.y+=flex*s*s;
   p.z+=s*flex*.36;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`varying vec2 coord;uniform sampler2D art;
 void main(){vec3 c=texture2D(art,coord).rgb;
 if(c.b>c.g+.01)discard;
 gl_FragColor=vec4(c,1.);}`})
 const mesh=new T.Mesh(geo,mat);mesh.renderOrder=5+kind;mesh.frustumCulled=false
 // A second indexed line follows the flexing blade tips.
 const edge=new T.BufferGeometry()
 const border=[...rows.map((_,i)=>i*stride),...rows.map((_,i)=>i*stride+bands).reverse()]
 edge.setAttribute('position',geo.getAttribute('position'));edge.setAttribute('uv',geo.getAttribute('uv'));edge.setIndex(border)
 const rim=new T.LineLoop(edge,new T.ShaderMaterial({uniforms:u,vertexShader:mat.vertexShader,
  fragmentShader:'void main(){gl_FragColor=vec4(.23,.33,.07,.92);}',transparent:true,depthWrite:false}))
 rim.renderOrder=kind===0?5:8;mesh.add(rim)
 return mesh
}
export class Sprout extends T.Group{
 private top;private lower;private bend=0;private velocity=0;private last=0
 constructor(map:T.Texture){
  super()
  this.top=blade(large,map,1);this.lower=blade(small,map,2)
  this.add(blade(stem,map,0),this.top,this.lower)
 }
 pose(x:number,y:number,scale:number,t:number,lean:number,squash:number){
  const dt=Math.max(0,Math.min(.04,t-this.last));this.last=t
  const wanted=lean*1.5+squash*.8
  this.velocity+=(125*(wanted-this.bend)-14*this.velocity)*dt
  this.bend+=this.velocity*dt
  this.position.set(x,y,23*scale);this.scale.setScalar(scale)
  this.rotation.z=this.bend+.022*Math.sin(t*2.7)
  this.rotation.y=.22+.08*Math.sin(t*2.1)
  this.top.rotation.x=.38+.04*Math.sin(t*1.9)
  this.lower.rotation.x=-.56+.06*Math.cos(t*2.5)
  this.top.material.uniforms.flex.value=4*Math.sin(t*3.4)-this.velocity*9
  this.lower.material.uniforms.flex.value=6*Math.sin(t*3.4-.72)-this.velocity*11
 }
}