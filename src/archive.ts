import {decode,initial,type RecordPet} from './companions'
// Private ancillary PNG chunk. A display-only PNG has no slMe chunk.
const encoder=new TextEncoder()
function checksum(data:Uint8Array){
 let crc=0xffffffff
 for(const x of data){
  crc^=x
  for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
 }
 return (crc^0xffffffff)>>>0
}
export function embed(bytes:Uint8Array,pet:RecordPet){
 const payload=encoder.encode(JSON.stringify({...initial(),active:pet.id,pets:[pet]}))
 const block=new Uint8Array(12+payload.length),view=new DataView(block.buffer)
 view.setUint32(0,payload.length);block.set(encoder.encode('slMe'),4);block.set(payload,8)
 view.setUint32(8+payload.length,checksum(block.subarray(4,-4)))
 return new Blob([bytes.slice(0,-12),block,bytes.slice(-12)],{type:'image/png'})
}
export function extract(bytes:Uint8Array){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const error=Error('未找到完整进度，请选择可导入的 PNG 原图或 JSON 备份。')
 if(bytes.length<32||d.getUint32(0)!==0x89504e47||d.getUint32(4)!==0x0d0a1a0a)throw error
 let record
 for(let p=8;p+12<=bytes.length;){
  const length=d.getUint32(p),end=p+length+8,type=d.getUint32(p+4)
  if(end+4>bytes.length||checksum(bytes.subarray(p+4,end))!==d.getUint32(end))throw error
  if(type===0x736c4d65){
   if(record||length>65000)throw error
   record=decode(new TextDecoder().decode(bytes.subarray(p+8,end)),true)
  }
  if(type===0x49454e44&&record&&length===0&&end+4===bytes.length)return record
  p=end+4
 }
 throw error
}
export async function importFile(f:File){
 const png=/\.png$/i.test(f.name)
 if(!f.size||f.size>(png?5000000:65000))throw Error('文件为空或过大，请选择原图或备份。')
 return png?extract(new Uint8Array(await f.arrayBuffer())):decode(await f.text())
}
export function download(file:Blob,name:string){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file);a.download=name
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}