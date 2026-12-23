const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function model() {
  const ctx = vm.createContext({});
  for (const file of ['config', 'segments', 'loyalty']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', file + '.js'), 'utf8'), ctx);
  }
  return vm.runInContext(`
    seed();
    resetLoyalty();
    ({members, group, tiers, qualifiedTier, tierIndex, closeMemberYear, rewards,
      redeemReward, quoteOrder, placeOrder, undoLoyalty, products, advice, g})
  `, ctx);
}

test('期初點數依跨通路訂單估算，四個等級均有會員且重設結果可重現', () => {
  const {members, tierIndex} = model();
  assert.equal(members.length, 1000);
  assert.equal(new Set(members.map(tierIndex)).size, 4);
  assert.equal(members[0].wallet.spend, 0);
  assert.equal(members[0].wallet.points, 100);
  for (const m of members) {
    assert.equal(m.wallet.year, 1);
    assert.equal(m.wallet.carriedTier, m.id === 'M0002' ? 2 : 0);
    assert.equal(m.wallet.spend, m.id === 'M0002' ? 8000
      : (m.web * 1200 + m.store * 2400) * (Number(m.id.slice(1)) % 10 === 0 ? 3 : 1));
    assert.equal(m.wallet.points, 100 + Math.floor(m.wallet.spend / 100));
  }
  assert.equal(JSON.stringify(members), JSON.stringify(model().members));
});

test('期初會員等級由低到高遞減', () => {
  const {members, tiers, tierIndex} = model();
  const n = tiers.map((_, i) => members.filter(m => tierIndex(m) === i).length);
  assert.deepEqual([...n], [465, 434, 97, 4]);
});

test('購後建議依最近一筆消費的品項，兌券與結算不影響，復原後恢復', () => {
  const {members: [m], products, advice, group, g, placeOrder, redeemReward, closeMemberYear, undoLoyalty} = model();
  const before = JSON.stringify(m);
  assert.equal(advice(m), g[group(m)].act);
  placeOrder(m, {channel: 'store', amount: 3000, product: 1});
  redeemReward(m, 0);
  closeMemberYear(m);
  assert.equal(advice(m), products[1].next);
  placeOrder(m, {channel: 'web', amount: 100, product: 2});
  assert.equal(advice(m), products[2].next);
  assert.throws(() => placeOrder(m, {channel: 'web', amount: 100, product: 9}));
  for (let i = 0; i < 4; i++) undoLoyalty(m);
  assert.equal(JSON.stringify(m), before);
});

test('M0002 未續足金卡降為銀卡，既有券與點數保留，分群和購買紀錄不變', () => {
  const {members: [, m], group, qualifiedTier, tierIndex, redeemReward, closeMemberYear,
    quoteOrder, undoLoyalty} = model();
  const w = m.wallet;
  assert.equal(m.id, 'M0002');
  assert.equal(tierIndex(m), 2);
  assert.equal(qualifiedTier(w.spend), 1);
  assert.equal(group(m), 2);
  const coupon = redeemReward(m, 2);
  const before = JSON.stringify(m);
  const entry = closeMemberYear(m);
  assert.equal(entry.kind, 'renewal');
  assert.match(entry.label, /第 1 年.*金卡會員.*銀卡會員/);
  assert.equal(entry.paid, 0);
  assert.equal(entry.delta, 0);
  assert.equal(tierIndex(m), 1);
  assert.equal(w.year, 2);
  assert.equal(w.spend, 0);
  assert.equal(w.points, 30);
  assert.equal(w.coupons.length, 1);
  assert.equal(quoteOrder(m, {channel: 'web', amount: 1500, couponId: coupon.id}).discount, 200);
  assert.equal(group(m), 2);
  assert.equal(m.days, 329);
  assert.equal(m.web, 1);
  assert.equal(m.store, 0);
  assert.equal(undoLoyalty(m), entry);
  assert.equal(JSON.stringify(m), before);
});

test('M0002 補足 2,000 元續金卡，次年零消費回新星，可逐年復原', () => {
  const {members: [, m], tierIndex, placeOrder, closeMemberYear, undoLoyalty} = model();
  const before = JSON.stringify(m);
  const order = placeOrder(m, {channel: 'store', amount: 2000});
  assert.equal(order.earned, 60);
  assert.equal(m.wallet.spend, 10000);
  const qualified = JSON.stringify(m);
  closeMemberYear(m);
  assert.equal(tierIndex(m), 2);
  assert.equal(m.wallet.year, 2);
  assert.equal(m.wallet.spend, 0);
  const renewed = JSON.stringify(m);
  closeMemberYear(m);
  assert.equal(tierIndex(m), 0);
  assert.equal(m.wallet.year, 3);
  assert.equal(m.wallet.points, 240);
  undoLoyalty(m);
  assert.equal(JSON.stringify(m), renewed);
  undoLoyalty(m);
  assert.equal(JSON.stringify(m), qualified);
  undoLoyalty(m);
  assert.equal(JSON.stringify(m), before);
});

test('以實付累計升等，當筆採原倍率，跨通路下一筆才享新倍率', () => {
  const {members: [m], tierIndex, placeOrder} = model();
  for (const [amount, earned, tier] of [
    [2999, 29, 0], [1, 0, 1], [6999, 138, 1], [1, 0, 2],
    [19999, 597, 2], [1, 0, 3], [100000, 5000, 3]
  ]) {
    const channel = amount === 1 ? 'store' : 'web';
    assert.equal(placeOrder(m, {channel, amount}).earned, earned);
    assert.equal(tierIndex(m), tier);
  }
  assert.equal(m.wallet.spend, 130000);
  assert.equal(m.web, 4);
  assert.equal(m.store, 3);
});

test('M0001 門市首單升銀卡，網購可立即使用點數，倒序撤銷還原兩通路', () => {
  const {members: [m], tierIndex, placeOrder, undoLoyalty} = model();
  const before = JSON.stringify(m);
  const first = placeOrder(m, {channel: 'store', amount: 3000, quick: true});
  assert.equal(first.earned, 30);
  assert.equal(tierIndex(m), 1);
  const silver = JSON.stringify(m);
  const second = placeOrder(m, {channel: 'web', amount: 1000, points: 130});
  assert.deepEqual({...second}, {paid: 870, discount: 130, earned: 16});
  assert.equal(m.wallet.points, 16);
  assert.equal(undoLoyalty(m).channel, 'web');
  assert.equal(JSON.stringify(m), silver);
  assert.equal(undoLoyalty(m).channel, 'store');
  assert.equal(JSON.stringify(m), before);
});

test('點數依整數上限折抵，試算不修改會員，M0001 門市購買與復原同步分群', () => {
  const {members: [m], group, tierIndex, quoteOrder, placeOrder, undoLoyalty} = model();
  const before = JSON.stringify(m);
  const options = {channel: 'store', amount: 3000, points: 100, quick: true};
  assert.equal(group(m), 0);
  assert.deepEqual({...quoteOrder(m, options)}, {paid: 2900, discount: 100, earned: 29});
  assert.equal(JSON.stringify(m), before);
  assert.deepEqual({...placeOrder(m, options)}, {paid: 2900, discount: 100, earned: 29});
  assert.equal(tierIndex(m), 0);
  assert.equal(m.wallet.points, 29);
  assert.equal(group(m), 3);
  assert.equal(m.cart, false);
  const entry = undoLoyalty(m);
  assert.equal(entry.quick, true);
  assert.equal(entry.delta, -71);
  assert.match(entry.label, /門市.*100 點/);
  assert.equal(JSON.stringify(m), before);
  assert.equal(quoteOrder(m, {channel: 'web', amount: 499, points: 99}).paid, 400);
});

test('四種券滿額才可折抵，折價後計點，依交易順序復原核銷與兌換', () => {
  const {members: [m], redeemReward, placeOrder, undoLoyalty} = model();
  placeOrder(m, {channel: 'web', amount: 30000});
  for (const [index, cost, discount, min] of [
    [0, 50, 50, 500], [1, 100, 120, 1000], [2, 150, 200, 1500], [3, 200, 350, 2500]
  ]) {
    const before = JSON.stringify(m);
    const coupon = redeemReward(m, index);
    assert.equal(m.wallet.points, 400 - cost);
    const options = {channel: index % 2 ? 'web' : 'store', amount: min, couponId: coupon.id};
    assert.throws(() => placeOrder(m, {...options, amount: min - 1}), /消費滿/);
    const paid = min - discount;
    const earned = Math.floor(paid / 100) * 5;
    assert.deepEqual({...placeOrder(m, options)}, {paid, discount, earned});
    assert.equal(m.wallet.points, 400 - cost + earned);
    assert.equal(m.wallet.spend, 30000 + paid);
    assert.equal(coupon.used, true);
    assert.throws(() => placeOrder(m, options), /已使用/);
    assert.match(undoLoyalty(m).label, /折價券/);
    assert.equal(coupon.used, false);
    assert.equal(undoLoyalty(m).kind, 'redeem');
    assert.equal(JSON.stringify(m), before);
  }
});

test('點數足夠仍須符合等級，券號不重複且不可跨會員或與點數併用', () => {
  const {members: [m, other], redeemReward, placeOrder} = model();
  placeOrder(m, {channel: 'web', amount: 3000});
  placeOrder(m, {channel: 'store', amount: 6000});
  assert.throws(() => redeemReward(m, 2), /金卡會員/);
  placeOrder(m, {channel: 'web', amount: 1000});
  assert.throws(() => redeemReward(m, 3), /黑鑽會員/);
  const a = redeemReward(m, 0);
  const b = redeemReward(m, 0);
  assert.notEqual(a.id, b.id);
  const options = {channel: 'store', amount: 500, couponId: b.id};
  assert.throws(() => placeOrder(other, options), /找不到/);
  assert.throws(() => placeOrder(m, {...options, points: 1}), /擇一/);
  placeOrder(m, options);
  assert.equal(a.used, false);
  assert.equal(b.used, true);
});

test('無效金額、通路、點數、券或復原操作均不改動會員', () => {
  const {members: [m], placeOrder, redeemReward, undoLoyalty} = model();
  const before = JSON.stringify(m);
  const options = {channel: 'web', amount: 499};
  for (const amount of [0, -1, 0.9, 100001, NaN, Infinity, '500']) {
    assert.throws(() => placeOrder(m, {...options, amount}), /消費金額/);
  }
  for (const points of [-1, 0.5, NaN, '1', 100]) {
    assert.throws(() => placeOrder(m, {...options, points}), /點數/);
  }
  assert.throws(() => placeOrder(m, {channel: 'store', amount: 1000, points: 101}), /不足/);
  assert.throws(() => placeOrder(m, {...options, channel: 'other'}), /網購或門市/);
  assert.throws(() => redeemReward(m, 4), /折價券/);
  assert.throws(() => undoLoyalty(m), /沒有可復原/);
  assert.equal(JSON.stringify(m), before);
  redeemReward(m, 1);
  assert.throws(() => redeemReward(m, 0), /不足/);
  assert.equal(m.wallet.points, 0);
  assert.equal(m.wallet.coupons.length, 1);
});
