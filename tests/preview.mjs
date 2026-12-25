import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
export async function browser(run){
mkdirSync('work',{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1080,height:740},acceptDownloads:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('XNNPACK'))errors.push(e.text().slice(0,750))})
p.on('request',r=>{if(r.url().startsWith('http')&&(r.method()!=='GET'||new URL(r.url()).origin!==new URL(url).origin))errors.push('request '+r.method())})
const stats=()=>p.evaluate(()=>window.slimeStats)
const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('SlimeFableAR.companions')))
const shot=(key,clip)=>p.screenshot({path:'work/'+key+'.jpg',quality:93,clip})
const wait=ms=>p.waitForTimeout(ms)
const click=sel=>p.click(sel)
const move=pt=>p.mouse.move(pt.x,pt.y)
const grab=async(sel,mouse=p.mouse)=>{let a=await p.locator(sel).boundingBox();await mouse.move(a.x+a.width*.5,a.y+a.height*.5);await mouse.down()}
const url=process.env.QA_URL||'http://127.0.0.1:5273/?stats'
p.setDefaultTimeout(5000)
await run({p,b,stats,save,shot,wait,click,move,grab,url,assert,chromium})
assert.deepEqual(errors,[])
}finally{await b.close()}
}
