// 三個方案共用單一成本與客群上限。lift 以百分點表示。
const unit = 200;
// 每人毛利的浮點容差（新臺幣元），比較全案淨收益時按觸及人數累計。
const marginTolerance = 1e-10;
function allocate(p, limit = budget) {
  const cap = counts();
  const n = cap.map(() => 0);
  const expected = n.slice();
  const total = limit / unit;
  if (!Number.isInteger(total) || total <= 0 || total > members.length) {
    throw new RangeError('預算必須是每人行銷成本的正整數倍，且不得超過會員總量。');
  }
  const rate = i => g[i].lift / 100 * (1 - 0.7 * n[i] / cap[i]);
  for (let k = 0; k < total; k++) {
    const balance = p === 1 && k < Math.floor(total * 0.6);
    const tolerance = p === 2 || balance ? 0 : marginTolerance;
    function score(i) {
      if (n[i] >= cap[i]) return -Infinity;
      if (p === 2) return -n[i];
      if (balance) return -n[i] / cap[i];
      return rate(i) * g[i].profit;
    }
    let best = 0;
    for (let i = 1; i < cap.length; i++) {
      if (score(i) > score(best) + tolerance) best = i;
    }
    expected[best] += rate(best);
    n[best]++;
  }
  const orders = expected.reduce((a, b) => a + b, 0);
  const rawNet = expected.reduce((a, b, i) => a + b * g[i].profit, 0) - limit;
  const net = Math.abs(rawNet) <= total * marginTolerance ? 0 : rawNet;
  return {n, cap, expected, orders, net, total, roi: net / limit * 100};
}

// 允許保留未投放的預算。只有正收益的方案能取代不投放。
function suggest() {
  let best = {net: 0, amount: 0};
  for (let amount = 10000; amount <= budget; amount += 1000) {
    const {net, total} = allocate(0, amount);
    if (net > best.net + total * marginTolerance) best = {net, amount};
  }
  return best;
}
