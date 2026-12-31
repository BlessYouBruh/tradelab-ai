# Roadmap (subject to user feedback)
1. Foundation: versioned project, responsive PWA shell, local inputs, deployment verification, regression tests.
2. Historical data adapters: first instrument and venue chosen by user; 3–5+ years where available, audited timestamps, gaps, candle completeness, permitted access, caching, import fallback. Document coverage and limits. Large datasets need worker/chunking.
3. Strategy definitions: original rules recorded exactly, immutable variants, long/short, stops, targets, risk sizing, execution model; test against hand-worked trades.
4. Prop firm: configurable phase profiles and sourced exact rule presets; multiple starts, drawdown, challenge failures, reset time zones and consistency rules.
5. Evidence: walk-forward, independent holdout, block bootstrap, multiple-testing controls, parameter sensitivity, regimes, seasonality, uncertainty and stress tests. Compare variants only using development/validation; reserve fresh test data.
6. Live research monitor: licensed provider, closed-bar verification, stale feed guard, timestamps, disconnect handling, strategy and risk gates. Paper only until verified. No forced buy/sell.
7. Intelligence: deterministic findings first, hypotheses and evidence, optional local models; edge decay alerts, risk of ruin, scenario-based wealth simulation (not forecast). No paid AI dependency.
8. Sharing: same URL, separate local data, explicit exports, optional consent-based authenticated sync only if later approved. Feedback and rollback.
