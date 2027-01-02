import {validate} from './simulator.mjs'
import {groups} from './rules.mjs'
import {products} from './futures.mjs'
const frame=m=>({1440:'1D',10080:'1W',43200:'1M'}[m]||String(m))
const fail=message=>{throw Error(message)}
function indicator(k,n,value){
 const expr={Close:'close',Open:'open',High:'high',Low:'low',Volume:'volume',Number:String(value),
  Body:'math.abs(close - open)','Upper wick':'high - math.max(open, close)','Lower wick':'math.min(open, close) - low',
  EMA:'seeded(close, '+n+')',SMA:'ta.sma(close, '+n+')',ATR:'ta.atr('+n+')',RSI:'strength('+n+')',
  'Average volume':'ta.sma(volume, '+n+')','Previous high':'ta.highest(high, '+n+')[1]',
  'Previous low':'ta.lowest(low, '+n+')[1]',
  'Upper band':'ta.sma(close, '+n+') + 2 * ta.stdev(close, '+n+')',
  'Lower band':'ta.sma(close, '+n+') - 2 * ta.stdev(close, '+n+')',
  MACD:'(seeded(close, 12) - seeded(close, 26))',
  Signal:'seeded(seeded(close, 12) - seeded(close, 26), 9)'}
 if(!Object.hasOwn(expr,k))fail('Unsupported indicator')
 return '('+expr[k]+')'
}
export function pine(p,{root,from,to,ticks,commission,contracts,mode='strategy',version=''}){
 validate(p)
 if(!['strategy','indicator'].includes(mode))fail('Select a supported export mode.')
 const dated=mode==='strategy'&&/^(MNQ|MES|NQ|ES)[HMUZ][0-9]{2} /.test(p.revision16||'')?p.revision16.split(' ')[0]:''
 const ticker=dated&&dated.slice(0,-3)===root?dated.slice(0,-2)+'20'+dated.slice(-2):''
 const tag=String(version).replace(/[^a-z0-9 ._:-]/gi,'').slice(0,70)
 if(!Object.hasOwn(products,root)||![from,to].every(Number.isSafeInteger)||from<0||to<=from||to>4102444800000)fail('Choose a futures root and valid UTC dates.')
 if(!Number.isInteger(ticks)||ticks<0||ticks>1000||!Number.isFinite(commission)||commission<0||commission>10000||!Number.isInteger(contracts)||contracts<0||contracts>1000)fail('Check per-side costs and whole contracts.')
 if(p.positions!==1||p.trail||p.even||p.carry)fail('Multiple positions, trailing stops, break-even moves and holding fees cannot be exported.')
 if(Object.keys(p.rules).some(k=>!groups.includes(k)))fail('Unknown rule group. Export blocked.')
 if(!/^[A-Za-z_+0-9/-]+$/.test(p.zone)||!p.days.every(d=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].includes(d)))fail('Unsupported clock or weekdays.')
 if(!contracts&&p.sizing==='Fixed units'&&!Number.isInteger(p.size))fail('Choose a whole-contract override.')
 const defs=[]
 function group(node,otherwise){
  if(!node)return otherwise
  if(node.items)return '('+node.items.map(x=>group(x)).join(node.join==='AND'?' and ':' or ')+')'
  const {left,right,a,b,value,op,frame:m}=node
  const l=indicator(left,a,value),r=indicator(right,b,value)
  const cond=op.startsWith('crosses')?(op==='crosses above'?'ta.crossover':'ta.crossunder')+'('+l+', '+r+')':l+' '+op+' '+r
  const id='rule'+defs.length
  if(defs.length>=40)fail('Maximum 40 conditions for this exporter.')
  defs.push(id+' = '+(m?'request.security(syminfo.tickerid, "'+frame(m)+'", ('+cond+')[1], lookahead = barmerge.lookahead_on)'+(op.startsWith('crosses')?' and timeframe.change("'+frame(m)+'")':''):cond))
  return id
 }
 const [long,short,exitL,exitS,filter]=groups.map(k=>group(p.rules[k],k==='Market filter'?'true':'false'))
 const days=p.days.map(d=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(d)+1).join('')
 const hours=(start,end,zone)=>'not na(time(timeframe.period, "'+start.replace(':','')+'-'+end.replace(':','')+':'+days+'", "'+zone+'"))'
 const budget=p.sizing==='Equity %'?'strategy.equity * '+p.size+' / 100.0':String(p.size)
 const quantity=contracts|| (p.sizing==='Fixed units'?p.size:'math.floor(('+budget+') / unitRisk)')
 const script=`//@version=6
strategy("TradeLab | ${root} | research", overlay = true, pyramiding = 0, initial_capital = ${p.capital}, currency = currency.USD, commission_type = strategy.commission.cash_per_contract, commission_value = ${commission}, slippage = ${ticks}, calc_on_every_tick = false, process_orders_on_close = false)
// TradeLab 1.0.1 · ${tag}
// Simulated orders only. Verify dates, chart contract, margin and tick costs.
if syminfo.type != "futures" or str.contains(syminfo.ticker, "!") or syminfo.root != "${root}" or timeframe.period != "${frame(p.minutes)}"${ticker?' or syminfo.ticker != "'+ticker+'"':''}
    runtime.error("Choose a dated ${ticker||root} contract and ${frame(p.minutes)} timeframe")
seeded(float src, simple int n) =>
    float avg = ta.sma(src, n)
    float v = na
    v := na(v[1]) ? avg : v[1] + 2.0 / (n + 1) * (src - v[1])
    v
strength(simple int n) =>
    float changeValue = ta.change(close)
    float up = ta.rma(math.max(changeValue, 0), n)
    float down = ta.rma(math.max(-changeValue, 0), n)
    down == 0 ? (up == 0 ? 50.0 : 100.0) : 100.0 * up / (up + down)
${defs.join('\n')}
buySignal = ${long}
sellSignal = ${short}
inHours = ${hours(p.start,p.finish,p.zone)}${p.session==='Overlap'?' and '+hours(p.nyStart,p.nyEnd,'America/New_York'):''}
atrValue = ta.atr(${p.atr})
dist = ${p.stopMode==='ATR'?'atrValue * '+p.stop:'close * '+p.stop+' / 100.0'}
reward = ${p.targetMode==='ATR'?'atrValue * '+p.target:p.targetMode==='Percent'?'close * '+p.target+' / 100.0':'dist * '+p.target}
riskTicks = math.max(1, math.round(dist / syminfo.mintick))
profitTicks = math.max(1, math.round(reward / syminfo.mintick))
unitRisk = (riskTicks + 2 * ${ticks}) * syminfo.mintick * syminfo.pointvalue + 2 * ${commission}
showBreak20 = input.bool(false, "Research: show 13-bar range breaks")
hi20 = ta.highest(high[1], 13)
lo20 = ta.lowest(low[1], 13)
pad20 = math.max(syminfo.mintick, ta.sma(ta.tr(true), 14) * 0.1)
up20 = showBreak20 and barstate.isconfirmed and inHours and close >= hi20 + pad20
down20 = showBreak20 and barstate.isconfirmed and inHours and close <= lo20 - pad20
plotshape(up20, "Range break up", shape.triangleup, location.belowbar, color.aqua)
plotshape(down20, "Range break down", shape.triangledown, location.abovebar, color.orange)
if up20 or down20
    alert(up20 ? "Research: range up" : "Research: range down", alert.freq_once_per_bar_close)
float qty = ${quantity}
var int entries = 0
var int losses = 0
var int lastExit = na
var float base = strategy.equity
var float peak = strategy.equity
var bool halted = false
var bool paused = false
if ta.change(int(time / 86400000)) != 0
    entries := 0
    base := nz(strategy.equity[1], strategy.equity)
    paused := false
if ta.change(strategy.closedtrades) > 0
    lastExit := bar_index
    losses := strategy.closedtrades.profit(strategy.closedtrades - 1) < 0 ? losses + 1 : 0
peak := math.max(peak, strategy.equity)
halted := halted or strategy.equity <= peak * (1 - ${p.drawdown} / 100.0) or losses >= ${p.streak}
paused := paused or strategy.equity <= base * (1 - ${p.daily} / 100.0)
if barstate.isconfirmed
    if time_close >= ${to} or halted or paused
        strategy.close_all()
    else
        if strategy.position_size > 0 and ${exitL}
            strategy.close("L")
        if strategy.position_size < 0 and ${exitS}
            strategy.close("S")
        if time >= ${from} and inHours and ${filter} and strategy.position_size == 0 and entries < ${p.perDay} and (na(lastExit) or bar_index - lastExit >= ${p.cooldown}) and qty >= 1 and not na(profitTicks) and not na(riskTicks) and buySignal != sellSignal
            entries += 1
            if buySignal
                strategy.entry("L", strategy.long, qty = qty)
                strategy.exit("LX", "L", loss = riskTicks, profit = profitTicks)
            else
                strategy.entry("S", strategy.short, qty = qty)
                strategy.exit("SX", "S", loss = riskTicks, profit = profitTicks)
var table review = table.new(position.top_right, 1, 3)
if barstate.islast
    table.cell(review, 0, 0, "Research only · " + syminfo.ticker + " · " + timeframe.period, text_color = color.aqua, bgcolor = color.black)
    table.cell(review, 0, 1, "Closed trades " + str.tostring(strategy.closedtrades) + " · Wins " + (strategy.closedtrades > 0 ? str.tostring(100.0 * strategy.wintrades / strategy.closedtrades, "#.0") + "%" : "n/a"), text_color = color.white, bgcolor = color.black)
    table.cell(review, 0, 2, "Net USD " + str.tostring(strategy.netprofit, "#.00") + " · Unvalidated", text_color = color.white, bgcolor = color.black)
`
 if(mode==='strategy')return script
 // Share the validated rule/indicator expressions, but no order or account state.
 const common=script.slice(script.indexOf('if syminfo.type'),script.indexOf('float qty ='))
 const confirmations=defs.map((d,i)=>d.includes('request.security')?'rule'+i:null).filter(Boolean)
 return `//@version=6
indicator("TradeLab | ${root} | Intelligence · research", overlay = true)
// TradeLab 1.0.1 · ${tag}
// Research conditions only. Source backtest window ${from} through ${to} exclusive (UTC ms).
// Indicator monitors chart bars outside that window too. No fills, sizing or account checks.
// Assumptions: ${contracts} contracts (0 = dynamic), USD ${commission} and ${ticks} ticks per side.
${common}
filterOK = ${filter}
exitLong = ${exitL}
exitShort = ${exitS}
showForming = input.bool(false, "Observe forming bars (unverified, can change)")
enableNotice = input.bool(false, "Enable on-platform close notifications")
showPanel = input.bool(true, "Show market summary")
fastMA = ta.ema(close, 9)
slowMA = ta.ema(close, 21)
vol = ta.atr(14)
moment = close - close[5]
ceiling = ta.highest(high, 20)[1]
floorPrice = ta.lowest(low, 20)[1]
volBase = ta.sma(volume, 20)
avgVol = ta.sma(vol, 30)
motion = math.abs(fastMA - slowMA) / math.max(vol, syminfo.mintick)
trend = fastMA > slowMA ? "Up" : fastMA < slowMA ? "Down" : "Flat"
regime = vol > avgVol * 1.5 ? "Elevated range" : motion > 0.75 ? "Directional" : "Mixed"
structure = close > ceiling ? "Break above" : close < floorPrice ? "Break below" : high > ceiling and close < ceiling ? "Upper rejection" : low < floorPrice and close > floorPrice ? "Lower rejection" : "Inside"
var float orHi = na
var float orLo = na
var int countOR = 0
int clockMinute = hour(time, "America/Toronto") * 60 + minute(time, "America/Toronto")
if timeframe.change("D") or clockMinute == 570
    orHi := na
    orLo := na
    countOR := 0
if timeframe.isminutes and 30 % timeframe.multiplier == 0 and clockMinute >= 570 and clockMinute < 600
    orHi := math.max(nz(orHi, high), high)
    orLo := math.min(nz(orLo, low), low)
    countOR += timeframe.multiplier
rangeText = countOR != 30 or clockMinute < 600 ? "Unavailable / building" : close > orHi ? "Above" : close < orLo ? "Below" : "Inside"
ready = not na(ceiling) and not na(avgVol) and not na(riskTicks) and not na(profitTicks) and riskTicks > 0 and profitTicks > 0
confirmed = barstate.isconfirmed and ready
longSetup = confirmed and inHours and filterOK and buySignal and not sellSignal
shortSetup = confirmed and inHours and filterOK and sellSignal and not buySignal
direction = longSetup ? 1 : shortSetup ? -1 : 0
stopLevel = direction == 0 ? na : close - direction * riskTicks * syminfo.mintick
targetLevel = direction == 0 ? na : close + direction * profitTicks * syminfo.mintick
plot(stopLevel, "Illustrative stop", color.red, style = plot.style_circles)
plot(targetLevel, "Illustrative target", color.aqua, style = plot.style_circles)
alertcondition(enableNotice and (up20 or down20), "Range research", "Confirmed range break")
alertcondition(enableNotice and longSetup, "Long condition", "Research only: long rules matched at close")
alertcondition(enableNotice and shortSetup, "Short condition", "Research only: short rules matched at close")
alertcondition(enableNotice and confirmed and (exitLong or exitShort), "Exit condition", "Research only: check exit rules at close")
reason = not ready ? "WAIT: warmup" : not inHours ? "NO TRADE: outside session" : not filterOK ? "NO TRADE: filter" : buySignal and sellSignal ? "WAIT: opposing rules" : longSetup ? "Long rules matched" : shortSetup ? "Short rules matched" : "WAIT: no entry"
exitText = exitLong and exitShort ? "Both sides" : exitLong ? "Long" : exitShort ? "Short" : "None"
higherText = ${confirmations.length?confirmations.map(k=>'('+k+' ? "Y " : "N ")').join(' + '):'"None configured"'}
var table info = table.new(position.top_right, 1, 12)
lineInfo(int i, string txt) =>
    table.cell(info, 0, i, txt, text_color = i == 0 ? color.aqua : color.white, bgcolor = color.rgb(20, 21, 25))
if barstate.islast and showPanel
    int k = barstate.isconfirmed or showForming ? 0 : 1
    lineInfo(0, barstate.isconfirmed ? "CONFIRMED · research" : showForming ? "FORMING · unverified" : "LAST CLOSED · research")
    lineInfo(1, trend[k] + " · EMA gap / ATR " + str.tostring(motion[k], "#.00") + " · " + regime[k])
    lineInfo(2, "5-bar move " + str.tostring(moment[k], format.mintick) + " · ATR " + str.tostring(vol[k], format.mintick))
    lineInfo(3, "Relative volume " + (volBase[k] > 0 ? str.tostring(volume[k] / volBase[k], "#.00") : "n/a"))
    lineInfo(4, structure[k] + " · " + str.tostring(floorPrice[k], format.mintick) + " / " + str.tostring(ceiling[k], format.mintick))
    lineInfo(5, "Toronto opening range: " + rangeText[k])
    lineInfo(6, "Higher rules in order: " + higherText[k])
    lineInfo(7, barstate.isconfirmed or not showForming ? reason[k] : "WAIT: forming bar")
    lineInfo(8, "Closed exit conditions: " + (barstate.isconfirmed ? exitText : exitText[1]))
    lineInfo(9, "Stop / target: " + str.tostring(stopLevel[k], format.mintick) + " / " + str.tostring(targetLevel[k], format.mintick))
    lineInfo(10, "Planned R " + str.tostring(profitTicks[k] / riskTicks[k], "#.00") + " · risk USD/unit " + str.tostring(unitRisk[k], "#.00"))
    lineInfo(11, "Check exchange delay · no validated edge")
`
}
