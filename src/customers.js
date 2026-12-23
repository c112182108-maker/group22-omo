function viewGroup(i){tab=1;filter=i;page=0;query='';render();window.scrollTo(0,0)}

function customers(){let cap=counts(),m=members[0],last=m.wallet.history.at(-1),b=last?.quick;
return head('顧客分群','同一會員編號串起兩個通路。點選客群篩選明細，點會員編號開啟會員卡。','<button class="btn primary" onclick="go(0)">查看預算分配</button>')+`<div class="stack"><section class="call pair"><div><h3>跨通路示範　M0001 ・ ${g[group(m)].n}</h3><p>${b?'已在門市買了跑鞋，實付 NT$3,000，獲得 '+last.earned+' 點。停止試穿邀請，改推保養與配件。':m.days===0?'今天已有交易，請到會員中心檢視點數或復原最近操作。':'線上看了 8 次跑鞋，已加入購物車。登錄 NT$3,000 的門市購買，觀察等級與分群變化。'}</p></div><div class="row flex"><button class="btn" onclick="openWallet(0)">查看會員卡</button>${m.days===0&&!b?'':`<button class="btn primary" onclick="purchase()">${b?'復原門市交易':'登錄門市購買'}</button>`}</div></section>
<div class="groups">${g.map((z,i)=>'<button class="panel group '+(filter===i?'selected':'')+'" style="--c:'+z.c+'" onclick="viewGroup('+(filter===i?-1:i)+')"><span>'+z.n+'</span><b>'+cap[i]+' 人</b><small>'+z.rule+'</small></button>').join('')}</div>
<section class="panel tablecard"><div class="pair cap"><h2>會員明細</h2><div class="row flex"><select aria-label="選擇客群" onchange="viewGroup(+this.value)"><option value="-1">全部客群</option>${g.map((z,i)=>'<option value="'+i+'" '+(filter===i?'selected':'')+'>'+z.n+'</option>').join('')}</select><input type="search" class="field" id="search" placeholder="搜尋會員編號" aria-label="搜尋會員編號" oninput="query=this.value.trim().toLowerCase();page=0;renderMemberList()"></div></div><div class="scroll" id="records"></div><div class="pair cap" id="pager"></div></section></div>`}

function purchase(){
  const m=members[0];
  if(m.wallet.history.at(-1)?.quick) undoLoyalty(m);
  else placeOrder(m,{channel:'store',amount:3000,points:0,couponId:'',quick:true});
  walletIndex=0;
  viewGroup(-1);
  toast('M0001 已轉入'+g[group(m)].n+' ・ '+tiers[tierIndex(m)].name);
}

function renderMemberList(){
let m=members.filter(x=>(filter===-1||group(x)===filter)&&x.id.toLowerCase().includes(query)),limit=10;
$('records').innerHTML=m.length?table(['會員編號','分群結果','會員等級','可用點數','線上瀏覽','購物車','網購訂單','門市訂單','距上次購買','建議行動'],m.slice(page*limit,(page+1)*limit).map(x=>['<button class="link" onclick="openWallet('+(Number(x.id.slice(1))-1)+')">'+x.id+'</button>',tag(group(x)),tiers[tierIndex(x)].name,fmt(x.wallet.points),x.views+' 次',x.cart?'有':'無',x.web,x.store,x.days===null?'未購買':x.days===0?'今天':x.days+' 天',g[group(x)].act]),[3,4,6,7]):'<div class="cap mut">找不到符合條件的會員，請調整篩選條件。</div>';
$('pager').innerHTML='<small>共 '+fmt(m.length)+' 人</small><div class="row"><button class="btn" onclick="page--;renderMemberList()" '+(page===0?'disabled':'')+'>上一頁</button><small>'+(page+1)+' / '+Math.max(1,Math.ceil(m.length/limit))+'</small><button class="btn" onclick="page++;renderMemberList()" '+((page+1)*limit>=m.length?'disabled':'')+'>下一頁</button></div>'}
