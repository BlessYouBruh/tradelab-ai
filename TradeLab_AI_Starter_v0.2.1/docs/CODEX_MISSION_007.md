# Mission #007 · TradeLab AI v0.9.0

## Delivery

Verified a clean main branch and checkpoint/mission006-v080 at 5cd540c. Backup checkpoint/mission007-v080 preserves that state. The local completion commit is identified by checkpoint/mission007-v090. No publication, purchase, registration, order execution or Mission #008 work.

## Historical strategy health

Simple → Research → Freeze and review uses the first strategy version of the selected guided report. Advanced → Backtesting reviews the custom draft and matching loaded market. The user explicitly creates each snapshot. No reference is automatically replaced or extended. Reviews are historical replays, with no paper observations. The dashboard describes the selected review separately from current chart conditions.

The worker rejects incomplete or mismatched partitions. It receives floor(80% of total bars), replays the existing simulator with development through floor(60%) and a separate flat-start historical validation partition, and excludes final-test prices. Holdout exposure records remain separate. Selected models can have prior validation exposure. No replay establishes independent performance.

Local IndexedDB stores version, configuration, venue, included OHLCV digest, timestamps, development and validation trades, observations, regime groups, account checks, review windows and explanations. Export includes private JSON records. Replaying the rule requires the same authorized prices, software version and assumptions. Deleting a review removes its windows and affects local comparison counts. It leaves strategy versions, cached history and holdout logs intact. Browser storage is local, unencrypted and subject to quota and eviction.

## Measurements and decisions

- The reference is the entire frozen development trade sequence. Recent metrics use the last 40 exits by default. Advanced allows a trade count or elapsed days, sample minimum, block length, practical dollar decline and error budget. Descriptive rolling metrics are sampled at up to about 241 plot points. Decisions use consecutive non-overlapping windows. The final partial window cannot trigger a warning.
- Expectancy is average net dollar P&L. Profit factor divides positive by absolute negative P&L. Closed-trade drawdown measures peak-to-trough loss against the same starting capital. Net return, win fraction, longest loss streak, average divided by sample SD, costs, exits per 30 days and top-three share of positive gains complement it. Undefined ratios show a dash. Intrabar equity risk belongs to the separate challenge model.
- Compare the latest equal number of complete consecutive four-trade blocks from each sample. Discard exact ties. The one-sided sign test sums the fair-binomial tail for the count of lower recent block means. Under the null, paired signs must be independent and equally likely. Blocks tolerate dependence within each block. Serial dependence across blocks, overlapping positions, heterogeneous distributions and model selection can invalidate the test. This diagnoses the direction of paired differences, not a causal change in the mean.
- Require at least 24 trades per sample by default, a lower whole-window mean beyond the configured decline and a block tail below the allocated limit. With review number j on identical included prices, divide the nominal 0.05 budget by max(planned comparisons, j(j+1)), then by k(k+1) at complete look k. These spending sequences are summable. Local counts cannot track deleted records, other devices or every related search. No calibrated real-world probability is claimed.
- Start unevaluated. An inadequate sample remains insufficient. Stable means no qualifying evidence at the last adequate check, never profitability. One, two and three consecutive qualifying windows mark potential deterioration, deterioration and suspension respectively. A weak or incomplete check breaks a run. Two successive adequate windows matching or exceeding baseline clear a potential warning. After deterioration that recovery requires revalidation. Suspension and revalidation remain latched within the replay. New snapshots do not certify recovery.
- Changes in drawdown, costs per trade, loss streak, concentration, trend mix and trading rate are context only. The frequency and regime-mix notes use descriptive thresholds of 25% relative and 15 percentage points respectively. A nine-cell stop and target sweep checks sign changes, without changing the baseline. Optional generic challenge failures and incomplete outcomes are separate warnings.
- Test suggested improvements invokes the existing bounded comparison worker on the frozen version and matching prices. The attempt and planned candidates are logged. The report marks reuse as exploratory. Changes can include slower trend, body versus ATR, cooldown, stops and eligible entry hours. Health review supports up to 50,000 total bars. The comparison engine retains its 11,000-bar cap. A changed strategy needs explicit adoption and fresh validation.

## Market conditions

The market module uses the 20-bar simple average, its five-bar slope scaled by 14-bar ATR, five-bar momentum and closing position. Slope above 0.25 ATR with positive momentum and a close above average indicates a bullish candidate. The inverse indicates bearish conditions. Otherwise the candidate is sideways. Two consecutive agreeing bars are required to switch. Insufficient warmup or zero ATR yields Unknown.

Normalized ATR is ranked against the previous 60 observations, with half weight on ties. The top and bottom fifths indicate high and low volatility. Changes beyond ±10% over five bars flag expansion or contraction. A close outside the preceding 20-bar extremes flags a breakout. Volume above 1.5 times its positive 20-bar average is flagged. Higher trend compares the last completed compatible higher bar with its eight-bar average. These descriptive settings are uncalibrated. Grouping uses signal time with separate side and entry-session groups. Groups overlap. Earlier and later halves describe stability.

Live Market uses at most 600 confirmed Kraken bars, recalculating on history replacement or interval change. It checks stream freshness, bar continuity and the expected latest close before returning cached classifications. The bounded warmup can differ slightly from full-history values. Second intervals, disconnected or delayed streams, incomplete data and provisional candles cannot supply confirmed classifications. Chart conditions are separate from strategy evaluation. WAIT remains unconditional. No closed-browser processing.

The session helper counts missing expected intraday bars inside supplied verified sessions only. Holidays, breaks and closures must be excluded by the provider calendar. No actual CME adapter, automatic rollover, contract stitching, official firm profile or live futures monitoring is available. Dated NQ, ES, MNQ and MES infrastructure is retained.

## Verification

Final Node run passed 57/57 with zero skipped. Checked hand-calculated P&L, ratios, trade and day windows, paired signs, state transitions, no future leakage, holdout isolation, signal-time groups, closure handling, stale gates and prior regressions. The fixed-seed null experiment flagged 4 of 500 independent synthetic histories with three 40-trade windows each. The constant decline fixture warned at trade 40, deteriorated at 80 and suspended at 120. Stable and temporary losing-streak fixtures did not warn. These fixtures do not estimate real-world false-alarm rates or detection times.

The final headless Edge run with PROBE=1 passed Simple and Advanced, 390/1366 px layouts, health history restoration, JSON export, deletion, frozen improvement comparisons, discovery, prop simulation, offline upgrade to tradelab-shell-0.9.0 and provider workflows. All four browser health examples reported insufficient observations. The test verified correct operation without claiming a demonstrated real decline.

| Workload | Single run |
|---|---:|
| Synthetic daily, 1,826 total bars | 27 ms |
| Advanced synthetic, day windows and generic challenges | 80 ms |
| Bitstamp BTC/USD 4h, 10,956 total bars | 93 ms |
| Bitstamp BTC/USD daily, 1,826 total bars | 25 ms |
| 10,000 cached regime refresh checks in Node | 4.47 ms |

Worker timing excludes network and rendering. Cached checks exclude initial calculation, networking and chart drawing. Bitstamp delivered 10,956 bars in 13.94 s with no internal gaps. Kraken loaded 1,000 trades into 299 observed 1s buckets, retained one socket across 1s → 5s → 1s, classified confirmed 1m bars and restored the interval after reconnect. Live ETH and actual CME access were not tested.

Use README commands for Node and isolated Edge. The browser suite owns a temporary loopback server and closes it automatically. No manual owner benchmark is required.

## Review boundary

See the [beta checklist](ROADMAP.md) for physical device installation, licensed contracts, session entitlements and firm-specific reconciliation. Recommend a separate paper observation ledger for Mission #008, with timestamped decisions, execution replay, outage reconciliation and validation and risk gates. Keep real orders disabled.
