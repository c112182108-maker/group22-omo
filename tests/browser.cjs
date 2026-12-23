// 選用的離線操作驗收，見 REVIEW.md。
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1280,height:850}});
    p.setDefaultTimeout(8000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const click=name=>p.getByRole('button',{name,exact:true}).click();
    const state=()=>p.evaluate(()=>[budget,plan,counts(),suggest().amount,Math.round(suggest().net)]);
    const reset=async()=>{
      await click('重設示範');
      await click('確認重設');
    };
    await p.goto(require('node:url').pathToFileURL(process.argv[2]||'dist/index.html').href);

    const initial=[100000,0,[215,194,327,52,212],35000,8259];
    assert.deepEqual(await state(),initial);

    await p.locator('#slider').press('End');
    assert.equal(await p.innerText('#amount'),'200,000');
    await p.locator('#slider').press('Home');
    assert.equal(await p.innerText('#amount'),'10,000');
    await click('還原');
    await click('顧客分群');
    await click('下一頁');
    await p.fill('#search','m0002');
    assert.equal(await p.locator('#records tbody tr').count(),1);
    assert.match(await p.textContent('#records'),/M0002.*沉睡舊客/);
    assert.match(await p.innerText('#pager'),/1 \/ 1/);
    assert(await p.getByText('下一頁').isDisabled());
    await p.fill('#search','M9999');
    assert.match(await p.textContent('#records'),/找不到/);
    await p.fill('#search','');
    assert.match(await p.innerText('#pager'),/1,000/);

    await p.fill('#search','M0001');
    assert.match(await p.textContent('#records'),/M0001.*高意願客/);
    await click('登錄門市購買');
    assert.deepEqual(await state(),[100000,0,[214,194,327,53,212],35000,8230]);
    assert.match(await p.textContent('#records'),/M0001.*近期購買客.*保養與配件/);
    await click('方案比較');
    await click('套用建議預算');
    assert.equal((await state())[0],35000);

    const [d]=await Promise.all([p.waitForEvent('download'),click('匯出 CSV')]);
    const rows=fs.readFileSync(await d.path(),'utf8').trim().split('\r\n').slice(1).map(s=>s.split(','));
    assert.equal(rows.length,15);
    assert(rows.every(row=>row.length===16));
    for(let i=0;i<15;i+=5)assert.equal(rows.slice(i,i+5).reduce((a,row)=>a+Number(row[7]),0),35000);
    await click('顧客分群');
    await click('復原門市交易');
    await click('預算分配');
    await click('還原');
    assert.deepEqual(await state(),initial);

    for(const [i,lift,profit] of [[0,4,2599],[1,0],[2,0],[3,9,3315],[4,0]]){
      await click('調整假設');
      if(i)await p.selectOption('dialog select',String(i));
      await p.fill('#lift',String(lift));
      if(profit)await p.fill('#profit',String(profit));
      await click('套用並重算');
    }
    await click('方案比較');
    assert.match(await p.innerText('.none'),/暫緩投放/);
    await reset();
    assert.deepEqual(await state(),initial);

    // 明細進會員卡再返回，保留篩選與頁數。上一頁不離開網站。
    await click('顧客分群');
    await p.selectOption('#groupFilter','2');
    await click('下一頁');
    await p.locator('#records .link').first().click();
    const opened=await p.evaluate(()=>[location.hash.slice(1),members[walletIndex].id]);
    assert.equal(opened[0],opened[1]);
    await p.goBack();
    assert.deepEqual(await p.evaluate(()=>[tab,filter,page]),[1,2,1]);
    await click('預算分配');
    assert.equal(await p.locator('nav [aria-current]').innerText(),'預算分配');

    // 切換客群保留未套用的假設，關閉則不套用。
    await click('調整假設');
    await p.fill('#lift','25');
    await p.selectOption('#editGroup','1');
    await p.fill('#lift','');
    await p.selectOption('#editGroup','2');
    assert.equal(await p.inputValue('#editGroup'),'1');
    await p.fill('#lift','16');
    await p.selectOption('#editGroup','0');
    assert.equal(await p.inputValue('#lift'),'25');
    await click('關閉');
    assert.deepEqual(await p.evaluate(()=>[g[0].lift,g[1].lift]),[19,14]);
    await click('調整假設');
    await p.fill('#lift','25');
    await p.selectOption('#editGroup','1');
    await p.fill('#lift','16');
    await click('套用並重算');
    assert.deepEqual(await p.evaluate(()=>[g[0].lift,g[1].lift]),[25,16]);
    await reset();
    assert.match(await p.innerText('#figures'),/預估虧損/);
    await click('預估虧損，查看建議預算');
    await click('套用建議預算');
    assert.doesNotMatch(await p.innerText('#figures'),/預估虧損/);
    assert.equal(await p.locator('details[open]').count(),0);

    for(const width of [320,360,375,390,561,768,781,1024,1280]){
      await p.setViewportSize({width,height:850});
      const bad=await p.evaluate(()=>titles.filter((v,i)=>{go(i);return document.documentElement.scrollWidth>innerWidth}));
      assert.deepEqual(bad,[],String(width));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: slider, paging, search, clear, purchase, suggestion, CSV totals, restore, zero net, reset, back navigation, drafts, 9 widths × 5 tabs');
  } finally {
    await browser.close();
  }
})()
