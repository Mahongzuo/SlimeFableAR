import {Crowns} from './crowns'
import {species} from './companions'
import {Fluid} from './fluid'
import {straight,type View} from './plane'
import {clamp} from './types'
import {Sprout} from './sprout'
import gouache from './paint.glsl?raw'
import * as T from 'three'
import {template} from './template'
import {FaceDirector} from './face'
import type {Anchor} from './types'

const frag=`
varying vec3 nrm;varying vec3 pos;
uniform float uBlink,t;
uniform sampler2D art,baseCoat;
uniform vec4 uFacePose,uFaceMouth;
uniform vec3 uFaceExtra;
uniform vec2 gaze;
float oval(vec2 p, vec2 size, float ang,float k){
  float c=cos(ang),s=sin(ang);
  return 1.-smoothstep(k,1.,length((p*mat2(c,-s,s,c))/size));
}

${gouache}
void main(){
  gl_FragColor=vec4(paint(normalize(nrm),pos.xy),.997);
}
`

// Profile in radius/height space. Matched tangents from the upper dome through
// the soft lower shoulder, around the contact patch and onto the underside.
function profile(theta:number){
  // Screen reference uses a 680 px wide bell, crown at y=1246. The lip curls
  // back underneath on a tangent so its shadow and painted edge stay distinct.
  const p=theta/Math.PI
  const bez=(a:number,b:number,c:number,d:number,u:number)=>a*(1-u)**3+3*b*u*(1-u)**2+3*c*u*u*(1-u)+d*u**3
  let radius:number,y:number
  if(p<.53){
    const u=p/.53
    radius=bez(0,157,285,303,u);y=bez(1246,1246,1363,1507,u)
  }else if(p<.693){
    const u=(p-.53)/.163
    radius=bez(303,310,339,339,u);y=bez(1507,1563,1551,1585,u)
  }else if(p<.822){
    const u=(p-.693)/.129
    radius=bez(339,339,327,285,u);y=bez(1585,1602,1609,1609,u)
  }else{
    radius=285*(1-p)/.178;y=1609
  }
  return [radius/320,(1446-y)/200]
}
const rings=Array.from({length:129},(_,i)=>profile(Math.PI*.70*i/128))
const vertex=`
attribute vec3 resting;
attribute vec3 restNormal;
uniform float bell,shear,edgeWidth,belly;
uniform vec4 touch;
varying vec3 pos,nrm;
void main(){
  pos=resting;
  vec3 v=mix(position,resting,bell);
  vec3 normalObj=mix(position,restNormal,bell);
  float lower=smoothstep(.23,.76,-resting.y);
  float phi=atan(position.z,position.x+.000001);
  float folds=.55*sin(5.*phi+1.3)+.45*cos(8.*phi-.41);
  v.xz*=1.+.024*folds*lower*bell;
  v.y+=.014*(1.+folds)*lower*bell*smoothstep(.60,.99,length(resting.xz));
  v.xz*=1.+belly*.139*exp(-5.*(v.y+.27)*(v.y+.27));
  float side=cos(touch.w)*v.x+sin(touch.w)*v.z;
  float dx=side-touch.x;
  float push=touch.y*exp(-6.*dx*dx);
  float rise=v.y+1.-.185*bell;
  v.y+=rise*(touch.z*side-push);
  normalObj.xz-=normalObj.y*rise*(touch.z+12.*dx*push)*vec2(cos(touch.w),sin(touch.w));
  v.x-=shear*(v.y+1.-.185*bell);
  normalObj.y+=shear*normalObj.x;
  nrm=normalMatrix*normalObj;
  vec4 eye=modelViewMatrix*vec4(v,1.);
  eye.xy+=edgeWidth*normalize(nrm.xy+vec2(.000000001));
  gl_Position=projectionMatrix*eye;
}`
export class Gel{
  private r:T.WebGLRenderer
  private cam=new T.OrthographicCamera(0,1,1,0,.1,5000)
  private scene=new T.Scene()
  private art=new T.TextureLoader().load('./wind.png')
  private leaves=new Sprout(this.art)
  private stemPivot=new T.Group()
  private view={...straight}
  private auto={...straight}
  offset={yaw:0,pitch:0}
  get angles(){return {...this.view}}
  orient(v:View=straight){this.auto=v}
  resetView(){this.offset={yaw:0,pitch:0}}
  turn(x:number,y:number){
    this.offset.yaw+=x
    this.offset.pitch=clamp(this.offset.pitch+y,.025-this.auto.pitch,1.34-this.auto.pitch)
  }
  private previous=0
  private coat=new T.TextureLoader().load('./elements.webp')
  private crowns=new Crowns()
  index=0
  watching=false
  ready=false
  favorite=false
  pattern=false
  bulge=0
  mouth={x:0,y:0,visible:false}
  select(index:number){
    this.index=index;this.u.hunger.value=0
    const rgb=new T.Color(species[index].ink).convertLinearToSRGB()
    this.u.inkColor.value.copy(rgb);this.u.element.value=index
  }
  fluid=new Fluid()
  private u={lips:{value:new T.Vector2()},inkColor:{value:new T.Color()},element:{value:0},belly:{value:0},hunger:{value:0},bond:{value:0},sparkle:{value:0},touch:{value:new T.Vector4()},baseCoat:{value:this.coat},art:{value:this.art},shear:{value:0},edgeWidth:{value:0},bell:{value:1},uBlink:{value:0},uFacePose:{value:new T.Vector4()},uFaceMouth:{value:new T.Vector4()},uFaceExtra:{value:new T.Vector3()},gaze:{value:new T.Vector2()},t:{value:0},live:{value:0}}
  private mat=new T.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:true,vertexShader:vertex,fragmentShader:frag})
  private mesh=new T.Mesh(new T.BufferGeometry(),this.mat)
  private ink=new T.Mesh(this.mesh.geometry,new T.ShaderMaterial({
    uniforms:{...this.u,edgeWidth:{value:1.65}},transparent:true,depthWrite:false,side:T.BackSide,
    vertexShader:vertex,fragmentShader:'uniform vec3 inkColor;void main(){gl_FragColor=vec4(inkColor,1.);}'
  }))
  private shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{opacity:{value:1}},
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float opacity;
      void main(){
        float r=dot(v,v);
        vec2 uv=v*vec2(1.,2.13);
        float contact=1.-smoothstep(.34,.56,dot(uv,uv));
        float ao=1.-smoothstep(.30,.61,dot(v*vec2(1.,1.72),v*vec2(1.,1.72)));
        float falloff=exp(-r*3.45)*(1.-smoothstep(.67,1.,r));
        gl_FragColor=vec4(.148,.083,.026,opacity*(.29*falloff+(.33*contact+.22*ao)*opacity));
      }`
  }))
  face=new FaceDirector()
  constructor(canvas:HTMLCanvasElement){
    this.r=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
    this.cam.position.z=1800
    this.art.wrapS=this.art.wrapT=T.ClampToEdgeWrapping
    const m=template(96,64),pos=[],norm=[],rest=[]
    for(let i=0;i<m.length;i+=5){
      const x=m[i],y=m[i+1],z=m[i+2],theta=Math.acos(y)
      const [r,h]=profile(theta), [r0,h0]=profile(theta-.0001),[r1,h1]=profile(theta+.0001)
      const dr=r1-r0,dh=h1-h0,scale=Math.hypot(dr,dh)
      const l=Math.max(1e-7,Math.hypot(x,z))
      pos.push(x,y,z);rest.push(r*x/l,h,r*z/l)
      norm.push(-dh*x/l/scale,dr/scale,-dh*z/l/scale)
    }
    const geometry=this.mesh.geometry
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('resting',new T.Float32BufferAttribute(rest,3))
    geometry.setAttribute('restNormal',new T.Float32BufferAttribute(norm,3))
    this.mesh.renderOrder=3;this.ink.renderOrder=2;this.shadow.renderOrder=1
    this.scene.add(this.mesh,this.ink,this.shadow,this.stemPivot)
    this.stemPivot.add(this.leaves,this.crowns);this.select(0)
    this.mesh.frustumCulled=this.ink.frustumCulled=false
  }
  resize(w:number,h:number,ratio:number){
    this.cam.right=w;this.cam.top=h;this.cam.updateProjectionMatrix()
    this.r.setPixelRatio(ratio);this.r.setSize(w,h,false)
  }
  get resources(){return {...this.r.info.memory}}
  clear(){this.r.clear()}
  // Intersect a vertical screen line with the deformed dome. Sampling its
  // meridian keeps the glove on the painted edge without GPU readbacks.
  fingertip(a:Anchor,x:number){
    const {yaw,pitch}=this.view
    const {x:sx,y:sy}=this.mesh.scale
    const {dent,tilt,x:pressX}=this.fluid
    const shear=this.u.shear.value
    const target=clamp((x-a.x)/sx,-.92,.92)
    let top=0
    for(const [radius,h] of rings){
      const rise=h+.815
      const side=target+Math.cos(yaw)*shear*rise
      if(Math.abs(side)>radius)continue
      const v=rise*(1+tilt*side-dent*Math.exp(-6*(side-pressX)**2))
      const z=Math.sin(yaw)*shear*v-Math.sqrt(radius*radius-side*side)
      top=Math.max(top,sy*v*Math.cos(pitch)-sx*z*Math.sin(pitch))
    }
    return {x:a.x+target*sx,y:a.y-top+1}
  }
  draw(a:Anchor,t:number,compression:number,lean:number,air:number,gx:number,gy:number,live:boolean){
    const u=this.u,face=this.face,p=face.pose
    u.uBlink.value=face.blink;u.t.value=t
    u.uFacePose.value.set(p.eyeWidth,p.eyeOpen,p.eyeArc,p.gazeY)
    u.uFaceMouth.value.set(p.mouthWidth,p.mouthOpen,p.smile,p.doubleSmile)
    u.uFaceExtra.value.set(p.blush,p.tear,p.wink)
    u.gaze.value.set(gx,gy)
    const i=this.index,spec=species[i]
    u.lips.value.set(spec.lip[0]+gx*.38,spec.lip[1]+gy*.40)
    u.belly.value=this.bulge;u.bond.value=+this.pattern;u.sparkle.value=+this.favorite
    u.hunger.value+=(+this.ready-u.hunger.value)*Math.min(1,(t-this.previous)*22)
    const breath=.018*Math.sin(t*[3,4.6,2.4,4,1.9,2.1][i])
    // Single body branch from MobileBody.frame. Airborne bell, jump and impact are driven by the AR jump.
    const jump=Math.max(0,-compression)/.38,impact=Math.max(0,compression)
    const bell=u.bell.value=1-.82*Math.min(1,Math.max(0,air)/(.21*a.w))
    const stretch=1+.38*jump-impact+breath
    const unit=a.w/.6715
    const fluid=this.fluid
    const sx=fluid.radius*unit*(.27+.046*bell)*(1-.14*jump+.38*impact-.4*breath)
    const sy=fluid.height*unit*(.266-.045*bell)*stretch*.868
    const blend=1-Math.exp(-clamp(t-this.previous,.004,.22)*21)
    this.previous=t
    const auto=this.watching?straight:this.auto,view=this.view
    const dy=auto.yaw+(this.watching?0:this.offset.yaw)-view.yaw
    view.yaw+=Math.atan2(Math.sin(dy),Math.cos(dy))*blend
    view.yaw=Math.atan2(Math.sin(view.yaw),Math.cos(view.yaw))
    view.pitch+=(clamp(auto.pitch+(this.watching?0:this.offset.pitch),.025,1.34)-view.pitch)*blend
    view.roll+=Math.atan2(Math.sin(auto.roll-view.roll),Math.cos(auto.roll-view.roll))*blend
    const {pitch,roll,yaw}=view,base=sy*(1-.185*bell)
    u.touch.value.set(fluid.x,fluid.dent,fluid.tilt,yaw)
    const shear=u.shear.value=Math.sin(lean)*sy/sx
    const rot=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'ZXY'))
    const center=new T.Vector3(0,base,0).applyQuaternion(rot)
    center.x+=a.x;center.y+=this.cam.top-a.y
    for(const mesh of [this.mesh,this.ink]){
      mesh.scale.set(sx,sy,sx)
      mesh.position.copy(center);mesh.quaternion.copy(rot)
    }
    this.stemPivot.position.copy(center);this.stemPivot.quaternion.copy(rot)
    this.ink.material.uniforms.edgeWidth.value=Math.min(2.1,Math.max(.86,a.w*.00385))
    const stemSide=.087*Math.cos(yaw)+.07*Math.sin(yaw)
    const stemDent=fluid.dent*Math.exp(-6*(stemSide-fluid.x)**2)-fluid.tilt*stemSide
    // Mirror the grounded dome deformation. Catching is disabled mid-flight.
    const attach=(x:number,y:number,z:number)=>{
      const cos=Math.cos(yaw),sin=Math.sin(yaw)
      const b=1+this.bulge*.139*Math.exp(-5*(y+.27)**2)
      x*=b;z*=b
      const side=cos*x+sin*z,rise=y+1-.185*bell
      y+=rise*(fluid.tilt*side-fluid.dent*Math.exp(-6*(side-fluid.x)**2))
      return new T.Vector3(sx*(x-shear*(y+1-.185*bell)),sy*y,sx*z)
    }
    const lip=u.lips.value
    let lo=0,hi=.7
    for(let j=0;j<11;j++){
      const mid=(lo+hi)/2
      if(profile(mid*Math.PI)[1]>lip.y)lo=mid
      else hi=mid
    }
    const radius=profile(lo*Math.PI)[0]
    const point=attach(lip.x,lip.y,Math.sqrt(Math.max(0,radius**2-lip.x**2))).applyQuaternion(rot).add(center)
    this.mouth={x:point.x,y:this.cam.top-point.y,visible:Math.abs(yaw)<.56&&pitch<.68&&bell>.97&&point.x>=0&&point.x<this.cam.right&&point.y>0&&point.y<this.cam.top}
    this.crowns.pose(i,t,lean,compression+1-fluid.height,a.w,x=>attach(x,.963-.61*x*x,.025))
    this.leaves.visible=i===0
    this.leaves.pose(sx*.087-shear*sx*(2-.185*bell),sy*(.965-1.815*stemDent),a.w/680,t,lean,compression+.67*(1-fluid.height))
    this.shadow.position.set(a.x+sx*.014,this.cam.top-a.y-air-sx*.018,-500)
    this.shadow.rotation.z=roll
    this.shadow.scale.set(sx*3.12,sx*(.26+3.55*Math.sin(pitch)),1)
    this.shadow.material.uniforms.opacity.value=1-Math.min(1,air/a.w*1.6)
    if((i!==0||this.art.image)&&this.coat.image)this.r.render(this.scene,this.cam)
    else this.r.clear()
  }
}
