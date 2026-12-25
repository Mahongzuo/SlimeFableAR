import {species} from './companions'
import * as T from 'three'

export function paper(w:number,h=w){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
export function ornament(i:number){
 const c=paper(320),g=c.getContext('2d')!
 g.scale(3.2,3.2);g.lineJoin=g.lineCap='round'
 const paint=(d:string,color:string|CanvasGradient,width=0,ink=species[i].ink)=>{
  const p=new Path2D(d);g.fillStyle=color;g.fill(p)
  if(width){g.strokeStyle=ink;g.lineWidth=width;g.stroke(p)}
 }
 const grad=(...colors:string[])=>{
  const a=g.createLinearGradient(24,14,67,90)
  colors.forEach((s,n)=>a.addColorStop(n/(colors.length-1),s));return a
 }
 if(i===0){
  paint('M18 99Q27 56 53 47L51 51Q29 65 22 99Z','#e3d44c',2)
  paint('M34 65C39 9 66 38 97 9Q80 58 34 65Z',grad('#ffec67','#95cf32','#397d39'),2)
  paint('M32 67Q54 46 95 72Q58 88 32 67Z',grad('#487a28','#e1d73b'),2)
  paint('M29 70Q46 50 88 23Q47 54 29 70','#fff7a9')
 }else if(i===1){
  paint('M47 98C19 95 10 72 23 46Q22 62 32 62C23 38 58 32 44 3Q77 20 66 53Q78 46 76 34C100 72 77 98 47 98Z',grad('#fff490','#ffac18','#ef5220','#c33121'),2.1)
  paint('M50 94Q19 88 34 63Q37 72 41 70Q36 59 58 32Q53 57 65 68L72 60Q79 85 50 94',grad('#fffc9c','#ffaf13'))
  paint('M46 91Q33 83 53 61Q51 70 59 76Q63 86 46 91','#fff7a0')
  paint('M34 49Q35 41 46 33L36 50','#ffecbe')
 }else if(i===2){
  paint('M53 5C65 32 87 46 81 70C75 107 17 100 18 64Q18 43 53 5Z',grad('#dffffd','#74efef','#159dd6','#4860b9'),2)
  paint('M24 57Q24 46 46 25Q33 43 31 58Q27 65 24 57','#ffffff')
  paint('M28 74Q50 94 75 68Q68 88 52 89Q35 90 28 74','#91ffff')
  for(const [x,y,r] of [[57,58,10],[44,72,5],[63,41,3]]){
   g.beginPath();g.arc(x,y,r,0,7);g.strokeStyle='#eeffff';g.lineWidth=1.3;g.stroke()
   g.beginPath();g.arc(x-r*.4,y-r*.45,r*.27,0,7);g.fillStyle='#fff';g.fill()
  }
 }else if(i===3){
  paint('M23 92L42 54L26 54L80 5L64 42L81 40L54 97Z',grad('#ffffad','#ffdf39','#ff981b'),2.8)
  paint('M71 17L42 50L52 48L30 86L43 55L32 52Z','#ffffdf')
  paint('M29 84L62 70L54 96L24 94Z','#8b74ee',2)
 }else if(i===4){
  paint('M33 96L7 55L10 33L29 39L43 58L39 24L59 4L71 29L65 60L81 41L96 37L95 58L68 95Z',grad('#fff1ad','#ffc82d','#cd6615'),2)
  paint('M40 25L59 6L55 32L42 84M10 35L23 48L35 91L10 55M66 66L94 40L82 58L64 91','#fff0a3')
  paint('M55 32L70 29L61 91L46 94M24 49L30 41L42 67L40 92','#d07027')
  paint('M24 50L13 39L27 46M57 28L60 12L68 28M65 59L61 88L56 90','#ffffca')
 }else{
  paint('M27 96Q21 41 80 5C57 37 50 66 84 76Q61 100 27 96',grad('#a6a0fa','#7e58d6','#352a73'),2.4)
  paint('M34 84Q28 46 71 17Q39 57 60 78Z','#ffdd84')
  paint('M76 34Q78 46 89 48Q78 49 76 62Q73 49 64 48Q74 46 76 34','#fff1a2',1.5)
 }
 return c
}
export class Crowns extends T.Group{
 private cached=new Map<number,T.Texture>()
 private parts=[-1,1].map(()=>new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false})))
 constructor(){
  super()
  for(const part of this.parts){part.center.set(.5,.055);part.renderOrder=6;this.add(part)}
 }
 pose(i:number,t:number,tilt:number,compression:number,w:number,position:(x:number)=>T.Vector3){
  this.visible=i!==0
  if(!this.visible)return
  if(!this.cached.has(i)){
   const tex=new T.CanvasTexture(ornament(i));tex.colorSpace=T.SRGBColorSpace;this.cached.set(i,tex)
  }
  const pair=i===3||i===5
  this.parts.forEach((s,n)=>{
   s.visible=pair||n===1
   if(!s.visible)return
   const sign=n?1:-1
   const x=pair?.34*sign:.065
   s.position.copy(position(x))
   const key=i*sign
   if(!this.cached.has(key)){
    const reflected=this.cached.get(i)!.clone()
    reflected.repeat.x=-1;reflected.offset.x=1;reflected.needsUpdate=true
    this.cached.set(key,reflected)
   }
   if(s.material.map!==this.cached.get(key)){s.material.map=this.cached.get(key)!;s.material.needsUpdate=true}
   const size=w*(pair?.192:i===4?.239:.212)
   s.scale.set(size,size*(1+Math.sin(t*(i===1?7:3))*.052+compression*(i===1?.72:-.4)),1)
   s.material.rotation=tilt*.75+.046*Math.sin(t*3+sign)
  })
 }
}