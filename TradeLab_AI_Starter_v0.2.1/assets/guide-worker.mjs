import {experiment,standard} from './quant.mjs'
import {run} from './simulator.mjs'
import {challenges} from './challenge.mjs'
import {search} from './discovery.mjs'
import {review} from './health.mjs'
self.onmessage=({data:{rows,total,plans,profile,options,health}})=>{
  try{
    if(health){
      const start=performance.now()
      const result=review({rows,total,p:plans[0],config:health,profile},(progress,text)=>postMessage({progress,text}))
      postMessage({...result,ms:performance.now()-start})
      return
    }
    if(options){
      const start=performance.now()
      let last=-1
      const result=search({rows,total,plans,options},msg=>{
        if(msg.progress-last>=.005){postMessage(msg);last=msg.progress}
      })
      postMessage({...result,ms:performance.now()-start})
      return
    }
    if(rows.length!==Math.floor(total*.8)||total<300)throw Error('At least 300 consecutive closed candles are needed.')
    if(profile){postMessage({runs:challenges(rows,plans[0],profile)});return}
    const results=[]
    for(const [i,p] of plans.entries()){
      const progress=(fraction,text)=>postMessage({progress:(i+fraction)/plans.length,text})
      progress(.01,'Testing '+p.name+' on earlier and later dates…')
      const backtest=run(rows,p,false,total)
      const test=Math.max(10,Math.ceil(rows.length/22)),train=Math.min(Math.max(90,Math.floor(rows.length*.25)),rows.length-test-1)
      const options={...standard,train,test,balance:p.capital}
      const report=experiment(rows,p,options,null,x=>progress(.12+.87*x,x<.55?'Checking new time periods…':x<.7?'Comparing nearby settings…':'Testing costs and trade sequences…'))
      results.push({report,options,backtest})
    }
    postMessage({results})
  }catch(e){postMessage({error:e.message})}
}
