const id=k=>document.getElementById(k)
export function orbit(){
  const main=document.querySelector('main')
  main.insertAdjacentHTML('beforebegin',`<section id="sky" hidden aria-label="TradeLab AI introduction">
    <canvas aria-hidden="true"></canvas>
    <header><img src="assets/brand.svg" width="36" alt=""><span>TradeLab AI</span><button id="quiet"></button><button id="pauseSky"></button></header>
    <div class="edition">01 &nbsp; / &nbsp; EQUITY INDEX FUTURES</div>
    <div class="cover"><h1><em>Trade</em>Lab <i>AI</i></h1>
    <p>Explore patterns. Test your strategy. Understand risk.</p>
    <button id="enterDesk">Start exploring &nbsp; ↗</button></div>
    <footer><span>Research only · No live orders</span><span>v1.0.0 · Research Edition</span></footer></section>`)
  document.querySelector('[data-page=settings] h2').insertAdjacentHTML('afterend',`<section id="soundSettings"><h3>Sound &amp; startup</h3><div class="fields">
    <label><input type="checkbox" id="sound"> Interface sounds</label><label>Interface volume<input type="range" id="volume"></label>
    <label><input type="checkbox" id="alerts"> Paper alerts</label><label>Alert volume<input type="range" id="level"></label>
    <label><input type="checkbox" id="welcome"> Show introduction on startup</label><label><input type="checkbox" id="still"> Reduce motion</label></div>
    <div class="actions"><button id="previewTone">Preview sound</button><button class="secondary" id="revisit">Replay introduction</button></div></section>`)
  const key='tradelab.orbit',prefs={sound:true,volume:20,alerts:true,level:20,welcome:true,still:matchMedia('(prefers-reduced-motion: reduce)').matches}
  let stored={}
  try{stored=JSON.parse(localStorage.getItem(key))||{}}catch{}
  let audio,previous,raf,active=false,last=0,elapsed=0,px=0,py=0,quality=1
  function tone(alert=false){
    if(!prefs[alert?'alerts':'sound'])return
    try{
      audio??=new AudioContext()
      if(audio.state==='suspended')audio.resume().catch(()=>{})
      const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
      osc.frequency.value=alert?620:435
      osc.frequency.exponentialRampToValueAtTime(alert?810:370,now+.09)
      gain.gain.setValueAtTime(0,now)
      gain.gain.linearRampToValueAtTime(.0012*prefs[alert?'level':'volume'],now+.009)
      gain.gain.linearRampToValueAtTime(0,now+.13)
      osc.connect(gain).connect(audio.destination);osc.start();osc.stop(now+.14)
    }catch{}
  }
  document.addEventListener('click',e=>{
    if(e.isTrusted&&e.target.closest('button:not(#quiet)'))tone()
  },true)
  let prior=''
  new MutationObserver(()=>{
    const state=id('paperWhy').textContent
    if(prior&&prior!==state&&/entry filled|exit filled|risk limit|breach|stop loss|take profit|market exit/i.test(state))tone(true)
    prior=state
  }).observe(id('paperWhy'),{subtree:true,childList:true})
  const sky=id('sky'),canvas=sky.querySelector('canvas')
  let ctx
  try{ctx=canvas.getContext('2d')}catch{}
  let seed=361
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const stars=Array.from({length:1250},()=>[rand(),rand(),rand(),rand()*6.28])
  const dots=Array.from({length:11200},(_,i)=>{
    const a=i*2.39996323,z=rand()*2-1,r=Math.sqrt(1-z*z)
    return [r*Math.cos(a),z,r*Math.sin(a),rand(),a]
  })
  function draw(t){
    if(!ctx)return
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,1.5)
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
    const {sin,cos,abs}=Math
    const radius=Math.min(w*.36,h*.272)*(1+.025*sin(t*.69))
    const x=w*.5+px*13+sin(t*.31)*7,y=h*.375+py*10+sin(t*.62)*8
    const angle=t*.102,c=cos(angle),s=sin(angle)
    ctx.fillStyle='#eefaff'
    for(const [a,b,z,l] of stars){
      const X=(a*w+t*(1+6*z)+px*25*z+w)%w,Y=(b*h+t*(.6+z)+py*18*z+h)%h
      ctx.globalAlpha=.24+.35*z+.19*sin(t*(.6+z)+l)
      ctx.fillRect(X,Y,.6+z, .6+z)
      if(z>.976){ctx.globalAlpha*=.3;ctx.fillRect(X-3,Y,8,1);ctx.fillRect(X,Y-3,1,8)}
    }
    const growth=prefs.still?1:Math.min(1,t/1.65)
    for(let i=0;i<dots.length*quality;i++){
      const [a,b,z,k,l]=dots[i],u=a*c-z*s,v=a*s+z*c
      const wave=sin(8*b+3*u+t*.45+v*2)
      const r=radius*(1+.09*wave+(1-growth)**3*k*1.7+.025*k)
      const X=(u*.92+b*.34),Y=b*.92-u*.34
      ctx.globalAlpha=(.42+.58*k)*(.76+.23*v)*(.66+.34*growth)
      ctx.fillStyle=wave>.78?'#97e7f3':'#e7eff4'
      const size=.75+1.05*k+.22*v
      ctx.fillRect(x+r*X,y+r*(Y+.055*sin(u*5+t*.48)),size,size)
    }
    ctx.globalAlpha=1
  }
  function tick(now){
    if(!active||document.hidden||prefs.still)return
    if(now-last>=30){
      if(last&&now-last>70)quality=Math.max(.65,quality-.025)
      elapsed+=last?Math.min(80,now-last)/1000:0
      last=now;draw(elapsed)
    }
    raf=requestAnimationFrame(tick)
  }
  function sync(){
    id('quiet').textContent=prefs.sound?'Sound on':'Sound off'
    id('pauseSky').textContent=prefs.still?'Play motion':'Pause motion'
    sky.classList.toggle('calm',prefs.still)
    cancelAnimationFrame(raf);last=0
    if(!active||document.hidden||!ctx)return
    if(prefs.still){px=py=0;draw(3)}else raf=requestAnimationFrame(tick)
  }
  for(const k in prefs){
    const el=id(k),prop=el.type==='checkbox'?'checked':'valueAsNumber'
    if(typeof stored[k]===typeof prefs[k])prefs[k]=stored[k]
    el[prop]=prefs[k]
    el.oninput=()=>{prefs[k]=el[prop];try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}sync()}
  }
  id('quiet').onclick=()=>id('sound').click()
  id('pauseSky').onclick=()=>id('still').click()
  sky.onpointermove=e=>{if(e.pointerType==='mouse'&&!prefs.still){px=e.clientX/innerWidth-.5;py=e.clientY/innerHeight-.5}}
  document.addEventListener('visibilitychange',sync)
  window.addEventListener('resize',sync)
  function open(){
    if(active)return
    previous=document.activeElement
    active=true;elapsed=0;sky.hidden=false;main.inert=true;document.body.classList.add('opening')
    id('enterDesk').focus({preventScroll:true});sync()
  }
  id('enterDesk').onclick=()=>{
    if(!active)return
    active=false;cancelAnimationFrame(raf);main.inert=false
    document.body.classList.remove('opening')
    const close=()=>{if(!active){sky.hidden=true;canvas.width=0}}
    if(prefs.still||!sky.animate)close()
    else sky.animate([{opacity:1},{opacity:0}],{duration:250}).onfinish=close
    ;(previous===document.body?document.querySelector('.nav [aria-pressed=true]'):previous)?.focus({preventScroll:true})
  }
  id('revisit').onclick=open
  if(prefs.welcome)open()
}
