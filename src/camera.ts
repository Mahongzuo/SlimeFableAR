import {PerspectiveCamera,Vector3,Plane,Raycaster,Vector2} from 'three'
import type {Anchor,Pt} from './types'
import {clamp} from './types'

type Frame={rotation:{x:number,y:number,z:number,w:number},position:{x:number,y:number,z:number},intrinsics:number[],trackingStatus:string}
type XRModule={name:string;[k:string]:unknown}
interface Engine {
  XrController:{hitTest?(x:number,y:number,kinds:string[]):Array<{position:{x:number,y:number,z:number},type:string,distance:number}>;pipelineModule():XRModule;updateCameraProjectionMatrix(x:object):void;recenter():void}
  GlTextureRenderer:{pipelineModule():XRModule}
  XrConfig:{device():{MOBILE:string}}
  addCameraPipelineModules(ms:XRModule[]):void
  clearCameraPipelineModules():void
  run(o:object):void
  stop():void
}
declare global {interface Window{XR8?:Engine}}
export const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
let loading:Promise<Engine>|undefined
function loadXR(){
  if(window.XR8)return Promise.resolve(window.XR8)
  return loading??=new Promise<Engine>((ok,no)=>{
    const s=document.createElement('script')
    const done=()=>{if(window.XR8){ok(window.XR8);clearTimeout(timer)}}
    const fail=()=>{clearTimeout(timer);loading=undefined;s.remove();window.removeEventListener('xrloaded',done);no(Error('空间引擎加载失败'))}
    const timer=setTimeout(fail,16000)
    s.src='./xr/xr.js';s.dataset.preloadChunks='slam';s.async=true;s.onerror=fail
    window.addEventListener('xrloaded',done,{once:true})
    s.onload=done;document.head.append(s)
  })
}
export class Camera{
  mode:'off'|'screen'|'world'='off'
  video?:HTMLVideoElement; mirror=false; ready=false; normal=false
  displayed?:HTMLCanvasElement
  present(frame?:HTMLCanvasElement){
    if(this.displayed===frame)return
    this.displayed?.remove()
    this.displayed=frame
    if(frame){
      frame.style.transform=this.mirror?'scaleX(-1)':''
      this.host.append(frame)
    }
  }
  private xr?:Engine;private surface?:HTMLCanvasElement
  private session=0;private trackStart=0;private lastGood=0
  private point?:Vector3; private width=0
  private departure?:Vector3
  private eye=new PerspectiveCamera()
  private facing=0
  private tap?:{origin:Vector3,direction:Vector3,depth:number,measurements:number[]}
  hit='none'
  get view(){
    if(!this.point)return {yaw:0,pitch:.085,roll:0}
    const v=this.eye.position.clone().sub(this.point)
    const up=new Vector3(0,1,0).transformDirection(this.eye.matrixWorldInverse)
    return {yaw:this.facing-Math.atan2(v.x,v.z),pitch:clamp(Math.atan2(v.y,Math.hypot(v.x,v.z)),.07,1.35),roll:Math.atan2(-up.x,up.y)}
  }
  private lastVideoTime=-1;lastFrame=0
  private onFail=(error:Error)=>{}
  constructor(private host:HTMLElement){}
  get supported(){return mobile && 'DeviceOrientationEvent' in window && !!window.WebAssembly}
  get placed(){return !!this.point}
  get stable(){return this.normal&&performance.now()-this.trackStart>350}
  get lost(){return !this.normal&&performance.now()-this.lastGood>500}
  stop(){
    ++this.session
    this.tap=undefined;this.ready=false;this.normal=false;this.point=undefined;this.mode='off'
    if(this.xr){try{this.xr.stop();this.xr.clearCameraPipelineModules()}catch{}this.xr=undefined}
    if(this.video){
      const stream=this.video.srcObject as MediaStream|null
      stream?.getTracks().forEach(t=>t.stop())
      this.video.srcObject=null;this.video=undefined
    }
    this.present();this.surface=undefined;this.host.replaceChildren();this.mirror=false
  }
  async start(world:boolean,fail:(error:Error)=>void){
    this.stop();this.onFail=fail
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('需要在 HTTPS 或本机 localhost 页面开启摄像头')
    const id=this.session
    if(world){
      const sensors=[window.DeviceOrientationEvent,window.DeviceMotionEvent] as Array<{requestPermission?:()=>Promise<string>}|undefined>
      const grant=await Promise.all(sensors.map(s=>s?.requestPermission?.()??'granted'))
      if(grant.some(decision=>decision!=='granted'))throw Error('运动传感器未授权')
      if(id!==this.session)return
      const x=await loadXR();if(id!==this.session)return
      this.xr=x;this.mode='world'
      const canvas=this.surface=document.createElement('canvas')
      this.host.append(canvas);this.resize()
      await new Promise<void>((ok,no)=>{
        let active=false
        const timer=setTimeout(()=>no(Error('桌面定位启动超时')),15000)
        const bad=()=>{if(id!==this.session)return;clearTimeout(timer);const e=Error('空间定位中断');if(active)this.onFail(e);else no(e)}
        const bindings={name:'slime-world',
          onAttach:({video}:{video:HTMLVideoElement})=>{if(id===this.session)this.video=video},
          onStart:({video}:{video:HTMLVideoElement})=>{
            if(id!==this.session)return
            if(video)this.video=video
            x.XrController.updateCameraProjectionMatrix({origin:{x:0,y:1,z:0},facing:{x:0,y:0,z:0,w:1}})
          },
          onUpdate:({processCpuResult}:{processCpuResult:{reality?:Frame}})=>{
            if(id!==this.session)return
            const v=processCpuResult.reality
            if(!v?.intrinsics||!v.rotation||!v.position)return
            const now=performance.now()
            if(!active&&this.video?.videoWidth){
              active=this.ready=true;clearTimeout(timer);this.lastFrame=now;ok()
            }
            this.eye.projectionMatrix.fromArray(v.intrinsics)
            this.eye.projectionMatrixInverse.copy(this.eye.projectionMatrix).invert()
            this.eye.position.copy(v.position as Vector3)
            const q=v.rotation;this.eye.quaternion.set(q.x,q.y,q.z,q.w)
            this.eye.updateMatrixWorld()
            if(v.trackingStatus==='NORMAL'){
              if(!this.normal)this.trackStart=now
              this.normal=true;this.lastGood=now
            }else this.normal=false
          },onException:(e:{error?:Error;message?:string;reason?:string})=>{console.warn('XR exception',e?.error?.message||e?.message||e?.reason||Object.keys(e??{}).join(','));bad()},onCameraStatusChange:({status}:{status:string})=>{if(status==='failed'){console.warn('XR camera error');bad()}}
        }
        x.addCameraPipelineModules([x.GlTextureRenderer.pipelineModule(),x.XrController.pipelineModule(),bindings])
        x.run({canvas,allowedDevices:x.XrConfig.device().MOBILE})
      })
    }else{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:mobile?'environment':'user'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}})
      if(id!==this.session){stream.getTracks().forEach(t=>t.stop());return}
      const v=this.video=document.createElement('video');v.muted=true;v.playsInline=true;v.autoplay=true
      v.srcObject=stream;this.host.append(v)
      const track=stream.getVideoTracks()[0]
      track.addEventListener('ended',()=>{if(id===this.session)this.onFail(Error('摄像头已断开，请重新开启'))})
      this.mirror=!mobile||track.getSettings().facingMode==='user'
      if(this.mirror)v.style.transform='scaleX(-1)'
      await v.play()
      if(id!==this.session)return
      this.ready=true;this.mode='screen';this.lastFrame=performance.now()
    }
  }
  resize(){
    if(this.surface){
      this.surface.width=innerWidth;this.surface.height=innerHeight
    }
  }
  hasFrames(now:number){
    if(this.video&&this.video.currentTime!==this.lastVideoTime){this.lastVideoTime=this.video.currentTime;this.lastFrame=now}
    return now-this.lastFrame<4600
  }
  reset(){this.tap=undefined;this.point=undefined;this.normal=false;this.xr?.XrController.recenter()}
  // XR8 continually estimates one horizontal support plane at y=0.
  place(x:number,y:number,w:number,h:number,targetWidth:number){
    if(!this.stable)return false
    const ray=new Raycaster()
    ray.setFromCamera(new Vector2(x/w*2-1,1-y/h*2),this.eye)
    if(ray.ray.direction.y>-.045)return false
    // Use 3D observations near the tap to put the support plane at table height.
    let level=0
    this.hit='estimated'
    try{
      const hits=this.xr?.XrController.hitTest?.(x/w,y/h,['FEATURE_POINT'])??[]
      const good=hits.filter(v=>v.distance>.025&&v.position?.y<this.eye.position.y-.005)
      const best=good.find(v=>v.type==='DETECTED_SURFACE')??good.find(v=>v.type==='FEATURE_POINT')??good[0]
      if(best){level=best.position.y;this.hit=best.type}
    }catch{}
    const p=ray.ray.intersectPlane(new Plane(new Vector3(0,1,0),-level),new Vector3())
    if(!p)return false
    this.tap=this.hit==='estimated'?{origin:ray.ray.origin.clone(),direction:ray.ray.direction.clone(),
      depth:p.distanceTo(ray.ray.origin),measurements:[]}:undefined
    this.departure=this.point;this.point=p
    this.facing=Math.atan2(this.eye.position.x-p.x,this.eye.position.z-p.z)
    const z=-p.clone().applyMatrix4(this.eye.matrixWorldInverse).z
    this.width=targetWidth*2*z/(w*this.eye.projectionMatrix.elements[0])
    return true
  }
  // Capture the camera transform at exposure time, not when optical flow
  // returns. Triangulate the tapped texture along its original viewing ray.
  depthProbe(w:number,h:number){
    const tap=this.tap
    if(!tap||!this.stable)return
    const eye=this.eye.clone()
    const delta=eye.position.clone().sub(tap.origin)
    return (p:Pt)=>{
      if(!this.point||this.tap!==tap||!this.normal)return
      const next=new Raycaster()
      next.setFromCamera(new Vector2(p.x/w*2-1,1-p.y/h*2),eye)
      const d=next.ray.direction,c=d.dot(tap.direction)
      // Pure rotation provides no depth. Reject narrow baselines, crossing
      // rays behind the camera and observations off the epipolar line.
      if(c<.55||c>.997)return
      const t=(delta.dot(tap.direction)-c*delta.dot(d))/(1-c*c)
      const q=tap.origin.clone().addScaledVector(tap.direction,t)
      if(t<tap.depth*.06||t>tap.depth*1.8||next.ray.distanceToPoint(q)>t*.012)return
      const samples=tap.measurements
      samples.push(t)
      if(samples.length>9)samples.shift()
      if(samples.length<5)return
      const sorted=[...samples].sort((a,b)=>a-b)
      const depth=sorted[Math.floor(sorted.length/2)]
      if(sorted.filter(z=>Math.abs(z-depth)<depth*.065).length<5)return
      this.point.copy(tap.origin).addScaledVector(tap.direction,depth)
      this.width*=depth/tap.depth
      this.hit='triangulated';this.tap=undefined
    }
  }
  project(w:number,h:number,leaving=false):Anchor|null{
    const point=leaving?this.departure:this.point
    if(!point||this.lost)return null
    const pos=point.clone().applyMatrix4(this.eye.matrixWorldInverse)
    if(pos.z>=-.005)return null
    const size=this.width*this.eye.projectionMatrix.elements[0]*w/(-2*pos.z)
    pos.applyMatrix4(this.eye.projectionMatrix)
    return {x:(pos.x+1)*w/2,y:(1-pos.y)*h/2,w:clamp(size,35,Math.min(w,h)*.92)}
  }
}
