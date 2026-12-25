import type {Hand} from './gesture'
import {clamp,dist,type Anchor,type Pt} from './types'

export function onBody(p:Pt,a:Anchor){
 const x=(p.x-a.x)/a.w, height=(a.y-p.y)/a.w
 return Math.abs(x)<.52&&height>-.03&&height<.665-.79*x*x
}

// Work relative to the moving head or palm, so carrying isn't itself a stroke.
// The initial contact is soft. Further downward motion controls the pressure.
export class Contact {
 depth=0
 x=0
 tip?:Pt
 private start=0
 private last=-Infinity
 private lastStroke=-Infinity
 private travel=0
 private prev?:Pt
 reset(){
  this.tip=this.prev=undefined;this.depth=this.travel=this.x=0;this.last=-Infinity
 }
 update(points:Pt[],a:Anchor,t:number,manual=false){
  if(!manual&&t-this.last>.32)this.reset()
  const rel=(p:Pt)=>({x:(p.x-a.x)/a.w,y:(p.y-a.y)/a.w})
  let point:Pt|undefined,score=Infinity
  for(const p of points){
   const q=rel(p)
   if(this.prev){
    if(Math.abs(q.x)>.60||q.y<-.78||q.y>(manual?.62:.08))continue
   }else if(!onBody(p,a)||(!manual&&q.y>-.115))continue
   const d=this.prev?dist(q,this.prev):Math.hypot(q.x,q.y+.445)
   if(d<score){score=d;point=p}
  }
  if(!point){
   if(manual||t-this.last>.225)this.reset()
   return false
  }
  const r=rel(point),dt=t-this.last
  const prev=this.prev
  this.tip=point;this.last=t;this.prev=r
  if(!prev){
    this.start=Math.max(-.57,r.y);this.travel=0;this.lastStroke=t
    this.depth=.18;this.x=clamp(r.x*2,-.9,.9)
    return true
  }
  this.x+=(clamp(r.x*2,-.9,.9)-this.x)*(manual?1:.64)
  const down=Math.max(0,r.y-this.start-.026)
  const dx=Math.abs(r.x-prev.x)
  this.travel=Math.max(0,this.travel+Math.min(.14,dx)-.06*dt-.003)
  const stroke=this.travel>.095&&t-this.lastStroke>.2
  if(stroke){this.lastStroke=t;this.travel=0}
  this.depth=clamp(.17+down*2.9+(t-this.lastStroke<.13?.13:0),.13,1)
  return stroke
 }
 fingers(hands:Hand[],a:Anchor,t:number){
  const points=hands.flatMap(h=>h.open&&h.tips?h.tips:[h.tip])
  return this.update(points,a,t)
 }
}
