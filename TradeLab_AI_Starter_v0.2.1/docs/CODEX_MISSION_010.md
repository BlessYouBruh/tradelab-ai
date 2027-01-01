# Mission 010 · v1.0.0-beta.1

**Decision** — eligible for local controlled beta preparation. Build f82114e201c9ed82. Public release awaits owner authorization. No publication, account creation, subscription or trading access. Backup checkpoint/mission010-v0110-beta at 18a2797. The completion commit is identified by checkpoint/mission010-v100-beta1.

## Acceptance and open work

The [38-group audit](REQUIREMENTS_MATRIX.md) retains explicit limitations. A partial result does not imply live market readiness.

| Status | Count | Evidence and boundary |
|---|---:|---|
| Implemented within described scope | 26 | Includes two local-only items. Calendar totals reconciled. Guided charts, rule review, portable backups and the previous research engines passed. |
| Partial | 9 | Provider rights, live cadence and history, device charts and alerts, active-contract verification, event timing, optional raw cache transfer and full hosting security remain limited. |
| Blocked | 2 | Real CME access and verified named firm profiles require separate entitlements or product evidence. |
| Unverified | 1 | Actual public hosting and independent Toronto acceptance await authorization. |

**Canadian data** offers opt-in historical research on Bank of Canada daily averages and overnight policy targets. The real Edge check retrieved 1,250 USD/CAD values dated 2021-12-22 through 2026-12-31. There were 1,148 comparable adjacent intervals and 20 target changes. This is descriptive. It does not establish causal event effects, provide tradable prices or permit live account decisions. See [market options, costs and sources](MARKET_ACCESS.md).

**Trading research** retains automatic preparation, strategy discovery, comparisons, walk-forward and Monte Carlo studies, market regimes, decay reviews and hypothetical generic challenges. Guided chart aggregation uses included rows only. One-second candles remain limited to actual authorized observations in the development adapter. The hosted package has synthetic practice and permitted local CSV baseline analysis. No Kraken, Bitstamp, CME, broker or prop account connections in the hosted site.

**Usability and recovery** include a chart timeframe control, reset and loss-limit review, Canadian data controls, feedback categories and optional password protection. Old beta JSON imports remain readable. Storage and the reset screen’s JSON download remain unencrypted. Do not share private files. See [privacy](PRIVACY.md) and [tester guide](BETA_USER_GUIDE.md).

## Mathematical checks

- Reviewed [CME roll and expiration dates](https://www.cmegroup.com/trading/equity-index/rolldates.html) through 2028. Quarter-point outright ticks for [NQ](https://www.cmegroup.com/markets/equities/nasdaq/e-mini-nasdaq-100/specs), [ES](https://www.cmegroup.com/markets/equities/sp/e-mini-sandp500/specs), [MNQ](https://www.cmegroup.com/markets/equities/nasdaq/micro-e-mini-nasdaq-100/specs) and [MES](https://www.cmegroup.com/markets/equities/sp/micro-e-mini-sandp-500/specs) are USD 5, 12.50, 0.50 and 1.25. Two contracts gaining one point less one tick per side and USD 3 total fees yield USD 17, 47, −1 and 2 respectively. Both directions and the March 2027 Chicago expiry boundary passed. Oversized gross settlement is rejected before subtracting fees.
- For three trades around Toronto New Year and summer, yearly P&L was 10 and 3, monthly amounts 10, −4 and 7. Entry hours 22 and 00 grouped to 10 and 3. Wednesday and Thursday reconciled to 10 and 3. Both DST transitions passed. Display preferences leave UTC storage and risk clocks unchanged.
- A 10,000 account at 5% gives a 500 daily allowance. Generic challenge tests cover equality, floating lows, uncertain bar order, resets, consistency and two phases. Invalid reset zones and extreme parameters fail validation.
- Monthly compounding from 100 at 21% for a year reaches 121. A 50% decline reaches a 50 floor. Equality checks now tolerate numerical roundoff. The seeded wealth paths do not convert USD or CAD or predict future success.
- Prior-window selection, embargo boundaries, changing later observations, repeated comparisons, sample limits and historical health isolation remain under regression. Guided charts expose 1,460 daily or 47 complete monthly demonstration candles, excluding the final 20%. No independently validated edge.

## Verification and disclosure

- Node passed **82/82**, zero skips. Source and packaged Edge research suites passed including both modes, ten views at 390 and 1366 pixels, study and account persistence, optimization, challenge, health and statistics. Development-only fixtures covered Kraken-style retained trade IDs, second-level switching and Bitstamp 403 recovery. No fresh trading feed tested.
- Packaged HTTPS tests at / and /tradelab-ai/ passed onboarding, reference data, cached reload, provider refusal, chart switching, paper exercise, hostile name handling, diagnostics, isolated encrypted transfer, reset cancellation and completion, failed shell installation, offline startup and same-schema update and rollback. Temporary local certificate only. Password failures and modified protected archives were tested separately.
- Checked incoming Git history and release files separately. The nine preceding local commits plus this release include code, example rules, synthetic tests, past reports, local server and launcher, documentation, workflow, chart vendor files and icons. Git author identities, commit messages and previous versions become visible to repository readers. No credential, private account ledger, customer strategy, private backup or restricted raw dataset identified. Pattern checks cannot guarantee absence of secrets. No history rewritten.
- The 50-file site allowlist includes HTML, runtime assets, license, icons, worker and manifest. Source is visible and the link is public, without tester authentication. The host sees ordinary network requests and same-origin projects share storage. Validate sibling projects and headers before inviting users. No independent security certification.
- Workflow YAML checks passed for manual dispatch, version gate, permissions, paths and concurrency. No Actions job, public domain, certificate or installation has been verified. Follow the [publication and rollback procedure](DEPLOYMENT.md) only with approval. The candidate can use a public GitHub Free repository under [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Recheck plan, allowances and suitability before launch.

Use the [consolidated beta checklist](ROADMAP.md#deferred-beta-checklist) for physical devices, authorized terminals, firm rules and tester feedback. Proposed Mission 011 should start with observed tester issues, then provider-specific work once the product and rights are confirmed.
