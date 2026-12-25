import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
// Mirror a wide tabletop panorama. The second view has no overlap with
// the first footprint. Return off-centre after a visual discontinuity.
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:900,height:700}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.text().includes('Plane tracker'))errors.push(m.text())})
 p.setDefaultTimeout(7000)
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{
   const c=document.createElement('canvas');c.width=900;c.height=700
   const tex=document.createElement('canvas');tex.width=3200;tex.height=700
   const g=tex.getContext('2d')
   let k=840012
   const rand=()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)
   g.fillStyle='#eadab3';g.fillRect(0,0,3200,700)
   for(let j=0;j<4400;j++){
     g.fillStyle=['#947847','#95a756','#b48562','#614724'][j%4]
     g.fillRect(rand()*3200,rand()*700,4+rand()*19,4+rand()*15)
   }
   const ctx=c.getContext('2d')
   window.dx=0
   setInterval(()=>{
     ctx.fillStyle='#bbb';ctx.fillRect(0,0,900,700)
     if(window.dx!=null)ctx.drawImage(tex,-1150-window.dx,0)
   },33)
   return c.captureStream(30)
  }
 })
 await p.goto(process.env.QA_URL||'http://127.0.0.1:5273/?stats')
 const stats=()=>p.evaluate(()=>window.slimeStats)
 const move=async(x,ms)=>{await p.evaluate(v=>window.dx=v,x);await p.waitForTimeout(ms)}
 const log=async label=>{
   const s=await stats()
   console.log(label,s.plane,s.visible,s.screen,s.travel,await p.isDisabled('#shutter'),errors)
   return s
 }
 await p.click('#start')
 await p.waitForFunction(()=>window.slimeStats?.frames>=5)
 await p.mouse.click(450,420)
 await p.waitForFunction(()=>window.slimeStats.plane==='tracking')
 await p.waitForTimeout(650)
 for(let k=1;k<=34;k++)await move(k*20,69)
 await move(1020,630)
 await log('past edge')
 assert.ok(await p.isDisabled('#shutter'))
 await move(null,360)
 await move(-238,1200)
 const back=await log('return off-centre')
 assert.ok(back.plane==='tracking'&&Math.hypot(back.screen.x-212,back.screen.y-420)<9)
 for(let k=1;k<=22;k++)await move(-238-k*22,68)
 await move(-1010,500)
 await log('left')
 assert.ok(await p.isDisabled('#shutter'))
 await p.evaluate(()=>{
   window.track=[]
   const loop=()=>{
     const s=window.slimeStats
     if(s.visible)window.track.push([s.screen.x,s.screen.y,s.travel])
     requestAnimationFrame(loop)
   }
   loop()
 })
 await p.mouse.click(630,460)
 await p.waitForTimeout(1800)
 const landed=await log('called')
 const samples=await p.evaluate(()=>window.track)
 console.log('visible samples',samples.length,samples[0],samples.at(-1))
 assert.ok(samples.some(([x,,travel])=>travel&&x<20))
 assert.ok(samples.filter(([,y])=>y<435).length>4)
 assert.ok(landed.visible&&!landed.travel&&Math.hypot(landed.screen.x-630,landed.screen.y-460)<5)
 await move(-970,440)
 const pinned=await log('second pin')
 assert.ok(pinned.visible&&Math.abs(pinned.screen.x-670)<7)
 await p.mouse.click(290,430)
 await p.waitForTimeout(280)
 const mid=await log('in view')
 assert.ok(mid.travel&&mid.screen.x>310&&mid.screen.x<660)
 await p.waitForTimeout(1200)
 assert.ok(Math.abs((await stats()).screen.x-290)<5)
 // A tap on a blank area must not erase the active anchor.
 await move(null,500)
 await p.mouse.click(510,390)
 await p.waitForTimeout(250)
 assert.ok(await p.isDisabled('#shutter'))
 await move(-970,1250)
 const retained=await log('failed tap retained old pin')
 assert.ok(retained.visible&&Math.abs(retained.screen.x-290)<7)
 await p.click('#reset')
 assert.equal(await p.getAttribute('#hat','aria-pressed'),'true')
 assert.deepEqual(errors,[])
 await p.click('#exit')
 console.log('PASS out of frame, relocalisation, recall and second lock')
}finally{await b.close()}
