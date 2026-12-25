// Windows preview launcher. Keep one stable origin for browser-local saves.
import {readFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
const version=JSON.parse(readFileSync('package.json','utf8')).version
function matches(dir){
 try{return JSON.parse(readFileSync(dir+'/version.json','utf8')).version===version}
 catch{return false}
}
const dir=matches('dist')?'dist':'work/dist04'
if(!matches(dir))process.exit(2)
const html=readFileSync(dir+'/index.html','utf8')
const port=5274,url='http://127.0.0.1:'+port+'/'
const open=()=>{
 console.log(url)
 if(!process.argv.includes('--probe'))execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true})
}
const res=await fetch(url,{signal:AbortSignal.timeout(1500),redirect:'error'}).catch(()=>undefined)
if(res){
 if(await res.text()!==html)throw Error('Port 5274 is occupied by a different build. Close it before starting this preview.')
 open()
}else{
 process.env.PORT=String(port)
 process.env.SLIME_DIST=dir==='dist'?'':'preview'
 const {app}=await import('./serve.mjs')
 if(app.listening)open()
 else app.once('listening',open)
}
