import {saved} from './firms.mjs'
import {contract,quarters,products,ticks,settle} from './futures.mjs'
export const names={NQ:'E-mini Nasdaq-100',ES:'E-mini S&P 500',MNQ:'Micro E-mini Nasdaq-100',MES:'Micro E-mini S&P 500'}
const localClock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export function lifecycle(month,now=Date.now()){
  const [date,time]=localClock.format(now).split(' ')
  const [expiry,roll]=quarters[month]
  if(date>expiry||date===expiry&&time>='08:30')return 'Expired'
  return date>=roll?'Roll period':'Upcoming'
}
export function active(now=Date.now()){
  return Object.keys(quarters).find(k=>lifecycle(k,now)==='Upcoming')
}
export function cents(raw){
  const s=String(raw).trim()
  if(!/^\d{1,10}(\.\d{1,2})?$/.test(s))throw Error('Enter a dollar amount with at most two decimals.')
  const [main,frac='']=s.split('.')
  return Number(main)*100+Number(frac.padEnd(2,'0'))
}
export function sizeTrade(x,now=Date.now()){
  if(!Object.hasOwn(products,x.root)||!Object.hasOwn(quarters,x.month))throw Error('Choose a dated futures contract.')
  if(!x.historical&&x.month!==active(now))throw Error('Use the calendar front month, or switch to historical review.')
  const c=contract(x.root,x.month),budget=cents(x.budget),capital=cents(x.capital)
  if(!budget||budget>capital)throw Error('Maximum loss must be positive and within your simulated account.')
  const dir=Number(x.direction),entry=ticks(x.entry),stop=ticks(x.stop),target=ticks(x.target)
  if(![1,-1].includes(dir)||dir*(entry-stop)<=0||dir*(target-entry)<=0)throw Error('For long trades put the stop below entry and target above it. Reverse these for shorts.')
  if(!/^\d+$/.test(String(x.slip)))throw Error('Use a whole number of slippage ticks.')
  const params={id:c.id,side:dir,qty:1,entry:x.entry,slip:+x.slip,commission:cents(x.fees),broker:0,exchange:0}
  const risk=-settle(c,{...params,exit:x.stop}).net
  const qty=Math.floor(budget/risk)
  if(!Number.isSafeInteger(qty)||qty<1)throw Error('Your limit cannot cover one contract with these costs.')
  const result=settle(c,{...params,qty,exit:x.target})
  return {qty,loss:risk*qty,profit:result.net,cost:result.fees+2*qty*params.slip*c.cents,stop:Math.abs(entry-stop),target:Math.abs(target-entry),id:c.id}
}
export function setupRisk(){
  const get=k=>document.getElementById(k),form=get('sizeForm'),months=get('month')
  const value=()=>Object.fromEntries(new FormData(form))
  function draw(){
    const x=value()
    const warning=months.value?lifecycle(months.value):'No verified front month'
    get('contractState').textContent=warning+(x.historical?' · historical exercise only':' · calendar estimate, not an active quote')
    try{
      const r=sizeTrade(x)
      const usd=v=>(v/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
      get('riskAnswer').textContent=r.id+' · '+r.qty+' whole contracts by risk alone. Estimated stop loss '+usd(r.loss)+' · target P&L '+usd(r.profit)+' · round-trip costs '+usd(r.cost)+' included. Stop '+r.stop+' ticks, target '+r.target+' ticks · gross '+(r.target/r.stop).toFixed(2)+'R · after costs '+(r.profit/r.loss).toFixed(2)+'R. Margin and gaps may limit size or increase loss.'
      const ref=saved().current
      if(ref){
        const cap=ref.max*(x.root.startsWith('M')?10:1)
        get('riskAnswer').textContent+=' '+ref.product+' reference · '+(cap?(r.qty>cap?'Over headline cap':'Headline cap '+cap):'Quantity cap unknown')+' · '+(ref.loss?(100*r.loss/(100*ref.loss)).toFixed(1)+'% of starting loss allowance':'Loss allowance unknown')+'. Remaining allowance and scaling unverified.'
      }
    }catch(e){get('riskAnswer').textContent=e.message.includes('integer')?'Enter positive prices on quarter-point ticks.':e.message}
  }
  window.addEventListener('firmchange',draw)
  function rebuild(){
    const past=get('historicalContract').checked,front=active()
    months.replaceChildren()
    for(const [m,[expiry]] of Object.entries(quarters)){
      if(!past&&m!==front)continue
      const date=new Date(expiry+'T12:00Z').toLocaleString('en-US',{timeZone:'UTC',month:'long',year:'numeric'})
      months.add(new Option(date+' · '+m+' · expires '+expiry+' · '+lifecycle(m),m))
    }
    months.value=front||''
    draw()
  }
  get('historicalContract').onchange=rebuild
  form.oninput=draw
  form.onsubmit=e=>{e.preventDefault();draw()}
  rebuild()
}
