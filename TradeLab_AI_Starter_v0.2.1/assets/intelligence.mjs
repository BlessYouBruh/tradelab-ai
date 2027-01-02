import {LineSeries,createSeriesMarkers} from './charts.mjs'
import {scanner,registry} from './patterns.mjs'
import {roll} from './frames.mjs'
import {journal} from './alerts20.mjs'
import {stamp} from './clock.mjs'
import {consensus,intervals} from './fusion.mjs'
export function scenario(pos){
 return {stop:pos.entry+pos.side*pos.stop,goal:pos.entry+pos.side*pos.goal}
}
export function segment(e,line){
 const a=e.anchors[0],i=a.i+(e.end-a.t)/(60000*e.minutes)
 return [{time:a.t/1000,value:line.base+a.i*line.slope},{time:e.available/1000-60,value:line.base+i*line.slope}]
}
export function intelligence(root){
 const j=journal({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)}),p=j.prefs
 root.innerHTML=`<div class="flow"><strong>Pattern intelligence</strong><label>Interval<select id="unit20"></select></label><label>Overlay<select id="focus20"><option value="">All patterns</option></select></label>
 <label><input id="marks20" type="checkbox" checked> Markers</label>
 <label><input id="enable20" type="checkbox"> Practice alerts</label></div>
 <small id="shape21"></small><p id="fact20"></p>
 <details><summary id="notice20">Alert controls</summary>
 <small>Replay or generated demo only. No native futures stream. Enable each session. Filter also applies to routine pattern alerts. Risk and failure events bypass cooldown. Pause by unchecking alerts.</small>
 <div class="flow"><label>Cooldown minutes<input id="cool20" type="number" min="0" max="150"></label><label><input type="checkbox" id="forming20"> Forming</label><label><input type="checkbox" id="sound20"> Chime</label><label>Volume<input type="range" min="0" max="100" id="volume20"></label>
 <button id="os20">Enable device notices</button><button id="read20">Mark read</button><button id="clear20">Clear</button><button id="export20">Export metadata</button></div><small id="permission20" role="status"></small><p style="white-space:pre-line" id="history20"></p></details>
 <details><summary>Recent detections · closed bars</summary><p id="recent20" style="white-space:pre-line"></p></details>`
 const el=id=>root.querySelector('#'+id+'20')
 const enable=el('enable')
 for(const x of registry)el('focus').add(new Option(x.id+' '+x.aliases,x.id))
 for(const m of intervals)el('unit').add(new Option(m+'m',m))
 let audio,os=false,markers,meta,events=[],previous,pushes,latest={},strategy
 const describe=e=>(e.source==='Synthetic'?'Demo':e.source==='FirstRate'?'Historical replay':e.source||'Practice')+' · '+stamp(e.available,'America/Toronto')+' Toronto · '+e.contract+(e.minutes?' '+e.minutes+'m':'')+' · '+e.id+' '+e.state+' '+(e.side>0?'↑':e.side<0?'↓':'—')
 function refresh(){
  el('notice').textContent='Practice alerts · '+j.history.filter(e=>!e.read).length+' unread'+(j.saved?'':' · storage unavailable')
  el('history').textContent=j.history.map(describe).join('\n')
 }
 refresh()
 el('read').onclick=()=>{j.read();refresh()}
 el('clear').onclick=()=>{j.clear();refresh()}
 el('export').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(j.history.map(({uid,...x})=>x))],{type:'application/json'}))
  a.download='practice-events.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 el('os').onclick=async()=>{
  try{os=!os&&await Notification.requestPermission()==='granted'}catch{os=false}
  el('permission').textContent=os?'Practice notifications enabled':'Disabled or unavailable'
 }
 function arm(){try{if(enable.checked&&p.sound){audio??=new AudioContext();audio.resume().catch(()=>{})}}catch{}}
 enable.onchange=arm
 let last=0
 function ping(){
  refresh()
  if(Date.now()-last<2500)return
  last=Date.now()
  try{
   if(os)new Notification('TradeLab practice',{body:'Review the local alert panel.'})
   if(audio&&p.sound){
    const o=audio.createOscillator(),g=audio.createGain()
    g.gain.value=Math.min(1,Math.max(0,p.volume/100))*.12
    g.gain.linearRampToValueAtTime(0,audio.currentTime+.14)
    o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.15)
   }
  }catch{}
 }
 let guides=[],pivots=[],unit=1,series,lines=[],pos,observed='',closed=0
 function draw(){
  const a=events.filter(e=>e.minutes===p.minutes&&(!p.filter||e.id===p.filter))
  for(const line of lines)series.removePriceLine(line)
  lines=[]
  function level(price,title,color){
   if(series&&el('marks').checked&&Number.isFinite(price))lines.push(series.createPriceLine({price,title,color,lineWidth:1,lineStyle:2}))
  }
  if(pos){
   level(pos.entry,'Sim fill','#aaa')
   level(scenario(pos).stop,'Stop','#ff906b')
   level(scenario(pos).goal,'Goal','#72e6de')
  }
  const shape=el('marks').checked&&a.findLast(e=>e.upper&&e.lower&&e.anchors.length)
  const neck=shape&&['double','triple','shoulders'].includes(shape.id)
  guides.forEach((s,i)=>s.setData(shape?segment(shape,i?shape.lower:shape.upper):[]))
  const caption=shape?shape.id+' · '+shape.state+' · '+(neck?(shape.hypothesis>0?'upper':'lower')+' neckline':'fitted bounds')+' · observed '+stamp(shape.available,'America/Toronto')+' Toronto · historical geometry, dots mark confirmed pivots':''
  root.querySelector('#shape21').textContent=caption
  if(shape&&!pos&&['break','pending','retest','failed','invalidated'].includes(shape.state)){
   level(shape.level,shape.state,'#72e6de')
   level(shape.invalidation,'Invalidation','#ff906b')
  }
  const focus=[]
  for(let i=a.length-1;i>=0&&focus.length<5;i--){
   const e=a[i]
   if(!focus.length||focus[0].available-e.available>=18*60000)focus.unshift(e)
  }
  const dots=pivots.filter(x=>x.m===p.minutes).slice(-6).map(x=>({time:x.t/1000,position:x.side>0?'aboveBar':'belowBar',shape:'circle',size:.55,color:'#e8d99c'}))
  markers?.setMarkers(el('marks').checked?focus.map(e=>({time:e.available/1000-60,position:e.side>0?'belowBar':'aboveBar',shape:e.side>0?'arrowUp':e.side<0?'arrowDown':'circle',color:e.side<0?'#ff906b':'#72e6de',text:e.id+(e.state==='confirmed'?'':' '+e.state)})).concat(dots).sort((a,b)=>a.time-b.time):[])
  const detail=e=>describe(e)+' · level '+e.level.toFixed(2)+' · invalidation '+(e.invalidation?.toFixed(2)??'—')+' · ATR '+e.atr.toFixed(2)+' · age '+e.age
  el('recent').textContent=a.slice(-40).reverse().map(detail).join('\n')
  el('fact').textContent=(a.length?'Latest · '+detail(a.at(-1)):'No matches yet · 14 closed bars required')+' | '+intervals.map(m=>m+'m '+(latest[m]??'warming')).join(' · ')+observed+' | Geometry only. No validated forecast.'
 }
 for(const [k,id,prop] of [['minutes','unit','value'],['filter','focus','value'],['cool','cool','value'],['volume','volume','value'],['sound','sound','checked'],['forming','forming','checked']]){
  const input=el(id);input[prop]=p[k]
  if(id==='focus'&&input.selectedIndex<0){input.selectedIndex=0;p.filter=''}
  input.onchange=()=>{if(!input.validity.valid){input[prop]=p[k];return}if(id==='unit')observed='';p[k]=typeof p[k]==='number'?+input[prop]:input[prop];j.save();arm();draw()}
 }
 el('marks').onchange=draw
 function reset(chart,m,name,minutes){
  unit=minutes;pivots=[]
  if(!guides.length)guides=['#ff906b','#72e6de'].map(color=>chart.chart.addSeries(LineSeries,{color,lineWidth:1,lineStyle:2,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false,autoscaleInfoProvider:()=>null}))
  series=chart.candles;closed=0;pos=null;observed='';meta=m;strategy=name;events=[];previous=null;latest={}
  markers??=createSeriesMarkers(chart.candles,[])
  pushes=intervals.map(minutes=>scanner({contract:m.key,source:m.source||'FirstRate',revision:m.digest,minutes}))
  draw()
 }
 function advance(rows,book){
  let sent=false
  pos=book.position
  if(book.trades.length>closed){
   closed=book.trades.length
   const t=rows.at(-1).t+60000
   sent=j.send({id:book.trades.at(-1).reason,state:'closed',contract:meta.key,source:meta.source||'FirstRate',minutes:unit,available:t,detected:t,side:0,uid:JSON.stringify([meta.key,meta.digest,strategy,t,'closed'])},enable.checked)
  }
  intervals.forEach((m,i)=>{
   if(rows.length%m)return
   const b=roll(rows.slice(-m),1,m)[0],x=pushes[i](b)
   if(x.pivot)pivots.push({...x.pivot,m})
   if(!x.ready)return
   if(m===p.minutes){
    const c=x.ctx
    observed=' | '+m+'m trend '+(c.trend>0?'up':c.trend<0?'down':'flat')+' · 5-bar change '+c.momentum.toFixed(2)+' · ATR '+c.atr.toFixed(2)+' · '+(b.c>=c.vwap?'above / at':'below')+' session VWAP · volume '+b.v
   }
   const s=consensus(x.events)
   latest[m]=s===1?'↑':s===-1?'↓':s||'neutral'
   for(const e of x.events){
    events.push(e)
    if(m===p.minutes&&j.send(e,enable.checked))sent=true
   }
  })
  if(previous!==book.status){
   previous=book.status
   const t=rows.at(-1).t+60000
   if(j.send({id:'strategy',state:previous,revision:strategy,contract:meta.key,source:meta.source||'FirstRate',minutes:unit,available:t,detected:t,side:0,uid:JSON.stringify([meta.key,meta.digest,strategy,t,previous])},enable.checked))sent=true
  }
  draw();if(sent)ping()
 }
 const watch=document.getElementById('watch20'),note=document.getElementById('watchnote20')
 const lastStatus=new Map()
 window.addEventListener('watch20',({detail:{contract,state,source}})=>{
  const before=lastStatus.get(contract)
  lastStatus.set(contract,state)
  if(!watch.checked||source==='CFD'&&(!before||before===state))return
  const t=Date.now()
  note.textContent=stamp(t)+' · '+source+' · '+contract+' · '+state
  if(j.send({uid:[contract,t,state].join('|'),id:state,state:'review',contract,minutes:0,available:t,source},true))ping()
 })
 return {reset,advance,close(){enable.checked=false;events=[];pivots=[];audio?.close().catch(()=>{});audio=null;el('permission').textContent='';guides.forEach(s=>s.setData([]));markers?.setMarkers([]);os=false}}
}
