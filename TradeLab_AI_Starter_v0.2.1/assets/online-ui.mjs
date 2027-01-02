import {source,universe,aliases,conditions,accept,openBook,viewBars,status,scales,label} from './online.mjs'
import {stamp} from './clock.mjs'
import {plot} from './plot.mjs'
const id=k=>document.getElementById(k)
const show=(k,text)=>id(k).textContent=text
export function online(){
 const bridge=location.origin==='https://tradelab.example'?window.chrome?.webview:null
 const section=document.createElement('section')
 section.id='onlineDesk';section.className='shared panel';section.hidden=true;section.dataset.page='live'
 section.innerHTML=`<span class="cap">MARKET DATA &nbsp; / &nbsp; READ ONLY</span><h2>Connect a market</h2>
 <div id="watch" class="flow"></div>
 <div class="onlinePair"><div><h3 id="feedTitle"></h3><p id="feedHelp"></p><div class="actions"><button id="authorizeFeed">Connect practice</button><button id="pickProxy" class="secondary">Choose a proxy</button></div></div>
 <div><strong id="feedStatus" role="status"></strong><p id="feedLatest"></p><p id="feedClock"></p><div class="actions" id="feedActions"><button class="secondary" id="disconnectFeed">Disconnect</button><button class="secondary" id="forgetFeed">Remove local access</button></div></div></div>
 <p id="context14"></p>
 <details id="samples14"><summary>Research real futures · FirstRate historical samples</summary>
 <p>Windows only · Private research under the <a href="https://firstratedata.com/about/license" target="_blank" rel="noreferrer">FirstRate license</a>. Historical contracts, no current quote. Select a future above. Acquisition and weekly checks are paused pending distribution permission. Existing encrypted samples remain available on Windows. Provider publication is irregular.</p>
 <div class="actions" id="sampleActions"><button id="remove14" class="secondary">Remove history</button></div>
 <p id="sampleReport" role="status" style="white-space:pre-wrap;overflow-wrap:anywhere"></p>
 <p>First close beyond the opening range after 9:30 Eastern, next minute open, one contract, stop one range away, target in multiples of risk. Stop first if ambiguous. Exit by noon. Assumed $4 round trip plus one tick each side. Only complete 150-minute mornings. Required win rate uses observed net wins and losses. Small, overlapping trials cannot establish an edge or firm eligibility.</p></details>
 <div id="archiveBar" hidden><label>Jump to a cached UTC date <input type="date" min="2021-01-01" id="archiveDate"></label>
 <button class="secondary" id="prev13">Previous day</button><button id="archiveOpen">Show saved day</button><button class="secondary" id="next13">Next day</button> <button class="secondary" id="archiveExit">Return to recent prices</button><p id="archiveHint" role="status"></p></div>
 <div id="onlineGraph" hidden><div class="flow"><select aria-label="Quote interval" id="quoteFrame"></select><select aria-label="Display clock" id="quoteClock"></select><label><input type="checkbox" checked id="quoteFollow"> Follow</label><button class="secondary fit">Fit</button><button class="secondary expand">Fullscreen</button></div><output></output><div class="plot"></div>
 <p>Midpoint · V counts price updates. Second bars and the forming bar use observed samples only. Older M1 candles are provider history. No exchange trades or volume. <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">TradingView</a></p></div>
 <details id="coverageDesk"><summary>Coverage &amp; permissions</summary><div class="feedTable"><table><thead><tr><th>Source</th><th>Price basis</th><th>Observed coverage</th><th>Use</th></tr></thead>
 <tbody><tr><td>CME · NQ / MNQ / ES / MES</td><td>Dated trades</td><td>Full feed requires permission</td><td>Unavailable</td></tr>
 <tr><td id="proxyName">OANDA practice</td><td>M1 midpoint CFD</td><td id="proxyCoverage">No verified history</td><td>Private chart only</td></tr>
 <tr><td>MarketParquet · optional</td><td>Ratio adjusted</td><td>Check private sample in Dashboard</td><td>Chart only</td></tr></tbody></table></div>
 <p id="syncInfo"></p><p><a href="https://help.oanda.com/ca/en/faqs/api-user-guide.htm" target="_blank" rel="noreferrer">Canadian API setup</a> · OANDA demo quotes may be delayed and can omit changes. A fresh timestamp alone cannot verify exchange timing. The demo account generally has no expiry, but access can change. Only connect if your personal API terms permit this use, including local retention. Revoke at OANDA to invalidate the token.</p>
 <p>TradingView and Tradovate prop access do not authorize extraction. No order routing, trade signals or paper fills from this panel. Keep the app open. Canadian reference rates and synthetic studies are separate tools.</p></details>`
 id('marketPanel').before(section)
 id('setupDesk').insertAdjacentHTML('beforebegin','<button id="onlineJump">Online data</button>')
 const watch=id('watch')
 let archive,pendingDate
 let root=id('focusMarket').value,book,graph,coverage,lastFrame,scheduled,dirty=true,tail
 for(const k of universe){
  const b=document.createElement('button')
  b.className='secondary';b.textContent=k+(aliases[k]?' · CFD':'')
  b.onclick=()=>choose(k);b.dataset.root=k;watch.append(b)
 }
 const reports=new Map(),queue=[]
 let pending=false
 function sampleState(){
  id('samples14').hidden=!!aliases[root]
  id('sampleActions').hidden=!bridge
  show('sampleReport',!bridge?'Windows can open existing authorized private archives. No browser acquisition.':reports.get(root)||'No saved study yet.')
 }
 function next(){
  if(!bridge||pending||!queue.length)return
  pending=true
  bridge.postMessage(queue.shift())
 }
 function restore(){
  if(!bridge||pending)return
  for(const symbol of universe.filter(k=>!aliases[k]))queue.push('fr:open:'+symbol)
  next()
 }
 for(const [button,action] of [['remove14','remove']]){
  id(button).onclick=()=>{
   if(!bridge||aliases[root]||queue.length>4)return
   reports.set(root,'Waiting for Windows · '+root);sampleState()
   queue.push('fr:'+action+':'+root);next()
  }
 }
 window.addEventListener('prepare15',e=>{
  if(bridge&&universe.includes(e.detail)&&!aliases[e.detail]){
   window.dispatchEvent(new CustomEvent('sample15',{detail:{root:e.detail,message:'Download unavailable'}}))
  }
 })
 const alias=()=>Object.keys(aliases).find(k=>aliases[k]===book?.symbol)
 const same=()=>book&&root===alias()
 function choose(k){
  const spec=source(k);root=k
  sampleState();show("context14","")
  for(const b of watch.children)b.setAttribute('aria-pressed',b.dataset.root===k)
  show('feedTitle',k+' · '+(aliases[k]?'OANDA Canada practice':'CME futures'))
  show('feedHelp',!aliases[k]?'A dated contract and licensed data access are required. Lucid with Tradovate and TradingView does not supply this API. A proxy can be explored separately.':
   (bridge?'Authorize your own demo account in the Windows prompt. The app checks '+spec.symbol+', loads history and streams sampled prices. Your token may have broader permissions.':'Use the Windows app for private authorization. This website cannot store a practice token or run a private connector.')+' CFD research preview only. No futures fills.')
  id('authorizeFeed').hidden=!aliases[k]||!bridge
  id('pickProxy').hidden=!!aliases[k]
  show('pickProxy','Explore '+(['NQ','MNQ'].includes(k)?'NAS100':'US500')+' proxy')
  id('archiveBar').hidden=!bridge||!same()
  id('onlineGraph').hidden=!(same()&&(book.minutes.size||book.last))
  if(!same()){
   show('feedStatus','AUTHORIZATION REQUIRED')
   show('feedClock','');show('feedLatest',book?'Separate connection · '+alias():'No verified price · WAIT')
  }else draw(true)
  clock()
 }
 function clock(){
  id('feedActions').hidden=!bridge
  if(!same())return
  const now=Date.now(),q=book.last
  window.dispatchEvent(new CustomEvent('watch20',{detail:{contract:alias(),state:status(book,now).split(' · ')[0],source:'CFD'}}))
  show('feedStatus',status(book,now));show('context14',conditions(book,now))
  show('feedLatest',q?'Last bid '+q.bid+' · ask '+q.ask:'Awaiting an observed price · WAIT')
  show('feedClock',q?stamp(q.t)+' · '+Math.max(0,Math.floor((now-q.t)/1000))+'s old · received '+(q.arrived-q.t)+' ms after source time (includes clock skew)':'No observed stream timestamp')
 }
 function draw(fit=false){
  if(!same()||!book.minutes.size&&!book.last)return
  const frame=+id('quoteFrame').value
  id('onlineGraph').hidden=false
  if(!graph)graph=plot(id('onlineGraph'))
  const bars=viewBars(archive||book,frame)
  if(archive)show('archiveHint','HISTORICAL · '+pendingDate+' UTC · '+bars.length+' complete bars. Latest price above remains separate.')
  const scale=graph.chart.timeScale(),prior=scale.getVisibleRange()
  const newest=bars.at(-1)
  // Rebuild on confirmation, trimming and timeframe changes only.
  if(!dirty&&!fit&&lastFrame===frame&&newest?.partial&&tail===newest.t)graph.update(newest,'observed')
  else graph.set(bars)
  dirty=false;tail=newest?.t
  if(bars.length){
   if(fit||lastFrame!==frame||!prior)scale.setVisibleLogicalRange({from:Math.max(0,bars.length-120),to:bars.length-1})
   else if(!archive&&id('quoteFollow').checked)scale.scrollToPosition(0,false)
   else if(prior.from<prior.to)scale.setVisibleRange(prior)
  }
  lastFrame=frame
 }
 for(const m of [...scales,4,6,12,20].sort((a,b)=>(a<0?-a/60:a)-(b<0?-b/60:b)))id('quoteFrame').add(new Option(label(m)+(m<0?' sampled':''),m))
 id('quoteFrame').value='1'
 id('quoteFrame').onchange=()=>draw(true)
 id('onlineJump').onclick=()=>{showView('live');choose(alias()||id('focusMarket').value);section.scrollIntoView()}
 id('pickProxy').onclick=()=>choose(['NQ','MNQ'].includes(root)?'NAS100':'US500')
 id('authorizeFeed').onclick=()=>bridge?.postMessage('connect:'+aliases[root])
 id('disconnectFeed').onclick=()=>bridge?.postMessage('disconnect')
 id('forgetFeed').onclick=()=>bridge?.postMessage('revoke')
 function recent(){
  id('archiveOpen').disabled=id('prev13').disabled=id('next13').disabled=false
  archive=null;pendingDate=null;dirty=true
  for(const o of id('quoteFrame').options)o.disabled=false
  show('archiveHint','')
 }
 id('archiveDate').max=new Date().toISOString().slice(0,10)
 id('archiveExit').onclick=()=>{recent();draw(true)}
 for(const [button,step] of [['prev13',-1],['next13',1]])id(button).onclick=()=>{
  const input=id('archiveDate')
  const next=(input.valueAsNumber||Date.parse(input.max))+step*86400000
  if(next<Date.parse(input.min)||next>Date.parse(input.max)){show('archiveHint','Outside the available date range.');return}
  input.valueAsNumber=next;id('archiveOpen').click()
 }
 id('archiveOpen').onclick=()=>{
  const d=id('archiveDate')
  if(!d.value||!d.checkValidity()){show('archiveHint','Choose an available date from 2021 onward.');return}
  recent();draw(true);pendingDate=d.value
  show('archiveHint','Looking for saved minutes…')
  id('archiveOpen').disabled=id('prev13').disabled=id('next13').disabled=true
  bridge.postMessage('day:'+d.value)
 }
 function clear(){
  recent()
  book=null;coverage=null;dirty=true;lastFrame=null;graph?.set([]);id('onlineGraph').hidden=true
  show('proxyName','OANDA practice');show('proxyCoverage','No verified history');show('syncInfo','')
 }
 function receive({data:e}){
  if(e.kind==='research15'){window.dispatchEvent(new CustomEvent('data15',{detail:e}));return}
  if(e.kind==='sample14'){window.dispatchEvent(new CustomEvent('sample15',{detail:e}));reports.set(e.root,e.message);sampleState();pending=false;next();return}
  if(e.kind==='clear'){clear();choose(root);return}
  if(e.kind==='start'){
   clear();book=openBook(e.symbol);choose(alias());show('proxyName','Practice · '+e.symbol)
   show('syncInfo','Authorizing · local grant ends '+stamp(e.expiry));return
  }
  if(e.kind==='state'){
   id('archiveOpen').disabled=id('prev13').disabled=id('next13').disabled=false
   if(book)book.block=e.message
   if(!book||same())show('feedStatus',e.message);return
  }
  if(!book||e.symbol!==book.symbol)return
  if(e.kind==='archive'){
   id('archiveOpen').disabled=id('prev13').disabled=id('next13').disabled=false
   if(e.date!==pendingDate)return
   if(!e.rows?.length){show('archiveHint','No cached minutes for that date. Check scan progress and session hours.');return}
   archive=openBook(book.symbol)
   accept(archive,{...e,kind:'history'})
   for(const o of id('quoteFrame').options)o.disabled=+o.value<0
   id('quoteFrame').value='1'
   draw(true);return
  }
  if(e.kind==='coverage'){
   coverage=e
   show('proxyCoverage',e.total?e.total.toLocaleString()+' bars · '+stamp(e.initial)+' – '+stamp(e.newest)+' · '+e.gaps+' discontinuities including breaks':'No completed bars')
   show('syncInfo',(e.done?'Initial scan finished':'Scanning back through '+stamp(e.through))+' · '+(e.bytes/1048576).toFixed(2)+' MiB · '+book.changes+' recent corrections. Chart keeps up to 15,000 recent minutes. Missing periods are not filled.')
   return
  }
  if(!accept(book,e))return
  if(e.kind==='history')dirty=true
  if(e.kind==='history'&&!coverage)show('proxyCoverage',book.minutes.size+' confirmed bars loaded')
  clock()
  if(!archive&&!scheduled)scheduled=setTimeout(()=>{scheduled=null;draw()},130)
 }
 choose(root)
 if(bridge){
  bridge.addEventListener('message',receive)
  bridge.postMessage('resume')
  setInterval(clock,1000)
  restore();setInterval(restore,86400000)
 }
}
