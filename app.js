'use strict';
const $ = id => document.getElementById(id);
const pct = x => (x * 100).toFixed(1) + '%';
const num = x => x.toFixed(4);

const sel = $('scenario');
Object.entries(window.SubnetLab.SCENARIOS).forEach(([key, s]) => {
  const o = document.createElement('option');
  o.value = key; o.textContent = s.label; sel.appendChild(o);
});
sel.value = 'sybil';

function opts() {
  return {
    scenario: sel.value,
    seed: parseInt($('seed').value, 10) || 42,
    miners: Math.max(4, parseInt($('miners').value, 10) || 24),
    validators: Math.max(2, parseInt($('validators').value, 10) || 10),
    tempos: Math.max(1, parseInt($('tempos').value, 10) || 12),
    speedWeight: parseFloat($('speedWeight').value) || 0,
  };
}

function render() {
  const o = opts();
  const rows = window.SubnetLab.compareAll(o);
  $('compare').innerHTML = '<table><tr><th>Scenario</th><th>Attacker share of miner pool</th>' +
    '<th>Honest emission vs baseline</th><th>Top-quality honest vs baseline</th><th>Top miner</th></tr>' +
    rows.map(r => `<tr><td>${r.label}</td>
      <td class="${r.attackerShareOfMinerPool > 0.01 ? 'bad' : 'good'}">${pct(r.attackerShareOfMinerPool)}</td>
      <td>${pct(r.honestDeltaVsBaseline)}</td>
      <td class="${r.topQualityDeltaVsBaseline < -0.01 ? 'bad' : ''}">${pct(r.topQualityDeltaVsBaseline)}</td>
      <td>${r.topMiner}</td></tr>`).join('') + '</table>';

  const r = window.SubnetLab.simulate(o);
  $('detailTitle').textContent = 'Scenario detail — ' + r.label + ' (seed ' + r.seed + ')';
  $('kpis').innerHTML = [
    ['Total emission', num(r.totals.emission)],
    ['Miner pool (41%)', num(r.totals.minerPool)],
    ['Validator pool (41%)', num(r.totals.validatorPool)],
    ['Owner pool (18%)', num(r.totals.ownerPool)],
    ['Attacker share', pct(r.totals.attackerShareOfMinerPool)],
  ].map(([k, v]) => `<div class="kpi"><span class="muted">${k}</span><b>${v}</b></div>`).join('');

  const maxM = r.miners[0] ? r.miners[0].emission : 1;
  $('minersTable').innerHTML = '<table><tr><th>Miner</th><th>Kind</th><th>Quality</th><th>Latency</th>' +
    '<th>Emission</th><th>Share</th><th></th></tr>' +
    r.miners.slice(0, 15).map(m => `<tr><td>${m.id}</td><td class="${m.kind !== 'honest' ? 'bad' : ''}">${m.kind}</td>
      <td>${m.quality.toFixed(2)}</td><td>${m.latencyMs} ms</td><td>${num(m.emission)}</td>
      <td>${pct(m.emissionShareOfMinerPool)}</td>
      <td><div class="bar"><i style="width:${(m.emission / maxM * 100).toFixed(1)}%"></i></div></td></tr>`).join('') +
    '</table>';

  $('validatorsTable').innerHTML = '<table><tr><th>Validator</th><th>Kind</th><th>Stake share</th><th>Emission</th></tr>' +
    r.validators.map(v => `<tr><td>${v.id}</td><td class="${v.kind !== 'honest' ? 'bad' : ''}">${v.kind}</td>
      <td>${pct(v.stakeShare)}</td><td>${num(v.emission)}</td></tr>`).join('') + '</table>';
}

$('run').addEventListener('click', render);
render();
