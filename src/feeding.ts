import {capture,photo,Cutter,deskFood,lasso,type Food} from './cutout'
import {el,msg} from './controls'
import {foods,type Kind} from './companions'
import type {Camera} from './camera'
import type {Plane} from './plane'
import type {Pet} from './pet'
import {dist,clamp,type Pt} from './types'
import {makeSnacks,snacks,snackSvg} from './snacks'

const now=()=>performance.now()/1000
const pointer=(e:PointerEvent)=>({x:e.clientX,y:e.clientY})
const items=makeSnacks()
export class Feeding{
 private cutter=new Cutter()
 private epoch=0
 private stopLasso?:()=>void
 private original?:HTMLCanvasElement
 private long=0
 private id=-1
 private finger=false
 private start?:Pt
 private pos={x:0,y:0}
 private food?:Food
 private eating?:{food:Food,at:number,from:Pt}
 private waiting=false
 private dragged=false
 private near=false
 private tray=el('tray')
 private ghost=el('morsel')
 private bar=el('correction')
 low=false
 get active(){return !!(this.waiting||this.food||this.eating||this.stopLasso)}
 get busy(){return this.active||!this.tray.hidden}
 get state(){return this.eating?'eating':this.waiting?'cutting':this.stopLasso?'lasso':this.food?this.pet.gel.ready?'open':this.id<0?'preview':'drag':'idle'}
 get source(){return this.food?.source}
 get hint(){
  if(this.waiting)return '正在取出影像…'
  if(this.food)return this.pet.gel.ready?'松手，啊呜！':this.id<0?'拖到我嘴边试试':'靠近嘴巴，张嘴再松手'
  if(!this.tray.hidden)return '拖一块点心，或从相册圈一份'
  return ''
 }
 constructor(private pet:Pet,private plane:Plane,private cam:Camera,private shown:()=>boolean,private eat:(k:Kind)=>void){
  this.tray.innerHTML=snacks.map(([name],i)=>'<button aria-label="'+name+'">'+snackSvg(i)+'<span>'+name+'</span></button>').join('')+
   '<button id="album"><svg viewBox="0 0 32 32"><rect x="3" y="5" width="26" height="22" rx="3" fill="#a7dce7"/><circle cx="11" cy="12" r="3" fill="#fff581"/><path d="M4 23L14 16 18 20 24 14 29 22V26H4Z" fill="#97bf5a"/></svg><span>相册</span></button>'
  this.tray.querySelectorAll('button').forEach((b,i)=>{
   if(i===items.length)return
   b.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    this.clear();this.food=items[i];this.grab(e)
   }
   b.onclick=e=>{if(e.detail===0&&this.food!==items[i]){this.clear();this.present(items[i])}}
  })
  this.ghost.onpointerdown=e=>{if(e.isPrimary&&e.button===0)this.grab(e)}
  el('feedBtn').onclick=()=>{
   const open=this.tray.hidden&&(!this.active||!!this.eating);this.clear()
   if(!this.shown()){msg('先把我放在桌上，或让我跳到掌心吧');return}
   this.tray.hidden=!open
  }
  el('discard').onclick=()=>this.clear()
  el('redraw').onclick=()=>{if(this.original&&this.food)this.trace(this.original,this.food.source)}
  const input=el<HTMLInputElement>('imageFile')
  el('album').onclick=()=>{input.value='';input.click()}
  input.onchange=async()=>{
   const f=input.files?.[0];input.value=''
   if(!f)return
   this.clear();const n=this.epoch
   try{const frame=await photo(f);if(n===this.epoch)this.trace(frame,'album')}
   catch{if(n===this.epoch)msg('照片打不开，请选用 32 MB 以内的 JPG 或 PNG')}
  }
  document.addEventListener('pointermove',e=>{
   if(this.long&&this.start&&e.pointerId===this.id&&dist(this.start,pointer(e))>15)this.disarm()
   if(e.pointerId!==this.id||this.long)return
   if(this.start&&dist(this.start,pointer(e))>7)this.dragged=true
   this.move(e)
  },true)
  document.addEventListener('pointerup',e=>{
   if(e.pointerId!==this.id)return
   if(this.long){this.disarm();return}
   this.move(e);this.id=-1
   if(!this.food)return
   if(!this.dragged){this.present(this.food);return}
   const g=pet.gel
   if(g.ready&&this.valid()){
    this.eating={at:now(),food:this.food,from:this.pos}
    this.eat(this.food.kind);pet.swallow(now(),this.food.kind)
    this.food=undefined;this.original=undefined;this.resetUI();this.near=false
   }else this.clear()
  },true)
  document.addEventListener('pointercancel',e=>{if(e.pointerId===this.id)this.clear()},true)
  document.addEventListener('keydown',e=>{if(e.key==='Escape')this.clear()})
 }
 private grab(e:PointerEvent){
  this.start=pointer(e);this.dragged=false;this.id=e.pointerId;this.finger=e.pointerType==='touch'
  el('stage').setPointerCapture(e.pointerId)
  this.tray.hidden=true;this.bar.hidden=true;this.move(e)
 }
 private move(e:PointerEvent){
  this.pos=pointer(e)
  if(this.finger)this.pos.y-=38
  if(this.food)this.drawCopy()
 }
 private drawCopy(){
  const image=this.food!.image
  if(this.ghost.firstChild!==image)this.ghost.replaceChildren(image)
  this.ghost.hidden=false
  this.ghost.style.left=this.pos.x+'px';this.ghost.style.top=this.pos.y+'px'
 }
 private present(food:Food){
  this.food=food;this.waiting=false
  this.pos={x:innerWidth*.74,y:innerHeight*.66}
  this.id=-1;this.drawCopy();this.bar.hidden=false
  el('redraw').hidden=!this.original
  el('flavor').textContent=food.label&&food.source!=='camera'?food.label:foods[food.kind]
 }
 private trace(frame:HTMLCanvasElement,source:Food['source']){
  this.clear();this.original=frame
  const n=this.epoch
  this.stopLasso=lasso(frame,source,food=>{
   if(n!==this.epoch)return
   this.stopLasso=undefined
   if(food)this.present(food);else this.clear()
  })
 }
 arm(e:PointerEvent,live:boolean,claim:()=>void){
  if(this.active||!this.shown())return
  const pt=pointer(e),item=live?undefined:deskFood(pt)
  if(!live&&!item)return
  const video=this.cam.displayed??this.cam.video
  if(live&&!video)return
  let frame:HTMLCanvasElement|undefined
  if(live&&video)try{frame=capture(video,this.cam.mirror,this.low?640:1024)}catch{return}
  this.start=pt;this.id=e.pointerId
  this.long=window.setTimeout(async()=>{
   this.long=0;claim();this.grab(e)
   if(item){this.food=item;this.drawCopy();return}
   if(!frame)return
   this.original=frame;this.waiting=true
   const n=this.epoch
   const food=await this.cutter.copy(frame,pt,this.plane,this.low).catch(()=>undefined)
   if(n!==this.epoch)return
   this.waiting=false
   if(!food){this.trace(frame,'camera');return}
   if(this.id<0)this.present(food)
   else{this.food=food;this.drawCopy()}
  },450)
 }
 get armed(){return !!this.long}
 private disarm(){clearTimeout(this.long);this.long=0;this.id=-1}
 private resetUI(){
  this.tray.hidden=this.ghost.hidden=this.bar.hidden=true;this.ghost.replaceChildren()
  this.pet.food=undefined;this.pet.gel.ready=this.pet.gel.favorite=false
 }
 clear(){
  this.epoch++;this.disarm()
  if(this.waiting)this.cutter.stop()
  this.stopLasso?.();this.stopLasso=undefined;this.original=undefined
  this.food=this.eating=undefined;this.waiting=this.near=false;this.resetUI()
  this.pet.gel.bulge=0;this.pet.gel.watching=false;this.pet.mealAt=-10
 }
 shutdown(){this.clear();this.cutter.stop()}
 private valid(){
  const p=this.pet,m=p.gel.mouth
  return this.shown()&&!p.flying&&m.visible&&dist(this.pos,m)<clamp(p.screen.w*.196,36,103)
 }
 update(t:number,favorite:Kind){
  const p=this.pet,g=p.gel
  if(this.eating&&t-this.eating.at>1.65)this.eating=undefined
  g.watching=!!(this.food||this.eating);p.food=this.food?this.pos:undefined
  g.favorite=!!(this.food&&favorite!=='unknown'&&this.food.kind===favorite)
  g.ready=!!this.food&&this.id>=0&&this.valid()
  if(!g.ready&&this.near&&this.food)g.face.pulse('Hurt',.3,95)
  this.near=g.ready
  if(this.food)this.ghost.classList.toggle('yum',g.ready)
 }
 draw(c:CanvasRenderingContext2D,t:number){
  const m=this.pet.gel.mouth,a=this.pet.screen
  if(this.food&&this.id>=0&&m.visible){
   c.save();c.strokeStyle=this.near?'#fff6ac':'#fffdeb99';c.lineWidth=2.3;c.setLineDash([3,5])
   c.beginPath();c.arc(m.x,m.y,clamp(a.w*.13,24,60),t,t+Math.PI*2);c.stroke();c.restore()
  }
  if(!this.eating)return
  const {food,from,at}=this.eating,img=food.image,age=t-at
  const enter=clamp(age/.26,0,1),u=clamp((age-.26)/.4,0,1),k=Math.sin(u*1.57)
  const size=(1-enter)*70+a.w*(.07+.15*k)*enter
  const x=(1-enter)*from.x+enter*m.x+(a.x-m.x)*k+a.w*.048*k*Math.sin(age*10)
  const y=(1-enter)*from.y+enter*m.y+(a.y-a.w*.20-m.y)*k
  c.save()
  if(age>.27){c.beginPath();c.ellipse(a.x,a.y-a.w*.25,a.w*.407,a.w*.235,0,0,Math.PI*2);c.clip()}
  c.globalAlpha=(1-.35*k)*clamp((1.42-age)*1.7,0,1)
  c.translate(x,y);c.rotate(k*age*(food.kind==='unknown'?6.5:2.9))
  const scale=size/Math.max(img.width,img.height);c.scale(scale,scale)
  c.drawImage(img,-img.width/2,-img.height/2);c.restore()
  if(age>.41&&age<1.42){
   const note=food.label==='keyboard'?'A  B  C':({fruit:'咔嚓！',sweet:'♡  ♡  ♡',drink:'咕嘟～',device:'嗡嗡嗡',book:'嗯，懂了！',unknown:'咕噜…？'})[food.kind]
   c.save();c.globalAlpha=clamp((1.42-age)*4,0,1);c.translate(clamp(a.x+a.w*.32,70,innerWidth-70),Math.max(56,a.y-a.w*(.66+.1*age)))
   c.rotate(-.13);c.font='bold 22px sans-serif';c.textAlign='center';c.strokeStyle='#fff8d5';c.lineWidth=5;c.strokeText(note,0,0);c.fillStyle='#653b21';c.fillText(note,0,0);c.restore()
  }
 }
}