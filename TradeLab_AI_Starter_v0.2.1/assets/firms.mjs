import {products} from './futures.mjs'
export const plans={
 Lucid:{LucidFlex:'12945790-lucidflex-evaluation-account',LucidDaily:'15996664-luciddaily-evaluation',LucidPro:'12890029-lucidpro-evaluation-account',LucidDirect:'12890192-luciddirect-drawdown'},
 Topstep:{'Trading Combine':'8284197-trading-combine-parameters','Express Funded':'','Live Funded':''},
 'My Funded Futures':Object.fromEntries(['Builder','Rapid','Pro','Studio','Signature'].map(x=>[x,'11802636-traders-evaluation-simplified'])),
 Custom:{Custom:''}
}
const sites={Lucid:'support.lucidtrading.com',Topstep:'help.topstep.com','My Funded Futures':'help.myfundedfutures.com'}
export function profile(firm,product,size,stage){
 const i=[25000,50000,100000,150000].indexOf(size)
 if(!Object.hasOwn(plans,firm)||!Object.hasOwn(plans[firm],product)||!['Evaluation','Funded','Live'].includes(stage)||i<0)throw Error('Confirm product, size and stage')
 const article=plans[firm][product]
 const base={firm,product,size,stage,date:'2027-01-01',url:article?'https://'+sites[firm]+'/en/articles/'+article:''}
 if(firm==='Lucid'){
  if(product==='LucidDirect'){
   if(stage==='Funded')return {...base,loss:[1000,2000,3500,5000][i],note:'End of day · floor locks at starting balance plus $100. Check stage details.'}
  }else if(stage==='Evaluation')return {...base,target:[1250,3000,6000,9000][i],loss:[1000,2000,3000,4500][i],max:[2,4,6,10][i],note:{
    LucidFlex:'40% consistency or 50% with add-on. Confirm optional daily limit.',
    LucidDaily:'50% consistency. Verify cushion and daily terms.',
    LucidPro:'Daily loss limit '+['none','$1,200','$1,800','$2,700'][i]+'. Check reset and scaling.'
  }[product]}
 }
 if(stage==='Evaluation'&&product==='Trading Combine'&&i>0)return {...base,target:[0,3000,6000,9000][i],loss:[0,2000,3000,4500][i],note:'Check 55% consistency objective and optional daily limits.'}
 if(stage==='Evaluation'&&product==='Builder'&&i<2)return {...base,target:[1500,3000][i],loss:[1000,2000][i],max:[2,4][i],note:'Standard only. Daily soft pause '+['$600','$1,000'][i]+'. Add-on excluded.'}
 return {...base,note:'Unverified combination. Use the custom scenario below. No named rules active.'}
}
export function allocation(p,count,units){
 if(!Number.isInteger(count)||count<1||count>100||!Object.keys(products).every(k=>Number.isInteger(units[k])&&Math.abs(units[k])<=1000))throw Error('Check account and position counts')
 const points=k=>Math.abs(units[k])*products[k]*count
 const equivalents=10*(Math.abs(units.NQ)+Math.abs(units.ES))+Math.abs(units.MNQ)+Math.abs(units.MES)
 return {loss:p.loss?p.loss*count:null,nas:points('NQ')+points('MNQ'),sp:points('ES')+points('MES'),over:p.max?equivalents>10*p.max:null}
}
export function durationFlag(fills){
 let gain=0,short=0
 for(const {entry,exit,pnl} of fills){
  if(![entry,exit,pnl].every(Number.isFinite)||entry>exit)return null
  if(pnl>0){gain+=pnl;if(exit-entry<=5000)short+=pnl}
 }
 return gain?short/gain>.5:null
}
export function validateVersions(data){
 if(!Array.isArray(data?.versions)||!Number.isInteger(data.active)||data.active< -1||data.active>=data.versions.length)throw Error('Invalid reference')
 for(const row of data.versions){
  const {firm,product,size,stage,savedAt,option}=row
  const expected={...(option===undefined?profile(firm,product,size,stage):rules(firm,product,size,stage,option)),savedAt}
  if(!Number.isSafeInteger(savedAt)||savedAt<=0||Object.keys(expected).length!==Object.keys(row).length||Object.keys(expected).some(k=>expected[k]!==row[k]))throw Error('Invalid rule snapshot')
 }
 return data
}
export function saved(){
 try{
  const {active,versions}=validateVersions(JSON.parse(localStorage.getItem('tradelab.firms')))
  return {active,versions,current:versions[active]}
 }catch{return {versions:[],active:-1}}
}


export function choices(product,stage,size){
 if(product==='LucidFlex'&&stage==='Evaluation')return ['40% · DLL off','50% · DLL off','40% · DLL on','50% · DLL on']
 if(product==='Trading Combine'&&stage==='Evaluation')return ['Standard','Daily limit']
 if(product==='Rapid'&&stage==='Evaluation'&&size<=50000)return [...(size===50000?['Dec 2026 · no DLL','Dec 2026 · DLL']:[]),'Rapid EOD','Other · disabled']
 if(product==='Pro'&&stage==='Evaluation'&&size===50000)return ['Standard','One day · target only']
 if(product==='Builder'&&stage==='Evaluation'&&size===50000)return ['Standard','Reduced allowance']
 return ['Standard']
}
export function rules(firm,product,size,stage,option){
 const p={...profile(firm,product,size,stage),option}
 if(!choices(product,stage,size).includes(option))throw Error('Select the exact rule option')
 const i=[25000,50000,100000,150000].indexOf(size)
 if(product==='LucidFlex'&&stage==='Funded')return {...p,url:'https://support.lucidtrading.com/en/articles/12945795-lucidflex-funded-account',loss:[1000,2000,3000,4500][i],note:'Funded scaling uses prior session profit. Confirm payouts separately.'}
 if(stage!=='Evaluation')return p
 if(product==='LucidFlex')return {...p,model:'End of day',lock:100,consistency:parseInt(option),days:option.startsWith('40')?3:2,note:option+' · EOD floor locks at start + $100. Optional daily amount excluded.'}
 if(product==='LucidPro')return {...p,model:'End of day',lock:100,daily:[0,1200,1800,2700][i]}
 if(product==='Trading Combine'&&i)return {...p,model:'End of day',lock:0,days:2,max:5*i,daily:option==='Daily limit'?1000*i:0,note:'Best day below 55% of target. Review increased target if exceeded. '+option}
 if(product==='Rapid'&&option.startsWith('Dec 2026'))return {...p,date:'2027-01-02',url:'https://help.myfundedfutures.com/en/articles/13134709-rapid-plan-50k-a-comprehensive-look',model:'End of day',target:3000,loss:2000,max:4,consistency:50,days:2,daily:option.includes('no DLL')?0:1000,note:'New purchases from 8 Dec 2026. Lock excluded. Rapid EOD is a legacy scenario.'}
 if(product==='Rapid'&&option==='Rapid EOD')return {...p,model:'End of day',target:[1500,3000][i],loss:[1000,2000][i],max:[2,3][i],consistency:30,days:4,note:'EOD only · 30% consistency · four days. Seven-day inactivity and floor lock excluded.'}
 if(product==='Pro'&&i)return {...p,target:option==='Standard'?3000*i:4000,loss:[0,2000,3000,4500][i],max:3*i,...(option==='Standard'?{model:'End of day',consistency:50,days:2}:{}),note:option==='Standard'?'50% consistency · two days. Verify reset and lock.':'Only target and headline limits available.'}
 if(product==='Builder')return {...p,model:'End of day',target:[1500,3000,6000,9000][i],loss:option==='Reduced allowance'?1500:[1000,2000,3000,4500][i],daily:[600,1000,1750,2500][i],max:[2,4,6,9][i],days:1,note:option+' · Soft daily pause. Confirm trailing lock and reset with firm.'}
 return p
}
export function flexCycle(p,prior,days,cycleProfit,requests=0,available=cycleProfit){
 if(p.product!=='LucidFlex'||p.stage!=='Funded')return null
 if(!Number.isInteger(requests)||requests<0||!Number.isFinite(available)||![prior,days,cycleProfit].every(Number.isFinite)||!Number.isInteger(days)||days<0)throw Error('Check cycle figures')
 const i=[25000,50000,100000,150000].indexOf(p.size)
 const level=[1000,2000,3000,4500].filter(x=>prior>=x).length
 const max=prior<0?null:[[1,2,2,2,2],[2,3,4,4,4],[3,4,5,6,6],[4,5,6,8,10]][i][level]
 const cap=Math.min([1000,2000,2500,3000][i],Math.floor(available*50)/100)
 return {max,minimum:[100,150,200,250][i],request:requests<5&&cycleProfit>0&&days>=5&&cap>=500?cap:0}
}
export function portfolio(p,count,units,rho,nMove,sMove,fee,payout){
 const a=allocation(p,count,units)
 if(![rho,nMove,sMove,fee,payout].every(Number.isFinite)||Math.abs(rho)>1||[nMove,sMove,fee,payout].some(x=>x<0||x>1e8))throw Error('Check scenario assumptions')
 const n=count*(20*units.NQ+2*units.MNQ)*nMove,s=count*(50*units.ES+5*units.MES)*sMove
 const cap=p.firm==='Lucid'&&p.stage==='Evaluation'?10:p.firm==='Lucid'&&p.stage==='Funded'?5:p.firm==='My Funded Futures'&&p.stage==='Funded'?(p.size>=100000?3:5):null
 return {...a,nominal:p.size*count,combined:Math.sqrt(Math.max(0,n*n+s*s+2*rho*n*s)),gross:a.nas*nMove+a.sp*sMove,fees:count*fee,conditional:count*(payout-fee),cap}
}

export function newsWindow(p,event,time,kind){
 if(!Number.isSafeInteger(time)||!Number.isSafeInteger(event))return null
 const minutes=p.product==='LucidDaily'&&p.stage==='Funded'&&kind==='USD high'?1:
  p.firm==='My Funded Futures'&&['Rapid','Pro'].includes(p.product)&&p.stage==='Funded'&&kind==='Tier 1'?2:0
 return minutes?{minutes,blocked:Math.abs(time-event)<=minutes*60000}:null
}
