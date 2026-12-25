// All frame buffers remain in this local worker. The initial image is kept for
// re-localisation, and a rolling view extends the range of the original frame.
importScripts('./opencv.js')
const eye=[1,0,0,0,1,0,0,0,1]
let root,last,base,frame=0,miss=0
function mul(a,b){
 const p=[]
 for(let i=0;i<9;i+=3)for(let j=0;j<3;j++)p.push(a[i]*b[j]+a[i+1]*b[j+3]+a[i+2]*b[j+6])
 // Normalise at the actual anchor. The image origin may cross the horizon.
 const z=p[6]*base.x+p[7]*base.y+p[8]
 return p.map(n=>n/z)
}
function at(m,x,y){
 const k=m[6]*x+m[7]*y+m[8]
 return [(m[0]*x+m[1]*y+m[2])/k,(m[3]*x+m[4]*y+m[5])/k]
}
function blocked(hands,x,y){
 for(const hand of hands){
  if((x-hand.x)**2+(y-hand.y)**2<hand.r**2||(x-hand.tx)**2+(y-hand.ty)**2<(hand.r*.55)**2)return true
 }
 return false
}
function seed(gray,M,hand){
 const [x,y]=at(M,base.x,base.y)
 const w=gray.cols,h=gray.rows
 const points=new cv.Mat(),mask=new cv.Mat(h,w,cv.CV_8UC1)
 try{
  // A high-contrast wall may supply every corner in a global top-N list.
  // Reserve an independent budget for the actual footprint and foreground.
  const data=mask.data,span=Math.min(w,h)
  const r=Math.min(span*.39,Math.max(span*.19,base.w*.91))
  const rx=Math.min(w*.45,r*1.65),ry=Math.min(h*.38,r*1.14)
  const top=base.tableTop==null?0:at(M,base.x,base.tableTop)[1]
  const keep=[],pixels=gray.data
  let local=0
  for(const inner of [true,false]){
   data.fill(0)
   for(let j=Math.max(0,Math.floor(y-ry));j<Math.min(h,y+ry);j++){
    if(j<Math.min(y-r*.25,top+3))continue
    for(let i=Math.max(0,Math.floor(x-rx));i<Math.min(w,x+rx);i++){
     const close=Math.abs(i-x)<r&&j>y-r*.29&&j<y+r*.72
     if(close===inner&&!blocked(hand,i,j))data[j*w+i]=255
    }
   }
   cv.goodFeaturesToTrack(gray,points,inner?116:64,.004,5,mask,5,false,.04)
   const xy=points.data32F
   for(let n=0;n<points.rows;n++){
    const u=xy[n*2],v=xy[n*2+1]
    if(u<3||v<3||u>w-4||v>h-4)continue
    let lo=255,hi=0
    for(let j=v-3;j<=v+3;j++)for(let i=u-3;i<=u+3;i++){
     const level=pixels[j*w+i];lo=Math.min(lo,level);hi=Math.max(hi,level)
    }
    if(hi-lo>=11)keep.push(u,v)
   }
   if(inner)local=keep.length/2
  }
  return {gray,M,local,points:keep.length?cv.matFromArray(keep.length/2,1,cv.CV_32FC2,keep):new cv.Mat(),count:keep.length/2}
 }finally{points.delete();mask.delete()}
}
let orb,matcher
const views=[]
function drop(ref){if(ref){ref.gray.delete();ref.points.delete();ref.features?.desc.delete()}}
function reset(){
 if(!views.includes(last))drop(last)
 for(const ref of views)drop(ref)
 views.length=0;last=root=null;frame=miss=0
}
// Store a small set of fixed views of the same physical patch. All matrices
// still map from the first tap. Never seed a new origin after losing sight.
function inverse(m){
 const [a,b,c,d,e,f,g,h,i]=m
 return [e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d]
}
function distance(A,B){
 const r=base.w*.42
 const origin=at(A,base.x,base.y),other=at(B,base.x,base.y)
 let diff=0
 for(const [dx,dy] of [[r,0],[0,r],[-r,0],[0,-r]]){
   const a=at(A,base.x+dx,base.y+dy),b=at(B,base.x+dx,base.y+dy)
   diff+=Math.hypot(a[0]-origin[0]-b[0]+other[0],a[1]-origin[1]-b[1]+other[1])
 }
 return diff/(4*r)+Math.hypot(origin[0]-other[0],origin[1]-other[1])/(r*8)
}
function features(gray){
 if(!orb){
  orb=new cv.ORB();orb.setMaxFeatures(1000);orb.setFastThreshold(9)
  matcher=new cv.BFMatcher(cv.NORM_HAMMING,false)
 }
 const desc=new cv.Mat(),keys=new cv.KeyPointVector(),empty=new cv.Mat()
 try{
   orb.detectAndCompute(gray,empty,keys,desc)
   const xy=[]
   for(let i=0;i<keys.size();i++)xy.push(keys.get(i).pt)
   return {xy,desc}
 }finally{keys.delete();empty.delete()}
}
// Descriptor matches propose a remote patch. Accept it only after matching
// the saved footprint again with subpixel, bidirectional optical flow.
// Check appearance across the whole contact area, not just the corners
// in a small RANSAC consensus (repeating flowers, keys, floor tiles).
function agrees(ref,gray,M){
 const warp=mul(M,inverse(ref.M))
 const [u,v]=at(ref.M,base.x,base.y)
 const r=Math.min(base.w*.86,gray.rows*.36)
 const w=gray.cols,h=gray.rows,A=ref.gray.data,B=gray.data
 let n=0,a=0,b=0,aa=0,bb=0,ab=0
 for(let y=Math.max(0,Math.round(v-r*.28));y<Math.min(h,v+r*.66);y+=3){
  for(let x=Math.max(0,Math.round(u-r));x<Math.min(w,u+r);x+=3){
   const [px,py]=at(warp,x,y),i=Math.round(px),j=Math.round(py)
   if(i<0||j<0||i>=w||j>=h)continue
   const p=A[y*w+x],q=B[j*w+i]
   a+=p;b+=q;aa+=p*p;bb+=q*q;ab+=p*q;n++
  }
 }
 const den=Math.sqrt((aa*n-a*a)*(bb*n-b*b))
 return n>120&&den>0&&(ab*n-a*b)/den>.63
}
function relocate(gray,hand){
 const scene=features(gray)
 try{
  if(scene.xy.length<12)return
  for(const ref of views){
   const {xy,desc}=ref.features
   if(xy.length<12)continue
   const pairs=new cv.DMatchVectorVector(),from=[],to=[],used=new Set()
   const [x,y]=at(ref.M,base.x,base.y)
   try{
    matcher.knnMatch(desc,scene.desc,pairs,2)
    for(let i=0;i<pairs.size();i++){
     const list=pairs.get(i)
     try{
      if(list.size()<2)continue
      const m=list.get(0)
      if(m.distance>57||m.distance>=.76*list.get(1).distance||used.has(m.trainIdx))continue
      const a=xy[m.queryIdx],b=scene.xy[m.trainIdx]
      if(Math.hypot(a.x-x,a.y-y)>base.w*1.35||a.y<y-base.w*.39||blocked(hand,b.x,b.y))continue
      used.add(m.trainIdx)
      from.push(a.x,a.y);to.push(b.x,b.y)
     }finally{list.delete()}
    }
   }finally{pairs.delete()}
   const n=from.length/2
   if(n<10)continue
   const a=cv.matFromArray(n,1,cv.CV_32FC2,from),b=cv.matFromArray(n,1,cv.CV_32FC2,to),mask=new cv.Mat()
   const result=cv.findHomography(a,b,cv.RANSAC,2.6,mask)
   try{
    if(result.empty()||cv.countNonZero(mask)<Math.max(9,n*.42))continue
    const H=Array.from(result.data64F)
    const fit=track(ref,gray,hand,true,H)
    if(fit&&fit.count>=Math.max(12,ref.count*.31)&&agrees(ref,gray,fit.M))return fit
   }finally{result.delete();a.delete();b.delete();mask.delete()}
  }
 }finally{scene.desc.delete()}
}
function save(ref){
 ref.features=features(ref.gray)
 views.push(ref)
 if(views.length>12)drop(views.splice(1,1)[0])
}
function track(src,gray,hand,origin,prior=null){
 if(src.count<7)return
 const cleanup=[]
 const own=m=>(cleanup.push(m),m)
 const mat=()=>own(new cv.Mat())
 try{
  const out=mat(),valid=mat(),err=mat(),back=mat(),backOK=mat(),backErr=mat()
  const win=new cv.Size(21,21)
  // Undo predicted perspective before matching the first view again.
  // This keeps the reference useful when a camera circles the anchor.
  let current=gray
  if(prior){
   current=mat()
   const transform=own(cv.matFromArray(3,3,cv.CV_64F,prior))
   cv.warpPerspective(gray,current,transform,new cv.Size(gray.cols,gray.rows),cv.INTER_LINEAR|cv.WARP_INVERSE_MAP)
  }
  const levels=prior?1:3
  cv.calcOpticalFlowPyrLK(src.gray,current,src.points,out,valid,err,win,levels)
  cv.calcOpticalFlowPyrLK(current,src.gray,out,back,backOK,backErr,win,levels)
  const a=src.points.data32F,b=out.data32F,c=back.data32F
  const from=[],to=[]
  let local=0
  for(let i=0;i<src.count;i++){
   const j=i*2,[x,y]=prior?at(prior,b[j],b[j+1]):[b[j],b[j+1]]
   if(!valid.data[i]||!backOK.data[i]||err.data32F[i]>25||Math.hypot(a[j]-c[j],a[j+1]-c[j+1])>1.55)continue
   if(x<2||y<2||x>gray.cols-2||y>gray.rows-2||blocked(hand,x,y))continue
   if(i<src.local)local++
   from.push(a[j],a[j+1]);to.push(x,y)
  }
  let n=from.length/2
  if(n<7)return
  const mask=mat()
  const fit=(size,threshold)=>{
   const list=xs=>own(cv.matFromArray(size,1,cv.CV_32FC2,xs.slice(0,size*2)))
   const result=own(cv.findHomography(list(from),list(to),cv.RANSAC,threshold,mask))
   return result.empty()?null:Array.from(result.data64F)
  }
  // Estimate locally first. Only expand with points agreeing with that
  // surface; other depth layers must not outvote it during camera travel.
  if(local>=10){
   const model=fit(local,1.65)
   if(!model)return
   let votes=0,k=local
   for(let i=0;i<local;i++)votes+=mask.data[i]?1:0
   if(votes<Math.max(8,local*.55))return
   for(let i=local;i<n;i++){
    const [px,py]=at(model,from[2*i],from[2*i+1])
    if(Math.hypot(px-to[2*i],py-to[2*i+1])>2)continue
    for(const a of [from,to]){a[2*k]=a[2*i];a[2*k+1]=a[2*i+1]}
    k++
   }
   n=k
  }else if(local<4&&src.local>=12)return
  const h=fit(n,1.8)
  if(!h)return
  let count=0,minX=Infinity,maxX=0,minY=Infinity,maxY=0
  for(let i=0;i<n;i++)if(mask.data[i]){
   count++
   minX=Math.min(minX,to[2*i]);maxX=Math.max(maxX,to[2*i])
   minY=Math.min(minY,to[2*i+1]);maxY=Math.max(maxY,to[2*i+1])
  }
  if(count<Math.max(7,n*.47)||maxX-minX<26||maxY-minY<19)return
  if(origin&&count<Math.max(8,src.count*.23))return
  const M=mul(h,src.M)
  const [x,y]=at(M,base.x,base.y),[xx,xy]=at(M,base.x+10,base.y),[yx,yy]=at(M,base.x,base.y+10)
  const det=((xx-x)*(yy-y)-(xy-y)*(yx-x))*.01
  if(!Number.isFinite(det)||det<.045||det>18||Math.hypot(M[6],M[7])*base.w>1.85)return
  // A singular fit can preserve the pixel yet invent a huge camera
  // rotation or zoom. Enforce a plausible planar camera basis.
  const f=Math.max(gray.cols,gray.rows)*.90,cx=gray.cols/2,cy=gray.rows/2
  const X=M[0]-cx*M[6],Y=M[3]-cy*M[6],Z=f*M[6]
  const scale=Math.hypot(X,Y,Z)
  if(scale<.26||scale>3.6||scale>Math.sqrt(det)*1.95)return
  if(!miss&&src===last){
   const m=src.M,prev=Math.hypot(m[0]-cx*m[6],m[3]-cy*m[6],f*m[6])
   if(scale/prev>1.3||scale/prev<.76)return
  }
  if(x<-.1*gray.cols||x>1.1*gray.cols||y<-.1*gray.rows||y>1.1*gray.rows)return
  if(x<minX-95||x>maxX+95||y<minY-80||y>maxY+80)return
  return {M,count}
 }finally{for(const m of cleanup)m.delete()}
}
function handle({w,h,bytes,hand,anchor}){
 const rgba=cv.matFromImageData({width:w,height:h,data:bytes}),gray=new cv.Mat()
 let kept=false
 try{
  cv.cvtColor(rgba,gray,cv.COLOR_RGBA2GRAY)
  if(anchor){
   const old=base;base=anchor
   const first=seed(gray,eye,hand)
   if(first.count<12||first.local<8){
    first.points.delete();base=old
    return {state:'weak',count:first.count}
   }
   reset();save(first);root=last=first;kept=true
   return {state:'tracking',M:eye,count:first.count}
  }
  if(!root)return {state:'idle'}
  frame++
  let fit
  if(miss){
   // A missing point stays missing until an actual saved view is recognised.
   if(miss%3===1)fit=relocate(gray,hand)
   if(!fit&&miss%3===2){
    const same=track(root,gray,hand,true)
    if(same&&same.count>root.count*.56&&agrees(root,gray,same.M))fit=same
   }
  }else fit=track(last,gray,hand,last===root)
  if(!fit){miss++;return {state:'lost',count:0}}
  const recovered=miss>0
  miss=0
  const ref=views.reduce((best,v)=>distance(v.M,fit.M)<distance(best.M,fit.M)?v:best)
  const delta=distance(ref.M,fit.M)
  if(!recovered&&last!==root&&frame%3===0){
   const relative=mul(fit.M,inverse(ref.M))
   const refined=track(ref,gray,hand,true,relative)
   if(refined){
    const [x,y]=at(fit.M,base.x,base.y),[u,v]=at(refined.M,base.x,base.y)
    if(Math.hypot(x-u,y-v)<11)fit=refined
   }
  }
  const next=seed(gray,fit.M,hand)
  if(next.count>=8&&next.local>=5){
   if(!views.includes(last))drop(last)
   last=next;kept=true
   const [x,y]=at(fit.M,base.x,base.y)
   if(delta>.33&&!hand.length&&fit.count>=36&&next.local>=25&&x>45&&y>45&&x<w-45&&y<h-45)save(next)
  }else next.points.delete()
  return {state:'tracking',...fit,recovered,views:views.length}
 }finally{rgba.delete();if(!kept)gray.delete()}
}
function start(){
 self.onmessage=({data})=>{
  const {id}=data
  try{postMessage({id,...handle(data)})}
  catch(e){postMessage({id,state:'error',message:String(e)})}
 }
 postMessage({ready:true})
}
if(cv.Mat)start()
else cv.then(api=>{self.cv=api;start()})