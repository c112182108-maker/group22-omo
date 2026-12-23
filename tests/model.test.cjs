const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
function model() {
  const ctx = vm.createContext({});
  for (const file of ['config','segments','allocation']) {
    vm.runInContext(read('src/' + file + '.js'), ctx);
  }
  return vm.runInContext('seed(); ({members, group, counts, g, allocate, suggest, unit})', ctx);
}
test('跨通路交易優先於線上興趣，分群邊界互斥', () => {
  const {members, group, counts} = model();
  const m = members[0];
  assert.equal(group(m), 0);
  Object.assign(m, {store: 1, days: 0, cart:false});
  assert.equal(group(m), 3);
  assert.equal(group({...m, days:30}), 3);
  assert.equal(group({...m, days:31, web:2}), 1);
  assert.equal(group({...m, days:181, web:2}), 2);
  assert.equal(group({...m, days:180, views:0}), 4);
  assert.equal(counts().reduce((a,b)=>a+b),1000);
});
test('門市交易前後共 1,146 個方案均符合預算及群體上限', () => {
  const {allocate, members, unit} = model();
  for (const purchased of [false,true]) {
    if (purchased) Object.assign(members[0], {store:1,days:0,cart:false});
    for (let budget = 10000; budget <= 200000; budget += 1000) {
      const results = [0,1,2].map(p => allocate(p, budget));
      for (const a of results) {
        assert.equal(a.n.reduce((s,v)=>s+v*unit,0),budget);
        assert(a.n.every((v,i)=>v>=0 && v<=a.cap[i]));
        assert(a.net<=results[0].net+1e-6);
        assert(Number.isFinite(a.roi));
      }
    }
  }
});
test('建議預算依試算金額計算，無收益時不投放', () => {
  const {suggest, allocate, g} = model();
  const best = suggest();
  assert(best.amount>0 && best.amount<=100000);
  assert.equal(best.net,allocate(0,best.amount).net);
  for (let a=10000;a<=100000;a+=1000) assert(best.net>=allocate(0,a).net);
  g.forEach(z => z.lift=0);
  assert.equal(suggest().amount,0);
  assert.throws(()=>allocate(0,200200));
});
test('邊際毛利同為 203 元時，最後一人依客群順序分配', () => {
  const {g, allocate} = model();
  Object.assign(g[0], {lift:10, profit:2030});
  Object.assign(g[1], {lift:14, profit:1450});
  Object.assign(g[3], {lift:40, profit:1450});
  assert.deepEqual([...allocate(0, 10000).n], [1,0,0,49,0]);
});
test('一萬元方案恰好損益兩平時，建議不投放', () => {
  const {g, allocate, suggest} = model();
  g.forEach(z => z.lift = 0);
  Object.assign(g[0], {lift:4, profit:2599});
  Object.assign(g[3], {lift:9, profit:3315});
  // 高意願客 1 人貢獻 103.96 元，近期購買客 49 人合計 9,896.04 元。
  assert.equal(suggest().amount, 0);
  assert.equal(allocate(0, 10000).net, 0);
  g[0].profit++;
  assert.equal(suggest().amount, 10000); // 多 0.04 元仍有正收益
});
test('離線入口所有本機資源都存在，腳本合併後無名稱衝突', () => {
  const html = read('index.html');
  const files = [...html.matchAll(/(?:src|href)="(src\/[^"]+)"/g)].map(m=>m[1]);
  assert(files.includes('src/start.js'));
  files.forEach(f=>assert(read(f).length>0));
  new vm.Script(files.filter(f=>f.endsWith('.js')).map(read).join('\n'));
});
test('畫面標記的互動都有對應處理，且不使用行內事件', () => {
  const html = read('index.html');
  const files = [...html.matchAll(/src="(src\/[^"]+)"/g)].map(m => m[1]);
  const code = files.map(read).join('\n');
  const table = read('src/start.js').match(/const actions = \{([\s\S]*?)\n\};/)[1];
  const used = [...code.matchAll(/on\('(?:click|input|change|submit)', '(\w+)'/g), ...html.matchAll(/data-click="(\w+)"/g)].map(m => m[1]);
  assert(used.length > 15);
  used.forEach(name => assert.match(table, new RegExp('\\b' + name + '\\b'), name));
  assert.doesNotMatch(code + html, /\son(?:click|input|change|submit)=/);
});
