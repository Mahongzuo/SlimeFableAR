import {createServer} from 'node:http'
import {createServer as secure} from 'node:https'
import {readFileSync,createReadStream,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,extname} from 'node:path'
import {networkInterfaces} from 'node:os'
const root=fileURLToPath(new URL(process.env.SLIME_DIST==='preview'?'../work/dist04/':'../dist/',import.meta.url))
const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',wasm:'application/wasm',svg:'image/svg+xml',txt:'text/plain; charset=utf-8',json:'application/json'}
function serve(req,res){
 try{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
  const file=resolve(root,'.'+(rel==='/'?'/index.html':rel))
  if(!file.startsWith(root)||rel.includes('\\')||rel.includes(':')||!statSync(file).isFile())throw Error()
  res.setHeader('Content-Type',types[extname(file).slice(1)]||'application/octet-stream')
  res.setHeader('Permissions-Policy','camera=(self), microphone=()')
  res.setHeader('Cache-Control','no-cache')
  const stream=createReadStream(file)
  stream.on('error',()=>res.destroy());stream.pipe(res)
 }catch{res.writeHead(404);res.end()}
}
const port=Number(process.env.PORT||5273)
export const app=createServer(serve)
app.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+app.address().port))
if(process.argv.includes('--lan')){
 const {TLS_CERT,TLS_KEY}=process.env
 if(!TLS_CERT||!TLS_KEY)throw Error('请先设置手机信任的 HTTPS 证书 TLS_CERT、TLS_KEY 路径')
 const qr=(await import('qrcode')).default
 secure({cert:readFileSync(TLS_CERT),key:readFileSync(TLS_KEY)},serve).listen(port+1,'0.0.0.0',async()=>{
  for(const net of Object.values(networkInterfaces()).flat().filter(x=>x.family==='IPv4'&&!x.internal)){
   const url='https://'+net.address+':'+(port+1)
   console.log(url,await qr.toString(url,{type:'terminal',small:true}))
  }
 })
}