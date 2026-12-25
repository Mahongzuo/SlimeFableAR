// Keep the displayed image and the measurement from it together. The
// asynchronous plane worker needs two buffers, synchronous inference one.
export class FrameBuffer {
  image=document.createElement('canvas')
  private context=this.image.getContext('2d',{alpha:false})!
  capture(video:HTMLVideoElement){
    const scale=Math.min(1,1440/Math.max(video.videoWidth,video.videoHeight))
    const w=Math.round(video.videoWidth*scale),h=Math.round(video.videoHeight*scale)
    if(this.image.width!==w||this.image.height!==h){
      this.image.width=w;this.image.height=h
    }
    this.context.drawImage(video,0,0,w,h)
    return this.image
  }
  clear(){this.image.remove();this.image.width=0}
}
