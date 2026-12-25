const paths:Record<string,string>={
 camera:'<path d="M3 7h4l2-3 6 .2 2 2.8h3q2 .2 2 2l-.2 9q0 2-2 2L4 20q-2 0-2-2V9q0-2 1-2Z"/><circle cx="12" cy="13" r="4.5" fill="#82a99a"/><path d="M10 12q.5-1 1-1" stroke="white"/><path d="M18.3 9.5h1" stroke="#e97546"/>',
 play:'<path d="M7 4 20 12 7 20z"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
 muted:'<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m0-6-6 6"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3h.01"/>',
 close:'<path d="M6 6l12 12M6 18 18 6"/>',
 reset:'<path d="M3 9V4m0 5h5m-5 0a9 9 0 1 1 1 9"/>',
 hat:'<circle cx="12" cy="14" r="7"/><path d="M10 14h.1m3.9 0h.1M10.5 17q1.5 1 3 0M7 8Q7-2 12 5q5-7 5 3"/>',
 screen:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m7 15 4-4 4 4m2-6h.01"/>',
 world:'<path d="m12 2 9 5v10l-9 5-9-5V7zm-9 5 9 5 9-5m-9 5v10"/>',
 hand:'<path d="M6 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 1 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 1 1 3 0v7a7 7 0 0 1-13 4l-3-5q-1-3 2-2l2 2Z"/>'
}
export const icon=(key:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[key]+'</svg>'
export const el=<T extends HTMLElement=HTMLButtonElement>(id:string)=>document.getElementById(id) as T
export function setup(){
  for(const [id,key] of Object.entries({start:'camera',toLive:'camera',sound:'sound',privacy:'lock',exit:'close',close:'close',help:'help',shutter:'camera',carry:'hand',hat:'hat',reset:'reset'})){
    el(id).insertAdjacentHTML('afterbegin',icon(key))
  }
}
let messageTimer=0
export function msg(message:string,ms=3200){
  clearTimeout(messageTimer);el('msg').hidden=!message;el('msg').textContent=message
  messageTimer=window.setTimeout(()=>el('msg').hidden=true,ms)
}
export const sheet=el<HTMLDialogElement>('sheet')
export function modal(title:string,html:string){
  el('contents').innerHTML='<h2>'+title+'</h2>'+html
  if(!sheet.open)sheet.showModal()
}
export function snapshot(video:HTMLVideoElement|HTMLCanvasElement,mirror:boolean,body:HTMLCanvasElement,fx:HTMLCanvasElement){
  const c=document.createElement('canvas'),g=c.getContext('2d')!
  const w=c.width=body.width,h=c.height=body.height
  const iw=video instanceof HTMLVideoElement?video.videoWidth:video.width
  const ih=video instanceof HTMLVideoElement?video.videoHeight:video.height
  const scale=Math.max(w/iw,h/ih)
  const vw=iw*scale,vh=ih*scale
  g.save()
  if(mirror){g.translate(w,0);g.scale(-1,1)}
  g.drawImage(video,(w-vw)/2,(h-vh)/2,vw,vh)
  g.restore();g.drawImage(body,0,0);g.drawImage(fx,0,0,w,h)
  c.toBlob(blob=>{
    if(!blob){msg('照片生成失败，请重试');return}
    const url=URL.createObjectURL(blob),name='SlimeFable-'+Date.now()+'.jpg'
    modal('和史莱姆合影','<img id="photo" alt="合影预览"><a class="primary" id="save">保存照片</a><button id="share">分享照片</button><p>照片只在本机生成。手机也可以长按图片保存。</p>')
    el<HTMLImageElement>('photo').src=url
    const save=el<HTMLAnchorElement>('save');save.href=url;save.download=name
    const file=new File([blob],name,{type:'image/jpeg'})
    el('share').hidden=!navigator.canShare?.({files:[file]})
    el('share').onclick=()=>navigator.share({files:[file]}).catch(()=>{})
    sheet.addEventListener('close',()=>{URL.revokeObjectURL(url);el('contents').replaceChildren()},{once:true})
  },'image/jpeg',.95)
}
