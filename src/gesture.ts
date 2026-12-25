import {type Pt,type Anchor,dist,between,mix,clamp} from './types'
export type Side='Left'|'Right'
export type Hand={tip:Pt,palm:Pt,size:number,open:boolean,fist?:boolean,facing:'palm'|'back'|'edge',side?:Side,tips?:Pt[]}
export const invites=(h:Hand)=>h.open&&h.facing==='palm'

// Use the raw image winding. A mirrored display must not reverse the test.
// z uses the same units as normalized image x.
export function palmFacing(ps:(Pt & {z?:number})[],scaleX:number,scaleY:number,side?:Side,confidence=1):Hand['facing']{
  if(!side||confidence<.64)return 'edge'
  const vector=(i:number,j:number)=>[(ps[i].x-ps[j].x)*scaleX,(ps[i].y-ps[j].y)*scaleY,((ps[i].z??0)-(ps[j].z??0))*scaleX]
  const u=vector(9,0),v=vector(17,5)
  const dot=(u[0]*v[1]-u[1]*v[0])*(side==='Right'?-1:1)/Math.max(.00001,Math.hypot(...u)*Math.hypot(...v))
  return dot>.22?'palm':dot<-.22?'back':'edge'
}

// Never assign a distant stroking hand to a missing support hand.
export function selectHand(hands:Hand[],previous:Hand|null,carrying:boolean){
  const cost=(h:Hand)=>previous?dist(h.palm,previous.palm)/Math.max(24,previous.size,h.size)
      +(previous.side&&h.side!==previous.side?.78:0)+Math.abs(Math.log(Math.max(1,h.size)/Math.max(1,previous.size)))*.45:0
  if(carrying){
    if(!previous)return null
    // Preserve the carrier across a large displacement or a brief dropout.
    // An isolated pointing finger must never take over during a stroke.
    const rank=(h:Hand)=>cost(h)+(h.open?0:.8)
    const candidates=hands.filter(h=>{
      const same=previous.side&&h.side===previous.side
      const close=dist(h.palm,previous.palm)<Math.max(h.size,previous.size)*.82
      if(!h.open&&!h.fist&&!close)return false
      return same||(!previous.side&&invites(h))||(close&&(h.open||!!h.fist))
    })
    // Palm/side labels can flip on fast turns. A single open palm is
    // sufficient to rejoin, but a stray pointing finger is not.
    if(!candidates.length&&hands.length===1&&hands[0].open)return hands[0]
    const known=candidates.filter(h=>previous.side&&h.side===previous.side&&h.open)
    return (known.length?known:candidates).sort((a,b)=>rank(a)-rank(b))[0]??null
  }
  const rank=(h:Hand)=>cost(h)-(invites(h)?8:0)
  return hands.slice().sort((a,b)=>rank(a)-rank(b))[0]??null
}
export const handTimeout=2.2
export type Action='lift'|'down'
export function imagePoint(p:Pt,iw:number,ih:number,w:number,h:number,mirror:boolean):Pt{
  const s=Math.max(w/iw,h/ih)
  return {x:w/2+((mirror?1-p.x:p.x)-.5)*iw*s,y:h/2+(p.y-.5)*ih*s}
}
export function landmarks(ps:(Pt & {z?:number})[],convert:(p:Pt)=>Pt,side?:Side,confidence=1):Hand|null{
  if(ps.length<21)return null
  const p=ps.map(convert)
  const palm=between(p[0],between(between(p[5],p[17],.5),between(p[9],p[13],.5),.5),.54)
  const size=Math.max(dist(p[5],p[17]),dist(p[0],p[9])*.97)
  // The fingertips can point towards the camera when a real palm is held
  // horizontally. Test joint straightness in depth as well as on the screen.
  const span=dist(convert({x:0,y:0}),convert({x:1,y:0}))
  const d3=(i:number,j:number)=>Math.hypot(dist(p[i],p[j]),((ps[i].z??0)-(ps[j].z??0))*span)
  const fingers=[8,12,16,20].filter(i=>{
    const a=p[i-3], b=p[i-2], c=p[i]
    const extended=d3(i-3,i)>.86*(d3(i-3,i-2)+d3(i-2,i))&&d3(0,i)>1.15*d3(0,i-2)&&d3(i-3,i)>.54*size
    return extended||dist(palm,c)>size*.76 && dist(a,c)>.82*(dist(a,b)+dist(b,c)) && dist(palm,c)>dist(palm,b)*1.12
  })
  const facing=palmFacing(ps,span,dist(convert({x:0,y:0}),convert({x:0,y:1})),side,confidence)
  const fist=!fingers.length&&[8,12,16,20].filter(i=>dist(p[i],palm)<size*.72).length>=3
  return {fist,tip:p[8],tips:[8,12,16,20].map(i=>p[i]),palm,size,open:fingers.length>=3,side,facing}
}
// All positions are in visible CSS pixels, including the original landing point.
export class Gesture{
  lastSeen=-Infinity; lastSample=-Infinity
  hoverSince=-1; hover:Pt|null=null; hoverBlocked=false
  private fistCentre?:Pt
  private fistFrames=0
  smooth:Hand|null=null
  expired(t:number){return t-this.lastSeen>handTimeout}
  reset(){Object.assign(this,new Gesture())}
  progress=0
  sample(raw:Hand|null,a:Anchor,t:number,carried:boolean,invite=false):Action|undefined{
    const dt=t-this.lastSample; this.lastSample=t
    this.progress=0
    if(!raw){
      if(carried||t-this.lastSeen>.155)this.hoverSince=-1
      this.fistFrames=0
      if(carried?this.expired(t):t-this.lastSeen>.18)this.smooth=null
      if(this.expired(t)){this.hoverBlocked=false;if(carried)return 'down'}
      return
    }
    this.lastSeen=t
    const old=this.smooth
    const blend=1-Math.exp(-Math.max(.01,dt)*22)
    const motion=old?dist(old.palm,raw.palm)/Math.max(raw.size,1):1
    const follow=carried?clamp(.25+motion*5,.25,1):blend
    const zoom=old?clamp(.22+Math.abs(raw.size/old.size-1)*3,.22,.94):1
    const hand=this.smooth=(!old||dt>.25)?raw:{...raw,
      side:carried?old.side??raw.side:raw.side,
      tip:between(old.tip,raw.tip,blend),palm:between(old.palm,raw.palm,follow),size:mix(old.size,raw.size,zoom)}
    const {w}=a
    const near=Math.abs(hand.palm.x-a.x)<w*.73 && Math.abs(hand.palm.y-a.y)<w*.54
    if(carried){
      if(hand.fist&&!hand.open){
        if(this.hoverSince<0||dt>.24||!this.fistCentre||dist(raw.palm,this.fistCentre)>raw.size*.28){
          this.hoverSince=t;this.fistCentre=raw.palm;this.fistFrames=0
        }
        this.fistFrames++
      }else {this.hoverSince=-1;this.fistFrames=0}
      if(this.fistFrames>=6&&this.hoverSince>=0&&t-this.hoverSince>=.55){
        this.hoverBlocked=true;this.hoverSince=-1;return 'down'
      }
      return
    }
    if(!invites(hand)||!invite&&!near)this.hoverBlocked=false
    if(invites(hand)&&(near||invite)&&!this.hoverBlocked&&hand.size>w*(invite?.108:.14)){
      if(this.hoverSince<0||!this.hover||dist(hand.palm,this.hover)>Math.max(w*.32,hand.size*.8)||dt>.35){
        this.hover=hand.palm;this.hoverSince=t
      }
      const hold=near?.4:.52
      this.progress=clamp((t-this.hoverSince)/hold,0,1)
      if(t-this.hoverSince>=hold){
        this.hoverBlocked=true
        this.hoverSince=-1;return 'lift'
      }
      return
    }
    this.hoverSince=-1
  }
}
