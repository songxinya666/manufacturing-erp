const { chromium } = require('playwright-core');

(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 940 } });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html');
  await p.waitForTimeout(1200);

  const out = await p.evaluate(() => {
    const log = [];
    // ---- 造基础数据 ----
    DB.customers.push({ id: 'c1', code: 'KH001', name: '苏州锦合商贸', settle: '月结30天', credit: 'A', enabled: 'true' });
    DB.suppliers.push({ id: 's1', code: 'SUP01', name: '深圳电子', settle: '月结30天', enabled: 'true' });
    DB.items.push({ id: 'i1', code: 'FG001', name: '空气净化器', spec: 'AP-300', unit: '台', supply: '自制', price: 699, enabled: 'true' });
    DB.items.push({ id: 'i2', code: 'RM001', name: '滤芯', spec: '', unit: '个', supply: '采购', price: 50, enabled: 'true' });
    DB.warehouses.push({ id: 'w1', code: 'WH01', name: '成品仓' });
    DB.warehouses.push({ id: 'w2', code: 'WH02', name: '原材料仓' });
    DB.accounts.push({ id: 'a1', code: 'ZH01', name: '基本户', bank: '建行', balance: 50000 });
    DB.incats.push({ id: 'ic1', code: 'SR01', name: '利息收入' });

    // ---- 两张销售出库（已审核） ----
    const mkSout = (qty, price, date) => {
      const d = newDoc('sout');
      d.customerId = 'c1'; d.whId = 'w1'; d.date = date; d.status = '已审核';
      d.lines = [{ itemId: 'i1', name: '空气净化器', unit: '台', qty: qty, price: price, amount: qty * price }];
      DB.docs.sout.push(d); return d;
    };
    const s1 = mkSout(10, 100, '2026-11-01');   // 1000，账期 30 天 → 12-01 到期
    const s2 = mkSout(5, 100, '2026-11-20');    // 500

    // ---- 收款单核销 s1 全部 ----
    const r1 = newDoc('recv');
    r1.customerId = 'c1'; r1.accountId = 'a1'; r1.amt = 1000; r1.date = '2026-12-02';
    r1.lines = [{ srcCode: s1.code, thisAmt: 1000 }];
    DB.docs.recv.push(r1);
    DOC.recv.handlers.audit('recv', r1, 'audit');
    log.push(['r1.status', r1.status]);
    log.push(['s1 已收', arpRecvOf(s1.code), '未收', arpDocState('sout', s1.code).open]);
    log.push(['s2 已收', arpRecvOf(s2.code), '未收', arpDocState('sout', s2.code).open]);

    // ---- 超额核销应被拦截 ----
    const r2 = newDoc('recv');
    r2.customerId = 'c1'; r2.amt = 600; r2.lines = [{ srcCode: s2.code, thisAmt: 600 }];
    DB.docs.recv.push(r2);
    const ret2 = DOC.recv.handlers.audit('recv', r2, 'audit');
    log.push(['超额核销拦截', ret2 === false, '状态', r2.status]);

    // ---- 金额不符应被拦截 ----
    const r3 = newDoc('recv');
    r3.customerId = 'c1'; r3.amt = 900; r3.lines = [{ srcCode: s2.code, thisAmt: 500 }];
    DB.docs.recv.push(r3);
    const ret3 = DOC.recv.handlers.audit('recv', r3, 'audit');
    log.push(['金额不符拦截', ret3 === false]);

    // ---- 部分收款 300 ----
    const r4 = newDoc('recv');
    r4.customerId = 'c1'; r4.accountId = 'a1'; r4.amt = 300; r4.date = '2026-12-03';
    r4.lines = [{ srcCode: s2.code, thisAmt: 300 }];
    DB.docs.recv.push(r4);
    DOC.recv.handlers.audit('recv', r4, 'audit');
    log.push(['s2 部分收款后未收', arpDocState('sout', s2.code).open]);

    // ---- 预收 → 核销单 ----
    const pr = newDoc('preRecv');
    pr.customerId = 'c1'; pr.accountId = 'a1'; pr.amt = 200; pr.status = '已审核';
    DB.docs.preRecv.push(pr);
    log.push(['预收余额', arpPreBalance('c1')]);
    const wo = newDoc('writeoff');
    wo.customerId = 'c1'; wo.lines = [{ srcCode: s2.code, thisAmt: 200 }];
    DB.docs.writeoff.push(wo);
    DOC.writeoff.handlers.audit('writeoff', wo, 'audit');
    log.push(['核销后 s2 未收', arpDocState('sout', s2.code).open, '预收余额', arpPreBalance('c1')]);

    // ---- 报表校验 ----
    const sum = arpReceivableByCust({}).find(x => x.custId === 'c1');
    log.push(['汇总表', '应收', sum.due, '已核销', sum.recv, '未收', sum.open, '预收', sum.pre]);
    const detail = REPORT['ar.detail'].rows({});
    log.push(['明细行数', detail.length, '未收合计', U.sum(detail, 'open')]);
    const cash = arpCashRows({});
    log.push(['资金流水笔数', cash.length, '收入', U.sum(cash.filter(r => r.dir === 'in'), 'amt'), '支出', U.sum(cash.filter(r => r.dir === 'out'), 'amt')]);
    log.push(['账户余额', arpAccountBalance('a1')]);

    // ---- 采购侧：入库 → 付款 ----
    const po = newDoc('pin');
    po.supplierId = 's1'; po.whId = 'w2'; po.date = '2026-11-10'; po.status = '已审核';
    po.lines = [{ itemId: 'i2', name: '滤芯', unit: '个', okQty: 100, price: 50, amount: 5000 }];
    DB.docs.pin.push(po);
    const pay = newDoc('pay');
    pay.supplierId = 's1'; pay.accountId = 'a1'; pay.amt = 2000; pay.date = '2026-12-03';
    pay.lines = [{ srcCode: po.code, thisAmt: 2000 }];
    DB.docs.pay.push(pay);
    DOC.pay.handlers.audit('pay', pay, 'audit');
    log.push(['入库已付', arpPayOf(po.code), '未付', arpDocState('pin', po.code).open]);

    // ---- 待收清单/账龄 ----
    const age = REPORT['fund.age'].rows({});
    log.push(['账龄行', age.length, '未收合计', U.sum(age, 'total')]);

    return log;
  });

  out.forEach(x => console.log(x.join(' | ')));
  console.log('ERRORS', errs.length);
  errs.slice(0, 10).forEach(e => console.log('  ', e));
  await b.close();
})();
