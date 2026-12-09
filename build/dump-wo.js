const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  console.log('## wo.order list');
  console.log(await p.evaluate(() => { openPage('wo.order'); return document.getElementById('view-wo.order').innerText.replace(/\n{2,}/g,'\n').slice(0,800); }));
  await p.waitForTimeout(300);
  console.log('\n## wo doc');
  console.log(await p.evaluate(() => {
    openDoc('wo','new');
    const bar=[...document.querySelectorAll('.docbar .db')].map(x=>x.textContent.trim()).join(' | ');
    const cards=[...document.querySelectorAll('#modalBody .card2-hd')].map(x=>x.textContent.trim().replace(/\s+/g,'')).join(' | ');
    const fields=[...document.querySelectorAll('#modalBody .fi label')].map(x=>x.textContent.replace(/\*/g,'').trim()).join(', ');
    const cols=[...document.querySelectorAll('#modalBody #lineTb thead th')].map(x=>x.textContent.trim()).join(' | ');
    return 'BAR: '+bar+'\nCARDS: '+cards+'\nFIELDS: '+fields+'\nCOLS: '+cols;
  }));
  await b.close();
})();
