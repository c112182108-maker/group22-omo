function tag(i){return '<span class="tag2" style="background:'+g[i].c+'13">'+dot(i)+g[i].n+'</span>'}

function dialog(title,body){$('modal').innerHTML='<div class="pair"><h2>'+title+'</h2><button class="close" aria-label="關閉" onclick="closeD()">'+ic('x')+'</button></div><hr>'+body;if(!$('modal').open)$('modal').showModal()}

function closeD(){$('modal').close()}

function toast(t){clearTimeout(timer);$('toast').innerText=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3000)}

function help(){dialog('一分鐘操作示範','<ol><li>到「顧客分群」替 M0001 登錄門市購買，觀察顧客分群和行銷建議如何改變。</li><li>進入「會員中心」查看升級與累點，兌換優惠券後，到網路或門市結帳。每位會員都能復原最近的操作。</li><li>回到「預算分配」，拖曳總額，或切換三種策略觀察圖表。</li><li>點「調整假設」修改任一客群的成交增幅或毛利，再到「方案比較」檢視差異。</li><li>按「匯出 CSV」保存結果。要重演時可點頁尾「重設示範」。</li></ol><p>本機模擬，不會聯絡顧客、發送訊息或產生實際費用。</p><div class="row end"><button class="btn primary" onclick="closeD();go(1)">開始示範</button></div>')}

function resetAsk(){dialog('重設示範？','<p>這會還原所有會員交易、等級、點數、優惠券、預算、策略與試算參數。</p><div class="row end"><button class="btn" onclick="closeD()">取消</button><button class="btn primary" onclick="closeD();g.forEach((z,i)=>[z.lift,z.profit]=base[i]);seed();resetLoyalty();walletIndex=0;budget=100000;plan=0;go(0);toast(\'已恢復初始設定\')">確認重設</button></div>')}

function go(t){tab=t;filter=-1;query='';page=0;render();window.scrollTo(0,0)}

function head(name,sub,actions=''){return '<div class="heading pair"><div><div class="row flex"><h1>'+name+'</h1><span class="tag">模擬資料</span></div><p>'+sub+'</p></div><div class="row">'+actions+'</div></div>'}
const exportBtn='<button class="btn primary" onclick="download()">'+ic('download')+'匯出 CSV</button>';

function render(){$('tabs').innerHTML=[0,1,4,2,3].map(i=>'<button class="'+(tab===i?'on':'')+'" onclick="go('+i+')">'+titles[i]+'</button>').join('');
$('main').innerHTML=[home,customers,compare,principles,walletPage][tab]();if(tab===0)update();if(tab===1)renderMemberList();if(tab===4)previewOrder()}
