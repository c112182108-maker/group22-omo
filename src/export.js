function csvRows() {
  const rows = [['情境', '方案', '目前採用', '每月總預算NTD', '群體', '會員人數', '觸及人數', '預算NTD', '占比%',
    '建議行動', '成本每人', '首位增幅百分點', '單筆毛利', '預估新增訂單', '預估淨收益NTD', '全案ROI%']];
  plans.forEach(([name], p) => {
    const r = allocate(p);
    g.forEach((z, i) => rows.push([
      '模擬資料', name, p === plan ? '是' : '否', budget, z.n, r.cap[i], r.n[i], r.n[i] * unit,
      (100 * r.n[i] / r.total).toFixed(3), z.act, unit, z.lift, z.profit, r.expected[i].toFixed(4),
      (r.expected[i] * z.profit - unit * r.n[i]).toFixed(2), r.roi.toFixed(3)
    ]));
  });
  return rows;
}

function download() {
  // BOM 讓 Excel 正確辨識中文。
  const text = '\ufeff' + csvRows().map(row => row.join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([text], {type: 'text/csv;charset=utf-8;'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = `計算機概論第二十二組_OMO_三方案比較_${budget}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
