# TradeLab AI v1.0.0-beta.1

Static research PWA. No login, paid API, trained model, order routing or investment recommendations. The folder name retains the original release number.

## Local release candidate

The package offers opt-in [Canadian reference history](docs/MARKET_ACCESS.md), synthetic research and paper exercises. External trading feeds remain disabled in the packaged site. The provider instructions below apply only to authorized local use. Guide & settings includes Toronto display time, backups, wealth scenarios, Data Source Manager and private diagnostics. Use separate browser profiles.

Read the [beta guide](docs/BETA_USER_GUIDE.md), [privacy review](docs/PRIVACY.md), [audit](docs/REQUIREMENTS_MATRIX.md) and [release report](docs/CODEX_MISSION_010.md).

## First visit

Start in **Simple**. **Run a demo** uses synthetic prices to exercise the full research workflow offline. **Test my strategy** opens editable entry and exit rules. Choose the intended market, then **Analyze Strategy**. Confirm a provider download only if you have permission. Missing candles block the analysis. **Research** restores the latest saved result locally. **Test Suggested Improvements** compares two copies, and **Use this copy** asks before changing your draft. Compare three templates remains available as a quick exercise.

**My Strategy → Calculate futures position size** uses hypothetical dated contracts and your dollar risk limit. **Prop Firm → Simulate challenge** uses the first strategy in your last guided report by default. Select another source explicitly. The generic rules are illustrative. Open **Live Market** to choose a separate Kraken market. **Connect & remember** allows recent trade backfill and future reconnections. Seconds use real trades only and history may be partial.

Switch **Workspace** to **Advanced** for the detailed workflows below. See the [historical v0.10.0 report](docs/CODEX_MISSION_008.md) for defaults, limitations and review checks. Local site storage includes guided drafts, attempts, reports and challenge settings.

## Search and improve

**Discover potential strategies** opens Research. Choose the market, timeframe and focus, optionally set dates, maximum decline and generic Prop Firm rules, then start the search. The daily synthetic example works offline. Real spot discovery is long only. Shorts use a synthetic margin model. Missing history requires consent. Each venue remains separate.

**Improve my strategy** in My Strategy opens the search with your market and interval. Use **Improve my strategy** in Research to compare your draft with changes. Advanced uses its own current draft and exposes search budgets and ranking rules in Backtesting. Ensure the selected venue is the one you intend. **Save as a new version** stores a separate copy after confirmation. Load it through Advanced → Strategy Builder → Saved versions & JSON.

Saved searches include attempts, rules, assumptions and diagnostic results in local browser storage. Repeated or overlapping comparisons remain exploratory. Collect fresh evidence before independent evaluation. Close old tabs after updating so the database upgrade can finish.

## Strategy Health

After a guided analysis, choose **Review strategy health** and **Freeze and review**. Each review preserves a separate development reference and compares the first rule of the selected report against later historical trades. In Advanced, Backtesting uses the current custom draft with matching loaded history. Monitoring settings control trade or day windows, block length, minimum observations and warning budgets.

Use **Investigate deterioration** to see explanations and **View supporting evidence** for sample sizes and condition groups. **Test suggested improvements** sends the frozen version and matching history to the existing comparison engine after confirmation. A saved review or repeated comparison does not establish independent performance. Exported JSON contains private rules and trade outcomes. Deleting a review leaves strategy versions, candles and exposure records intact.

Live Market describes confirmed conditions for the displayed Kraken interval only. Seconds and forming prices remain provisional. Health reviews are historical snapshots. Paper accounts keep prospective observations separate. There is no background service. See [the methodology](docs/CODEX_MISSION_007.md).

## Paper trading

Open **Paper trading** on Dashboard or **Open paper trading** on Live Market. Create an account with a unique name, virtual balance, modeled stop-risk cap and exposure ceiling. Each account stores its own rule version. Only one account runs at a time. This is exploratory and cannot send real orders.

- **Synthetic MES exercise** runs offline. To see a complete example choose a direction, create the account, explicitly enable automatic simulation, start monitoring and advance four synthetic events. The scenario is scripted. No CME connection or expected performance is implied.
- **Kraken spot** supports BTC/USD and ETH/USD. Select the matching instrument and interval in Live Market and use **Connect & remember** where authorized. Choose the minute EMA example or refresh compatible saved versions. For a reference, first freeze a Kraken health review and use that exact version with matching capital. Select optional generic rules before account creation. Start monitoring before a new candle closes. With automatic simulation off, entry signals are observations only.
- The journal includes local decisions, interruptions and simulated trades. JSON includes filtered events. CSV includes filtered closed trades. Timestamps in exports are epoch milliseconds. Keep these private. Activity is saved locally in the browser profile, without encryption or cloud sync. Use separate browser profiles on shared devices.
- Keep the monitoring tab open. A suspended tab, network gap or restart may miss events. Review the account and restart explicitly. An unresolved open position requires acknowledgement and remains restricted to exits. **Archive** preserves the history. Create another account for a new strategy. See the [execution and recovery notes](docs/CODEX_MISSION_008.md).

## Windows launcher

Double-click **Start-TradeLab.cmd** in this folder. It checks Node, starts a loopback server or recognizes the existing TradeLab server on port 8000, then asks Windows to open the default browser. Leave the first server window open. No administrator rights or execution-policy changes. Install Node.js 24 LTS and reopen the launcher if Node is missing. If another application occupies the port, close that application only if appropriate. To reopen manually use http://127.0.0.1:8000/. Keep the same browser profile and address for migration.

## Run from the repository root with Node 24.24

```powershell
Set-Location .\TradeLab_AI_Starter_v0.2.1
node serve.mjs
```

Open http://127.0.0.1:8000/ and keep the terminal open. Ctrl+C stops it. No package install needed. Use HTTP on loopback or HTTPS on a host so modules and the offline worker can load. Close old tabs and reopen after updates.

1. Check [provider access and usage](docs/CODEX_MISSION_002.md) for your region. Historical Data → choose Bitstamp for longer history or Kraken for recent history → select a demonstration pair, interval and optional inclusive UTC dates → Sync / resume. Try Bitstamp BTC/USD daily from 2021-01-01 through 2025-12-31. Each venue is separate. Actual coverage appears above the controls. Cancel retains completed pages. Open saved snapshot reads the selected range offline. Delete dataset removes all dates for the selected venue, pair and timeframe. Site storage is an estimate for the whole origin.
2. Alternatively expand Optional CSV or synthetic test. Use authorized closed OHLCV bars with ISO UTC timestamps or Unix seconds/ms/µs. Zone-free ISO datetimes are treated as UTC. Verify sessions and completeness yourself. Synthetic prices are solely a software exercise.
3. For the original baselines, Strategy Builder → choose rules, allocation, fees and slippage → Preview development & validation. Use Run backtest & reveal final test only after freezing your rules. Overview shows the final equity path. Backtesting shows the splits, benchmark and stress runs. Intelligence shows development groups. Export simulated trades from Strategy Builder.
4. Prop Firm screens a generic path. Export settings there and restore under Settings. The prop sandbox uses original baseline results only.
5. Overview or Live Market → choose a Kraken market and timeframe → Connect & remember. This authorizes startup and network reconnection until Disconnect or changing market. Historical selection is independent. Live trades form a partial candle. Confirmed history comes from REST. WAIT is unconditional. Drag to pan, scroll or pinch to zoom, move the crosshair to inspect OHLCV and use Fit, UTC/local and Fullscreen.

The baseline is long-only with a 500,000-row cap, past-only indicator warmup, next-open entries and exits and forced final-close liquidation. Costs apply on both sides. No stops, shorts, leverage, funding or explicit spread. Each 60/20/20 partition starts flat. The preview omits the last 20%. Full runs reveal the final period. Treat reruns and overlapping windows as exploratory and reserve fresh data for future evaluation. Generic loss checks use candle lows and fixed offsets. They cannot prove firm compliance or future results.

## Custom strategy workflow

1. Load Bitstamp BTC/USD four-hour bars from 2021-01-01 to 2025-12-31 for an optional demonstration, or use the synthetic test and select Synthetic / Day. No permanent market is selected. For aggregate intervals, deletion removes the shared native source interval shown in the confirmation dialog.
2. In Strategy Builder choose the matching symbol and primary bars. Each rule can use a complete higher timeframe derived from those bars. Combine conditions with AND / OR and nested groups. Review the rule guide. Configure session, weekday, stop, target, costs and execution model. Risk Manager edits this same draft.
3. Preview 60 / 20 runs development and validation only. Full runs reveal the remaining 20% and log exposure. Review Backtesting, select the partition and select a trade to inspect its simulated markers, risk and exit. To revisit a stored chart, first load identical data and reselect the record. Historical conditions do not issue orders.
4. Saved versions & JSON lets you save, edit a copy, export or import a draft. Running saves a new version automatically. JSON exports include assumptions and rules, not history, outcomes or exposure logs. Custom simulation uses exchange-sourced bars or the synthetic demo. CSV remains available for the original baselines.
5. In Live Market choose 1m for one-minute Kraken data. Second intervals use the exchange snapshot and observed trades. A missing trade interval is never filled. UTC, device time and Philippine display are available in the chart timezone menu.

See [timeframe matrix, execution assumptions and limitations](docs/CODEX_MISSION_003.md).

## Intelligence and retained charts

- In Live Market, use **Live history & view**. Switching intervals keeps the same Kraken socket. Disable Follow live to inspect earlier bars. The default retains events in memory only. For permitted personal research choose 1, 6 or 24 hours to enable IndexedDB. Select a 5,000, 20,000 or 50,000 event bound per pair. The first limit reached wins. Expired records are pruned on use rather than by a background service. Clear a selected tape with the cleanup button. Switching to memory only clears both persisted tapes. Confirmed candle deletion is separate.
- Load history and configure a matching custom strategy. Intelligence → Run frozen draft. For a quick offline exercise load the synthetic demo, select Synthetic and Day in the custom editor and use the default research settings. Optionally compare a saved version with identical risk and execution assumptions. Adjust the training length for indicator warmup. The worker receives no final 20% bars. Inspect the original validation results, sequential tests, grid and scenario assumptions separately. Cancel stops the worker. An attempted grid remains in the log.
- Experiment JSON contains private assumptions, outcomes and dataset fingerprints. Store it locally. Use the same included bars, saved version, seed and controls for reproduction. There is no automatic strategy replacement. To adopt a change, edit a copy and explicitly save a new version.
- Risk Manager → CME contract reference provides a hypothetical calculator. No live CME or historical futures subscription is configured. Do not use spot, index or adjusted prices as executable futures contracts.
- See [Mission #004](docs/CODEX_MISSION_004.md) for timing, methods, provider costs, limits and manual acceptance checks. Close all old app tabs after a release before reopening online to allow the new shell to activate.

## Privacy and hosting

Separate browser profiles or devices have independent settings and caches. Users sharing an origin and browser profile share unencrypted storage, even under different paths. Market preferences are saved automatically. Compatible v0.3 snapshots migrate to IndexedDB. Baseline settings persist on Save and baseline results stay in memory. Custom profiles, simulations and holdout access logs persist in IndexedDB. Deleting candles does not erase those records. Clearing site storage erases the exposure log and cannot make viewed dates independent. Downloads and exports remain local. Clear site data on shared devices. The host sees normal site requests and the selected provider sees requested markets and network metadata. No telemetry.

Use [deployment and rollback instructions](docs/DEPLOYMENT.md). Package with node package-site.mjs and run node tests/site.cjs. Publish only after explicit approval using the manual workflow.

## Verify

Run `node --test tests/*.test.mjs`. Browser regression requires Edge and Playwright Core. Install it outside the app, set PW_CORE to its absolute package directory and run `node tests/browser.cjs`. Leave PROBE unset for fixtures. PROBE=1 requests public BTC/USD data from Bitstamp and Kraken. PROBE=kraken tests Kraken live and substitutes deterministic Bitstamp responses in the isolated test browser only. See the [mission report](docs/CODEX_MISSION_008.md) and [deferred beta checklist](docs/ROADMAP.md).

Charts use TradingView Lightweight Charts™ 5.0.9 under [Apache 2.0](assets/charts-LICENSE.txt). Keep the attribution links, copyright notice and license when hosting.

For final acceptance follow [Deployment](docs/DEPLOYMENT.md). The shared candidate includes daily FX moves, target changes, guided prop limits, protected backups and an included-sample chart. The site has not been published.
