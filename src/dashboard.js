function home() {
  const choices = plans.map(([name, about], i) =>
    `<button id="plan${i}" title="${about}" ${on('click', 'setPlan', i)}>${name}</button>`).join('');

  const bars = g.map((z, i) => `
    <button class="bar-row" id="bar${i}" ${on('click', 'viewGroup', i)}>
      <span>${z.n}</span>
      <span class="track"><i class="cap"></i><i class="fill"></i></span>
      <span class="amount-cell"></span>
      <span class="share"></span>
    </button>`).join('');

  return `
    ${heading('預算分配', `<button class="btn" ${on('click', 'edit', 0)}>${ic('sliders')}調整假設</button>${exportButton}`)}
    <div class="planner">
      <div>
        <div class="section-head"><h2>每月行銷預算</h2><button class="link" ${on('click', 'resetBudget')}>還原</button></div>
        <div class="amount"><small>NT$</small><b id="amount"></b></div>
        <input id="slider" class="range" type="range" aria-label="每月行銷預算"
          min="${limits.min}" max="${limits.max}" step="${limits.step}" ${on('input', 'setBudget')}>
        <div class="range-ends"><span>1 萬</span><span>20 萬</span></div>
        <h2>分配策略</h2>
        <div class="choices">${choices}</div>
        ${note(plans.map(([name, about]) => `<p><b>${name}</b>　${about}</p>`).join(''))}
      </div>
      <div>
        <div class="section-head"><h2>各客群預算</h2><button class="link" ${on('click', 'go', 2)}>比較方案</button></div>
        <div class="bars">${bars}</div>
        ${note('<p>深色是觸及人數，淺色是該群全部會員。點選客群可查看會員。</p>')}
      </div>
    </div>
    <dl class="figures" id="figures" aria-live="polite"></dl>
    ${section('分群行銷計畫', '<div id="allocation"></div>',
      `<button class="link" ${on('click', 'go', 1)}>會員明細</button>`)}
    ${loyaltyBreakdown()}`;
}

// 拖動滑桿時只更新數值與長度，不重建滑桿，避免中斷拖曳。
function updateHome() {
  const r = allocate(plan);
  const longest = Math.max(...r.cap);
  $('amount').textContent = fmt(budget);
  $('slider').value = budget;
  $('slider').style.setProperty('--at', (budget - limits.min) / (limits.max - limits.min) * 100 + '%');
  plans.forEach((_, i) => $('plan' + i).setAttribute('aria-pressed', plan === i));

  g.forEach((z, i) => {
    const row = $('bar' + i);
    const share = pct(100 * r.n[i] / r.total);
    const summary = `${z.n}，觸及 ${r.n[i]} 人，全群 ${r.cap[i]} 人，預算 NT${cash(r.n[i] * unit)}，占 ${share}`;
    row.title = summary;
    row.setAttribute('aria-label', summary + '。查看會員');
    row.querySelector('.cap').style.width = 100 * r.cap[i] / longest + '%';
    row.querySelector('.fill').style.width = 100 * r.n[i] / longest + '%';
    row.querySelector('.amount-cell').textContent = fmt(r.n[i] * unit);
    row.querySelector('.share').textContent = share;
  });

  $('figures').innerHTML = [
    ['觸及人數', fmt(r.total) + ' 人'],
    ['預估新增訂單', r.orders.toFixed(1) + ' 筆'],
    ['預估淨收益', cash(r.net) + (r.net < 0
      ? `<button class="link" ${on('click', 'go', 2)}>預估虧損，查看建議預算</button>` : '')]
  ].map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');

  $('allocation').innerHTML = table(
    ['客群', '觸及／會員數', '建議行動', '分配預算', '預估新增訂單', '預估淨收益', '假設'],
    g.map((z, i) => [
      tag(i), r.n[i] + ' ／ ' + r.cap[i], z.act, cash(unit * r.n[i]), r.expected[i].toFixed(1),
      cash(r.expected[i] * z.profit - unit * r.n[i]),
      `<button class="link" aria-label="調整${z.n}假設" ${on('click', 'edit', i)}>調整</button>`
    ]), [1, 3, 4, 5]);
}

function setBudget(amount) {
  budget = amount;
  updateHome();
}

function setPlan(i) {
  plan = i;
  updateHome();
}

// 對話框內的修改先存在草稿，切換客群不會遺失，套用時一次寫入。
let draft = [];

function edit(i) {
  draft = g.map(z => [z.lift, z.profit]);
  showDraft(i);
}

function showDraft(i) {
  const z = g[i], [lift, profit] = draft[i];
  const options = g.map((a, j) => `<option value="${j}" ${i === j ? 'selected' : ''}>${a.n}</option>`).join('');
  dialog('調整試算假設', `
    <form id="assumptions" data-group="${i}" ${on('submit', 'saveAssumptions')}>
      <label>顧客分群<select id="editGroup" ${on('change', 'switchDraft')}>${options}</select></label>
      <label>首位顧客的成交機率增幅（百分點）
        <input type="number" id="lift" required min="0" max="100" step=".1" value="${lift}"></label>
      <label>每筆新增訂單毛利（NT$）
        <input type="number" id="profit" required min="0" max="100000" value="${profit}"></label>
      ${note(`<p>${z.act}。${z.why}。</p><p>每人行銷成本固定為 NT$200。同群越往後觸及的顧客，增幅越低。各項數值均為課堂模擬。</p>`)}
      <div class="row end">
        <button type="button" class="btn" ${on('click', 'fillDefaults')}>帶入預設值</button>
        <button class="btn primary">套用並重算</button>
      </div>
    </form>`);
}

const draftGroup = () => +$('assumptions').dataset.group;

function keepDraft() {
  draft[draftGroup()] = [+$('lift').value, +$('profit').value];
}

function switchDraft(i) {
  if (!$('assumptions').reportValidity()) {
    $('editGroup').value = draftGroup();
    return;
  }
  keepDraft();
  showDraft(i);
}

function fillDefaults() {
  [$('lift').value, $('profit').value] = base[draftGroup()];
}

function saveAssumptions() {
  keepDraft();
  g.forEach((z, i) => [z.lift, z.profit] = draft[i]);
  closeDialog();
  render();
  toast('已套用至所有方案');
}
