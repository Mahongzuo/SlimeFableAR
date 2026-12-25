import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
// Move a virtual camera on a circle at constant height, looking at the
// centre of a textured flat tabletop. Only the video is fed into the app.
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:800,height:600}})
 p.on('console',m=>{if(m.text().includes('Plane tracker'))console.log(m.text())})
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{
   const c=document.createElement('canvas');c.width=800;c.height=600
   const ctx=c.getContext('2d'),tex=document.createElement('canvas')
   tex.width=tex.height=2048
   const g=tex.getContext('2d')
   g.fillStyle='#c7ab89';g.fillRect(0,0,2048,2048)
   let seed=512
   const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   for(let j=0;j<14400;j++){
     g.fillStyle=['#5e412b','#eadea2','#7e7145','#97ae63','#fdf6e7','#91653e'][j%6]
     g.fillRect(2048*r(),2048*r(),4+r()*24,5+r()*14)
   }
   const data=new Uint32Array(g.getImageData(0,0,2048,2048).data.buffer)
   const out=ctx.createImageData(800,600),dst=new Uint32Array(out.data.buffer)
   window.renderAngle=a=>{
     const sp=Math.sin(.43),cp=Math.cos(.43),c=Math.cos(a),s=Math.sin(a)
     for(let y=-300,j=0;y<300;y++){
      const k=1/(1+cp*y/(720*sp))
      for(let x=-400;x<400;x++,j++){
       const u=Math.round((x*c+y*s/sp)*k+1024)&2047
       const v=Math.round((-x*s+y*c/sp)*k+1024)&2047
       dst[j]=data[(v<<11)+u]
      }
     }
     ctx.putImageData(out,0,0)
   }
   window.renderAngle(0)
   setInterval(()=>ctx.putImageData(out,0,0),33)
   return c.captureStream(30)
  }
 })
 await p.goto(process.env.QA_URL||'http://127.0.0.1:5273/?stats')
 await p.click('#start')
 await p.waitForFunction(()=>window.slimeStats?.frames>=4)
 await p.mouse.click(400,300)
 await p.waitForFunction(()=>window.slimeStats.plane==='tracking')
 await p.waitForTimeout(650)
 const samples=[]
 for(let j=1;j<=240;j++){
   const a=j*Math.PI/120
   await p.evaluate(a=>window.renderAngle(a),a)
   await p.waitForTimeout(j%20===0?355:64)
   if(j%20)continue
   const {screen:s,angles:v,visible,plane}=await p.evaluate(()=>window.slimeStats)
   const gap=Math.hypot(s.x-400,s.y-300),turn=Math.acos(Math.cos(v.yaw-a))
   samples.push({visible,gap,turn})
   console.log(j*1.5,plane,Math.round(gap*10)/10,Math.round(v.yaw*180/Math.PI),Math.round(s.w))
   if(process.env.SHOTS)await p.screenshot({path:'work/angle-'+j+'.png'})
 }
 assert.ok(samples.every(s=>s.visible&&s.gap<17&&s.turn<.19))
 console.log('PASS full orbit')
}finally{await b.close()}
