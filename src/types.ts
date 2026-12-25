export type Vec=[number,number,number]
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
export type Pt={x:number,y:number}
export type Anchor=Pt & {w:number}
export const between=(a:Pt,b:Pt,t:number)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)})
export const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y)
