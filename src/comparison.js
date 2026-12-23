function compare() {
  const best = suggest();
  const results = plans.map((_, i) => allocate(i));
  const diff = results[0].net - results[2].net;

  const cards = results.map((r, i) => `
    <article>
      <h3>${plans[i][0]}</h3>
      <div class="net">${cash(r.net)}</div>
      <div class="strip">${r.n.map((n, j) => n
        ? `<i style="background:${g[j].c};flex-grow:${n}" title="${g[j].n} ${cash(n * unit)}"></i>` : '').join('')}</div>
      <dl class="facts">
        <div><dt>預估新增訂單</dt><dd>${r.orders.toFixed(1)} 筆</dd></div>
        <div><dt>行銷投資報酬率</dt><dd>${pct(r.roi)}</dd></div>
        <div><dt>觸及客群</dt><dd>${r.n.filter(n => n > 0).length} / 5</dd></div>
      </dl>
      <button class="btn" ${on('click', 'applyPlan', i)} ${i === plan ? 'aria-current="true"' : ''}>${i === plan ? '使用中' : '套用'}</button>
    </article>`).join('');

  const label = `目前預算 NT${cash(budget)} 的預估淨收益為 ${cash(results[0].net)}。`
    + (best.amount ? `建議預算 NT${cash(best.amount)} 的預估淨收益為 ${cash(best.net)}。` : '');

  return `
    ${heading('方案比較', exportButton)}
    <div class="planner">
      <div>
        <h2>建議預算</h2>
        ${best.amount ? `
          <div class="amount"><small>NT$</small><b>${fmt(best.amount)}</b></div>
          <dl class="facts">
            <div><dt>預估淨收益</dt><dd>${cash(best.net)}</dd></div>
            <div><dt>目前預算</dt><dd>${cash(budget)}</dd></div>
          </dl>
          <button class="btn primary" ${on('click', 'applyBudget', best.amount)}>套用建議預算</button>`
          : '<p class="none">建議暫緩投放</p>'}
        ${note(`<p>在目前預算上限內，比較不投放與 1 萬元起每隔 1,000 元的收益優先方案，取預估淨收益最高者。${best.amount ? '' : '目前所有可選金額都未帶來正淨收益。'}</p>`)}
      </div>
      <figure>
        <figcaption><h2>預估淨收益曲線</h2><output id="curveTip"></output></figcaption>
        <svg id="curve" role="img" aria-label="${label}"></svg>
      </figure>
    </div>
    ${section(`三方案預估淨收益`, `
      <div class="plans">${cards}</div>
      <div class="legend">${g.map((z, i) => `<span>${dot(i)}${z.n}</span>`).join('')}</div>
      ${note(`<p>各方案皆投入 NT${cash(budget)}，觸及 ${fmt(budget / unit)} 位不同會員，每人成本 NT$200。</p>
        <p>${Math.round(diff) === 0 ? '收益優先與平均分配的預估淨收益相同（取整數）。' : `收益優先比平均分配多出 NT${cash(diff)}。`}${results[0].net < 0 ? '所有方案都會出現預估虧損，可考慮調低預算。' : ''}希望每個客群都有人收到訊息時，可選均衡覆蓋。</p>
        <p>差異來自設定的假設，實際效果要用對照實驗驗證。</p>`)}`)}
    ${section('各群預算', table(['客群', ...plans.map(p => p[0])],
      g.map((z, i) => [tag(i), ...results.map(r => cash(r.n[i] * unit))]), [1, 2, 3]))}`;
}

// 依實際寬度繪製，縮放時文字大小不變。
let curveObserver;
function drawCurve() {
  curveObserver?.disconnect();
  const svg = $('curve');
  const step = 5000;
  const points = Array.from({length: (limits.max - limits.min) / step + 1}, (_, i) => {
    const amount = limits.min + i * step;
    return {amount, net: allocate(0, amount).net};
  });
  const best = suggest();
  const now = {amount: budget, net: allocate(0, budget).net};
  const nets = [...points, best, now].map(p => p.net);
  const top = Math.max(0, ...nets), low = Math.min(0, ...nets);
  const span = top - low || 1;
  const height = 270, pad = {l: 14, r: 14, t: 34, b: 46};
  let x, y;

  function draw() {
    const width = svg.clientWidth;
    if (!width) return;
    x = a => pad.l + (a - limits.min) / (limits.max - limits.min) * (width - pad.l - pad.r);
    y = v => pad.t + (top - v) / span * (height - pad.t - pad.b);
    const line = points.map(p => `${x(p.amount).toFixed(1)},${y(p.net).toFixed(1)}`).join(' ');
    const same = best.amount === budget;
    const label = (px, py, text, anchor = 'start') => `<text x="${px}" y="${py}" text-anchor="${anchor}">${text}</text>`;
    const point = (p, cls) => `<circle class="${cls}" cx="${x(p.amount)}" cy="${y(p.net)}" r="6"/>`;

    // 「目前」標籤預設在右上方。靠近「建議」時改放下方，靠近右緣時改放左側。
    const nowLabel = () => {
      const px = x(now.amount), py = y(now.net), text = '目前 ' + cash(now.net);
      if (px > width - 130) return label(px - 12, py + 16, text, 'end');
      if (best.amount && Math.abs(px - x(best.amount)) < 130) return label(Math.max(pad.l, px - 110), py + 26, text);
      return label(px + 8, py - 11, text);
    };
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.innerHTML = `
      <line class="zero" x1="${pad.l}" x2="${width - pad.r}" y1="${y(0)}" y2="${y(0)}"/>
      <text class="axis" x="${width - pad.r}" y="${y(0) - 7}" text-anchor="end">$0</text>
      <polyline points="${line}"/>
      <text class="axis" x="${pad.l}" y="${height - 6}">1 萬</text>
      <text class="axis" x="${width - pad.r}" y="${height - 6}" text-anchor="end">20 萬</text>
      ${best.amount ? point(best, 'best') + label(x(best.amount) + 8, y(top) - 11, (same ? '目前與建議 ' : '建議 ') + cash(best.net)) : ''}
      ${same ? '' : point(now, 'now') + nowLabel()}
      <circle class="hover" id="curveHover" r="5" visibility="hidden"/>`;
  }

  svg.onpointermove = e => {
    if (!x) return;
    const px = e.clientX - svg.getBoundingClientRect().left;
    const near = points.reduce((a, p) => Math.abs(x(p.amount) - px) < Math.abs(x(a.amount) - px) ? p : a);
    $('curveHover').setAttribute('cx', x(near.amount));
    $('curveHover').setAttribute('cy', y(near.net));
    $('curveHover').setAttribute('visibility', 'visible');
    $('curveTip').textContent = `預算 ${cash(near.amount)}　淨收益 ${cash(near.net)}`;
  };
  svg.onpointerleave = () => {
    $('curveHover').setAttribute('visibility', 'hidden');
    $('curveTip').textContent = '';
  };
  curveObserver = new ResizeObserver(draw);
  curveObserver.observe(svg);
  draw();
}

function applyPlan(i) {
  plan = i;
  go(0);
}

function applyBudget(amount) {
  budget = amount;
  plan = 0;
  go(0);
}
