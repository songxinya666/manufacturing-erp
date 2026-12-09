const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  console.log('VIEWS', await p.evaluate(() => [...document.querySelectorAll('[id^=view-]')].map(x=>x.id).join(',')));
  const txt = async (key, setup) => {
    await p.evaluate(k => openPage(k), key);
    if (setup) await p.evaluate(setup);
    await p.waitForTimeout(350);
    return await p.evaluate(k => {
      const el = document.getElementById('view-'+k);
      return el ? el.innerText.slice(0, 1200) : '(no view '+k+')';
    }, key);
  };
  console.log('###### mrp'); console.log(await txt('mrp.run', () => { App.mrpStep=1; App.mrpOpt=null; App.rerender(); }));
  for (const k of ['cost.collect','cost.wip','cost.alloc','cost.run']) {
    console.log('###### '+k); console.log(await txt(k));
  }
  await b.close();
})();
