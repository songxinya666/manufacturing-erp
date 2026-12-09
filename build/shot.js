const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html');
  await p.waitForTimeout(1000);
  await p.evaluate(() => openPage('help'));
  for (const t of ['pur', 'sal', 'inv', 'prd']) {
    await p.evaluate(tt => App.setFilter('help', 'tab', tt), t);
    await p.waitForTimeout(250);
    await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/hc-' + t + '.png' });
  }
  // 菜单滚到应收应付
  await p.evaluate(() => {
    const el = [...document.querySelectorAll('.mtitle')].find(x => x.innerText.includes('应收应付'));
    if (el) el.scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/menu-ar.png' });

  // 收款单弹窗（带核销明细）
  await p.evaluate(() => {
    DB.customers.push({ id: 'c1', code: 'KH001', name: '苏州锦合商贸', settle: '月结30天', enabled: 'true' });
    DB.items.push({ id: 'i1', code: 'FG001', name: '空气净化器', spec: 'AP-300', unit: '台', supply: '自制', price: 699, enabled: 'true' });
    DB.warehouses.push({ id: 'w1', code: 'WH01', name: '成品仓' });
    DB.accounts.push({ id: 'a1', code: 'ZH01', name: '基本户', bank: '建行', balance: 50000 });
    const mk = (q, d) => { const x = newDoc('sout'); x.customerId = 'c1'; x.whId = 'w1'; x.date = d; x.status = '已审核';
      x.lines = [{ itemId: 'i1', name: '空气净化器', unit: '台', qty: q, price: 100, amount: q * 100 }]; DB.docs.sout.push(x); return x; };
    mk(10, '2026-11-01'); mk(5, '2026-11-20');
    openPage('ar.recv');
    openDoc('recv', 'new');
    document.getElementById('fld_customerId').value = 'c1';
    onHeaderChange('fld_customerId');
    addLine('recv');
    document.getElementById('ln_0_srcCode').value = DB.docs.sout[0].code;
    onLineChange('recv', 0, 'srcCode', DB.docs.sout[0].code);
    document.getElementById('fld_amt').value = '1000';
    onHeaderChange('fld_amt');
  });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/ar-recv-doc.png' });
  await b.close();
})();
