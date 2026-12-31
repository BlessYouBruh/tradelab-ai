import {defaults,validate} from './simulator.mjs'
import {leaf} from './rules.mjs'
export const templates={
  Trend:{entry:'trend',exit:'below',period:20},
  Breakout:{entry:'high',exit:'low',period:20},
  'Mean reversion':{entry:'dip',exit:'recover',period:14}
}
export function strategy(g){
  const rule=(k)=>({...leaf(),b:g.period,a:g.period,...({
    trend:{right:'EMA'},high:{right:'Previous high'},dip:{left:'RSI',right:'Number',value:30,op:'<'},
    below:{right:'EMA',op:'<'},low:{right:'Previous low',op:'<'},recover:{left:'RSI',right:'Number',value:50,op:'>'}
  })[k]})
  if(!['trend','high','dip'].includes(g.entry)||!['below','low','recover'].includes(g.exit))throw Error('Choose a supported entry and exit.')
  return validate({...structuredClone(defaults),symbol:g.symbol,minutes:g.minutes,name:g.name,capital:g.capital,
    cooldown:g.cooldown??0,size:g.size,stop:g.stop,target:g.reward,rules:{
      'Long entry':{join:'AND',items:[rule(g.entry)]},'Long exit':{join:'AND',items:[rule(g.exit)]}}})
}
export function suggestions(p,r){
  const slower=r.validation.cost>0&&r.validation.ret<=0||r.stats.n>30
  const first=slower?{why:'Fewer repeat entries may reduce trading costs.',patch:{cooldown:p.cooldown+3}}:
    {why:'A closer stop may change the size of losing trades.',patch:{stop:p.stop*.9}}
  const second=r.stats.dd>=10?{why:'A tighter stop may reduce deep declines.',patch:{stop:p.stop*.8}}:
    {why:'A smaller target tests how dependent the result is on large wins.',patch:{target:p.target*.8}}
  return [first,second].map(({why,patch})=>({why,p:{...structuredClone(p),...patch,name:p.name+' · '+Object.keys(patch)[0]+' '+Number(Object.values(patch)[0].toFixed(2))}}))
}
export function verdict(r){
  const s=r.stats,v=r.validation
  if(s.n<30||v.trades<10||r.segments.length<3)return 'Insufficient data'
  if(v.ret<=0||s.net<=0||r.stress.at(-1).ret<=0)return 'Needs improvement'
  if(s.top>50||r.sweep.some(x=>x.fragile)||r.segments.filter(x=>x.test.ret>0).length<=r.segments.length/2)return 'Unstable performance'
  return 'Ready for further validation'
}
export function explain(r){
  const s=r.stats,v=r.validation,a=r.devStats,k=r.stress.at(-1)
  const winners=r.segments.filter(x=>x.test.ret>0).length
  const worst=r.sweep.filter(x=>x.fragile).length
  const money=x=>x==null?'unavailable':'$'+x.toFixed(2)
  return [
    ['How much evidence is there?',s.n+' forward trades across '+r.segments.length+' periods. The unchanged rule made '+v.trades+' validation trades. We look for at least 30 forward trades, 10 validation trades and three periods before interpreting results.'],
    ['What worked and what failed?',winners+' of '+r.segments.length+' later periods gained money with the training selections. The original rule returned '+a.ret.toFixed(2)+'% while developing it and '+v.ret.toFixed(2)+'% on validation.'],
    ['Do costs matter?',money(v.cost)+' in modeled validation costs. With higher costs, delay and missed entries, the return was '+k.ret.toFixed(2)+'% instead of '+v.ret.toFixed(2)+'%. These changes were tested together.'],
    ['Could the result be fragile?',(s.top==null?'No winning trades to compare.':'The three largest wins made up '+s.top.toFixed(1)+'% of all forward gains.')+' '+worst+' of '+r.sweep.length+' tested settings showed an isolated peak. Reusing these dates can make a rule look better by chance.'],
    ['When did results weaken?',r.observations.filter(x=>x.includes('mean $')).join('\n')||'No closed trades to group.'],
    ['What next?',verdict(r)==='Insufficient data'?'Try a longer sample or more relevant data. Avoid tuning to a few trades.':'Check the rule on new dates. Test a single change at a time and compare after costs. No result authorizes a live trade.']
  ]
}
