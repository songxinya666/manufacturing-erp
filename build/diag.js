const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 940 } });
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(1200);
  console.log(await p.evaluate(() => JSON.stringify({
    items: DB.items.length, so: DB.docs.so.length, bom: DB.docs.bom.length, task: DB.docs.task.length,
    mrpOpt: App.mrpOpt, hasRun: !!App.mrp
  })));
  const r = await p.evaluate(() => {
    try { mrpCalc(); return { ok: 1, sug: App.mrp ? App.mrp.suggestions.length : 'null', step: App.mrpStep }; }
    catch (e) { return { err: e.message, stack: (e.stack || '').split('\n').slice(0, 3) }; }
  });
  console.log(JSON.stringify(r));
  await b.close();
})();
