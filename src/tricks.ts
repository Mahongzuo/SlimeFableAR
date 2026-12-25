import type {Pet} from './pet'
import {clamp,dist,type Pt} from './types'
const tau=2*Math.PI
export class Tricks{
 private popped=new Set<number>()
 private bubbles:(Pt&{r:number,index:number})[]=[]
 start(){this.popped.clear();this.bubbles=[]}
 pop(p:Pt){
  const hit=this.bubbles.find(b=>dist(b,p)<b.r+10)
  if(!hit)return false
  this.popped.add(hit.index);return true
 }
 draw(g:CanvasRenderingContext2D,pet:Pet,t:number,low:boolean){
  const age=t-pet.skillAt,i=pet.gel.index
  this.bubbles=[]
  if(age<0||age>(i===2?4:2.4))return
  const a=pet.screen,m=pet.gel.mouth,w=a.w
  const u=Math.min(1,age/2.4)
  const total=low?9:17
  g.save();g.lineCap='round'
  g.globalAlpha=clamp(Math.min(age,(i===2?4:2.4)-age)*5,0,1)
  if(i===2){
   for(let n=0;n<7;n++){
    const life=age-n*.24
    if(life<0||life>2.35||this.popped.has(n))continue
    const x=m.x+w*Math.sin(life*3+n)*Math.min(life,.46),y=m.y-life*w*.32
    const r=clamp(w*(.064+n%3*.019),16,45)*Math.min(1,life*4,(2.35-life)*4)
    this.bubbles.push({x,y,r,index:n})
    g.fillStyle='#a6faff55';g.strokeStyle='#f0fffe';g.lineWidth=2
    g.beginPath();g.arc(x,y,r,0,tau);g.fill();g.stroke()
    g.beginPath();g.arc(x,y,r*.72,3.68,4.62);g.lineWidth=4;g.stroke()
   }
  }else if(i===5){
   const k=clamp(Math.min(age,2.4-age)*3,0,1)
   const r=w/(1-.92*k)*.212*k
   g.translate(a.x,a.y-r);g.rotate(-.23)
   g.fillStyle='#ffdf83';g.strokeStyle='#552e60';g.lineWidth=2.5
   g.beginPath();g.arc(0,0,r,-1.2,1.2,true);g.quadraticCurveTo(-r*.73,0,r*Math.cos(1.2),-r*Math.sin(1.2));g.fill();g.stroke()
   g.fillStyle='#552e60'
   for(const x of [-.67,-.34]){
    g.beginPath();g.ellipse(x*r,.02*r,.045*r,r*(Math.cos(age*6)>.91?.016:.098),0,0,tau);g.fill()
   }
  }else if(i===3){
   g.translate(a.x,a.y-w*.67);g.shadowBlur=9;g.shadowColor='#f5bc38'
   g.beginPath()
   for(let n=0;n<=84;n++){
    const q=n*tau/84,s=w*(.013+.003*Math.sin(12*t)+.001*Math.sin(n*63+t*28))
    g.lineTo(s*16*Math.sin(q)**3,-s*(13*Math.cos(q)-5*Math.cos(2*q)-2*Math.cos(3*q)-Math.cos(4*q)))
   }
   g.lineWidth=6;g.strokeStyle='#ffbb3e';g.stroke();g.lineWidth=2.5;g.strokeStyle='#ffffd7';g.stroke()
  }else for(let n=0;n<total;n++){
   const q=n*tau/total+u*tau
   const v=clamp((age-(i===1?.29:i===4?.39:0))/1.6,0,1)
   if(i&&(!v||v>=1))continue
   const x=i===0?a.x+Math.cos(q)*w*.6:i===1?m.x+w*.49*v*Math.cos(q):a.x+Math.cos(q-u*tau)*w*(.4+.39*v)
   const y=i===0?a.y-w*(.06+.75*u+.15*Math.sin(q)):i===1?m.y+w*v*(.48*Math.sin(q)-.32):a.y-w*(Math.sin(v*Math.PI)*(.22+n%4*.1)+.06*Math.sin(q))
   g.save();g.translate(x,y);g.rotate(q+t*4)
   g.fillStyle=i===0?(n%2?'#96c843':'#cedb61'):i===1?(n%2?'#ff6923':'#ffd342'):'#ffcf72'
   g.strokeStyle=i===0?'#427029':'#a85627';g.lineWidth=1.4
   const r=w*.047*(i?Math.sin(Math.PI*v):1)
   g.beginPath();g.moveTo(0,-r)
   if(!i){g.quadraticCurveTo(-r,0,0,r);g.quadraticCurveTo(r,0,0,-r)}
   else{g.lineTo(r*.53,0);g.lineTo(0,r);g.lineTo(-r*.53,0);g.closePath()}
   g.fill();g.stroke();g.restore()
  }
  g.restore()
 }
}