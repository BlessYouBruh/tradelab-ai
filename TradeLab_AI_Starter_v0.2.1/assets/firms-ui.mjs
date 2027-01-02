import {scenario} from './limits.mjs'
import {plans,rules,choices,portfolio,flexCycle,saved,newsWindow} from './firms.mjs'
const id=k=>document.getElementById(k)
export function firmDesk(){
 const box=document.createElement('section')
 box.className='shared panel';box.hidden=true;box.dataset.page='prop';box.id='firmDesk'
 box.innerHTML=`<span class="cap">ACCOUNT RULES · REFERENCE ONLY</span><h2>Which account are you testing?</h2>
 <div class="fields"><label>Firm<select id="firmName"></select></label><label>Product<select id="firmPlan"></select></label><label>Balance<select id="firmSize"></select></label><label>Stage<select id="firmStage"></select></label><label>Rule option<select id="firmOption"></select></label></div>
 <p id="firmLimits"></p><p id="firmNote"></p><a id="firmSource" target="_blank" rel="noreferrer">Product rules · checked Jan 1, 2027</a>
 <p id="firmWarning">Lucid with Tradovate and TradingView requires separate data permission. Review profits from holds of five seconds or less. Chart interval alone cannot establish holding time.</p>
 <details><summary>Check shared exposure</summary><p>Same positions per account. Gross exposure assumes both indexes move against you. No offsets or copying. Account counts are hypothetical.</p>
 <div class="feedFlow">${['Accounts','NQ','MNQ','ES','MES'].map((k,i)=>'<label>'+k+' <input id="pos'+k+'" type="number" value="'+(i?0:1)+'"></label>').join('')}</div><div class="feedFlow"><label>Index correlation <input id="assume0" type="number" step="any" value="0"></label><label>NQ move (points) <input id="assume1" type="number" step="any" value="1"></label><label>ES move (points) <input id="assume2" type="number" step="any" value="1"></label><label>Fee per account <input id="assume3" type="number" step="any" value="0"></label><label>Conditional payout each <input id="assume4" type="number" step="any" value="0"></label></div>
 <div id="cycle" hidden><div class="feedFlow"><label>Prior session cumulative profit<input type="number" id="previous" value="0"></label><label>Qualifying days<input type="number" id="earned" value="0"></label><label>Net cycle profit<input type="number" id="profit" value="0"></label><label>Remaining account profit<input id="remaining" type="number" value="0"></label><label>Prior payouts<input id="requests" type="number" value="0"></label></div></div>
 <p id="exposure"></p></details>
 <details id="news13"><summary>Check an event restriction</summary><p id="newsExplain"></p>
 <div class="fields"><label>Event category<select id="newsKind"><option>USD high</option><option>Tier 1</option></select></label>
 <label>Event time · UTC<input type="datetime-local" id="event13"></label><label>Time in position · UTC<input type="datetime-local" id="position13"></label></div><p id="newsAnswer" role="status"></p></details>
 <label><input type="checkbox" id="firmConsent"> I checked this product, stage, size and add-ons against my agreement.</label>
 <div class="feedFlow"><button id="saveFirm" disabled>Save version</button><select aria-label="Saved reference" id="firmVersions"></select><button class="secondary" id="firmApply">Copy balance and available target / loss</button></div>
 <p id="firmActive"></p><label><input type="checkbox" id="useLimits" disabled> Use saved evaluation limits in challenge, discovery, health and new paper scenarios with account checks enabled. Overrides generic limits for this session.</label>
 <p>Edge Analyzer screens saved evaluations automatically. These are partial scenarios. No contract fills on proxy or synthetic prices. Daily pauses interrupt the test. Confirm actual hours and add-ons.</p><p>Only the copied numbers change below. Review daily limits, unrealized loss, resets, holidays, scaling, news, minimum days, fees and payouts separately. Unselected scenarios stay generic. No compliance verdict.</p>`
 id('challengePanel').before(box)
 const fill=(key,list)=>id(key).replaceChildren(...list.map(x=>new Option(x||'Choose…',x)))
 fill('firmName',Object.keys(plans))
 fill('firmSize',['',25000,50000,100000,150000])
 fill('firmStage',['','Evaluation','Funded','Live'])
 let draft
 function refresh(e){
  if(e?.target?.id!=="firmOption"){const list=choices(id("firmPlan").value,id("firmStage").value,+id("firmSize").value);fill("firmOption",list.length>1?["",...list]:list)}
  draft=null;id('firmSource').hidden=true;id('firmNote').textContent=''
  id('firmWarning').hidden=id('firmName').value!=='Lucid'
  id('firmConsent').checked=false;id('saveFirm').disabled=true
  try{
   draft=rules(id('firmName').value,id('firmPlan').value,+id('firmSize').value,id('firmStage').value,id('firmOption').value)
   const {loss,target,max,url,note}=draft
   id('firmLimits').textContent=loss?'Starting loss allowance $'+loss+(target?' · Target $'+target:'')+(max?' · '+max+' mini / '+10*max+' micro':''):'Rules disabled'
   id('firmSource').hidden=!url;if(url)id('firmSource').href=url
   id('firmNote').textContent=note
  }catch(e){id('firmLimits').textContent=e.message}
  exposure();news()
 }
 function news(){
  id('newsExplain').textContent=draft?.firm==='Topstep'?'Review trading at maximum size into major events. Intent cannot be inferred.':'Use the official calendar and UTC times. This checks one instant, not the entire trade or a live event feed.'
  const r=draft&&newsWindow(draft,id('event13').valueAsNumber,id('position13').valueAsNumber,id('newsKind').value)
  id('newsAnswer').textContent=r?(r.blocked?'Restricted window. Stay flat.':'Outside this single window. Other rules may apply.')+' ±'+r.minutes+' minute(s).':'No applicable check yet. Confirm plan, stage, event type and times. No clearance implied.'
 }
 id('news13').oninput=news
 function exposure(){
  const out=id('exposure')
  id('cycle').hidden=!(draft?.product==='LucidFlex'&&draft.stage==='Funded')
  if(!draft){out.textContent='Select an account first.';return}
  try{
   const a=portfolio(draft,id('posAccounts').valueAsNumber,Object.fromEntries(['NQ','MNQ','ES','MES'].map(k=>[k,id('pos'+k).valueAsNumber])),...[0,1,2,3,4].map(i=>id('assume'+i).valueAsNumber))
   const cycle=flexCycle(draft,id('previous').valueAsNumber,id('earned').valueAsNumber,id('profit').valueAsNumber,id('requests').valueAsNumber,id('remaining').valueAsNumber)
   out.textContent='Nasdaq $'+a.nas+'/point · S&P $'+a.sp+'/point · Combined starting loss allowance '+(a.loss?'$'+a.loss:'unknown')+' · '+(a.over===null?'Cap unknown':a.over?'Over per-account cap':'Within headline cap only')
   if(a.loss)out.textContent+=' · Gross shock uses '+(100*a.gross/a.loss).toFixed(1)+'% of starting loss allowance'+(a.gross>=a.loss?' · At or above allowance. Check individual accounts immediately.':' · Check current trailing floors and fees.')
   out.textContent+=' · Nominal $'+a.nominal+' (not wealth) · Correlated move size $'+a.combined.toFixed(2)+' · Gross shock $'+a.gross+' · Fees $'+a.fees+' · If paid on every account, net $'+a.conditional+(a.cap?' · '+(id('posAccounts').valueAsNumber>a.cap?'Above':'Check')+' shared limit of '+a.cap+' including other accounts':' · Account cap unverified')
   if(cycle)out.textContent+=' · Prior close tier '+(cycle.max??'unknown')+' minis · Count days earning at least $'+cycle.minimum+' · Cycle request ceiling $'+cycle.request+' before split · Conditional 90% share USD '+(cycle.request*.9).toFixed(2)+'. Check all other conditions.'
  }catch(e){out.textContent=e.message}
 }
 function history(){
  const s=saved(),p=s.current
  const select=id('firmVersions')
  select.replaceChildren(new Option('No reference',-1),...s.versions.map((x,i)=>new Option('v'+(i+1)+' · '+x.product+' '+x.size+' '+x.stage+' '+(x.option||'legacy'),i)))
  select.value=p?s.active:-1
  id('useLimits').checked=false;id('useLimits').disabled=!scenario(p)
  id('firmApply').disabled=!p
  id('firmActive').textContent=p?'Research reference · '+p.firm+' '+p.product+' '+p.stage+' $'+p.size+' · '+p.note:'No saved rules selected'
 }
 function write(active,versions){
  try{const data=JSON.stringify({active,versions});if(data.length>=250000)throw Error();localStorage.setItem('tradelab.firms',data);history();window.dispatchEvent(new Event('firmchange'))}catch{id('firmActive').textContent='Could not save locally.'}
 }
 id('firmName').onchange=()=>{fill('firmPlan',['',...Object.keys(plans[id('firmName').value])]);refresh()}
 id('firmName').onchange()
 for(const el of box.querySelectorAll('.fields select:not(#firmName)'))el.onchange=refresh
 for(const el of box.querySelectorAll('input[type=number]'))el.oninput=exposure
 id('firmConsent').onchange=e=>id('saveFirm').disabled=!draft||!e.target.checked
 id('saveFirm').onclick=()=>{const {versions}=saved();write(versions.length,[...versions,{...draft,savedAt:Date.now()}]);refresh({target:id('firmOption')})}
 id('firmVersions').onchange=e=>write(+e.target.value,saved().versions)
 id('firmApply').onclick=()=>{
  const p=saved().current
  if(!p)return
  id('pcapital').value=p.size
  if(p.target)id('pgoal').value=p.target*100/p.size
  if(p.loss)id('ptotal').value=p.loss*100/p.size
  id('pcapital').dispatchEvent(new Event('input',{bubbles:true}))
  id('challengePanel').scrollIntoView()
 }
 history()
 const p=saved().current
 if(p){
  id('firmName').value=p.firm;id('firmName').onchange()
  id('firmPlan').value=p.product;id('firmSize').value=p.size;id('firmStage').value=p.stage;refresh()
  if(p.option){id('firmOption').value=p.option;refresh({target:id('firmOption')})}
 }
}

