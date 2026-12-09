const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  const txt = async (key) => {
    await p.evaluate(k => openPage(k), key); await p.waitForTimeout(320);
    return await p.evaluate(k => { const el=document.getElementById('view-'+k); return el? el.innerText.replace(/\n{2,}/g,'\n').slice(0,1600):'none'; }, key);
  };
  for (const k of ['cost.collect','cost.wip','cost.alloc','cost.run','cost.result','wo.order']) {
    console.log('\n###### '+k); console.log(await txt(k));
  }
  await b.close();
})();
