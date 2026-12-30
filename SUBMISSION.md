# HackQuest submission draft — 2026 Bittensor Global Hackathon

- **Track:** Track 2 — Developer Tools & Infrastructure (selected at submission)
- **Project:** SubnetLab — a local incentive-mechanism stress tester for Bittensor subnet builders
- **Deadline:** 19 Jan 2027 23:59 WITA (target submit 18 Jan 2027)
- **Status:** REGISTERED on HackQuest (account A); MVP built locally, not yet submitted

## Project overview (English, paste-ready)

SubnetLab simulates miners, validators, stake-weighted consensus and emission
in a deterministic local sandbox so subnet teams can test reward mechanisms
against Sybil clusters, weight-copying, collusion rings and low-quality gaming
before deploying to testnet. It produces a visual report showing exactly which
attack breaks the mechanism and how much emission it steals. No wallet, no
testnet, no token, no network calls — pure JavaScript, zero dependencies,
seeded and reproducible, so mechanism changes are diff-able in CI.

Sample findings (seed 42): a 12-identity Sybil cluster steals 22.9% of the
miner pool; 8 low-quality gaming miners steal 19.4% through a naive speed
bonus; a 4-validator collusion ring leaves honest totals unchanged while
robbing top-quality honest miners of 66.9% of their emission — a failure mode
that total-based monitoring would miss.

## Submission checklist

- [x] Push public GitHub repo @winterbearid/subnetlab (main ba0b8c5e); enable GitHub Pages main/root demo
- [ ] Verify Pages URL live, screenshot dashboard (sybil + collusion scenarios)
- [ ] Demo video / live walkthrough (screen-record the dashboard, ~2 min)
- [ ] Pitch / go-to-market summary (1 page, from README sample findings)
- [ ] HackQuest form: overview above, Track 2, repo + demo links
- [ ] Submit by 18 Jan 2027; verify submitted status on HackQuest page
- [ ] No wallet/testnet/token spend at any step (free-only); payout wallet only if we win

## Honest limitations

Simplified, labelled model (41/41/18 emission split, stake-weighted consensus);
not an exact Yuma Consensus replica. Value is comparative stress-testing of a
mechanism design, not on-chain prediction.

## Links (verified 31 Dec 2026)
- Repository: https://github.com/winterbearid/subnetlab (public, main ba0b8c5ea13f182e953ed90da70854d725763265, HTTP 200)
- Live demo (GitHub Pages main/root, pending enable, verify 200 after): https://winterbearid.github.io/subnetlab/
