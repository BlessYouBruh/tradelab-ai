import {products,contract} from './futures.mjs'
import {flexCycle} from './firms.mjs'
const cash=x=>Math.round(x*100)/100
function check(ok,message){if(!ok)throw Error(message)}
const amount=x=>Number.isFinite(x)&&Math.abs(x)<=1e8&&cash(x)===x
export function risk({profile:p,prior,peak,high,today,fee,payout,positions,mode,daily,lock}){
 check(amount(p?.size)&&p.size>0&&amount(p.loss)&&p.loss>0&&[prior,peak,high,today,fee,payout,daily].every(amount)&&Math.min(fee,payout,daily)>=0&&peak>=Math.max(0,prior),'Check the account, amounts and prior closing high.')
 const funded=p.product==='LucidFlex'&&p.stage==='Funded'
 const method=funded?'End of day':p.model||mode
 check(['End of day','Static','Intraday'].includes(method),'Confirm the trailing method.')
 const cap=funded?100:p.lock??lock
 check(cap==null||amount(cap),'Check lock offset.')
 const max=funded?flexCycle(p,prior,0,0).max:p.max
 const marks={}
 let floating=0,loss=0,atStop=0,units=0,nas=0,sp=0
 for(const [root,q,entry,mark,stop,target] of positions){
  check(Object.hasOwn(products,root)&&Number.isInteger(q)&&q&&Math.abs(q)<=1000&&[entry,mark,stop,target].every(v=>Number.isFinite(v)&&v>0&&v<1e7&&Number.isInteger(v*4)),'Use NQ, MNQ, ES or MES, signed whole quantities and positive quarter ticks.')
  check((mark-stop)*q>0&&(target-mark)*q>0&&(target-entry)*q>0,'Stop or target already crossed. Check the position direction.')
  check(!marks[root]||marks[root]===mark,'Use one synchronized mark per instrument.')
  marks[root]=mark
  const dollars=q*products[root],open=dollars*(mark-entry)
  floating+=open;loss+=Math.max(0,-open);atStop+=dollars*(mark-stop)
  units+=Math.abs(q)*(root.startsWith('M')?1:10)
  if(root.endsWith('NQ'))nas+=Math.abs(dollars)
  else sp+=Math.abs(dollars)
 }
 const net=cash(prior+today+floating)
 check(method!=='Intraday'||high>=Math.max(peak,prior+today,net),'Enter the floating high including this mark.')
 const top=method==='Intraday'?high:peak
 const floor=method==='Static'?-p.loss:cash(Math.min(top-p.loss,cap??Infinity))
 check(!p.option?.endsWith('DLL on')||daily>0,'Enter the agreed daily amount under Extra assumptions.')
 const dll=p.daily||daily
 const left=cash(net-floor),day=dll?cash(dll+today+floating):null
 const room=Math.min(left,day??Infinity)
 return {marks,method,equity:cash(p.size+net),floor:cash(p.size+floor),left,day,dd:cash(Math.max(0,top-net)),floating,loss,atStop,units,max,nas,sp,
 over:max==null?null:units>10*max,failed:left<=0,paused:day!=null&&day<=0,stress:room<=atStop}
}
export function portfolio(rows){
 const marks=new Map(),result={nominal:0,left:0,fees:0,payout:0,failed:0,stress:0,nas:0,sp:0,lucid:0,funded:0}
 for(const a of rows){
  check(a.stamp&&a.stamp===rows[0].stamp,'Use the same snapshot time and contract cycle for every account.')
  const r=risk(a)
  for(const [k,v] of Object.entries(r.marks)){
   check(!marks.has(k)||marks.get(k)===v,'Marks disagree between accounts.')
   marks.set(k,v)
  }
  result.nominal+=a.profile.size;result.left+=Math.max(0,Math.min(r.left,r.day??Infinity));result.fees+=a.fee;result.payout+=a.payout
  for(const k of ['failed','stress','nas','sp'])result[k]+=+r[k]
  if(a.profile.firm==='Lucid'){result.lucid++;if(a.profile.stage==='Funded')result.funded++}
 }
 return result
}
export function targetMet(p,gain,best,days){
 return gain>=p.target&&days>=(p.days||1)&&(p.product==='Trading Combine'?best*100<p.target*55:!p.consistency||best*100<=gain*p.consistency)
}
// Circular blocks of three complete mornings, with idle sessions and order retained.
export function sample(days,p,seed=1701){
 if(p?.option?.endsWith("DLL on")||!p?.target||p.model!=='End of day'||days.length<30||days.flat().length<20)return null
 const draw=[],runs=[],times=[]
 let fail=0,daily=0
 for(let i=0;i<300;i++){
  let balance=0,high=0,closed=0,worst=0,run=0,longest=0,best=0,active=0,index=0
  trial:for(let d=0;d<days.length;d++){
   if(d%3===0)index=Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)*days.length)
   const trades=days[index++%days.length],start=balance
   if(trades.length)active++
   for(const t of trades){
    const low=cash(balance+Math.min(t.pnl,t.mae))
    worst=Math.max(worst,high-low)
    if(low<=Math.min(closed-p.loss,p.lock??Infinity)){fail++;break trial}
    if(p.daily&&low<=start-p.daily){daily++;break trial}
    balance=cash(balance+t.pnl);high=Math.max(high,balance)
    run=t.pnl<0?run+1:0;longest=Math.max(run,longest)
   }
   closed=Math.max(closed,balance);best=Math.max(best,cash(balance-start))
   if(targetMet(p,balance,best,active)){times.push(d+1);break}
  }
  draw.push(cash(worst));runs.push(longest)
 }
 const q=(a,f)=>a.length?a.sort((x,y)=>x-y)[Math.ceil(a.length*f)-1]:null
 return {sessions:days.length,target:times.length,fail,daily,open:300-times.length-fail-daily,median:q(times,.5),dd:q(draw,.95),streak:q(runs,.95)}
}
export function freeze(report,index,month,source,now=Date.now()){
 const {settings,plan,meta,rows}=report,x=rows[index],asset=contract(settings.root,month)
 check(now<Date.parse(asset.expiration)&&x?.train.n&&['Delayed','Live'].includes(source),'Pick a later unexpired contract and a tested variant.')
 return structuredClone({start:now,sensitive:report.sensitive,leader:index===report.best,trainingDays:report.split,asset,source,settings,plan,meta,minutes:x.minutes,target:x.target,stop:x.stop,baseline:x.train,records:[]})
}
export function record(book,t,now=Date.now()){
 check(Number.isSafeInteger(t.entry)&&Number.isSafeInteger(t.exit)&&t.entry>Math.max(book.start,book.records.at(-1)?.exit||0)&&t.exit>t.entry&&t.exit<=now&&t.exit<Date.parse(book.asset.expiration),'Use new, chronological, non-overlapping paper trades after freeze and before expiry.')
 check(amount(t.gross)&&amount(t.cost)&&t.cost>=0&&t.regime&&t.provider?.trim(),'Check gross P&L, total costs, source and regime.')
 return {...book,records:[...book.records,{...t,net:cash(t.gross-t.cost)}]}
}
export function health(book){
 const a=book.records.slice(-20)
 if(!a.length)return 'Awaiting observations. No independent evidence.'
 let b=0,h=0,dd=0,s=0,longest=0,c=0,w=0,g=0,l=0,count=0
 for(const t of a){
  b+=t.net;c+=t.cost;h=Math.max(b,h);dd=Math.max(dd,h-b)
  s=t.net<0?s+1:0;longest=Math.max(longest,s)
  if(t.net>0){w++}
  if(t.gross>0)g+=t.gross
  if(t.gross<0){count++;l-=t.gross}
 }
 const n=a.length,wins=a.filter(t=>t.gross>0).length
 return 'Last '+n+' · net/trade $'+cash(b/n)+' · win '+cash(100*w/n)+'% · gross payoff '+(wins&&count?cash(g*count/l/wins):'—')+' · closed drawdown $'+cash(dd)+' · loss run '+longest+' · cost/trade $'+cash(c/n)+' · '+new Set(a.map(t=>t.regime)).size+' regime labels · '+new Set(a.map(t=>new Date(t.entry).toLocaleDateString('en-CA',{timeZone:'America/Toronto'}))).size+' active Toronto dates · training leader sensitivity '+(book.leader?(book.sensitive?'fragile':'screen clear'):'unassessed')+' · '+(n<20?'Insufficient observations':book.records.length%20?'Between scheduled reviews':b/n<book.baseline.ev?'Below baseline at 20-trade review':'No decline in this block')+'. Descriptive only. No automatic changes.'
}
