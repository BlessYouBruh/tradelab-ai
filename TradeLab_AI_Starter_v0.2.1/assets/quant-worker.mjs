import {experiment} from './quant.mjs'
self.onmessage=({data:{rows,p,c,other}})=>{
  try{
    const start=performance.now()
    const result=experiment(rows,p,c,other,progress=>postMessage({progress}))
    postMessage({result,elapsed:performance.now()-start})
  }catch(e){postMessage({error:e.message})}
}
