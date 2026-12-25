import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initial,interact,habit,decode,fresh,Journal,ids,today} from '../src/companions'
import {embed,extract} from '../src/archive'
test('six independent pets, natural days, no absence penalty, daily limits',()=>{
 const d=initial(),p=d.pets[0],day='2026-10-01'
 for(let i=0;i<9;i++)for(const a of ['stroke','lift','eat'] as const)interact(p,a,'fruit',day)
 assert.equal(p.hearts,6);assert.equal(p.days,1);assert.equal(p.count,9)
 assert.equal(p.growth,3);assert.equal(p.favorite,'fruit')
 assert.deepEqual(d.pets.slice(1),initial().pets.slice(1))
 assert.deepEqual(decode(JSON.stringify(d)),d)
 const unlocks:number[]=[]
 for(let i=0;i<24;i++){
  const date=today(new Date(2027,3,i+1))
  for(const a of ['lift','stroke','eat','eat','eat'] as const)if(interact(p,a,'unknown',date))unlocks.push(Math.floor(p.hearts/20))
 }
 assert.deepEqual(unlocks,[1,2,3,4,5]);assert.equal(p.hearts,100);assert.equal(p.growth,30)
 assert.equal(p.days,25);assert.equal(p.history.length,20);assert.equal(p.menu.length,20)
 assert.equal(p.favorite,'unknown');assert.equal(habit(p),'eat')
})
test('history threshold and preference ties',()=>{
 const p=fresh('STONE')
 for(let j=0;j<3;j++)interact(p,'eat','fruit')
 for(let j=0;j<3;j++)interact(p,'eat','sweet')
 assert.equal(p.favorite,'fruit');assert.equal(habit(p),undefined)
 for(let j=0;j<4;j++)interact(p,'lift')
 assert.equal(habit(p),'eat')
 interact(p,'eat','sweet');assert.equal(p.favorite,'sweet')
})
test('invalid backups rejected before applying data',()=>{
 const d=initial(),raw=(patch:object)=>JSON.stringify({...d,...patch})
 for(const val of [{version:0},{version:2},{active:'bad'},{pets:[]},{pets:ids.map(()=>d.pets[1])}])assert.throws(()=>decode(raw(val)))
 for(const val of [{hearts:-1},{growth:31},{birth:'2026-02-31'},{name:'  '},{history:['bogus']},{photo:'no'},{day:33},{menu:['foo']}])
  assert.throws(()=>decode(raw({pets:[{...d.pets[0],...val},...d.pets.slice(1)]})))
})
test('transferable PNG replaces only one record, display PNG cannot import',async()=>{
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
 const p=fresh('FIRE');p.name='火火'
 const file=new Uint8Array(await embed(bytes,p).arrayBuffer())
 const journal=new Journal()
 journal.restore(extract(file));assert.deepEqual(journal.data.pets[1],p)
 assert.deepEqual(journal.data.pets[0],fresh('WIND'))
 assert.equal(journal.temporary,true)
 assert.throws(()=>extract(bytes))
 file[106]^=1;assert.throws(()=>extract(file))
})