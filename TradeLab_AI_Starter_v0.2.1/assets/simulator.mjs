import {compile,groups,validateRules,series,session,leaf,entrySession} from './rules.mjs'
import {frames,end} from './frames.mjs'
export const defaults={
  name:'My research',description:'',symbol:'',minutes:1440,market:'Spot',multiplier:1,lot:0.000001,
  capital:10000,sizing:'Equity %',size:1,exposure:100,positions:1,perDay:5,daily:5,drawdown:20,streak:5,cooldown:0,
  stopMode:'Percent',stop:2,targetMode:'Reward / risk',target:2,atr:14,trail:0,even:0,
  spread:0,fee:0.1,slip:0.05,carry:0,session:'All day',zone:'UTC',start:'00:00',finish:'00:00',nyStart:'08:00',nyEnd:'17:00',
  days:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
  rules:{'Long entry':{join:'AND',items:[leaf()]},'Long exit':{join:'AND',items:[{...leaf(),op:'<'}]}}
}
export const choices={market:['Spot','Margin','CFD','Futures'],sizing:['Fixed units','Fixed money','Equity %'],stopMode:['Percent','ATR'],targetMode:['Reward / risk','ATR','Percent'],session:['All day','Asian','London','New York','Overlap','Custom']}
export function validate(p,scope){
  if(!p||typeof p.name!=='string'||!p.name.trim()||typeof p.description!=='string'||!['BTC/USD','ETH/USD','Synthetic'].includes(p.symbol)||(![...frames,2,10].includes(p.minutes)&&!(scope==="contract"&&Number.isInteger(p.minutes)&&p.minutes<=60))||p.minutes<1)throw Error('Name the strategy and select a market and primary interval')
  for(const [k,options] of Object.entries(choices))if(!options.includes(p[k]))throw Error('Invalid '+k)
  for(const [k,v] of Object.entries(defaults)){
    if(typeof v!=='number')continue
    if(!Number.isFinite(p[k])||p[k]<0||p[k]===0&&!['trail','even','cooldown','fee','slip','spread','carry'].includes(k))throw Error('Check '+k)
  }
  for(const k of ['positions','perDay','streak','cooldown','atr'])if(!Number.isInteger(p[k]))throw Error('Use whole numbers for '+k)
  if(p.positions>100||p.atr<2||p.atr>500||p.daily>100||p.drawdown>100||p.trail>=100||p.slip+p.spread/2>=100||p.fee>=100||p.stopMode==='Percent'&&p.stop>=100||p.sizing==='Equity %'&&p.size>100)throw Error('Check risk, period or cost ranges')
  if(!p.rules||typeof p.rules!=='object'||Array.isArray(p.rules)||!p.rules[groups[0]]&&!p.rules[groups[1]])throw Error('Add at least one entry')
  if(p.market==='Margin'&&p.multiplier!==1)throw Error('Margin quantities are base units. Use multiplier 1.')
  if(p.market==='Spot'&&(p.rules[groups[1]]||p.exposure>100||p.multiplier!==1))throw Error('Spot requires long only, ≤100% exposure and multiplier 1')
  if(p.market==='Futures'&&p.symbol!=='Synthetic')throw Error('Futures research requires authorized dated contract data. Available market feeds are spot only.')
  if(['CFD','Futures'].includes(p.market)&&p.specified!==true)throw Error('Confirm the contract multiplier and lot increment first')
  if(p.rules[groups[1]]&&JSON.stringify(p.rules[groups[1]])===JSON.stringify(p.rules[groups[0]]))throw Error('Opposing entries are identical')
  for(const g of groups)if(p.rules[g])validateRules(p.rules[g],p.minutes)
  if(!Array.isArray(p.days)||!p.days.length||!p.days.every(d=>defaults.days.includes(d))||typeof p.zone!=='string')throw Error('Choose weekdays and timezone')
  for(const t of [p.start,p.finish,p.nyStart,p.nyEnd])if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Invalid trading hours')
  session(0,p)
  return p
}
export function statistics(trades,capital,equity,dd){
  const sum=(list,key)=>list.reduce((s,t)=>s+t[key],0)
  const win=trades.filter(t=>t.pnl>0),lose=trades.filter(t=>t.pnl<0)
  const profit=sum(win,'pnl'),loss=sum(lose,'pnl'),n=trades.length
  let wins=0,losses=0,w=0,l=0
  for(const t of trades){
    w=t.pnl>0?w+1:0;l=t.pnl<0?l+1:0
    wins=Math.max(wins,w);losses=Math.max(losses,l)
  }
  const breakdown={}
  for(const [name,key] of Object.entries({Side:t=>t.side,Month:t=>new Date(t.exit).toISOString().slice(0,7),Year:t=>new Date(t.exit).getUTCFullYear(),Session:t=>t.session})){
    const map=breakdown[name]={}
    for(const t of trades){
      const k=key(t),row=map[k]??={n:0,pnl:0}
      row.n++;row.pnl+=t.pnl
    }
  }
  return {stats:{'Return %':100*(equity/capital-1),Trades:n,'Gross profit':profit,'Gross loss':loss,'Win %':n?100*win.length/n:null,
    'Profit factor':loss?profit/-loss:null,Expectancy:n?(profit+loss)/n:null,'Avg win':win.length?profit/win.length:null,
    'Avg loss':lose.length?loss/lose.length:null,'Max DD %':dd*100,'Win streak':wins,'Loss streak':losses,Costs:sum(trades,'cost'),
    'Avg hours':n?sum(trades,'hours')/n:null},breakdown}
}
export function simulate(rows,p,start,limit,signals,atr,stress={}){
  const trades=[],curve=[],draw=[],open=[]
  const friction=(p.spread/2+p.slip)/100,fee=p.fee/100
  let cash=p.capital,peak=cash,dd=0,prior=cash,base=cash,day=-1,count=0,losses=0,until=0,halt=false,paused=false,blocked=0
  const funding=(x,t)=>x.price*x.units*p.carry/100*Math.max(0,t-x.entry)/31536000000
  function equity(price,t){
    return open.reduce((v,x)=>v+x.dir*(price-x.price)*x.units-funding(x,t),cash)
  }
  function close(x,raw,t,reason,ambiguous=false){
    const exitPrice=raw*(1-x.dir*friction),carry=funding(x,t),commission=exitPrice*x.units*fee
    const net=x.dir*(exitPrice-x.price)*x.units-commission-carry
    const pnl=net-x.fee
    cash+=net
    trades.push({...x,exit:t,exitPrice,reason,ambiguous,pnl,hours:(t-x.entry)/3600000,
      cost:carry+commission+x.fee+(x.raw+raw)*x.units*friction})
    open.splice(open.indexOf(x),1)
    losses=pnl<0?losses+1:0
    if(losses>=p.streak)halt=true
    until=i+p.cooldown+1
  }
  function gate(value){
    if(value<=base*(1-p.daily/100))paused=true
    if(value<=peak*(1-p.drawdown/100)||value<=0)halt=true
  }
  let i=start
  for(;i<limit;i++){
    const {t,o,h,l,c}=rows[i],next=end(t,p.minutes)
    if(Math.floor(t/86400000)!==day){
      day=Math.floor(t/86400000);base=prior;count=0;paused=false
    }
    for(const x of [...open]){
      if(x.dir*(o-x.stop)<=0)close(x,o*(1-x.dir*(stress.gap||0)),t,'Gap stop')
      else if(x.dir*(o-x.target)>=0)close(x,x.target,t,'Gap target')
      else if(i>start+(stress.delay||0)&&signals[x.dir===1?2:3](i-1-(stress.delay||0)))close(x,o,t,'Exit rule')
    }
    const eq=equity(o,t)
    gate(eq)
    const decision=i-1-(stress.delay||0)
    if(decision>=start&&i<limit-1&&!halt&&!paused&&i>=until&&open.length<p.positions&&count<p.perDay&&signals[4](decision)){
      const long=signals[0](decision),short=signals[1](decision)
      if(long&&short)blocked++
      const dir=long===short?0:long?1:-1
      if(dir&&(!stress.skip||i%stress.skip!==0)&&session(t,p)&&open.every(x=>x.dir===dir)){
        const {price,dist,stop,reward,target,unitLoss,qty,units}=sizeOrder(p,dir,o,eq,open,atr[decision])
        if(qty>0&&Number.isFinite(qty)&&dist>0&&reward>0&&stop>0&&target>0&&dir*(o-stop)>0){
          const entryFee=price*units*fee
          cash-=entryFee
          open.push({entry:t,signal:rows[decision].t,raw:o,dir,side:dir===1?'Long':'Short',price,qty,units,fee:entryFee,
            stop,initial:stop,target,risk:units*unitLoss,dist,session:entrySession(t),levels:[{t,stop}]})
          count++
        }else blocked++
      }
    }
    const sample=stress.observe&&{
      t,next,opening:equity(o,t),low:Math.min(equity(l,t),equity(h,t)),high:Math.max(equity(l,t),equity(h,t)),
      qty:open.reduce((n,x)=>n+x.qty,0),opened:open.some(x=>x.entry===t),active:open.length>0,exits:trades.length
    }
    for(const x of [...open]){
      const stop=x.dir===1?l<=x.stop:h>=x.stop
      const hit=x.dir===1?h>=x.target:l<=x.target
      if(stop||hit)close(x,stop?x.stop:x.target,t,stop?'Stop':'Target',stop&&hit)
      else if(i===limit-1)close(x,c,next,'Partition close')
      else{
        const best=x.dir===1?h:l
        let level=x.stop
        if(p.even&&x.dir*(best-x.price)>=p.even*x.dist)level=x.price
        if(p.trail){
          const trail=best*(1-x.dir*p.trail/100)
          if(x.dir*(trail-level)>0)level=trail
        }
        if(x.dir*(level-x.stop)>0){x.stop=level;x.levels.push({t:next,stop:level})}
      }
    }
    prior=equity(c,next)
    peak=Math.max(peak,prior)
    const depth=1-prior/peak
    dd=Math.max(dd,depth)
    gate(prior)
    curve.push(prior);draw.push(-100*depth)
    if(sample&&stress.observe({...sample,eq:prior,balance:cash,flat:!open.length,
      uncertain:trades.length>sample.exits,ambiguous:trades.slice(sample.exits).some(x=>x.ambiguous)},i))break
  }
  return {trades,curve,draw,blocked,halt,...statistics(trades,p.capital,prior,dd)}
}
export function run(rows,p,reveal,total){
  validate(p)
  const a=Math.floor(total*.6),b=Math.floor(total*.8)
  if(total<300||rows.length!==(reveal?total:b))throw Error('Insufficient or inconsistent dataset')
  const {signals,observations}=compile(rows,p,a)
  const atr=series(rows,'ATR',p.atr)
  if((p.stopMode==='ATR'||p.targetMode==='ATR')&&!Number.isFinite(atr[a-2]))throw Error('ATR warmup exceeds development partition')
  const parts=[[0,a],[a,b]]
  if(reveal)parts.push([b,total])
  return {observations,parts:parts.map(([start,limit])=>({start,limit,...simulate(rows,p,start,limit,signals,atr)}))}
}

export function sizeOrder(p,dir,o,eq,open,volatility){
  const friction=(p.spread/2+p.slip)/100,fee=p.fee/100
  const price=o*(1+dir*friction)
  const dist=p.stopMode==='ATR'?volatility*p.stop:price*p.stop/100
  const stop=price-dir*dist
  const reward=p.targetMode==='ATR'?volatility*p.target:p.targetMode==='Percent'?price*p.target/100:dist*p.target
  const target=price+dir*reward
  const atStop=stop*(1-dir*friction)
  const unitLoss=dir*(price-atStop)+fee*(price+atStop)
  const budget=p.sizing==='Equity %'?eq*p.size/100:p.size
  const desired=p.sizing==='Fixed units'?p.size:budget/unitLoss/p.multiplier
  const remaining=eq*p.exposure/100-open.reduce((s,x)=>s+x.units*o,0)
  const qty=Math.floor(Math.min(desired,remaining/(price*(1+fee)*p.multiplier))/p.lot)*p.lot
  const units=qty*p.multiplier
  return {price,dist,stop,reward,target,unitLoss,qty,units}
}
