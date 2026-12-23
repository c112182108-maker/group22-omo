// 每位會員共用一個跨通路帳戶。示範僅保留本次頁面的資料。
let walletIndex = 0;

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
    return;
  }
  openWallet(i);
}

function tierBadge(i) {
  return `<svg class="badge-art" viewBox="0 0 100 104" fill="none" aria-hidden="true">
    <path d="M50 4 92 26V58Q92 80 50 100Q8 80 8 58V26Z" stroke="currentColor" stroke-width="3"/>
    <path d="M50 12 84 30V58Q84 76 50 92Q16 76 16 58V30Z" fill="currentColor" opacity=".14"/>
    <path d="M25 43 37 29H63L75 43 50 71Z M25 43H75 M37 29 50 71 63 29 M39 43 50 29 61 43"
      stroke="currentColor" stroke-linejoin="round" stroke-width="2.5"/>
    ${tiers.slice(0,i+1).map((_,n)=>`<circle cx="${50+7*(n-i/2)}" cy="79" r="2" fill="currentColor"/>`).join('')}
  </svg>`;
}

function memberCard(m) {
  const w = m.wallet, i = tierIndex(m), tier = tiers[i], next = tiers[i+1];
  const goal = w.spend < tier.min ? tier : next;
  const focus = goal === tier ? '保級' : '升級';
  const progress = goal ? w.spend / goal.min * 100 : 100;
  return `<section class="member-card level-${i}">
    ${tierBadge(i)}
    <div class="member-id">OMO CLUB　/　${m.id}</div>
    <h2 id="walletTier">${tier.name}</h2>
    <div class="earn-rate">實付每滿 NT$100 回饋 ${tier.multiplier} 點</div>
    <div class="balances">
      <div>可用點數<b id="walletPoints">${fmt(w.points)}</b></div>
      <div>第 ${w.year} 年累計實付<b id="walletSpend">NT${cash(w.spend)}</b></div>
    </div>
    <div class="tier-meter"><div style="width:${progress}%"></div></div>
    <div class="card-goal">${goal ? `${focus}還差 <b>NT${cash(goal.min-w.spend)}</b> ・ ${goal.name}` : '已達黑鑽會員保級門檻'}</div>
  </section>`;
}

function tierPanel(m) {
  const w=m.wallet, current=tierIndex(m), projected=qualifiedTier(w.spend);
  const examples = tiers.map((_,i) => members.findIndex(x=>tierIndex(x)===i));
  return `<section class="panel annual">
    <div class="pair flex"><h2>升級與年度保級</h2><button class="link" onclick="openWallet(1)">體驗 M0002 保級</button></div>
    <div class="tier-grid">${tiers.map((t,i)=>`<div class="tier-step level-${i} ${current===i?'current':''}">
      <b>${t.name}</b><span>${t.min?'滿 '+fmt(t.min)+' 元':'加入即享'}</span>
      <small>${t.multiplier} 倍點數</small>
      ${examples[i]!==-1?`<button class="link" onclick="openWallet(${examples[i]})">查看 ${members[examples[i]].id}</button>`:''}
    </div>`).join('')}</div>
    <div class="pair flex">
      <div><small>按目前實付，下一年度將${current===projected?'維持':'降為'}</small>
        <h3 class="${current===projected?'green':'warn'}">${tiers[projected].name}</h3></div>
      <button class="btn" onclick="askRenewal()">模擬年度結算</button>
    </div>
    <p class="mut tiny">達標立即升級。年度結算後，等級依本年實付決定，消費額歸零，點數和券保留。</p>
  </section>`;
}

function rewardPanel(m) {
  const w=m.wallet, i=tierIndex(m);
  return `<section class="panel rewards-panel">
    <div class="pair flex"><h2>點數兌換</h2><small>網購、門市通用</small></div>
    <div class="tickets">${rewards.map((r,k)=>{
      const locked=i<r.tier, short=w.points<r.cost;
      const status=locked?tiers[r.tier].name+'以上':short?'還差 '+(r.cost-w.points)+' 點':r.cost+' 點兌換';
      return `<article class="ticket level-${r.tier}">
        <span>${r.tier?tiers[r.tier].name+'以上':'全會員'} ・ ${r.cost} 點</span>
        <b>NT${cash(r.discount)} <small>折價券</small></b>
        <small>消費滿 NT${cash(r.min)} 可用</small>
        <button class="btn" id="redeem${k}" onclick="askReward(${k})" ${locked||short?'disabled':''}>${status}</button>
      </article>`;
    }).join('')}</div>
    <div class="pair"><h3>我的優惠券</h3><small>${w.coupons.filter(c=>!c.used).length} 張可用</small></div>
    <div class="coupon-list">${w.coupons.length ? w.coupons.slice().reverse().map(c=>`<div class="pair">
      <div>${rewards[c.reward].name}<small>　${c.id}</small></div>
      ${c.used?'<small>已核銷</small>':`<button class="link" onclick="useCoupon('${c.id}')">帶入結帳</button>`}
    </div>`).join(''):'<small>還沒有優惠券。可先用 50 點兌換一張折價券。</small>'}</div>
  </section>`;
}

function orderPanel(m) {
  const available=m.wallet.coupons.filter(c=>!c.used);
  return `<section class="panel">
    <div class="pair flex"><h2>跨通路結帳</h2><span class="tag">${m.id}</span></div>
    <form id="orderForm" oninput="previewOrder()" onsubmit="event.preventDefault();askOrder()">
      <div class="order-fields">
        <label>消費通路<select id="orderChannel"><option value="store">實體門市</option><option value="web">網路商店</option></select></label>
        <label>消費金額（NT$）<input class="field" id="orderAmount" type="number" min="1" max="100000" required value="${m.id==='M0002'&&m.wallet.spend===8000?2000:3050}"></label>
        <label>使用優惠券<select id="orderCoupon" onchange="previewOrder()">
          <option value="">不使用優惠券</option>
          ${available.map(c=>`<option value="${c.id}">${rewards[c.reward].name} · ${c.id}</option>`).join('')}
        </select></label>
        <label>折抵點數<input class="field" id="orderPoints" type="number" min="0" value="0" required></label>
      </div>
      <small>1 點折 NT$1，最多折抵 20%。點數與優惠券擇一使用。</small>
      <div id="orderPreview" aria-live="polite"></div>
      <button id="submitOrder" class="btn primary">${ic('bag')}模擬結帳</button>
    </form>
  </section>`;
}

function walletPage() {
  const m=members[walletIndex], w=m.wallet, segment=g[group(m)];
  const last=w.history.at(-1);
  return head('會員中心','網購與門市共用一張會員卡。註冊送 100 點，重新整理會重設。',`
    <form class="row" onsubmit="event.preventDefault();switchWallet()">
      <input class="field" id="walletMember" aria-label="會員編號" value="${m.id}" oninput="this.setCustomValidity('')" maxlength="5" required>
      <button class="btn">切換會員</button>
    </form>`)+`<div class="stack wallet">
    <div class="wallet-grid">${memberCard(m)}${tierPanel(m)}</div>
    <section class="call pair flex">
      <div><h3>${m.id}　${tag(group(m))}　${segment.act}</h3>
        <p>${m.days===null?'尚未購買':m.days===0?'今天已購買':'距上次購買 '+m.days+' 天'} ・ 網購 ${m.web} 筆，門市 ${m.store} 筆。${tierIndex(m)>qualifiedTier(w.spend)?'尚未保級，可提醒本年度還差 NT'+cash(tiers[tierIndex(m)].min-w.spend)+'。':segment.why+'。'}</p>
      </div>
      <button class="link" onclick="go(0)">查看分群預算 →</button>
    </section>
    <div class="wallet-grid">${rewardPanel(m)}${orderPanel(m)}</div>
    <section class="panel">
      <div class="pair flex"><h2>點數與交易紀錄</h2><button class="btn" id="walletUndo" onclick="undoWalletAction()" ${last?'':'disabled'}>${ic('reset')}復原上一步</button></div>
      <div class="ledger">${w.history.slice().reverse().map(e=>`<div class="pair">
        <div>${e.label}${e.kind==='order'?`<small>實付 NT${cash(e.paid)} ・ 獲得 ${e.earned} 點</small>`:''}</div>
        <b class="${e.delta>0?'green':''}">${e.delta>0?'+':''}${fmt(e.delta)} 點</b>
      </div>`).join('')}</div>
      <small>期初點數含註冊禮和模擬歷史消費回饋。這裡只列出本次示範操作，折扣成本另計，未納入行銷預算試算。</small>
    </section>
  </div>`;
}

function orderInput() {
  return {
    amount:$('orderAmount').valueAsNumber, channel:$('orderChannel').value,
    points:$('orderPoints').valueAsNumber, couponId:$('orderCoupon').value
  };
}

function previewOrder() {
  const m=members[walletIndex], box=$('orderPreview');
  const points=$('orderPoints');
  points.disabled=!!$('orderCoupon').value;
  if(points.disabled) points.value=0;
  try {
    const {paid,discount,earned}=quoteOrder(m,orderInput());
    const level=Math.max(tierIndex(m),qualifiedTier(m.wallet.spend+paid));
    box.innerHTML=`<div class="pair">折抵 <b>NT${cash(discount)}</b></div>
      <div class="pair">實付 <strong>NT${cash(paid)}</strong></div>
      <div class="pair">本次回饋 <b class="green">+${fmt(earned)} 點</b></div>
      <small>結帳後為${tiers[level].name}，享下次 ${tiers[level].multiplier} 倍回饋。</small>`;
    $('submitOrder').disabled=false;
  } catch(error) {
    box.textContent=error.message;
    $('submitOrder').disabled=true;
  }
}

function useCoupon(id) {
  $('orderCoupon').value=id;
  previewOrder();
  $('orderCoupon').focus();
  $('orderForm').scrollIntoView({block:'center'});
}

function walletConfirm(title,summary,button,action) {
  dialog(title,`<p>${members[walletIndex].id} ・ ${summary}</p><div class="row end">
    <button class="btn" onclick="closeD()">取消</button>
    <button class="btn primary" id="walletConfirm">${button}</button></div>`);
  $('walletConfirm').onclick=()=>{
    closeD();
    action();
  };
}

function askReward(i) {
  const m=members[walletIndex], r=rewards[i];
  walletConfirm('兌換優惠券',`用 ${r.cost} 點兌換一張${r.name}，兌換後剩餘 ${fmt(m.wallet.points-r.cost)} 點。`,'確認兌換',()=>{
    const coupon=redeemReward(m,i);
    const {amount,channel}=orderInput();
    render();
    $('orderChannel').value=channel;
    if(Number.isFinite(amount)) $('orderAmount').value=amount;
    useCoupon(coupon.id);
    toast('已兌換並帶入結帳，可改選其他優惠');
  });
}

function askOrder() {
  const m=members[walletIndex], order=orderInput(), q=quoteOrder(m,order);
  walletConfirm('確認模擬交易',`${order.channel==='web'?'網購':'門市'}實付 NT${cash(q.paid)}，累積 ${q.earned} 點。此操作不會產生真實付款。`,'確認結帳',()=>{
    placeOrder(m,order);
    go(4);
    toast(`已獲得 ${q.earned} 點 ・ ${tiers[tierIndex(m)].name}`);
  });
}

function askRenewal() {
  const m=members[walletIndex], target=tiers[qualifiedTier(m.wallet.spend)];
  walletConfirm('結算會員年度',`本年實付 NT${cash(m.wallet.spend)}，下年度為${target.name}。只結算等級，保留點數及券，不推移訂單日期。`,'確認結算',()=>{
    closeMemberYear(m);
    go(4);
    toast('新年度開始 ・ '+target.name);
  });
}

function undoWalletAction() {
  undoLoyalty(members[walletIndex]);
  render();
  toast('已復原上一步');
}

// 交叉表使用和分配模型相同的客群索引，每位會員只計一次。
function loyaltyBreakdown() {
  const rows = tiers.map(() => g.map(() => 0));
  for (const m of members) rows[tierIndex(m)][group(m)]++;
  const dormant = rows[2][2] + rows[3][2];
  const headers = ['會員等級', ...g.map(z=>z.n), '合計'];
  const data = rows.map((row, i) => [
    tiers[i].name, ...row.map(fmt), fmt(row.reduce((a,b)=>a+b,0))
  ]);
  return `<section class="panel tablecard">
    <div class="cap"><div class="pair flex"><h2>會員等級 × 行為客群</h2>
      <button class="link" onclick="openWallet(1)">查看 M0002 會員卡</button></div>
      <p class="detail">金卡與黑鑽會員中，有 <b>${fmt(dormant)} 人</b> 已超過 180 天未購買。可先檢視保級差額，再決定是否提醒回店。上方預算仍按行為客群分配。</p></div>
    <div class="scroll">${table(headers,data,[1,2,3,4,5,6])}</div></section>`;
}
