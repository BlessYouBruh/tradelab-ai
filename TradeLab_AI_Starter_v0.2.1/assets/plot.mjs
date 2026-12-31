import {createChart,CandlestickSeries,HistogramSeries} from './charts.mjs'
const up='#45d5b0',down='#ff7888'
export function plot(host){
  const box=host.querySelector('.plot'),legend=host.querySelector('output')
  const zone=host.querySelector('select')
  zone.add(new Option('Philippines','Asia/Manila'))
  const format=t=>new Date(t*1000).toLocaleString('en-GB',{timeZone:zone.value||undefined,day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
  const chart=createChart(box,{autoSize:true,layout:{background:{color:'#0f1928'},textColor:'#adc0d6',attributionLogo:false},
    grid:{vertLines:{color:'#1a283a'},horzLines:{color:'#1a283a'}},
    timeScale:{timeVisible:true,secondsVisible:true,tickMarkFormatter:format,tickMarkMaxCharacterLength:18},
    localization:{timeFormatter:format}})
  const candles=chart.addSeries(CandlestickSeries,{upColor:up,downColor:down,wickUpColor:up,wickDownColor:down,borderVisible:false})
  candles.priceScale().applyOptions({scaleMargins:{top:.09,bottom:.26}})
  const volume=chart.addSeries(HistogramSeries,{priceScaleId:'volume',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false})
  volume.priceScale().applyOptions({scaleMargins:{top:.8,bottom:0}})
  let tail,hover
  const partial=new Map()
  function describe(){
    const b=hover||tail
    legend.textContent=b?format(b.time)+' · O '+b.open+'  H '+b.high+'  L '+b.low+'  C '+b.close+'  V '+b.v.toLocaleString('en-US',{maximumFractionDigits:6})+(b.partial==='observed'?' · observed trades only':b.partial?' · forming (partial)':' · closed'):'No candles loaded'
  }
  chart.subscribeCrosshairMove(e=>{
    const b=e.seriesData.get(candles)
    hover=b&&{...b,v:e.seriesData.get(volume)?.value??0,partial:partial.get(b.time)}
    describe()
  })
  zone.onchange=()=>{
    chart.applyOptions({localization:{timeFormatter:t=>format(t)},timeScale:{tickMarkFormatter:t=>format(t)}})
    describe()
  }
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
      partial.clear()
      for(const b of rows)if(b.partial)partial.set(b.t/1000,b.partial)
      candles.setData(rows.map(price))
      volume.setData(rows.map(size))
      tail=rows.length?price(rows.at(-1)):undefined
      hover=undefined
      describe()
    },
    update(bar,forming=true){
      if(!bar||tail&&bar.t/1000<tail.time)return
      tail={...price(bar),partial:forming}
      partial.set(tail.time,forming)
      candles.update(tail)
      volume.update(size(bar))
      describe()
    }
  }
}
