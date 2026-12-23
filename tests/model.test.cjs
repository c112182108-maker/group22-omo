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
test('離線入口所有本機資源都存在，腳本合併後無名稱衝突', () => {
  const html = read('index.html');
  const files = [...html.matchAll(/(?:src|href)="(src\/[^"]+)"/g)].map(m=>m[1]);
  assert(files.includes('src/start.js'));
  files.forEach(f=>assert(read(f).length>0));
  new vm.Script(files.filter(f=>f.endsWith('.js')).map(read).join('\n'));
});
