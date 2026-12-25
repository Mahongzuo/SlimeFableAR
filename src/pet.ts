import type {Kind} from './companions'
import {Gel} from './gel'
import {between,dist,mix,clamp,type Pt,type Anchor} from './types'
import {CarryMotion} from './carry-motion'
import {Contact} from './contact'
import {Gesture,invites,selectHand,type Hand} from './gesture'
import {Voice} from './sound'

type Place='home'|'hand'|'head'
export class Pet{
  destination:Place='home'
  anchor:Anchor={x:0,y:0,w:100}
  screen={...this.anchor}
  from={...this.anchor}
  handPoint={...this.anchor}
  hand=new Gesture()
  contact=new Contact()
  motion=new CarryMotion()
  manual=false
  private support?:Anchor
  private lastHead?:Anchor
  private headAt=-Infinity
  get pressing(){return this.contact.depth>.35}
  private countedTouch=false
  release(){this.manual=false;this.countedTouch=false;this.contact.reset()}
  touch(p:Pt,t:number){
    if(this.flying)return
    this.manual=true
    if(this.contact.update([p],this.screen,t,true))this.stroke(t)
  }
  jumpStart=-100;duration=.42;land=-100;pat=-100
  private wasFlying=false
  private nextHead=-1
  private lastX=0;private lastHeadHop=-9;private hopAt=-10
  private roll=0;private gx=0;private gy=0;private squash=0
  private blockedUntil=0
  pointer?:Pt
  reactions={stroke:0,lift:0,down:0,head:0}
  holdDemo=false
  food?:Pt
  mealAt=-10
  private kind:Kind='unknown'
  skillAt=-10
  growth=0
  bond=0
  tendency?:'stroke'|'lift'|'eat'
  onAction?:(a:'stroke'|'lift')=>void
  private touched=-10
  swallow(t:number,kind:Kind){
    this.mealAt=t;this.kind=kind;this.voice.play(kind==='fruit'?'crunch':'gulp')
    this.gel.face.pulse('Spit',.28,110)
    this.gel.fluid.kick(4)
  }
  change(index:number){
    this.gel.select(index);this.gel.face.reset();this.gel.fluid.reset();this.motion.reset()
    this.release();this.hops=0;this.wasFlying=false;this.pointer=undefined;this.support=undefined
    this.skillAt=this.touched=this.mealAt=this.pat=this.land=this.jumpStart=-100
    this.roll=this.squash=this.gx=this.gy=0
    this.lastX=this.screen.x
    if(this.destination==='home')this.hand.reset()
  }
  constructor(public gel:Gel,private voice:Voice){}
  get flying(){return this.wasFlying}
  hops=0
  private step=0
  get travelling(){return this.hops>0}
  come(from:Anchor,a:Anchor,t:number){
    this.release();this.motion.reset();this.hand.reset()
    this.holdDemo=false;this.destination='home'
    this.from={...from};this.screen={...from};this.anchor={...a}
    this.lastX=from.x;this.land=this.pat=-10
    this.hops=clamp(Math.ceil(dist(from,a)/(a.w*1.06)),2,4)
    this.duration=this.hops*.36;this.step=0
    this.jumpStart=t;this.wasFlying=true;this.nextHead=t+this.duration+1
    this.gel.face.pulse('Happy',this.duration,80)
    this.voice.play('lift')
  }
  place(a:Anchor,t:number,drop=true){
    this.hops=0;this.release();this.motion.reset();this.support=undefined;this.gel.fluid.reset();this.lastHead=undefined
    this.blockedUntil=0;this.hand.reset();this.anchor={...a};this.screen={...a};this.from={...a}
    this.lastX=a.x;this.roll=this.squash=this.gx=this.gy=0
    this.gel.face.reset();this.destination='home';this.nextHead=t+.86;this.pat=-10;this.land=-10
    this.holdDemo=false;this.pointer=undefined
    this.jumpStart=drop?t:-100;this.duration=.37;this.wasFlying=drop
    if(drop){this.from.y-=a.w*1.15;this.voice.play('spawn')}
  }
  stroke(t:number){
    if(this.flying)return
    if(t-this.pat>.18)this.reactions.stroke++
    if(this.manual?!this.countedTouch:t-this.touched>.86)this.onAction?.('stroke')
    if(this.manual)this.countedTouch=true
    this.touched=t;this.pat=t;this.gel.face.pulse('Bliss',.55,75);this.voice.play('stroke')
  }
  go(where:Place,t:number){
    if(where===this.destination)return
    this.hops=0
    this.release();this.motion.reset();this.from={...this.screen,w:this.screen.w/(1+this.growth*.005)};this.jumpStart=t;this.duration=where==='head'?.53:.43
    this.destination=where;this.wasFlying=true;this.lastHeadHop=-9
    this.voice.play('lift');this.gel.face.pulse('Focus',.08,90)
    if(where==='hand'){this.reactions.lift++;this.onAction?.('lift')}
    if(where==='head')this.reactions.head++
    if(where==='home'){this.nextHead=t+2.1;this.reactions.down++}
  }
  sample(hands:Hand[],t:number,visible:boolean){
    if(!this.anchor.w)return
    const carrying=this.destination==='hand'
    const h=selectHand(hands,this.hand.smooth,carrying)
    if(!this.manual&&!this.flying&&visible&&!this.gel.watching){
      const free=hands.filter(other=>carrying?other!==h&&!!h:!invites(other))
      if(this.contact.fingers(free,this.screen,t))this.stroke(t)
    }
    if(this.gel.watching&&!this.manual)this.contact.reset()
    // Ignore a sudden knuckle collapse directly under the other finger.
    // Two visible hands alone should not freeze depth or translation.
    let support=h
    const covered=hands.some(other=>other!==h&&dist(other.tip,this.screen)<this.screen.w*.78)
    if(carrying&&h&&this.support&&covered){
      const a=this.support,d=dist(h.palm,a)/a.w
      if(h.size<a.w*.96&&d<.40){
        support={...h,fist:false,size:a.w,palm:between(a,h.palm,clamp((d-.24)*6,0,1))}
      }
    }
    const event=this.hand.sample(support,visible?this.screen:this.anchor,t,carrying,true)
    if(event==='lift'&&this.flying){this.hand.hoverBlocked=false;return}
    if((carrying||event==='lift')&&this.hand.smooth){
      const {palm,size}=this.hand.smooth
      if(h&&h===support)this.support={...palm,w:size}
      this.handPoint={...palm,w:size*1.45}
    }
    if(this.flying)return
    if(event==='lift')this.go('hand',t)
    if(event==='down')this.go('home',t)
  }
  update(t:number,dt:number,head:Anchor|null,live:boolean,landing:boolean){
    const hand=this.hand.smooth,face=this.gel.face
    if(head){this.lastHead=head;this.headAt=t}
    else if(this.destination==='head'&&t-this.headAt<1.05&&(this.contact.depth||t-this.pat<.55))head=this.lastHead??null
    const pointing=this.food||this.contact.tip||this.pointer||hand?.tip
    if(this.contact.depth)this.blockedUntil=t+.8
    if(hand&&(this.hand.progress>0||hand.size>this.anchor.w*.165&&dist(hand.palm,this.anchor)<this.anchor.w*.85))this.blockedUntil=t+.8
    if(!this.flying){
      if(this.destination==='head'&&!head)this.go('home',t)
      else if(this.destination==='home'&&!this.gel.watching&&head&&t>this.nextHead&&t>this.blockedUntil&&t-this.pat>1)this.go('head',t)
      // Only gesture samples can release a carrier. A stalled render,
      // resizing the window or opening a dialog is not a missing hand.
    }
    const dst=this.destination==='hand'?this.handPoint:this.destination==='head'?head||this.screen:this.anchor
    const u=clamp((t-this.jumpStart)/this.duration,0,1)
    const k=clamp((u-.16)/.84,0,1)
    const ease=k*k*(3-2*k)
    const q=1-Math.exp(-dt*22)
    let a:Anchor
    let air=0,press=0
    if(u<1&&this.hops){
      const phase=u*this.hops,i=Math.floor(phase),beat=phase-i
      if(i>this.step){this.step=i;this.voice.play('land')}
      const flight=clamp((beat-.14)/.82,0,1)
      const p=(i+flight)/this.hops
      // Perspective-correct progress along the support plane. The departure
      // point and destination are reprojected while the camera is moving.
      const k=p*this.from.w/Math.max(1,mix(dst.w,this.from.w,p))
      a={...between(this.from,dst,k),w:mix(this.from.w,dst.w,k)}
      const arc=4*flight*(1-flight)
      air=arc*Math.min(Math.max(0,a.y*.54),a.w*(i===this.hops-1?.28:.43))
      a.y-=air
      press=beat<.14?.32*Math.sin(beat*Math.PI/.14):-.18*arc
    }else if(u<1){
      const lifting=this.destination==='hand'
      press=u<.16?(lifting?.36:.22)*Math.sin(Math.PI*u/.16):-(lifting?.24:.115)*Math.sin(k*Math.PI)
      const arc=Math.min(Math.min(this.from.y,dst.y)*.42,this.anchor.w*.61)
      air=Math.sin(k*Math.PI)*Math.max(0,arc)
      a={...between(this.from,dst,ease),w:mix(this.from.w,dst.w,ease)}
      a.y-=air
    }else{
      if(this.wasFlying){
        this.hops=0;this.wasFlying=false;this.land=t;this.voice.play(this.destination==='head'?'head':'land')
        face.pulse(this.destination==='head'?'Happy':'Squash',.14,90)
        if(this.destination==='head')this.hopAt=t+.45
      }
      a={...dst}
    }
    if(this.destination==='head'&&u===1&&!this.gel.watching&&!this.contact.depth&&t-this.pat>.5){
      const age=t-this.hopAt
      if(age>=0&&age<.8){
        const beat=(age%.4)/.4
        air=Math.sin(beat*Math.PI)*a.w*.135
        a.y-=air;press+=.13*Math.cos(beat*2*Math.PI)
        face.pulse('Happy',.32,80)
      }
      if(age>=.8&&age<2)face.pulse('Happy',.35,65)
      if(age>4.8){this.hopAt=t+.15;face.pulse('Surprised',.14)}
    }
    const skill=t-this.skillAt,i=this.gel.index
    if(skill>=0&&skill<2.4){
      if(i===4&&skill<.65)press+=skill<.29?-.16*Math.sin(skill*10.8):.41*Math.sin((skill-.29)*8.7)
      if(i===1&&skill<.58)press+=.33*Math.sin(skill*10.83)
      if(i===5)a.w*=1-.92*clamp(Math.min(skill,2.4-skill)*3,0,1)
    }
    const allowance=this.destination==='home'?1.15:Math.min(1.15,a.y/(a.w*.82),Math.min(innerWidth,innerHeight)*.91/a.w)
    a.w*=Math.max(1,Math.min(1+this.growth*.005,allowance))
    this.screen={...a}
    const depth=this.contact.depth
    const held=this.destination==='hand'&&u===1
    if(held){
      const impulse=this.motion.sample(a,dt,!!depth,live)
      this.gel.fluid.kick(impulse)
      if(impulse>3&&!depth&&t-this.land>.36)face.pulse('Happy',.30,60)
    }
    this.gel.fluid.update(dt,depth,this.contact.x)
    if(depth)face.pulse(this.pressing?'Squash':'Bliss',.25,85)
    const since=t-this.land
    const age=t-this.mealAt
    this.gel.bulge=age<1.5?Math.sin(Math.PI*clamp((age-.16)/1.34,0,1))**.65:0
    if(age<1.5){
      press+=.23*Math.sin(age*13)*Math.exp(-age*1.35)
      if(age>.32)face.pulse(this.kind==='device'?'Surprised':this.kind==='book'?'Bliss':'Happy',.21,110)
      if(this.kind==='device')a.x+=a.w*.022*Math.sin(t*64)
    }
    if(this.food){
      face.pulse(this.gel.ready?'Surprised':'Focus',.13,92)
      const eager=this.gel.favorite||this.tendency==='eat'
      press-=eager?.11:i===4?.026:i===5?.035:.052
      if(i===4||i===5)press+=.04*Math.sin(t*5)
    }
    if(held&&this.tendency==='lift')press-=.067
    if(this.bond>=20&&pointing&&!depth&&!this.flying&&!this.food&&dist(pointing,a)<a.w*1.18)press-=.054
    press+=(held?.13:i===4?.54:.39)*Math.cos(since*27)*Math.exp(-Math.max(0,since)*8)
    if(t-this.pat<.42)press+=.215*Math.sin((t-this.pat)/.42*Math.PI+.25)
    const look=pointing??(landing?{x:a.x+Math.sin(t*.75)*a.w*.32,y:a.y-a.w*.36}:null)
    const attentive=!!look||this.destination!=='home'||t-this.pat<1
    if(!attentive&&Math.sin(t*1.35)>.95&&face.mood!=='Sleep')face.pulse('Focus',.36,12)
    if(landing&&t%7.2<.7)face.pulse('Happy',.35,5)
    const dx=look?clamp((look.x-a.x)/a.w,-1,1):Math.sin(t*.97)*.34
    const dy=look?clamp((a.y-a.w*.36-look.y)/a.w,-1,1):0
    this.gx=mix(this.gx,dx*.14,q*.55);this.gy=mix(this.gy,dy*.105,q*.55)
    const vel=(a.x-this.lastX)/(a.w*Math.max(dt,.01));this.lastX=a.x
    this.roll=mix(this.roll,clamp((this.destination==='home'&&live&&!this.flying?0:vel)*.075,-.26,.26)-dx*.042,1-Math.exp(-dt*9))
    this.squash=mix(this.squash,clamp(press,-.2,.38),q)
    face.update(dt,[0,0,0],!this.flying||u<.16,attentive,false)
    const tilt=held?clamp(this.roll*.44+this.motion.lean,-.41,.41):this.roll
    const nuzzle=(this.tendency==='stroke'||i===2)&&t-this.pat<.86?.105*Math.sin(9*(t-this.pat)):0
    const lean=pointing&&(this.bond>=20||this.food)?-dx*(this.gel.favorite?.21:.118):0
    this.gel.draw(a,t,this.squash,tilt+lean+nuzzle,air,this.gx,this.gy,live)
  }
}
