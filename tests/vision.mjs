import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
// Uses optional local MediaPipe test fixtures only. Never requests a camera device.
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:900,height:700}})
p.setDefaultTimeout(6000)
await p.addInitScript(()=>{
 navigator.mediaDevices.getUserMedia=async()=>{
 const c=document.createElement('canvas'); c.width=900;c.height=700
 const ctx=c.getContext('2d'),table=new Image();table.src='./table.webp';await table.decode()
 setInterval(()=>{ctx.fillStyle='#d2e6f1';ctx.fillRect(0,0,900,700)
 if(window.pan!=null)ctx.drawImage(table,-100+window.pan,-30,1100,745)
 for(const name of ['scene','finger']){
   if(!window[name])continue
   const {i,x,y,h,kind}=window[name]
   ctx.save();ctx.translate(900-x,y)
   if(kind==='palm')ctx.drawImage(i,145,280,360,188,-207*h/188,-111*h/188,360*h/188,h)
   else if(kind==='back')ctx.drawImage(i,0,0,360,382,-255*h/382,-319*h/382,360*h/382,h)
   else if(kind==='index'){
    ctx.rotate(Math.PI);ctx.scale(-1,1)
    ctx.drawImage(i,-174*h/376,-65*h/376,358*h/376,h)
   }
   else ctx.drawImage(i,-h*i.width/i.height/2,0,h*i.width/i.height,h)
   ctx.restore()
 }
 },33)
 return c.captureStream(30)
 }
})
await p.goto(process.env.QA_URL||'http://127.0.0.1:5273/?stats')
const wait=t=>p.waitForTimeout(t)
const show=async(kind,x,y,h)=>{
 const name={palm:'woman_hands',back:'right_hands',index:'pointing_up',face:'portrait'}[kind]
 const src='data:image/jpeg;base64,'+readFileSync('work/'+name+'.jpg').toString('base64')
 await p.evaluate(async({kind,src,x,y,h})=>{
  const i=new Image();i.src=src;await i.decode()
  window[kind==='index'?'finger':'scene']={i,kind,x,y,h}
 },{kind,src,x,y,h})
}
const clear=async()=>{await p.evaluate(()=>{window.finger=window.scene=null});await wait(2980)}
const stats=()=>p.evaluate(()=>window.slimeStats)
async function report(title){
 const s=await stats()
 console.log(title,s.where,Math.round(s.screen.x),Math.round(s.screen.y),Math.round(s.screen.w),s.touch.toFixed(2),s.fluid.height.toFixed(2),s.reactions,s.hands.map(h=>[h.side,h.facing,h.open,...[h.palm.x,h.palm.y,h.tip.x,h.tip.y,h.size].map(Math.round)].join(' ')))
 return s
}
const move=async(name,x,y)=>p.evaluate(({name,x,y})=>Object.assign(window[name],{x,y}),{name,x,y})
await p.click('#start')
await p.waitForFunction(()=>window.slimeStats?.frames>2)
await p.click('#detect')
await show('back',470,352,318);await wait(1520)
const back=await report('back')
assert.ok(back.hands.some(h=>h.facing==='back'&&h.open)&&!back.reactions.lift)
await clear()
await show('palm',617,360,174);await wait(2000)
const direct=await report('direct')
assert.ok(!direct.placed&&direct.screen.x>560&&direct.where==='hand')
assert.ok(await p.isVisible('#joints'))
await p.click('#detect');assert.ok(await p.isHidden('#joints'))
const scaleTo=async(h,label)=>{
 await p.evaluate(h=>window.scene.h=h,h)
 await wait(850)
 const s=await report(label)
 assert.equal(s.where,label.includes('head')?'head':'hand')
 return s.screen.w
}
const far=await scaleTo(128,'far hand')
const near=await scaleTo(236,'near hand')
assert.ok(near>far*1.5)
await scaleTo(174,'restored palm')
await p.evaluate(()=>{window.hiddenHand=window.scene;window.scene=null})
await wait(1670)
assert.equal((await stats()).where,'hand')
await p.evaluate(()=>window.scene={...window.hiddenHand,x:318,y:300})
await wait(410)
const relocated=await report('reacquired palm')
assert.ok(relocated.where==='hand'&&relocated.screen.x<360&&relocated.reactions.lift===1)
for(const [x,y] of [[510,460],[360,230],[520,400],[375,325]]){
 await move('scene',x,y);await wait(320)
 const s=await report('shake')
 assert.equal(s.where,'hand')
 assert.ok(s.hands.some(h=>Math.hypot(s.screen.x-h.palm.x,s.screen.y-h.palm.y)<8&&Math.abs(h.palm.x-x)<35))
}
await clear()
assert.equal((await stats()).where,'home')

async function petAt(where){
 const start=await report(where+' start')
 const {x,y,w}=start.screen
 const before=start.reactions.stroke
 await show('index',x-.2*w,y-.44*w,Math.min(204,(y-.44*w)*1.05))
 await wait(700)
 await report(where+' touch')
 for(let k=1;k<=8;k++){
  await move('finger',x+(-.2+k*.05)*w,y-.43*w);await wait(85)
 }
 const after=await report(where+' stroke')
 assert.equal(after.where,where)
 assert.ok(after.reactions.stroke>before)
 if(where==='hand')assert.ok(after.hands.length===2&&after.hands[0].side!==after.hands[1].side)
 for(let k=1;k<=7;k++){
  await move('finger',x+.19*w,y+(-.43+k*.038)*w);await wait(90)
 }
 await wait(210)
 const pressed=await report(where+' press')
 assert.equal(pressed.where,where)
 assert.ok(pressed.fluid.height<.79)
 await p.evaluate(()=>window.finger=null);await wait(980)
 assert.ok((await stats()).fluid.height>.92)
}

await show('face',450,185,560)
await p.waitForFunction(()=>window.slimeStats.where==='head')
await wait(1150)
assert.equal((await stats()).mood,'Happy')
const prev=(await report('face start')).screen
for(let i=1;i<=5;i++){await move('scene',450+i*15,185);await wait(150)}
await wait(780)
assert.ok((await report('face move')).screen.x>prev.x+44)
await petAt('head')
await move('scene',450,130);await wait(470)
await move('scene',450,244)
const small=await scaleTo(390,'far head')
await move('scene',450,50)
const large=await scaleTo(820,'near head')
assert.ok(large>small*1.5)
await move('scene',450,225)
const smaller=await scaleTo(420,'far head again')
assert.ok(smaller<large*.75)
await move('scene',450,115)
assert.ok(await scaleTo(760,'near head again')>smaller*1.4)
await p.click('#shutter');await p.waitForSelector('#photo');await p.click('#close')
await clear()
assert.equal((await stats()).where,'home')
await p.click('#hat')
await p.evaluate(()=>window.pan=0)
await wait(550)
await p.mouse.click(350,420)
await p.waitForFunction(()=>window.slimeStats.plane==='tracking')
await wait(600)
await show('back',310,311,248);await wait(800)
for(let k=1;k<=10;k++){await move('scene',310+8*k,312);await wait(85)}
const desk=await report('desk back')
assert.ok(desk.where==='home'&&desk.touch>0&&desk.reactions.lift===1)
await clear()
await show('palm',630,421,183);await wait(1900)
assert.equal((await report('lift')).where,'hand')
await petAt('hand')
for(let k=1;k<=14;k++){await p.evaluate(x=>window.pan=x,k*6);await wait(100)}
const held=await report('held through pan')
assert.ok(held.where==='hand'&&held.screen.x>520)
for(let k=1;k<=10;k++){await move('scene',630,421-k*10);await wait(85)}
assert.ok((await stats()).screen.y<363)
for(let k=1;k<=10;k++){await move('scene',630,321+k*10);await wait(85)}
await wait(650)
assert.equal((await report('lowering stays attached')).where,'hand')
await clear()
const landed=await report('landed')
assert.equal(landed.where,'home')
assert.equal(landed.plane,'tracking')
assert.ok(Math.hypot(landed.screen.x-266,landed.screen.y-420)<12)
assert.ok(landed.reactions.lift===2&&landed.reactions.down===3&&landed.reactions.head===1)
console.log('PASS hand back, palm, head touch, second hand, pressure, pan, release')
await p.click('#exit')
}finally{await b.close()}
