export const frames=[-1,-5,-15,-30,1,3,5,15,30,60,120,240,1440,10080,43200]
export const label=m=>m<0?-m+'s':m===43200?'Month':m===10080?'Week':m===1440?'Day':m>=60?m/60+'h':m+'m'
export const native=(venue,m)=>m===43200||venue==='Bitstamp'&&m===10080?1440:venue==='Kraken'&&m===3?1:venue==='Kraken'&&m===120?60:m
export const duration=m=>m<0?-1000*m:m*60000
export function bucket(t,m){
  const date=new Date(t)
  return m===43200?Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1):Math.floor(t/duration(m))*duration(m)
}
export function end(t,m){
  const d=new Date(t)
  return m===43200?Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1):t+duration(m)
}
export function roll(rows,base,m){
  if(base===m)return rows
  if(m<=base||m%base&&m!==43200||m===43200&&1440%base)throw Error('Incompatible confirmation interval')
  let bar,next
  const out=[]
  for(const b of rows){
    const t=bucket(b.t,m)
    if(b.t===t)bar={t,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v}
    else if(bar&&bar.t===t&&b.t===next){
      bar.h=Math.max(bar.h,b.h)
      bar.l=Math.min(bar.l,b.l)
      bar.c=b.c
      bar.v+=b.v
    }else bar=null
    next=end(b.t,base)
    if(bar&&next===end(t,m))out.push(bar)
  }
  return out
}
export const missing=(rows,m)=>rows.reduce((n,b,i)=>n+Number(i>0&&b.t!==end(rows[i-1].t,m)),0)
