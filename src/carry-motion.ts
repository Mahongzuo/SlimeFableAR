import {clamp,mix,type Anchor} from './types'

// Measure velocity in body widths per second for both pointer and camera.
export class CarryMotion {
 private last?:Anchor
 private vx=0;private vy=0
 private turn=0
 private quiet=0
 lean=0
 reset(){
  this.last=undefined;this.vx=this.vy=this.turn=this.lean=this.quiet=0
 }
 sample(a:Anchor,dt:number,touched:boolean,live:boolean){
  const last=this.last
  this.last={...a}
  if(!last)return 9.8
  const s=Math.max(1,a.w)*Math.max(.008,dt)
  const damp=1-Math.exp(-dt*(live?15:26))
  const vx=mix(this.vx,clamp((a.x-last.x)/s,-5,5),damp)
  const vy=mix(this.vy,clamp((a.y-last.y)/s,-5,5),damp)
  const dx=vx-this.vx,dy=vy-this.vy
  this.vx=vx;this.vy=vy
  this.quiet=touched||Math.hypot(vx,vy)>.33?0:this.quiet+dt
  // Horizontal changes swing the crown and sprout past the resting centre.
  this.turn+=dx*(touched?.38:1.7)
  const n=Math.ceil(dt*120),h=dt/n
  for(let i=0;i<n;i++){
   this.turn-=h*(211*this.lean+9.4*this.turn)
   this.lean=clamp(this.lean+h*this.turn,-.37,.37)
  }
  if(touched)return 0
  if(this.quiet>2.1){this.quiet=0;return 3.2}
  if(Math.abs(dy)+Math.abs(dx)<(live?.115:.027))return 0
  return clamp(-dy*1.8+Math.abs(dx)*.68,-5.6,6.3)
 }
}
