const { chromium } = require('playwright-core');
const base = 'file:///C:/Users/song/Desktop/ERP/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await p.goto(base); await p.waitForTimeout(1200);

  // 1) 单据列表页（采购订单）
  await p.evaluate(() => openPage('pur.po'));
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-list.png' });

  // 2) 单据页（BOM）
  await p.evaluate(() => { openPage('bom.maint'); openDoc('bom', 'new'); });
  await p.waitForTimeout(500);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-doc-bom.png' });

  const info = await p.evaluate(() => {
    const b = document.getElementById('modalBody');
    return { cards: b.querySelectorAll('.card2').length, bar: b.querySelectorAll('.docbar .db').length, len: b.innerHTML.length };
  });
  console.log('BOM_DOC', JSON.stringify(info));

  // 多级维护
  const ml = await p.evaluate(() => {
    const boms = DB.docs.bom;
    if (!boms.length) return 'NO_BOM';
    bomMultiLevel(boms[0].id);
    return document.getElementById('modalBody').innerHTML.length;
  });
  console.log('MULTI_LEVEL', ml);
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-bom-tree.png' });
  await p.evaluate(() => { UI.close(); UI.close(); });

  // 3) MRP 三步
  await p.evaluate(() => { App.mrpStep = 1; openPage('mrp.run'); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-mrp1.png' });

  const st = await p.evaluate(() => {
    const v = document.getElementById('view-mrp.run');
    return { steps: v.querySelectorAll('.steps .st').length, formula: v.querySelectorAll('.formula').length, rows: (TBL['mrp_dem'] || {}).opt ? TBL['mrp_dem'].opt.rows.length : -1 };
  });
  console.log('MRP_STEP1', JSON.stringify(st));

  await p.evaluate(() => mrpCalc());
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-mrp2.png' });
  const st2 = await p.evaluate(() => ({ step: App.mrpStep, res: (App.mrp || {}).suggestions.length }));
  console.log('MRP_STEP2', JSON.stringify(st2));

  await p.evaluate(() => { App.mrpStep = 3; App.rerender(); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-mrp3.png' });

  // 4) 报工单
  await p.evaluate(() => { openPage('prd.report'); openDoc('workrep', 'new'); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-workrep.png' });
  await p.evaluate(() => UI.close());

  console.log('ERRORS', errs.length);
  errs.slice(0, 10).forEach(e => console.log('  ', e));
  await b.close();
})();
