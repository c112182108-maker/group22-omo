// 選用的會員中心離線驗收，先執行 npm run build。
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH, headless: true});
  try {
    const p = await browser.newPage({offline: true, viewport: {width: 1280, height: 850}});
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const click = name => p.getByRole('button', {name, exact: true}).click();
    const nav = name => p.locator('nav').getByRole('button', {name, exact: true}).click();
    const wallet = () => Promise.all(['#walletPoints', '#walletTier', '#walletSpend'].map(
      async id => (await p.innerText(id)).replace(/[\s,]/g, '')
    ));
    async function checkWallet(points, tier, spend) {
      assert.equal(await p.inputValue('#walletMember'), 'M0001');
      const [balance, level, total] = await wallet();
      assert.match(balance, new RegExp('^' + points + '(?:點)?$'));
      assert.equal(level, tier);
      assert.match(total, new RegExp('^(?:NT)?[$＄]?' + spend + '(?:元)?$'));
    }
    async function switchMember(id) {
      await p.fill('#walletMember', id);
      await click('切換會員');
      assert.equal(await p.inputValue('#walletMember'), id);
    }
    async function checkout(channel, amount, coupon, points) {
      await p.selectOption('#orderChannel', channel);
      await p.fill('#orderAmount', String(amount));
      await p.selectOption('#orderCoupon', coupon);
      if (points) await p.fill('#orderPoints', String(points));
      await p.click('#submitOrder');
      await click('確認結帳');
    }
    await p.goto(pathToFileURL(process.argv[2] || 'dist/index.html').href);
    await nav('會員中心');
    await checkWallet(100, '新星會員', 0);
    await switchMember('M0002');
    const secondMember = await wallet();
    await switchMember('M0001');

    await p.click('#redeem0');
    await click('確認兌換');
    await checkWallet(50, '新星會員', 0);
    const available = p.locator('#orderCoupon option:not([value=""]):enabled');
    assert.equal(await available.count(), 1);
    const coupon = await p.locator('#orderCoupon option').nth(1).getAttribute('value');
    assert.ok(coupon);
    await checkout('store', 3050, coupon, 0);
    await checkWallet(80, '銀卡會員', 3000);
    assert.equal(await available.count(), 0);
    await checkout('web', 1000, '', 50);
    await checkWallet(48, '銀卡會員', 3950);
    await p.click('#walletUndo');
    await checkWallet(80, '銀卡會員', 3000);
    assert.equal(await available.count(), 0);
    await switchMember('M0002');
    assert.deepEqual(await wallet(), secondMember);
    await switchMember('M0001');
    await checkWallet(80, '銀卡會員', 3000);

    for (const width of [320, 360, 375, 390, 561, 768, 781, 1024, 1280]) {
      await p.setViewportSize({width, height: 850});
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        '會員中心超出螢幕寬度 ' + width);
    }
    await click('重設示範');
    await click('確認重設');
    await nav('會員中心');
    await checkWallet(100, '新星會員', 0);
    await nav('顧客分群');
    await click('登錄門市購買');
    await nav('會員中心');
    await checkWallet(130, '銀卡會員', 3000);
    await nav('顧客分群');
    await click('復原門市交易');
    await nav('會員中心');
    await checkWallet(100, '新星會員', 0);
    await click('體驗 M0002 保級');
    const checkRenewal = async (tier, spend, segment) => {
      const [, level, total] = await wallet();
      assert.equal(level, tier);
      assert.equal(total, 'NT$' + spend);
      assert.match(await p.innerText('#walletFacts'), segment);
    };
    const settle = async () => {
      await click('模擬年度結算');
      await click('確認結算');
    };
    await checkRenewal('金卡會員', 8000, /沉睡舊客/);
    await settle();
    await checkRenewal('銀卡會員', 0, /沉睡舊客/);
    await p.click('#walletUndo');
    await checkout('store', 2000, '', 0);
    await checkRenewal('金卡會員', 10000, /近期購買客/);
    await settle();
    await checkRenewal('金卡會員', 0, /近期購買客/);
    for (const [alias, id] of [['#member', 'M0001'], ['#renewal', 'M0002'], ['#m0500', 'M0500']]) {
      await p.evaluate(h => { location.hash = h; }, alias);
      await p.waitForFunction(id => document.getElementById('walletMember')?.value === id, id);
    }
    await nav('預算分配');
    const matrix = p.locator('section').filter({hasText:'會員等級 × 行為客群'});
    const totals = await matrix.locator('tbody tr td:last-child').allTextContents();
    assert.equal(totals.reduce((sum,n)=>sum+Number(n.replace(/,/g,'')),0),1000);
    assert.deepEqual(errors, []);
    console.log('PASS: coupon, store and web checkout, undo, separate accounts, 9 widths, reset, quick purchase and restore, annual retention, tier totals');
  } finally {
    await browser.close();
  }
})();
