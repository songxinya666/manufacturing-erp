const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage();
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  const m = await p.evaluate(() => MENU.map(g => ({ t: g.t, items: (g.items||[]).map(i => i.t + ' [' + i.k + ']') })));
  console.log(JSON.stringify(m, null, 1));
  await b.close();
})();
