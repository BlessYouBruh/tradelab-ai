import {stamp,dayKey} from './clock.mjs'
import {createSeriesMarkers,LineSeries} from './charts.mjs'
import {plot} from './plot.mjs'
import {label} from './frames.mjs'
const el=id=>document.getElementById(id)
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:6}):'—'
const utc=stamp
const show=(id,text)=>el(id).textContent=text
const periods=['Development','Validation','Final']
let graph
function paths(part){
  const c=el('paths'),ctx=c.getContext('2d')
  ctx.clearRect(0,0,c.width,c.height)
  for(const [series,y,color,name] of [[part.curve,0,'#56d8b5','Equity'],[part.draw,120,'#fb8899','Drawdown %']]){
    const lo=series.reduce((x,v)=>Math.min(x,v),Infinity),hi=series.reduce((x,v)=>Math.max(x,v),-Infinity)
    ctx.fillStyle=ctx.strokeStyle=color
    ctx.font='16px system-ui'
    ctx.fillText(name+'   '+fmt(lo)+' to '+fmt(hi),12,y+18)
    ctx.beginPath()
    series.forEach((v,i)=>ctx.lineTo(12+976*i/(series.length-1),y+33+74*(hi-v)/(hi-lo||1)))
    ctx.stroke()
  }
}
function visual(){
  const view=plot(el('tradeChart'))
  const markers=createSeriesMarkers(view.candles,[])
  const line=color=>view.chart.addSeries(LineSeries,{color,lineWidth:2,lineType:1,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false})
  const stop=line('#ff7484'),target=line('#46dabe')
  return (rows,trade)=>{
    markers.setMarkers([])
    stop.setData([]);target.setData([])
    if(!rows?.length){view.set([]);return}
    const exit=Math.min(trade?.exit??0,rows.at(-1).t)
    view.set(rows)
    if(!trade)return
    const long=trade.dir===1
    markers.setMarkers([
      {time:trade.entry/1000,position:long?'belowBar':'aboveBar',shape:long?'arrowUp':'arrowDown',color:long?'#4bddb3':'#ff8698',text:trade.side+' · rule'},
      {time:exit/1000,position:long?'aboveBar':'belowBar',shape:'circle',color:'#e4b975',text:trade.reason+' '+fmt(trade.pnl)}
    ])
    const levels=trade.levels.filter(x=>x.t<=exit).map(x=>({time:x.t/1000,value:x.stop}))
    if(levels.at(-1).time<exit/1000)levels.push({time:exit/1000,value:trade.stop})
    stop.setData(levels)
    target.setData(levels.map(x=>({...x,value:trade.target})))
    view.chart.timeScale().setVisibleRange({from:rows[Math.max(0,rows.findIndex(x=>x.t===trade.entry)-6)].t/1000,to:rows[Math.min(rows.length-1,rows.findIndex(x=>x.t===exit)+6)].t/1000})
  }
}
function rule(x){
  return x.items?'('+x.items.map(rule).join(' '+x.join+' ')+')':(x.frame?label(x.frame):'Primary')+' '+x.left+' ('+x.a+') '+x.op+' '+(x.right==='Number'?x.value:x.right+' ('+x.b+')')
}
export function display(record,rows){
  const {p,meta,result,reveal,viewed}=record
  let compare=el('compareCustom')
  if(!compare){
    compare=document.createElement('button');compare.id='compareCustom'
    compare.textContent='Edge Analyzer · test all available timeframes'
    el('summaryRun').after(compare)
  }
  compare.hidden=!rows||reveal||p.market==='Futures'
  compare.onclick=()=>window.dispatchEvent(new CustomEvent('customedge',{detail:{rows,meta,holdout:record.partitions[1][1],entry:{plans:[p],versions:[record.profile],exposed:viewed}}}))
  show('summaryRun',p.name+' · '+meta.venue+' '+meta.symbol+' '+label(meta.minutes)+' · '+utc(meta.from)+' to '+utc(meta.to)+' · '+p.market+' · '+(reveal?'Final exposed':'Final excluded')+(viewed?' · prior overlapping exposure':'')+' · exploratory only · WAIT'+(!rows?' · stored report, load identical history, then reselect report for chart':''))
  show('audit','Version '+record.profile+' · v'+record.app+'\n'+p.description+'\nDataset SHA-256 (included rows) '+meta.hash+'\n'+JSON.stringify(p,null,2))
  el('runBody').hidden=false
  el('tradeChart').hidden=!rows
  if(!graph&&rows)graph=visual()
  el('part').replaceChildren(...result.parts.map((x,i)=>new Option(periods[i]+' · '+utc(record.partitions[i][0]),i)))
  show('observations','Last included closed bar · historical only\n'+result.observations.map(x=>(x.matched?'Matched':'Missing')+' · '+x.group+' · '+rule(x.rule)).join('\n'))
  function update(){
    const part=result.parts[+el('part').value]
    paths(part)
    show('sample',(part.trades.length<30?'Small sample · ':'')+part.blocked+' skipped for conflict or size · '+part.trades.filter(x=>x.ambiguous).length+' ambiguous · '+(part.halt?'Risk halt':'No permanent halt')+' · USD')
    el('statistics').replaceChildren()
    for(const [key,value] of Object.entries(part.stats)){
      const card=document.createElement('div')
      card.className='metric'
      for(const [tag,text] of [['span',key],['strong',fmt(value)]]){
        const child=document.createElement(tag)
        child.textContent=text;card.append(child)
      }
      el('statistics').append(card)
    }
    show('breakdown',Object.entries(part.breakdown).map(([name,items])=>name+' · trades / net USD\n'+Object.entries(items).map(([k,v])=>k+'   '+v.n+' / '+fmt(v.pnl)).join('\n')).join('\n\n'))
    const slice=rows?.slice(part.start,part.limit)
    const select=el('trades')
    select.replaceChildren()
    for(const [i,x] of part.trades.entries())select.add(new Option(utc(x.entry)+' · '+x.side+' · '+fmt(x.pnl)+' USD',i))
    function inspect(){
      const x=part.trades[+select.value]
      if(rows)graph(slice,x)
      if(!x){show('tradeDetails','No simulated trades.');return}
      show('tradeDetails',x.side+' · '+rule(p.rules[x.side+' entry'])+'\nActive from '+utc(x.entry)+' @ '+fmt(x.price)+' through '+utc(x.exit)+' @ '+fmt(x.exitPrice)+
        '\nQuantity '+fmt(x.qty)+' × '+p.multiplier+' · estimated initial risk $'+fmt(x.risk)+' · costs $'+fmt(x.cost)+
        '\nStop '+fmt(x.initial)+' → '+fmt(x.stop)+' · target '+fmt(x.target)+' · '+x.reason+(x.ambiguous?' · both touched, stop first':'')+' · P&L $'+fmt(x.pnl))
    }
    select.onchange=inspect
    inspect()
  }
  el('part').onchange=update
  update()
}
