import {paper} from './crowns'
import type {Kind} from './companions'
import type {Food} from './cutout'
export const snacks:[string,Kind,string,string,string,string][]=[
 ['苹果','fruit','#ff8966','#dd3434','M50 31C19 15 6 49 25 80Q35 96 50 88C84 105 105 7 50 31Z','<path d="M50 36Q53 21 43 12" fill="none"/><path d="M51 26Q53 7 77 10Q68 29 51 26" fill="#9ec451"/><path d="M28 50Q29 43 35 41" stroke="#ffdabe" stroke-width="7"/><circle cx="68" cy="70" r="2" fill="#ffda7d" stroke="none"/>'],
 ['香蕉','fruit','#fff59b','#f8b723','M13 66Q60 79 72 25L70 14L79 12L81 23Q96 71 42 86Q19 89 13 66Z','<path d="M19 72Q65 80 76 37" stroke="#fff9bc" fill="none"/><path d="M11 66L15 72M71 15L78 13" stroke-width="7"/>'],
 ['草莓','fruit','#ff847c','#dc274c','M50 24Q106 25 60 84Q50 96 40 85Q-6 24 50 24Z','<path d="M47 24L39 10L53 19L67 13L62 23L79 29L59 33L50 44L46 32L22 35Q31 22 47 24" fill="#8fc856"/><path d="M33 46l1 2m14 8 1 2m15-14-1 2M40 67l1 2m16 2-1 2" stroke="#fff39a" stroke-width="5"/>'],
 ['曲奇','sweet','#ffe399','#d98a48','M83 38C102 79 46 108 20 75C-12 28 64-15 83 38Z','<path fill="#79442a" d="M28 35L39 30L42 41L33 45ZM57 26L67 30L61 37L55 34ZM45 53L53 47L59 60L48 62ZM67 67L75 55L77 67ZM27 62L35 58L37 69Z"/><path d="M20 50Q24 25 46 22" fill="none" stroke="#ffefbb"/>'],
 ['牛奶','drink','#fffef2','#b5def5','M28 87L27 34L39 19V10H61V19L74 34V87Z','<path d="M27 52H74V77H28Z" fill="#67b0e3"/><path d="M42 64Q44 54 51 62Q58 55 60 65L51 73Z" fill="#fff" stroke="none"/><path d="M28 34H73L60 19H39ZM60 19L56 34V52" fill="none"/>'],
 ['小蛋糕','sweet','#ffefdc','#fcb499','M17 53L59 29L84 50V81L17 86Z','<path d="M18 68L84 63" stroke="#df655a" stroke-width="6"/><path d="M14 53L60 28L86 47Q84 65 73 56Q63 68 53 56Q45 66 34 58Q17 69 14 53" fill="#fff4e2"/><path d="M53 42C31 39 53-6 65 28Q68 41 53 42" fill="#fa655a"/>']
]
export function snackSvg(i:number){
 const [, ,a,b,d,extra]=snacks[i]
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="152" height="152"><defs><linearGradient id="icing${i}" x2="40%" y2="100%"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><g stroke="#693f27" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.5"><path fill="url(#icing${i})" d="${d}"/>${extra}</g></svg>`
}
export function makeSnacks():Food[]{
 return snacks.map(([label,kind],i)=>{
  const img=new Image(),image=paper(152)
  img.onload=()=>image.getContext('2d')!.drawImage(img,0,0)
  img.src='data:image/svg+xml,'+encodeURIComponent(snackSvg(i))
  return {image,label,kind,source:'tray'}
 })
}