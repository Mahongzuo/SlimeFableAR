import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Fluid} from '../src/fluid'
import {CarryMotion} from '../src/carry-motion'

for(const hz of [24,30,60]){
 test('catch and rebound on the palm at '+hz+' Hz',()=>{
  const m=new CarryMotion(),fluid=new Fluid()
  const frames:number[]=[]
  const a={x:300,y:390,w:230}
  for(let i=0;i<hz;i++){
   fluid.kick(m.sample(a,1/hz,false,false))
   fluid.update(1/hz,0,0)
   frames.push(fluid.height)
  }
  assert.ok(Math.min(...frames)<.68)
  assert.ok(Math.max(...frames)>1.14)
  assert.ok(Math.abs(fluid.height-1)<.03)
 })
}
test('a moving support gives lateral sway and a vertical kick, not during a press',()=>{
 const a={x:300,y:420,w:230},m=new CarryMotion()
 m.sample(a,.03,false,true)
 const kick=m.sample({...a,x:340,y:380},.03,false,true)
 assert.ok(kick>2&&m.lean>.02)
 assert.equal(m.sample(a,.03,true,true),0)
 m.reset()
 assert.equal(m.lean,0)
})
