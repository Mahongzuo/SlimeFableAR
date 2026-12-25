import {FrameBuffer} from './frame'
import {Vector3} from 'three'
import {clamp,dist,type Anchor,type Pt} from './types'
import type {Hand} from './gesture'
import type {ObjectDetector} from '@mediapipe/tasks-vision'

export type View={yaw:number,pitch:number,roll:number}
export const straight:View={yaw:0,pitch:.085,roll:0}
type State='idle'|'loading'|'tracking'|'weak'|'lost'|'error'
type Report={state:State;recovered?:boolean;ready?:boolean;M?:number[];count?:number;id:number;message?:string}
const dot=(m:number[],x:number,y:number,z:number)=>new Vector3(
 m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z)

// Unproject the homography's two tangent axes through the camera intrinsics.
// Monocular webcams do not expose focal length or the initial plane tilt.
// These priors affect angle and size, never the tracked contact pixel.
// For rotation about the optical centre H = K R K^-1. Estimate the
// webcam focal length from the two off-axis terms and test R^T R ~ I.
// Otherwise a wide lens makes a stationary pet turn as the camera pans.
function rotationFit(m:number[],w:number,h:number){
 const x=w/2,y=h/2,L=Math.max(w,h)
 const z=m[6]*x+m[7]*y+m[8]
 const u=m[0]*x+m[1]*y+m[2]-x*z,v=m[3]*x+m[4]*y+m[5]-y*z
 const d=Math.hypot(m[6],m[7])
 const f=d*L>.015?clamp(Math.sqrt(Math.hypot(u,v)/d),L*.42,L*1.8):L*.9
 const a=new Vector3(m[0]-x*m[6],m[3]-y*m[6],m[6]*f)
 const b=new Vector3(m[1]-x*m[7],m[4]-y*m[7],m[7]*f)
 const c=new Vector3(u/f,v/f,z)
 const s=(a.lengthSq()+b.lengthSq()+c.lengthSq())/3
 const residual=Math.hypot(a.dot(b),a.dot(c),b.dot(c),a.lengthSq()-s,b.lengthSq()-s,c.lengthSq()-s)/s
 const weight=clamp((.079-residual)/.048,0,1)
 return {weight:weight*weight*(3-2*weight),scale:Math.sqrt(s)}
}
export function pose(m:number[],a:Pt,w:number,h:number,initial=.43){
 const f=.90*Math.max(w,h)
 const axis=(x:number,y:number,z:number)=>{
   const p=dot(m,x*f+w*.5*z,-y*f+h*.5*z,z)
   return new Vector3((p.x-w*.5*p.z)/f,(h*.5*p.z-p.y)/f,-p.z)
 }
 const P=dot(m,a.x,a.y,1)
 const x=P.x/P.z,y=P.y/P.z
 const X=axis(1,0,0),Z=axis(0,-Math.sin(initial),-Math.cos(initial))
 const scale=X.length()/Math.abs(P.z)
 X.normalize();Z.addScaledVector(X,-X.dot(Z)).normalize()
 const Y=new Vector3().crossVectors(Z,X).normalize()
 const eye=new Vector3((w*.5-x)/f,(y-h*.5)/f,1).normalize()
 const initialEye=new Vector3((w*.5-a.x)/f,(a.y-h*.5)/f,1).normalize()
 const originalZ=new Vector3(0,-Math.sin(initial),Math.cos(initial))
 const initialYaw=Math.atan2(initialEye.x,initialEye.dot(originalZ))
 const yaw=initialYaw-Math.atan2(eye.dot(X),eye.dot(Z))
 const pitch=Math.asin(clamp(eye.dot(Y),-1,1))
 const roll=Math.atan2(-Y.x,Y.y)
 const turn=rotationFit(m,w,h)
 const initialPitch=Math.asin(clamp(initialEye.y*Math.cos(initial)+initialEye.z*Math.sin(initial),-1,1))
 const projectedScale=scale+(turn.scale/Math.abs(P.z)-scale)*turn.weight
 const spin=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-turn.weight)
 return {x,y,scale:projectedScale,view:{yaw:spin,pitch:clamp(pitch+(initialPitch-pitch)*turn.weight,.06,1.34),roll}}
}
export class Plane{
 state:State='idle';count=0
 private worker?:Worker
 private started=0;private loaded=false; private busy=false; private id=0
 private last=-1;private lastScan=-Infinity; private lastGood=0
 private videoTime=-1
 private pending=false
 private probe?: (p:Pt)=>void
 private input=new FrameBuffer()
 private matched=new FrameBuffer()
 get frame(){
   return this.estimate&&performance.now()-this.lastGood<230?this.matched.image:undefined
 }
 private base?:Anchor
 private matrix?:number[]
 private restore?:Anchor
 rejected=false
 private startPoint?:Anchor
 // The departure point is expressed in the new reference image. For
 // offscreen returns it is a short extrapolation just outside the edge.
 departure(width:number,height:number){
   if(!this.matrix||!this.startPoint)return
   const {s,dx,dy}=this.fit(width,height)
   const a=pose(this.matrix,this.startPoint,this.canvas.width,this.canvas.height)
   if(!Number.isFinite(a.x+a.y+a.scale)||a.scale>4||a.scale<.18)return
   return {x:a.x*s+dx,y:a.y*s+dy,w:this.startPoint.w*s*a.scale}
 }
 private calibrating=false
 private viewport={x:0,y:0}
 private canvas=document.createElement('canvas')
 private ctx=this.canvas.getContext('2d',{willReadFrequently:true})!
 private estimate?:ReturnType<typeof pose>
 private detector?:ObjectDetector
 private loading?:Promise<void>
 private rect?:{top:number;x:number;y:number;confidence:number}
 private found=-Infinity
 view:View={...straight}
 get desk(){return performance.now()-this.found<1900?this.rect:undefined}
 get missing(){return (this.state==='lost'&&performance.now()-this.lastGood>90)||
   (this.state==='tracking'&&performance.now()-this.lastGood>280)}
 get failure(){return this.state==='error'||this.state==='weak'}
 begin(){
  if(this.worker)return
  this.loaded=false;this.busy=false;this.started=performance.now()
  const w=this.worker=new Worker(new URL('vision/plane-worker.js',document.baseURI))
  w.onerror=()=>{if(this.worker===w){this.state='error';this.busy=false}}
  w.onmessage=({data:r}:{data:Report})=>{
    if(this.worker!==w)return
    if(r.ready){this.loaded=true;return}
    this.busy=false
    if(r.id!==this.id||!this.base)return
    if(r.state==='weak'&&this.restore){
      this.base=this.restore;this.restore=undefined;this.rejected=true
      this.state='lost';this.lastGood=-Infinity;this.startPoint=undefined
      return
    }
    this.count=r.count??0;this.state=r.state
    if(r.message)console.warn('Plane tracker:',r.message)
    if(!r.M)return
    this.restore=undefined
    this.matrix=r.M
    const tmp=this.input;this.input=this.matched;this.matched=tmp
    const fresh=pose(r.M,this.base,this.canvas.width,this.canvas.height)
    if(this.probe&&r.count&&r.count>=16){
      const {s,dx,dy}=this.fit(this.viewport.x,this.viewport.y)
      this.probe({x:fresh.x*s+dx,y:fresh.y*s+dy})
    }
    this.probe=undefined
    const prev=this.estimate
    if(prev&&!r.recovered&&performance.now()-this.lastGood<450){
      const mix=clamp(.24+dist(fresh,prev)*.35,.24,1)
      fresh.x=prev.x+(fresh.x-prev.x)*mix
      fresh.y=prev.y+(fresh.y-prev.y)*mix
      const ratio=fresh.scale/prev.scale
      fresh.scale=prev.scale+(fresh.scale-prev.scale)*clamp(.19+Math.abs(ratio-1)*9,.19,.98)
      for(const k of ['yaw','pitch','roll'] as const){
       const d=fresh.view[k]-prev.view[k]
       fresh.view[k]=prev.view[k]+Math.atan2(Math.sin(d),Math.cos(d))*clamp(.16+Math.abs(d)*5,.16,.82)
      }
    }
    this.estimate=fresh;this.view=fresh.view;this.lastGood=performance.now()
  }
 }
 async prepareTable(){
  if(!this.loading)this.loading=this.loadModel().catch(e=>{console.warn('Table detection:',e);this.loading=undefined})
  return this.loading
 }
 objects(frame:HTMLCanvasElement){
  return this.detector?.detect(frame).detections??[]
 }
 private async loadModel(){
  const {FilesetResolver,ObjectDetector}=await import('@mediapipe/tasks-vision')
  const files=await FilesetResolver.forVisionTasks(new URL('vision/wasm',document.baseURI).href)
  this.detector=await ObjectDetector.createFromOptions(files,{
    baseOptions:{modelAssetPath:new URL('vision/table.tflite',document.baseURI).href,delegate:'CPU'},
    runningMode:'IMAGE',scoreThreshold:.29,maxResults:24
  })
 }
 reset(){
  this.matrix=this.restore=this.startPoint=undefined;this.rejected=false
  this.probe=undefined;this.calibrating=false
  ++this.id;this.base=undefined;this.estimate=undefined;this.pending=false;this.state='idle'
  this.view={...straight};this.count=0;this.found=-Infinity;this.lastScan=-Infinity
  this.worker?.terminate();this.worker=undefined;this.loaded=false;this.busy=false
  this.input.clear();this.matched.clear()
  this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height)
 }
 private capture(video:HTMLVideoElement,mirror:boolean,track=true){
  const s=Math.min(1,520/Math.max(video.videoWidth,video.videoHeight))
  const w=Math.round(video.videoWidth*s),h=Math.round(video.videoHeight*s)
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
  this.ctx.setTransform(mirror?-1:1,0,0,1,mirror?w:0,0)
  this.ctx.drawImage(track&&!this.calibrating?this.input.capture(video):video,0,0,w,h)
 }
 private fit(width:number,height:number){
  const w=this.canvas.width,h=this.canvas.height
  const s=Math.max(width/w,height/h)
  return {s,dx:(width-w*s)*.5,dy:(height-h*s)*.5}
 }
 pin(a:Anchor,video:HTMLVideoElement,mirror:boolean,width:number,height:number,calibrating=false,from?:Anchor){
  if(this.state==='error')this.reset()
  this.probe=undefined;this.calibrating=calibrating
  this.begin()
  this.capture(video,mirror)
  const {s,dx,dy}=this.fit(width,height)
  this.restore=this.matrix&&!calibrating?this.base:undefined
  this.matrix=undefined;this.rejected=false
  this.startPoint=from?{x:(from.x-dx)/s,y:(from.y-dy)/s,w:from.w/s}:undefined
  this.id++;this.pending=true;this.last=-Infinity;this.videoTime=-1;this.estimate=undefined
  this.base={x:(a.x-dx)/s,y:(a.y-dy)/s,w:a.w/s}
  this.state='loading'
 }
 marker(width:number,height:number){
  const d=this.desk
  if(!d)return
  const {s,dx,dy}=this.fit(width,height)
  return {x:clamp(d.x*s+dx,width*.18,width*.82),y:clamp(d.y*s+dy,height*.4,height*.72)}
 }
 update(v:HTMLVideoElement,mirror:boolean,now:number,width:number,height:number,hands:Hand[],scan:boolean,probe?:()=>((p:Pt)=>void)|undefined){
  if(!v.videoWidth||v.readyState<2)return
  if(!this.base){
   if(!scan||now-this.lastScan<1100||!this.detector)return
   this.lastScan=now;this.capture(v,mirror,false)
   try{
    const {width:w,height:h}=this.canvas
    const best=this.detector.detect(this.canvas).detections.find(d=>d.categories[0]?.categoryName==='dining table'&&d.boundingBox&&d.boundingBox.width>w*.24)
    const b=best?.boundingBox
    if(b){
     this.rect={top:b.originY,x:b.originX+b.width*.5,y:b.originY+b.height*.48,confidence:best.categories[0].score}
     this.found=now
    }
   }catch{this.detector=undefined}
   return
  }
  if(!this.loaded&&now-this.started>15000)this.state='error'
  if(!this.loaded||this.busy||this.failure||now-this.last<26||this.videoTime===v.currentTime)return
  this.last=now;this.videoTime=v.currentTime
  if(!this.pending){
   const aspect=v.videoWidth/v.videoHeight
   if(Math.abs(this.canvas.width/this.canvas.height-aspect)>.01){this.state='weak';return}
   this.capture(v,mirror)
   this.viewport={x:width,y:height};this.probe=probe?.()
  }
  const {s,dx,dy}=this.fit(width,height),{width:w,height:h}=this.canvas
  const exclude=hands.map(hand=>({x:(hand.palm.x-dx)/s,y:(hand.palm.y-dy)/s,r:1.35*hand.size/s,tx:(hand.tip.x-dx)/s,ty:(hand.tip.y-dy)/s}))
  const bytes=this.ctx.getImageData(0,0,w,h).data
  this.busy=true
  this.worker!.postMessage({id:this.id,w,h,bytes,hand:exclude,anchor:this.pending?{...this.base,tableTop:this.desk?.top}:null},[bytes.buffer])
  this.pending=false
 }
 project(width:number,height:number):Anchor|null{
  if(!this.base||this.missing||this.failure)return null
  const {s,dx,dy}=this.fit(width,height),a=this.estimate??this.base
  return {x:a.x*s+dx,y:a.y*s+dy,w:clamp(this.base.w*s*(this.estimate?.scale??1),32,Math.min(width,height)*.84)}
 }
}