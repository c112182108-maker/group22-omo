// 固定種子，讓上台示範與自動測試可以重現。
function seed() {
  let x = 9031;
  const rand = n => (x = x * 16807 % 2147483647) % n;
  members = Array.from({length: 1000}, (_, i) => {
    const days = rand(10) < 3 ? null : 1 + rand(340);
    const orders = days === null ? 0 : 1 + rand(5);
    const store = rand(orders + 1);
    return {
      id: 'M' + String(i + 1).padStart(4, '0'),
      views: rand(8), cart: rand(10) < 2,
      web: orders - store, store, days
    };
  });
  members[0] = {id: 'M0001', views: 8, cart: true, web: 0, store: 0, days: null};
  base = g.map(z => [z.lift, z.profit]);
}

// 回傳 config.js 的客群索引。先處理購後需求，避免再次推送同類邀請。
function group(m) {
  if (m.days !== null && m.days <= 30) return 3;
  if (m.days > 180) return 2;
  if (m.web + m.store >= 3) return 1;
  if (m.views >= 5 || m.cart) return 0;
  return 4;
}

function counts() {
  const totals = g.map(() => 0);
  members.forEach(m => totals[group(m)]++);
  return totals;
}
