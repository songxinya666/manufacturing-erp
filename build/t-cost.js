const { chromium } = require('playwright-core');
const path = 'file:///C:/Users/song/Desktop/ERP/index.html';

(async () => {
  const b = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true
  });
  const p = await b.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await p.goto(path);
  await p.waitForTimeout(1200);

  // ---------- 1. 构造最小业务场景 ----------
  const setup = await p.evaluate(() => {
    const T = 'SCRW202611010001';
    DB.items = [
      { id: 'i1', code: 'FG-01', name: '成品A', unit: '台', category: '成品', supply: '自制', enabled: 'true' },
      { id: 'i2', code: 'RM-01', name: '原料A', unit: '个', category: '原材料', supply: '采购', enabled: 'true' }
    ];
    DB.warehouses = [{ id: 'w1', code: 'WH01', name: '主仓' }];
    DB.docs.task = [{ id: 't1', code: T, itemId: 'i1', planQty: 100, finishedQty: 90, status: '已完工',
      oplist: [{ seq: 10, opName: '装配' }] }];
    DB.docs.pick = [{ id: 'pk1', code: 'SCLL202611100001', status: '已审核', date: '2026-11-10',
      taskCode: T, lines: [{ itemId: 'i2', qty: 100, price: 10, amount: 1000 }] }];
    DB.docs.workrep = [{ id: 'wr1', code: 'GXBG202611150001', status: '已审核', date: '2026-11-15',
      taskCode: T, hours: 600 }];
    DB.docs.fin = [{ id: 'fn1', code: 'CPRK202611200001', status: '已审核', date: '2026-11-20',
      taskCode: T, lines: [{ itemId: 'i1', qty: 90, price: 0, amount: 0 }] }];
    // 费用类型：走页面上的「载入标准类型」同一条路径
    DB.feeTypes = [];
    costSeedTypes();
    App.costState = { period: '2026-11' };
    return {
      types: DB.feeTypes.length,
      typesText: DB.feeTypes.map(t => t.code + t.name + '/' + t.cat + '/' + t.basis + '/' + t.rate).join(' | '),
      busy: costBusyPeriods()
    };
  });
  console.log('SETUP types=' + setup.types + ' busy=' + JSON.stringify(setup.busy));
  console.log('  ' + setup.typesText);

  // ---------- 2. 费用归集：按费用类型取数 ----------
  const coll = await p.evaluate(() => {
    const d = { id: 'c1', key: 'feecoll', code: '', date: '2026-11-30', period: '2026-11',
      src: '手工录入', status: '草稿', lines: [] };
    DB.docs.feecoll.push(d);
    costFillCollect('c1');
    const before = { cnt: costCollected('2026-11').cnt, total: costCollected('2026-11').total };
    // 未审核时不应计入归集池
    const lineText = d.lines.map(l => l.cat + '=' + l.qty + 'h*' + l.rate + '→' + l.amt).join(' | ');
    // 审核日期与期间不一致应被拦
    d.date = '2026-12-01';
    const block1 = DOC.feecoll.handlers.audit('feecoll', d);
    d.date = '2026-11-30';
    DOC.feecoll.handlers.audit('feecoll', d);
    const after = costCollected('2026-11');
    return { lineText, before, block1, after: { labor: after.labor, oh: after.oh, total: after.total, cnt: after.cnt },
      status: d.status };
  });
  console.log('COLLECT lines:', coll.lineText);
  console.log('  before audit:', JSON.stringify(coll.before), ' blockBadDate=' + coll.block1);
  console.log('  after  audit:', JSON.stringify(coll.after), ' status=' + coll.status);

  // ---------- 3. 费用分配 ----------
  const alloc = await p.evaluate(() => {
    const d = { id: 'a1', key: 'feealloc', code: '', date: '2026-11-30', period: '2026-11',
      basis: 'hour', status: '草稿', lines: [] };
    DB.docs.feealloc.push(d);
    costGenAlloc('a1');
    const gen = d.lines.map(l => l.taskCode + ' std=' + l.std + ' labor=' + l.labor + ' oh=' + l.oh + ' amt=' + l.amt).join(' | ');
    const before = costAllocOf('2026-11');
    DOC.feealloc.handlers.audit('feealloc', d);
    const after = costAllocOf('2026-11');
    return { gen, beforeKeys: Object.keys(before).length, after: after, status: d.status };
  });
  console.log('ALLOC gen:', alloc.gen);
  console.log('  before audit keys=' + alloc.beforeKeys + ' after=' + JSON.stringify(alloc.after) + ' status=' + alloc.status);

  // ---------- 4. 完工与在制 + 核算 ----------
  const calc = await p.evaluate(() => {
    const rows = costCompute('2026-11');
    const r = rows[0];
    const out = { n: rows.length, mat: r.mat, labor: r.labor, oh: r.oh, input: r.input, finQty: r.finQty,
      wipQty: r.wipQty, deg: r.deg, wipEq: r.wipEq, wipCost: r.wipCost, finCost: r.finCost, unit: r.unit };
    costDoRun();
    const run = (DB.costRuns || {})['2026-11'];
    return { out, saved: !!run, savedRows: run ? run.rows.length : 0, savedUnit: run ? run.rows[0].unit : null };
  });
  console.log('COMPUTE', JSON.stringify(calc.out));
  console.log('  saved=' + calc.saved + ' rows=' + calc.savedRows + ' unit=' + calc.savedUnit);

  // ---------- 5. 页面渲染 ----------
  const pages = ['cost.feetype', 'cost.collect', 'cost.wip', 'cost.alloc', 'cost.run', 'cost.result'];
  const bad = [];
  for (const k of pages) {
    await p.evaluate(kk => openPage(kk), k);
    await p.waitForTimeout(120);
    const info = await p.evaluate(kk => {
      const v = document.getElementById('view-' + kk);
      const t = v ? (v.innerText || '') : '';
      return { len: t.length, hasBtn: (v ? v.innerHTML : '').indexOf('执行核算') >= 0 || (v ? v.innerHTML : '').indexOf('按') >= 0,
        head: t.slice(0, 36).replace(/\n/g, ' ') };
    }, k);
    if (info.len < 60) bad.push(k + ' len=' + info.len);
    console.log('PAGE ' + k + ' len=' + info.len + ' :: ' + info.head);
  }
  console.log('PAGE_BAD', bad.length, bad.join(' | '));

  // ---------- 6. 单据弹窗与按钮 ----------
  const modal = await p.evaluate(() => {
    const out = {};
    openPage('cost.collect'); openDoc('feecoll', 'new');
    const html = document.getElementById('modalBody').innerHTML;
    out.collectHasFillBtn = html.indexOf('按费用类型取数') >= 0;
    out.collectLineCols = (html.match(/工时\/产量/) ? 1 : 0) + (html.match(/取数依据/) ? 1 : 0);
    UI.close();
    openPage('cost.alloc'); openDoc('feealloc', 'new');
    const h2 = document.getElementById('modalBody').innerHTML;
    out.allocHasGenBtn = h2.indexOf('按标准生成分配') >= 0;
    out.allocCols = (h2.match(/分配率/) ? 1 : 0) + (h2.match(/制造费用/) ? 1 : 0);
    UI.close();
    return out;
  });
  console.log('MODAL', JSON.stringify(modal));

  // ---------- 7. 帮助中心：开票与商城已移除 ----------
  const help = await p.evaluate(() => {
    openPage('help');
    const txt = document.getElementById('view-help').innerText || '';
    const html = document.getElementById('view-help').innerHTML || '';
    return { hasInvoice: /开票|发票|收票/.test(txt), hasMall: /订货商城/.test(txt),
      hasCostNode: html.indexOf("onclick=\"openPage('cost.collect')") >= 0 ||
        html.indexOf("onclick=\"openPage(&quot;cost.collect&quot;)") >= 0 ||
        html.indexOf('cost.collect') >= 0 };
  });
  console.log('HELP 开票=' + help.hasInvoice + ' 商城=' + help.hasMall + ' 成本节点=' + help.hasCostNode);

  console.log('ERRORS', errs.length);
  errs.slice(0, 8).forEach(e => console.log('  ', e));
  await b.close();
})();
