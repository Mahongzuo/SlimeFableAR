import {browser} from './preview.mjs'
await browser(async({p,b,stats,save,shot,wait,click,move,grab,url,assert,chromium})=>{
await p.goto(url+'&demo')
await wait(880)
const baseline=await stats()
const initial=await save()
for(const pet of initial.pets){pet.hearts=100;pet.growth=30}
await p.evaluate(d=>localStorage.setItem('SlimeFableAR.companions',JSON.stringify(d)),initial)
await p.reload();await wait(850)
assert.ok(Math.abs((await stats()).screen.w/baseline.screen.w-1.15)<.001)
const timers=[]
for(let n=0;n<20;n++){
 const i=n%6,id=initial.pets[i].id
 await click('#friends');await click('[data-id='+id+']')
 if(n<6){
  await click('#friends');await click('#trick')
  await wait(i===4?815:690)
  await shot('skill'+i,{x:260,y:75,width:560,height:416})
 }
 await click('#feedBtn');await grab('#tray button:nth-child('+(i+1)+')')
 await wait(235);await move((await stats()).mouth);await wait(335)
 assert.equal((await stats()).meal,'open',id)
 await p.mouse.up()
 await wait(180)
 assert.equal((await save()).pets[i].count,1+Math.floor(n/6))
 const st=await stats()
 timers.push(st.fps)
 if(n===6||n===19)console.log(n+1,st.resources,'JS heap MB',await p.evaluate(()=>performance.memory?.usedJSHeapSize/1048576))
}
console.log('20 feeds & switches',timers.sort((a,b)=>a-b)[10],'fps')
assert.ok((await stats()).resources.textures<16)
const page=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
await page.goto(url+'&demo')
await page.waitForTimeout(1000);await page.tap('#feedBtn')
const r=await page.locator('#tray button:first-child').boundingBox()
const cdp=await page.context().newCDPSession(page)
async function touch(type,point){
 await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
}
await touch('touchStart',{x:r.x+16,y:r.y+22})
const m=await page.evaluate(()=>window.slimeStats.mouth)
await touch('touchMove',{x:m.x,y:m.y+38})
await page.waitForTimeout(400)
assert.equal(await page.evaluate(()=>window.slimeStats.meal),'open')
await touch('touchEnd')
await page.waitForTimeout(710)
assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('SlimeFableAR.companions')).pets[0].count),1)
console.log('PASS simulated touch')
})
