import {mkdirSync,readdirSync,readFileSync,statSync,writeFileSync} from 'node:fs'
import {zipSync,unzipSync} from 'fflate'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
const files={}
function gather(name){
 if(/^docs\/(PROGRESS|QA).*\.md$/i.test(name))return
 if(['public/xr','public/vision/wasm','public/vision/opencv.js'].includes(name))return
 if(statSync(name).isDirectory()){for(const f of readdirSync(name))gather(name+'/'+f);return}
 files['SlimeFableAR/'+name]=new Uint8Array(readFileSync(name))
}
for(const item of ['src','tools','tests','docs','public','dist','README.md','LICENSE','.gitattributes','index.html','package.json','package-lock.json','vite.config.ts','tsconfig.json','.gitignore','启动体验.cmd'])gather(item)
const folder=resolve(process.argv[2]||'work')
mkdirSync(folder,{recursive:true})
const {version}=JSON.parse(readFileSync('package.json','utf8'))
const target=resolve(folder,'SlimeFableAR-V'+version+'.zip')
writeFileSync(target,zipSync(files,{level:5}))
const check=unzipSync(readFileSync(target))
for(const [name,data] of Object.entries(files))assert.deepEqual(data,check[name])
console.log('Verified',Object.keys(check).length,'files',statSync(target).size,'bytes')