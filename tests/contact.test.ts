import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Fluid} from '../src/fluid'
import {Contact} from '../src/contact'
import {palmFacing,Gesture,selectHand,type Hand} from '../src/gesture'
const a={x:300,y:450,w:210}
const palm:Hand={tip:{x:320,y:310},palm:{x:300,y:450},open:true,facing:'palm',size:110,side:'Left'}
const finger:Hand={tip:{x:293,y:362},palm:{x:270,y:219},size:95,open:false,facing:'palm',side:'Right'}

test('raw winding, confidence and side distinguish palm from back on both hands',()=>{
 const ps=Array.from({length:21},()=>({x:.5,y:.68,z:0}))
 ps[5]={x:.64,y:.45,z:0};ps[17]={x:.39,y:.46,z:.02};ps[9].y=.41
 assert.equal(palmFacing(ps,900,700,'Right'),'palm')
 assert.equal(palmFacing(ps,900,700,'Left'),'back')
 for(const p of ps)p.x=1-p.x
 assert.equal(palmFacing(ps,900,700,'Left'),'palm')
 assert.equal(palmFacing(ps,900,700,'Right'),'back')
 assert.equal(palmFacing(ps,900,700,'Right',.51),'edge')
})
test('back, closed and edge views cannot lift even during a long hold',()=>{
 for(const h of [{...palm,open:false},{...palm,facing:'back' as const},{...palm,facing:'edge' as const}]){
   const g=new Gesture()
   for(let k=0;k<60;k++)assert.equal(g.sample(h,a,k/15,false,true),undefined)
   assert.equal(g.progress,0)
 }
})
test('hand ordering and short support loss do not swap the carrier',()=>{
 assert.equal(selectHand([finger,palm],palm,true),palm)
 assert.equal(selectHand([palm,finger],palm,true),palm)
 assert.equal(selectHand([finger],palm,true),null)
 const moved={...palm,palm:{x:690,y:200}}
 const other={...palm,side:'Right' as const}
 assert.equal(selectHand([other,moved],palm,true),moved)
 const flicker={...moved,side:'Right' as const}
 assert.equal(selectHand([flicker],palm,true),flicker)
})
test('carrying alone does not deepen a touch, pressing down does',()=>{
 const touch=new Contact()
 for(let k=0;k<16;k++)touch.update([{x:300,y:350+k*6}],{...a,y:450+k*6},k/15)
 assert.ok(touch.depth<.25)
 touch.update([{x:300,y:505}],{...a,y:540},16/15)
 assert.ok(touch.depth>.85)
 touch.update([],a,18/15)
 assert.ok(touch.depth>.85)
 touch.update([],a,20/15)
 assert.equal(touch.depth,0)
})
test('PBF flattens asymmetrically, expands, rebounds then sleeps',()=>{
 const f=new Fluid()
 for(let i=0;i<40;i++)f.update(1/30,1,.42)
 assert.ok(f.height<.5&&f.radius>1.35&&f.dent>.1&&f.tilt<-.02)
 let peak=0
 for(let i=0;i<90;i++){f.update(1/60,0,0);peak=Math.max(f.height,peak)}
 assert.ok(peak>1.045)
 assert.equal(f.height,1);assert.equal(f.radius,1)
})
