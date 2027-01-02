import {risk,portfolio,freeze,record,health} from './risk17.mjs'
import {saved} from './firms.mjs'
import {quarters} from './futures.mjs'
const key='tradelab.center17',el=k=>document.getElementById(k+'17'),v=k=>el(k).value.trim()
const num=k=>v(k)===''?NaN:+v(k),say=(k,x)=>el(k).textContent=x
const date=t=>new Date(t).toLocaleString('en-CA',{timeZone:'America/Toronto'})
const usd=x=>x.toLocaleString('en-CA',{style:'currency',currency:'USD'})
function fields(list){
 return '<div class="feedFlow">'+Object.entries(list).map(([k,item])=>{
 const [label,type='number']=item.split('|'),id=' id="'+k+'17"'
 return '<label>'+label+(type.startsWith(':')?'<select'+id+'>'+type.slice(1).split(',').map(x=>'<option>'+x+'</option>').join('')+'</select>':'<input'+id+' type="'+type+'" maxlength="70" step="any" '+(type==='number'?'value="0"':'')+'>')+'</label>'
 }).join('')+'</div>'
}
export function center(){
 const box=document.createElement('section')
 box.className='shared panel';box.hidden=true;box.dataset.page='prop';box.id='center17'
 const months=Object.keys(quarters)
 box.innerHTML=`<h2>Account risk · simulation only</h2>
 <p>Save the exact agreement above first. Use aliases only. Include these records only in optional protected backups. Reset erases them.</p>
 <p id="active17"></p>
 ${fields({alias:'Account & strategy alias|text',asof:'Shared instant UTC|datetime-local',month:'Contract cycle|:'+months.join(','),prior:'Net through yesterday ($)',peak:'Highest prior closing gain ($)',today:'Closed today net ($)',fee:'External fees ($)',payout:'Conditional receipt ($)'})}
 <details><summary>Extra assumptions · saved rules take priority</summary>
 ${fields({method:'Fallback floor|:Static,Intraday,End of day',high:'Peak floating gain ($)',daily:'Daily stop ($, 0 excludes)',lock:'Fallback lock above start ($, blank trails)'})}</details>
 <p>Optional positions, one per line. Use synchronized marks. Enter symbol, quantity (negative for short), entry, mark, stop and target.</p>
 <textarea id="positions17" rows="2" aria-label="Positions" placeholder="MNQ 2 20000 19990 19970 20060"></textarea>
 <label><input id="confirm17" type="checkbox"> I checked the agreement, assumptions and synchronized marks.</label>
 <button id="add17">Save account snapshot</button> <span role="status" id="error17"></span>
 <div id="accounts17"></div><p id="total17"></p>
 <p>Nominal size is not wealth. Loss limits are separate. Stress assumes every stop fills together at its price. Gaps and costs can worsen losses. Check past breaches, household caps, holidays, closeouts, news, duration, scaling, transitions and payouts separately. No compliance approval.</p>
 <h2 id="journal17">Forward validation</h2>
 <p>Choose Prepare forward test from a Windows futures result. Freeze before observing trades. External paper records are self-reported. No live CME connection or independent evidence.</p>
 <p id="pending17"></p>
 ${fields({next:'New contract|:'+months.filter(k=>Date.parse(quarters[k][0])>Date.now()).join(','),source:'External paper feed|:Delayed,Live'})}
 <button disabled id="begin17">Freeze selected version</button>
 <label>Frozen versions<select id="books17"></select></label><p id="baseline17"></p>
 <details><summary>Frozen rules and ledger</summary><pre id="details17" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details>
 ${fields({provider:'Provider alias|text',entry:'Entry UTC|datetime-local',exit:'Exit UTC|datetime-local',gross:'Gross P&L ($)',cost:'Total costs ($)',regime:'Regime|:Unknown,Trend,Range,Volatile'})}
 <label><input type="checkbox" id="attest17"> New authorized paper trade for this version, no replay or backfill.</label>
 <button id="log17">Append observation</button><p role="status" id="message17"></p><p id="health17"></p>`
 document.getElementById('firmDesk').after(box)
 el('lock').value='';el('month').value=v('next')||'Z26'
 function active(){
  const p=saved().current
  say('active',p?[p.firm,p.product,p.size,p.stage,p.option,p.date,p.note].join(' · '):'Save a supported profile first.')
  el('confirm').checked=false
 }
 active();window.addEventListener('firmchange',active)
 let raw,data,pending
 function draw(i=0){
  el('accounts').replaceChildren()
  data.accounts.forEach((a,index)=>{
   const p=a.profile,r=risk(a),line=document.createElement('p'),remove=document.createElement('button')
   line.textContent=[a.name,p.firm,p.product,p.stage,p.option,p.date,a.stamp,'Nominal '+usd(p.size),'Equity '+usd(r.equity),'Allowance '+usd(p.loss),'Left '+usd(r.left),r.method+' floor '+usd(r.floor),'Drawdown from reference '+usd(r.dd),'Closed today '+usd(a.today),'Floating '+usd(r.floating),'Gross open loss '+usd(r.loss),'Day '+usd(a.today+r.floating),'Daily room '+(r.day==null?'excluded':usd(r.day)),r.units+' / '+(r.max==null?'?':10*r.max)+' micro equivalents','To stops '+usd(r.atStop),'Nasdaq / S&P $ per point '+r.nas+' / '+r.sp,r.over===null?'Size unknown':r.over?'OVER SIZE':'',r.failed?'FLOOR HIT':r.paused?'DAILY STOP':r.stress?'STOP RISK REACHES LIMIT':''].filter(Boolean).join(' · ')+' '
   const details=document.createElement('details'),summary=document.createElement('summary')
   summary.textContent='Snapshot inputs';details.append(summary,JSON.stringify(a))
   remove.textContent='Remove '+a.name
   remove.onclick=()=>attempt('error',()=>save({...data,accounts:data.accounts.filter((_,j)=>index!==j)}))
   line.append(remove);el('accounts').append(line,details)
  })
  const r=portfolio(data.accounts)
  say('total',data.accounts.length?'Portfolio · nominal '+usd(r.nominal)+' · unpooled room after daily stops '+usd(r.left)+' · floor hits '+r.failed+' · at risk through stops '+r.stress+' · gross Nasdaq / S&P $ per point '+r.nas+' / '+r.sp+' · fees '+usd(r.fees)+' · conditional receipts less fees '+usd(r.payout-r.fees)+(r.lucid>10||r.funded>5?' · Lucid household warning':' · Verify household caps'):'')
  el('books').replaceChildren(...data.books.map((b,j)=>new Option('#'+(j+1)+' '+b.asset.id+' · '+b.plan.name+' · '+b.source+' · '+date(b.start),j)))
  el('books').selectedIndex=i;review()
 }
 function review(){
  el('attest').checked=false
  const b=data.books[el('books').selectedIndex]
  if(!b)return
  const m=b.baseline
  say('baseline',b.meta.key+' → '+b.asset.id+' · '+b.minutes+'m · '+b.target+'R · training '+m.n+' trades · net/trade '+usd(m.ev)+' · win '+(100*m.net).toFixed(1)+'% · payoff '+(m.realized?.toFixed(2)??'—')+' · costs '+usd(m.cost)+' · '+b.records.length+' external records since '+date(b.start)+' Toronto')
  say('details',JSON.stringify(b,null,2));say('health',health(b))
 }
 function attempt(k,fn){try{say(k,'');fn()}catch(e){say(k,e.message)}}
 function save(next,i=el('books').selectedIndex){
  if(raw!==localStorage.getItem(key))throw Error('Changed elsewhere. Reload first.')
  portfolio(next.accounts)
  const s=JSON.stringify(next)
  localStorage.setItem(key,s);raw=s;data=next;draw(i)
 }
 try{raw=localStorage.getItem(key);data=JSON.parse(raw)||{accounts:[],books:[]};draw()}catch{say('error','Workspace unavailable. Existing data preserved.');return}
 el('add').onclick=()=>attempt('error',()=>{
  const name=v('alias')
  if(!el('confirm').checked||!name||!v('asof')||data.accounts.some(a=>a.name===name))throw Error('Confirm inputs, time and a unique alias.')
  const a={name,profile:saved().current,stamp:v('asof')+'Z '+v('month'),positions:v('positions')?v('positions').split(/\n/).filter(x=>x.trim()).map(x=>{
   const [root,...nums]=x.trim().split(/\s+/)
   if(nums.length!==5)throw Error('Use six fields per line.')
   return [root,...nums.map(Number)]
  }):[],mode:v('method'),lock:v('lock')?num('lock'):null,...Object.fromEntries(['prior','peak','today','fee','payout','daily','high'].map(k=>[k,num(k)]))}
  risk(a);save({...data,accounts:[...data.accounts,a]});el('confirm').checked=false
 })
 window.addEventListener('prepare17',e=>{
  pending=e.detail
  const [report,i]=pending,x=report.rows[i]
  say('pending',report.plan.name+' · '+report.meta.key+' · '+x.minutes+'m · '+x.target+'R')
  el('begin').disabled=false;el('journal').scrollIntoView()
 })
 el('begin').onclick=()=>attempt('message',()=>{
  const b=freeze(...pending,v('next'),v('source'))
  save({...data,books:[...data.books,b]},data.books.length);el('begin').disabled=true
 })
 el('books').onchange=review
 el('log').onclick=()=>attempt('message',()=>{
  const i=el('books').selectedIndex
  if(i<0||!el('attest').checked)throw Error('Select a version and confirm new evidence.')
  const books=data.books.slice()
  books[i]=record(books[i],{entry:Date.parse(v('entry')+'Z'),exit:Date.parse(v('exit')+'Z'),provider:v('provider'),gross:num('gross'),cost:num('cost'),regime:v('regime')})
  save({...data,books})
  if(health(books[i]).includes('Below baseline'))window.dispatchEvent(new CustomEvent('watch20',{detail:{contract:books[i].settings?.root||'Forward',state:'Below baseline at scheduled review',source:'Forward'}}))
 })
}
