import {validate} from './simulator.mjs'
import {create} from './paper.mjs'
export const limit=32_000_000
const schemas={
  research:[1,'profiles','runs','exposure'],guided:[3,'versions','attempts','reports','searches','outcomes','health'],
  experiments:[1,'log'],paper:[1,'accounts','events']
}
export const keys=['tradelab.settings.v2','tradelab.market.v4','tradelab.zone','tradelab.depth','tradelab.tape.v1','guide.mode','guide.challenge','guide.draft','guide.search']
function check(condition){if(!condition)throw Error('Invalid or incompatible backup. Use an original export from this version.')}
function inspect(v,depth=0){
  check(depth<50)
  if(typeof v==='number')check(Number.isFinite(v))
  if(v&&typeof v==='object')for(const k of Object.keys(v)){
    check(!['__proto__','constructor','prototype'].includes(k))
    inspect(v[k],depth+1)
  }
}
const exact=(v,list)=>check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===list.length&&list.every(k=>Object.hasOwn(v,k)))
export function verify(data){
  inspect(data)
  exact(data,['format','build','settings','records'])
  check(data.format===1&&['0.11.0-beta','1.0.0-beta.1'].includes(data.build))
  exact(data.records,Object.keys(schemas))
  check(data.settings&&!Array.isArray(data.settings)&&typeof data.settings==='object')
  for(const [k,v] of Object.entries(data.settings)){
    check(keys.includes(k)&&typeof v==='string'&&v.length<250000)
    if(k==='tradelab.zone')check(['America/Toronto','America/Chicago','America/New_York','Asia/Manila','UTC',''].includes(v))
    else{
      const item=JSON.parse(v)
      inspect(item)
      if(k==='guide.mode')check(['simple','advanced'].includes(item))
      else if(k==='tradelab.depth')check(Number.isInteger(item)&&item>0)
      else{
        check(item&&typeof item==='object'&&!Array.isArray(item))
        if(k.startsWith('guide.'))check(Object.values(item).every(x=>typeof x==='string'))
        if(k==='tradelab.settings.v2')check(item.version===2&&!!item.settings)
      }
    }
  }
  for(const [name,[, ...tables]] of Object.entries(schemas)){
    exact(data.records[name],tables)
    for(const table of tables){
      const rows=data.records[name][table],seen=new Set()
      check(Array.isArray(rows))
      for(const r of rows){
        check(typeof r?.id==='string'&&r.id.length>0&&r.id.length<2048&&!seen.has(r.id))
        seen.add(r.id)
        if(['profiles','versions','runs','accounts','health','log'].includes(table))validate(r.p)
        if(['reports','attempts','searches'].includes(table)){
          check(Array.isArray(r.plans)&&r.plans.length>0)
          r.plans.forEach(p=>validate(table==='searches'?p.p:p))
          check(typeof r.meta?.hash==='string')
        }
        if(table==='reports')check(r.results?.length===r.plans.length)
        if(table==='exposure')check(Number.isFinite(r.from)&&r.to>=r.from&&Number.isFinite(r.to))
      }
    }
  }
  const {accounts,events}=data.records.paper,counts=new Map()
  for(const a of accounts){
    check(Number.isFinite(a.initial)&&a.initial>0&&typeof a.name==='string'&&typeof a.version==='string')
    const fresh=create({...a,balance:a.initial})
    check(fresh.instrument===a.instrument&&fresh.venue===a.venue&&a.demo===fresh.demo&&Number.isFinite(a.balance)&&Number.isInteger(a.revision)&&Array.isArray(a.trades))
    check(['Stopped','Paused','Archived'].includes(a.mode)&&!a.order&&(!a.position||a.uncertain||a.mode==='Archived'))
    check([a.equity,a.peak,a.fees,a.draw].every(Number.isFinite)&&a.trades.every(t=>[t.entry,t.exit,t.pnl,t.qty].every(Number.isFinite)&&t.exit>=t.entry&&t.qty>0))
    counts.set(a.id,new Set())
  }
  for(const e of events){
    const ids=counts.get(e.account)
    check(ids&&Number.isSafeInteger(e.sequence)&&e.sequence>=0&&!ids.has(e.sequence)&&Number.isFinite(e.t))
    check(e.id===e.account+'/'+(e.sequence+1)&&Math.abs(e.t)<=8640000000000000)
    ids.add(e.sequence)
  }
  for(const a of accounts){
    const ids=counts.get(a.id)
    check(ids.size===(a.persisted||0)&&[...ids].every(i=>i<ids.size))
  }
  return data
}
async function digest(body){
  const bytes=new TextEncoder().encode(JSON.stringify(body))
  check(bytes.length<limit-200)
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function encode(body){
  const copy=verify(JSON.parse(JSON.stringify(body)))
  return JSON.stringify({body:copy,sha256:await digest(copy)})
}
export async function decode(text){
  check(text.length<=limit)
  const {body,sha256}=JSON.parse(text)
  verify(body)
  check(await digest(body)===sha256)
  return body
}
async function transact(name,write){
  const [version,...tables]=schemas[name]
  const db=await new Promise((ok,fail)=>{
    const r=indexedDB.open('tradelab.'+name,version)
    r.onupgradeneeded=()=>{for(const t of tables)if(!r.result.objectStoreNames.contains(t))r.result.createObjectStore(t,{keyPath:'id'})}
    r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)
  })
  try{return await new Promise((ok,fail)=>{
    const tx=db.transaction(tables,write?'readwrite':'readonly'),out={}
    tx.oncomplete=()=>ok(out)
    tx.onabort=()=>fail(tx.error||Error('Storage conflict. Retry in an empty profile.'))
    for(const t of tables){
      const store=tx.objectStore(t)
      if(write){for(const row of write[t])store.add(row)}
      else{const r=store.getAll();r.onsuccess=()=>{out[t]=r.result}}
    }
  })}finally{db.close()}
}
export async function snapshot(){
  const records={},settings={}
  for(const name of Object.keys(schemas))records[name]=await transact(name)
  for(const key of keys)if(localStorage.getItem(key)!=null)settings[key]=localStorage.getItem(key)
  if(settings['tradelab.market.v4'])settings['tradelab.market.v4']=JSON.stringify({...JSON.parse(settings['tradelab.market.v4']),authorized:false})
  if(records.paper.accounts.some(a=>a.mode==='Running'))throw Error('Pause paper monitoring before backup or restore.')
  for(const a of records.paper.accounts)a.auto=false
  return {format:1,build:'1.0.0-beta.1',settings,records}
}
export async function merge(data){
  verify(data)
  for(const a of data.records.paper.accounts)a.auto=false
  const local=await snapshot(),pending={}
  for(const [name,group] of Object.entries(data.records)){
    pending[name]={}
    for(const [table,rows] of Object.entries(group)){
      const seen=new Map(local.records[name][table].map(r=>[r.id,JSON.stringify(r)]))
      pending[name][table]=rows.filter(r=>{
        if(!seen.has(r.id))return true
        if(seen.get(r.id)!==JSON.stringify(r))throw Error('Conflicting local copy. Restore in a fresh profile.')
        return false
      })
    }
  }
  for(const name of Object.keys(schemas))await transact(name,pending[name])
  for(const [k,v] of Object.entries(data.settings)){
    localStorage.setItem(k,k==='tradelab.market.v4'?JSON.stringify({...JSON.parse(v),authorized:false}):v)
  }
}

// TL01 | 16 byte salt | 12 byte IV | ciphertext with GCM tag
const encoder=new TextEncoder(),magic=encoder.encode('TL01')
async function keyFor(password,salt){
  if(typeof password!=='string'||password.trim().length<12||password.length>512)throw Error('Enter a separate backup passphrase of 12 to 512 characters.')
  const secret=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},secret,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function protect(body,password){
  const plain=encoder.encode(await encode(body))
  const header=crypto.getRandomValues(new Uint8Array(32))
  header.set(magic)
  const key=await keyFor(password,header.slice(4,20))
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv:header.slice(20),additionalData:header},key,plain)
  check(bytes.byteLength+32<=limit)
  const file=new Uint8Array(32+bytes.byteLength)
  file.set(header);file.set(new Uint8Array(bytes),32)
  return file
}
export async function readBackup(bytes,password){
  check(bytes.length>0&&bytes.length<=limit)
  const decoder=new TextDecoder('utf-8',{fatal:true})
  if(!magic.every((b,i)=>bytes[i]===b))return decode(decoder.decode(bytes))
  const key=await keyFor(password,bytes.slice(4,20))
  let plain
  try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(20,32),additionalData:bytes.slice(0,32)},key,bytes.subarray(32))}
  catch{throw Error('Unable to open protected backup. Check the passphrase and file.')}
  return decode(decoder.decode(plain))
}
