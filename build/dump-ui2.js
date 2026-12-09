const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);

  const pageText = async (key, setup) => {
    await p.evaluate(k => { openPage(k); }, key);
    if (setup) await p.evaluate(setup);
    await p.waitForTimeout(320);
    return await p.evaluate(() => document.querySelector('.page') ? document.querySelector('.page').innerText.slice(0, 1100) : '(no page)');
  };

  console.log('###### MRP 三步');
  console.log(await pageText('mrp.run', () => { App.mrpStep = 1; App.mrpOpt = null; App.rerender(); }));
  console.log('\n###### cost.collect');
  console.log(await pageText('cost.collect'));
  console.log('\n###### cost.wip');
  console.log(await pageText('cost.wip'));
  console.log('\n###### cost.alloc');
  console.log(await pageText('cost.alloc'));
  console.log('\n###### cost.run');
  console.log(await pageText('cost.run'));
  await b.close();
})();
