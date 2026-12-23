const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const cash = n => (n < 0 ? '−' : '') + '$' + fmt(Math.abs(n));
const pct = n => (n < 0 ? '−' : '') + Number(Math.abs(n).toFixed(1)) + '%';

const icons = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  info: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01',
  reset: 'M3 5v6h6 M3 11a9 9 0 1 1 2 7',
  x: 'M6 6l12 12M6 18 18 6',
  sliders: 'M3 7h3m4 0h11M3 17h10m4 0h4M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m7 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0'
};
const ic = k => `<svg aria-hidden="true" class="ic" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;

// 標記互動，由 start.js 的 actions 分派。type 為 click、input、change 或 submit。
const on = (type, action, arg = '') => `data-${type}="${action}" data-arg="${arg}"`;

const dot = i => `<i class="dot" style="background:${g[i].c}"></i>`;
const tag = i => `<span class="group-tag">${dot(i)}${g[i].n}</span>`;

// 補充說明預設收起。
const note = (html, label = '說明') =>
  `<details class="note"><summary>${label}</summary><div>${html}</div></details>`;

const heading = (title, actions = '') =>
  `<div class="heading"><h1 tabindex="-1">${title}</h1><div class="row">${actions}</div></div>`;

const section = (title, content, extra = '') =>
  `<section><div class="section-head"><h2>${title}</h2>${extra}</div>${content}</section>`;

const exportButton = `<button class="btn" ${on('click', 'download')}>${ic('download')}匯出 CSV</button>`;

// num 為靠右對齊的欄位索引。data-label 供手機版逐欄標示。
function table(heads, rows, num = []) {
  const cls = i => num.includes(i) ? ' class="num"' : '';
  const head = heads.map((h, i) => `<th scope="col"${cls(i)}>${h}</th>`).join('');
  const body = rows.map(row =>
    `<tr>${row.map((v, i) => `<td${cls(i)} data-label="${heads[i]}">${v}</td>`).join('')}</tr>`
  ).join('');
  return `<div class="scroll"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

let toastTimer;
function toast(text) {
  clearTimeout(toastTimer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => $('toast').hidden = true, 3000);
}

function dialog(title, body) {
  $('modal').innerHTML = `
    <div class="dialog-head">
      <h2>${title}</h2>
      <button class="close" aria-label="關閉" ${on('click', 'close')}>${ic('x')}</button>
    </div>${body}`;
  if (!$('modal').open) $('modal').showModal();
}

const closeDialog = () => $('modal').close();
