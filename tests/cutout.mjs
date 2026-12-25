import {browser} from './preview.mjs'
await browser(async({p,b,stats,save,shot,wait,click,move,grab,url,assert,chromium})=>{
await p.addInitScript(()=>{
 navigator.mediaDevices.getUserMedia=async()=>{
  const c=document.createElement('canvas');c.width=1080;c.height=740
  const ctx=c.getContext('2d')
  window.sample=0
  setInterval(()=>{
   ctx.fillStyle='#ebe7cd';ctx.fillRect(0,0,1080,740)
   const i=window.sample
   if(i>=10)return
   if(i>=6){ctx.fillStyle='#67A8D3';ctx.fillRect(700,188,54,236)}
   ctx.fillStyle=['#cf4028','#29539f','#82a135'][i%3]
   ctx.beginPath();ctx.ellipse(870,345,60+i*2,76,.3,0,7);ctx.fill()
   ctx.fillStyle='#fcdbaf';ctx.beginPath();ctx.arc(895,316,12,0,7);ctx.fill()
   if(i>=8)ctx.fillRect(892,359,135,35)
  },35)
  return c.captureStream(24)
 }
})
await p.goto(url)
await click('#start');await p.waitForFunction(()=>window.slimeStats?.mode==='live',null,{timeout:20000})
await click('#mode')
await p.mouse.click(612,465);await wait(1400)
const before=await stats()
assert.equal(before.fixed,true)
const times=[]
for(let i=0;i<11;i++){
 await p.evaluate(n=>window.sample=n,i);await wait(310)
 await p.mouse.move(210,345);await p.mouse.down()
 const start=Date.now()
 await p.waitForFunction(()=>['drag','lasso'].includes(window.slimeStats.meal),null,{timeout:7600})
 const delay=Date.now()-start-450
 const phase=(await stats()).meal
 console.log(i,phase,delay)
 await p.mouse.up()
 if(phase==='drag'){
  times.push(delay)
  assert.equal((await stats()).meal,'preview')
  assert.equal((await stats()).source,'camera')
  if(i===0)await shot('camera-cutout')
  await click('#discard')
 }else{
  await click('.lasso button:first-child')
 }
 assert.equal((await save()).pets[0].count,0)
 assert.equal((await stats()).anchor.x,before.anchor.x)
}
assert.ok(times.length>=8)
console.log('median ms after hold',times.slice(1).sort((a,b)=>a-b)[Math.floor((times.length-1)/2)])
assert.equal((await stats()).meal,'idle')
await p.evaluate(()=>window.sample=0);await wait(350)
await p.mouse.move(210,345);await p.mouse.down()
await p.waitForFunction(()=>window.slimeStats.meal!=='idle')
await p.mouse.up()
await p.waitForFunction(()=>window.slimeStats.meal==='preview')
await grab('#morsel');await move((await stats()).mouth);await wait(300)
await p.mouse.up();await wait(350)
assert.equal((await save()).pets[0].count,1)
await click('#exit')
})
