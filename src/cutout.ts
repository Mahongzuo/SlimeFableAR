import {paper} from './crowns'
import type {Kind} from './companions'
import {clamp,type Pt} from './types'
import type {Plane} from './plane'

export type Food={image:HTMLCanvasElement,kind:Kind,source:'tray'|'desk'|'camera'|'album',label?:string}
export function capture(source:HTMLVideoElement|HTMLCanvasElement,mirror:boolean,limit:number){
 const scale=Math.min(1,limit/Math.max(innerWidth,innerHeight))
 const frame=paper(Math.round(innerWidth*scale),Math.round(innerHeight*scale)),g=frame.getContext('2d')!
 const iw=source instanceof HTMLVideoElement?source.videoWidth:source.width
 const ih=source instanceof HTMLVideoElement?source.videoHeight:source.height
 const k=Math.max(frame.width/iw,frame.height/ih)
 if(mirror){g.translate(frame.width,0);g.scale(-1,1)}
 g.drawImage(source,(frame.width-iw*k)/2,(frame.height-ih*k)/2,iw*k,ih*k)
 return frame
}
export async function photo(file:File){
 if(file.size>32*1024*1024||!/^image\/(jpeg|png|webp|gif|avif|heic|heif|bmp)$/.test(file.type))throw Error()
 const img=new Image(),url=URL.createObjectURL(file)
 try{
  img.src=url;await img.decode()
  const k=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight))
  const frame=paper(Math.round(img.naturalWidth*k),Math.round(img.naturalHeight*k))
  frame.getContext('2d')!.drawImage(img,0,0,frame.width,frame.height)
  return frame
 }finally{URL.revokeObjectURL(url)}
}
function clip(source:HTMLCanvasElement|HTMLImageElement,points:Pt[]){
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
 if(Math.min(w,h)<7)return
 const k=Math.min(1,420/Math.max(w,h))
 const c=paper(Math.ceil(w*k),Math.ceil(h*k)),g=c.getContext('2d')!
 g.scale(k,k);g.translate(-x,-y);g.beginPath()
 for(const p of points)g.lineTo(p.x,p.y)
 g.closePath();g.clip();g.drawImage(source,0,0)
 return c
}
export function deskFood(point:Pt):Food|undefined{
 const img=document.querySelector<HTMLImageElement>('#desk img')!
 if(!img.naturalWidth)return
 const tall=img.currentSrc.includes('desk-tall')
 const w=img.naturalWidth,h=img.naturalHeight,k=Math.max(innerWidth/w,innerHeight/h)
 const s=w/(tall?300:600)
 const x=(point.x-(innerWidth-w*k)*.5)/k/s,y=(point.y-(innerHeight-h*k)*(matchMedia("(min-aspect-ratio:4/5) and (max-aspect-ratio:4/3)").matches?.37:.41))/k/s
 const masks:[Kind,number[],string][]=tall?[
  ['book',[0,236,37,233,43,267,0,278],'书'],
  ['unknown',[12,242,13,210,17,197,4,178,13,163,39,160,43,177,59,177,65,196,44,201,34,212,40,240],'花瓶'],
  ['drink',[262,201,277,198,300,201,300,242,293,247,270,247,264,242],'杯子']
 ]:[
  ['book',[0,155,31,152,74,168,75,182,80,190,79,205,0,222],'书'],
  ['unknown',[27,154,26,121,35,98,14,49,51,30,71,39,78,69,105,54,116,78,69,106,75,159,54,163],'花瓶'],
  ['drink',[513,94,536,88,581,90,590,94,591,109,600,112,600,146,579,157,575,168,539,172,519,166,515,155],'杯子']
 ]
 for(const [kind,coords,label] of masks){
  const path=new Path2D(),points=[]
  for(let i=0;i<coords.length;i+=2){path.lineTo(coords[i],coords[i+1]);points.push({x:coords[i]*s,y:coords[i+1]*s})}
  if(paper(1).getContext('2d')!.isPointInPath(path,x,y))return {image:clip(img,points)!,kind,source:'desk',label}
 }
}
export function lasso(frame:HTMLCanvasElement,source:Food['source'],done:(food?:Food)=>void){
 const dialog=document.createElement('dialog')
 dialog.className='lasso'
 dialog.innerHTML='<h2>圈出想喂的部分</h2><p>沿轮廓画一圈，松手自动闭合。</p><canvas></canvas><div><button>取消</button><button>重画</button><button disabled>选好了</button></div>'
 const c=dialog.querySelector('canvas')!,g=c.getContext('2d')!
 c.width=frame.width;c.height=frame.height
 const [cancel,retry,ok]=dialog.querySelectorAll('button')
 const points:Pt[]=[]
 let crop:HTMLCanvasElement|undefined,active=-1
 const redraw=()=>{
  g.drawImage(frame,0,0)
  if(!points.length)return
  g.beginPath();for(const p of points)g.lineTo(p.x,p.y)
  if(active===-1)g.closePath()
  g.lineWidth=3*c.width/c.clientWidth;g.strokeStyle='#24462f';g.stroke()
  g.lineWidth*=.58;g.strokeStyle='#fff893';g.stroke()
  g.fillStyle='#ffec7433';g.fill()
 }
 const add=(e:PointerEvent)=>{
  const r=c.getBoundingClientRect()
  if(points.length<4096)points.push({x:clamp((e.clientX-r.left)/r.width,0,1)*c.width,y:clamp((e.clientY-r.top)/r.height,0,1)*c.height})
  redraw()
 }
 const reset=()=>{active=-1;points.length=0;crop=undefined;ok.disabled=true;redraw()}
 c.onpointerdown=e=>{if(e.isPrimary){reset();active=e.pointerId;c.setPointerCapture(active);add(e)}}
 c.onpointermove=e=>{if(active===e.pointerId)add(e)}
 c.onpointerup=e=>{
  if(active!==e.pointerId)return
  active=-1;add(e)
  let twice=0
  points.forEach((p,i)=>{const q=points[(i+1)%points.length];twice+=p.x*q.y-q.x*p.y})
  if(Math.abs(twice)>150)crop=clip(frame,points)
  ok.disabled=!crop
 }
 c.onpointercancel=reset;retry.onclick=reset
 ok.onclick=()=>dialog.close('keep');cancel.onclick=()=>dialog.close()
 dialog.onclose=()=>{dialog.remove();done(dialog.returnValue==='keep'&&crop?{image:crop,source,kind:'unknown'}:undefined)}
 document.body.append(dialog);dialog.showModal();redraw()
 return ()=>dialog.close()
}
const kinds:Record<string,Kind>={banana:'fruit',apple:'fruit',orange:'fruit',cake:'sweet',donut:'sweet',cup:'drink',bottle:'drink','wine glass':'drink',book:'book',keyboard:'device','cell phone':'device',mouse:'device',laptop:'device',tv:'device',remote:'device'}
export class Cutter{
 private worker?:Worker
 private seq=0
 private pending?:(image?:ImageData)=>void
 stop(){
  this.pending?.();this.worker?.terminate();this.worker=undefined
 }
 private segment(image:ImageData,x:number,y:number,margin:number){
  this.pending?.()
  const id=++this.seq
  return new Promise<ImageData|undefined>(resolve=>{
   const worker=this.worker??=new Worker(new URL('vision/food-worker.js',document.baseURI))
   const timer=window.setTimeout(()=>this.stop(),5200)
   this.pending=result=>{clearTimeout(timer);this.pending=undefined;resolve(result)}
   worker.onerror=()=>this.stop()
   const send=()=>worker.postMessage({image,x,y,margin,id},[image.data.buffer])
   const warm=!!worker.onmessage
   worker.onmessage=({data})=>{if(data.ready)send();else if(data.id===id)this.pending?.(data.image)}
   if(warm)send()
  })
 }
 async copy(frame:HTMLCanvasElement,pt:Pt,plane:Plane,low:boolean):Promise<Food|undefined>{
  const {width:w,height:h}=frame,x=pt.x*w/innerWidth,y=pt.y*h/innerHeight
  const candidates=plane.objects(frame).flatMap(d=>{
   const b=d.boundingBox,tag=d.categories[0]?.categoryName
   if(!b||!tag||['person','dining table'].includes(tag)||x<b.originX||y<b.originY||x>b.originX+b.width||y>b.originY+b.height)return []
   return [{...b,tag}]
  }).sort((a,b)=>a.width*a.height-b.width*b.height)
  const box=candidates[0],size=Math.min(w,h)*.58
  const bw=box?box.width*1.32:size,bh=box?box.height*1.32:size
  const left=Math.max(0,box?box.originX-.16*box.width:x-bw/2),top=Math.max(0,box?box.originY-.16*box.height:y-bh/2)
  const sw=Math.min(w-left,bw),sh=Math.min(h-top,bh),k=Math.min(1,(low?154:236)/Math.max(sw,sh))
  if(Math.min(sw,sh)<24)return
  const crop=paper(Math.round(sw*k),Math.round(sh*k)),g=crop.getContext('2d')!
  g.drawImage(frame,left,top,sw,sh,0,0,crop.width,crop.height)
  const data=await this.segment(g.getImageData(0,0,crop.width,crop.height),(x-left)*k,(y-top)*k,box?.055:.027)
  if(!data)return
  g.putImageData(data,0,0)
  let l=data.width,r=0,u=data.height,v=0
  for(let j=0;j<data.height;j++)for(let i=0;i<data.width;i++)if(data.data[(j*data.width+i)*4+3]){
   l=Math.min(l,i);r=Math.max(r,i);u=Math.min(u,j);v=Math.max(v,j)
  }
  if(Math.min(r-l,v-u)<9)return
  const image=paper(r-l+1,v-u+1)
  image.getContext('2d')!.drawImage(crop,-l,-u)
  return {image,source:'camera',kind:kinds[box?.tag]??'unknown',label:box?.tag}
 }
}