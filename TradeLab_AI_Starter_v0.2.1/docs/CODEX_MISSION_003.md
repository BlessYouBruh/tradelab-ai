# Mission #003 · TradeLab AI v0.5.0

## Checkpoint and acceptance

Started from clean 5dbf105, preserved at checkpoint/mission003-v040. The local completion commit is titled “Complete Mission 003 with versioned strategies, execution simulation and minute charts”. Resolve it with `git log -1 --oneline --grep="Complete Mission 003"`. No deployment or push.

Mission #002 user testing confirmed 1,826 Bitstamp BTC/USD daily bars without reported gaps, storage, chart display, zoom, dragging, fullscreen, Kraken connection and a forming bar. The reported screen showed 219 ms estimated offset and 249 ms subscription round trip. One minute was missing because v0.4 limited its selector and adapter to a short allowlist. User confirmation of reopen reconnection, precise cadence and launcher handoff remains pending.

## Timeframes and sources

| Interval | Kraken live chart and recent history | Bitstamp historical |
|---|---|---|
| 1, 5, 15, 30 seconds | Received trades only, partial and transient | Disabled |
| 1, 5, 15, 30 minutes | Native | Native |
| 3 minutes | Complete groups of three 1m bars | Native |
| 1 and 4 hours | Native | Native |
| 2 hours | Complete pairs of 1h bars | Native |
| Day | Native | Native |
| Week | Native | Seven daily bars |
| Calendar month | Complete daily bars | Complete daily bars |

[Kraken historical guide](https://docs.kraken.com/exchange/guides/general/historical-data), [public trades](https://docs.kraken.com/exchange/api-reference/spot-websocket-v2/trade) and [Bitstamp OHLC API](https://www.bitstamp.net/api/) informed the interval mapping. Bitstamp supports date-bounded intraday requests and directs commercial users to seek a license. Review regional agreements and retention rights before using either venue. Public access does not grant blanket redistribution rights. No archives, credentials or private data were bundled. Coinbase and bulk archive constraints are documented in [Mission #002](CODEX_MISSION_002.md).

UTC fixed intervals use Unix epoch alignment including Thursday weeks. Months use UTC calendar boundaries. Derived ranges require every source bar, so partial first and last buckets are dropped. Gap figures count discontinuities. Bitstamp defaults to at most 50,000 source bars or approximately five years. The range cap is 500,000 native rows. The transfer estimate assumes 180 bytes per row and storage is origin-wide. Kraken's rolling 720-source-bar limit can leave fewer than 300 usable bars for 3m and monthly research. Chart-only intervals remain selectable. Only complete contiguous samples of 300 or more bars enable the engines. The time selector covers all documented options but only a subset was tested against real feeds.

Live forming OHLCV covers received updates after joining. On reconnection the latest closed exchange bars reconcile within the native window. Second observations reset, retain at most 720 prior observed buckets and never enter research. Sparse intervals can be absent. The display timer is independent of bucket duration. No complete tick archive, exchange sequence replay or continuous background service.

## Builder and data integrity

The new editor supports nested AND/OR groups, numeric comparisons, crossing events, OHLCV, SMA, EMA, Wilder RSI and ATR, MACD 12/26 with 9-period signal, two-standard-deviation Bollinger bands, previous extrema, absolute bodies and wicks. Close above a prior high models a breakout. The market filter gates entries. Periods run from 2 to 500. Basic impossible direct comparisons and conflicting AND bounds are rejected. This is not a general logical contradiction solver. Simultaneous opposing entries are skipped. Imported JSON is data only.

Confirmation series are derived from the same primary bars. Only completed compatible intervals are visible at each signal close. Crosses fire once per newly closed confirmation. Unknown values cannot trigger entries during warmup. Insufficient development history is rejected. Entry sessions use the next open in the selected IANA zone. Presets are editable, equal hours permit a full day and overnight weekdays use the local entry date. Overlap tests both London and New York clocks. The session breakdown groups actual entries into fixed Tokyo, London, New York, London/NY overlap and Other buckets, with London taking precedence over Tokyo. Chart display time does not change calculations.

Worker simulations start each partition flat and carry past indicator warmup only. Preview sends the first 80% to the worker. The manual reveal path records access before full simulation, including attempts that later fail. Local records include app and profile version, source, interval, time bounds, included OHLCV hash, rules, costs, risk, partition boundaries, prior overlapping exposure and outputs. Baseline runs also log identifiable exposure. Logs cannot establish independence across devices, earlier releases, cleared storage, manually viewed charts or concurrent tabs. All results are exploratory. Stored charts require reloading matching data. Profiles are append-only in the UI, with no protection against manual browser storage changes.

## Fill and risk model

- Closed-bar signals execute at the next open within the partition. Each position has a stop and target. Percentage and ATR distances use entry fill and prior ATR respectively. Reward multiples use initial distance. Stop gaps fill at the worse open and favorable target gaps are capped at the target. Both touched inside a bar uses the stop first and flags ambiguity. No lower-timeframe order reconstruction. A forced exit uses the last close.
- Break-even moves to nominal entry before fees. Trailing and break-even updates apply from the next bar. Opposite positions cannot coexist. One new entry per bar, no same-bar re-entry after an exit, no last-bar entries. Cooldown counts additional full bars. Open positions are shown for the selected historical trade via markers and active stop and target paths. No live orders.
- Adverse half spread plus slippage per fill, commission on each fill and simple annual carry on entry notional over elapsed time. Fixed quantity, USD risk or percentage of current marked equity. Risk sizing includes modeled stop friction and commission, excludes future carry and gaps, rounds down to lot increments and caps entry exposure. Spot is long only with at most 100% exposure. Margin uses base units and configurable borrowing. Linear CFD and futures approximations require user confirmation of multiplier and lot size. Underlying data remain spot. No margin calls, liquidation, exchange contract verification, variable funding, expiry, depth or partial fills.
- UTC daily limits and account drawdown are entry gates at observed opens and closes. Loss streak and account drawdown can halt entries for the partition. Open positions remain governed by their exits. Reported drawdown uses close equity. Intrabar timestamps use candle opens except final liquidations. Durations, carry and monthly attribution are approximate. Gross winning and losing totals sum positive and negative net trade outcomes respectively. Missing ratios show a dash. Original prop screening remains separate from custom simulations.

## Evidence

All 25 Node tests passed. Inputs are synthetic except the loopback service tests. Representative arithmetic with two units entered at 100, no costs unless noted:

- Long exit 104 or short exit 96 earns 8. A long gap through 95 opening at 88 loses 24. High 111 and low 94 with target 110 and stop 95 loses 10, flagged ambiguous.
- A flat 100 market, 1% full spread, 0.5% slippage and 1% commission yields entry 101 and exit 99. Price friction costs 4 and commissions cost 4, total loss 8.
- A 51 USD budget with 5 per unit at risk and whole units permits 10. One percent of 10,000 permits 20. A high of 106 sets a 5% trail at 100.70 for the next bar. Tests also cover ATR, costs, exposure, cooldown, halts, indicators, higher-bar leakage, DST, gaps, stale streams, retries, original strategy and prop math.

Headless Edge at a loopback subpath passed JSON round trip, version persistence, synthetic preview, repeat-exposure warning, trade selection and chart creation, baseline regression values, storage migration, cancellation, resume, settings isolation, ten-view document width at 390 and 1366 px, service worker update and offline reload. Several rapid offline reload attempts returned ERR_INTERNET_DISCONNECTED. The final run waited for network idle and passed. A cold offline restart and physical mobile layouts still need manual review. Tests checked chart presence and trade details rather than pixel accuracy. No recorded trade fixture was used.

Actual BTC/USD observations in the final Edge run:

| Source | UTC opens | Closed rows | Reported gaps |
|---|---|---:|---:|
| Bitstamp daily | 2021-01-01 to 2025-12-31 | 1,826 | 0 |
| Bitstamp four-hour | 2021-01-01 00:00 to 2025-12-31 20:00 | 10,956 | 0 |
| Kraken daily | 2025-01-10 to 2026-12-30 | 720 | 0 |
| Kraken one-minute | 2026-12-30 16:09 to 2026-12-31 04:08 | 720 | 0 |

Bitstamp four-hour fetch took 13.134 s. Site usage was about 4.01 MiB. A custom preview used four-hour bars with daily confirmation. Kraken produced live trade updates and one-second observations, switched to one-minute and hourly charts, and reconnected after browser reload. Foreground status DOM updates were 1001, 997 and 1000 ms apart in one sample. Offset was about +200 ms, round trip 217 ms. One-way latency is unknown. No independent price verification, other-pair coverage claim or five-year minute-history claim.

The Windows launcher reused the existing loopback process 4360 with browser opening suppressed. Test normal double-click, reopen and disconnect, status timing, Philippine time, chart markers, session settings and physical mobile use on your device. See [README](../README.md). Test large custom runs cautiously. Selection, hashing, IndexedDB reads and charts still consume main-thread memory.

## Change inventory and next review

Added assets/frames.mjs, assets/rules.mjs, assets/simulator.mjs, assets/research-worker.mjs, assets/studio.mjs, assets/report.mjs, tests/custom.test.mjs and this report. Updated assets/database.mjs, assets/feed.mjs, assets/market.mjs, assets/plot.mjs, assets/style.css, tests/browser.cjs, index.html, launcher.mjs, serve.mjs, sw.js, AGENTS.md, README.md, CHANGELOG.md and docs/ROADMAP.md.

Recommended #004 is statistical validation, preregistered candidates, fresh holdout controls, walk-forward analysis and uncertainty estimates. Await review.
