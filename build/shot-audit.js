/* 复查未改造页面：应收应付 / 成本 / 委外 / 生产 / 报表 */
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(1000);

  await p.evaluate(() => {
    DB.items = [
      { id: 'i1', code: 'SP00046', name: '智能音箱 成品', spec: 'A1', unit: '台', supply: '自制', safetyStock: 0, salePrice: 299, purchPrice: 0, enabled: true },
      { id: 'i2', code: 'SP00047', name: '外壳组件', spec: 'ABS 白色', unit: '个', supply: '自制', safetyStock: 20, salePrice: 0, purchPrice: 12, enabled: true },
      { id: 'i3', code: 'SP00048', name: '主板', spec: 'V2.1', unit: '块', supply: '采购', safetyStock: 30, salePrice: 0, purchPrice: 68, enabled: true }
    ];
    DB.customers = [{ id: 'c1', code: 'KH001', name: '深圳市声悦科技有限公司', settle: '月结30天', contact: '张经理', phone: '0755-88886666', enabled: true }];
    DB.suppliers = [{ id: 's1', code: 'GYS001', name: '东莞精工电子有限公司', settle: '月结60天', contact: '李工', phone: '0769-22334455', enabled: true }];
    DB.warehouses = [{ id: 'w1', code: 'CK001', name: '南山仓' }, { id: 'w2', code: 'CK002', name: '成品仓' }];
    DB.stock = { 'i2|w1|': 120, 'i3|w1|': 40, 'i1|w2|': 30 };

    DB.docs.bom = [{ id: 'b1', code: 'BOM00003', cat: '成品BOM', version: 'V1.0', itemId: 'i1', yieldRate: 100, skipLevel: '否',
      status: '已审核', creator: 'u1', date: U.date(), effDate: '2026-01-01', remark: '智能音箱总装',
      lines: [{ itemId: 'i2', name: '外壳组件', qty: 1, lossRate: 2, issueType: '直接领料', whId: 'w1', opSeq: '10 组装', keyPart: '是' },
              { itemId: 'i3', name: '主板', qty: 1, lossRate: 1, issueType: '直接领料', whId: 'w1', opSeq: '20 电装', keyPart: '是' }] }];

    DB.docs.so = [{ id: 's1', code: 'XSDD-20261205-00001', date: U.date(), delivDate: U.addDays(U.date(), 15), status: '已审核',
      creator: 'u1', customerId: 'c1', customerName: '深圳市声悦科技有限公司', amountSum: 29900,
      lines: [{ itemId: 'i1', name: '智能音箱 成品', qty: 100, doneQty: 80, price: 299, amount: 29900, taxRate: 13 }] }];

    DB.docs.sout = [{ id: 'o1', code: 'XSCK-20261205-00001', date: U.date(), status: '已审核', creator: 'u1', customerId: 'c1',
      customerName: '深圳市声悦科技有限公司', srcCode: 'XSDD-20261205-00001', amountSum: 23920,
      lines: [{ itemId: 'i1', name: '智能音箱 成品', qty: 80, price: 299, amount: 23920 }] }];

    DB.docs.pin = [{ id: 'pi1', code: 'CGRK-20261205-00001', date: U.date(), status: '已审核', creator: 'u1', supplierId: 's1',
      supplierName: '东莞精工电子有限公司', amountSum: 27200,
      lines: [{ itemId: 'i3', name: '主板', qty: 400, price: 68, amount: 27200 }] }];

    DB.docs.task = [{ id: 't1', code: 'SCRW-20261205-00001', date: U.date(), status: '已下达', creator: 'u1', itemId: 'i1',
      itemName: '智能音箱 成品', qty: 100, doneQty: 60, srcCode: 'XSDD-20261205-00001', planStart: U.date(), planEnd: U.addDays(U.date(), 5),
      lines: [{ itemId: 'i2', qty: 100, okQty: 100 }, { itemId: 'i3', qty: 100, okQty: 60 }] }];

    DB.docs.take = [{ id: 'tk1', code: 'PD-20261205-00001', date: U.date(), status: '草稿', creator: 'u1', whId: 'w1',
      lines: [{ itemId: 'i2', name: '外壳组件', bookQty: 120, actQty: 118, diffQty: -2 }, { itemId: 'i3', name: '主板', bookQty: 40, actQty: 40, diffQty: 0 }] }];
  });

  const shots = [
    ['ar.recv', 'aud-ar-list'],
    ['ar.todo', 'aud-ar-todo'],
    ['ar.letter', 'aud-ar-letter'],
    ['cost.collect', 'aud-cost-collect'],
    ['cost.wip', 'aud-cost-wip'],
    ['cost.run', 'aud-cost-run'],
    ['wo.order', 'aud-wo-list'],
    ['prd.task', 'aud-task-list'],
    ['inv.take', 'aud-take-list'],
    ['pur.detail', 'aud-report']
  ];
  for (const [k, name] of shots) {
    await p.evaluate(k => openPage(k), k); await p.waitForTimeout(320);
    await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/' + name + '.png' });
  }

  // 收款单弹窗（核销界面）
  await p.evaluate(() => { openPage('sal.sout'); openDoc('sout', 'o1'); }); await p.waitForTimeout(350);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/aud-sout-doc.png' });
  await p.evaluate(() => UI.close());

  await p.evaluate(() => { openPage('ar.recv'); openDoc('recv', 'new'); }); await p.waitForTimeout(350);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/aud-recv-doc.png' });
  await p.evaluate(() => UI.close());

  await p.evaluate(() => { openPage('ar.pay'); openDoc('pay', 'new'); }); await p.waitForTimeout(350);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/aud-pay-doc.png' });
  await p.evaluate(() => UI.close());

  await p.evaluate(() => { openPage('mrp.plan'); }); await p.waitForTimeout(300);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/aud-plan.png' });

  console.log('ERRORS', errs.length); errs.slice(0, 8).forEach(e => console.log('  ', e));
  await b.close();
})();
