import {clamp,type Anchor,type Pt} from './types'

// Each pose has a separate outline and hot spot. The wrist stays clear of the
// point of contact, and the palm sits behind the jelly while it is carried.
// A rolled, stitched cuff. The wrist is the local origin of every pose.
const cuff=(x:number,y:number,angle:number)=>`<g transform="translate(${x} ${y}) rotate(${angle})">
 <path fill="url(#wool)" d="M-19 1L-19 12Q-19 16 -15 16Q0 19 15 16Q19 16 19 12L19 1Z"/>
 <path fill="none" stroke="#a6c78a" stroke-width="1.6" d="M-14 7v5m5-5v6m5-5v5m5-5v5m5-5v5m5-6v5m5-6v4"/>
 <path fill="url(#hem)" d="M-20 -6Q0 -2 20 -6Q24 -6 23 0Q23 5 19 5Q0 9 -19 5Q-24 5 -23 -1Q-23 -6 -20 -6Z"/>
 <path fill="none" stroke="#d9eaac" stroke-width="1.8" d="M-19 -2Q-10 0 3 0"/>
 <circle cx="10" cy="3" r="5" fill="#efb655" stroke-width="2.1"/><path d="M8 2l1.5-1" stroke="#fff2ab" stroke-width="2.3"/>
 </g>`
const poses={
 stroke:`<g transform="rotate(-34 54 50)">
 <path d="M38 82C31 74 23 71 17 61L9 48C4 38 14 34 21 40L29 48L24 21C22 9 35 7 38 18L42 35L41 11C41 1 55 1 55 11L56 34L59 16C61 6 74 9 73 19L70 39L75 29C80 20 91 25 87 36L79 60Q77 70 70 81L69 85L39 85Z"/>
 <path fill="#e8ae78" opacity=".55" stroke="none" d="M29 69Q56 83 72 61L85 32L77 60Q74 73 68 81L39 81Z"/>
 <path fill="none" stroke="#fffef5" stroke-width="4" d="M29 23L31 34M46 11L47 28M64 17L63 24M13 44L18 52"/>
 <path fill="none" stroke="#be8050" stroke-width="2.1" d="M29 48q4 2 5 6m8-19v4m14-5v4m14 1-1 4"/>
 ${cuff(54,80,0)}</g>`,
 press:`<path d="M69 13L90 35Q82 40 79 51Q77 62 69 68Q65 71 60 69Q53 77 46 72Q37 78 31 70L32 61L21 88C16 99 2 93 7 82L21 47Q24 39 32 34L49 24Q61 20 69 13Z"/>
 <path fill="#ebb07d" stroke="none" d="M28 52Q44 61 56 47Q72 43 81 33L86 36Q79 41 77 52L72 62L64 67L52 70L41 73L32 68L31 58L21 87Q18 93 13 91Z" opacity=".58"/>
 <path fill="url(#cream)" d="M33 54L31 63C29 76 43 78 46 66L49 55M46 66C47 77 59 74 61 65L63 56M61 65Q65 73 72 65"/>
 <path fill="url(#cream)" d="M70 51Q62 57 53 54L43 50Q38 48 41 43Q44 38 51 39L59 40"/>
 <path stroke="#fffef3" stroke-width="4" fill="none" d="M12 82L23 55Q27 43 34 39L45 33M35 63l1-5"/>
 ${cuff(78,25,-135)}`,
 palm:`<path fill="url(#cream)" d="M70 79C59 76 48 79 34 71L18 61Q11 56 14 51L8 45Q2 38 8 34Q5 22 15 23C15 14 24 13 30 20L43 32Q48 36 57 36L68 39Q61 31 60 23C59 13 69 12 73 20L82 34C88 42 84 52 93 60L91 69L78 85Z"/>
 <path fill="#e7a36f" stroke="none" opacity=".52" d="M16 52Q36 66 52 67Q69 69 75 60Q67 53 60 52L42 51Q30 50 25 43Q44 49 57 45L77 50Q83 54 90 62L76 81L64 75Q42 75 34 69L18 59Z"/>
 <path stroke="#784b30" fill="none" d="M15 23L32 38Q38 42 45 43M8 34L27 48L38 52M14 51L25 58Q30 61 35 61"/>
 <path stroke="#c17c51" stroke-width="2.1" fill="none" d="M68 39Q75 44 74 52M59 43Q51 47 50 54M44 65Q54 58 65 62"/>
 <path stroke="#fffdf2" stroke-width="3.7" fill="none" d="M21 20L32 30M11 28L22 37M65 21L69 29M42 37Q48 40 57 40"/>
 ${cuff(81,70,-47)}`
}
type Pose=keyof typeof poses
export class Mitten{
 private hand=document.createElement('div')
 private pose?:Pose
 private mirror=false
 constructor(){
  this.hand.id='mitten';this.hand.hidden=true;this.hand.setAttribute('aria-hidden','true')
  document.querySelector('#stage')!.append(this.hand)
 }
 hide(){
   this.hand.hidden=true;document.body.classList.remove('small-hand')
 }
 show(mouse:Pt|null,carry:Anchor|null,pressure:number,palm:boolean,stemX:number){
  if(!mouse&&!carry){this.hide();return}
  document.body.classList.toggle('small-hand',!!mouse)
  const pose=carry||palm?'palm':pressure>0?'press':'stroke'
  if(pose!==this.pose){
   this.mirror=pose==='press'&&mouse!.x>=stemX
   this.pose=pose;this.hand.dataset.pose=pose
   this.hand.innerHTML=`<svg viewBox="0 0 112 104" xmlns="http://www.w3.org/2000/svg"><defs>
   <linearGradient id="cream" x2=".35" y2="1"><stop stop-color="#fffef4"/><stop offset=".55" stop-color="#ffefcc"/><stop offset="1" stop-color="#f7c693"/></linearGradient>
   <linearGradient id="wool"><stop stop-color="#70a866"/><stop offset="1" stop-color="#39734e"/></linearGradient>
   <linearGradient id="hem" x2="0" y2="1"><stop stop-color="#a5c986"/><stop offset="1" stop-color="#5b924e"/></linearGradient></defs>
   <g fill="url(#cream)" stroke="#563826" stroke-linecap="round" stroke-linejoin="round">${poses[pose]}</g></svg>`
  }
  const p=carry||mouse!,scale=carry?clamp(carry.w*1.42,138,535)/112:clamp(innerWidth*.052,66,89)*(pose==='press'?1.2:1)/112
  const [x,y]=pose==='palm'?carry?[56,46]:[51,46]:pose==='press'?[14,92]:[25,16]
  this.hand.style.width=scale*112+'px'
  this.hand.style.height=scale*104+'px'
  this.hand.style.transformOrigin=x*scale+'px '+y*scale+'px'
  const tilt=pose==='press'?(-20+pressure*7):0
  this.hand.style.transform='translate3d('+(p.x-x*scale)+'px,'+(p.y-y*scale)+'px,0) scaleX('+(this.mirror?-1:1)+') rotate('+tilt+'deg)'
  this.hand.classList.toggle('under',!!carry)
  this.hand.hidden=false
 }
}
