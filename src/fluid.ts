import {clamp} from './types'

// Compact version of SlimeFable's density projection, anchored shape and XSPH.
// Particle coordinates are in lattice spacings. The painted skin follows the
// solved cloud's moments; no per-frame surface remeshing or texture re-bake.
const H=2.05,H2=H*H,poly=315/(64*Math.PI*H**9),spiky=-45/(Math.PI*H**6)
const kernel=(d:number)=>d>=H2?0:poly*(H2-d)**3
let rho=0
for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=2;z++)rho+=kernel(x*x+y*y+z*z)
const corr=kernel(.04*H2)
const lattice:number[]=[]
for(let y=0;y<=3;y++)for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++){
 if(x*x+z*z+y*y*.90<11.7)lattice.push(x,y,z)
}
const count=lattice.length/3
const f=()=>new Float32Array(lattice.length)
export class Fluid {
 readonly count=count
 private p=new Float32Array(lattice)
 private v=f(); private old=f();private delta=f()
 private lambda=new Float32Array(count)
 private pairs=new Uint16Array(count*count)
 private clock=0;private awake=0
 height=1;radius=1;dent=0;x=0;tilt=0
 reset(){
  this.p.set(lattice);this.v.fill(0);this.height=this.radius=1
  this.rebound=this.clock=this.awake=this.x=this.dent=this.tilt=0
 }
 // Transfer support impulses to the particle lattice. Higher layers
 // travel farther than the base and the skirt expands on compression.
 private rebound=0
 kick(impulse:number){
  if(Math.abs(impulse)<.025)return
  this.rebound=1.05;this.awake=1.32
  for(let i=0;i<this.v.length;i+=3){
   this.v[i+1]-=lattice[i+1]*impulse
   this.v[i]+=lattice[i]*impulse*.58
   this.v[i+2]+=lattice[i+2]*impulse*.58
  }
 }
 update(dt:number,pressure:number,x:number){
  if(pressure>0)this.awake=1.25
  else if(this.awake<=0)return
  else if((this.awake-=dt)<=0){this.reset();return}
  this.clock+=Math.min(dt,.0667)
  while(this.clock>=1/60){this.step(pressure,x);this.clock-=1/60}
 }
 private step(force:number,x:number){
  const {p,old,v,delta,lambda,pairs}=this,dt=1/60
  const spring=clamp(this.rebound*3,0,1)*(1-Math.min(1,force*4))
  this.rebound=Math.max(0,this.rebound-dt)
  old.set(p)
  if(force>0)this.x+=(x-this.x)*.32
  const radial=1/Math.sqrt(1-force*.51)
  for(let i=0;i<p.length;i+=3){
   const under=Math.exp(-((lattice[i]/3.3-this.x)**2)*5)
   const scale=1-force*(.49+.23*under)
   for(let k=i;k<i+3;k++){
    const goal=lattice[k]*(k===i+1?scale:radial)
    v[k]+=((360-80*spring)*(goal-p[k])-(15-7.8*spring)*v[k])*dt
    p[k]+=v[k]*dt
   }
   p[i+1]=Math.max(0,p[i+1])
  }
  let end=0
  for(let i=0;i<p.length;i+=3)for(let j=i+3;j<p.length;j+=3){
   if((p[i]-p[j])**2+(p[i+1]-p[j+1])**2+(p[i+2]-p[j+2])**2<H2){
    pairs[end++]=i;pairs[end++]=j
   }
  }
  for(let iteration=0;iteration<2;iteration++){
   delta.fill(0);lambda.fill(kernel(0))
   const sums=this.sums;sums.fill(0)
   for(let q=0;q<end;q+=2){
    const i=pairs[q],j=pairs[q+1],r2=(p[i]-p[j])**2+(p[i+1]-p[j+1])**2+(p[i+2]-p[j+2])**2
    if(r2<1e-8||r2>=H2)continue
    const density=kernel(r2),r=Math.sqrt(r2),g=spiky*(H-r)**2/(r*rho)
    lambda[i/3]+=density;lambda[j/3]+=density
    sums[i/3]+=g*g*r2;sums[j/3]+=g*g*r2
    for(let k=0;k<3;k++){
     const d=(p[i+k]-p[j+k])*g
     delta[i+k]+=d;delta[j+k]-=d
    }
   }
   for(let i=0;i<count;i++){
    const d=3*i
    const sum=sums[i]+delta[d]**2+delta[d+1]**2+delta[d+2]**2
    lambda[i]=-clamp((lambda[i]/rho-1)/(sum+.001),0,.18)
   }
   delta.fill(0)
   for(let q=0;q<end;q+=2){
    const i=pairs[q],j=pairs[q+1],r2=(p[i]-p[j])**2+(p[i+1]-p[j+1])**2+(p[i+2]-p[j+2])**2
    if(r2<1e-8||r2>=H2)continue
    const r=Math.sqrt(r2)
    const g=spiky*(H-r)**2/(rho*r)*(lambda[i/3]+lambda[j/3]-.002*(kernel(r2)/corr)**4)
    for(let k=0;k<3;k++){
     const d=(p[i+k]-p[j+k])*g
     delta[i+k]+=d;delta[j+k]-=d
    }
   }
   for(let i=0;i<p.length;i+=3){
    for(let k=i;k<i+3;k++)p[k]+=clamp(delta[k],-.10,.10)
    p[i+1]=Math.max(0,p[i+1])
   }
  }
  for(let i=0;i<p.length;i++)v[i]=clamp((p[i]-old[i])*60,-16-12*spring,16+12*spring)
  delta.fill(0)
  for(let q=0;q<end;q+=2){
   const i=pairs[q],j=pairs[q+1]
   const w=.22*kernel((p[i]-p[j])**2+(p[i+1]-p[j+1])**2+(p[i+2]-p[j+2])**2)/rho
   for(let k=0;k<3;k++){
    const d=(v[j+k]-v[i+k])*w
    delta[i+k]+=d;delta[j+k]-=d
   }
  }
  let rr=0,r0=0,h=0,h0=0,tilt=0,near=0,den=0
  for(let i=0;i<p.length;i+=3){
   const x=lattice[i],y=lattice[i+1],z=lattice[i+2]
   for(let k=i;k<i+3;k++)v[k]+=delta[k]
   r0+=x*x+z*z;rr+=p[i]**2+p[i+2]**2
   h0+=y*y;h+=p[i+1]*y
   tilt+=x*(p[i+1]-y)*y
   const w=Math.exp(-((x/3.3-this.x)**2)*6)
   near+=w*p[i+1]*y;den+=w*y*y
  }
  this.height=clamp(h/h0,.36,1.19+.13*spring)
  this.radius=clamp(Math.sqrt(rr/r0),.89-.07*spring,1.51)
  this.tilt=clamp(tilt/h0,-.16,.16)
  this.dent=clamp((h/h0-near/den)*1.8+(1-this.height)*.15,0,.21)
 }
 private sums=new Float32Array(count)
}
