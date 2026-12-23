// 會員中心：會員卡、年度保級、點數兌券、跨通路結帳與紀錄。
function openWallet(i) {
  walletIndex = i;
  go(4);
}

function switchWallet() {
  const input = $('walletMember');
  const i = members.findIndex(m => m.id === input.value.trim().toUpperCase());
  if (i < 0) {
    input.setCustomValidity('請輸入 M0001 至 M1000 之間的會員編號。');
    input.reportValidity();
    input.addEventListener('input', () => input.setCustomValidity(''), {once: true});
    return;
  }
  openWallet(i);
}

function walletPage() {
  const m = members[walletIndex];
  return `
    ${heading('會員中心', `
      <form class="row" novalidate ${on('submit', 'switchWallet')}>
        <input type="search" id="walletMember" aria-label="會員編號" value="${m.id}" maxlength="5">
        <button class="btn">切換會員</button>
      </form>`)}
    <div class="pair">${memberCard(m)}${tierPanel(m)}</div>
    ${memberFacts(m)}
    <div class="pair">${rewardPanel(m)}${orderPanel(m)}</div>
    ${ledger(m)}`;
}

function memberCard(m) {
  const w = m.wallet, i = tierIndex(m), tier = tiers[i];
  const goal = w.spend < tier.min ? tier : tiers[i + 1];
  const progress = goal ? w.spend / goal.min * 100 : 100;
  return `
    <section class="account">
      <h2 id="walletTier">${tier.name}</h2>
      <dl class="balances">
        <div><dt>可用點數</dt><dd id="walletPoints">${fmt(w.points)}</dd></div>
        <div><dt>第 ${w.year} 年累計實付</dt><dd id="walletSpend">NT${cash(w.spend)}</dd></div>
      </dl>
      <div class="meter"><i style="width:${progress}%"></i></div>
      <p>${goal ? `${goal === tier ? '保級' : '升級'}還差 NT${cash(goal.min - w.spend)}（${goal.name}）` : '已達最高等級門檻'}</p>
    </section>`;
}

function tierPanel(m) {
  const current = tierIndex(m), projected = qualifiedTier(m.wallet.spend);
  return section('年度保級', `
    <dl class="facts">
      ${tiers.map((t, i) => `<div><dt>${i === current ? `<b>${t.name}（目前）</b>` : t.name}</dt>
        <dd>${t.min ? '滿 ' + fmt(t.min) + ' 元' : '加入即享'}，${t.multiplier} 倍點數</dd></div>`).join('')}
      <div><dt>依目前實付，下年度</dt><dd><b>${current === projected ? '維持' : '降為'}${tiers[projected].name}</b></dd></div>
    </dl>
    <div class="row end"><button class="btn" ${on('click', 'askRenewal')}>模擬年度結算</button></div>
    ${note('<p>達標立即升級，下一筆起適用新倍率。年度結算後，等級依本年實付決定，實付歸零，點數和券保留。</p>')}`,
    walletIndex === 1 ? '' : `<button class="link" ${on('click', 'openWallet', 1)}>體驗 M0002 保級</button>`);
}

function memberFacts(m) {
  return `
    <section class="demo" id="walletFacts">
      <dl>
        <div><dt>分群</dt><dd>${tag(group(m))}</dd></div>
        <div><dt>建議行動</dt><dd>${advice(m)}</dd></div>
        <div><dt>距上次購買</dt><dd>${sinceLast(m)}</dd></div>
        <div><dt>網購／門市訂單</dt><dd>${m.web} ／ ${m.store}</dd></div>
      </dl>
    </section>`;
}

function rewardPanel(m) {
  const w = m.wallet, current = tierIndex(m);
  const offers = rewards.map((r, i) => {
    const locked = current < r.tier, short = r.cost - w.points;
    const text = locked ? '限' + tiers[r.tier].name.slice(0, 2) : short > 0 ? `還差 ${short} 點` : r.cost + ' 點兌換';
    return `
      <li>
        <div>${r.name}<small>滿 ${fmt(r.min)} 元可用，${r.cost} 點${r.tier ? '，' + tiers[r.tier].name + '以上' : ''}</small></div>
        <button class="btn" id="redeem${i}" ${on('click', 'askReward', i)} ${locked || short > 0 ? 'disabled' : ''}>${text}</button>
      </li>`;
  }).join('');
  const coupons = w.coupons.slice().reverse().map(c => `
    <li>
      <div>${rewards[c.reward].name}<small>${c.id}</small></div>
      ${c.used ? '<small>已使用</small>' : `<button class="link" ${on('click', 'useCoupon', c.id)}>帶入結帳</button>`}
    </li>`).join('');
  return `
    <div>
      ${section('點數兌換', `<ul class="list">${offers}</ul>`)}
      ${coupons ? section('我的優惠券', `<ul class="list">${coupons}</ul>`) : ''}
    </div>`;
}

function orderPanel(m) {
  const available = m.wallet.coupons.filter(c => !c.used);
  // M0002 預設帶入保級所需金額。
  const amount = m.id === 'M0002' && m.wallet.spend === 8000 ? 2000 : 3050;
  return section('結帳', `
    <form id="orderForm" ${on('input', 'previewOrder')} ${on('submit', 'askOrder')}>
      <div class="fields">
        <label>通路<select id="orderChannel"><option value="store">實體門市</option><option value="web">網路商店</option></select></label>
        <label>品項<select id="orderProduct">${products.map((p, i) => `<option value="${i}">${p.name}</option>`).join('')}</select></label>
        <label>金額（NT$）<input id="orderAmount" type="number" min="1" max="100000" required value="${amount}"></label>
        <label>折抵點數<input id="orderPoints" type="number" min="0" value="0" required></label>
        <label class="wide">優惠券<select id="orderCoupon"><option value="">不使用</option>${available.map(c =>
          `<option value="${c.id}">${rewards[c.reward].name}（${c.id}）</option>`).join('')}</select></label>
      </div>
      <div id="orderPreview" aria-live="polite"></div>
      <button id="submitOrder" class="btn primary">模擬結帳</button>
    </form>
    ${note('<p>1 點折 NT$1，最多折抵 20%。點數與優惠券擇一使用。此為模擬，不會產生真實付款。</p>')}`);
}

function ledger(m) {
  const rows = m.wallet.history.slice().reverse().map(e => `
    <li>
      <div>${e.label}${e.kind === 'order' ? `<small>實付 NT${cash(e.paid)}，獲得 ${e.earned} 點</small>` : ''}</div>
      <b>${e.delta > 0 ? '+' : e.delta < 0 ? '−' : ''}${fmt(Math.abs(e.delta))} 點</b>
    </li>`).join('');
  return section('操作紀錄', rows ? `<ul class="list" id="ledger">${rows}</ul>` : '<p class="empty">尚無紀錄</p>',
    `<button class="btn" id="walletUndo" ${on('click', 'undoWallet')} ${rows ? '' : 'disabled'}>復原上一步</button>`);
}

function orderInput() {
  return {
    amount: $('orderAmount').valueAsNumber, channel: $('orderChannel').value,
    points: $('orderPoints').valueAsNumber, couponId: $('orderCoupon').value,
    product: +$('orderProduct').value
  };
}

function previewOrder() {
  const m = members[walletIndex], points = $('orderPoints');
  points.disabled = !!$('orderCoupon').value;
  if (points.disabled) points.value = 0;
  try {
    const {paid, discount, earned} = quoteOrder(m, orderInput());
    const level = Math.max(tierIndex(m), qualifiedTier(m.wallet.spend + paid));
    $('orderPreview').innerHTML = `
      <dl class="facts">
        <div><dt>折抵</dt><dd>NT${cash(discount)}</dd></div>
        <div><dt>實付</dt><dd><b>NT${cash(paid)}</b></dd></div>
        <div><dt>回饋與結帳後等級</dt><dd>${fmt(earned)} 點，${tiers[level].name}</dd></div>
      </dl>`;
    $('submitOrder').disabled = false;
  } catch (error) {
    $('orderPreview').textContent = error.message;
    $('submitOrder').disabled = true;
  }
}

function useCoupon(id) {
  $('orderCoupon').value = id;
  previewOrder();
  $('orderCoupon').focus();
  $('orderForm').scrollIntoView({block: 'center'});
}

let runConfirm;
function confirmDialog(title, text, button, action) {
  runConfirm = () => {
    closeDialog();
    action();
  };
  dialog(title, `
    <p>${text}</p>
    <div class="row end">
      <button class="btn" ${on('click', 'close')}>取消</button>
      <button class="btn primary" ${on('click', 'confirm')}>${button}</button>
    </div>`);
}

function askReward(i) {
  const m = members[walletIndex], r = rewards[i];
  confirmDialog('兌換優惠券', `${m.id} 用 ${r.cost} 點兌換${r.name}，兌換後剩餘 ${fmt(m.wallet.points - r.cost)} 點。`, '確認兌換', () => {
    const {amount, channel, product} = orderInput();
    const coupon = redeemReward(m, i);
    render();
    $('orderChannel').value = channel;
    $('orderProduct').value = product;
    if (Number.isFinite(amount)) $('orderAmount').value = amount;
    useCoupon(coupon.id);
    toast('已兌換並帶入結帳');
  });
}

function askOrder() {
  const m = members[walletIndex], order = orderInput(), quote = quoteOrder(m, order);
  const place = order.channel === 'web' ? '網購' : '門市';
  confirmDialog('確認模擬交易', `${m.id} ${place}${products[order.product].name}，實付 NT${cash(quote.paid)}，累積 ${quote.earned} 點。`, '確認結帳', () => {
    placeOrder(m, order);
    go(4);
    toast(`已獲得 ${quote.earned} 點，目前為${tiers[tierIndex(m)].name}`);
  });
}

function askRenewal() {
  const m = members[walletIndex], target = tiers[qualifiedTier(m.wallet.spend)].name;
  confirmDialog('結算會員年度', `${m.id} 本年實付 NT${cash(m.wallet.spend)}，下年度為${target}。`, '確認結算', () => {
    closeMemberYear(m);
    go(4);
    toast('新年度等級為' + target);
  });
}

function undoWallet() {
  undoLoyalty(members[walletIndex]);
  render();
  toast('已復原上一步');
}

// 每位會員只計一次，客群索引與分配模型相同。
function loyaltyBreakdown() {
  const rows = tiers.map(() => g.map(() => 0));
  for (const m of members) rows[tierIndex(m)][group(m)]++;
  const dormant = rows[2][2] + rows[3][2];
  return section('會員等級 × 行為客群', table(
    ['會員等級', ...g.map(z => z.n), '合計'],
    rows.map((row, i) => [tiers[i].name, ...row.map(fmt), fmt(row.reduce((a, b) => a + b, 0))]),
    [1, 2, 3, 4, 5, 6])
    + note(`<p>金卡與黑鑽會員中，有 ${fmt(dormant)} 人已超過 180 天未購買，可先檢視保級差額，再決定是否提醒回店。預算仍按行為客群分配。</p>`));
}
