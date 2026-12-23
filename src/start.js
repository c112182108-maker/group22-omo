// 輸入與選單傳入目前的值，其他元件傳入 data-arg。
const actions = {
  go: i => go(+i),
  help, resetAsk, reset, download, purchase, search, saveAssumptions, fillDefaults,
  switchWallet, previewOrder, useCoupon, askOrder, askRenewal, undoWallet,
  close: closeDialog,
  startDemo: () => { closeDialog(); go(1); },
  setBudget: v => setBudget(+v),
  resetBudget: () => setBudget(limits.initial),
  setPlan: i => setPlan(+i),
  edit: i => edit(+i),
  switchDraft: i => switchDraft(+i),
  viewGroup: i => viewGroup(+i),
  turnPage: step => turnPage(+step),
  applyPlan: i => applyPlan(+i),
  applyBudget: v => applyBudget(+v),
  openWallet: i => openWallet(+i),
  askReward: i => askReward(+i),
  confirm: () => runConfirm()
};

for (const type of ['click', 'input', 'change', 'submit']) {
  document.addEventListener(type, event => {
    const el = event.target.closest(`[data-${type}]`);
    if (!el) return;
    if (type === 'submit') event.preventDefault();
    const useValue = type === 'input' || type === 'change';
    actions[el.dataset[type]](useValue ? el.value : el.dataset.arg);
  });
}

$('help').innerHTML = ic('info') + '操作說明';
$('reset').innerHTML = ic('reset') + '重設示範';
seed();
resetLoyalty();
openRoute();
window.addEventListener('popstate', openRoute);
