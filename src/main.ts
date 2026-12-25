import {Mitten} from './mitten'
import {onBody} from './contact'
import {invites} from './gesture'
import {Plane,straight} from './plane'
import './orbit.css'
import './cover.css'
import {Camera,mobile} from './camera'
import {Tracker} from './tracker'
import {Pet} from './pet'
import {Gel} from './gel'
import {Voice} from './sound'
import {el,setup,msg,sheet,modal,icon,snapshot} from './controls'
import './paper.css'
import {effects} from './fx'
import {clamp,dist,type Pt,type Anchor} from './types'
import './friends.css'
import {Feeding} from './feeding'
import {Journal,habit,interact,type Kind} from './companions'
import {snackSvg} from './snacks'
import {Album} from './album'
import {Tricks} from './tricks'
setup()
const version=import.meta.env.APP_VERSION
const versionLabel=el<HTMLAnchorElement>('buildVersion')
versionLabel.textContent='V'+version
document.title+=' · V'+version
// Old preview tabs can outlive several rebuilds. Never interrupt a camera
// session. Offer an explicit refresh only when a different build is live.
async function checkVersion(){
  if(document.hidden||!import.meta.env.PROD)return
  try{
    const res=await fetch('./version.json',{cache:'no-store'})
    if(!res.ok)return
    const latest=(await res.json()).version
    if(typeof latest!=='string'||latest===version)return
    const url=new URL(location.href)
    url.searchParams.set('v',latest.replaceAll('.',''))
    versionLabel.href=url.href
    versionLabel.textContent='更新至 V'+latest
  }catch{/* The current session can continue offline. */}
}
window.addEventListener('focus',checkVersion)
setInterval(checkVersion,45000)
const fx=el<HTMLCanvasElement>('fx'),ctx=fx.getContext('2d')!,canvas=el<HTMLCanvasElement>('body')
const voice=new Voice(),tracker=new Tracker(),cam=new Camera(el('feed'))
function initGel(){
  try{return new Gel(canvas)}catch(e){
    modal('需要 WebGL 2','<p>请启用浏览器的硬件加速，或换用支持 WebGL 2 的浏览器。</p>');throw e
  }
}
const joints=el<HTMLCanvasElement>('joints'),pen=joints.getContext('2d')!
let guide=false
el('detect').onclick=()=>{
  guide=!guide
  el('detect').setAttribute('aria-pressed',String(guide))
  if(!guide)joints.hidden=true
  msg(guide?'已打开手部辅助线 · 照片不会显示辅助线':'已关闭手部辅助线')
}
function drawHand(){
  const groups=tracker.points
  joints.hidden=!groups.length||!guide
  if(joints.hidden)return
  pen.clearRect(0,0,width,height)
  pen.lineWidth=2.4;pen.lineJoin='round';pen.lineCap='round';pen.strokeStyle='#8dffda'
  pen.shadowColor='#154925';pen.shadowBlur=3
  for(const points of groups){
  for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]){
   pen.beginPath()
   for(const i of chain)pen.lineTo(points[i].x,points[i].y)
   pen.stroke()
  }
  points.forEach(({x,y},i)=>{
    pen.beginPath();pen.fillStyle=i===8?'#ffe184':'white';pen.arc(x,y,i===8?6:3.1,0,2*Math.PI);pen.fill()
  })
  }
}
const plane=new Plane()
const gel=initGel(),pet=new Pet(gel,voice)
type Mode='home'|'demo'|'starting'|'live'
let mode:Mode='home', width=innerWidth,height=innerHeight,ratio=1,layout:Anchor={x:0,y:0,w:1}
let origin:Pt|null=null,placed=false,shot=false,attempt=0,last=performance.now(),lastPaint=0
let dragging=false,down:Pt|undefined,trialCarry=false,inferenceError=false
let toastAt=0,frames=0,fps=0,fpsAt=0,rate=22,lowCount=0,quality=1
const mitten=new Mitten()
let mouse:Pt|null=null,pressing=false,clickedPalm=false
let hoverX=0,hoverAt=-1,hoverTravel=0
function beneath(p:Pt,a:Anchor){
 return Math.abs(p.x-a.x)<a.w*.52&&p.y>=a.y-a.w*.085&&p.y<a.y+a.w*.25
}
let awaitingLock=false,pinned=false
let approach:Anchor|undefined
let lastVisible=false
let resumeHead=false
const book=new Journal(),tricks=new Tricks()
function shown(){return mode==='demo'||mode==='live'&&lastVisible}
const meals=new Feeding(pet,plane,cam,shown,kind=>record('eat',kind))
const album=new Album(book,swap,()=>{
  if(!shown()||pet.pressing||shot||meals.active||pet.flying){msg('等我站稳了再试吧');return}
  msg('');pet.skillAt=clock();tricks.start();voice.play('head')
})
el('feedBtn').insertAdjacentHTML('afterbegin',snackSvg(0))
function sync(){
  pet.growth=book.pet.growth;pet.tendency=habit(book.pet);pet.bond=book.pet.hearts
  gel.pattern=pet.bond>=80
}
function record(a:'stroke'|'lift'|'eat',kind?:Kind){
 if(!shown()||sheet.open)return
 const changed=interact(book.pet,a,kind)
 book.save();sync()
 if(changed)msg(['','开始主动靠近你了','学会了「'+book.spec.skill+'」','解锁了新的招呼','长出了星光花纹','获得「'+book.spec.title+'」'][Math.floor(pet.bond/20)])
 else if(book.temporary)msg('当前仅临时保存，请导出备份')
}
pet.onAction=record
function swap(){
 meals.clear();releasePointer();mouse=null;tricks.start();shot=false
 if(mode==='live'&&((pet.destination==='head'&&!tracker.perched)||(pet.destination==='hand'&&(!pet.hand.smooth||clock()-pet.hand.lastSeen>.3)))){
   el('reset').click();msg('支撑位置已离开画面，请重新放置')
 }
 pet.change(book.index);sync();album.badge()
 if(book.temporary)msg('当前仅临时保存，请导出备份')
 else if(pet.bond>=60)msg(book.spec.hello)
}
el('friends').onclick=()=>{meals.clear();releasePointer();album.open()}
function headMode(on:boolean){
  tracker.heads=on;tracker.resetHead()
  el('hat').setAttribute('aria-pressed',String(on))
}
function clearPin(){
  pinned=lastVisible=awaitingLock=false;approach=undefined
  if(resumeHead)headMode(true)
  resumeHead=false
}
function departure(){
  if(!pinned||pet.destination!=='home')return
  if(lastVisible)return {...pet.screen}
  const a=pet.anchor,w=clamp(a.w,size()*.7,size()*1.25)
  const dx=a.x/width-.5,dy=a.y/height-.5
  // A webcam cannot see beyond its view. Keep the last exit direction
  // and start just outside that edge when the previous site is unseen.
  if(Math.abs(dy)>Math.max(.32,Math.abs(dx))){
    return {x:clamp(a.x,0,width),y:dy<0?-w*.35:height+w*.98,w}
  }
  return {x:dx>0?width+w*.58:-w*.58,y:clamp(a.y,height*.34,height*.8),w}
}
let spin=false,rotating:Pt|null=null,fixed=false
function inspect(on:boolean){
  spin=on;rotating=null
  document.body.classList.toggle('rotating',on)
  el('spin').setAttribute('aria-pressed',String(on))
  el('spin').innerHTML='<svg viewBox="0 0 24 24"><path d="M7 10 3 13 7 16M3 13C6 20 23 18 22 12Q21 7 12 7L9 7M12 4 9 7 12 10"/></svg>'+(on?'完成':'转一转')
  el('front').hidden=!on&&Math.abs(gel.offset.yaw)+Math.abs(gel.offset.pitch)<.01
}
el('spin').onclick=()=>{meals.clear();if(trialCarry)toggleCarry();inspect(!spin)}
el('front').onclick=()=>{gel.resetView();inspect(false)}
const clock=()=>performance.now()/1000
const size=()=>Math.min(width*.42,height*.34,370)
function resize(){
  width=innerWidth;height=innerHeight
  const compact=width<=740||width/height<=1.07
  const mobileView=compact&&!(height<=520&&width>height)
  layout=mobileView?{x:width*.5,y:height*.454,w:Math.min(width*.63,height*.345)}:{x:width*.705,y:height*.657,w:Math.min(width*.34,height*.505)}
  ratio=Math.min(devicePixelRatio,2,Math.sqrt((mobile?1680000:2900000)/(width*height)))*quality
  joints.width=width;joints.height=height
  gel.resize(width,height,ratio);fx.width=width*ratio;fx.height=height*ratio;ctx.scale(ratio,ratio)
  if(mode==='home'||mode==='demo'){
    if(mode==='demo'){el('carry').innerHTML=icon('hand')+'托起来'}
    if(mode==='demo')layout={x:width*.5,y:height*.608,w:Math.min(width*.656,height*.477)}

    pet.place(layout,clock(),false);trialCarry=false
  }else{
    cam.resize()
    if(pet.destination!=='home')return
    tracker.resetHead();pet.hand.reset()
    if(origin&&fixed)pet.place(screenAnchor(origin),clock(),false)
    else if(!placed)pet.place(screenAnchor({x:.5,y:.58}),clock(),false)
  }
}
function screenAnchor(pt:Pt):Anchor{
  const w=size()
  return {x:clamp(pt.x*width,w*.54,width-w*.54),y:clamp(pt.y*height,w*.7+42,Math.max(w*.7+42,height-Math.min(150,height*.29))),w}
}
function modeUI(m:Mode){
  meals.shutdown();clearPin();mode=m;mouse=null;pressing=false;clickedPalm=false;mitten.hide();pet.release()
  document.body.classList.toggle('cover',m==='home')
  const home=m==='home',demo=m==='demo'
  el('home').hidden=el('landingFoot').hidden=document.querySelector<HTMLElement>('.brand')!.hidden=!home
  el('desk').hidden=!demo
  document.body.classList.toggle('trial',demo)
  el('exit').hidden=el('live').hidden=home
  el('liveBar').hidden=home||demo||m==='starting'
  el('demoBar').hidden=!demo;el('detect').hidden=demo||home||m==='starting'
  el('aim').hidden=true;el('hint').textContent=''
  el('mode').hidden=demo
  el('friends').hidden=el('feedBtn').hidden=m==='starting'
  if(demo||m==='live'){book.choose(book.index);swap()}
  el('mode').disabled=demo||m==='starting'
  joints.hidden=true
  el('orbit').hidden=!demo;el('palm').hidden=true
  gel.resetView();gel.orient();inspect(false)
  el('mode').innerHTML=m==='starting'?'正在连接…':demo?'<img src="./mark.svg" alt="">风史莱姆':cam.mode==='world'?icon('world')+'桌面定位 ⇄':icon('screen')+(fixed?'画面固定':'桌面跟踪')+' ⇄'
  if(m==='live')el('mode').disabled=false
  if(demo)el('carry').innerHTML=icon('hand')+'托起来'
  msg('');dragging=false;down=undefined;shot=false
  resize()
}
function end(){
  ++attempt;fixed=false;plane.reset();cam.stop();tracker.clear();pet.hand.reset();placed=false;origin=null;trialCarry=false
  quality=1;lowCount=0;rate=22;modeUI('home')
}
function fail(e:unknown){
  end()
  const error=e as Error
  const reasons:Record<string,string>={NotAllowedError:'请在浏览器的网站权限中允许使用摄像头，再点击重试。',NotFoundError:'未找到摄像头，请连接摄像头后重试。',NotReadableError:'摄像头可能正被其他应用占用，关闭占用后重试。'}
  modal('暂时无法开启','<p id="why"></p><button id="retry" class="primary">重新开启</button><button id="instead">先试玩一下</button>')
  el('why').textContent=reasons[error.name]||error.message||'请确认摄像头和网络正常。'
  el('retry').onclick=()=>{sheet.close();start(cam.supported)}
  el('instead').onclick=()=>{sheet.close();demo()}
}
async function start(world:boolean,notice=''){
  const id=++attempt
  plane.reset();fixed=false
  const previous=mode==='live'&&placed?{x:pet.screen.x/width,y:pet.screen.y/height}:null
  void voice.unlock().catch(()=>{})
  placed=false;origin=null;tracker.clear();pet.hand.reset()
  modeUI('starting')
  el('hint').textContent='请允许使用摄像头 · 正在准备本地识别'
  try{
    const loading=tracker.load().catch(()=>{throw Error('手部识别模型未能加载，请重试')})
    const session=cam.start(world,e=>{
      if(attempt!==id)return
      if(world)void start(false,'空间定位已中断，切换到桌面跟踪')
      else fail(e)
    }).catch(e=>{
      if(world&&id===attempt&&e.name!=='NotAllowedError'){
        console.warn('XR startup:',e.name,e.message)
        void start(false,'空间定位未就绪，已切换到桌面跟踪')
        return
      }
      throw e
    })
    await Promise.all([loading,session])
    if(id!==attempt)return
    cam.lastFrame=performance.now();inferenceError=false;toastAt=clock()
    modeUI('live')
    if(!world)plane.begin()
    void plane.prepareTable()
    el('hat').disabled=tracker.faceFailed
    if(tracker.faceFailed)msg('头顶互动加载失败，抚摸和托举仍可使用')
    else if(notice)msg(notice,4000)
    if(!world&&previous)place(previous)
    else pet.place(screenAnchor({x:.5,y:.58}),clock(),false)
  }catch(e){if(id===attempt)fail(e)}
}
function place(pt:Pt){
  if(awaitingLock)return
  const from=fixed?undefined:departure()
  if(cam.mode==='world'){
    if(!cam.place(pt.x*width,pt.y*height,width,height,size())){msg('稍微向下对准桌面，慢慢扫一圈再试');return}
    origin=null
    if(cam.hit==='estimated'&&cam.video){
      plane.pin({x:pt.x*width,y:pt.y*height,w:size()},cam.video,cam.mirror,width,height,true)
    }else plane.reset()
  }else {
    origin=pt
    if(!fixed&&cam.video)plane.pin({x:pt.x*width,y:pt.y*height,w:size()},cam.video,cam.mirror,width,height,false,from)
  }
  gel.resetView();inspect(false)
  awaitingLock=!fixed&&cam.mode==='screen'
  approach=from
  if(!fixed&&tracker.heads){
    resumeHead=true;headMode(false)
  }
  if(awaitingLock){
    if(!pinned||pet.destination!=='home')pet.place(screenAnchor(pt),clock(),false)
  }else{
    const dest=cam.project(width,height)??screenAnchor(pt)
    if(from)pet.come(from,dest,clock())
    else pet.place(dest,clock())
    pinned=!fixed;approach=undefined
  }
  placed=true
}
function demo(){
  if(navigator.userActivation?.isActive)voice.unlock().catch(()=>{})
  modeUI('demo');pet.place(layout,clock());placed=true
}
function toggleCarry(p?:Pt){
  trialCarry=!trialCarry
  if(trialCarry)inspect(false)
  if(trialCarry)pet.handPoint={x:p?.x??width*.5,y:p?.y??height*.4,w:layout.w*.82}
  else mouse=null
  pet.go(trialCarry?'hand':'home',clock())
  el('carry').innerHTML=icon('hand')+(trialCarry?'放下来':'托起来')
}
el('demo').onclick=demo
el('start').onclick=el('toLive').onclick=()=>{if(mode==='demo')end();void start(cam.supported)}
el('carry').onclick=()=>{meals.clear();mouse=null;toggleCarry()}
el('exit').onclick=end
el('mode').onclick=()=>{
  if(mode!=='live')return
  meals.clear()
  if(cam.supported){void start(cam.mode!=='world');return}
  fixed=!fixed;plane.reset();clearPin()
  el('mode').innerHTML=icon('screen')+(fixed?'画面固定':'桌面跟踪')+' ⇄'
  if(!fixed)plane.begin()
  if(placed)place({x:pet.screen.x/width,y:pet.screen.y/height})
  msg(fixed?'画面固定 · 镜头移动时角色跟随屏幕':'桌面跟踪 · 点击有纹理的位置')
}
el('hat').onclick=()=>{
  resumeHead=false;headMode(!tracker.heads)
  if(!tracker.heads&&pet.destination==='head')pet.go('home',clock())
  msg(tracker.heads?'对准脸，头顶留一点空位':'已关闭头顶互动')
}
el('hat').innerHTML=icon('hat')+'头顶互动'
el('reset').innerHTML=icon('reset')+'重新放置'
el('reset').onclick=()=>{meals.clear();el('orbit').hidden=true;clearPin();plane.reset();if(!fixed&&cam.mode==='screen')plane.begin();gel.resetView();inspect(false);placed=false;origin=null;pet.place(screenAnchor({x:.5,y:.58}),clock(),false);tracker.resetHead();cam.reset();toastAt=clock()}
el('sound').onclick=()=>{
  voice.enabled=!voice.enabled;el('sound').innerHTML=icon(voice.enabled?'sound':'muted')
  el('sound').setAttribute('aria-pressed',String(voice.enabled))
  if(voice.enabled)voice.unlock().then(()=>voice.play('land')).catch(()=>{})
  msg(voice.enabled?'声音已开启':'已静音',1200)
}
el('close').onclick=()=>sheet.close()
sheet.addEventListener('click',e=>{if(e.target===sheet&&!(e.target as HTMLElement).matches(':hover'))sheet.close()})
el('shutter').onclick=()=>{if(mode==='live'&&cam.ready)shot=true}
el('about').onclick=()=>modal('关于体验','<p>Digital Life · 掌心史莱姆 V'+version+'</p><p>从 SlimeFable 的凝露港，跳进你的生活。</p><p>手部和人脸位置在本机检测。不识别身份，不上传或自动保存画面。按快门才会生成合影，请先征得入镜者同意。</p><p>Three.js · OpenCV · MediaPipe · 8th Wall<br>© 2026 Niantic Spatial, Inc. 空间引擎依原许可使用，含免责声明。</p><a href="./XR-LICENSE.txt" target="_blank" rel="noopener">查看 8th Wall 许可</a>')
el('help').onclick=()=>modal('怎么玩？','<p><b>万物皆可吞</b><br>点左上角头像选伙伴，点「投喂」拖出点心，或从相册圈出食物。也可长按桌上的书、花瓶、杯子或镜头里的东西，拖到嘴边，等张嘴再松手。只会吃掉影像副本。位置不准可以重圈。</p><p><b>01　召唤</b><br>手机缓慢扫过桌面。电脑对准书本、桌布等有纹理的区域，点击想放的位置。绿圈是建议落点。可以绕着我移动镜头。转开再转回，我会留在原处。点另一处有纹理的地面，我就蹦过去。</p><p><b>02　摸摸头</b><br>伸出食指，在头顶横着摸，往下按就能压扁，松手会回弹。在头上也能摸。试玩时移动鼠标轻抚，按住向下拖动，移到裙边下方点击可托起，再点放下。</p><p><b>03　托起来</b><br>掌心朝镜头摊开，等绿圈走满。手背朝镜头只会抚摸。托住后，另一只手也能摸它。无需先放置。点左上角的识别状态可查看手部辅助线。上下晃动也能托住，握拳停稳约半秒，或移出镜头两秒多就能放下。</p><p><b>04　一起拍照</b><br>点地放置会暂停自动上头。需要时点「头顶互动」重新开启，头顶留点空位。等它蹦上去，按快门拍照。请先征得入镜者同意。</p><p><b>05　换个角度</b><br>放好后围着落点移动镜头。也可点「转一转」上下左右拖动，点「回正」复位。试玩时直接拖动空白处也可以。</p>')
const stage=el('stage')
stage.oncontextmenu=e=>{if(mode==='live'||mode==='demo')e.preventDefault()}
sheet.addEventListener('close',()=>{if(!sheet.open)el('contents').replaceChildren()})
function rememberMouse(e:PointerEvent){
  mouse=mode==='demo'&&e.pointerType==='mouse'?{x:e.clientX,y:e.clientY}:null
}
function movePalm(p:Pt){
  pet.handPoint={x:clamp(p.x,layout.w*.39,width-layout.w*.39),y:clamp(p.y,layout.w*.6+45,Math.max(layout.w*.6+45,height-176-layout.w*.51)),w:layout.w*.82}
}
stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  if(meals.busy){meals.clear();return}
  if(tricks.pop({x:e.clientX,y:e.clientY})){voice.play('snap');return}
  rememberMouse(e)
  down={x:e.clientX,y:e.clientY};dragging=true;stage.setPointerCapture(e.pointerId)
  if(mode==='demo'&&!spin&&(trialCarry||beneath(down,pet.screen))){
    clickedPalm=true
    if(!trialCarry){toggleCarry(down);movePalm(down)}
    else toggleCarry()
    return
  }
  if(spin){rotating=down;return}
  if(mode==='home'){
    if((width/height>.8&&e.clientX>width*.54&&e.clientY>height*.28)||(width/height<=.8&&e.clientY>height*.58))demo()
  }else if((mode==='demo'||mode==='live'&&(placed||pet.destination!=='home')&&!el('orbit').hidden)&&onBody(down,pet.screen)){
    pressing=true;void voice.unlock();pet.touch(down,clock())
  }else if(mode==='demo'||mode==='live'){
    meals.arm(e,mode==='live',()=>{releasePointer();mouse=null})
    if(mode==='demo')rotating=down
  }
}
stage.onpointermove=e=>{
  if(!e.isPrimary||meals.busy||meals.armed)return
  rememberMouse(e)
  const pt={x:e.clientX,y:e.clientY}
  if(pressing){pet.touch(pt,clock());return}
  if(!rotating&&dragging&&down&&mode==='live'&&placed&&dist(pt,down)>15)rotating=down
  if(rotating&&dragging){
    const scale=Math.min(width,height)
    gel.turn((pt.x-rotating.x)*6.3/scale,(pt.y-rotating.y)*2.85/scale)
    rotating=pt;el('front').hidden=false;return
  }
  if(spin||mode!=='demo')return
  pet.pointer=pt
  if(mouse&&!trialCarry&&onBody(pt,pet.screen)&&!beneath(pt,pet.screen)){
    const t=clock()
    hoverTravel=t-hoverAt<.14?hoverTravel+Math.abs(pt.x-hoverX):0
    if(hoverTravel>pet.screen.w*.115&&t-pet.pat>.22){pet.stroke(t);hoverTravel=0}
    hoverAt=t;hoverX=pt.x
  }else hoverTravel=0
  if(trialCarry)movePalm(pt)
}
function releasePointer(){
  if(pressing)pet.release()
  rotating=null;dragging=pressing=clickedPalm=false;down=undefined
}
stage.onpointerup=e=>{
  if(!e.isPrimary)return
  if(!pressing&&!clickedPalm&&!rotating&&down&&mode==='live'&&dist(down,{x:e.clientX,y:e.clientY})<15)place({x:e.clientX/width,y:e.clientY/height})
  releasePointer();if(e.pointerType==='touch')pet.pointer=undefined
}
stage.onpointercancel=()=>{releasePointer();mouse=null;pet.pointer=undefined}
stage.onpointerleave=()=>{if(!dragging){mouse=null;pet.pointer=undefined}}
window.addEventListener('blur',()=>{meals.clear();mouse=null;releasePointer()})
window.addEventListener('resize',()=>{if(!document.querySelector('.lasso'))meals.clear();resize()})
window.addEventListener('pagehide',end)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){meals.clear();releasePointer();pet.release();if(pet.destination!=='hand')pet.hand.reset();tracker.clear()}
  else{cam.lastFrame=performance.now();last=performance.now();void cam.video?.play().catch(()=>{})}
})
const set=(key:string,s:string)=>{const n=el(key);if(n.textContent!==s)n.textContent=s}
function tick(now:number){
  requestAnimationFrame(tick)
  if(mode==='home'||document.hidden||now-lastPaint<1000/(mobile?32:62))return
  lastPaint=now
  const dt=clamp((now-last)/1000,.001,.08),t=now/1000;last=now
  let show=true
  const live=mode==='live'
  let head=null
  if(mode==='starting'){gel.clear();ctx.clearRect(0,0,width,height);return}
  {
    frames++
    if(now-fpsAt>1000){
      fps=Math.round(frames*1000/(now-fpsAt));fpsAt=now;frames=0
      if(fps<25)lowCount++;else lowCount=0
      if(lowCount===3){quality=.79;gel.resize(width,height,ratio*quality)}
      if(lowCount>=5)rate=15
    }
  }
  if(live){
    const tracking=!sheet.open||!!document.getElementById('family')
    if(!cam.hasFrames(now)){fail(Error('画面已暂停，请重新开启摄像头'));return}
    const world=cam.mode==='world',video=cam.video
    if(!inferenceError&&tracking&&video){
      try{
        const hands=tracker.read(video,cam.mirror,now,rate,width,height,!world&&(pet.destination!=='home'||!!tracker.perched||pet.hand.progress>0))
        if(hands){
          const visible=pet.destination!=='home'||placed&&!el('orbit').hidden
          const usable=hands.map(h=>tracker.target&&h.size<Math.max(size()*.165,tracker.target.w*.35)&&pet.destination!=='hand'?{...h,open:false}:h)
          drawHand()
          if(!visible&&!placed&&pet.destination==='home'&&!pet.flying&&usable.some(invites)&&!pet.hand.progress){
            pet.screen={x:width*.5,y:height+size()*.45,w:size()*.68}
          }
          if(pet.destination!=='home'||!placed||visible&&!awaitingLock)pet.sample(usable,t,visible)
          else pet.hand.reset()
          if(pet.destination==='hand'){
            const a=pet.handPoint
            a.w=clamp(a.w,24,Math.min(width,height)*.88)
          }
        }
      }catch(e){inferenceError=true;console.warn('Hand detector unavailable',e);msg('识别已中断，请退出重试')}
    }
    head=tracker.perched
    const hand=pet.hand.smooth
    const carrying=pet.destination==='hand'
    const onHead=pet.destination==='head'
    const estimating=world&&placed&&cam.hit==='estimated'
    if(video&&!fixed&&tracking&&(!world||!placed||estimating)){
      plane.update(video,cam.mirror,now,width,height,tracker.hands,!placed&&!onHead&&!carrying,
        estimating?()=>cam.depthProbe(width,height):undefined)
    }
    if(world&&placed&&cam.hit==='triangulated'&&plane.state!=='idle')plane.reset()
    // XR owns the camera pose. Optical flow can refine an uncertain depth,
    // but a moving object in the feed must not directly displace a world pin.
    const anchor=world?cam.project(width,height)
      :fixed&&origin?screenAnchor(origin):plane.project(width,height)
    if(awaitingLock&&(plane.failure||plane.rejected)){
      if(plane.rejected)msg('这里不好落脚，我还在原来的位置')
      awaitingLock=false;approach=undefined
    }
    if(awaitingLock&&anchor&&plane.state==='tracking'){
      awaitingLock=false;pinned=true
      if(approach)pet.come(approach,anchor,t)
      else pet.place(anchor,t)
      approach=undefined
    }
    if(anchor&&(!world||cam.normal)&&!awaitingLock)pet.anchor=anchor
    if(pet.travelling){
      const start=world?cam.project(width,height,true):plane.departure(width,height)
      if(start&&Math.abs(start.x-width*.5)<width*1.25&&Math.abs(start.y-height*.5)<height*1.25)pet.from=start
    }
    const weak=placed&&!world&&!fixed&&plane.failure
    const outside=anchor&&(anchor.x<0||anchor.x>width||anchor.y<0||anchor.y>height)
    const lost=placed&&(!anchor||!!outside||world&&!cam.normal)
    const walkingOut=!!outside||!world&&pinned&&
      (pet.anchor.x<width*.14||pet.anchor.x>width*.86||pet.anchor.y<height*.14||pet.anchor.y>height*.86)
    if(placed&&(lost||awaitingLock)&&pet.destination==='home')head=null
    const offDesk=onHead||carrying||!placed&&(!!head||pet.flying)
    show=(placed&&!lost&&!awaitingLock)||offDesk
    lastVisible=show
    if(!show&&spin)inspect(false)
    gel.orient(!placed||onHead||carrying||lost||fixed?straight:world?cam.view:plane.view)
    // Show the camera image that produced this pose. Never overlay the
    // screen-mode canvas on top of a phone's XR compositor.
    const follow=carrying||onHead
    const trackedFrame=follow?tracker.frame.image:plane.frame
    cam.present(!world&&show&&tracking&&trackedFrame?.width&&
      (!follow||now-tracker.last<200)?trackedFrame:undefined)
    const marker=plane.marker(width,height)
    const aim=el('aim')
    aim.hidden=show||(placed&&!weak)||fixed
    aim.classList.toggle('ok',world?cam.stable:!!marker)
    aim.style.left=(marker?.x??width*.5)+'px'
    aim.style.top=(marker?.y??height*.59)+'px'
    const ring=el('palm')
    ring.hidden=!hand||carrying||!invites(hand)
    if(hand){
      ring.style.left=hand.palm.x+'px';ring.style.top=hand.palm.y+'px'
      ring.style.setProperty('--progress',100*pet.hand.progress+'%')
    }
    el('orbit').hidden=!show
    const status=inferenceError?'识别暂停':pet.pressing?'按压中':pet.contact.depth?'摸摸头':carrying?'掌心托举':hand?(invites(hand)?'掌心已识别':hand.facing==='back'?'看到手背':'看到手了'):onHead?'头顶合影':weak?'暂未锁定':lost&&pinned&&walkingOut?'视野之外':lost?'定位丢失':pet.travelling?'正在赶来':fixed?'手势辅助':placed?(world?estimating?'估算桌高':cam.normal?'已锁定':'定位中':plane.state==='tracking'?'已锁定':'定位中'):marker?'发现桌面':'寻找手掌'
    set('detect',status)
    el('shutter').disabled=!show||(!placed&&pet.destination==='home')
    const prompt=()=>{
      if(pinned&&lost&&!carrying&&!onHead&&!awaitingLock)return walkingOut?'转回去找我 · 或点地面叫我过来':'对准原来的花纹 · 或点地面叫我过来'
      if(pet.travelling&&show)return '来啦！'
      if(guide&&!hand&&!pet.contact.depth)return tracker.points.length?'把手移到画面中央':'请让整只手连同手腕入镜，五指自然分开'
      if(spin)return '左右旋转 · 上下调整俯仰'
      if(pet.pressing)return '松开手指，看它弹起来！'
      if(carrying)return t-pet.hand.lastSeen>.28?'让我再看看你的手心':'另一只手可以摸我 · 握拳停稳放下'
      if(hand&&pet.hand.progress>0)return '保持摊掌，等绿圈走满'
      if(onHead)return tracker.needsSpace?'镜头抬高一点，让我露个脸':'伸出食指摸摸我 · 摊掌接我下来'
      if(t-pet.pat<1)return '咕噜咕噜…'
      if(hand&&!invites(hand))return placed&&!lost?'横着摸 · 往下按 · 翻到掌心托起':'张开手掌，掌心朝向镜头'
      if(awaitingLock)return '正在锁定桌面，请稍等'
      if(estimating)return plane.failure?'暂按地面估算 · 试试点书页上的花纹':'保持落点入镜，左右平移手机来确认桌高'
      if(weak&&plane.state==='error')return '跟踪中断，请点击重试或切换模式'
      if(weak)return '这里纹理太少，试试点书页或花纹桌布'
      if(lost)return '重新对准刚才的位置，或轻点重新放置'
      if(tracker.needsSpace&&!hand&&!placed)return '头顶留些空位，或摊开手掌召唤'
      if(!placed){
        if(world&&!cam.stable)return t-toastAt>7?'试试有纹理的桌面，或切换到桌面跟踪':'缓慢扫过桌面 · 也可摊手召唤'
        if(marker&&!fixed)return '点绿圈放在桌面 · 或摊手召唤'
        return fixed?'点击放置 · 或摊手召唤':'点击有纹理的桌面 · 或直接摊开手掌'
      }
      return pinned?'围着我移动镜头 · 点地面叫我过去':'食指摸头 · 摊掌托起 · 对准人脸合影'
    }
    set('hint',prompt())
  }else if(mode==='demo')set('hint',spin?'左右旋转 · 上下调整俯仰':trialCarry?'带我去兜风吧～ 再点一下放下':pet.pressing?'松手，看我弹起来！':pressing?'往下按，再松开试试':mouse&&beneath(mouse,pet.screen)?'点一下，托我起来！':t-pet.pat<1?'嘿嘿，再摸一下～':'横着摸摸头，按住往下压')
  meals.low=quality<1
  meals.update(t,book.pet.favorite)
  if(meals.hint)set('hint',meals.hint)
  else if(gel.index===2&&t-pet.skillAt<4)set('hint','戳一下泡泡，啵！')
  if(show){
    if((meals.busy||pet.pressing||shot)&&pet.skillAt>0){pet.skillAt=-10;tricks.start()}
    pet.update(t,dt,live?head:null,live,false)
    if(mode==='demo'){
      if(spin||rotating||meals.busy)mitten.hide()
      else {
        const pressure=pressing&&pet.pressing?pet.contact.depth:0
        const tip=mouse&&pressure?gel.fingertip(pet.screen,mouse.x):mouse
        mitten.show(tip,trialCarry?pet.handPoint:null,pressure,!!mouse&&beneath(mouse,pet.screen)&&!pressing,pet.screen.x)
      }
    }
    effects(ctx,width,height,t,pet.screen,t-pet.pat,pet.destination==='head')
    tricks.draw(ctx,pet,t,meals.low)
    meals.draw(ctx,t)
    if(shot&&live&&cam.video){
      shot=false;voice.play('snap');snapshot(cam.displayed??cam.video,cam.mirror,canvas,fx)
    }
  }else{gel.clear();ctx.clearRect(0,0,width,height);shot=false}
}
if(new URLSearchParams(location.search).has('stats')){
  Object.defineProperty(window,'slimeStats',{get:()=>({version,mode,element:book.pet.id,bond:pet.bond,meal:meals.state,source:meals.source,mouth:gel.mouth,resources:gel.resources,placed,pinned,visible:lastVisible,travel:pet.hops,angles:gel.angles,desk:plane.desk,plane:plane.state,points:plane.count,hit:cam.hit,fixed,progress:pet.hand.progress,session:cam.mode,ready:cam.ready,fps,rate,frames:tracker.frames,seen:tracker.seen,ms:tracker.lastCost,head:tracker.perched,anchor:{...pet.anchor},hat:!!tracker.perched,where:pet.destination,reactions:{...pet.reactions},touch:pet.contact.depth,fluid:{lean:pet.motion.lean,height:gel.fluid.height,radius:gel.fluid.radius,dent:gel.fluid.dent},hands:tracker.hands,hand:pet.hand.smooth,mood:gel.face.mood,screen:{...pet.screen},model:!!tracker.model,detector:!!tracker.detector})})
}
resize()
if(new URLSearchParams(location.search).has('demo'))demo()
requestAnimationFrame(tick)
