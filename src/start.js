$('help').innerHTML=ic('info')+'操作說明';
$('reset').innerHTML=ic('reset')+'重設示範';
seed();
resetLoyalty();

// 支援報告中的示範連結，直接開啟新會員或續會案例。
function showDemo() {
  if (location.hash === '#renewal') openWallet(1);
  else if (location.hash === '#member') openWallet(0);
  else go(0);
}
showDemo();
window.addEventListener('hashchange', showDemo);
