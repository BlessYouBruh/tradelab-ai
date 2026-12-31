# TradeLab AI v0.4.0

Static research PWA. No login, paid API, trained model, order routing or investment recommendations. The folder name retains the original release number.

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
3. Strategy Builder → choose rules, allocation, fees and slippage → Preview development & validation. Use Run backtest & reveal final test only after freezing your rules. Overview shows the final equity path. Backtesting shows the splits, benchmark and stress runs. Intelligence shows development groups. Export simulated trades from Strategy Builder.
4. Prop Firm screens a generic path. Export settings there and restore under Settings. Risk Manager and Trading Journal link to the existing controls and export.
5. Overview or Live Market → choose a Kraken market and timeframe → Connect & remember. This authorizes startup and network reconnection until Disconnect or changing market. Historical selection is independent. Live trades form a partial candle. Confirmed history comes from REST. WAIT is unconditional. Drag to pan, scroll or pinch to zoom, move the crosshair to inspect OHLCV and use Fit, UTC/local and Fullscreen.

The baseline is long-only with a 500,000-row cap, past-only indicator warmup, next-open entries and exits and forced final-close liquidation. Costs apply on both sides. No stops, shorts, leverage, funding or explicit spread. Each 60/20/20 partition starts flat. The preview omits the last 20%. Full runs reveal the final period. Treat reruns and overlapping windows as exploratory and reserve fresh data for future evaluation. Generic loss checks use candle lows and fixed offsets. They cannot prove firm compliance or future results.

## Privacy and hosting

Separate browser profiles or devices have independent settings and caches. Users sharing an origin and browser profile share unencrypted storage, even under different paths. Market preferences are saved automatically. Compatible v0.3 snapshots migrate to IndexedDB. Strategy settings persist only on Save. Results are in memory. Downloads and exports remain local. Clear site data on shared devices. The host sees normal site requests and Kraken sees requested markets and network metadata. No telemetry.

For static hosting, stage only index.html, assets/, sw.js and manifest.webmanifest together at the publishing root. Use a dedicated HTTPS origin with JavaScript MIME for .mjs, relative paths and service workers. For GitHub Pages use a publishing branch containing that staged tree, select that branch and root in Settings → Pages and verify the assigned subpath, cache update and feeds. Review hosting and market rights first. No publication performed.

## Verify

Run `node --test tests/*.test.mjs`. Optional browser suite requires Edge and Playwright Core (tested 1.56.1). Install it outside the app and set PW_CORE to its absolute package directory, then run `node tests/browser.cjs`. Set PROBE=1 only to include direct public BTC/USD requests to Bitstamp and Kraken. See [mission audit](docs/CODEX_MISSION_002.md), [roadmap](docs/ROADMAP.md), AGENTS.md and CHANGELOG.md.

Charts use TradingView Lightweight Charts™ 5.0.9 under [Apache 2.0](assets/charts-LICENSE.txt). Keep the attribution links, copyright notice and license when hosting.
