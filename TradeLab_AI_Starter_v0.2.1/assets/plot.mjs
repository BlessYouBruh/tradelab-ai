import {bounds} from './bounds.mjs'
import {stamp,bindZone} from './clock.mjs'
import {createChart,CandlestickSeries,HistogramSeries} from './charts.mjs'
const up='#87cdb5',down='#d98282'
export function plot(host){
  const box=host.querySelector('.plot'),legend=host.querySelector('output')
  const zone=host.querySelector('#quoteClock')||host.querySelector('select')
  const format=t=>stamp(t*1000)
  const tick=t=>format(t).slice(5,19)
  const chart=createChart(box,{autoSize:true,layout:{background:{color:'#151518'},textColor:'#afafb9',attributionLogo:false},
    grid:{vertLines:{color:'#25252a'},horzLines:{color:'#25252a'}},
    timeScale:{timeVisible:true,secondsVisible:true,barSpacing:9,rightOffset:0,tickMarkFormatter:tick,tickMarkMaxCharacterLength:15},
    crosshair:{vertLine:{color:'#6b9da1'},horzLine:{color:'#6b9da1'}},rightPriceScale:{borderColor:'#303036'},localization:{timeFormatter:format}})
  const constrain=bounds(chart,box)
  const candles=chart.addSeries(CandlestickSeries,{upColor:up,downColor:down,wickUpColor:up,wickDownColor:down,borderVisible:false})
  candles.priceScale().applyOptions({scaleMargins:{top:.09,bottom:.26}})
  const volume=chart.addSeries(HistogramSeries,{priceScaleId:'volume',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false})
  volume.priceScale().applyOptions({scaleMargins:{top:.8,bottom:0}})
  let tail,hover
  const partial=new Map()
  const priceText=n=>n.toLocaleString('en-US',{maximumFractionDigits:6})
  function describe(){
    const b=hover||tail
    legend.title=b?format(b.time):''
    legend.textContent=b?(hover?'Historical cursor · ':'Latest · ')+format(b.time)+' · O '+priceText(b.open)+'  H '+priceText(b.high)+'  L '+priceText(b.low)+'  C '+priceText(b.close)+'  V '+b.v.toLocaleString('en-US',{maximumFractionDigits:6})+(b.partial==='observed'?(host.id==='onlineGraph'?' · sampled quotes':' · observed trades only'):b.partial?' · forming (partial)':' · closed'):'No candles loaded'
  }
  chart.subscribeCrosshairMove(e=>{
    const b=e.seriesData.get(candles)
    hover=b&&{...b,v:e.seriesData.get(volume)?.value??0,partial:partial.get(b.time)}
    describe()
  })
  bindZone(zone,()=>{
    chart.applyOptions({localization:{timeFormatter:t=>format(t)},timeScale:{tickMarkFormatter:t=>tick(t)}})
    describe()
  })
  host.querySelector('.expand').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await host.requestFullscreen()
  }
  host.querySelector('.fit').onclick=()=>chart.timeScale().fitContent()
  const price=b=>({time:b.t/1000,open:b.o,high:b.h,low:b.l,close:b.c,v:b.v,partial:b.partial})
  const size=b=>({time:b.t/1000,value:b.v,color:(b.c>=b.o?up:down)+'80'})
  return {
    chart,candles,
    set(rows){
      constrain(rows.length);partial.clear()
      for(const b of rows)if(b.partial)partial.set(b.t/1000,b.partial)
      candles.setData(rows.map(price))
      volume.setData(rows.map(size))
      tail=rows.length?price(rows.at(-1)):undefined
      hover=undefined
      describe()
    },
    update(bar,forming=true){
      if(!bar||tail&&bar.t/1000<tail.time)return
      if(!tail||bar.t/1000>tail.time)constrain()
      tail={...price(bar),partial:forming}
      partial.set(tail.time,forming)
      candles.update(tail)
      volume.update(size(bar))
      describe()
    }
  }
}
