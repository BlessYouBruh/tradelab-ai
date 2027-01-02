import test from 'node:test'
import assert from 'node:assert/strict'
import {benchmark} from '../assets/benchmark18.mjs'
import {verify,protect,readBackup,includesPrivate} from '../assets/backup.mjs'
import {readFileSync} from 'node:fs'
const body={format:1,build:'1.0.0-beta.10',settings:{},records:{paper:{accounts:[],events:[]},guided:{versions:[],attempts:[],reports:[],health:[],searches:[],outcomes:[]},research:{profiles:[],runs:[],exposure:[]},experiments:{log:[]}}}
const fixture=()=>Array.from({length:30},()=>Array.from({length:60},(_,i)=>({o:100+i,h:101+i,l:100+i,c:101+i,v:1})))
test('fixed origins and chronological shrinkage with known next-open profit',()=>{
 const days=fixture(),r=benchmark(days,20,2,5)
 assert.deepEqual(r.map(x=>x.net),[5,25,55])
 assert.equal(r[0].balanced,null)
 assert.equal(r[0].accuracy,1)
 assert.ok(Math.abs(r[0].baseline-(1/22)**2)<1e-12)
 assert.ok(Math.abs(r[0].brier-(8/22/28)**2)<1e-12)
 days[29][59].c=1
 const changed=benchmark(days,20,2,5)
 assert.deepEqual(changed.slice(0,2),r.slice(0,2))
 assert.equal(changed[2].accuracy,.9)
 assert.equal(changed[2].balanced,.5)
 assert.deepEqual(benchmark(days,19,2,5),[])
})
test('prior version migration and authenticated optional private transfer',async()=>{
 verify(body)
 const pass='unique fixture passphrase'
 const items={'tradelab.center17':'{"accounts":[],"books":[]}'}
 globalThis.localStorage={getItem:k=>items[k]??null}
 try{
 const file=await protect(body,pass,true)
 const copy=await readBackup(file,pass)
 assert.deepEqual(copy,body)
 assert.equal(includesPrivate(copy),true)
 assert.equal(includesPrivate(await readBackup(await protect(body,pass),pass)),false)
 file[file.length-1]^=1
 await assert.rejects(readBackup(file,pass))
 for(const k of ['bars','token','password','raw']){
  items['tradelab.contractStudies.v1']=JSON.stringify([{[k]:[]}])
  await assert.rejects(protect(body,pass,true))
 }
 }finally{delete globalThis.localStorage}
})
test('release pauses refresh and refuses explicit sample sync before update handling',()=>{
 const src=readFileSync(new URL('../desktop/App.cs',import.meta.url),'utf8')
 assert.match(src,/bool weekly=false;/)
 assert.match(src,/if\(mode=="sync"\|\|mode=="weekly"\)\{\s+message="Download unavailable/)
})
