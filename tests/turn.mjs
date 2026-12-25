import {chromium} from 'playwright-core'
import {Matrix3,Euler,Matrix4,Vector3} from 'three'
import assert from 'node:assert/strict'
// Turn in place, with a webcam wider than the viewport and a focal
// length different from the app's prior. No orbit and no translation.
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:900,height:700}})
 await p.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{
    const c=document.createElement('canvas');c.width=960;c.height=540
    const ctx=c.getContext('2d'),tex=document.createElement('canvas')
    tex.width=1800;tex.height=1200
    const g=tex.getContext('2d')
    g.fillStyle='#d8b283';g.fillRect(0,0,1800,1200)
    let seed=18
    function rand(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
    for(let i=0;i<8000;i++){
     g.fillStyle=['#be9564','#edd1a2','#a17c53','#b88b64'][i%4]
     g.fillRect(rand()*1800,rand()*1200,5+rand()*35,3+rand()*12)
    }
    const src=new Uint32Array(g.getImageData(0,0,1800,1200).data.buffer)
    const out=ctx.createImageData(960,540),dst=new Uint32Array(out.data.buffer)
    window.render=([a,b,c,d,e,f,g,h,i],brightness)=>{
     for(let y=-270,k=0;y<270;y++)for(let x=-480;x<480;x++,k++){
      const z=g*x+h*y+i
      const u=Math.round((a*x+b*y+c)/z+900),v=Math.round((d*x+e*y+f)/z+600)
      dst[k]=(src[v*1800+u]||0xffc3a178)+brightness*65793
     }
     ctx.putImageData(out,0,0)
    }
    window.render([1,0,0,0,1,0,0,0,1],0)
    setInterval(()=>ctx.putImageData(out,0,0),33)
    return c.captureStream(30)
  }
 })
 await p.goto(process.env.QA_URL||'http://127.0.0.1:5273/?stats')
 await p.click('#start')
 await p.waitForFunction(()=>window.slimeStats.frames>=6)
 await p.mouse.click(410,421)
 await p.waitForFunction(()=>window.slimeStats.plane==='tracking')
 await p.waitForTimeout(650)
 const K=new Matrix3().set(615,0,0,0,615,0,0,0,1)
 const t=new Vector3(40*540/700,71*540/700,1),gaps=[],turns=[]
 for(let k=0;k<=96;k++){
   const a=k*Math.PI/48
   const rot=new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromEuler(new Euler(.115*Math.sin(2*a),.28*Math.sin(a),.22*Math.sin(3*a))))
   const H=K.clone().multiply(rot).multiply(K.clone().invert())
   const q=t.clone().applyMatrix3(H)
   await p.evaluate(([m,b])=>window.render(m,b),[H.clone().invert().transpose().elements,Math.round(6*Math.sin(5*a))])
   await p.waitForTimeout(k%8?64:320)
   if(k%8)continue
   const {visible,screen:s,angles:v,plane}=await p.evaluate(()=>window.slimeStats)
   const err=Math.hypot(s.x-450+700*q.x/(540*q.z),s.y-350-700*q.y/(540*q.z))
   console.log(k,plane,'gap',err.toFixed(2),'yaw',v.yaw.toFixed(3),'pitch',v.pitch.toFixed(3),'width',s.w.toFixed(1))
   gaps.push(visible?err:Infinity);turns.push(Math.abs(v.yaw))
 }
 assert.ok(Math.max(...gaps)<7)
 assert.ok(Math.max(...turns)<.055)
 console.log('PASS camera turn')
}finally{await browser.close()}
