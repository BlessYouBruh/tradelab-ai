const {chromium}=require(process.env.PW_CORE||'playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
  let initial=true
  const server=(await import('../serve.mjs')).serve('/lab/',()=>initial?'// update fixture\nself.addEventListener("install",()=>{})':null)
  server.listen(0,'127.0.0.1')
  await require('events').once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port+'/lab/'
  let browser
  try{
    browser=await chromium.launch({channel:'msedge',headless:true})
    const p=await (await browser.newContext()).newPage(), errors=[]
    p.on('pageerror',e=>{console.error(e);errors.push(e)})

    await p.goto(url)
    await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
    initial=false
    await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()})
    await p.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting)
    const q=await p.context().newPage()
    await p.close()
    q.on("pageerror",e=>{console.error(e);errors.push(e)})
    await q.goto(url)
    await q.waitForFunction(async()=>!!(await caches.match('./assets/feed.mjs')))
    await q.context().setOffline(true)
    await q.reload()
    await q.waitForSelector('#connection')
    await q.context().setOffline(false)
    console.log('worker update and offline shell OK')
    const nav=name=>q.click('[data-view='+name+']')
    await nav('history')
    await q.click('[data-page=history] summary')
    await q.click('#demo')
    assert.match(await q.innerText('#status'),/SYNTHETIC/)
    await nav('strategy')
    await q.click('#preview')
    assert.match(await q.innerText('#previewResult'),/excluded/)
    assert(await q.isDisabled('#export'))
    await q.click('#run')
    assert.match(await q.innerText('#verdict'),/Synthetic/)
    for(const kind of ['breakout','rsi','ema']){
      await nav('strategy')
      await q.selectOption('#kind',kind)
      await q.click('#run')
      const stats=await q.evaluate(()=>[lastResearch.train.n,lastResearch.valid.n,lastResearch.test.n,+lastResearch.test.ret.toFixed(8)])
      // Synthetic regression values measured at c5bf2bc
      assert.deepEqual(stats,{breakout:[13,4,3,-0.01098024],rsi:[6,2,1,-0.01489568],ema:[8,2,2,0.0047931]}[kind])
    }
    for(const width of [390,1366]){
      await q.setViewportSize({width,height:820})
      for(const name of await q.locator('[data-view]').evaluateAll(xs=>xs.map(x=>x.dataset.view))){
        await nav(name)
        assert.equal(await q.evaluate(()=>document.documentElement.scrollWidth),width,name+' overflow')
      }
      console.log('10 views OK',width)
    }
    await nav('strategy')
    await q.fill('#capital','12345')
    assert(await q.isDisabled('#export'))
    await nav('prop')
    const [download]=await Promise.all([q.waitForEvent('download'),q.click('#saveConfig')])
    await nav('strategy')
    await q.fill('#capital','5000')
    await nav('settings')
    await q.setInputFiles('#loadConfig',await download.path())
    await q.waitForFunction(()=>document.querySelector('#capital').value==='12345')
    console.log('settings JSON round trip OK')
    await nav('settings')
    await q.click('#saveLocal')
    const other=await browser.newPage()
    await other.goto(url)
    assert.equal(await other.inputValue('#capital'),'10000')
    await q.reload()
    assert.equal(await q.inputValue('#capital'),'12345')
    console.log('settings isolation and invalidation OK')
    // Synthetic migration and integrity failure, isolated from live probe.
    await other.evaluate(async()=>{
      const db=await import('./assets/database.mjs')
      const cfg={symbol:'ETH/USD',venue:'Kraken',minutes:60}
      const key='tradelab.ohlc.v1.ETH/USD.60'
      const payload={error:[],result:{XETHZUSD:[3600,7200].map(t=>[t,'1','2','1','2','1','1',1])}}
      localStorage.setItem(key,JSON.stringify({at:Date.now(),payload}))
      await db.migrate()
      const rows=await db.read(cfg)
      if(rows.length!==1||localStorage.getItem(key))throw Error('Migration failed')
      await new Promise((resolve,reject)=>{
        const req=indexedDB.open('tradelab.market')
        req.onsuccess=()=>{
          const tx=req.result.transaction('bars','readwrite')
          tx.objectStore('bars').put({...rows[0],v:20})
          tx.oncomplete=resolve
          tx.onerror=reject
        }
      })
      let rejected=false
      try{await db.read(cfg)}catch(e){rejected=/damaged/.test(e.message)}
      if(!rejected)throw Error('Corrupt cache accepted')
      await db.remove(cfg)
      if((await db.read(cfg)).length)throw Error('Deletion failed')
    })
    console.log('synthetic migration, corruption rejection and deletion OK')
    // Synthetic two-page response. Cancel on page two, then fill just that page.
    let requests=0
    await other.route('https://www.bitstamp.net/api/v2/ohlc/**',async route=>{
      const params=new URL(route.request().url()).searchParams
      requests++
      if(requests===2)return route.abort()
      const start=Number(params.get('start'))
      const ohlc=Array.from({length:Number(params.get('limit'))},(_,i)=>({
        timestamp:start+i*86400,open:'1',high:'2',low:'1',close:'2',volume:'1'
      }))
      await route.fulfill({json:{data:{pair:'ETH/USD',ohlc}},headers:{'access-control-allow-origin':'*'}})
    })
    await other.click('[data-view=history]')
    await other.selectOption('#venue','Bitstamp')
    await other.selectOption('#pair','ETH/USD')
    await other.fill('#from','2020-01-01')
    await other.fill('#to','2022-12-31')
    await other.click('#download')
    await other.waitForFunction(()=>document.querySelector('#status').textContent.includes('page 2'))
    await other.click('#cancel')
    await other.click('#download')
    await other.waitForFunction(()=>!document.querySelector('#download').disabled)
    assert.match(await other.innerText('#status'),/1096 closed/)
    assert.equal(requests,3)
    console.log('synthetic page cancellation and resume OK')
    if(process.env.PROBE){
      await nav('history')
      await q.selectOption('#pair','BTC/USD')
      await q.selectOption('#venue','Bitstamp')
      await q.fill('#from','2021-01-01')
      await q.fill('#to','2025-12-31')
      let calls=0
      q.on('request',r=>{if(r.url().includes('bitstamp.net/api'))calls++})
      const start=Date.now()
      await q.click('#download')
      await q.waitForFunction(()=>!document.querySelector('#download').disabled)
      console.log(await q.innerText('#status'),Date.now()-start,'ms',calls,'requests')
      assert.match(await q.innerText('#status'),/1826 closed/)
      assert.equal(calls,2)
      const original=calls
      await q.reload()
      await nav('history')
      await q.click('#download')
      await q.waitForFunction(()=>!document.querySelector('#download').disabled)
      assert.equal(calls,original)
      assert.match(await q.innerText('#status'),/1826 closed/)
      console.log(await q.innerText('#usage'))
      await q.fill('#to','2026-01-01')
      await q.click('#download')
      await q.waitForFunction(()=>!document.querySelector('#download').disabled)
      assert.match(await q.innerText('#status'),/1827 closed/)
      assert.equal(calls,3)
      console.log('one-day extension OK')
      await q.click('#historical .fit')
      const plot=q.locator('#historical .plot')
      const bounds=await plot.boundingBox()
      assert(bounds.width>300&&bounds.height>180)
      await plot.hover({position:{x:200,y:100}})
      await q.mouse.wheel(0,-120)
      await q.mouse.down()
      await q.mouse.move(bounds.x+300,bounds.y+100,{steps:5})
      await q.mouse.up()
      assert.match(await q.innerText('#historical output'),/ O /)
      await q.click('#historical .expand')
      await q.waitForFunction(()=>!!document.fullscreenElement)
      await q.evaluate(()=>document.exitFullscreen())
      await q.selectOption('#historical select','')
      await q.selectOption('#venue','Kraken')
      await q.fill('#from','')
      await q.fill('#to','')
      await q.click('#download')
      await q.waitForFunction(()=>!document.querySelector('#download').disabled)
      console.log(await q.innerText('#status'))
      await q.click('#restore')
      await q.waitForFunction(()=>!document.querySelector('#download').disabled)
      console.log(await q.innerText('#status'))
      await nav('strategy')
      await q.click('#run')
      assert.equal(await q.evaluate(()=>lastResearch.synthetic),false)
      await nav('live')
      await q.click('#marketPanel summary'); await q.selectOption('#instrument','BTC/USD')
      await q.click('#connect')
      await q.waitForFunction(()=>document.querySelector('#quote').textContent.includes('Stream'),null,{timeout:18000}).catch(()=>{})
      console.log(await q.innerText('#quote'))
      assert.match(await q.innerText('#quote'),/Stream/)
      await q.waitForFunction(()=>document.querySelector('#liveChart output').textContent.includes('forming'))
      await q.selectOption('#frame','60')
      await q.waitForFunction(()=>document.querySelector('#coverage').textContent.includes('closed candles'))
      await q.reload()
      await q.waitForFunction(()=>document.querySelector('#connection').textContent.includes('Connected'))
      assert.equal(await q.inputValue('#frame'),'60')
      await q.click('#disconnect')
      console.log('automatic reconnect and interval restore OK')
    }
    assert.deepEqual(errors,[])
  }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
