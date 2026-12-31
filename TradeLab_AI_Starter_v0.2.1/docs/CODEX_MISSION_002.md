# Mission #002 · TradeLab AI v0.4.0

## Checkpoint and acceptance

The user smoke-tested v0.3.0 launch, BTC/USD download, backtest and Kraken stream and observed a clock-skew warning. The clean starting commit c1c5070 is retained on checkpoint/mission002-v030. The local implementation commit is titled “Complete Mission 002 with incremental history, live charts and Windows launcher”. Resolve it with `git log -1 --oneline --grep="Complete Mission 002"`. No push or deployment. Review before #003.

## Implementation and source choice

- [Bitstamp OHLC](https://www.bitstamp.net/api/) supplies public date-bounded spot candles in pages of up to 1,000. Personal research only in this build. Bitstamp directs commercial users to obtain a data license. Check applicable residency, access, retention and display terms before use. No redistribution rights assumed. BTC/USD and ETH/USD remain examples. Choose hourly, four-hour or daily. Requests use exchange exclusion of the current bar, local UTC bounds, pacing, timeout and backoff.
- [Kraken spot](https://docs.kraken.com/exchange/guides/general/historical-data) supplies the recent window and weekly option. Requests use the last known open as overlap for incremental updates. The terminal uncommitted row is discarded. Earlier OHLCVT archives exist but bulk download access and browser compatibility were not established. [Binance archives](https://github.com/binance/binance-public-data) were considered in #001 and remain unintegrated. [Coinbase Exchange](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles) returned a successful CORS response but [data terms](https://www.coinbase.com/en-nl/legal/market_data) restrict end-user applications. No Coinbase adapter shipped.
- [TradingView Lightweight Charts](https://tradingview.github.io/lightweight-charts/docs) 5.0.9 is vendored from npm with its Apache 2.0 license. Both charts carry the linked [notice](https://github.com/tradingview/lightweight-charts/blob/v5.0.9/NOTICE). The built-in logo was disabled because an SVG identifier collided with the legacy strategy field. The site makes no chart CDN requests.
- IndexedDB stores individual bars with compound venue, symbol, interval and UTC timestamp keys, receipt time and a non-cryptographic corruption checksum. The primary key supports ordered range scans. Compatible localStorage snapshots are removed only after migration and read-back. Bitstamp requests missing ranges only. Each page commits atomically. Retry Sync / resume after interruption or a quota failure. Incompatible old snapshots remain local. Delete dataset removes the entire selected series. Browser site storage includes the shell and other origin data. No account secrets, orders, analytics or server-side user storage.
- Overview and Live Market share one Kraken chart. Connect & remember opts into subsequent startup connections. Disconnect revokes that preference. Reconnect and interval changes synchronize recent closed history. Sequence gaps trigger reconciliation. The live candle includes only trades received since joining or resetting. Exchange REST bars replace partial observations. Live state never modifies an active backtest. A missed interval outside the Kraken window cannot be restored using another venue. Heartbeat checks, backoff and a nominal one-second status refresh depend on an active tab.
- The preview slices off the final 20% before indicator calculation. A separate explicit full run reveals the holdout. Previously viewed periods remain exploratory. No independent proof of edge, exact prop compliance or actionable signals. WAIT is unconditional.

## Measurements and tests

Headless Edge on Windows with Playwright Core 1.56.1 under a loopback subpath. Live probe results are observations from one environment, not availability guarantees.

| Actual source | Inclusive UTC opens | Closed bars | Interior gaps |
|---|---|---:|---:|
| Bitstamp BTC/USD daily | 2021-01-01 through 2025-12-31 | 1,826 | 0 |
| Bitstamp after one-day extension | 2021-01-01 through 2026-01-01 | 1,827 | 0 |
| Kraken BTC/USD daily | 2025-01-10 through 2026-12-30 | 720 | 0 |

The five-year run took 2.272 seconds in the measured run including UI work, using two requests. Reload and sync made zero additional Bitstamp requests. Extending by one day used one request. Edge estimated 0.82 MiB total site storage of a reported 10,240 MiB quota. No long-duration, quota-exhaustion or maximum-size benchmark. No independent price audit.

An actual Kraken stream update on 2026-12-31 carried 03:35:12.335 UTC against device receipt 03:35:12.206. The subscribe acknowledgement gave an estimated exchange-minus-device offset of +245 ms and 224 ms application round trip. Offset averages exchange receive minus local send and exchange send minus local receive. Path asymmetry and scheduling limit accuracy. This explains apparent negative ages without measuring one-way latency. Status uses offset-adjusted age when available. No device clock changes.

- All 12 Node tests passed. Synthetic bars and trades cover UTC normalization, malformed data, duplicates, incomplete candles, gaps, page planning, costs, execution timing, no trades, prop floors, target, aggregation, clock offset, retries, heartbeat and reconnect. Local server tests cover launch, reuse and unrelated port rejection.
- Edge passed worker update and offline reload, ten views at 390 and 1366 px, settings isolation and JSON round trip, preview and original synthetic strategy regressions, synthetic migration, corruption rejection, deletion, page interruption and resume. No recorded fixtures used. Actual probe exercised chart fit, pointer and wheel interaction, OHLC legend, fullscreen, zone switching, historical restore and backtest, live partial candle updates, hourly switch and reconnect after reload. No physical phone tests, pixel-level chart verification or prolonged outage test.
- Start-TradeLab.cmd recognized the existing v0.3 server serving the updated files on 127.0.0.1:8000. PID 4360 remained the sole listener. Browser launch was suppressed for this check. Missing Node and the Windows default browser handoff were not manually exercised.

## Files and next steps

Added Start-TradeLab.cmd, launcher.mjs, assets/database.mjs, assets/plot.mjs, assets/charts.mjs, assets/charts-LICENSE.txt, tests/infrastructure.test.mjs and this report. Modified AGENTS.md, README.md, CHANGELOG.md, docs/ROADMAP.md, index.html, serve.mjs, sw.js, assets/app.js, assets/engine.js, assets/feed.mjs, assets/market.mjs, assets/style.css and tests/browser.cjs.

See [README](../README.md) for launch and verification. Use the same browser profile and origin to migrate. Select markets explicitly and verify permitted use. Close old PWA tabs and reopen if an older shell remains. No manual import required. ETH/USD and other timeframes need separate coverage verification. Full-range reads and chart rendering still use main-thread memory. The 500,000-row research cap remains. No permanent storage guarantee, exact trade replay or immutable dataset registry.

Recommended #003 is versioned custom strategies and realistic execution with hand-worked trade tests. Await review.
