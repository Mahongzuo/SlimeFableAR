// One small, local crop per request. Keep only the component nearest the seed.
importScripts('./opencv.js')
function cut({image,x,y,margin}){
 const w=image.width,h=image.height,n=w*h,owned=[]
 const keep=m=>(owned.push(m),m)
 try{
  const rgba=keep(cv.matFromImageData(image)),rgb=keep(new cv.Mat()),mask=keep(new cv.Mat(h,w,cv.CV_8UC1))
  cv.cvtColor(rgba,rgb,cv.COLOR_RGBA2RGB)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const boundary=Math.min(i/w,j/h,(w-1-i)/w,(h-1-j)/h)
   mask.data[j*w+i]=boundary<margin?0:Math.hypot(i-x,j-y)<3?1:boundary<margin+.09?2:3
  }
  cv.grabCut(rgb,mask,new cv.Rect(0,0,w,h),keep(new cv.Mat()),keep(new cv.Mat()),3,cv.GC_INIT_WITH_MASK)
  const bits=mask.data
  const queue=new Int32Array(n)
  let best=0,chunk
  for(let seed=0;seed<n;seed++){
   if(!(bits[seed]&1))continue
   bits[seed]=0;queue[0]=seed
   let count=1,near=Infinity
   for(let k=0;k<count;k++){
    const p=queue[k],dx=p%w-x,dy=Math.floor(p/w)-y
    near=Math.min(near,dx*dx+dy*dy)
    for(const a of [p-1,p+1,p-w,p+w])if(bits[a]&1){bits[a]=0;queue[count++]=a}
   }
   const score=count/(1+near)
   if(score>best&&near<64){best=score;chunk=queue.slice(0,count)}
  }
  if(!chunk||chunk.length<n*.032||chunk.length>n*.95*(1-2*margin)**2)return null
  const alpha=new Uint8ClampedArray(n)
  for(const p of chunk)alpha[p]=255
  for(let j=0;j<n;j++)image.data[j*4+3]=(4*alpha[j]+(alpha[j-1]||0)+(alpha[j+1]||0)+(alpha[j-w]||0)+(alpha[j+w]||0))/8
  return image
 }finally{for(const mat of owned)mat.delete()}
}
function start(){
 self.onmessage=e=>{
  let image=null
  try{image=cut(e.data)}catch{}
  postMessage({image,id:e.data.id})
 }
 postMessage({ready:true})
}
if(cv.Mat)start()
else cv.then(api=>{self.cv=api;start()})
