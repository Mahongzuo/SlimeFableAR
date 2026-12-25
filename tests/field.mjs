// Opt-in live session. Counts only. No snapshots, recordings or keypoint storage.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
if(!process.argv.includes('--camera'))throw Error('Live camera test requires --camera')
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({permissions:['camera'],viewport:{width:1152,height:720}})
 await p.goto('http://127.0.0.1:5273/?stats')
 await p.click('#start')
 await p.waitForFunction(()=>window.slimeStats?.frames>=2,null,{timeout:13000})
 await p.evaluate(()=>{window.track=document.querySelector('video').srcObject.getVideoTracks()[0]})
 console.log('Live video started')
 const total=Number(process.env.DURATION||45)
 await p.exposeFunction('pinOnce',async()=>p.mouse.click(576,432))
 const result=await p.evaluate(async duration=>{
  const sample={landmarkFrames:0,hand:0,open:0,carried:0,table:0,lock:0,peakHold:0,frames:0,rate:0,lifts:0,returns:0}
  const start=performance.now()
  let pinned=false,n=0
  while(performance.now()-start<duration*1000){
    const s=window.slimeStats
    if(!pinned&&performance.now()-start>duration*550&&s.where==='home'){
      if(window.pinOnce)await window.pinOnce()
      pinned=true
    }
    sample.landmarkFrames=s.seen
    if(s.hand)sample.hand++
    if(s.hand?.open)sample.open++
    if(s.where==='hand')sample.carried++
    if(s.desk)sample.table++
    if(s.plane==='tracking')sample.lock++
    sample.frames=s.frames;sample.rate+=s.fps;n++
    sample.peakHold=Math.max(sample.peakHold,s.progress)
    sample.lifts=s.reactions.lift;sample.returns=s.reactions.down
    await new Promise(r=>setTimeout(r,95))
  }
  sample.rate=Math.round(sample.rate/n)
  return sample
 },total)
 console.log(result)
 await p.click('#exit')
 assert.equal(await p.evaluate(()=>window.track.readyState),'ended')
 console.log('Camera released')
}finally{await b.close()}