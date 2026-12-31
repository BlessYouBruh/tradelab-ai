# Mission 008 · v0.10.0 · local review

Baseline d33e784 is preserved at checkpoint/mission008-v090. The completion commit is identified by checkpoint/mission008-v0100. No push or deployment.

## What the trader can do

Open Paper trading, select the four-event synthetic MES exercise or a compatible Kraken BTC/USD or ETH/USD spot rule, set virtual capital and limits, then start. Automatic simulation requires explicit opt-in. Each account freezes its rule version. Editing a strategy requires a separate evaluation. One account runs at a time. Review the explanation, position, risk, chart markers and filtered journal. Export events as JSON or closed trades as CSV. Confirm before archiving.

- BUY and SELL indicate exploratory entry conditions. SELL entries are restricted to the synthetic short exercise. HOLD and EXIT describe open position management. WAIT indicates missing evidence or timing, NO TRADE indicates unmatched conditions and SUSPENDED blocks entries.
- Confirmed closes drive rules. Forming prices are provisional. Historical results remain separate. Validation stays disabled pending compatible frozen history, untouched evaluation, adequate samples, cost and execution stress, robustness, prospective evidence and independent review.
- Generic challenge controls track phases, days, consistency, targets, session limits, floating losses and static or trailing thresholds. Sizing also respects risk, quantity and exposure. Blocks preserve protective exits. No named firm is certified.
- Forward monitoring needs a compatible frozen baseline and capital. Uncertain and synthetic results are excluded from comparison. Deterioration can warn or suspend. Research alternatives require their own review and never replace running rules.

## Execution and recovery

A queued market order needs a later observed trade. Stop and target crossings use the observed price with modeled friction. Break-even and trailing adjustments apply prospectively. A print provides no guarantee of executable quotes, depth or liquidity. One position, unleveraged long spot, no financing. Real NQ, ES, MNQ and MES require authorized contract data, verified specifications, calendars and execution assumptions through a provider adapter. No brokerage integration.

Trade IDs and candle boundaries suppress duplicates. Switching intervals invalidates pending entries. Stale or missing trades and disconnects interrupt observation. Reload restores an interrupted account paused. Market history may recover separately. Gaps cancel orders and remain recorded without inferred fills. Unknown open outcomes require review and resume exits only.

IndexedDB stores revision-checked snapshots and append-only events. Web Locks coordinate tabs. Use separate private browser profiles. Storage is local, unencrypted and subject to eviction or loss of pending writes on interruption. Mark-only writes are batched. Alerts are optional, rate-limited and in-app only. No monitoring guarantee while backgrounded or closed.

## Verification

- Node test runner, tests/*.test.mjs, 70 passed, zero skipped or failed in 1.62 s. 10,000 synthetic updates took 10.15 ms in memory excluding rendering, storage and network.
- Two spot units bought at 100.2 and sold at 101.796 net 2.788008 after 0.1% fees on each execution. A gap from 100 to 97 loses 15 on five units despite a 98 stop. One synthetic MES contract in either direction earns 11 × 5 less 2.50 slippage and 2 fees, yielding 50.50.
- Edge via tests/browser.cjs passed Simple and Advanced regressions, ten views at 390 and 1366 pixels, long execution and JSON reconciliation, short interruption, reload, archive and isolation, research, search, challenge, storage, update and offline shell tradelab-shell-0.10.0. Final offline run followed the synthetic pause fix.
- PROBE=kraken passed public BTC/USD checks with automatic execution off. Observed 720 daily and 720 minute bars, 1,000 trades into 245 one-second buckets, interval restoration on one socket, reconnect, NO TRADE on a new close and paused reload. Guided preparation returned 719 four-hour bars, 24 incomplete challenge windows and 12 search candidates in 0.46 s. No live fill or ETH feed verified.
- Live Bitstamp returned HTTP 403. Its isolated fixture supplied 10,956 four-hour bars and a 309 ms worker benchmark. Provider availability remains unresolved. Timings are local samples.

See the [beta checklist](ROADMAP.md#deferred-beta-checklist) for device storage, installation, sound, background interruptions and authorized terminal or firm checks. For Mission 009, review hosting and redistribution rights, HTTPS, profile privacy, installation, upgrades, backup and rollback before any authorized release.
