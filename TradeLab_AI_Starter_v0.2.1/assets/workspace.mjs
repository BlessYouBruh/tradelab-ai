import {bounds} from './bounds.mjs'
import {createChart,AreaSeries,CandlestickSeries} from './charts.mjs'
import {stamp} from './clock.mjs'
const id=k=>document.getElementById(k)
// Original monoline symbols. All icons are decorative companions to text labels.
const paths={
 chart:'M3 3v18h18M6 15l5-6 4 3 6-8',
 pulse:'M2 12h5l3-8 4 16 3-8h5',
 layers:'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
 compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-5-4-3 5-5 3 3-5 5-3Z',
 book:'M12 6C8 3 5 4 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7 0-10 2v14',
 arrow:'M5 19 19 5M6 5h13v13',
 plus:'M4 12h16M12 4v16',
 risk:'M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6l-8-3Zm-3 9 2 2 4-4',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
 play:'M7 4v16l13-8Z'
}
const icon=k=>'<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'
export function workspace(){
  const home=document.querySelector('section.guided[data-page=overview]')
  document.querySelector('.head h1').insertAdjacentHTML('afterbegin','<img width="33" height="33" src="assets/brand.svg" alt="">')
  const nav=document.querySelector('.nav')
  document.querySelector('.modeChoice').before(nav)
  const bar=document.querySelector('.betaBar')
  bar.prepend(id('connection'))
  bar.append(id('openBeta'))
  id('openBeta').insertAdjacentHTML('afterbegin',icon('book'))
  id('openCanada').insertAdjacentHTML('afterbegin',icon('chart'))
  id('about').querySelector('summary').after(Object.assign(document.createElement('img'),{src:'assets/brand.svg',width:44,alt:'TradeLab AI'}))
  id('sources').querySelector('summary').after(id('accessNote'))
  const markup=`
    <div class="dashTitle"><div><h2>Overview</h2><p id="dashToday"></p></div><div id="topActs"></div></div>
    <div class="desk">
      <section class="priceStudy"><div class="chartTitle"><div><span class="cap" id="studyLabel"></span><h3 id="studyName"></h3></div>
      <div id="ranges" aria-label="Displayed observations"><button value="30">30</button><button value="90">90</button><button value="180">180</button><button value="365">365</button><button value="0">All</button></div></div>
      <div class="quote"><strong id="studyClose"></strong><span id="studyDelta"></span></div>
      <div class="lens"><span id="studyTime"></span><button id="studyKind" class="secondary">Candles</button><button class="secondary" id="fitHome">Fit</button></div><div id="studyLine"></div>
      <div class="chartCaption"><span id="seriesInfo"></span><a href="https://www.tradingview.com/" rel="noreferrer" target="_blank">TradingView ↗</a></div></section>
      <aside class="summaryGrid" id="overviewStats"><div class="asideHeading">${icon('pulse')} Strategy monitor</div>
      <div class="statusRow"><span>Live decision</span><b>WAIT</b></div>
      <div id="deskVerdict"></div><div id="deskHealth"></div><div id="deskRisk"></div><div id="deskAction"></div></aside>
    </div>
    <div class="lowerDesk"><section><div class="asideHeading">${icon('time')} Recent research</div><div id="activity"></div></section>
    <section><div class="asideHeading">${icon('layers')} Workspace</div><div id="shortcuts"></div></section></div>
    <details id="marketStatus"><summary>Market connection &amp; data coverage</summary></details>`
  const fresh=document.createElement('div')
  fresh.innerHTML=markup
  const health=home.querySelector('.healthHome')
  const go=home.querySelectorAll('.quick [data-go]')
  const move=(key,...items)=>fresh.querySelector('#'+key).append(...items.map(k=>typeof k==='string'?id(k):k))
  move('topActs','demoNow','begin')
  move('deskVerdict','homeStrategy','homeVerdict','nextStep')
  move('deskRisk','homeRisk','homeProp')
  move('deskHealth',health)
  move('deskAction','paperOpen')
  move('shortcuts','discoverGuide',...go)
  move('marketStatus','homePrice','homeFeed','homeCoverage','homeData')
  home.replaceChildren(...fresh.children)
  id('begin').innerHTML=icon('plus')+'New strategy'
  id('demoNow').innerHTML=icon('play')+'Run a demo'
  id('paperOpen').innerHTML='Paper trading'+icon('arrow')
  ;[...id('shortcuts').children].forEach((b,i)=>b.innerHTML=icon(['compass','risk','pulse'][i])+['Discover strategies','Simulate a challenge','Open live market'][i]+icon('arrow'))
  let points=[],label='Synthetic example',interval=180
  const tick=t=>{
    const s=stamp(t*1000),step=points.length>1?points[1].time-points[0].time:86400
    return step<60?s.slice(11,19):step<86400?s.slice(5,16):s.slice(2,10)
  }
  const chart=createChart(id('studyLine'),{autoSize:true,layout:{background:{color:'transparent'},textColor:'#a5a5af',fontFamily:'Inter, sans-serif',fontSize:12,attributionLogo:false},
    grid:{vertLines:{visible:false},horzLines:{color:'#333337',style:2}},rightPriceScale:{borderVisible:false,scaleMargins:{top:.11,bottom:.08}},
    timeScale:{borderVisible:false,rightOffset:0,tickMarkFormatter:tick,tickMarkMaxCharacterLength:12},
    localization:{timeFormatter:t=>stamp(t*1000)},crosshair:{vertLine:{color:'#80bbc2'},horzLine:{color:'#80bbc2'}}})
  const area=chart.addSeries(AreaSeries,{lineColor:'#88dfe6',lineWidth:2,topColor:'rgba(107,209,221,.21)',bottomColor:'rgba(107,209,221,0)',priceLineVisible:false,lastValueVisible:false,crosshairMarkerRadius:4})
  const constrain=bounds(chart,id('studyLine'))
  const bars=chart.addSeries(CandlestickSeries,{visible:false,upColor:'#87cdb5',downColor:'#d98282',borderVisible:false,wickUpColor:'#87cdb5',wickDownColor:'#d98282'})
  let candle=false
  id('studyKind').onclick=()=>{candle=!candle;bars.applyOptions({visible:candle});area.applyOptions({visible:!candle});id('studyKind').textContent=candle?'Line':'Candles'}
  id('fitHome').onclick=()=>chart.timeScale().fitContent()
  function quote(b,historical=false){
    if(!b||!points.length)return
    id('studyClose').textContent=b.value.toLocaleString('en-CA',{minimumFractionDigits:2,maximumFractionDigits:Math.abs(b.value)<10?5:2})
    const change=(b.value/points[0].value-1)*100
    const delta=id('studyDelta')
    delta.textContent=Number.isFinite(change)?(change>0?'＋':'')+change.toFixed(2)+'% from first close':'—'
    delta.className=change>=0?'good':'bad'
    id('studyTime').title=stamp(b.time*1000)
    id('studyTime').textContent=(historical?'Cursor':'Last closed')+' · '+stamp(b.time*1000).slice(0,19)
  }
  function draw(){
    if(!points.length)return
    constrain(points.length)
    area.setData(points)
    bars.setData(points)
    quote(points.at(-1))
    chart.timeScale().fitContent()
  }
  let source=[]
  function select(){
    points=source.slice(-interval)
    for(const b of id('ranges').children)b.setAttribute('aria-pressed',String(+b.value===interval))
    id('seriesInfo').textContent=points.length?points.length+' closes · Final 20% excluded':''
    draw()
  }
  function chartData(rows,meta){
    source=rows.map(b=>({time:b.t/1000,value:b.c,open:b.o,close:b.c,high:b.h,low:b.l}))
    label=meta?.symbol==='Synthetic'||!meta?'Synthetic example':meta.venue+' · '+meta.symbol
    id('studyName').textContent=label
    id('studyLabel').textContent=meta?.preview?'PRIVATE PREVIEW · NO EXECUTION':meta?'RESEARCH HISTORY':'DEMO SERIES · NO LIVE PRICES'
    select()
  }
  for(const b of id('ranges').children){b.title=b.value==='0'?'All included closes':'Last '+b.value+' closes';b.onclick=()=>{interval=+b.value;select()}}
  chart.subscribeCrosshairMove(e=>{const b=e.seriesData.get(candle?bars:area);quote(b?{time:b.time,value:b.close??b.value}:points.at(-1),!!b)})
  const demo=syntheticFixture()
  chartData(demo.slice(0,Math.floor(.8*demo.length)))
  let previous={rows:demo.slice(0,Math.floor(.8*demo.length))}
  window.addEventListener('previewbars',e=>{
    const data=e.detail||previous
    if(data)chartData(data.rows,e.detail?{...data.meta,preview:true}:data.meta)
    else window.dispatchEvent(new CustomEvent('researchbars'))
  })
  window.addEventListener('researchbars',e=>{
    previous=e.detail
    if(e.detail)return chartData(e.detail.rows,e.detail.meta)
    source=points=[]
    area.setData([]);bars.setData([]);constrain(0)
    id('studyName').textContent='No matching history loaded'
    id('studyLabel').textContent='RESEARCH HISTORY'
    for(const key of ['studyClose','studyDelta','studyTime','seriesInfo'])id(key).textContent=''
  })
  function activity(){
    const box=id('activity')
    box.replaceChildren()
    for(const option of [...id('guideHistory').options].slice(1,4)){
      const button=document.createElement('button')
      const date=Date.parse(option.value.slice(0,24))
      button.textContent=option.textContent.slice(25)||option.textContent
      const time=document.createElement('span')
      time.textContent=Number.isFinite(date)?stamp(date).slice(0,16):'Saved report'
      button.append(time)
      button.onclick=()=>{showView('research');id('guideHistory').value=option.value;id('guideHistory').dispatchEvent(new Event('change'))}
      box.append(button)
    }
    if(!box.children.length){
      box.textContent='No saved studies yet. Run a demo to explore a full research report.'
      const help=document.createElement('button')
      help.id='startGuide';help.textContent='Getting started ↗'
      help.onclick=()=>{if(id('betaTools').hidden)id('openBeta').click();id('tour').open=true;id('tour').scrollIntoView()}
      box.append(help)
    }
    id('dashToday').textContent=stamp(Date.now()).slice(0,10)+'   /   Research workspace'
  }
  new MutationObserver(activity).observe(id('guideHistory'),{childList:true})
  activity()
  window.addEventListener('displayzone',()=>{activity();chart.applyOptions({localization:{timeFormatter:t=>stamp(t*1000)},timeScale:{tickMarkFormatter:tick}});quote(points.at(-1))})
  new MutationObserver(()=>{if(!home.hidden)requestAnimationFrame(()=>chart.timeScale().fitContent())}).observe(home,{attributes:true,attributeFilter:['hidden']})
}
