const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  const out = await p.evaluate(() => {
    const res = {};
    MENU.forEach(g => {
      const box = document.querySelector('.menu');
      res[g.t] = [];
    });
    // 直接从 DOM 抓菜单项文本
    return [...document.querySelectorAll('.menu > div')].map(d => d.innerText.replace(/\n+/g, ' | '));
  });
  console.log(out.join('\n'));
  await b.close();
})();
