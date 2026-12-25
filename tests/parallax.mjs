import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
// A detailed distant wall and a less contrasty desk moving at different depths.
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:900,height:700}})
 p.setDefaultTimeout(6500)
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{
   const layer=(bg,color,n)=>{
    const c=document.createElement('canvas');c.width=1500;c.height=700
    const ctx=c.getContext('2d')
    ctx.fillStyle=bg;ctx.fillRect(0,0,1500,700)
    let k=312
    const rand=()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)
    ctx.fillStyle=color
    for(let i=0;i<n;i++)ctx.fillRect(rand()*1500,rand()*700,4+rand()*14,3+rand()*8)
    return c
   }
   const wall=layer('#fafafa','#344322',4300),desk=layer('#cea880','#ac8961',1300)
   const c=document.createElement('canvas');c.width=900;c.height=700
   const g=c.getContext('2d')
   window.pan=0
   setInterval(()=>{
    g.drawImage(wall,-300+window.pan*.26,0)
    // A test-only ruler outside the tracking area marks the source frame.
    g.fillStyle='#ff0000';g.fillRect(445+window.pan,3,11,12)
    g.drawImage(desk,0,373,1500,327,-300+window.pan,373,1500,327)
   },32)
   return c.captureStream(30)
  }
 })
 await p.goto(process.env.QA_URL||'http://127.0.0.1:5273/?stats')
 await p.click('#start')
 await p.waitForFunction(()=>window.slimeStats?.frames>=5)
 await p.click('#hat')
 await p.mouse.click(450,454)
 await p.waitForFunction(()=>window.slimeStats?.plane==='tracking')
 await p.waitForTimeout(600)
 const errors=[],moving=[]
 for(const to of [164,-92,0]){
  const from=await p.evaluate(()=>window.pan)
  for(let i=1;i<=18;i++){
   await p.evaluate(x=>window.pan=x,Math.round(from+(to-from)*i/18))
   await p.waitForTimeout(74)
   const mismatch=await p.evaluate(()=>{
     const c=document.querySelector('#feed canvas')
     if(!c||window.slimeStats.plane!=='tracking')return null
     const row=c.getContext('2d').getImageData(0,8,900,1).data
     const hits=[]
     for(let j=0;j<900;j++)if(row[j*4]>190&&row[j*4+1]<50)hits.push(j)
     if(!hits.length)return null
     return Math.abs(window.slimeStats.screen.x-(900-(hits[0]+hits.at(-1))*.5))
   })
   if(mismatch!=null)moving.push(mismatch)
  }
  await p.waitForTimeout(340)
  const s=await p.evaluate(()=>window.slimeStats)
  const err=Math.hypot(s.screen.x-(450-to),s.screen.y-454)
  console.log('desk',450-to,'wall',450-to*.26,'seen',s.screen,s.plane,s.points,'error',err)
  errors.push(s.plane==='tracking'?err:Infinity)
 }
 console.log('moving',moving.length,'max error',Math.max(...moving))
 assert.ok(moving.length>=44&&Math.max(...moving)<10)
 assert.ok(Math.max(...errors)<9)
 console.log('PASS independent foreground/background motion')
}finally{await b.close()}
