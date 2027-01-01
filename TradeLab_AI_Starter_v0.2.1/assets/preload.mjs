import {requireAccess} from './policy.mjs'
// Kraken REST and WS v2 share the per-book trade ID. Never synthesize ticks.
const pairs={'BTC/USD':'XXBTZUSD','ETH/USD':'XETHZUSD'}
export function parseTrades(payload,symbol,now=Date.now()){
  const raw=payload?.result?.[pairs[symbol]]
  if(!Array.isArray(raw)||payload.error?.length||!raw.length)throw Error('No recent Kraken trades returned')
  return raw.map(row=>{
    if(!Array.isArray(row))throw Error('Unexpected trade format')
    const trade={id:row[6],price:Number(row[0]),quantity:Number(row[1]),t:Math.floor(Number(row[2])*1000)}
    if(!Number.isSafeInteger(trade.id)||trade.id<1||!Number.isSafeInteger(trade.t)||trade.t<1||trade.t>now+10000||
      ![trade.price,trade.quantity].every(x=>Number.isFinite(x)&&x>0))throw Error('Incomplete trade details')
    return trade
  })
}
let next=0
export async function recent(symbol,signal,request=fetch){
  requireAccess()
  if(!Object.hasOwn(pairs,symbol))throw Error('Unsupported pair')
  for(let i=0;i<3;i++){
    signal.throwIfAborted()
    if(Date.now()<next)await new Promise(resolve=>setTimeout(resolve,Math.min(30000,next-Date.now())))
    signal.throwIfAborted()
    if(next>Date.now())throw Error('Please allow the exchange to cool down')
    next=Date.now()+1200
    let res
    try{
      res=await request('https://api.kraken.com/0/public/Trades?pair='+pairs[symbol]+'&count=1000',
        {signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'})
    }catch{signal.throwIfAborted()}
    if(res?.ok)return parseTrades(await res.json(),symbol)
    if(res&&res.status<500&&res.status!==429)throw Error('Kraken HTTP '+res.status)
    next=Date.now()+Math.max(2000*2**i,1000*Number(res?.headers?.get('Retry-After')||0)||0)
  }
  throw Error('Kraken trade history unavailable')
}
