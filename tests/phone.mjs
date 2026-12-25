import {chromium,devices} from 'playwright-core'
import assert from 'node:assert/strict'
// Browser emulation only. Fake camera, sensor events and device permissions.
const b=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream']})
try{
const p=await b.newPage({...devices['Pixel 7'],permissions:['camera']})
let n=0;p.on('console',m=>{if(m.text().includes('XR')||n++<1)console.log(m.text().slice(0,150))})
p.on('pageerror',e=>console.log(e.message.slice(0,132)))
p.on('request',r=>{if(r.url().includes('/xr/')||!r.url().includes('127.0.0.1'))console.log(r.url().slice(0,100))})
await p.addInitScript(()=>{const gm=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=opts=>gm({video:true,audio:false});window.DeviceOrientationEvent.requestPermission=window.DeviceMotionEvent.requestPermission=async()=>'granted';setInterval(()=>{dispatchEvent(new DeviceMotionEvent('devicemotion',{interval:16,acceleration:{x:0,y:0,z:0},accelerationIncludingGravity:{x:0,y:-5,z:8},rotationRate:{alpha:0,beta:0,gamma:0}}));dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:30,alpha:1,gamma:1}))},16)})
await p.goto(process.env.QA_URL||'http://127.0.0.1:5273/?stats')
const stats=()=>p.evaluate(()=>window.slimeStats)
const mode=async name=>p.waitForFunction(name=>window.slimeStats?.mode==='live'&&window.slimeStats.session===name,name,{timeout:20000})
await p.click('#start');await mode('world')
await p.waitForSelector('#aim.ok',{timeout:10000})
await p.mouse.click(200,540)
await p.waitForTimeout(1400)
let s=await stats()
console.log('world',s.placed,s.screen,s.frames)
assert.ok(s.placed&&s.frames>3)
await p.click('#mode');await mode('screen')
assert.ok((await stats()).placed)
await p.click('#mode');await mode('world')
await p.click('#exit')
assert.equal((await stats()).mode,'home')
console.log('PASS simulated Android, XR SLAM activation and placement, screen, world, exit')
}finally{await b.close()}