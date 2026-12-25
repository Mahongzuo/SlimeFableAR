export const ids=['WIND','FIRE','WATER','VOLT','STONE','DARK'] as const
export type Id=typeof ids[number]
export const species=[
 {type:'风',nature:'好奇',skill:'叶子旋风',title:'追风的旅伴',hello:'今天的风里有你的味道！',ink:'#425c23',light:'#d6ed97',lip:[-.20,.36]},
 {type:'火',nature:'急性子',skill:'火花喷嚏',title:'暖炉守夜人',hello:'我把阳光留给你啦！',ink:'#963d21',light:'#ffcf8d',lip:[-.12,.32]},
 {type:'水',nature:'慢热',skill:'泡泡浴',title:'湖心的小浪花',hello:'咕嘟，想你了。',ink:'#135775',light:'#a4e6f4',lip:[-.15,.29]},
 {type:'雷',nature:'活泼',skill:'心形电弧',title:'心跳发电站',hello:'噼啪！跟我击个掌！',ink:'#403489',light:'#c9c8ff',lip:[-.08,.38]},
 {type:'物',nature:'稳重',skill:'碎晶轻震',title:'琥珀收藏家',hello:'唔，给你攒了一颗星。',ink:'#75441f',light:'#f5d29a',lip:[-.14,.26]},
 {type:'暗',nature:'害羞',skill:'眨眼弯月',title:'枕边的银河',hello:'月亮也在等你哦。',ink:'#372651',light:'#dfc7f6',lip:[-.10,.33]}
]
export const foods={fruit:'水果',sweet:'甜点',drink:'饮料',device:'电子设备',book:'书本',unknown:'神秘食物'}
export type Kind=keyof typeof foods
export const actions={stroke:'爱贴贴',lift:'爱兜风',eat:'爱尝鲜'}
type Act=keyof typeof actions
export function today(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export function fresh(id:Id){
 return {id,name:species[ids.indexOf(id)].type+'史莱姆',birth:'',days:0,day:'',stroke:false,lift:false,meals:0,
  hearts:0,growth:0,count:0,favorite:'unknown' as Kind,menu:[] as Kind[],history:[] as Act[]}
}
export type RecordPet=ReturnType<typeof fresh>
export function initial(){
 return {version:1,app:'SlimeFableAR',active:'WIND' as Id,pets:ids.map(fresh)}
}
export function habit(p:RecordPet){
 return p.history.length<10?undefined:(Object.keys(actions) as Act[]).find(k=>p.history.filter(a=>a===k).length>=p.history.length*.6)
}
export function interact(p:RecordPet,a:Act,kind:Kind='unknown',day=today()){
 p.birth||=day
 if(day!==p.day){
  p.day=day;p.days++;p.stroke=p.lift=false;p.meals=0
 }
 const before=p.hearts
 const gain=a==='eat'?Number(p.meals<3):p[a]?0:a==='stroke'?2:1
 p.hearts=Math.min(100,before+gain)
 p.history=[...p.history.slice(-19),a]
 if(a==='eat'){
  p.menu=[...p.menu.slice(-19),kind]
  p.count++;p.meals=Math.min(3,p.meals+1);p.growth=Math.min(30,p.growth+gain)
  const tally=(Object.keys(foods) as Kind[]).filter(k=>k!=='unknown')
    .map(k=>({k,n:p.menu.filter(item=>item===k).length})).sort((a,b)=>b.n-a.n)
  if(tally[0].n>=3&&tally[0].n>tally[1].n)p.favorite=tally[0].k
  else if(tally[0].n<3)p.favorite='unknown'
 }else p[a]=true
 return Math.floor(before/20)<Math.floor(p.hearts/20)
}
function check(ok:unknown,error='记录不完整或已损坏，原进度未变。'):asserts ok{if(!ok)throw Error(error)}
const date=(s:string)=>typeof s==='string'&&(!s||(/^\d{4}-\d\d-\d\d$/.test(s)&&today(new Date(s+'T12:00:00'))===s))
export function validName(s:string){return typeof s==='string'&&s.trim().length>0&&[...s].length<=12&&!/[\u0000-\u001f\u202a-\u202e]/.test(s)}
function validate(p:RecordPet){
 check(p&&ids.includes(p.id)&&validName(p.name)&&date(p.birth)&&date(p.day))
 const template=fresh(p.id)
 check(Object.keys(p).length===Object.keys(template).length&&Object.keys(template).every(k=>Object.hasOwn(p,k)))
 check(typeof p.stroke==='boolean'&&typeof p.lift==='boolean')
 for(const [v,max] of [[p.days,99999],[p.count,1e9],[p.meals,3],[p.hearts,100],[p.growth,30]])check(Number.isInteger(v)&&v>=0&&v<=max)
 check(Object.hasOwn(foods,p.favorite)&&typeof p.favorite==='string')
 check(Array.isArray(p.history)&&p.history.length<=20&&p.history.every(k=>typeof k==='string'&&Object.hasOwn(actions,k)))
 check(Array.isArray(p.menu)&&p.menu.length===Math.min(p.count,20)&&p.menu.every(k=>typeof k==='string'&&Object.hasOwn(foods,k)))
 return p
}
export function decode(raw:string,single=false){
 check(raw.length<65000)
 let d:ReturnType<typeof initial>
 try{d=JSON.parse(raw)}catch{throw Error('无法读取备份，请检查文件。')}
 check(d?.app==='SlimeFableAR')
 check(d.version===1,'存档版本暂不支持，请检查备份或更新应用。')
 check(Array.isArray(d.pets)&&d.pets.length===(single?1:6)&&ids.includes(d.active))
 const pets=d.pets.map(validate)
 const ordered=(single?[d.active]:ids).map(id=>pets.find(p=>p.id===id)!)
 check(ordered.every(Boolean))
 return {...initial(),active:d.active,pets:ordered}
}
export const saveKey='SlimeFableAR.companions'
export class Journal{
 data=initial()
 temporary=false
 private protected=false
 constructor(){
  try{
   const s=localStorage.getItem(saveKey)
   if(s)this.data=decode(s)
  }catch{this.temporary=this.protected=true}
 }
 get index(){return ids.indexOf(this.data.active)}
 get pet(){return this.data.pets[this.index]}
 get spec(){return species[this.index]}
 save(){
  try{
   if(this.protected)return
   localStorage.setItem(saveKey,JSON.stringify(this.data));this.temporary=false
  }catch{this.temporary=true}
 }
 choose(i:number){
  this.data.active=ids[i];this.pet.birth||=today();this.save()
 }
 restore(d:ReturnType<typeof initial>){
  if(d.pets.length===1)this.data.pets[ids.indexOf(d.active)]=d.pets[0]
  else this.data=d
  this.protected=false;this.save()
 }
}