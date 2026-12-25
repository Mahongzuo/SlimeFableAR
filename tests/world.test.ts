import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {Camera} from '../src/camera'

test('XR keeps a tabletop hit in world coordinates across a physical orbit, zoom and pan',()=>{
 const camera=new Camera({} as HTMLElement)
 const target=new Vector3(0,.71,0)
 const eye=new PerspectiveCamera(60,4/3,.01,100)
 const orbit=(a:number,k=1)=>{
   eye.position.set(k*Math.sin(a),target.y+k*.5,k*Math.cos(a))
   eye.lookAt(target);eye.updateMatrixWorld()
 }
 orbit(0)
 Object.assign(camera,{eye,normal:true,trackStart:-1000,xr:{XrController:{
   hitTest:()=>[{type:'FEATURE_POINT',position:target,distance:1.118}]
 }}})
 assert.equal(camera.place(400,300,800,600,210),true)
 assert.equal(camera.hit,'FEATURE_POINT')
 for(const a of [-2,-1,0,1,2,Math.PI]){
   orbit(a)
   const p=camera.project(800,600)!
   assert.ok(Math.hypot(p.x-400,p.y-300)<.001)
   assert.ok(Math.abs(Math.cos(camera.view.yaw+a)-1)<.00001)
   assert.ok(Math.abs(p.w-210)<.01)
 }
 orbit(0,.7)
 assert.ok(Math.abs(camera.project(800,600)!.w-300)<.01)
 eye.rotateY(.28);eye.updateMatrixWorld()
 const p=camera.project(800,600)!
 assert.ok(p.x>530)
 eye.rotateY(Math.PI);eye.updateMatrixWorld()
 assert.equal(camera.project(800,600),null)
})

test('unknown tabletop depth needs parallax, then stays fixed above the ground',()=>{
 const camera=new Camera({} as HTMLElement)
 const target=new Vector3(0,.71,0)
 const eye=new PerspectiveCamera(60,4/3,.01,100)
 function observe(x:number){
   eye.position.set(x,1.21,1)
   eye.lookAt(0,.71,.05*x);eye.updateMatrixWorld()
   const q=target.clone().project(eye)
   return {x:400*(q.x+1),y:300*(1-q.y)}
 }
 observe(0)
 Object.assign(camera,{eye,normal:true,trackStart:-1000})
 assert.ok(camera.place(400,300,800,600,200))
 for(let i=0;i<8;i++)camera.depthProbe(800,600)!(observe(0))
 assert.equal(camera.hit,'estimated')
 for(const x of [.12,.15,.19,.23,.27,.32]){
   const p=observe(x)
   const probe=camera.depthProbe(800,600)
   observe(x+.15) // Worker result arrives after the camera has moved again.
   probe?.(p)
 }
 assert.equal(camera.hit,'triangulated')
 const expected=observe(-.48),q=camera.project(800,600)!
 assert.ok(Math.hypot(q.x-expected.x,q.y-expected.y)<.01)
})
