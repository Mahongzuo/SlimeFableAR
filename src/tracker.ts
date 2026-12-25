import {FrameBuffer} from './frame'
import type {Hand,Side} from './gesture'
import {imagePoint,landmarks} from './gesture'
import {type Anchor,type Pt,dist,mix,clamp} from './types'
import type {HandLandmarker,FaceDetector} from '@mediapipe/tasks-vision'
export class Tracker{
  model?:HandLandmarker
  detector?:FaceDetector
  target:Anchor|null=null
  stableSince=0;lastFound=-Infinity;lastCheck=-Infinity
  heads=true;needsSpace=false;faceFailed=false
  get perched(){return this.target&&this.lastFound-this.stableSince>=340?this.target:null}
  resetHead(){this.target=null;this.lastFound=-Infinity;this.needsSpace=false}
  last=-1
  frames=0
  seen=0
  points:Pt[][]=[]
  hands:Hand[]=[]
  private misses=0
  private focus=-1
  private region=document.createElement('canvas')
  private regionCtx=this.region.getContext('2d',{willReadFrequently:true})!
  lastCost=0
  frame=new FrameBuffer()
  private source=document.createElement('canvas')
  private c=this.source.getContext('2d',{willReadFrequently:true})!
  private loading?:Promise<void>
  load(){
    return this.loading??=this.init().catch(e=>{this.loading=undefined;throw e})
  }
  async init(){
    const {FilesetResolver,HandLandmarker,FaceDetector}=await import('@mediapipe/tasks-vision')
    const vision=await FilesetResolver.forVisionTasks(new URL('vision/wasm',document.baseURI).href)
    this.model=await HandLandmarker.createFromOptions(vision,{
      baseOptions:{modelAssetPath:new URL('vision/hand_landmarker.task',document.baseURI).href,delegate:'CPU'},
      runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.40,minHandPresenceConfidence:.41,minTrackingConfidence:.44
    })
    try{
      this.detector=await FaceDetector.createFromOptions(vision,{
        baseOptions:{modelAssetPath:new URL('vision/face.tflite',document.baseURI).href,delegate:'CPU'},
        runningMode:'VIDEO',minDetectionConfidence:.64
      })
    }catch{this.faceFailed=true}
  }
  private portrait=document.createElement('canvas')
  private find(now:number,mirror:boolean,w:number,h:number){
    if(!this.detector||!this.heads||now-this.lastCheck<60)return
    this.lastCheck=now
    const {width:iw,height:ih}=this.source
    let best=Infinity,hit:Anchor|null=null,blocked=false
    if(now-this.lastFound>850)this.resetHead()
    const detections=this.detector.detectForVideo(this.source,now).detections
    let keyWidth=iw,keyHeight=ih
    // Recheck a small distant face at the last known head location.
    if(!detections.length&&this.target){
      const s=Math.max(w/iw,h/ih),a=this.target
      const cx=iw*.5+(a.x-w*.5)/s*(mirror?-1:1)
      const cy=ih*.5+(a.y+a.w*.84-h*.5)/s
      const size=Math.round(Math.min(iw,ih,Math.max(144,4.6*a.w/s)))
      const x=clamp(Math.round(cx-size*.5),0,iw-size),y=clamp(Math.round(cy-size*.5),0,ih-size)
      const tile=this.portrait
      if(tile.width!==size)tile.width=tile.height=size
      tile.getContext('2d')!.drawImage(this.source,x,y,size,size,0,0,size,size)
      keyWidth=keyHeight=size
      for(const d of this.detector.detectForVideo(tile,now+1).detections){
        if(!d.boundingBox)continue
        d.boundingBox.originX+=x;d.boundingBox.originY+=y
        detections.push(d)
      }
    }
    for(const {boundingBox:b,keypoints} of detections){
      if(!b)continue
      const top=imagePoint({x:(b.originX+b.width*.5)/iw,y:(b.originY-.24*b.height)/ih},iw,ih,w,h,mirror)
      const fw=b.width*Math.max(w/iw,h/ih)
      if(top.x<0||top.x>w||fw<w*.045)continue
      if(top.y<(this.target?8:Math.max(25,fw*.36))){blocked=true;continue}
      // Measure on the same input image as the detector. Crop detections
      // use tile-normalized landmarks. Headroom must never set pet size.
      const [l,r]=keypoints??[]
      const eyeWidth=l&&r?Math.hypot((l.x-r.x)*keyWidth,(l.y-r.y)*keyHeight):0
      const eyeSpan=eyeWidth/b.width
      const factor=eyeSpan>.24&&eyeSpan<.51?clamp(eyeSpan*2.8,.86,1.16):1
      const size=clamp(fw*.88*(.55+.45*factor),20,Math.min(w,h)*.95)
      const score=this.target?dist(this.target,top):dist({x:w*.5,y:h*.33},top)-fw*.62
      if(!this.target&&(top.x<size*.35||w-top.x<size*.35)){blocked=true;continue}
      if(this.target&&score>Math.max(fw*1.65,w*.34))continue
      if(score<best){best=score;hit={...top,w:size}}
    }
    this.needsSpace=!!(blocked&&!hit||hit&&hit.y<hit.w*.76)
    if(!hit)return
    if(!this.target){this.stableSince=now;this.target=hit}
    else {
      const target=this.target
      const amount=clamp(.2+dist(target,hit)/hit.w*4,.2,1)
      const zoom=clamp(.22+Math.abs(hit.w/target.w-1)*3,.22,.94)
      this.target={x:mix(target.x,hit.x,amount),y:mix(target.y,hit.y,amount),w:mix(target.w,hit.w,zoom)}
    }
    this.lastFound=now
  }
  read(video:HTMLVideoElement,mirror:boolean,now:number,rate:number,w:number,h:number,sync=false):Hand[]|undefined{
    if(!this.model||!video.videoWidth||!video.videoHeight||video.readyState<2||now-this.last<1000/rate)return
    this.last=now
    const iw=video.videoWidth,ih=video.videoHeight,scale=Math.min(1,640/Math.max(iw,ih))
    const width=Math.round(iw*scale),height=Math.round(ih*scale)
    if(this.source.width!==width||this.source.height!==height){this.source.width=width;this.source.height=height}
    const s=performance.now()
    this.c.drawImage(sync?this.frame.capture(video):video,0,0,width,height)
    try{this.find(now,mirror,w,h)}catch{this.faceFailed=true;this.heads=false;this.resetHead()}
    // A small palm at the edge of a wide webcam frame is easy to miss.
    // Alternate the full image with overlapping square crops after misses.
    if(this.misses>=4&&this.misses%2===0)this.focus=(this.misses/2-2)%3
    const side=Math.min(width,height)
    let x=0,y=0,rw=width,rh=height
    if(this.focus>=0){
      const frac=[.5,.05,.95][this.focus]
      x=Math.round((width-side)*frac);y=Math.round((height-side)*frac)
      rw=rh=side
      if(this.region.width!==side)this.region.width=this.region.height=side
      this.regionCtx.drawImage(this.source,x,y,side,side,0,0,side,side)
    }
    const result=this.model.detectForVideo(this.focus>=0?this.region:this.source,now)
    this.frames++;this.lastCost=performance.now()-s;this.points=[];this.hands=[]
    this.focus=-1
    if(!result.landmarks.length){this.misses++;return []}
    this.seen++
    this.misses=0
    const project=(p:Pt)=>imagePoint(p,iw,ih,w,h,mirror)
    result.landmarks.forEach((ps,i)=>{
      const normalized=ps.map(p=>({x:(x+p.x*rw)/width,y:(y+p.y*rh)/height,z:p.z*rw/width}))
      const label=result.handedness[i]?.[0]
      const hand=landmarks(normalized,project,label?.categoryName as Side,label?.score)
      this.points.push(normalized.map(project))
      if(hand&&hand.palm.x>=0&&hand.palm.x<=w&&hand.palm.y>=0&&hand.palm.y<=h)this.hands.push(hand)
    })
    return this.hands
  }
  clear(){this.frame.clear();this.portrait.width=0;this.resetHead();this.focus=-1;this.misses=0;this.points=[];this.hands=[]
    this.regionCtx.clearRect(0,0,this.region.width,this.region.height);this.c.clearRect(0,0,this.source.width,this.source.height)}
}
