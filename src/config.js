// lift：首位顧客的成交增幅（百分點）。profit：單筆毛利。
const g = [
  {n: '高意願客', c: '#2456ee', rule: '近 30 天瀏覽 ≥ 5 次或有加購物車', act: '推送門市試穿邀請', why: '把線上興趣轉成到店體驗', lift: 19, profit: 1650},
  {n: '忠誠回購客', c: '#0c9a86', rule: '近一年下單 ≥ 3 次', act: '邀請新品優先試穿', why: '讓回購客提前體驗新款', lift: 14, profit: 1850},
  {n: '沉睡舊客', c: '#a855d6', rule: '有消費紀錄且距上次購買超過 180 天', act: '發送限期回店券', why: '吸引久未購買的會員回店', lift: 10, profit: 1550},
  {n: '近期購買客', c: '#d17f00', rule: '近 30 天內曾購買', act: '提供保養與配件優惠', why: '停止同款促銷，改推互補商品', lift: 13, profit: 1050},
  {n: '一般瀏覽客', c: '#d63c5e', rule: '其餘會員', act: '推送運動選品指南', why: '先了解偏好，降低打擾', lift: 7, profit: 1550}
];

// 索引對應 allocate(p)。
const plans = [
  ['收益優先', '優先分配給預估新增毛利較高的客群。'],
  ['均衡覆蓋', '各群先觸及相同比例，再追求收益。'],
  ['平均分配', '各群平分預算，額滿後再分配。']
];

// routes 為網址 # 後的名稱。會員中心使用會員編號，例如 #M0002。
const titles = ['預算分配', '顧客分群', '方案比較', '流程與原理', '會員中心'];
const routes = ['budget', 'segments', 'compare', 'guide', 'wallet'];
const navOrder = [0, 1, 4, 2, 3];
const limits = {min: 10000, max: 200000, step: 1000, initial: 100000};

let budget = limits.initial, plan = 0, tab = 0;
let filter = -1, query = '', page = 0;
let members = [], walletIndex = 0;
let base = [];
