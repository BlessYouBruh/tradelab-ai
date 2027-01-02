const field=(id,title,value,step='any')=>'<label>'+title+'<input type="number" step="'+step+'" id="'+id+'" value="'+value+'"></label>'
export const home=`
<section class="guided" data-page="overview">
<div class="hero">
<div><span class="eyebrow">STRATEGY RESEARCH</span>
<h2>How does your strategy hold up?</h2>
<p id="nextStep">Start with a rule you know, or try the full workflow with synthetic prices.</p>
<div class="actions"><button id="begin">Test my strategy</button><button class="secondary" id="demoNow">Run a demo</button></div></div>
<aside><span>Research verdict</span><strong id="homeVerdict">Not evaluated</strong><p id="homeStrategy">No strategy tested yet</p></aside>
</div>
<details><summary>First visit? Choose a research workflow</summary><p>Run a demo immediately. For real Windows samples, open My Strategy → Analyze my strategy on real futures. Compare timeframes and reward targets together, then practice historical replay. In Prop Firm, save your agreement and evaluate account risk. Freeze a result there to monitor paper outcomes, or use Strategy Health for historical reviews. TradingView monitoring needs your own authorized chart. Native live CME prices are unavailable.</p></details>
<div class="quick">
<button id="discoverGuide"><span>01 / EXPLORE</span>Discover potential strategies <b>↗</b></button>
<button data-go="prop"><span>02 / EVALUATE</span>Simulate a prop-firm challenge <b>↗</b></button>
<button data-go="live"><span>03 / OBSERVE</span>Watch the live market <b>↗</b></button>
</div>
<div class="summaryGrid">
<div class="panel"><h3>Market watch</h3><strong id="homePrice">WAIT</strong><p id="homeFeed">No live market selected</p><p id="homeCoverage"></p></div>
<div class="panel"><h3>Research data</h3><p id="homeData">Choose a market in My Strategy.</p></div>
<div class="panel"><h3>Simulated risk</h3><p id="homeRisk">Set your risk limit in My Strategy.</p><p id="homeProp">Challenge not evaluated</p></div>
</div></section>
<section class="guided panel" data-page="strategy">
<span class="eyebrow">MY STRATEGY</span><h2>What would you like to test?</h2>
<div class="quick" id="pathsGuide"><button value="mine">Test my existing strategy</button><button value="template">Explore demonstration strategies</button><button value="discover">Compare three templates</button></div>
<p id="pathHelp"></p>
<div id="templateChoices" class="actions"><button>Trend</button><button>Breakout</button><button>Mean reversion</button></div>
<div class="fields"><label>Market<select id="guideSource"><option value="Synthetic">Synthetic demo · no network</option><option>Bitstamp BTC/USD</option><option>Bitstamp ETH/USD</option><option>Kraken BTC/USD</option><option>Kraken ETH/USD</option></select></label>
<label>Candle length<select id="guideFrame"><option value="1440">One day</option><option value="240">Four hours</option><option value="60">One hour</option></select></label></div>
<p id="planData" class="foot"></p>
<div id="guidedRules">
<h3>Buy and sell rules · long only</h3>
<div class="fields"><label>Strategy name<input id="guideName" value="My strategy"></label>
${field('lookback','Look back this many candles',20,1)}
<label>Buy when<select id="buyRule"><option value="trend">Price closes above its moving average</option><option value="high">Price closes above earlier highs</option><option value="dip">Momentum is low (RSI below 30)</option></select></label>
<label>Sell when<select id="sellRule"><option value="below">Price closes below its moving average</option><option value="low">Price closes below earlier lows</option><option value="recover">Momentum recovers (RSI above 50)</option></select></label></div>
<p class="foot">Uses exponential moving averages. Trades enter at the next opening price. For other rules, shorts or multiple timeframes switch to Advanced.</p></div>
<details><summary>Account, stops and risk</summary><div class="fields">
${field('guideCapital','Starting balance ($)',10000)}${field('guideSize','Planned risk per trade (%)',1)}
${field('guideStop','Stop distance (%)',2)}${field('guideReward','Target as a multiple of risk',2)}${field('guideCooldown','Candles to wait after exit',0,1)}</div>
<p>Illustrative settings only. Actual losses can exceed your planned amount. Fees 0.1% and slippage 0.05% per side.</p></details>
<div class="actions"><button id="guideAnalyze">Analyze Strategy</button><button id="improveOpen" class="secondary">Improve my strategy</button><button id="saveGuided" class="secondary">Save a copy</button></div>
<details><summary>Saved strategies</summary><label>Choose a version<select id="savedGuides"></select></label><button id="editGuide">Edit a copy</button></details>
<p id="guideFeedback" role="status"></p></section>
<section class="guided panel" data-page="research">
<span class="eyebrow">RESEARCH</span><h2 id="guideVerdict">Not evaluated</h2><p id="researchNote">No results yet. Start a guided analysis or try the demonstration.</p>
<div id="researchProgress" hidden><progress id="workDone" max="1"></progress><button id="stopGuide" class="secondary">Cancel analysis</button></div>
<details id="guideBars" hidden><summary>Inspect research candles</summary>
<label>Chart timeframe<select id="guideScale"></select></label><p id="guideBarCount"></p>
<div class="figure" id="guideFigure"><div class="tools"><select aria-label="Research chart time"></select><button class="fit secondary">Fit</button><button class="expand secondary">Fullscreen</button></div><output></output><div class="plot"></div><a class="foot" href="https://www.tradingview.com/" rel="noreferrer" target="_blank">TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc.</a></div></details>
<div id="guideResults"></div><div class="actions"><button id="testChanges" hidden>Test Suggested Improvements</button><button class="secondary" data-go="strategy">My Strategy</button></div>
<label>Local research history<select id="guideHistory"></select></label></section>
<section class="panel shared" data-page="prop" id="challengePanel">
<span class="eyebrow">PROP FIRM</span><h2>Would the account survive?</h2><p>Apply generic challenge rules across different starting dates. This is an illustration, not an official firm evaluation.</p>
<details id="propGuide"><summary>Set up my challenge</summary>
<p>1. Copy the evaluation balance, target and loss limits from your product’s current rules. Use percentages of starting balance. A $500 daily limit on $10,000 is 5%.</p>
<p>2. Open Drawdown below. Static keeps the starting floor fixed. Intraday follows observed equity peaks. End of day follows closing balances. Enter the firm’s reset zone and time separately from the chart timezone.</p>
<p>3. Check entry hours, maximum quantity, consistency, minimum days, any second target and costs. Uncertain means candle order could change the outcome.</p>
<button class="secondary" id="checkChallenge">Review my limits</button><p id="challengeSummary" role="status"></p></details>
<label>Strategy source<select id="propSource"><option value="guide">Last guided analysis</option><option value="custom">Advanced custom draft and loaded history</option><option value="original">Original Advanced baseline and loaded history</option><option value="demo">Trend demonstration · synthetic prices</option></select></label>
<div class="fields">${field('pcapital','Challenge balance ($)',10000)}${field('pgoal','Profit target (%)',8)}
${field('pday','Daily loss limit (%)',5)}${field('ptotal','Total loss limit (%)',10)}</div>
<details><summary>Drawdown, reset and trading rules</summary><div class="fields">
<label>Loss limit follows<select id="pmodel"><option>Static</option><option>Intraday</option><option>End of day</option></select></label>
<label>Lock trailing floor at starting balance<select id="plock"><option>No</option><option>Yes</option></select></label>
${field('pdays','Minimum days with an entry',3,1)}${field('pconsistent','Largest day as % of profit (100 disables)',100)}
<label>Reset timezone<input id="pzone" value="UTC"></label><label>Daily reset<input id="presetTime" type="time" value="00:00"></label>
<label>First entry time<input id="popen" type="time" value="00:00"></label><label>Stop entries before<input id="pclose" type="time" value="00:00"></label>
${field('pqty','Maximum open units or contracts (0 disables)',0,1)}${field('psecond','Second phase target % (0 disables)',0)}
</div><p class="foot">Use an IANA timezone such as America/New_York. Equal times allow all hours. Choose candles aligned with your reset to reduce uncertainty.</p></details>
<details><summary>Fees and hypothetical payout</summary><div class="fields">
${field('pfee','Fee per attempt ($)',0)}${field('pgross','Assumed eligible funded profit ($)',0)}${field('psplit','Payout share (%)',80)}</div></details>
<button id="simulateChallenge">Simulate challenge</button><button id="stopChallenge" class="secondary" hidden>Cancel simulation</button><p id="propMessage" role="status"></p><div id="survival"></div></section>
<section class="guided panel" data-page="strategy" id="riskSimple">
<details><summary>Calculate futures position size</summary><p>Hypothetical individual CME contracts only. No live quotes, continuous prices or margin checks.</p>
<form id="sizeForm"><div class="fields"><label>Instrument<select name="root"><option value="">Choose a contract</option><option value="NQ">NQ · E-mini Nasdaq-100</option><option value="ES">ES · E-mini S&amp;P 500</option><option value="MNQ">MNQ · Micro E-mini Nasdaq-100</option><option value="MES">MES · Micro E-mini S&amp;P 500</option></select></label>
<label>Contract month<select id="month" name="month"></select></label></div>
<label><input type="checkbox" id="historicalContract" name="historical"> Historical review · allow expired months</label><p id="contractState"></p>
<div class="fields"><label>Account ($)<input name="capital" type="number" value="10000"></label>
<label>Direction<select name="direction"><option value="1">Long</option><option value="-1">Short</option></select></label>
<label>Entry price<input name="entry" type="number" step=".25"></label><label>Stop price<input name="stop" type="number" step=".25"></label><label>Target price<input name="target" type="number" step=".25"></label><label>Maximum risk ($)<input name="budget" type="number" step=".01"></label>
<label>All fees per contract per side ($)<input name="fees" type="number" step=".01"></label>
<label>Slippage ticks per side<input name="slip" type="number" step="1"></label></div><button>Calculate size</button></form><p id="riskAnswer" role="status"></p></details></section>`
