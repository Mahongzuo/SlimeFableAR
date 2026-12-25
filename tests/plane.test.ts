import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pose} from '../src/plane'
import {Gesture,landmarks} from '../src/gesture'

test('a camera orbit at constant radius changes view while the contact point stays centered',()=>{
 const a={x:360,y:270},f=648,p=.43
 for(const theta of [-1.1,-.3,0,.43,1.3]){
   // K R(theta) R(0)^-1 K^-1 expressed in pixel coordinates for a flat target.
   const c=Math.cos(theta),s=Math.sin(theta),sp=Math.sin(p),cp=Math.cos(p)
   const u=s*cp/f,v=cp/sp*(1-c)/f
   const H=[c+a.x*u,s/sp+a.x*v,0,-s*sp+a.y*u,c+a.y*v,0,u,v,1-u*a.x-v*a.y]
   H[2]=a.x-H[0]*a.x-H[1]*a.y;H[5]=a.y-H[3]*a.x-H[4]*a.y
   const q=pose(H,a,720,540)
   assert.ok(Math.hypot(q.x-a.x,q.y-a.y)<1e-6)
   assert.ok(Math.abs(q.view.yaw-theta)<.01)
   assert.ok(Math.abs(q.view.pitch-p)<.01)
   assert.ok(Math.abs(q.scale-1)<.001)
 }
})
test('a palm away from the landing point can invite the pet exactly once',()=>{
 const gesture=new Gesture(),anchor={x:180,y:300,w:170}
 const h={open:true,palm:{x:570,y:410},tip:{x:563,y:286},size:73,facing:'palm' as const}
 let lifts=0
 for(let n=0;n<40;n++){
  if(gesture.sample(n===5?null:h,anchor,n/14,lifts>0,true)==='lift')lifts++
 }
 assert.equal(lifts,1)
})
test('a sideways open hand with foreshortening remains open in depth',()=>{
 const points=Array.from({length:21},()=>({x:.5,y:.5,z:0}))
 for(const i of [5,9,13,17])for(let j=0;j<4;j++)points[i+j]={x:.45+.007*(i-5),y:.4-j*.005,z:-.04-j*.033}
 assert.ok(landmarks(points,p=>({x:p.x*500,y:p.y*500}))?.open)
})