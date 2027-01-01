import {test} from 'node:test'
import assert from 'node:assert/strict'
import {observations,study} from '../assets/canada.mjs'
import {contract,settle} from '../assets/futures.mjs'
import {lifecycle} from '../assets/risk.mjs'
import {profile,checkProfile} from '../assets/challenge.mjs'
import {project} from '../assets/wealth.mjs'
import {verify,protect,readBackup} from '../assets/backup.mjs'
const row=(d,fx,rate)=>({d:'2025-01-'+d,FXUSDCAD:{v:String(fx)},V39079:{v:String(rate)}})
const a=row('03',1.4,3),b=row('06',1.414,2.75),c=row('07',1.414,2.75)
test('policy change, threshold equality, no inference across incomplete dates',()=>{
  const sorted=observations({observations:[c,b,a,row('15',2,4)]})
  const x=study(sorted)
  assert.equal(x.changes[0].bp,-25)
  assert.equal(x.n,2)
  assert.equal(x.shocks.length,1)
  assert.ok(Math.abs(x.changed-1)<1e-12)
  assert.equal(x.stable,0)
  const gap=study(observations({observations:[a,{d:b.d,V39079:b.V39079},c]}))
  assert.equal(gap.n,0)
  assert.equal(gap.changed,null)
  assert.throws(()=>study(sorted,NaN))
})
test('reject duplicate, future, invalid or misformatted reference observations',()=>{
  for(const r of [a,row('32',1,3),row('04',0,3),row('04','bad',3),row('04',1,'NaN'),{...b,d:'2099-01-06'}])
    assert.throws(()=>observations({observations:[a,r]}))
})
test('all four USD contract multipliers reconcile both sides and costs',()=>{
  for(const [root,cents] of Object.entries({NQ:500,ES:1250,MNQ:50,MES:125})){
    const c=contract(root,'H27')
    assert.equal(c.cents,cents)
    for(const side of [1,-1]){
      const trade={id:c.id,side,qty:2,entry:100,exit:100+side,slip:1,commission:50,exchange:25,broker:0}
      assert.equal(settle(c,trade).net,4*cents-300)
      assert.throws(()=>settle(c,{...trade,qty:1.2}))
      assert.throws(()=>settle(c,{...trade,qty:Number.MAX_SAFE_INTEGER}))
    }
  }
  assert.equal(lifecycle('H27',Date.parse('2027-03-19T13:29:59Z')),'Roll period')
  assert.equal(lifecycle('H27',Date.parse('2027-03-19T13:30Z')),'Expired')
})
test('reject unspecified resets and unsafe challenge balances',()=>{
  for(const bad of [{zone:''},{zone:'invalid-zone'},{capital:1e300},{days:1.5},{lock:'false'}])
    assert.throws(()=>checkProfile({...profile,...bad}))
})
test('compound target and loss floor equality survive monthly floating point error',()=>{
  const p={capital:100,target:121,deposit:0,years:1,vol:0,rate:21,floor:0}
  assert.equal(project(p).hits,1000)
  assert.equal(project({...p,rate:-50,floor:50}).ruins,1000)
})
test('previous beta backup format stays readable and unknown versions fail',async()=>{
  const data={format:1,build:'0.11.0-beta',settings:{},records:{paper:{accounts:[],events:[]},guided:{versions:[],attempts:[],reports:[],health:[],searches:[],outcomes:[]},research:{profiles:[],runs:[],exposure:[]},experiments:{log:[]}}}
  assert.equal(verify(data),data)
  const pass='local test fixture'
  const sealed=await protect(data,pass)
  assert.deepEqual(await readBackup(sealed,pass),data)
  await assert.rejects(readBackup(sealed,'different test fixture'))
  sealed[sealed.length-1]^=1
  await assert.rejects(readBackup(sealed,pass))
  await assert.rejects(protect(data,'short'))
  assert.throws(()=>verify({...data,build:'unknown'}))
})
