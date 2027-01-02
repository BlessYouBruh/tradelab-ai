import test from 'node:test'
import assert from 'node:assert/strict'
import {account,allowedEntry} from '../assets/challenge.mjs'
import {rules,flexCycle,portfolio,validateVersions} from '../assets/firms.mjs'
import {blocks,scenario} from '../assets/limits.mjs'
import {contract} from '../assets/futures.mjs'
const flex=rules('Lucid','LucidFlex',50000,'Evaluation','40% · DLL off')
const top=rules('Topstep','Trading Combine',50000,'Evaluation','Daily limit')
const day=(d,value,open=value,low=value)=>{
 const t=Date.UTC(2026,1,d,16)
 return {t,next:t+60000,low,opening:open,eq:value,high:Math.max(value,open),balance:value,opened:true,flat:true,active:true,qty:1}
}
test('saved options are immutable, and an unknown stage cannot run a named scenario',()=>{
 const row={...flex,savedAt:1}
 validateVersions({active:0,versions:[row]})
 assert.throws(()=>validateVersions({active:0,versions:[{...row,days:1}]}))
 assert.throws(()=>rules('Lucid','LucidFlex',50000,'Evaluation','Standard'))
 assert.equal(scenario(rules('Lucid','LucidFlex',50000,'Live','Standard')),null)
})
test('40% and 50% options give different required days and outcomes',()=>{
 const first=account(scenario(flex)),second=account(scenario(rules('Lucid','LucidFlex',50000,'Evaluation','50% · DLL off')))
 for(const fn of [first,second])fn(day(2,51500,50000))
 assert.equal(first(day(3,53000,51500)).state,'Incomplete')
 assert.equal(second(day(3,53000,51500)).state,'Passed')
 assert.equal(first(day(4,53800,53000)).state,'Passed')
})
test('Lucid EOD floor locks at +100 and catches floating loss at equality',()=>{
 const f=account(scenario(flex))
 f(day(2,52600,50000))
 assert.equal(f(day(3,52000,52600,50101)).state,'Incomplete')
 assert.equal(f(day(4,52000,52000,50100)).state,'Failed')
})
test('Combine daily pause differs from hard loss and best day can raise target',()=>{
 assert.equal(account(scenario(top))(day(2,49000,50000)).state,'Uncertain')
 assert.equal(account(scenario(top))(day(2,48000,50000)).state,'Failed')
 const f=account(scenario(top))
 f(day(2,52200,50000))
 assert.equal(f(day(3,53000,52200)).state,'Incomplete')
 assert.equal(f(day(4,54000,53000)).state,'Passed')
})
test('Chicago holiday early close, evening reopen and ordinary summer hours',()=>{
 const c=scenario(top)
 const open=t=>allowedEntry(Date.parse(t+'Z'),c)
 assert(open('2026-11-26T17:44'))
 assert(!open('2026-11-26T17:45'))
 assert(open('2026-11-26T23:00'))
 assert(!open('2026-12-25T15:00'))
 assert(!open('2026-06-10T20:10'))
 assert(open('2026-06-10T20:09'))
 assert.equal(contract('NQ','M26').expiration,'2026-06-18')
 assert.equal(contract('MES','M26').roll,'2026-06-15')
})
test('Builder 50k option changes allowance without modifying target',()=>{
 const p=rules('My Funded Futures','Builder',50000,'Evaluation','Reduced allowance')
 assert.equal(p.loss,1500);assert.equal(p.target,3000);assert.equal(p.daily,1000)
 assert.equal(scenario(p).days,1)
})
test('Flex funded cycle threshold, tier, split-independent request cap and stage isolation',()=>{
 const p=rules('Lucid','LucidFlex',50000,'Funded','Standard')
 assert.deepEqual(flexCycle(p,1000,5,6000),{max:3,minimum:150,request:2000})
 assert.equal(flexCycle(p,0,4,6000).request,0)
 assert.equal(flexCycle(p,0,5,999).request,0)
 assert.equal(flexCycle(flex,0,5,6000),null)
 assert.equal(scenario(p),null)
})
test('paired index and micro exposure, fees and correlation',()=>{
 const run=r=>portfolio(flex,2,{NQ:1,MNQ:5,ES:-1,MES:0},r,1,1,50,300)
 const a=run(1)
 assert.equal(a.nominal,100000);assert.equal(a.loss,4000);assert.equal(a.combined,40)
 assert.equal(a.gross,160);assert.equal(run(-1).combined,160)
 assert.equal(a.fees,100);assert.equal(a.conditional,500)
 assert.throws(()=>run(2))
})
test('seeded block replay respects insufficient samples and exact drawdown',()=>{
 const t=Array.from({length:30},()=>({pnl:-2}))
 assert.equal(blocks(t.slice(1),10),null)
 assert.deepEqual(blocks(t,60),{low:-2,high:-2,breaches:200})
 assert.equal(blocks(t,61).breaches,0)
})

test('MFF stages and add-ons remain separate',()=>{
 const pick=(name,opt)=>rules('My Funded Futures',name,50000,'Evaluation',opt)
 assert.equal(scenario(pick('Rapid','Rapid EOD')).consistency,30)
 assert.equal(scenario(pick('Pro','Standard')).days,2)
 assert.equal(scenario(pick('Pro','One day · target only')),null)
 const p=rules('Lucid','LucidFlex',50000,'Funded','Standard')
 assert.equal(flexCycle(p,2000,6,1500,5,5000).request,0)
 assert.equal(flexCycle(p,2000,6,-1,2,5000).request,0)
})
