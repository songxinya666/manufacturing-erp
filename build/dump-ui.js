const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  const grab = async (fn) => await p.evaluate(fn);

  console.log('###### MRP 第一步');
  console.log(await grab(() => { App.mrpStep=1; App.mrpOpt=null; openPage('mrp.run'); return document.querySelector('.page').innerText.slice(0, 1400); }));

  console.log('\n###### BOM 单据');
  console.log(await grab(() => {
    openPage('bom.maint'); openDoc('bom','new');
    const bar=[...document.querySelectorAll('.docbar .db')].map(x=>x.textContent.trim()).join(' | ');
    const cards=[...document.querySelectorAll('.card2-hd')].map(x=>x.textContent.trim().replace(/\s+/g,'')).join(' | ');
    const fields=[...document.querySelectorAll('.card2 .fi label')].map(x=>x.textContent.replace(/\*/g,'').trim()).join(', ');
    const cols=[...document.querySelectorAll('#lineTb thead th')].map(x=>x.textContent.trim()).join(' | ');
    UI.close();
    return 'BAR: '+bar+'\nCARDS: '+cards+'\nFIELDS: '+fields+'\nLINECOLS: '+cols;
  }));

  console.log('\n###### 收款单');
  console.log(await grab(() => {
    openPage('ar.recv'); openDoc('recv','new');
    const bar=[...document.querySelectorAll('.docbar .db')].map(x=>x.textContent.trim()).join(' | ');
    const cards=[...document.querySelectorAll('.card2-hd')].map(x=>x.textContent.trim().replace(/\s+/g,'')).join(' | ');
    const fields=[...document.querySelectorAll('.card2 .fi label')].map(x=>x.textContent.replace(/\*/g,'').trim()).join(', ');
    const tabs=[...document.querySelectorAll('.mini-tabs span')].map(x=>x.textContent.trim()).join('|');
    UI.close();
    return 'BAR: '+bar+'\nCARDS: '+cards+'\nFIELDS: '+fields+'\nTABS: '+tabs;
  }));

  console.log('\n###### 成本核算页');
  for (const k of ['cost.collect','cost.alloc','cost.wip','cost.run']) {
    console.log('-- '+k);
    console.log(await grab(key => { openPage(key); return document.querySelector('.page').innerText.slice(0, 700); }, ) .catch?.(()=>'') || '');
  }
  await b.close();
})();
