const pageSize = 10;

function customers() {
  const cap = counts();
  const options = g.map((z, i) => `<option value="${i}" ${filter === i ? 'selected' : ''}>${z.n}</option>`).join('');

  return `
    ${heading('顧客分群')}
    ${demo()}
    <section>
      <div class="strip" aria-hidden="true">${g.map((z, i) =>
        `<i style="background:${z.c};flex-grow:${cap[i]}"></i>`).join('')}</div>
      <div class="groups">${g.map((z, i) => `
        <button title="${z.rule}" aria-pressed="${filter === i}" ${on('click', 'viewGroup', filter === i ? -1 : i)}>
          <span>${dot(i)}${z.n}</span><b>${cap[i]}</b>
        </button>`).join('')}</div>
      ${note(g.map(z => `<p><b>${z.n}</b>　${z.rule}</p>`).join(''), '分群條件')}
    </section>
    ${section('會員明細', '<div id="records"></div><div class="pager" id="pager"></div>', `
      <div class="row">
        <select id="groupFilter" aria-label="選擇客群" ${on('change', 'viewGroup')}><option value="-1">全部客群</option>${options}</select>
        <input type="search" id="search" placeholder="搜尋會員編號" value="${query.toUpperCase()}" aria-label="搜尋會員編號" ${on('input', 'search')}>
      </div>`)}`;
}

// M0001 的可復原示範。在會員中心另有操作時，改由會員中心復原。
function demo() {
  const m = members[0], quick = m.wallet.history.at(-1)?.quick;
  const button = quick || m.days !== 0
    ? `<button class="btn primary" ${on('click', 'purchase')}>${quick ? '復原門市交易' : '登錄門市購買'}</button>` : '';
  return `
    <section class="demo">
      <dl>
        <div><dt>示範會員</dt><dd><button class="link" ${on('click', 'openWallet', 0)}>M0001</button></dd></div>
        <div><dt>線上</dt><dd>瀏覽 ${m.views} 次${m.cart ? '，已加購物車' : ''}</dd></div>
        <div><dt>門市</dt><dd>${m.store ? m.store + ' 筆交易' : '尚無交易'}</dd></div>
        <div><dt>等級</dt><dd>${tiers[tierIndex(m)].name}</dd></div>
        <div><dt>分群</dt><dd>${tag(group(m))}</dd></div>
        <div><dt>建議行動</dt><dd>${advice(m)}</dd></div>
      </dl>
      ${button}
    </section>`;
}

const sinceLast = m => m.days === null ? '未購買' : m.days === 0 ? '今天' : m.days + ' 天';

function listMembers() {
  const found = members.filter(m =>
    (filter === -1 || group(m) === filter) && m.id.toLowerCase().includes(query));
  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  page = Math.min(page, pages - 1);

  $('records').innerHTML = found.length ? table(
    ['會員編號', '分群結果', '會員等級', '可用點數', '線上瀏覽', '購物車', '網購／門市訂單', '距上次購買', '建議行動'],
    found.slice(page * pageSize, (page + 1) * pageSize).map(m => [
      `<button class="link" aria-label="查看會員 ${m.id}" ${on('click', 'openWallet', members.indexOf(m))}>${m.id}</button>`,
      tag(group(m)), tiers[tierIndex(m)].name, fmt(m.wallet.points), m.views + ' 次', m.cart ? '有' : '無',
      m.web + ' ／ ' + m.store, sinceLast(m), advice(m)
    ]), [3, 4, 6])
    : '<p class="empty">找不到符合條件的會員</p>';

  $('pager').innerHTML = `
    <span>共 ${fmt(found.length)} 人</span>
    <div class="row">
      <button class="btn" ${on('click', 'turnPage', -1)} ${page === 0 ? 'disabled' : ''}>上一頁</button>
      <span>${page + 1} / ${pages}</span>
      <button class="btn" ${on('click', 'turnPage', 1)} ${page === pages - 1 ? 'disabled' : ''}>下一頁</button>
    </div>`;
}

function search(text) {
  query = text.trim().toLowerCase();
  page = 0;
  listMembers();
}

function turnPage(step) {
  page += step;
  listMembers();
}

function clearFilter() {
  filter = -1;
  query = '';
  page = 0;
}

// 從其他頁進入時換頁並回到頂端，頁內篩選則保留捲動位置。
function viewGroup(i) {
  clearFilter();
  filter = i;
  if (tab === 1) render();
  else go(1);
}

function purchase() {
  const m = members[0];
  if (m.wallet.history.at(-1)?.quick) undoLoyalty(m);
  else placeOrder(m, {channel: 'store', amount: 3000, quick: true, product: 0});
  render();
  toast(`M0001 目前為${g[group(m)].n}，${tiers[tierIndex(m)].name}`);
}
