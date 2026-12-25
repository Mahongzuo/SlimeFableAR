import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Gesture,imagePoint,landmarks} from '../src/gesture'
import {Contact} from '../src/contact'
import {FaceDirector} from '../src/face'
const a={x:300,y:400,w:220}
const hand=(tip=300,py=400,open=true)=>({tip:{x:tip,y:287},palm:{x:300,y:py},size:115,open,facing:'palm' as const})
test('object-fit cover and mirrored camera projection',()=>{
 assert.deepEqual(imagePoint({x:.25,y:.5},1000,500,500,500,false),{x:0,y:250})
 assert.deepEqual(imagePoint({x:.25,y:.5},1000,500,500,500,true),{x:500,y:250})
 assert.equal(landmarks([],p=>p),null)
})
test('stationary finger, noise, fist and slow drift do not stroke or lift',()=>{
 const g=new Gesture()
 for(let i=0;i<60;i++)assert.equal(g.sample(hand(300+i*.3+Math.sin(i)*1.3,400,false),a,i/15,false),undefined)
})
test('10 deterministic trajectories, short loss, return without another pickup',()=>{
 for(let run=0;run<10;run++){
  const g=new Gesture()
  const touch=new Contact()
  let raised=0,stroke=0
  for(let k=0;k<18;k++){
   if(touch.fingers([hand(225+k*9,425,false)],a,k/15))stroke++
  }
  assert.ok(stroke>=2)
  for(let k=0;k<16;k++){
   if(g.sample(hand(300,405+Math.sin(k+run)*4),a,2+k/15,!!raised)==='lift'){assert.ok(k>=6);raised++}
  }
  assert.equal(raised,1)
  g.sample(hand(300,258),a,3.1,true)
  assert.equal(g.sample(null,a,3.21,true),undefined)
  assert.equal(g.sample(hand(300,251),a,3.27,true),undefined)
  for(let i=0;i<18;i++){
    const h=hand(300,406+Math.sin(run+i)*158)
    h.palm.x+=Math.cos(run+i)*180
    assert.equal(g.sample(h,a,3.48+i/15,true),undefined)
    assert.ok(Math.hypot(g.smooth!.palm.x-h.palm.x,g.smooth!.palm.y-h.palm.y)<4)
  }
  const closed={...hand(300,406,false),fist:true}
  for(let i=0;i<8;i++)assert.equal(g.sample(closed,a,5+i/15,true),undefined)
  assert.equal(g.sample(closed,a,5.6,true),'down')
  for(let k=0;k<15;k++)assert.notEqual(g.sample(hand(300,406),a,5.6+k/15,false),'lift')
 }
})
test('lost hand eventually releases',()=>{
 const g=new Gesture()
 g.sample(hand(),a,.2,true)
 assert.equal(g.sample(null,a,.32,true),undefined)
 assert.equal(g.sample(null,a,1.21,true),undefined)
 assert.ok(g.smooth)
 assert.equal(g.sample(null,a,2.3,true),undefined)
 assert.equal(g.sample(null,a,2.5,true),'down')
})
test('idle sleep and gentle wake',()=>{
 const f=new FaceDirector()
 for(let i=0;i<320;i++)f.update(1/30,[0,0,0],true,false,false)
 assert.equal(f.mood,'Sleep')
 f.pulse('Bliss',.6,75);f.update(.03,[0,0,0],true,true,false)
 assert.equal(f.mood,'Bliss')
})
test('blur during shaking cannot count as a deliberate fist, including brief missing frames',()=>{
 const g=new Gesture()
 g.sample(hand(),a,0,true)
 for(let i=1;i<=36;i++){
   const blurred={...hand(300,400+Math.sin(i*.42)*90,false),fist:true}
   assert.equal(g.sample(i===19?null:blurred,a,i/15,true),undefined)
 }
})
