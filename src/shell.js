function render() {
  $('tabs').innerHTML = navOrder.map(i =>
    `<button ${tab === i ? 'aria-current="page"' : ''} ${on('click', 'go', i)}>${titles[i]}</button>`
  ).join('');
  $('main').innerHTML = [home, customers, compare, principles, walletPage][tab]();
  if (tab === 0) updateHome();
  if (tab === 1) listMembers();
  if (tab === 2) drawCurve();
  if (tab === 4) previewOrder();
}

const currentHash = () => '#' + (tab === 4 ? members[walletIndex].id : routes[tab]);

function go(target) {
  tab = target;
  if (location.hash !== currentHash()) history.pushState(null, '', currentHash());
  render();
  window.scrollTo(0, 0);
  $('main').querySelector('h1').focus({preventScroll: true});
}

// 依網址開啟頁面，供上一頁、重新整理與示範連結使用。#member 與 #renewal 為報告用的別名。
function openRoute() {
  const name = location.hash.slice(1);
  const id = {member: 'M0001', renewal: 'M0002'}[name] || name.toUpperCase();
  const index = members.findIndex(m => m.id === id);
  if ($('modal').open) closeDialog();
  if (index >= 0) [tab, walletIndex] = [4, index];
  else tab = Math.max(0, routes.indexOf(name));
  render();
}

function help() {
  dialog('一分鐘操作示範', `
    <ol>
      <li>到「顧客分群」替 M0001 登錄門市購買，觀察客群和建議行動如何改變。</li>
      <li>點選任一會員編號進入「會員中心」，用點數兌換優惠券，再到網路或門市結帳。每一步都能復原。</li>
      <li>在「會員中心」切換到 M0002，比較直接結算與補足消費後的會員等級。</li>
      <li>回到「預算分配」，拖曳總額或切換三種策略，觀察各客群的長條。</li>
      <li>點「調整假設」修改成交增幅或毛利，再到「方案比較」檢視差異。</li>
      <li>按「匯出 CSV」保存結果。要重演時可點頁尾「重設示範」。</li>
    </ol>
    <p>本機模擬，不會聯絡顧客、發送訊息或產生實際費用。</p>
    <div class="row end"><button class="btn primary" ${on('click', 'startDemo')}>開始示範</button></div>`);
}

function resetAsk() {
  dialog('重設示範？', `
    <p>這會還原所有會員交易、等級、點數、優惠券、預算、策略與試算參數。</p>
    <div class="row end">
      <button class="btn" ${on('click', 'close')}>取消</button>
      <button class="btn primary" ${on('click', 'reset')}>確認重設</button>
    </div>`);
}

function reset() {
  closeDialog();
  g.forEach((z, i) => [z.lift, z.profit] = base[i]);
  seed();
  resetLoyalty();
  budget = limits.initial;
  plan = 0;
  walletIndex = 0;
  clearFilter();
  go(0);
  toast('已恢復初始設定');
}
