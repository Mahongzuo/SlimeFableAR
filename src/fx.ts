import type {Anchor} from './types'
export function effects(c:CanvasRenderingContext2D,w:number,h:number,t:number,a:Anchor,joy:number,head:boolean){
  c.clearRect(0,0,w,h)
  c.globalAlpha=1
  if(joy<1.1||head)for(let i=0;i<4;i++){
    const age=(head?t%1.38:joy)-i*.15
    if(age<0||age>1)continue
    const scale=Math.sin(Math.PI*age)*a.w*.037
    c.save();c.translate(a.x+a.w*(.42+i*.038)*(i%2?1:-1),a.y-a.w*(.41+.45*age))
    c.scale(scale,scale)
    c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-2,-.32,-.68,-1.65,0,-.59);c.bezierCurveTo(.68,-1.65,2,-.32,0,1)
    c.fillStyle=i<2?'#ff96be':'#ffe4a1';c.fill();c.restore()
  }
}
