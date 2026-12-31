# Mission #006 · TradeLab AI v0.8.0

## Recovery and delivery

The clean working tree, HEAD and checkpoint/mission005-v070 matched dc97aaa after the shutdown. Created backup checkpoint/mission006-v070 there. The local release commit is identified by checkpoint/mission006-v080. No push, deployment, purchase, account creation or order routing. Live action remains WAIT.

## What changed

Dashboard → Discover potential strategies opens the search in Research. My Strategy → Improve my strategy copies the market selection into the search. Improvement reads the current guided or Advanced draft at launch. Advanced Backtesting exposes candidate and computation limits, seed and ranking rules. The older three-template comparison remains available. Inspect frozen rules, save a confirmed copy and load that version explicitly in Advanced.

Daily, four-hour and hourly BTC/USD or ETH/USD spot history stays separated by venue. Dates use UTC with an inclusive end day capped at the latest closed candle. The maximum is 11,000 bars. Gaps, unsupported periods or incomplete downloads stop the run. The synthetic daily fixture permits hypothetical long, short and combined margin directions. Spot discovery is long only. No authorized contract feed is configured.

## Research method

- The library defines trend following, moving-average pullback, RSI momentum, range breakout, mean reversion, volatility expansion, previous high/low breakout, session breakout, volume confirmation, higher-timeframe trend, failed breakout and wick reversal. Session breakout restricts entries to New York hours on intraday data. Higher trends use the last completed 4h, daily or seven-day bucket. Seven-day buckets follow the existing Unix-epoch alignment. Volume confirmation compares the closed bar with a 20-bar average including that observation.
- Changes to a frozen draft test stops, targets, cooldown, trend, reversal exits, body size versus ATR, higher confirmation, momentum, eligible sessions and single directions for two-sided rules. Each copy keeps the same history and execution costs. Improvement never replaces a draft. Rule families are fixed before results exist. No generated code, trained model or hidden-order-flow inference.
- Descriptive development groups report next-candle open-to-close change before costs after 20 warmup bars. Overlapping days, sessions, hours, wicks, trend, momentum, ranges, volume and breakouts are exploratory. Missing higher-timeframe warmup yields no positive signal. No claim of causality.
- The worker receives only floor(0.8 × total) bars and checks that length. Development uses roughly 60% of total history. Validation covers the next 20%. The last 20% stays outside routine search. Grid selection uses rolling prior training windows of max(90, floor(included / 4)), one skipped candle, then disjoint forward blocks of ceil(included / 12). The 3 × 3 stop and reward grid varies each by ±20%. Training selection considers return less decline and neighboring cells. Forward results and fixed validation overlap. They are separate diagnostics on reused history.
- Fixed-rule validation, long buy-and-hold reference, combined friction and missed-fill stress, parameter sensitivity and selected forward performance are shown separately. With more than five realized forward trades, 1,000 seeded circular block resamples of five trades assess drawdowns and losses. At 30 trades a descriptive 95% percentile interval for mean trade profit is available. It excludes model selection uncertainty.
- Hard rejection covers account breaches, excessive drawdown or nonpositive forward or validation expectancy with adequate samples. Fewer than 30 forward trades, 10 validation trades or three windows gives insufficient evidence. Fragility includes nonpositive combined stress, three wins above half of gains, at most half positive fixed windows or at least five negative, flat or isolated grid cells. Within tiers the objective favors more winning windows, smaller forward decline or stronger stress returns. Generic challenge evaluation uses the configured account and reports all four outcomes separately. Overlapping starts cannot establish pass probabilities.
- Synthetic, revised, repeated or inconclusive results cannot earn eligibility for separate final validation. Eligibility is a screening label only. Require new unseen dates after revisions. Local search records count nine planned grid settings per candidate, including skipped and repeated attempts, plus matching guided and Advanced grids. The displayed 5% divided by the recorded count is an illustrative comparison budget. No p-values or adjusted confidence claims. Other datasets, overlapping samples and cleared browser history can conceal prior exposure.
- Attempts are saved before worker execution. Failed, skipped and cancelled searches retain their frozen plan once prepared. Missing outcomes indicate interrupted or active runs. Result reuse requires matching engine version, venue, dates, interval, included OHLCV fingerprint, full plans, settings, profile and exposure context. No reuse of partial reports. The candidate limit is 2–16 and the estimated computation budget is 1–30 million bar evaluations. This estimate excludes some preprocessing and scenario work. Cancellation terminates the worker. Browser storage stays local and unencrypted.

## Provider investigation

The earlier Bitstamp 403 also occurred outside Edge. The same public request with unchanged market and dates returned HTTP 200 during recovery. Edge subsequently retrieved 1,826 daily bars and 10,956 four-hour bars for 2021–2025 without internal gaps. [Bitstamp API documentation](https://www.bitstamp.net/api/) describes request limits but does not establish why this request was denied previously. Temporary blocking is possible. No specific restriction or browser fault was proven. There was no bypass or automatic venue substitution. A visible 403 now explains denial, and unreadable browser responses report the uncertainty. Previously completed pages remain local.

## Verification

Final Node suite — 49 passed, zero failed or skipped. Covered past-only signals, hand-calculated pattern returns and volume, invalid rules, cost sensitivity, reproduction, budget caps, original preservation, ranking thresholds, challenge integration, provider errors, cache identity and earlier execution regressions.

Final Edge run with PROBE=1 passed Simple and Advanced at 390 and 1366 pixels, worker update to tradelab-shell-0.8.0, offline reopening, cancellation, immutable copies, original preservation, search history and exact reuse. A prior run timed out waiting for the forming one-second candle. Incoming trades now request a batched repaint after 100 ms on second intervals. The unchanged assertion passed on rerun. Kraken returned 1,000 trades spanning 267 observed one-second buckets, zero observed sequence breaks, one socket across 1s → 5s → 1s and successful reconnect. Empty intervals stayed empty. Bitstamp five-year four-hour retrieval took 13.75 s. Live ETH was not probed.

| Worker workload | Evaluated | Time |
|---|---:|---:|
| Synthetic daily discovery, 1,826 total bars | 11 | 0.42 s |
| Synthetic daily draft comparison, including original | 9 | 0.35 s |
| Advanced synthetic discovery with reduced limit | 3 | 0.15 s |
| Kraken BTC/USD 4h with generic challenge checks, 719 total bars | 12 | 0.31 s |

Single-run worker timings exclude retrieval and UI rendering. The separate guided Bitstamp daily challenge reported 8 uncertain and 16 incomplete starts. No pass or failure was inferred from those outcomes.

Run the commands in README with a separate browser profile. The Edge harness owns a temporary loopback server to test worker replacement and offline reopening. It closes the server on exit. No owner benchmark is required.

## Review boundary

See the [deferred beta checklist](ROADMAP.md) for device, entitlement and firm-account checks. No named profile, independent validation, live futures or profitability claim. Mission #007 should test strategy decay across predefined regimes, reporting sample sizes, drift and false alarms on sequential observations. No Mission #007 implementation is included.
