import test from 'node:test'
import assert from 'node:assert/strict'
import {accept,openBook,conditions,viewBars} from '../assets/online.mjs'
const now=Date.UTC(2026,2,9,15),symbol='NAS100_USD'
function sample(){
 const b=openBook(symbol)
 accept(b,{symbol,kind:'history',rows:Array.from({length:21},(_,i)=>[now-(21-i)*60000,100+i,100+i,100+i,100+i,1])},now)
 accept(b,{symbol,kind:'quote',bid:120,ask:122,t:now},now)
 return b
}
test('closed CFD direction, path, momentum and range never clear the futures gate',()=>{
 const b=sample()
 assert.match(conditions(b,now),/Rising.*1.00.*0.00.*5 min change 5.00.*above prior highs.*WAIT/)
 assert.match(conditions(b,now+16000),/^WAIT/)
 assert.match(conditions(b,now-1),/^WAIT/)
 b.block='SUSPENDED'
 assert.match(conditions(b,now),/^WAIT/)
})
test('history repair invalidates observations without duplicate minutes',()=>{
 const b=sample()
 b.minutes.delete(now-60000)
 assert.match(conditions(b,now),/^WAIT/)
 for(const v of [120,90,90])accept(b,{symbol,kind:'history',rows:[[now-60000,v,v,v,v,1]]},now)
 assert.equal(b.minutes.size,21)
 assert.equal(b.changes,1)
 assert.match(conditions(b,now),/Falling.*below prior lows/)
})
test('finalized provider minute supersedes sampled forming candle',()=>{
 const b=sample()
 assert.equal(viewBars(b,1).at(-1).c,121)
 accept(b,{symbol,kind:'history',rows:[[now,110,120,105,117,10]]},now+60000)
 const rows=viewBars(b,1).filter(x=>x.t===now)
 assert.equal(rows.length,1)
 assert.equal(rows[0].c,117)
})
