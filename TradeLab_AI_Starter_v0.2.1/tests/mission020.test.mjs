import test from 'node:test'
import assert from 'node:assert/strict'
import {jointDay} from '../assets/contract-study.mjs'
import {barrier,distribution} from '../assets/benchmark18.mjs'
import {ledger,step} from '../assets/session16.mjs'
import {status} from '../assets/online.mjs'

const series=()=>Array.from({length:150},(_,i)=>({t:i*60000,o:100,c:100,h:100,l:100}))
const leg=(root,side)=>({rows:series(),root,signal:{at:1,side,width:1,exit:150},target:2,size:1,fee:1,ticks:1})
test('shared minute: stop before target on MNQ, short target on MES, charge both legs',()=>{
 const a=leg('MNQ',1),b=leg('MES',-1)
 a.rows[1].l=99;a.rows[1].h=102;b.rows[1].l=98
 // MNQ −2 −3 = −5. MES +10 −4.50 = +5.50. Combined adverse incl. costs −9.50.
 const p=jointDay([a,b],25,2)
 assert.deepEqual([p.closed,p.worst,p.dd,p.overlap,p.highUnits],[.5,-9.5,5,1,2])
 assert.equal(jointDay([a,b],14.5,2).excluded,2)
 assert.equal(jointDay([a,b],25,1).excluded,2)
 b.rows[8].t++
 assert.throws(()=>jointDay([a,b],25,2))
})
test('gap losses block a subsequent trade and full-size units consume ten micros',()=>{
 const a=leg('NQ',1),b=leg('MES',1)
 a.rows[2].o=a.rows[2].l=97;b.signal.at=3
 const p=jointDay([a,b],40,10)
 assert.equal(p.closed,-72)
 assert.equal(p.breach,true)
 assert.equal(p.excluded,1)
 assert.equal(p.highUnits,10)
})
test('partial target limits favorable excursion before costs',()=>{
 const a={...leg('MNQ',1),size:2,targets:[2],sequence:{start:0,end:150,count:2,cool:0,trail:0,even:0,partial:1,hold:0,daily:200}}
 const b=ledger()
 step(b,a.rows[0],0,a.signal,a,2)
 step(b,{...a.rows[1],h:102},1,null,a,2)
 assert.equal(b.trades[0].pnl,0)
 assert.equal(b.trades[0].favorable,0)
})
test('barrier ambiguity stays separate, prior open takes precedence, no missing outcomes filled',()=>{
 const pre=[{h:101,l:100}],both={o:100,l:99,h:101}
 assert.equal(barrier(pre,[both],1),'ambiguous')
 assert.equal(barrier(pre,[{o:100,l:100,h:100},{...both,o:99}],-1),'target')
 assert.equal(barrier(pre,[{o:100,l:100,h:100}],1),'unresolved')
 const d=distribution([{hit:'target',net:12},{hit:'ambiguous',net:-4}],3)
 assert.deepEqual([d.p10,d.p90,d.doubleCost,d.counts.ambiguous],[-4,12,1,1])
})
test('clock rewind suspends quote freshness',()=>{
 assert.match(status({last:{arrived:201,t:199}},200),/STALE/)
})
