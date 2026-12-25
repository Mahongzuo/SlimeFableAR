import {browser} from './preview.mjs'
await browser(async({p,b,stats,save,shot,wait,click,move,grab,url,assert,chromium})=>{
const ids=['WIND','FIRE','WATER','VOLT','STONE','DARK']
await p.goto(url+'&demo')
await wait(850)
const select=async id=>{await click('#friends');await click('[data-id='+id+']');assert.equal((await stats()).element,id)}
for(let n=0;n<20;n++)await select(ids[(n+1)%6])
for(const [i,id] of ids.entries()){
 await select(id);await wait(260)
 const proof=async n=>{
  const {screen:a}=await stats()
  await shot('view'+String(i*6+n).padStart(2,'0'),{x:a.x-245,y:Math.max(0,a.y-311),width:490,height:355})
 }
 const tease=async (repeats)=>{
  await click('#feedBtn');await grab('#tray button:first-child')
  await wait(405)
  for(let j=0;j<repeats;j++){
   await move((await stats()).mouth);await wait(300)
   assert.equal((await stats()).meal,'open')
   await p.mouse.move(912,410);await wait(200)
   assert.equal((await stats()).meal,'drag')
  }
  assert.equal((await save()).pets[i].count,0)
  await move((await stats()).mouth);await wait(360)
  assert.equal((await stats()).meal,'open')
  await p.mouse.up();await wait(610)
 }
 await proof(0)
 await click('#spin')
 for(const n of [1,2]){
  await p.mouse.move(175,414);await p.mouse.down();await p.mouse.move(360,414,{steps:5});await p.mouse.up();await wait(400)
  await proof(n)
 }
 await click('#spin')
 await tease(i===0?3:0)
 await proof(5)
 assert.equal((await save()).pets[i].count,1)
 await click('#front');await wait(1040)
 await p.mouse.move(558,298);await p.mouse.down();await p.mouse.move(558,434,{steps:6});await wait(270)
 await proof(3);await p.mouse.up();await wait(430)
 await click('#carry');await p.mouse.move(540,350);await wait(690)
 await proof(4)
 await click('#carry');await wait(860)
 await click('#feedBtn');await grab('#tray button:first-child');await move((await stats()).mouth);await wait(360);await p.mouse.up()
 await wait(200);assert.equal((await save()).pets[i].count,2)
 console.log(id,'OK')
}
console.log('Chrome',b.version())
})
