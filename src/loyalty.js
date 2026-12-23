const tiers = [
  {name: '新星會員', min: 0, multiplier: 1},
  {name: '銀卡會員', min: 3000, multiplier: 2},
  {name: '金卡會員', min: 10000, multiplier: 3},
  {name: '黑鑽會員', min: 30000, multiplier: 5}
];

const rewards = [
  {name: '50 元折價券', cost: 50, discount: 50, min: 500, tier: 0},
  {name: '120 元折價券', cost: 100, discount: 120, min: 1000, tier: 0},
  {name: '200 元折價券', cost: 150, discount: 200, min: 1500, tier: 2},
  {name: '350 元折價券', cost: 200, discount: 350, min: 2500, tier: 3}
];

// 品項只影響個別會員的後續建議，不影響分群、點數與預算。
const products = [
  {name: '跑鞋', next: '停止跑鞋促銷，改推保養與配件'},
  {name: '運動服飾', next: '停止同款服飾促銷，改推搭配商品'},
  {name: '運動配件', next: '停止同款配件促銷，改推選品指南'}
];

// 期初歷史消費的假設單價。每 10 位會員有 1 位偏好高單價商品，每筆以 3 倍計。
const pastSpend = {web: 1200, store: 2400, premiumEvery: 10, premiumRate: 3};

let nextCouponNumber = 1;
function resetLoyalty() {
  nextCouponNumber = 1;
  members.forEach((m, i) => {
    // 註冊送 100 點，歷史消費每滿 100 元加 1 點。M0002 是續會示範，上期金卡，本期網購一筆 8,000 元。
    const renewalDemo = m.id === 'M0002';
    const spend = renewalDemo ? 8000 : (m.web * pastSpend.web + m.store * pastSpend.store)
      * ((i + 1) % pastSpend.premiumEvery === 0 ? pastSpend.premiumRate : 1);
    m.wallet = {
      year: 1, carriedTier: renewalDemo ? 2 : 0, spend,
      points: 100 + Math.floor(spend / 100), coupons: [], history: []
    };
  });
}

function memberWallet(m) {
  if (!m || !m.wallet) throw new Error('請選擇有效的會員。');
  return m.wallet;
}

function qualifiedTier(spend) {
  let i = 0;
  while (i + 1 < tiers.length && spend >= tiers[i + 1].min) i++;
  return i;
}

function tierIndex(m) {
  const {spend, carriedTier} = memberWallet(m);
  return Math.max(carriedTier, qualifiedTier(spend));
}

// 僅結算會員資格，不推進顧客分群的日期或改動訂單、點數與已兌換的券。
function closeMemberYear(m) {
  const w = memberWallet(m);
  const {year, spend, carriedTier} = w;
  const oldTier = tierIndex(m);
  const newTier = qualifiedTier(spend);
  const entry = {
    kind: 'renewal', channel: 'all',
    label: '第 ' + year + ' 年結算・' + tiers[oldTier].name + ' → ' + tiers[newTier].name,
    delta: 0, paid: 0, year, spend, carriedTier, oldTier, newTier
  };
  w.history.push(entry);
  w.carriedTier = newTier;
  w.spend = 0;
  w.year++;
  return entry;
}

function redeemReward(m, index) {
  const w = memberWallet(m);
  if (!Number.isInteger(index) || !rewards[index]) throw new Error('請選擇有效的折價券。');
  const reward = rewards[index];
  if (tierIndex(m) < reward.tier) throw new Error('需達' + tiers[reward.tier].name + '才能兌換此券。');
  if (w.points < reward.cost) throw new Error('可用點數不足，無法兌換此券。');
  const coupon = {id: m.id + '-' + nextCouponNumber++, reward: index, used: false};
  w.points -= reward.cost;
  w.coupons.push(coupon);
  w.history.push({
    kind: 'redeem', channel: 'all', label: '兌換 ' + reward.name + '（網購與門市通用）',
    delta: -reward.cost, paid: 0, couponId: coupon.id
  });
  return coupon;
}

// 僅試算，不扣點也不核銷。升級後的倍率從下一筆交易生效。
function quoteOrder(m, options) {
  const w = memberWallet(m);
  const {channel, amount, couponId = '', points = 0} = options || {};
  if (channel !== 'web' && channel !== 'store') throw new Error('請選擇網購或門市。');
  if (!Number.isInteger(amount) || amount < 1 || amount > 100000) {
    throw new Error('消費金額須為 1 至 100,000 元的整數。');
  }
  if (!Number.isInteger(points) || points < 0) throw new Error('折抵點數須為非負整數。');
  if (couponId !== '' && points) throw new Error('折價券和點數折抵只能擇一使用。');
  if (points > w.points) throw new Error('可用點數不足。');
  if (points > Math.floor(amount / 5)) throw new Error('點數最多可折抵消費金額的 20%。');

  let discount = points;
  if (couponId !== '') {
    const coupon = w.coupons.find(c => c.id === couponId);
    if (!coupon) throw new Error('找不到此會員的折價券。');
    if (coupon.used) throw new Error('此折價券已使用。');
    const reward = rewards[coupon.reward];
    if (amount < reward.min) throw new Error('消費滿 ' + reward.min + ' 元才能使用此券。');
    discount = reward.discount;
  }
  const paid = amount - discount;
  const earned = Math.floor(paid / 100) * tiers[tierIndex(m)].multiplier;
  return {paid, discount, earned};
}

function placeOrder(m, options) {
  const quote = quoteOrder(m, options);
  const {channel, amount, couponId = '', points = 0, quick = false, product} = options;
  if (product !== undefined && !products[product]) throw new Error('請選擇有效的品項。');
  const w = m.wallet;
  let detail = points ? '折抵 ' + points + ' 點' : '未折抵';
  if (couponId) {
    const coupon = w.coupons.find(c => c.id === couponId);
    detail = '使用 ' + rewards[coupon.reward].name;
    coupon.used = true;
  }
  const delta = quote.earned - points;
  w.history.push({
    kind: 'order', channel, label: (channel === 'web' ? '網購' : '門市') + '消費・' + (products[product] ? products[product].name + '・' : '') + detail,
    ...quote, delta, amount, couponId, points, quick, product,
    previousDays: m.days, previousCart: m.cart
  });
  m[channel]++;
  m.days = 0;
  m.cart = false;
  w.spend += quote.paid;
  w.points += delta;
  return quote;
}

// 僅允許倒序復原，避免保留已失去點數或等級資格的後續交易。
function undoLoyalty(m) {
  const w = memberWallet(m);
  const entry = w.history.pop();
  if (!entry) throw new Error('目前沒有可復原的紀錄。');
  w.points -= entry.delta;
  if (entry.kind === 'redeem') {
    w.coupons.pop();
  } else if (entry.kind === 'renewal') {
    w.year = entry.year;
    w.spend = entry.spend;
    w.carriedTier = entry.carriedTier;
  } else {
    if (entry.couponId) w.coupons.find(c => c.id === entry.couponId).used = false;
    w.spend -= entry.paid;
    m[entry.channel]--;
    m.days = entry.previousDays;
    m.cart = entry.previousCart;
  }
  return entry;
}

// 最近一筆消費若有品項，改用購後建議，避免再推同款商品。
function advice(m) {
  const order = memberWallet(m).history.findLast(e => e.kind === 'order');
  const product = order && products[order.product];
  return product ? product.next : g[group(m)].act;
}
