# SubnetLab — local incentive-mechanism stress tester for Bittensor subnet builders

SubnetLab simulates miners, validators, stake-weighted consensus and emission
in a deterministic local sandbox, so subnet teams can test a reward mechanism
against Sybil clusters, weight-copying, collusion rings and low-quality gaming
**before** deploying to testnet — and see exactly which attack breaks the
mechanism and how much emission it steals.

**No wallet, no testnet, no token, no network calls.** Pure JavaScript,
zero dependencies.

Built for the 2026 Bittensor Global Hackathon, Track 2 (Developer Tools &
Infrastructure). New project, built during the hackathon.

## Quick start

```bash
# Demo UI (any static server, or just open the file)
python3 -m http.server 8000   # then open http://localhost:8000

# Tests
node tests/test_engine.js     # 12/12 PASS

# Headless comparison of all attack scenarios
node -e "const {compareAll}=require('./engine.js'); console.table(compareAll({seed:42}).map(r=>({scenario:r.scenario,attackerShare:r.attackerShareOfMinerPool.toFixed(4),honestDelta:r.honestDeltaVsBaseline.toFixed(4),topQualityDelta:r.topQualityDeltaVsBaseline.toFixed(4)})))"
```

## What it models

- **Miners** with true work quality, latency and uptime; attackers as Sybil
  identities (one operator, many low-quality miners) or gaming miners (fast,
  always up, shallow work that naive speed-weighted scoring over-rewards).
- **Validators** with stake; honest, weight-copying (mirror validator-0), or
  colluding (boost weak confederates).
- **Consensus**: stake-weighted average of normalized validator weight vectors.
- **Emission split** per tempo: 41% miners / 41% validators / 18% subnet owner
  (labelled model assumption, configurable). Validator pay scales with stake
  and alignment to consensus.
- **Deterministic**: seeded PRNG (mulberry32); same seed = identical result,
  so mechanism changes are diff-able in CI.

This is a stress-test sandbox with simplified, labelled assumptions — not a
claim of exact on-chain Yuma Consensus replication.

## Sample findings (seed 42, 24 miners, 10 validators, 12 tempos)

| Scenario | Attacker share of miner pool | Honest vs baseline | Top-quality honest vs baseline |
|---|---|---|---|
| Baseline | 0.0% | 0.0% | 0.0% |
| Sybil cluster (12 identities) | **22.9%** | −22.9% | −22.9% |
| Weight-copying validators (3) | 0.0% | 0.0% | −0.0% (copiers still get paid) |
| Collusion ring (4 validators) | 0.0% | 0.0% | **−66.9%** (redistributes to weak confederates) |
| Low-quality gaming (8 miners) | **19.4%** | −19.4% | −19.3% |

Takeaway a subnet builder can act on: identity cost and quality-gating matter
more than latency bonuses; collusion hides inside "honest" totals, so watch
top-quality emission, not just totals.

## Layout

- `engine.js` — simulator core (browser + Node, UMD)
- `index.html` / `app.js` — demo dashboard
- `tests/test_engine.js` — 12 deterministic tests

## Roadmap

- Pluggable scoring functions (bring your own mechanism as a JS module)
- Bond/penalty and commit-reveal weight variants
- Exportable JSON/CSV reports for CI regression checks
- Optional read-only testnet parameter import (no signing, ever)

## License

MIT
