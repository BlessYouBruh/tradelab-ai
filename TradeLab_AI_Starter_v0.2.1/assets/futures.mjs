// Outright equity index contracts only. All cash calculations use integer USD cents.
export const products={NQ:20,ES:50,MNQ:2,MES:5}
export const quarters={H25:['2025-03-21','2025-03-17'],M25:['2025-06-20','2025-06-16'],U25:['2025-09-19','2025-09-15'],Z25:['2025-12-19','2025-12-15'],H26:['2026-03-20','2026-03-16'],M26:['2026-06-18','2026-06-15'],U26:['2026-09-18','2026-09-14'],Z26:['2026-12-18','2026-12-14'],H27:['2027-03-19','2027-03-15'],M27:['2027-06-18','2027-06-14'],U27:['2027-09-17','2027-09-13'],Z27:['2027-12-17','2027-12-13'],H28:['2028-03-17','2028-03-13'],M28:['2028-06-16','2028-06-12'],U28:['2028-09-15','2028-09-11'],Z28:['2028-12-15','2028-12-11']}
export function contract(root,month){
  if(!Object.hasOwn(products,root)||!Object.hasOwn(quarters,month))throw Error('Unsupported contract')
  const [expiration,roll]=quarters[month]
  return {exchange:'CME',root,month,id:root+month,kind:'individual',multiplier:products[root],tick:.25,cents:25*products[root],currency:'USD',
    zone:'America/Chicago',session:'Sun–Fri 17:00–16:00 CT',maintenance:'16:00–17:00 CT',calendar:'https://www.cmegroup.com/trading-hours',
    expiration,roll,margin:null}
}
function integer(n,min=0){
  if(!Number.isSafeInteger(n)||n<min)throw Error('Invalid integer ticks, quantity or cents')
  return n
}
export function ticks(price){return integer(Number(price)*4,1)}
export function settle(c,x){
  if(c.kind!=='individual'||x.id!==c.id||![1,-1].includes(x.side))throw Error('Require the same outright contract')
  const q=integer(x.qty,1),slip=integer(x.slip)
  const entry=integer(ticks(x.entry)+x.side*slip,1),exit=integer(ticks(x.exit)-x.side*slip,1)
  const fees=integer(2*q*(integer(x.commission)+integer(x.exchange)+integer(x.broker)))
  const gross=integer((exit-entry)*x.side*q*c.cents,Number.MIN_SAFE_INTEGER)
  const net=integer(gross-fees,Number.MIN_SAFE_INTEGER)
  return {entryTicks:entry,exitTicks:exit,fees,net}
}
export function levels(c,x){
  const dir=x.side
  if(![1,-1].includes(dir))throw Error('Choose long or short')
  const size=integer(x.qty,1)
  const entry=ticks(x.entry)+dir*integer(x.slip)
  const distance=x.mode==='Points'?ticks(x.stop):x.mode==='USD'?integer(Math.floor(integer(x.stop,1)/(size*c.cents)),1):integer(x.stop,1)
  return {stop:integer(entry-dir*distance,1)/4,target:integer(entry+dir*integer(x.target,1),1)/4,risk:integer(distance*size*c.cents)}
}
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'})
export function allowed(c,t,calendar){
  if(!Number.isSafeInteger(t)||!Array.isArray(calendar)||!calendar.some(([a,b])=>a<=t&&t<b))return false
  const {year,month,day,hour,minute}=Object.fromEntries(clock.formatToParts(t).map(p=>[p.type,p.value]))
  const date=[year,month,day].join('-'),dow=new Date(date).getUTCDay(),m=hour*60+Number(minute)
  if(date>c.expiration||date===c.expiration&&m>=510)return false
  return dow!==6&&!(dow===0&&m<1020)&&!(dow===5&&m>=960)&&!(m>=960&&m<1020)&&!(m>=915&&m<930)
}
// Provider must supply dated, holiday-adjusted open windows and unadjusted executable observations.
export async function futuresHistory(adapter,c,range){
  if(!adapter?.analysisAuthorized||c.kind!=='individual')throw Error('Licensed individual-contract data required')
  const data=await adapter.history(c.id,range)
  if(data.id!==c.id||data.kind!=='individual'||data.adjusted!==false||!data.sessions?.length)throw Error('Missing sessions or incompatible price basis')
  return data
}
export function simulateContract(c,data,x){
  if(data.id!==c.id||data.kind!=='individual'||data.adjusted!==false||x.id!==c.id)throw Error('No proxy or continuous fills')
  const rows=data.bars
  if(!rows?.length)throw Error('Missing executable observations')
  let entry,limits
  for(const [i,b] of rows.entries()){
    if(!allowed(c,b.t,data.sessions)||b.id!==c.id||i&&b.t<=rows[i-1].t)throw Error('Unsupported session, expired or mismatched contract')
    for(const k of ['o','h','l','c'])ticks(b[k])
    if(b.h<Math.max(b.c,b.o)||b.l>Math.min(b.c,b.o))throw Error('Invalid futures bar')
    if(!i){entry=b.o;limits=levels(c,{...x,entry})}
    const {stop,target}=limits
    if(!i&&x.side*(entry-stop)<=0)throw Error('Stop inside slippage')
    const gap=x.side*(b.o-stop)<=0,better=x.side*(b.o-target)>=0
    const loss=x.side>0?b.l<=stop:b.h>=stop,win=x.side>0?b.h>=target:b.l<=target
    const roll=x.rollAt!=null&&b.t>=x.rollAt
    if(!gap&&!better&&!roll&&!loss&&!win)continue
    const exit=gap?b.o:better?target:roll?b.o:loss?stop:target
    return {...settle(c,{...x,entry,exit}),...limits,reason:gap?'Gap':better?'Target':roll?'Roll flat':loss?'Stop':'Target',ambiguous:!gap&&!better&&!roll&&loss&&win}
  }
  throw Error('No executable exit before data ends')
}
export function registry(host){
  host.textContent='CME Globex · outright USD · 0.25 point tick · Sun–Fri 17:00–16:00 Chicago, subject to exchange closures. No margin assumption. Contract data and holiday windows require authorization.'
  const pick=document.createElement('select'),note=document.createElement('p')
  pick.setAttribute('aria-label','CME contract month')
  for(const [m,[date]] of Object.entries(quarters))pick.add(new Option(m+' · expires '+date,m))
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Chicago'})
  const front=Object.keys(quarters).find(k=>quarters[k][1]>today)
  pick.value=front||Object.keys(quarters).at(-1)
  host.append(pick,note)
  const draw=()=>{
    note.style.whiteSpace='pre-line'
    note.textContent=(pick.value===front?'Calendar front · ':today>=quarters[pick.value][0]?'Expired or expiry day · historical only · ':'Non-front · historical only · ')+'Reference roll '+quarters[pick.value][1]+' · close and reopen separately\n'+Object.keys(products).map(root=>{
      const c=contract(root,pick.value)
      return c.id+' · $'+c.multiplier+'/point · $'+(c.cents/100).toFixed(2)+'/tick'
    }).join('\n')
  }
  pick.onchange=draw;draw()
}

export function calculator(host){
  const box=document.createElement('div')
  box.className='fields'
  host.append(box)
  const fields={}
  for(const [k,label,values] of [
    ['root','Outright',Object.keys(products)],['side','Direction',['Long','Short']],
    ['entry','Hypothetical entry'],['exit','Hypothetical exit'],['qty','Whole contracts'],
    ['slip','Slippage ticks / side'],['commission','Commission cents / side'],['exchange','Exchange cents / side'],['broker','Broker cents / side'],
    ['mode','Stop unit',['Ticks','Points','USD']],['stop','Stop distance or total USD'],['target','Target ticks']
  ]){
    const wrap=document.createElement('label'),control=document.createElement(values?'select':'input')
    wrap.textContent=label
    if(values)for(const value of values)control.add(new Option(value,value))
    else{control.type='number';control.step='any';control.min=0}
    wrap.append(control);box.append(wrap);fields[k]=control
  }
  const button=document.createElement('button'),out=document.createElement('p')
  button.textContent='Calculate hypothetical contract P&L'
  host.append(button,out)
  host.addEventListener('input',()=>{out.textContent=''})
  button.onclick=()=>{
    try{
      if(Object.values(fields).some(f=>!f.value))throw Error('Fill every field. Enter zero for excluded costs.')
      const c=contract(fields.root.value,host.querySelector('select').value)
      const x=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Number(v.value)]))
      x.id=c.id;x.side=fields.side.value==='Long'?1:-1;x.mode=fields.mode.value
      if(x.mode==='USD')x.stop=Math.round(x.stop*100)
      const risks=levels(c,x),result=settle(c,x)
      out.textContent=c.id+' · hypothetical net $'+(result.net/100).toFixed(2)+' · stop '+risks.stop+' · target '+risks.target+' · price risk before fees and exit slippage $'+(risks.risk/100).toFixed(2)+'. No session or margin verification in this calculator.'
    }catch(e){out.textContent=e.message}
  }
}
