function viewGroup(i){tab=1;filter=i;page=0;query='';render();window.scrollTo(0,0)}

function customers(){let cap=counts(),m=members[0],b=m.store;
return head('顧客分群','同一會員編號串起兩個通路。點選客群即可篩選下方明細。','<button class="btn primary" onclick="go(0)">查看預算分配</button>')+`<div class="stack"><section class="call pair"><div><h3>跨通路示範　M0001 ・ ${g[group(m)].n}</h3><p>${b?'已在門市買了跑鞋，停止試穿邀請，改推保養與配件。預算已重新試算。':'線上看了 8 次跑鞋，已加入購物車。假如今天到門市完成購買，還該收到試穿邀請嗎？'}</p></div><button class="btn primary" onclick="purchase()">${b?'復原門市交易':'登錄門市購買'}</button></section>
<div class="groups">${g.map((z,i)=>'<button class="panel group '+(filter===i?'selected':'')+'" style="--c:'+z.c+'" onclick="viewGroup('+(filter===i?-1:i)+')"><span>'+z.n+'</span><b>'+cap[i]+' 人</b><small>'+z.rule+'</small></button>').join('')}</div>
<section class="panel tablecard"><div class="pair cap"><h2>會員明細</h2><div class="row flex"><select aria-label="選擇客群" onchange="viewGroup(+this.value)"><option value="-1">全部客群</option>${g.map((z,i)=>'<option value="'+i+'" '+(filter===i?'selected':'')+'>'+z.n+'</option>').join('')}</select><input type="search" class="field" id="search" placeholder="搜尋會員編號" aria-label="搜尋會員編號" oninput="query=this.value.trim().toLowerCase();page=0;renderMemberList()"></div></div><div class="scroll" id="records"></div><div class="pair cap" id="pager"></div></section></div>`}

function purchase(){let m=members[0];m.store=1-m.store;m.days=m.store?0:null;m.cart=!m.store;viewGroup(-1);toast('M0001 已轉入'+g[group(m)].n)}

function renderMemberList(){
let m=members.filter(x=>(filter===-1||group(x)===filter)&&x.id.toLowerCase().includes(query)),limit=10;
$('records').innerHTML=m.length?table(['會員編號','分群結果','線上瀏覽','購物車','網購訂單','門市訂單','距上次購買','建議行動'],m.slice(page*limit,(page+1)*limit).map(x=>[x.id,tag(group(x)),x.views+' 次',x.cart?'有':'無',x.web,x.store,x.days===null?'未購買':x.days===0?'今天':x.days+' 天',g[group(x)].act]),[2,4,5]):'<div class="cap mut">找不到符合條件的會員，請調整篩選條件。</div>';
$('pager').innerHTML='<small>共 '+fmt(m.length)+' 人</small><div class="row"><button class="btn" onclick="page--;renderMemberList()" '+(page===0?'disabled':'')+'>上一頁</button><small>'+(page+1)+' / '+Math.max(1,Math.ceil(m.length/limit))+'</small><button class="btn" onclick="page++;renderMemberList()" '+((page+1)*limit>=m.length?'disabled':'')+'>下一頁</button></div>'}
