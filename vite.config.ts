import {defineConfig} from 'vite'
import {readFileSync} from 'node:fs'
const {version}=JSON.parse(readFileSync(new URL('package.json',import.meta.url),'utf8'))
export default defineConfig({
  base:'./',
  define:{'import.meta.env.APP_VERSION':JSON.stringify(version)},
  plugins:[{name:'preview-version',generateBundle(){
    this.emitFile({type:'asset',fileName:'version.json',source:JSON.stringify({version})})
  }}],
  build:{rollupOptions:{output:{manualChunks:{three:['three']}}}}
})
