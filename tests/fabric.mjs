import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
// Rendered cloth has repeated checks, flower shapes and a stitched target.
// The app receives only a camera stream. Use a fixed time step for the hops.
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:800,height:600}})
 page.on('pageerror',e=>console.log(e.message))
 await page.addInitScript(()=>{
  let now=1000,queue=[]
  performance.now=()=>now
  window.requestAnimationFrame=f=>queue.push(f)
  window.step=()=>{
    now+=1000/24
    const fns=queue;queue=[]
    for(const f of fns)f(now)
    const s=window.slimeStats
    if(!s)return
    return [s.visible,s.plane,s.screen.x|0,s.screen.y|0,Math.round(s.angles.yaw*180/Math.PI),s.travel,s.screen.w|0]
  }
  navigator.mediaDevices.getUserMedia=async()=>{
   const c=document.createElement('canvas');c.width=800;c.height=600
   const ctx=c.getContext('2d'),tex=document.createElement('canvas')
   tex.width=tex.height=2048
   const g=tex.getContext('2d')
   let seed=532
   const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   g.fillStyle='#f4e7c3';g.fillRect(0,0,2048,2048)
   g.fillStyle='#c69b6424'
   for(let j=0;j<2048;j+=64){g.fillRect(j,0,22,2048);g.fillRect(0,j,2048,22)}
   const oval=(x,y,w,h,a,color)=>{
     g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,a,0,2*Math.PI);g.fill()
   }
   for(let j=0;j<2200;j++){
    const x=r()*2048,y=r()*2048,s=3+r()*4
    oval(x,y,s,s*.62,r()*4,r()<.45?'#c6944c8a':'#93a87099')
   }
   for(let row=0;row<19;row++)for(let col=0;col<19;col++){
     g.save()
     g.translate(110*col+56*r(),110*row+56*r())
     g.rotate(Math.PI*2*r())
     const s=.48+r()*.76
     g.scale(s,s)
     oval(2,-26,10,25,.48,'#739768');oval(-13,-23,8,18,-.7,'#9aaf66')
     oval(10,22,10,21,-.71,'#8caa65')
     const petals=r()<.3?'#eca855':'#fffdf4'
     for(let j=0;j<7;j++){
       g.rotate(2*Math.PI/7)
       oval(0,13,7,14,0,'#98723688');oval(0,12,6.8,13,0,petals)
     }
     oval(0,0,9,9,0,'#b56d2b');oval(0,0,7,7,0,'#f7c04c')
     g.restore()
   }
   for(let j=0;j<2;j++){
     g.beginPath();g.arc(1024,1024,175+j*12,0,7)
     g.strokeStyle='#9c6434';g.lineWidth=j?2:5;g.setLineDash(j?[6,8]:[]);g.stroke()
   }
   const data=new Uint32Array(g.getImageData(0,0,2048,2048).data.buffer)
   const out=ctx.createImageData(800,600),dst=new Uint32Array(out.data.buffer)
   window.renderAngle=(a,d)=>{
     const sp=Math.sin(.43),cp=Math.cos(.43),c=Math.cos(a),s=Math.sin(a)
     for(let y=-300,j=0;y<300;y++){
      const k=1/(1+cp*y/(720*sp))
      for(let x=-400;x<400;x++,j++){
       const u=Math.round((x*c+y*s/sp)*k+d+1024)&2047
       const v=Math.round((-x*s+y*c/sp)*k+1024)&2047
       dst[j]=data[(v<<11)+u]
      }
     }
     ctx.putImageData(out,0,0)
   }
   window.renderAngle(0,0)
   setInterval(()=>ctx.putImageData(out,0,0),33)
   return c.captureStream(30)
  }
 })
 await page.goto(process.env.QA_URL||'http://127.0.0.1:5273/?stats')
 await page.evaluate(()=>document.fonts.ready)
 await page.click('#start')
 for(let i=0;i<55;i++){await page.evaluate(()=>window.step());await page.waitForTimeout(32)}
 await page.mouse.click(400,300)
 const smooth=(i,a,b)=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(i-a)/(b-a))))
 for(let i=0;i<532;i++){
   const angle=2*Math.PI*Math.min(1,Math.max(0,(i-32)/216))
   const d=630*(smooth(i,254,296)-smooth(i,310,357)+smooth(i,380,424)) + 174*smooth(i,482,520)
   await page.evaluate(([a,d])=>window.renderAngle(a,d),[angle,d])
   await page.waitForTimeout(20)
   if(i===437){
     await page.mouse.click(207,332)
   }
   const state=await page.evaluate(()=>window.step())
   const [visible,status,x,y,yaw,hops,w]=state
   if(i%30===0)console.log(i,...state)
   if(i===300||i===430)assert.equal(visible,false)
   if(i===370){
     assert.ok(visible&&status==='tracking')
     assert.ok(Math.hypot(x-400,y-300)<8&&Math.abs(yaw)<6&&Math.abs(w-204)<8)
   }
   if(i===455)assert.ok(hops&&visible&&x>230&&x<780)
   if(i===480)assert.ok(visible&&!hops&&Math.hypot(x-207,y-332)<7)
   if(i===530)assert.ok(visible&&!hops&&Math.hypot(x-397,y-332)<10)
   await page.waitForTimeout(35)
 }
 console.log('PASS repeated pattern, orbit, leave, find original, call, track')
}finally{await browser.close()}
