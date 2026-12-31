import {leaf,series,entrySession,compile} from './rules.mjs'
import {validate} from './simulator.mjs'
import {experiment,standard,plan} from './quant.mjs'
import {challenges,checkProfile} from './challenge.mjs'

const and=(...items)=>({join:'AND',items})
const condition=(left,op,right,n=20,frame=0)=>({...leaf(),left,op,a:n,b:n,frame,
  right:typeof right==='number'?'Number':right,value:typeof right==='number'?right:0})
const higher=m=>m===1440?10080:m===240?1440:240
const session={zone:'America/New_York',session:'Custom',start:'09:30',finish:'16:00'}
const families=[
  ['Trend following',x=>[x.trend]],
  ['Moving-average pullback',x=>[x.trend,x.against('Close','EMA',5)]],
  ['Momentum',x=>[x.withTrend('RSI',x.long?60:40,14)]],
  ['Range breakout',x=>[x.cross('Close',x.bound,20)]],
  ['Mean reversion',x=>[x.against('RSI',x.long?30:70,14)]],
  ['Volatility expansion',x=>[condition('Body','>','ATR',14),x.withTrend('Close','Open')]],
  ['Previous high / low',x=>[x.withTrend('Close',x.bound,2)]],
  ['Session breakout',x=>[x.withTrend('Close',x.bound,6)],session],
  ['Volume confirmation',x=>[x.trend,condition('Volume','>','Average volume',20)]],
  ['Higher timeframe trend',x=>[x.trend,x.confirm]],
  ['Failed breakout',x=>[x.against(x.long?'Low':'High',x.opposite),x.withTrend('Close',x.opposite)]],
  ['Wick reversal',x=>[condition(x.long?'Lower wick':'Upper wick','>','Body'),x.withTrend('Close','Open')]]
]
function tools(side,m){
  const long=side==='Long',up=long?'>':'<',down=long?'<':'>'
  return {long,bound:long?'Previous high':'Previous low',opposite:long?'Previous low':'Previous high',
    withTrend:(a,b,n)=>condition(a,up,b,n),against:(a,b,n)=>condition(a,down,b,n),
    cross:(a,b,n)=>condition(a,long?'crosses above':'crosses below',b,n),
    trend:condition('Close',up,'EMA'),confirm:condition('Close',up,'EMA',8,higher(m))}
}
export function candidates(base,opts){
  validate(base)
  const {direction,limit,improve}=opts
  if(!Number.isInteger(limit)||limit<2||limit>16)throw Error('Choose 2 to 16 candidates.')
  if(!['Long','Short','Both'].includes(direction)||direction!=='Long'&&(base.symbol!=='Synthetic'||base.market==='Spot'))throw Error('Shorts require the synthetic margin exercise.')
  if(base.symbol!=='Synthetic'&&base.rules['Short entry'])throw Error('Short-side discovery is limited to synthetic exercises.')
  const all=[],seen=new Set()
  function add(title,p){
    const key=JSON.stringify({...p,name:''})
    if(seen.has(key)||all.length>=limit)return
    seen.add(key);all.push({title,p:structuredClone(p)})
  }
  const sides=['Long','Short']
  if(!improve){
    for(const [title,make,patch] of families){
      if(patch&&base.minutes>=1440)continue
      const rules={}
      for(const side of sides.filter(s=>direction==='Both'||direction===s)){
        const x=tools(side,base.minutes)
        rules[side+' entry']=and(...make(x))
        rules[side+' exit']=and(title==='Mean reversion'?x.withTrend('RSI',50,14):x.against('Close','EMA',10))
      }
      add(title,{...base,...patch,rules,name:title})
    }
  }else{
    add('Original',base)
    const change=(title,patch)=>add(title,{...base,...patch,name:base.name+' · '+title})
    const filter=(title,make,exit=false)=>{
      const rules=structuredClone(base.rules)
      for(const side of sides)if(rules[side+' entry']){
        const key=side+(exit?' exit':' entry'),rule=make(tools(side,base.minutes))
        rules[key]=rules[key]?{join:exit?'OR':'AND',items:[rules[key],rule]}:and(rule)
      }
      change(title,{rules})
    }
    change('Closer stop',{stop:base.stop*.8})
    change('Larger target',{target:base.target*1.2})
    change('Pause three extra candles',{cooldown:base.cooldown+3})
    filter('Slower trend filter',x=>x.withTrend('Close','EMA',40))
    filter('Exit on reversal',x=>x.against('Close','EMA',10),true)
    filter('Avoid large bodies',()=>condition('Body','<','ATR',14))
    filter('Confirm higher trend',x=>x.confirm)
    filter('Momentum entry',x=>x.withTrend('RSI',50,14))
    if(base.minutes<1440)change('New York entry hours',session)
    if(base.rules['Long entry']&&base.rules['Short entry'])for(const side of sides){
      const rules=structuredClone(base.rules)
      delete rules[side+' entry'];delete rules[side+' exit']
      change(side==='Long'?'Short only':'Long only',{rules})
    }
  }
  return all
}

// Patterns describe next-bar open-to-close returns in development only.
export function patterns(rows,m){
  const groups=new Map(),atr=series(rows,'ATR',14),ema=series(rows,'EMA',20),high=series(rows,'Previous high',20),low=series(rows,'Previous low',20)
  const vol=series(rows,'Average volume',20)
  const upper=compile(rows,{minutes:m,rules:{'Long entry':tools('Long',m).confirm}},rows.length).signals[0]
  for(let i=20;i<rows.length-1;i++){
    const b=rows[i],next=rows[i+1],d=new Date(next.t),move=100*(next.c/next.o-1)
    function observe(key){
      const g=groups.get(key)||{key,n:0,sum:0}
      g.n++;g.sum+=move;groups.set(key,g)
    }
    observe('All observations')
    observe(['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getUTCDay()])
    if(m<1440){observe(entrySession(next.t));observe(d.getUTCHours()+'h UTC')}
    if(b.c>ema[i])observe('Above trend')
    if(upper(i))observe('Above higher trend')
    if(b.c>rows[i-5].c)observe('Five-bar rise')
    if(b.h-b.l>atr[i])observe('Wide range')
    if(b.v>vol[i]&&vol[i]>0)observe('Above average volume')
    if(b.c>high[i])observe('High breakout')
    if(b.c<low[i])observe('Low breakout')
    if(b.h>high[i]&&b.c<high[i])observe('Failed high breakout')
    if(b.l<low[i]&&b.c>low[i])observe('Failed low breakout')
    if(Math.min(b.c,b.o)-b.l>Math.abs(b.c-b.o))observe('Lower wick exceeds body')
    if(b.h-Math.max(b.c,b.o)>Math.abs(b.c-b.o))observe('Upper wick exceeds body')
  }
  return [...groups.values()].map(({key,n,sum})=>({key,n,mean:sum/n}))
}
export const states=['Eligible for separate final validation','Worth further investigation','Fragile','Insufficiently evaluated','Rejected']
export function assess(r,o,runs=[]){
  const s=r.stats,v=r.validation,shock=r.stress.at(-1).ret
  const wins=r.segments.filter(x=>x.baseline.ret>0).length,windows=r.segments.length
  const unstable=r.sweep.filter(x=>x.fragile||x.ret<=0).length
  const failed=runs.filter(x=>x.state==='Failed').length
  const reasons=[]
  let tier=0
  function flag(level,why){tier=Math.max(level,tier);reasons.push(why)}
  if(Math.max(s.dd,v.dd)>o.maxDD)flag(4,'Exceeded the drawdown limit')
  if(failed)flag(4,'Historical account breach')
  if(s.n<30||v.trades<10||windows<3)flag(3,'Too few forward or validation trades')
  else if(v.exp<=0||s.expectancy<=0)flag(4,'No positive average profit after costs')
  if(shock<=0)flag(2,'Lost its edge under combined execution stress')
  if(s.top>50)flag(2,'Three wins supplied most gains')
  if(wins<=windows/2)flag(2,'The unchanged rule struggled across windows')
  if(unstable>=5)flag(2,'Nearby settings often failed')
  if(runs.some(x=>x.state==='Uncertain'||x.state==='Incomplete'))flag(1,'Account evidence is incomplete')
  if(o.repeated||o.synthetic||o.improve||!r.mc?.ci||r.mc.ci[0]<=0)flag(1,'Needs fresh evidence before final testing')
  return {tier,state:states[tier],reasons,wins,windows,unstable,shock}
}
export function compatible(a,b){
  const signature=x=>JSON.stringify([x.app,x.meta,x.plans,x.options,x.exposed])
  return signature(a)===signature(b)
}
export function settings(n,o){
  const c={...standard,train:Math.max(90,Math.floor(n/4)),test:Math.ceil(n/12),seed:o.seed}
  if(!Number.isInteger(o.budget)||o.budget<1||o.budget>30||!(o.maxDD>0&&o.maxDD<=100)||!['Consistency','Lower drawdown','After costs'].includes(o.objective))throw Error('Check objective, loss limit and search budget.')
  if(o.profile)checkProfile(o.profile)
  return {...c,cost:plan(n,c).cost+(o.profile?24000:0)}
}
export function search({rows,total,plans,options:o},notify=()=>{}){
  if(!Number.isSafeInteger(total)||total<300||total>11000||rows.length!==Math.floor(total*.8)||!plans.length||!Number.isInteger(o.limit)||plans.length>o.limit||o.limit>16)throw Error('Check history partition and candidate limit.')
  const c=settings(rows.length,o),results=[]
  let spent=0
  const observations=patterns(rows.slice(0,Math.floor(total*.6)),plans[0].p.minutes)
  for(const [index,{title,p}] of plans.entries()){
    if(spent+c.cost>o.budget*1e6){results.push({index,title,error:'Skipped · computation budget reached'});continue}
    spent+=c.cost
    try{
      const r=experiment(rows,p,{...c,balance:p.capital},null,f=>notify({progress:(index+f)/plans.length,text:'Checking '+(index+1)+' of '+plans.length+' · '+title}))
      const runs=o.profile?challenges(rows,p,o.profile):[]
      const {stats,validation,devStats,benchmark,mc}=r
      results.push({index,title,stats,validation,devStats,benchmark,ci:mc?.ci,failures:mc?.failures,runs,...assess(r,o,runs)})
    }catch(e){results.push({index,title,error:e.message})}
  }
  const order=x=>x.error?Infinity:o.objective==='Lower drawdown'?x.stats.dd:o.objective==='After costs'?-x.shock:-x.wins
  results.sort((a,b)=>(a.tier??5)-(b.tier??5)||order(a)-order(b)||a.index-b.index)
  return {results,observations,spent}
}
