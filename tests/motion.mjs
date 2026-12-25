import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:900,height:700}})
p.setDefaultTimeout(7000)
let errors=[]
p.on('console',m=>{if(m.text().includes('Plane tracker')||m.text().includes('Table detection'))console.log(m.text().slice(0,260))})
p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript(()=>{
 navigator.mediaDevices.getUserMedia=async()=>{
  const c=document.createElement('canvas'); c.width=900;c.height=700
  const ctx=c.getContext('2d'),i=new Image();i.src='./table.webp';await i.decode()
  // Generate perspective frames independently of the app. Each pixel ray
  // intersects a flat table, then samples the original camera's photo.
  const tex=document.createElement('canvas');tex.width=900;tex.height=700
  const g=tex.getContext('2d')
  g.drawImage(i,-65,-30,1030,745)
  const source=new Uint32Array(g.getImageData(0,0,900,700).data.buffer)
  const out=ctx.createImageData(900,700),dest=new Uint32Array(out.data.buffer)
  function orbit(theta){
   const f=810,sp=Math.sin(.43),cp=Math.cos(.43),c=Math.cos(theta),s=Math.sin(theta)
   for(let row=0,j=0;row<700;row++)for(let col=0;col<900;col++,j++){
    const x=col-450,y=row-350
    const k=1+(s*x+((1-c)/sp)*y)*cp/f
    const u=Math.round(450+(c*x+s*y/sp)/k)
    const v=Math.round(350+(-sp*s*x+c*y)/k)
    dest[j]=u>=0&&v>=0&&u<900&&v<700?source[v*900+u]:0xff947862
   }
   ctx.putImageData(out,0,0)
  }
  window.scene={x:0,y:0,rot:0,zoom:1,blank:false}
  setInterval(()=>{
   const {x,y,rot,zoom,blank}=window.scene
   ctx.fillStyle='#9e957b';ctx.fillRect(0,0,900,700)
   if(blank)return
   if(window.scene.theta)return orbit(window.scene.theta)
   ctx.save();ctx.translate(450+x,420+y);ctx.rotate(rot);ctx.scale(zoom,zoom);ctx.translate(-450,-420)
   ctx.drawImage(i,-65,-30,1030,745)
   ctx.restore()
  },30)
  return c.captureStream(30)
 }
})
await p.goto(process.env.QA_URL||'http://127.0.0.1:5273/?stats')
const wait=t=>p.waitForTimeout(t)
const stats=()=>p.evaluate(()=>window.slimeStats)
const snap=async(name,clip)=>{if(process.env.SHOTS)await p.screenshot({path:'work/'+name+'.png',clip})}
const report=async name=>{const {screen,angles,desk,plane,points,where}=await stats();console.log(name,{screen,angles,desk,plane,points,where})}
await p.click('#demo');await wait(900);await p.click('#spin')
const clip={x:220,y:100,width:460,height:455}
await p.mouse.move(250,260);await p.mouse.down()
for(const [n,x,y] of [['side',421,270],['back',599,270],['top',601,534]]){
 await p.mouse.move(x,y,{steps:6});await wait(380)
 await snap(n,clip)
}
await p.mouse.up()
assert.ok((await stats()).angles.pitch>1)
await p.click('#front');await wait(520);assert.ok(Math.cos((await stats()).angles.yaw)>.999)
await p.click('#toLive');await p.waitForFunction(()=>window.slimeStats?.frames>=18);await wait(1350)
assert.ok((await stats()).desk)
await report('scan');await snap('scan')
await p.mouse.click(450,420);await wait(1600)
await report('placed');await snap('tracked')
const move=(x,y,zoom=1,rot=0,blank=false)=>p.evaluate(s=>Object.assign(window.scene,s),{x,y,zoom,rot,blank})
for(let i=1;i<=15;i++){await move(i*8,-i*3);await wait(82)}
await wait(400);await report('pan');await snap('panned')
let s=await stats()
assert.equal(s.plane,'tracking');assert.ok(Math.hypot(s.screen.x-330,s.screen.y-375)<9)
for(let i=1;i<=9;i++){await move(120,-45,1+i*.026,i*.018);await wait(95)}
await wait(440);s=await stats();await report('zoom and roll')
assert.ok(Math.abs(s.screen.w/238-1.234)<.09)
assert.ok(Math.abs(s.angles.roll)>.06)
await move(0,0,1,0,true);await wait(840)
assert.equal((await stats()).plane,'lost')
assert.ok(await p.isDisabled('#shutter'))
await move(0,0);await wait(970)
await report('reacquired')
assert.equal((await stats()).plane,'tracking')
assert.ok(Math.abs((await stats()).screen.x-450)<7)
// A touch on the existing body now pets it. Reset before targeting the
// orbit centre, which is inside the original silhouette.
await p.mouse.click(450,350);await wait(370)
assert.ok((await stats()).reactions.stroke>=1&&Math.abs((await stats()).screen.y-420)<6)
await p.click('#reset')
await p.mouse.click(450,350)
await p.waitForFunction(()=>window.slimeStats.plane==='tracking')
await wait(810)
for(let k=1;k<=32;k++){
 await p.evaluate(theta=>{window.scene.theta=theta},k*.021)
 await wait(100)
}
await wait(520);await report('orbit');await snap('orbit')
s=await stats()
assert.equal(s.plane,'tracking')
assert.ok(Math.hypot(s.screen.x-450,s.screen.y-350)<12)
assert.ok(Math.abs(s.angles.yaw-.672)<.16)
assert.deepEqual(errors,[])
await p.click('#exit')
console.log('PASS')
}finally{await b.close()}