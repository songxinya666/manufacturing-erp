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
  await p.waitForTimeout(1500);

  const keys = await p.evaluate(() => [...document.querySelectorAll('.mleaf')].map(x => x.dataset.k));
  console.log('MENU_LEAVES', keys.length);
  console.log('AR_KEYS', keys.filter(k => /^(ar|ap|fund)\./.test(k)).length);

  const bad = [];
  for (const k of keys) {
    await p.evaluate(kk => openPage(kk), k);
    await p.waitForTimeout(35);
    const info = await p.evaluate(kk => {
      const v = document.getElementById('view-' + kk);
      if (!v) return { len: 0, txt: 'NO_VIEW' };
      const t = v.innerText || '';
      return { len: t.length, txt: t.slice(0, 40), blank: t.includes('功能建设中') };
    }, k);
    if (info.blank || info.len < 30) bad.push(k + ' :: ' + info.len + ' :: ' + info.txt);
  }
  console.log('EMPTY_PAGES', bad.length);
  bad.slice(0, 12).forEach(x => console.log('  ', x));

  // 单据弹窗
  const docPages = ['ar.recv', 'ar.recvRet', 'ar.preRecv', 'ar.preRecvRet', 'ar.othInc', 'ar.othIncRet', 'ar.writeoff',
    'ap.pay', 'ap.payRet', 'ap.prePay', 'ap.prePayRet', 'ap.othExp', 'ap.othExpRet', 'ap.fundTrans'];
  const docBad = [];
  for (const k of docPages) {
    const r = await p.evaluate(kk => {
      try {
        openPage(kk);
        const docKey = PAGE2DOC[kk];
        openDoc(docKey, 'new');
        const body = document.getElementById('modalBody');
        const ok = body && body.innerHTML.length > 200;
        const len = body ? body.innerHTML.length : 0;
        UI.close();
        return { ok, len, key: docKey };
      } catch (e) { return { ok: false, err: e.message }; }
    }, k);
    if (!r.ok) docBad.push(k + ' ' + JSON.stringify(r));
  }
  console.log('DOC_MODAL_BAD', docBad.length, docBad.join(' | '));

  // 帮助中心四个 tab
  await p.evaluate(() => openPage('help'));
  await p.waitForTimeout(200);
  for (const t of ['pur', 'sal', 'inv', 'prd', 'wo']) {
    await p.evaluate(tt => App.setFilter('help', 'tab', tt), t);
    await p.waitForTimeout(180);
    const n = await p.evaluate(() => document.querySelectorAll('#view-help .hc-n').length);
    const txt = await p.evaluate(() => (document.querySelector('#view-help') || {}).innerText?.length || 0);
    console.log('HELP_TAB', t, 'nodes', n, 'chars', txt);
  }

  await p.evaluate(() => App.setFilter('help', 'tab', 'pur'));
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/shot-help.png', fullPage: false });

  // 应收应付首页截图
  await p.evaluate(() => openPage('ar.recv'));
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/shot-ar.png' });

  console.log('ERRORS', errs.length);
  errs.slice(0, 12).forEach(e => console.log('  ', e));
  await b.close();
})();
