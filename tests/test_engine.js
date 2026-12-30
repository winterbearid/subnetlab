'use strict';
const assert = require('assert');
const { simulate, compareAll, SCENARIOS } = require('../engine.js');
let pass = 0;
function t(name, fn) { fn(); pass++; console.log('PASS', name); }
const approx = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

t('deterministic: same seed, identical emissions', () => {
  const a = simulate({ scenario: 'sybil', seed: 7 });
  const b = simulate({ scenario: 'sybil', seed: 7 });
  assert.deepStrictEqual(a.miners.map(m => m.emission), b.miners.map(m => m.emission));
  assert.deepStrictEqual(a.validators.map(v => v.emission), b.validators.map(v => v.emission));
});
t('different seed changes outcome', () => {
  const a = simulate({ scenario: 'baseline', seed: 1 });
  const b = simulate({ scenario: 'baseline', seed: 2 });
  assert.notDeepStrictEqual(a.miners.map(m => m.emission), b.miners.map(m => m.emission));
});
t('emission split 41/41/18 sums to total', () => {
  const r = simulate({ scenario: 'baseline', tempos: 10, emissionPerTempo: 2 });
  assert(approx(r.totals.emission, 20));
  assert(approx(r.totals.minerPool + r.totals.validatorPool + r.totals.ownerPool, 20));
  assert(approx(r.totals.minerPool, 8.2) && approx(r.totals.ownerPool, 3.6));
});
t('miner emissions sum to miner pool; validator emissions sum to validator pool', () => {
  const r = simulate({ scenario: 'collusion' });
  assert(approx(r.miners.reduce((a, m) => a + m.emission, 0), r.totals.minerPool, 1e-6));
  assert(approx(r.validators.reduce((a, v) => a + v.emission, 0), r.totals.validatorPool, 1e-6));
});
t('baseline: no attacker emission', () => {
  const r = simulate({ scenario: 'baseline' });
  assert.strictEqual(r.totals.attackerShareOfMinerPool, 0);
  assert(r.miners.every(m => m.kind === 'honest'));
});
t('sybil cluster steals a measurable share', () => {
  const r = simulate({ scenario: 'sybil' });
  assert(r.totals.attackerShareOfMinerPool > 0.05, 'share=' + r.totals.attackerShareOfMinerPool);
  assert.strictEqual(r.miners.filter(m => m.kind === 'sybil').length, SCENARIOS.sybil.sybil);
});
t('gaming miners steal share via speed bonus', () => {
  const r = simulate({ scenario: 'gaming' });
  assert(r.totals.attackerShareOfMinerPool > 0.05);
});
t('collusion robs top-quality honest miners vs baseline', () => {
  const rows = compareAll({ seed: 42 });
  const col = rows.find(r => r.scenario === 'collusion');
  assert(col.topQualityDeltaVsBaseline < -0.05, 'topQ delta=' + col.topQualityDeltaVsBaseline);
});
t('weight-copy validators still get paid (alignment reward)', () => {
  const r = simulate({ scenario: 'weightCopy' });
  const copiers = r.validators.filter(v => v.kind === 'copier');
  assert.strictEqual(copiers.length, SCENARIOS.weightCopy.copyValidators);
  assert(copiers.every(v => v.emission > 0));
});
t('compareAll covers every scenario, honest delta baseline = 0', () => {
  const rows = compareAll({ seed: 3 });
  assert.strictEqual(rows.length, Object.keys(SCENARIOS).length);
  assert(approx(rows.find(r => r.scenario === 'baseline').honestDeltaVsBaseline, 0));
});
t('incentive history length = tempos, each sums to 1', () => {
  const r = simulate({ scenario: 'baseline', tempos: 5 });
  assert.strictEqual(r.history.length, 5);
  r.history.forEach(h => assert(approx(h.incentive.reduce((a, b) => a + b, 0), 1, 1e-6)));
});
t('unknown scenario falls back to baseline', () => {
  assert.strictEqual(simulate({ scenario: 'nope' }).scenario, 'baseline');
});
console.log(`\n${pass}/12 PASS`);
