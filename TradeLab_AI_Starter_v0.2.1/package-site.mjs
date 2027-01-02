import {readFile,mkdir,writeFile,readdir,lstat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=new URL('./public-beta/',import.meta.url)
const files=['index.html','reset.html','sw.js','manifest.webmanifest',...'alerts20.mjs intelligence.mjs patterns.mjs fusion.mjs benchmark18.mjs risk17.mjs center17.mjs session16.mjs replay16.mjs contract-study.mjs contract-worker.mjs contract-ui.mjs pine.mjs supply.mjs companion.mjs limits.mjs online.mjs online-ui.mjs firms.mjs firms-ui.mjs evidence.mjs display.woff2 display-LICENSE.txt preview.css orbit.mjs bounds.mjs access.mjs edge.mjs edge-worker.mjs edge-ui.mjs brand.svg inter.woff2 inter-LICENSE.txt identity.css app.js engine.js charts-LICENSE.txt icon-192.png icon-512.png simple.css style.css'.split(' ').map(f=>'assets/'+f),
  ...'workspace backup beta canada clock policy reset wealth challenge charts database discovery feed frames futures guide-worker guide guided health-ui health lab market paper-overlay paper-store paper-ui paper plot preload quant-worker quant regimes report research-worker risk rules search-ui simple-ui simulator studio tape'.split(' ').map(f=>'assets/'+f+'.mjs')]
const content=new Map()
for(const path of files){
  const file=new URL(path,import.meta.url)
  assert((await lstat(file)).isFile())
  const raw=await readFile(file)
  content.set(path,/\.(png|woff2)$/.test(path)?raw:Buffer.from(raw.toString().replaceAll('\r\n','\n')))
}
function replace(path,from,to){
  const before=String(content.get(path))
  assert(before.includes(from),path+' expected '+from)
  content.set(path,Buffer.from(before.replace(from,to)))
}
replace('assets/policy.mjs','packaged=false','packaged=true')
replace('index.html',' https://www.bitstamp.net https://api.kraken.com wss://ws.kraken.com','')
const hash=createHash('sha256')
for(const [path,bytes] of content)hash.update(path).update(bytes)
const id=hash.digest('hex').slice(0,16)
replace('index.html','<title>','<meta name="build" content="'+id+'"><title>')
replace('sw.js','shell-1.0.0','shell-1.0.0-'+id)
const digests=Object.fromEntries([...content].filter(([k])=>k!=='sw.js').map(([k,b])=>[k,createHash('sha256').update(b).digest('hex')]))
replace('sw.js','const expected=null','const expected='+JSON.stringify(digests))
const worker=String(content.get('sw.js'))
for(const path of files){
  if(!['sw.js','assets/charts-LICENSE.txt','assets/inter-LICENSE.txt'].includes(path))assert(worker.includes("'./"+path+"'"),'Missing shell file '+path)
  if(path.endsWith('.mjs'))for(const [,ref] of String(content.get(path)).matchAll(/(?:from |import\(|new URL\()['"]\.\/([\w.-]+\.mjs)/g))assert(content.has('assets/'+ref),ref)
}
const manifest=JSON.parse(content.get('manifest.webmanifest'))
assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./')
for(const icon of manifest.icons)assert(content.has(icon.src))
for(const dir of [root,new URL('assets/',root)]){
  await mkdir(dir,{recursive:true})
  assert((await lstat(dir)).isDirectory())
  for(const item of await readdir(dir,{withFileTypes:true})){
    if(dir===root&&item.isDirectory()&&item.name==='assets')continue
    assert(item.isFile()&&content.has((dir===root?'':'assets/')+item.name),'Unexpected artifact entry '+item.name)
  }
}
for(const [path,bytes] of content){
  const out=new URL(path,root)
  await writeFile(out,bytes)
  assert.deepEqual(await readFile(out),bytes)
}
console.log('TradeLab 1.0.0',id,files.length,'public files verified')
