import {ornament,paper} from './crowns'
import {actions,foods,habit,ids,Journal,species,today,validName,type RecordPet} from './companions'
import {el,modal,sheet} from './controls'
import {download,embed,importFile} from './archive'

const atlas=new Image();atlas.src='./elements.webp'
function portrait(i:number){
 const c=paper(460,360),g=c.getContext('2d')!,s=species[i]
 function paint(){
  g.clearRect(0,0,460,360)
  const crown=ornament(i)
  if(i===3||i===5){
   g.drawImage(crown,246,14,126,126);g.save();g.translate(460,0);g.scale(-1,1);g.drawImage(crown,246,14,126,126);g.restore()
  }else g.drawImage(crown,i===0?213:163,i===0?-23:1,153,153)
  const blob=new Path2D('M22 292C20 265 44 267 48 234C75 38 379 42 409 228C414 256 445 276 438 296C425 345 33 343 22 292Z')
  g.save();g.clip(blob);g.fillStyle=s.light;g.fillRect(0,86,460,264)
  if(atlas.naturalWidth)g.drawImage(atlas,i%3*512+9,i<3?9:521,494,494,17,82,426,253)
  g.restore();g.lineWidth=5;g.strokeStyle=s.ink;g.stroke(blob)
  const ellipse=(x:number,y:number,w:number,h:number,color:string,angle=0)=>{
   g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,angle,0,7);g.fill()
  }
  ellipse(116,144,31,10,'#ffffdfbf',-.64)
  for(const x of [157,266]){
   ellipse(x,184,13,21,'#372220',.11);ellipse(x-2,175,4,6,'#fffbe9')
   for(let j=0;j<3;j++)ellipse(x+(x<211?-44:44)+j*9,212,3,10,'#ff8065',.57)
  }
  const mouth=new Path2D('M192 209Q212 212 230 209C226 253 193 254 192 209Z')
  g.strokeStyle='#562c1b';g.fillStyle='#f98254';g.fill(mouth);g.lineWidth=4;g.stroke(mouth)
 }
 paint();if(!atlas.naturalWidth)atlas.addEventListener('load',paint,{once:true})
 return c
}
const personality=(p:RecordPet)=>species[ids.indexOf(p.id)].nature+(habit(p)?' · '+actions[habit(p)!]:'')
const taste=(p:RecordPet)=>p.favorite==='unknown'?'还在尝鲜':foods[p.favorite]
function card(p:RecordPet){
 const i=ids.indexOf(p.id),s=species[i],c=paper(840,1080),g=c.getContext('2d')!
 const fill=(color:string,x:number,y:number,w:number,h:number,r:number)=>{
  g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
 }
 fill(s.ink,0,0,840,1080,0);fill('#fff8e4',12,12,816,1056,36)
 fill(s.light,39,39,762,518,30)
 g.lineWidth=3;g.strokeStyle=s.ink;g.setLineDash([7,10]);g.stroke();g.setLineDash([])
 function text(str:string,x:number,y:number,sz:number,color=s.ink,max=700){
  g.font='bold '+sz+'px Kai, sans-serif';g.fillStyle=color;g.fillText(str,x,y,max)
 }
 text('SlimeFable   /   伙伴身份证',77,99,32)
 text('Nº 0'+(i+1),650,108,30)
 for(let n=0;n<8;n++)text('✦',n%2?665+(n*7)%56:84+n*13,195+Math.floor(n/2)*92,27+n*2,'#fffce5')
 g.fillStyle=s.ink+'32';g.beginPath();g.ellipse(420,456,222,24,0,0,Math.PI*2);g.fill()
 g.drawImage(portrait(i),173,110,494,386)
 g.textAlign='center';text(p.name,420,645,57)
 text(s.type+'系  /  '+personality(p)+(p.hearts>=100?'  /  '+s.title:''),420,708,34)
 text('♥'.repeat(Math.floor(p.hearts/20))+'♡'.repeat(5-Math.floor(p.hearts/20))+'   '+p.hearts+' / 100',420,784,46,'#d25944')
 g.textAlign='left'
 text('初遇   '+p.birth,82,876,32);text('陪伴   '+p.days+' 天',492,876,32)
 text('口味   '+taste(p),82,941,32);text('投喂   '+p.count+' 次',492,941,32)
 text('掌心史莱姆   ·   '+p.id,82,1021,26);text('SLIME FABLE  AR',523,1021,24)
 return c
}
export class Album{
 constructor(private book:Journal,private swap:()=>void,private skill:()=>void){
  const file=el<HTMLInputElement>('backupFile')
  file.onchange=async()=>{
   const f=file.files?.[0];file.value=''
   if(!f)return
   try{
    const d=await importFile(f)
    if(!sheet.open)return
    modal('确认恢复进度','<p>即将替换下列伙伴。你可以先备份现有进度。</p><section id="review"></section><button id="backUp">先备份全部</button><div class="row"><button id="no">取消</button><button id="yes">确认替换</button></div>')
    for(const p of d.pets){
     const line=document.createElement('p')
     line.textContent=species[ids.indexOf(p.id)].type+' · '+book.data.pets[ids.indexOf(p.id)].name+' → '+p.name+'　♥ '+p.hearts
     el('review').append(line)
    }
    el('backUp').onclick=this.backup;el('no').onclick=()=>this.open()
    el('yes').onclick=()=>{book.restore(d);this.swap();this.open('已恢复 '+d.pets.length+' 只伙伴')}
   }catch(e){if(sheet.open)this.open((e as Error).message)}
  }
 }
 private backup=()=>download(new Blob([JSON.stringify(this.book.data)],{type:'application/json'}),'SlimeFableAR-'+today()+'.json')
 badge(){
  const badge=el('friends'),label=document.createElement('span')
  label.textContent=this.book.pet.name
  badge.replaceChildren(portrait(this.book.index),label,'⌄')
 }
 open(note=''){
  const b=this.book,p=b.pet,i=b.index,s=b.spec
  modal('伙伴手册',`<div id="family"></div>
    <section id="entry">
    <form id="rename"><input id="name" aria-label="伙伴名字" maxlength="12"><button>改名</button></form>
    <div class="hearts">${'♥'.repeat(Math.floor(p.hearts/20))}${'♡'.repeat(5-Math.floor(p.hearts/20))}　${p.hearts} / 100</div>
    <p>${p.hearts>=100?s.title+' · ':''}${personality(p)}　最爱 · ${taste(p)}<br>陪伴 ${p.days} 天　吃了 ${p.count} 次　成长 ${p.growth} / 30</p>
    <div class="row"><button id="identity">身份证</button><button id="trick" ${p.hearts<40?'disabled':''}>${s.skill}${p.hearts<40?' · 40 ♥':''}</button></div></section>
    <div class="row"><button id="backUp">备份全部</button><button id="restore">导入卡片或备份</button></div>
    <div role="status" id="notice"></div>
    <details><summary>怎样培养感情？</summary><p>每天第一次摸摸 +2，托举 +1，前三次投喂各 +1。每满一颗心，依次解锁靠近、技能、招呼、花纹、称号。离开再久也不会扣分。进度只在这个浏览器里，换设备前记得备份。</p></details>`)
  el('notice').textContent=b.temporary?'当前仅临时保存，请导出备份。':note
  species.forEach((v,j)=>{
    const btn=document.createElement('button')
    btn.dataset.id=ids[j];btn.setAttribute('aria-pressed',String(i===j))
    btn.style.setProperty('--tone',v.light)
    btn.append(portrait(j),v.type)
    btn.onclick=()=>{if(j!==i){b.choose(j);this.swap()}sheet.close()}
    el('family').append(btn)
  })
  const name=el<HTMLInputElement>('name');name.value=p.name
  el('rename').onsubmit=e=>{
   e.preventDefault()
   if(!validName(name.value)){el('notice').textContent='请起一个 1 到 12 字的名字';return}
   p.name=name.value.trim();b.save();this.badge();this.open('名字记住啦')
  }
  el('trick').onclick=()=>{if(p.hearts>=40){sheet.close();this.skill()}}
  el('identity').onclick=async()=>{
   await atlas.decode().catch(()=>{});if(!sheet.open)return
   const canvas=card(p)
   modal('伙伴身份证','<div id="portrait"></div><div class="row"><button id="shareCard">分享卡片</button><button id="exportPet">保存可导入原图</button></div><p>分享卡片只展示资料。可导入原图含这只伙伴的进度，持有者可以复制。请用原文件传输。</p><button id="return">回到手册</button>')
   el('portrait').append(canvas)
   el('return').onclick=()=>this.open()
   const save=(transfer:boolean)=>canvas.toBlob(async blob=>{
    if(!blob)return
    download(transfer?embed(new Uint8Array(await blob.arrayBuffer()),p):blob,p.id+(transfer?'-save':'-card')+'.png')
   })
   el('shareCard').onclick=()=>save(false);el('exportPet').onclick=()=>save(true)
  }
  el('backUp').onclick=this.backup
  el('restore').onclick=()=>el('backupFile').click()
 }
}