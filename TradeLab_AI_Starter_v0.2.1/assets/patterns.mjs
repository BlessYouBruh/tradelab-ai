// Closed-bar research only. Indices are local to one continuous session.
export const version='geometry-2'
const groups={
 candle:'engulfing hammer invertedHammer hangingMan shootingStar star dojiStar midpoint harami haramiCross march doji longLegged dragonfly gravestone spinningTop marubozu pin inside outside tweezer methods threeInside threeOutside',
 swing:'rounding cup spike diamond measured pullback double triple shoulders wedge ascendingTriangle descendingTriangle triangle flag pennant rectangle channel broadening',
 structure:'structure bos shift rejection sweep range opening vwapCross nr4 nr7 expansion fvg'
}
const aliases={cup:'cup and handle / inverse',spike:'V / inverted V',measured:'AB=CD',diamond:'top / bottom',rounding:'top / bottom',double:'M / W',triple:'top / bottom',shoulders:'head and shoulders / inverse',wedge:'rising / falling',triangle:'symmetrical',rectangle:'horizontal channel',channel:'ascending / descending trendline',shift:'CHoCH / MSS',sweep:'SFP proxy',midpoint:'piercing / dark cloud',march:'white soldiers / black crows',star:'morning / evening',dojiStar:'morning / evening doji',methods:'rising / falling three',range:'Donchian',opening:'ORB',fvg:'three-bar non-overlap proxy'}
export const registry=Object.entries(groups).flatMap(([family,list])=>list.split(' ').map(id=>({id,family,aliases:aliases[id]||'',version,inputs:'closed OHLCV',warmup:family==='swing'?'14 + confirmed pivots':14,cost:'bounded',status:'research',hypothesis:'conditional on side, neutral if zero',parameters:{right:[2,5],life:[2,60],retest:[2,15]},confirmation:family==='swing'?'buffered close':'closed observation',invalidation:'event.invalidation',expiry:'event.expiry or point observation',definition:'docs/PATTERN_REGISTRY.md#'+family})))
const abs=Math.abs,avg=a=>a.reduce((n,x)=>n+x,0)/a.length
const high=a=>Math.max(...a.map(b=>b.h)),low=a=>Math.min(...a.map(b=>b.l))
function shape(b){
 const r=b.h-b.l,d=b.c-b.o,B=abs(d),top=Math.max(b.c,b.o),bottom=Math.min(b.o,b.c)
 return {...b,r,d,B,top,bottom,u:b.h-top,lw:bottom-b.l,small:r>0&&B<=.3*r,large:B>=.6*r&&r>0,zero:r>0&&B<=.1*r}
}
export function candles(rows,tol){
 const [a,b,c,d,e]=rows.slice(-5).map(shape),events=[]
 if(!e?.r||rows.length<9)return events
 const add=(id,side=0)=>events.push({id,side})
 const trend=n=>Math.sign(rows.at(-n-1).c-rows.at(-n-4).c)
 const pin=x=>x.B>0&&x.lw>=2*x.B&&x.u<=.15*x.r
 const inv=x=>pin({...x,lw:x.u,u:x.lw})
 const wraps=(x,y)=>y.top>=x.top&&y.bottom<=x.bottom&&y.B>x.B
 if(e.zero)add(e.lw>=.8*e.r?'dragonfly':e.u>=.8*e.r?'gravestone':Math.min(e.u,e.lw)>=.35*e.r?'longLegged':'doji')
 else if(pin(e)||inv(e)){
  const t=trend(1)
  if(!t)add('pin',pin(e)?1:-1)
  else add(pin(e)?t<0?'hammer':'hangingMan':t<0?'invertedHammer':'shootingStar',-t)
 }else if(e.small&&Math.min(e.u,e.lw)>=.2*e.r)add('spinningTop')
 if(e.B>=.9*e.r)add('marubozu',Math.sign(e.d))
 if(e.h<d.h&&e.l>d.l)add('inside')
 if(e.h>d.h&&e.l<d.l)add('outside',Math.sign(e.d))
 for(const s of [1,-1]){
  const up=x=>x.d*s>0,down=x=>x.d*s<0
  const extreme=x=>s===1?x.l:-x.h
  if(trend(2)===-s&&down(d)){
   if(up(e)&&wraps(d,e))add('engulfing',s)
   if(d.large&&e.small&&wraps(e,d)&&(up(e)||e.zero))add(e.zero?'haramiCross':'harami',s)
   if(up(e)&&abs(extreme(d)-extreme(e))<=tol)add('tweezer',s)
   if(d.large&&up(e)&&s*(e.o-d.c)<=0&&s*(e.c-(d.c+d.o)/2)>0&&s*(e.c-d.o)<0)add('midpoint',s)
  }
  if(trend(3)===-s&&up(e)){
   if(down(c)&&c.large&&d.small&&extreme(d)<=extreme(c)&&s*(d.c-(c.o+c.c)/2)<0&&s*(e.c-(c.o+c.c)/2)>0&&e.large)add(d.zero?'dojiStar':'star',s)
   if(down(c)&&up(d)&&s*(e.c-d.c)>0){
    if(wraps(d,c)&&s*(e.c-c.o)>0)add('threeInside',s)
    if(wraps(c,d)&&d.large)add('threeOutside',s)
   }
   if([c,d,e].every(x=>up(x)&&x.large)&&[[c,d],[d,e]].every(([x,y])=>s*(y.c-x.c)>0&&y.o>=x.bottom&&y.o<=x.top))add('march',s)
  }
  if(trend(5)===s&&up(a)&&a.large&&up(e)&&e.large&&[b,c,d].every(x=>x.h<=a.h&&x.l>=a.l&&x.small)&&[b,c,d].filter(down).length>=2&&s*(e.c-a.c)>0)add('methods',s)
 }
 return events
}
function fit(a){
 const x=avg(a.map(p=>p.i)),y=avg(a.map(p=>p.price))
 const slope=avg(a.map(p=>(p.i-x)*(p.price-y)))/avg(a.map(p=>(p.i-x)**2))
 const base=y-slope*x
 return {base,slope,error:Math.max(...a.map(p=>abs(base+slope*p.i-p.price))),touches:a.length}
}
const line=(l,i)=>l.base+i*l.slope
const flat=base=>({base,slope:0})
export function formations(pivots,tol,atr,prior,pole){
 const out=[],end=pivots.at(-1)
 if(!end)return out
 for(const count of [3,5]){
  const a=pivots.slice(-count)
  if(a.length<count||a.at(-1).i-a[0].i>60)continue
  const s=end.side,peaks=a.filter(p=>p.side===s),valleys=a.filter(p=>p.side!==s)
  const [x,y]=[peaks[0],end]
  if(prior(a[0].i)!==s||abs(x.price-y.price)>tol||a.slice(1).some((p,i)=>abs(p.price-a[i].price)<atr))continue
  const limit=s>0?Math.max(...peaks.map(p=>p.price)):Math.min(...peaks.map(p=>p.price))
  const push=(id,n)=>out.push({id,bias:-s,anchors:a,upper:s>0?flat(limit):n,lower:s>0?n:flat(limit)})
  if(count===3)push('double',flat(valleys[0].price))
  else{
   const delta=s*(peaks[1].price-(x.price+y.price)/2),sym=(peaks[1].i-x.i)/(y.i-x.i)
   if(Math.max(...peaks.map(p=>p.price))-Math.min(...peaks.map(p=>p.price))<=tol)push('triple',flat(s>0?Math.min(...valleys.map(p=>p.price)):Math.max(...valleys.map(p=>p.price))))
   else if(delta>=atr&&sym>=.25&&sym<=.75)push('shoulders',fit(valleys))
  }
 }
 const a=pivots.slice(-6)
 if(a.length<4)return out
 const upper=fit(a.filter(p=>p.side===1)),lower=fit(a.filter(p=>p.side===-1))
 const start=a[0].i,n=end.i-start
 const width=i=>line(upper,i)-line(lower,i)
 if(n<6||n>48||Math.max(upper.error,lower.error)>tol||Math.min(width(start),width(end.i))<atr)return out
 const u=upper.slope*n,l=lower.slope*n,parallel=abs(u-l)<=tol,converge=l-u>tol,flatU=abs(u)<=tol,flatL=abs(l)<=tol
 const impulse=pole(start),s=Math.sign(impulse)
 const add=(id,bias=0)=>out.push({id,bias,anchors:a,upper,lower,impulse,contraction:width(end.i)/width(start)})
 if(flatU&&flatL)add('rectangle')
 else if(parallel)add('channel')
 else if(converge)add(flatU?'ascendingTriangle':flatL?'descendingTriangle':u*l>0?'wedge':'triangle',u*l>0?-Math.sign(u):0)
 else add('broadening')
 if(n<=15&&abs(impulse)>=3*atr&&width(start)<=.65*abs(impulse)){
  if(parallel&&s*(u+l)<=tol)add('flag',s)
  if(converge&&u<0&&l>0)add('pennant',s)
 }
 return out
}
const meta=new Map(registry.map(x=>[x.id,x]))
// Experimental pivots. A completed shape only arms a level, never an entry.
export function extended(pivots,rows,atr,tol){
 const out=[]
 function add(id,bias,a,hi,lo){
  out.push({id,bias,anchors:a,upper:flat(Math.max(hi,lo)),lower:flat(Math.min(hi,lo))})
 }
 const d=pivots.at(-1)
 if(!d)return out
 for(const handle of [0,1]){
  const p=pivots.slice(-3-handle)
  if(p.length<3+handle)continue
  const [a,b,c]=p,s=a.side,n=c.i-a.i,depth=s*(a.price-b.price)
  if(a.i<5||s*(rows[a.i].c-rows[a.i-5].c)>=0&& !handle||handle&&s*(rows[a.i].c-rows[a.i-5].c)<=0)continue
  if(abs(c.price-a.price)>tol||depth<3*atr||n>48||abs((b.i-a.i)/n-.5)>.2)continue
  const rim=s>0?Math.max(a.price,c.price):Math.min(a.price,c.price)
  if(n>=4&&n<=8&&!handle&&depth/n>=.5*atr){add('spike',s,p,rim,b.price);continue}
  if(n<12)continue
  // Fit normalized parabola to closing path, reject discontinuous spikes.
  const path=rows.slice(a.i,c.i+1)
  const err=avg(path.map((r,k)=>(s*(a.price-r.c)/depth-4*k*(n-k)/(n*n))**2))
  if(err>.025||path.some((x,i)=>i&&abs(x.c-path[i-1].c)>.4*depth))continue
  if(!handle)add('rounding',s,p,rim,b.price)
  else if(d.i-c.i<=n/2&&s*(c.price-d.price)>=.1*depth&&s*(c.price-d.price)<=.45*depth)add('cup',s,p,rim,d.price)
 }
 if(pivots.length>=3){
  const [a,b,c]=pivots.slice(-3),s=b.side,leg=s*(b.price-a.price),pull=s*(b.price-c.price)
  if(leg>=3*atr&&pull>=.25*leg&&pull<=.65*leg&&c.i-a.i<=20)add('pullback',s,[a,b,c],b.price,c.price)
 }
 if(pivots.length>=4){
  const [a,b,c]=pivots.slice(-4),s=b.side,leg=s*(b.price-a.price),pull=s*(b.price-c.price)
  if(leg>=3*atr&&pull>=.3*leg&&pull<=.8*leg&&abs(s*(d.price-c.price)-leg)<=tol&&d.i-a.i<=36)add('measured',-s,[a,b,c,d],d.price,c.price)
 }
 if(pivots.length>=6){
  const p=pivots.slice(-6),[a,b,c,e,f,g]=p,s=a.side
  if(a.i>=5&&s*(rows[a.i].c-rows[a.i-5].c)>0&&g.i-a.i<=36&&[c.price-a.price,b.price-e.price,c.price-f.price,g.price-e.price,f.price-g.price].every(x=>s*x>=atr))add('diamond',-s,p,f.price,g.price)
 }
 return out
}
export function scanner({contract,source,minutes=1,tick=.25,right=2,life=12,retest=5,revision='1',start}){
 if(!contract||!source||!Number.isFinite(tick)||tick<=0||![minutes,right,life,retest].every(Number.isInteger)||minutes<1||minutes>60||right<2||right>5||life<2||life>60||retest<2||retest>15)throw Error('Invalid scanner settings')
 const ms=minutes*60000,rows=[],pivots=[],active=new Map(),seen=new Set()
 let pv=0,volume=0,last=null
 return function push(b,now=Date.now()){
  const i=rows.length,t=b.t+ms
  if(!Number.isSafeInteger(b.t)||b.t%60000||!Number.isFinite(now)||t>now||b.final===false||b.contract&&b.contract!==contract||i&&rows[i-1].t+ms!==b.t||!i&&start!=null&&start!==b.t||![b.o,b.h,b.l,b.c].every(x=>x>0&&Number.isSafeInteger(x/tick))||b.h<Math.max(b.o,b.c)||b.l>Math.min(b.o,b.c)||!Number.isSafeInteger(b.v)||b.v<=0)throw Error('Incomplete, future or invalid session')
  rows.push({...b});pv+=b.v*(b.h+b.l+b.c)/3;volume+=b.v
  const events=[],j=i-right
  let pivot
  if(j>=right){
   const a=rows.slice(j-right,i+1),center=rows[j],rest=a.filter(x=>x!==center)
   const up=center.h>high(rest),down=center.l<low(rest)
   if(up!==down){
    pivot={i:j,price:up?center.h:center.l,side:up?1:-1,t:center.t,available:t}
    const p=pivots.at(-1)
    if(p?.side!==pivot.side)pivots.push(pivot)
    else if(pivot.side*(pivot.price-p.price)>0)pivots[pivots.length-1]=pivot
    else pivot=null
    if(pivots.length>12)pivots.shift()
   }
  }
  if(i<13)return {events,pivot,ready:false}
  const r=rows.slice(-14),atr=Math.max(tick,avg(r.map((x,k)=>{const prev=rows[i-14+k]?.c??x.o;return Math.max(x.h,prev)-Math.min(x.l,prev)})))
  const tol=Math.max(2*tick,atr*.25),buffer=Math.max(tick,atr*.1),mean=avg(r.map(x=>x.c)),dev=Math.sqrt(avg(r.map(x=>(x.c-mean)**2)))
  const ctx={atr,tol,buffer,mean,z:dev?(b.c-mean)/dev:0,vwap:pv/volume,momentum:b.c-r[8].c,trend:Math.sign(avg(r.slice(-5).map(x=>x.c))-mean),previous:last?.z??0}
  function emit(id,side,state='confirmed',q={},level=b.c){
   const anchors=q.anchors||[],origin=anchors[0]?.t??b.t
   const uid=[version,revision,source,contract,minutes,tick,right,life,retest,id,origin,state,t,side].join('|')
   if(seen.has(uid))return
   seen.add(uid)
   events.push({uid,id,family:meta.get(id).family,version,revision,source,contract,minutes,params:{right,tick,life,retest},start:origin,end:b.t,detected:q.detected??t,available:t,state,side,hypothesis:q.bias??side,level,anchors,upper:q.upper,lower:q.lower,invalidation:q.invalid??(side>0?b.l:side<0?b.h:null),expiry:q.until,atr,tol,buffer,impulse:q.impulse,contraction:q.contraction,age:i-(q.born??i)})
  }
  for(const x of candles(rows.slice(-9),tol))emit(x.id,x.side)
  for(const n of [4,7])if(r.slice(-n,-1).every(x=>x.h-x.l>b.h-b.l))emit('nr'+n,0)
  if(b.h-b.l>=2*atr)emit('expansion',Math.sign(b.c-b.o))
  if(b.l>r[11].h||b.h<r[11].l)emit('fvg',b.l>r[11].h?1:-1)
  if(last&&(last.close-last.vwap)*(b.c-ctx.vwap)<0)emit('vwapCross',Math.sign(b.c-ctx.vwap))
  last={...ctx,close:b.c}
  const prior=k=>k>=5?Math.sign(rows[k].c-rows[k-5].c):0
  const pole=k=>k>=5?rows[k].c-rows[k-5].c:0
  function arm(q,notify=true){
   const key=q.id+':'+q.anchors.at(-1).i
   if(active.has(key))return
   Object.assign(q,{born:i,detected:t,until:t+life*ms})
   active.set(key,q)
   if(notify)emit(q.id,0,'forming',q)
  }
  if(pivot){
   for(const q of [...formations(pivots,tol,atr,prior,pole),...extended(pivots,rows,atr,tol)])arm(q)
   const a=pivots.slice(-4)
   if(a.length===4){
    const changes=[a[2].price-a[0].price,a[3].price-a[1].price]
    if(changes.every(x=>x>tol)||changes.every(x=>x< -tol)){
     const bias=Math.sign(changes[0])
     emit('structure',bias,'confirmed',{anchors:a})
     const hi=a.slice(-2).find(x=>x.side===1),lo=a.slice(-2).find(x=>x.side===-1)
     arm({id:'bos',bias,anchors:a,upper:flat(hi.price),lower:flat(lo.price)},false)
    }
   }
  }
  const prev=r.slice(0,-1),hi=high(prev),lo=low(prev),rejections=[]
  for(const s of [1,-1]){
   const level=s>0?hi:lo,tip=s>0?b.h:b.l
   if(s*(b.c-level)>=buffer&&!Array.from(active.values()).some(q=>q.id==='range'&&q.side===s)){
    arm({id:'range',anchors:[{t:prev[0].t,i:i-13,price:level}],upper:flat(hi),lower:flat(lo)},false)
   }
   if(s*(b.c-level)<-buffer&&s*(tip-level)>=-tol)rejections.push([s*(tip-level)>=tick?'sweep':'rejection',-s,level])
  }
  for(const [id,side,level] of rejections)emit(id,rejections.length>1?0:side,rejections.length>1?'ambiguous':'confirmed',{},level)
  if(30%minutes===0&&i===Math.max(13,30/minutes)){
   const opening=rows.slice(0,30/minutes)
   arm({id:'opening',anchors:[{i:0,t:opening[0].t,price:opening[0].c}],upper:flat(high(opening)),lower:flat(low(opening))},false)
  }
  for(const [key,q] of active){
   const h=line(q.upper,i),l=line(q.lower,i)
   if(t>q.until||!q.side&&h<=l){emit(q.id,q.side||0,'expired',q,q.level);active.delete(key);continue}
   if(q.side){
    const s=q.side,level=q.level
    if(s*(b.c-level)<=-buffer){emit(q.id,-s,'failed',q,level);active.delete(key)}
    else if(q.touch&&s*(b.c-q.touch)>0){emit(q.id,s,'retest',q,level);active.delete(key)}
    else if(!q.touch&&abs((s>0?b.l:b.h)-level)<=tol&&s*(b.c-level)>=0){q.touch=s>0?b.h:b.l;emit(q.id,s,'pending',q,level)}
    continue
   }
   const s=b.c>=h+buffer?1:b.c<=l-buffer?-1:0
   if(!s){
    if(['channel','rectangle'].includes(q.id)&&!q.bounce){
     const d=abs(b.l-l)<=tol&&b.c>l+tol?1:abs(b.h-h)<=tol&&b.c<h-tol?-1:0
     if(d){q.bounce=true;emit(q.id,d,'bounce',q,d>0?l:h)}
    }
    continue
   }
   const level=s>0?h:l
   q.invalid=s>0?l:h
   if(q.id==='bos'&&q.bias!==s)q.id='shift'
   if(q.bias&&q.bias!==s&&q.id!=='shift'){emit(q.id,s,'invalidated',q,level);active.delete(key);continue}
   Object.assign(q,{side:s,level,until:t+ms*retest})
   emit(q.id,s,'break',q,level)
  }
  return {events,pivot,ready:true,ctx}
 }
}
