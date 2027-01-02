import {research,paired} from './contract-study.mjs'
self.onmessage=({data})=>{
 try{if(data.pair)return postMessage({combined:paired(data.pair,data.budget,data.maxMicro)})
 postMessage({result:research(data,(runs,skips)=>postMessage({runs,skips}))})}
 catch(e){postMessage({error:e.message})}
}
