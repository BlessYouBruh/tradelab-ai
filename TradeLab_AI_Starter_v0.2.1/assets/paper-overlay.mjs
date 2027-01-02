import {planned} from './edge.mjs'
import {createSeriesMarkers} from './charts.mjs'
import {bucket} from './frames.mjs'
export function paperOverlay({candles}){
  const layer=createSeriesMarkers(candles,[])
  let lines=[],prior=''
  return (a,rows,m)=>{
    const x=a?.position,marks=[],available=new Set(rows.map(b=>b.t))
    let last
    for(const e of a?.events.slice(-150)||[]){
      const t=bucket(e.t,m)
      if(!available.has(t))continue
      const mark=(text,shape,color,position)=>marks.push({time:t/1000,text,shape,color,position})
      const regime=e.regime?.[0]
      if(last&&regime!==last&&regime!=='Unknown')mark(regime,'circle','#ac9aff','aboveBar')
      last=regime
      if(e.kind==='Signal')mark('Study '+e.state,'circle','#83dce5','aboveBar')
      if(e.kind==='Entry')mark('Paper '+e.side,e.dir===1?'arrowUp':'arrowDown','#87cdb5','belowBar')
      if(e.kind==='Exit')mark('Paper exit','square','#ffad71','aboveBar')
    }
    layer.setMarkers(marks.sort((a,b)=>a.time-b.time))
    const key=x&&rows.length?[x.price,x.stop,x.target,x.initial,x.qty,x.side].join('|'):''
    if(key===prior)return
    prior=key
    for(const line of lines)candles.removePriceLine(line)
    lines=[]
    if(key)for(const [price,title,color] of [[x.price,'Paper '+x.side+' '+x.qty,'#83dce5'],[x.stop,'Stop','#d98282'],[x.target,'Target · '+(planned(x)==null?'R unavailable':planned(x).toFixed(1)+'R gross'),'#87cdb5']]){
      lines.push(candles.createPriceLine({price,title,color,lineWidth:1,lineStyle:2,axisLabelVisible:true}))
    }
  }
}
