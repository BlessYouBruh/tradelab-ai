# TradeLab AI engineering instructions
- Preserve working research engine and prior release behavior; small reviewed changes, explicit tests, changelog and known limitations.
- Clean responsive dark navy UI: rounded panels, subdued colors, readable labels, no misleading sample results. Keep Overview simple and advanced details in dedicated views.
- Free-first, browser-first, shareable static app where possible. Never require a paid account or send private data without explicit user consent. Public repositories must not contain strategies, trade logs, credentials, private market data, or API secrets. No secret tokens in frontend.
- No real orders or broker integration by default. WAIT when data are stale, missing, incomplete, uncertain, or strategy not independently validated. No guarantee of results or prop-firm success.
- Backtest rules: closed bars, chronological splits, no lookahead, realistic next-event fills, fees/spreads/slippage, session timezone handling, holdout protection, immutable strategy versions, reproducible data provenance and assumptions. Never optimize on the final holdout.
- Prop rules must be versioned per firm/product/phase, linked to authoritative rule source and effective date, with tests for daily reset, floating losses, trailing equity/balance, and exact breach comparator. Generic simulation must not claim compliance.
- Test deterministic fixtures, malformed inputs, no-trades, loss-limit breach, target, settings invalidation, mobile UI, service worker update, and stale/missing feed. Do not claim tests not executed.
