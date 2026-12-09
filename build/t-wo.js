const { chromium } = require('playwright-core');

(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1560, height: 1000 } });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html');
  await p.waitForTimeout(1200);

  const out = await p.evaluate(() => {
    const log = [];
    // ---- 基础数据 ----
    DB.suppliers.push({ id: 's1', code: 'SUP01', name: '宁波塑业', settle: '月结30天', enabled: 'true' });
    DB.items.push({ id: 'i1', code: 'SA-01', name: '滤芯组件', spec: 'FC-300', unit: '件', supply: '自制', enabled: 'true' });
    DB.items.push({ id: 'r1', code: 'RM-01', name: 'HEPA滤纸', unit: '平米', supply: '采购', purchPrice: 28, enabled: 'true', defWhId: 'w1' });
    DB.items.push({ id: 'r2', code: 'RM-02', name: '密封胶条', unit: '米', supply: '采购', purchPrice: 2.2, enabled: 'true', defWhId: 'w1' });
    DB.warehouses.push({ id: 'w1', code: 'WH01', name: '原材料仓' });
    DB.warehouses.push({ id: 'w2', code: 'WH02', name: '半成品仓' });
    DB.accounts.push({ id: 'a1', code: 'ZH01', name: '基本户', balance: 100000 });

    // 期初库存
    DB.stock['r1|w1|'] = 500; DB.stockAmt['r1|w1|'] = 500 * 28;
    DB.stock['r2|w1|'] = 1000; DB.stockAmt['r2|w1|'] = 1000 * 2.2;

    // BOM：1 件滤芯组件用 0.85 平米滤纸（损耗 8%）+ 1.5 米胶条
    const bom = newDoc('bom');
    bom.itemId = 'i1'; bom.version = 'V1.0'; bom.status = '已审核'; bom.effDate = '2026-01-01';
    bom.lines = [{ itemId: 'r1', qty: 0.85, lossRate: 8, price: 28 },
                 { itemId: 'r2', qty: 1.5, lossRate: 0, price: 2.2 }];
    DB.docs.bom.push(bom);

    // ---- 1. 委外加工单 ----
    const wo = newDoc('wo');
    wo.date = '2026-12-01'; wo.supplierId = 's1'; wo.itemId = 'i1'; wo.bomId = bom.id;
    wo.planQty = 100; wo.price = 12; wo.whId = 'w2';
    wo.lines = buildTaskLines(wo, bom);
    wo.lines.forEach(l => l.amount = +(U.num(l.reqQty) * U.num(l.price)).toFixed(2));
    DB.docs.wo.push(wo);
    DOC.wo.handlers.submit('wo', wo); DOC.wo.handlers.audit('wo', wo);
    log.push(['加工单', wo.code, wo.status, '材料行', wo.lines.length,
      '应发滤纸', wo.lines[0].reqQty, '应发胶条', wo.lines[1].reqQty]);

    // ---- 2. 发料 ----
    const iss = newDoc('woIssue');
    iss.date = '2026-12-02'; iss.woCode = wo.code; iss.supplierId = 's1'; iss.whId = 'w1';
    UI._curDoc = iss;
    fillByWO('woIssue');
    const fillQty = U.sum(iss.lines, 'qty');
    DB.docs.woIssue.push(iss);
    DOC.woIssue.handlers.submit('woIssue', iss);
    DOC.woIssue.handlers.audit('woIssue', iss);
    log.push(['发料单', iss.code, iss.status, '带出行数', iss.lines.length, '发料量', fillQty,
      '滤纸库存', Stock.ofItem('r1', 'w1'), '胶条库存', Stock.ofItem('r2', 'w1')]);

    // ---- 3. 产品入库 ----
    const win = newDoc('woIn');
    win.date = '2026-12-10'; win.woCode = wo.code; win.supplierId = 's1'; win.whId = 'w2';
    UI._curDoc = win;
    fillByWO('woIn');
    const inQty = U.sum(win.lines, 'qty');
    DB.docs.woIn.push(win);
    DOC.woIn.handlers.submit('woIn', win);
    DOC.woIn.handlers.audit('woIn', win);
    log.push(['入库单', win.code, win.status, '入库量', inQty, '成本单价', win.lines[0].price,
      '组件库存', Stock.ofItem('i1', 'w2')]);

    // 超量入库应被拦截
    const win2 = newDoc('woIn');
    win2.woCode = wo.code; win2.whId = 'w2'; win2.supplierId = 's1';
    win2.lines = [{ itemId: 'i1', qty: 20, price: 40, amount: 800 }];
    DB.docs.woIn.push(win2);
    const rIn = DOC.woIn.handlers.audit('woIn', win2);
    log.push(['超量入库拦截', rIn === false, win2.status]);

    // ---- 4. 加工费 ----
    const fee = newDoc('woFee');
    fee.date = '2026-12-12'; fee.woCode = wo.code; fee.supplierId = 's1'; fee.period = '2026-12';
    UI._curDoc = fee;
    fillByWO('woFee');
    DB.docs.woFee.push(fee);
    DOC.woFee.handlers.submit('woFee', fee);
    DOC.woFee.handlers.audit('woFee', fee);
    log.push(['加工费', fee.code, fee.status, '金额', U.sum(fee.lines, 'amount'),
      '应付状态', JSON.stringify(arpDocState('pin', fee.code))]);

    // ---- 5. 付款单核销委外加工费 ----
    UI._curDoc = null;
    const pay = newDoc('pay');
    pay.date = '2026-12-15'; pay.supplierId = 's1'; pay.accountId = 'a1';
    pay.amt = U.sum(fee.lines, 'amount');
    pay.lines = [{ srcCode: fee.code, thisAmt: pay.amt }];
    DB.docs.pay.push(pay);
    arpFillLine(pay.lines[0], 'pay');
    const rPay = DOC.pay.handlers.audit('pay', pay);
    log.push(['付款单', pay.code, pay.status, '核销', rPay !== false,
      '费用单已付', arpPayOf(fee.code), '未付', arpDocState('pin', fee.code).open]);

    // ---- 6. 成本核算 ----
    App.woState = { period: '2026-12' };
    const rows = woCostRows('2026-12');
    log.push(['核算行数', rows.length, '材料', rows[0] && rows[0].mat, '加工费', rows[0] && rows[0].fee,
      '入库量', rows[0] && rows[0].inQty, '单位成本', rows[0] && rows[0].unit]);
    woCostRun();
    const run = DB.woRuns['2026-12'];
    log.push(['核算留档', !!run, '回写单价', win.lines[0].price, '回写后金额', win.lines[0].amount]);

    // ---- 7. 退货链路 ----
    const ret = newDoc('woInRet');
    ret.date = '2026-12-18'; ret.woCode = wo.code; ret.srcCode = win.code; ret.whId = 'w2'; ret.supplierId = 's1';
    UI._curDoc = ret;
    ret.lines = [{ itemId: 'i1', name: '滤芯组件', unit: '件', qty: 5,
      price: win.lines[0].price, amount: +(5 * win.lines[0].price).toFixed(2) }];
    DB.docs.woInRet.push(ret);
    DOC.woInRet.handlers.submit('woInRet', ret);
    DOC.woInRet.handlers.audit('woInRet', ret);
    log.push(['退货单', ret.code, ret.status, '组件库存', Stock.ofItem('i1', 'w2'), '净入库', woInQty(wo.code)]);

    // ---- 8. 报表取数 ----
    log.push(['产品明细行', woProductRows().length, '材料明细行', woMaterialRows().length,
      '跟踪行', woTrackRows().length, '加工费行', woFeeRows().length,
      '执行明细', woExecRows().length, '执行汇总', woExecSumRows().length]);
    const tr = woTrackRows()[0] || {};
    log.push(['跟踪表', tr.code, '入库率', tr.rate, '阶段', tr.stage, '已付', tr.paidAmt]);
    const es = woExecRows();
    log.push(['执行齐套', es.map(x => x.matName + ':' + x.issuedQty + '/' + x.reqQty).join(' | ')]);
    return log;
  });

  out.forEach(r => console.log(r.join('  ')));

  // ---- 9. 页面无空白 ----
  const pages = ['wo.order', 'wo.issue', 'wo.ret', 'wo.in', 'wo.inret', 'wo.fee', 'wo.feert',
    'wo.rptProduct', 'wo.rptMaterial', 'wo.rptTrack', 'wo.rptFee', 'wo.rptExec', 'wo.rptExecSum',
    'wo.cost', 'wo.costq', 'wo.costdetail'];
  const bad = [];
  for (const k of pages) {
    await p.evaluate(kk => openPage(kk), k);
    await p.waitForTimeout(120);
    const t = await p.evaluate(kk => (document.getElementById('view-' + kk) || {}).innerText || '', k);
    if (t.length < 60 || t.includes('功能建设中')) bad.push(k + ':' + t.length);
  }
  console.log('WO_PAGES_BAD', bad.length, bad.join(' | '));

  // ---- 10. 七个单据弹窗 ----
  const docPages = ['wo.order', 'wo.issue', 'wo.ret', 'wo.in', 'wo.inret', 'wo.fee', 'wo.feert'];
  const dbad = [];
  for (const k of docPages) {
    const r = await p.evaluate(kk => {
      try {
        openPage(kk); const dk = PAGE2DOC[kk]; openDoc(dk, 'new');
        const body = document.getElementById('modalBody');
        const ok = body && body.innerHTML.length > 300;
        const len = body ? body.innerHTML.length : 0; UI.close();
        return { ok, len };
      } catch (e) { return { ok: false, err: e.message }; }
    }, k);
    if (!r.ok) dbad.push(k + ' ' + JSON.stringify(r));
  }
  console.log('WO_MODAL_BAD', dbad.length, dbad.join(' | '));

  // ---- 11. 帮助中心委外页签 ----
  await p.evaluate(() => { openPage('help'); App.setFilter('help', 'tab', 'wo'); });
  await p.waitForTimeout(300);
  const hw = await p.evaluate(() => {
    const v = document.getElementById('view-help');
    return { nodes: [...v.querySelectorAll('.hc-n')].map(x => x.innerText.replace(/\n/g, ' ')),
      invoice: /开票|发票|收票/.test(v.innerText) };
  });
  console.log('WO_TAB nodes', hw.nodes.length, 'invoice', hw.invoice);
  console.log('   ', hw.nodes.join(' / '));

  // 截图
  for (const k of ['wo.order', 'wo.cost', 'wo.rptTrack']) {
    await p.evaluate(kk => openPage(kk), k);
    await p.waitForTimeout(200);
    await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/pg-' + k.replace('.', '-') + '.png' });
  }
  await p.evaluate(() => { openPage('help'); App.setFilter('help', 'tab', 'wo'); });
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/hc-wo.png' });

  // 菜单截图
  await p.evaluate(() => {
    const el = [...document.querySelectorAll('.mtitle')].find(x => x.innerText.trim() === '委外管理');
    if (el) { el.click(); el.scrollIntoView({ block: 'center' }); }
  });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/menu-wo.png' });

  console.log('ERRORS', errs.length);
  errs.slice(0, 8).forEach(e => console.log('  ', e));
  await b.close();
})();
