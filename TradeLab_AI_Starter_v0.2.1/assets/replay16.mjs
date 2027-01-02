import {intelligence} from './intelligence.mjs'
import {plot} from './plot.mjs'
import {decisions,context,ledger,step,policy} from './session16.mjs'
import {cleanDays,summary} from './contract-study.mjs'
import {stamp} from './clock.mjs'

const el=k=>document.getElementById(k)
const put=(k,v)=>el(k).textContent=v
export function installReplay(bridge){
 const modal=document.createElement('dialog')
 modal.id='practice16'
 modal.setAttribute('aria-labelledby','replayTitle16')
 modal.innerHTML=`<div class="actions"><span class="cap" id="practiceMode">HISTORICAL SIMULATION · CLOSED MINUTES</span><button id="close16" class="secondary">Close replay</button></div>
 <h2 id="replayTitle16">Historical practice</h2><p id="reading16"></p>
 <div id="loaded16" hidden>
 <div class="flow"><label>Toronto morning<select id="day16"></select></label>
 <label>Minutes per second<select id="speed16"><option>1</option><option>2</option><option selected>5</option><option>10</option><option>20</option></select></label>
 <button id="play16">Play</button><button id="step16" class="secondary">Step +1</button><button class="secondary" id="reset16">Reset</button>
 <label><input type="checkbox" id="auto16" checked> Follow rules automatically</label></div>
 <div id="chart16"><div class="flow"><select aria-label="Chart timezone"></select><button class="fit secondary">Fit</button><button class="expand secondary">Fullscreen</button><output></output></div><div class="plot"></div></div>
 <div id="lens20"></div><h3 id="decision16" role="status"></h3><p id="market16"></p><p id="book16"></p>
 <div class="actions"><button id="accept16">Take setup</button><button id="flat16" class="secondary">Exit next open</button></div>
 <p id="log16"></p><small>Practice only. Uncheck automatic to take or skip matched entries. Switching session or mode resets positions. Stops first if both touched. Profile starts fresh each morning. No tick history, live feed, orders or forward evidence. Chart by TradingView.</small>
 </div>`
 document.body.append(modal)
 const lens=intelligence(el("lens20"))
 let solo,chart,request,days,meta,r,x,p,a,visible,book,timer,match
 const pause=()=>{clearInterval(timer);timer=null;put('play16','Play')}
 function render(){
  const pos=book.position,i=visible.length
  const risk=summary(book.trades,a,1)
  put('reading16',i+' / 150 · '+(i?'Through minute starting '+stamp(visible.at(-1).t):'Ready · press Play or Step')+(meta.source==='Synthetic'?' · Generated demo':' · Historical only'))
  put('decision16',book.status+' · '+book.reason+(book.pending?' · queued for next open':''))
  const side=pos?.side||(book.status==='BUY'?1:book.status==='SELL'?-1:0)
  const move=i>=6?visible[i-1].c-visible[i-6].c:0
  const support=side&&move?(side*move>0?'5m move supports direction':'5m move opposes direction'):'No directional confirmation'
  const setup=!pos&&match?.side&&['BUY','SELL'].includes(book.status)?' · Next open unknown. Stop '+(Math.max(1,Math.round(match.width*4))/4)+' pts, target '+(Math.max(1,Math.round(match.width*x.target*4))/4)+' pts · planned '+x.target+'R':''
  put('market16',context(visible)+' · '+support+setup+' · Descriptive only, no validated prediction.')
  put('book16',(pos?(pos.side>0?'Long ':'Short ')+pos.left+' · entry '+pos.entry+' · stop '+(pos.entry+pos.side*pos.stop)+' · target '+(pos.entry+pos.side*pos.goal)+' · marked net $'+pos.mark:'Flat')+' · Closed net $'+book.pnl+' · '+book.trades.length+' trades · '+(a.profile?a.profile.product+(risk.screen?' · check limits':' · partial checks only'):'No firm selected'))
  put('log16',book.trades.map((t,j)=>(j+1)+'. '+(t.side>0?'Long':'Short')+' · '+t.reason+(t.partial?' after partial':'')+' · $'+t.pnl.toFixed(2)+(t.ambiguous?' (ambiguous)':'')).join('   |   '))
  el('accept16').disabled=!!book.pending||!['BUY','SELL'].includes(book.status)
  el('flat16').disabled=!pos||!!pos.exit
  el('play16').disabled=el('step16').disabled=i===150
 }
 function reset(){
  pause();visible=[];book=ledger();match=null
  chart.set([]);lens.reset(chart,meta,JSON.stringify([r.when||'scan',p.minutes,p.stop,a.pattern,x.target,a.size]),p.minutes);render()
  for(const k of ['accept16','flat16'])el(k).hidden=solo
 }
 function advance(){
  const i=visible.length
  if(i>=150){pause();return}
  const b=days[+el('day16').value][i]
  visible.push(b)
  if(solo){book.status='WAIT';book.reason='Standalone geometry · no strategy selected'}else{
  match=decisions(visible,p,a.orb,true,a.pattern).get(i+1)
  step(book,b,i,match,a,x.target,el('auto16').checked)
  }
  chart.update(b,false);lens.advance(visible,book)
  if(visible.length<65)chart.chart.timeScale().fitContent()
  if(i===149)pause()
  render()
 }
 function play(){pause();if(visible.length<150){timer=setInterval(advance,1000/+el('speed16').value);put('play16','Pause')}}
 el('play16').onclick=()=>timer?pause():play()
 el('step16').onclick=()=>{pause();advance()}
 el('speed16').onchange=()=>{if(timer)play()}
 el('day16').onchange=el('auto16').onchange=el('reset16').onclick=reset
 el('accept16').onclick=()=>{book.pending=match;render()}
 el('flat16').onclick=()=>{if(book.position)book.position.exit=true;render()}
 el('close16').onclick=()=>modal.close()
 modal.onclose=()=>{pause();lens.close();request=null;days=[];visible=[];chart?.set([])}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 window.addEventListener('data15',({detail:{id,value:q}})=>{
  if(id!==request||!modal.open)return
  try{
   if(q.kind==='error')throw Error('Restore the same archive revision in Online data.')
   if(q.kind==='meta'){
    if(!solo&&q.digest!==r.meta.digest||q.key!==r.meta.key)throw Error('Archive changed. Run a new study first.')
    meta=q
   }
   if(q.kind==='page'){
    if(days.length!==q.offset)throw Error('Page sequence interrupted.')
    days.push(...q.rows);put('reading16','Preparing '+days.length+' eligible mornings…')
   }
   if(q.kind==='done'){
    cleanDays(days,meta);policy(a)
    el('day16').replaceChildren(...days.map((d,i)=>new Option(new Date(d[0].t).toISOString().slice(0,10),i)))
    el('loaded16').hidden=false; modal.scrollTop=0
    chart??=plot(el('chart16'))
    request=null;reset()
   }
  }catch(e){request=null;days=[];put('reading16',e.message)}
 })
 return (report,variant)=>{
  solo=!variant
  if(solo){
   variant={minutes:1};report={meta:{key:report},settings:{size:1},plan:{name:'Standalone pattern scan'}}
  }
  r=report;x=variant;a=r.settings;p={...r.plan,minutes:x.minutes,stop:x.stop,target:x.target}
  days=[];meta=null;request=crypto.randomUUID()
  put('replayTitle16',r.meta.key+' · '+p.name+' · '+x.minutes+'m / '+x.target+'R')
  put('reading16','Checking private archive revision…')
  el('loaded16').hidden=true;modal.showModal()
  const demo=solo&&(!bridge||r.meta.key==='DEMO')
  put('practiceMode',demo?'SYNTHETIC PRACTICE · GENERATED MINUTES':'HISTORICAL SIMULATION · CLOSED MINUTES')
  if(solo)put('replayTitle16',!demo?r.meta.key+' · FirstRate historical scan':'Generated demonstration · no market data')
  if(demo){
   meta={key:'DEMO',source:'Synthetic',digest:'demo1'}
   days=[Array.from({length:150},(_,i)=>{
    const price=k=>100+Math.round(12*Math.sin(k/5)+4*Math.sin(k/2))/4,o=price(i),c=price(i+1)
    return {t:1767623400000+i*60000,o,c,h:Math.max(o,c)+.5,l:Math.min(o,c)-.5,v:100}
   })]
   el('day16').replaceChildren(new Option('Synthetic','0'));el('loaded16').hidden=false
   chart??=plot(el('chart16'));reset();return
  }
  bridge.postMessage('study:'+r.meta.key+':'+request)
 }
}
