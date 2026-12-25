import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const url=process.env.QA_URL||'http://127.0.0.1:5273/?stats'
const real=process.argv.includes('--camera')
const b=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
 const errors=[]
 const page=await b.newPage({permissions:real?['camera']:[],viewport:{width:1100,height:740}})
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('INFO: Created TensorFlow Lite XNNPACK delegate')&&errors.length<4)errors.push(m.text().slice(0,160))})
 page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)errors.push('external request')})
 await page.addInitScript(real=>{
  const media=navigator.mediaDevices,original=media.getUserMedia.bind(media)
  media.getUserMedia=async options=>{
   if(window.deny)throw new DOMException('denied','NotAllowedError')
   if(options.audio)throw Error('Unexpected audio')
   if(real)window.sample=await original(options)
   else{
    const c=document.createElement('canvas');c.width=1100;c.height=740
    const g=c.getContext('2d')
    setInterval(()=>{g.fillStyle='#426059';g.fillRect(0,0,c.width,c.height)},40)
    window.sample=c.captureStream(25)
   }
   return window.sample
  }
 },real)
 await page.goto(url)
 const click=id=>page.locator('#'+id).click()
 const stats=()=>page.evaluate(()=>window.slimeStats)
 await click('demo')
 await page.waitForTimeout(650)
 await page.mouse.click(550,334)
 assert.ok((await stats()).reactions.stroke)
 await click('carry');await page.mouse.move(338,300);await page.waitForTimeout(620)
 assert.equal((await stats()).where,'hand')
 await click('carry');await click('exit')
 if(!real){
  await page.evaluate(()=>{window.deny=true})
  await click('start');await page.waitForSelector('#retry')
  await page.evaluate(()=>{window.deny=false})
  await click('retry')
 }else await click('start')
 await page.waitForFunction(()=>window.slimeStats.frames>=5)
 assert.equal((await stats()).detector,true)
 await click('hat')
 await page.mouse.click(535,412)
 assert.ok((await stats()).placed)
 await page.waitForTimeout(real?5500:1150)
 console.log('camera',await page.evaluate(()=>{
 const v=document.querySelector('video'),s=window.slimeStats
 return {mode:s.session,video:[v.videoWidth,v.videoHeight],decoded:v.getVideoPlaybackQuality().totalVideoFrames,paint:s.fps,inferences:s.frames,lastMs:s.ms,state:window.sample.getVideoTracks()[0].readyState}
 }))
 if(!real){
  await page.waitForFunction(()=>window.slimeStats.plane==='weak')
  assert.ok(await page.isDisabled('#shutter'))
  await click('mode')
  assert.equal((await stats()).fixed,true)
  await page.waitForTimeout(950)
  await click('shutter');await page.waitForFunction(()=>document.querySelector('#photo')?.naturalWidth>0)
  assert.ok(await page.evaluate(()=>{const i=document.querySelector('#photo'),c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight
  const g=c.getContext('2d');g.drawImage(i,0,0);const p=g.getImageData(460,290,150,100).data;let green=0
  for(let k=0;k<p.length;k+=4)if(p[k+1]>148&&p[k+1]>p[k+2]+20)green++
  const greenAt=(x,y)=>{const q=g.getImageData(x,y,1,1).data;return q[1]>128&&q[1]>q[2]+20}
  let leaf=0,shadow=0
  for(let y=219;y<260;y+=2)for(let x=545;x<641;x+=2)if(greenAt(x,y))leaf++
  for(let y=421;y<444;y++)if(g.getImageData(536,y,1,1).data[1]<94)shadow++
  return green>6000&&leaf>65&&shadow>=1&&i.naturalWidth===1100}))
  const d=page.waitForEvent('download');await click('save');assert.match((await d).suggestedFilename(),/\.jpg$/)
  await click('close');await click('reset');assert.equal((await stats()).placed,false)
  await page.setViewportSize({width:390,height:844});await page.mouse.click(160,360)
  assert.ok((await stats()).placed)
 }
 await click('exit')
 assert.equal(await page.evaluate(()=>window.sample.getVideoTracks()[0].readyState),'ended')
 assert.equal((await stats()).ready,false)
 assert.deepEqual(errors,[])
 console.log('PASS',real?'real camera released':'demo, denial, retry, mock stream, shutter, download, reset, resize, release')
}finally{await b.close()}