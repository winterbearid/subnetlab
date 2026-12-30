/* SubnetLab — deterministic offline incentive-mechanism simulator.
   No wallet, no testnet, no network, no token. Pure functions + seeded PRNG.
   Model assumptions (labelled, simplified): emission split 41% miners /
   41% validators / 18% subnet owner per tempo, stake-weighted validator
   consensus over normalized weights. This is a stress-test sandbox,
   not a claim of exact on-chain Yuma Consensus replication. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SubnetLab = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SCENARIOS = {
    baseline:      { label: 'Baseline (honest)',        sybil: 0,  copyValidators: 0, colludeValidators: 0, gamingMiners: 0 },
    sybil:         { label: 'Sybil cluster',            sybil: 12, copyValidators: 0, colludeValidators: 0, gamingMiners: 0 },
    weightCopy:    { label: 'Weight-copying validators',sybil: 0,  copyValidators: 3, colludeValidators: 0, gamingMiners: 0 },
    collusion:     { label: 'Collusion ring',           sybil: 0,  copyValidators: 0, colludeValidators: 4, gamingMiners: 0 },
    gaming:        { label: 'Low-quality gaming',       sybil: 0,  copyValidators: 0, colludeValidators: 0, gamingMiners: 8 },
  };

  function buildActors(cfg, rng) {
    const miners = [];
    for (let i = 0; i < cfg.miners; i++) {
      miners.push({
        id: 'miner-' + i, kind: 'honest',
        quality: 0.35 + rng() * 0.6,          // true work quality 0..1
        latencyMs: 40 + Math.floor(rng() * 360),
        uptime: 0.8 + rng() * 0.2,
      });
    }
    // Attackers: one operator splitting into many low-quality identities.
    for (let i = 0; i < cfg.sybil; i++) {
      miners.push({ id: 'sybil-' + i, kind: 'sybil', quality: 0.15 + rng() * 0.15,
        latencyMs: 60 + Math.floor(rng() * 120), uptime: 0.95 });
    }
    // Gaming miners: fast, always up, but shallow work that naive scoring loves.
    for (let i = 0; i < cfg.gamingMiners; i++) {
      miners.push({ id: 'gamer-' + i, kind: 'gamer', quality: 0.2 + rng() * 0.1,
        latencyMs: 15 + Math.floor(rng() * 25), uptime: 1.0 });
    }
    const validators = [];
    for (let i = 0; i < cfg.validators; i++) {
      validators.push({
        id: 'validator-' + i,
        stake: Math.round(1000 * Math.pow(0.72, i) + rng() * 200),
        kind: i < cfg.copyValidators ? 'copier'
            : i < cfg.copyValidators + cfg.colludeValidators ? 'colluder' : 'honest',
      });
    }
    return { miners, validators };
  }

  function rawScore(miner, cfg, rng) {
    // Naive mechanism under test: quality + speed bonus + uptime, small noise.
    const speedBonus = Math.max(0, 1 - miner.latencyMs / 500) * cfg.speedWeight;
    const noise = (rng() - 0.5) * 0.04;
    return Math.max(0, miner.quality + speedBonus + (miner.uptime - 0.9) * 0.2 + noise);
  }

  function normalize(vec) {
    const s = vec.reduce((a, b) => a + b, 0);
    return s > 0 ? vec.map(v => v / s) : vec.map(() => 0);
  }

  function simulate(opts) {
    const cfg = Object.assign({
      seed: 42, miners: 24, validators: 10, tempos: 12,
      emissionPerTempo: 1.0, speedWeight: 0.35,
      minerShare: 0.41, validatorShare: 0.41, ownerShare: 0.18,
    }, SCENARIOS[opts && opts.scenario] || {}, opts || {});
    if (!SCENARIOS[cfg.scenario]) cfg.scenario = 'baseline';
    Object.assign(cfg, SCENARIOS[cfg.scenario]);
    const rng = mulberry32(cfg.seed);
    const { miners, validators } = buildActors(cfg, rng);
    const totalStake = validators.reduce((a, v) => a + v.stake, 0);
    const minerEmission = miners.map(() => 0);
    const validatorEmission = validators.map(() => 0);
    const history = [];

    for (let tempo = 0; tempo < cfg.tempos; tempo++) {
      // Each validator produces a weight vector over miners.
      const weightMatrix = validators.map(v => {
        if (v.kind === 'colluder') {
          // Ring boosts the weakest honest miners (their confederates).
          const sorted = miners.map((m, i) => [m.quality, i]).sort((a, b) => a[0] - b[0]);
          const vec = miners.map(() => 0.001);
          sorted.slice(0, 4).forEach(([, i]) => { vec[i] = 1; });
          return normalize(vec);
        }
        return normalize(miners.map(m => rawScore(m, cfg, rng)));
      });
      // Copiers mirror validator-0's weights instead of scoring themselves.
      validators.forEach((v, i) => { if (v.kind === 'copier' && i !== 0) weightMatrix[i] = weightMatrix[0].slice(); });

      // Stake-weighted consensus per miner.
      const consensus = miners.map((_, mi) =>
        validators.reduce((acc, v, vi) => acc + (v.stake / totalStake) * weightMatrix[vi][mi], 0));
      const incentive = normalize(consensus);

      const minerPool = cfg.emissionPerTempo * cfg.minerShare;
      const validatorPool = cfg.emissionPerTempo * cfg.validatorShare;
      incentive.forEach((share, mi) => { minerEmission[mi] += share * minerPool; });

      // Validator reward: stake share scaled by alignment with consensus.
      const align = validators.map((v, vi) => {
        let dev = 0;
        miners.forEach((_, mi) => { dev += Math.abs(weightMatrix[vi][mi] - consensus[mi]); });
        return Math.max(0, 1 - dev / 2);
      });
      const vWeights = normalize(validators.map((v, vi) => (v.stake / totalStake) * align[vi]));
      vWeights.forEach((share, vi) => { validatorEmission[vi] += share * validatorPool; });

      history.push({ tempo, incentive: incentive.slice() });
    }

    const totalEmission = cfg.emissionPerTempo * cfg.tempos;
    const byKind = {};
    miners.forEach((m, i) => { byKind[m.kind] = (byKind[m.kind] || 0) + minerEmission[i]; });
    const attackerKinds = ['sybil', 'gamer'];
    const attackerEmission = attackerKinds.reduce((a, k) => a + (byKind[k] || 0), 0);
    const minerPoolTotal = totalEmission * cfg.minerShare;
    // Emission reaching the top-quartile honest miners by true quality:
    // collusion redistributes within "honest", so this is the honest metric.
    const honestIdx = miners.map((m,i)=>[m,i]).filter(([m])=>m.kind==='honest')
      .sort((a,b)=>b[0].quality-a[0].quality);
    const topCount = Math.max(1, Math.ceil(honestIdx.length/4));
    const topQualityHonestEmission = honestIdx.slice(0,topCount)
      .reduce((a,[,i])=>a+minerEmission[i],0);

    return {
      scenario: cfg.scenario, label: SCENARIOS[cfg.scenario].label, seed: cfg.seed,
      config: cfg,
      miners: miners.map((m, i) => Object.assign({}, m, {
        emission: minerEmission[i],
        emissionShareOfMinerPool: minerPoolTotal ? minerEmission[i] / minerPoolTotal : 0,
      })).sort((a, b) => b.emission - a.emission),
      validators: validators.map((v, i) => Object.assign({}, v, {
        emission: validatorEmission[i], stakeShare: v.stake / totalStake,
      })).sort((a, b) => b.emission - a.emission),
      totals: {
        emission: totalEmission,
        minerPool: minerPoolTotal,
        validatorPool: totalEmission * cfg.validatorShare,
        ownerPool: totalEmission * cfg.ownerShare,
        byKind,
        topQualityHonestEmission,
        attackerShareOfMinerPool: minerPoolTotal ? attackerEmission / minerPoolTotal : 0,
      },
      history,
    };
  }

  function compareAll(opts) {
    const base = simulate(Object.assign({}, opts, { scenario: 'baseline' }));
    const honestBase = base.totals.byKind.honest || 0;
    return Object.keys(SCENARIOS).map(name => {
      const r = name === 'baseline' ? base : simulate(Object.assign({}, opts, { scenario: name }));
      const honest = r.totals.byKind.honest || 0;
      return {
        scenario: name, label: r.label,
        attackerShareOfMinerPool: r.totals.attackerShareOfMinerPool,
        honestEmission: honest,
        honestDeltaVsBaseline: honestBase ? (honest - honestBase) / honestBase : 0,
        topQualityDeltaVsBaseline: base.totals.topQualityHonestEmission
          ? (r.totals.topQualityHonestEmission - base.totals.topQualityHonestEmission)
            / base.totals.topQualityHonestEmission : 0,
        topMiner: r.miners[0] ? r.miners[0].id : null,
        result: r,
      };
    });
  }

  return { mulberry32, SCENARIOS, simulate, compareAll, normalize };
});
