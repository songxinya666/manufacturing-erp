const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1560, height: 1000 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html');
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    const T = 'SCRW202611010001';
    DB.items = [{ id: 'i1', code: 'FG-01', name: '空气净化器', spec: 'AP-300', unit: '台', category: '成品', supply: '自制', enabled: 'true' },
                { id: 'i2', code: 'RM-01', name: 'HEPA滤纸', unit: '平米', category: '原材料', supply: '采购', enabled: 'true' }];
    DB.warehouses = [{ id: 'w1', code: 'WH01', name: '主仓' }];
    DB.docs.task = [{ id: 't1', code: T, itemId: 'i1', planQty: 500, finishedQty: 492, status: '已完工' }];
    DB.docs.pick = [{ id: 'pk1', code: 'SCLL01', status: '已审核', date: '2026-11-10', taskCode: T,
      lines: [{ itemId: 'i2', qty: 460, price: 28, amount: 12880 }, { itemId: 'i2', qty: 900, price: 18, amount: 16200 }] }];
    DB.docs.workrep = [{ id: 'wr1', code: 'GXBG01', status: '已审核', date: '2026-11-15', taskCode: T, hours: 28500 }];
    DB.docs.fin = [{ id: 'fn1', code: 'CPRK01', status: '已审核', date: '2026-11-20', taskCode: T, lines: [{ itemId: 'i1', qty: 492, price: 0, amount: 0 }] }];
    DB.feeTypes = []; costSeedTypes();
    App.costState = { period: '2026-11' };
    const c = { id: 'c1', code: 'FYGJ001', date: '2026-11-30', period: '2026-11', src: '工资表', status: '草稿', lines: [] };
    DB.docs.feecoll.push(c); costFillCollect('c1'); c.code = 'FYGJ202611300001';
    DOC.feecoll.handlers.audit('feecoll', c);
    const a = { id: 'a1', code: 'FYFP202611300001', date: '2026-11-30', period: '2026-11', basis: 'hour', status: '草稿', lines: [] };
    DB.docs.feealloc.push(a); costGenAlloc('a1');
    DOC.feealloc.handlers.audit('feealloc', a);
    costDoRun();
  });
  for (const k of ['cost.wip', 'cost.run', 'cost.result', 'cost.feetype', 'cost.collect', 'cost.alloc']) {
    await p.evaluate(kk => { openPage(kk); App.rerender(); }, k);
    await p.waitForTimeout(220);
    await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/pg-' + k.replace('.', '-') + '.png' });
  }
  // 菜单
  await p.evaluate(() => { const el = [...document.querySelectorAll('.mtitle')].find(x => x.innerText.trim() === '生产成本核算'); if (el) el.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/menu-cost.png' });
  await b.close();
  console.log('done');
})();
