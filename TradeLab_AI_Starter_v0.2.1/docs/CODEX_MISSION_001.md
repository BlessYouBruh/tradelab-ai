# Mission #001 · Foundation and automatic market data

The revised mission replaces the former offline-only scope. Baseline c5bf2bc is saved locally as checkpoint/mission001-v021. Stop for review at v0.3.0.

## Audit and design

The original static dashboard combined DOM access, CSV, indicators, simulation and rendering in engine.js. app.js managed navigation and v2 local settings. No automated suite existed. The original connection banner always denied a feed, failed imports could leave visible results, settings changes could leave stale output, and loading a dataset reset the session holdout warning.

Keep the baseline calculations intact. assets/market.mjs owns transport, validation, UTC OHLCV, cache keys, freshness and subscription lifecycle. assets/feed.mjs bridges to the legacy load function and handles cancellation, rendering and invalidation. Keep the DOM out of new providers. Historical adapters return bars {t,o,h,l,c,v}, gap count, acquisition time and source payload. Live adapters push state, freshness, last trade and gap warning and return a disposer. The engine remains coupled to the page. No trade execution.

## Provider decision and evidence

- [Kraken public history](https://docs.kraken.com/exchange/guides/general/historical-data) supports unauthenticated spot candles in a short rolling window. Discard the last uncommitted row. Require valid ordered UTC intervals, finite prices, coherent ranges and nonnegative volume. Block automatic testing on gaps and reject duplicates or malformed rows. No interpolation. Per-tab REST spacing is at least 1.1 s per [public guidance](https://support.kraken.com/gb/articles/206548367-what-are-the-api-rate-limits-). Three attempts with backoff, Retry-After when readable, timeouts and cancellation. Multiple tabs or shared IPs can still hit quotas.
- [WebSocket v2 trades](https://docs.kraken.com/exchange/api-reference/spot-websocket-v2/trade) provide timestamps and per-book sequence IDs. [Reconnect guidance](https://docs.kraken.com/exchange/guides/websockets/reconnection) informed the 12 s silence watchdog and 5–60 s exponential backoff. Request recent snapshots on reconnect, ignore duplicate IDs and flag possible gaps. A snapshot can cover only 50 recent trades. Manual disconnect, offline or page exit stops the stream. Reconnect manually after going offline. The one-second display timer depends on an active tab. No continuous monitoring, full trade replay or live candle construction.
- [Regional availability](https://support.kraken.com/au/articles/where-is-kraken-licensed-or-regulated) varies by residency and product. Review [applicable agreements](https://www.kraken.com/legal) and [global terms](https://www.kraken.com/legal/global-terms) for intended access, retention and use. Public access does not establish universal permission. No redistribution license or jurisdiction-specific clearance established. No proxy, credentials, server cache or bundled prices. Confirm rights before use or deployment.
- [Binance archives](https://github.com/binance/binance-public-data) offer daily/monthly files. [Dukascopy export](https://www.dukascopy.com/api/data/get/historical-data-export) offers bid/ask history. Neither was connected. Browser access, regional rights, automated use, retention, quotas and redistribution were not established for those alternatives. No scraping or restriction workarounds.

## Results · 2026-12-31 UTC

Headless Edge via Playwright Core on Windows, local HTTP under /lab/. Kraken returned HTTP 200 with localhost Origin reflected. Edge successfully fetched BTC/USD daily bars, restored the snapshot, ran the historical engine and received a WebSocket stream update beyond subscription acknowledgement. 720 closed bars, 2025-01-10 through 2026-12-30 inclusive, zero detected missing intervals, duplicates or invalid candles. The device clock lagged exchange time, so latency was unavailable. No independent price cross-check, guarantee of continuity, public hosting test, ETH/USD verification or intraday connectivity test.

Seven Node tests passed for synthetic parsing, UTC, forming bars, quality checks, cache separation, retries, stale and disconnected states, reconnection, duplicate events, cleanup, CSV, next-open fills, costs, no trades, prop floors, resets and targets. Browser assertions passed for baseline synthetic EMA, RSI and breakout trade counts and final returns measured at c5bf2bc, settings invalidation, JSON round trip, profile isolation, navigation and document width at 390 and 1366 px, worker replacement from a test worker and offline reload. No physical mobile or cross-browser testing.

## Boundaries

One replaceable localStorage snapshot per market and interval suits the small response. Storage may be cleared or disabled. Acquisition time uses the device clock. No immutable dataset registry, date ranges, incremental/resumable archives, multi-year claims, untouched holdout enforcement or validated edge. CSV quality checks are weaker and cannot verify closure. Browser storage is origin-wide and unencrypted. Review README for use, hosting and privacy. Next proposal is #002 only after approval.
