import {browser} from './preview.mjs'
await browser(async({p,b,stats,save,shot,wait,click,move,grab,url,assert,chromium})=>{
await p.goto(url+'&demo');await wait(850)
const hold=async(x,y)=>{
 await p.mouse.move(x,y);await p.mouse.down();await wait(650);await p.mouse.up()
 assert.equal((await stats()).source,'desk')
 await click('#discard')
}
await hold(76,327);await hold(992,266)
await p.setViewportSize({width:390,height:844});await wait(620)
await hold(19,337);await hold(370,301)
await click('#feedBtn');await p.setInputFiles('#imageFile','public/table.webp')
await p.waitForSelector('.lasso')
for(let pass=0;pass<2;pass++){
 const {x,y,width,height}=await p.locator('.lasso canvas').boundingBox()
 await p.mouse.move(x+width*.85,y+height*.21);await p.mouse.down()
 for(let [j,k] of [[.99,.21],[.99,.42],[.85,.42]])await p.mouse.move(x+width*j,y+height*k,{steps:4})
 await p.mouse.up()
 await click('.lasso button:nth-child('+(pass?3:2)+')')
}
await wait(180);assert.equal((await stats()).source,'album')
await grab('#morsel');await move((await stats()).mouth);await wait(340)
await p.mouse.up();await wait(600);assert.equal((await save()).pets[0].count,1)
await click('#friends')
await p.fill('#name','风吹麦浪');await click('#rename button')
const get=async (selector,file)=>{
 const download=p.waitForEvent('download')
 await click(selector);await (await download).saveAs('work/'+file)
}
await get('#backUp','all.json');await click('#identity')
await p.waitForSelector('#portrait canvas');await shot('identity')
await get('#exportPet','wind.png');await get('#shareCard','card.png')
await click('#return');await click('[data-id=DARK]');await p.reload();await wait(500)
assert.equal((await stats()).element,'DARK')
const edge=await chromium.launch({channel:process.env.TRANSFER_BROWSER||'chrome'})
try{
const second=await edge.newPage()
await second.goto(url+'&demo')
const pick=async file=>second.setInputFiles('#backupFile','work/'+file)
await second.click('#friends');await second.click('[data-id=WATER]');await second.click('#friends')
await pick('card.png');await second.waitForSelector('#notice:not(:empty)')
assert.match(await second.textContent('#notice'),/原图/)
await pick('wind.png');await second.click('#no')
await pick('wind.png');await second.click('#yes')
const restored=()=>second.evaluate(()=>JSON.parse(localStorage.getItem('SlimeFableAR.companions')))
assert.equal((await restored()).pets[0].name,'风吹麦浪');assert.equal((await restored()).active,'WATER')
await pick('all.json');await second.click('#yes')
const after=await restored()
assert.equal(after.active,'WIND');assert.equal(after.pets[0].count,1)
assert.ok(!JSON.stringify(after).includes('image'))
console.log('PASS props, lasso, reload, display rejection, isolated context PNG + JSON')

}finally{await edge.close()}
})
