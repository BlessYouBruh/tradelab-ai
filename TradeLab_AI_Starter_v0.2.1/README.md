# TradeLab AI v0.3.0

Static research PWA. No login, paid API, trained model, order routing or investment recommendations. The folder name retains the original release number.

## Run from the repository root with Node 24.24

```powershell
Set-Location .\TradeLab_AI_Starter_v0.2.1
node serve.mjs
```

Open http://127.0.0.1:8000/ and keep the terminal open. Ctrl+C stops it. No package install needed. Use HTTP on loopback or HTTPS on a host so modules and the offline worker can load. Close old tabs and reopen after updates.

1. Check [provider access and usage](docs/CODEX_MISSION_001.md) for your region. Historical Data → explicitly select a Kraken demonstration market and timeframe → Fetch & save locally. Both pairs use actual public spot prices. Review the UTC coverage and last 48 bars. Open saved snapshot restores that selection offline. Delete snapshot removes it.
2. Alternatively expand Optional CSV or synthetic test. Use authorized closed OHLCV bars with ISO UTC timestamps or Unix seconds/ms/µs. Zone-free ISO datetimes are treated as UTC. Verify sessions and completeness yourself. Synthetic prices are solely a software exercise.
3. Strategy Builder → choose rules, allocation, fees and slippage → Run chronological backtest. Overview shows the final equity path. Backtesting shows the splits, benchmark and stress runs. Intelligence shows development groups. Export simulated trades from Strategy Builder.
4. Prop Firm screens a generic path. Export settings there and restore under Settings. Risk Manager and Trading Journal link to the existing controls and export.
5. Live Market → choose a market → Connect. Disconnect when finished. Trades never enter the historical engine. WAIT is unconditional.

The baseline is long-only with a 500,000-row cap, past-only indicator warmup, next-open entries and exits and forced final-close liquidation. Costs apply on both sides. No stops, shorts, leverage, funding or explicit spread. Each 60/20/20 partition starts flat. Every run reveals the final period. Treat reruns and overlapping windows as exploratory and reserve fresh data for future evaluation. Generic loss checks use candle lows and fixed offsets. They cannot prove firm compliance or future results.

## Privacy and hosting

Separate browser profiles or devices have independent settings and caches. Users sharing an origin and browser profile share unencrypted storage, even under different paths. Strategy settings persist only on Save. Results are in memory. Downloads and exports remain local. Clear site data on shared devices. The host sees normal site requests and Kraken sees requested markets and network metadata. No telemetry.

For static hosting, stage only index.html, assets/, sw.js and manifest.webmanifest together at the publishing root. Use a dedicated HTTPS origin with JavaScript MIME for .mjs, relative paths and service workers. For GitHub Pages use a publishing branch containing that staged tree, select that branch and root in Settings → Pages and verify the assigned subpath, cache update and feeds. Review hosting and market rights first. No publication performed.

## Verify

Run `node --test tests/research.test.mjs`. Optional browser suite requires Edge and Playwright Core (tested 1.56.1). Install it outside the app and set PW_CORE to its absolute package directory, then run `node tests/browser.cjs`. Set PROBE=1 only to include direct public BTC/USD requests. See [mission audit](docs/CODEX_MISSION_001.md), [roadmap](docs/ROADMAP.md), AGENTS.md and CHANGELOG.md.
