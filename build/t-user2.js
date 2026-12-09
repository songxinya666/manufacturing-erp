const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(950);
  await p.evaluate(()=>openPage('sys.user')); await p.waitForTimeout(250);
  await p.evaluate(()=>masterAdd('sys.user',0)); await p.waitForTimeout(250);
  console.log('EMPTY_ACCOUNT', JSON.stringify(await p.evaluate(()=>document.getElementById('mf_code').value)));
  console.log('PLACEHOLDER', await p.evaluate(()=>document.getElementById('mf_code').placeholder));
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/user-add-empty.png' });
  // 逐步输入汉字模拟
  for (const ch of ['王','小','明']) {
    await p.evaluate(c=>{ const n=document.getElementById('mf_name'); n.value+=c; n.dispatchEvent(new Event('input')); }, ch);
    await p.waitForTimeout(80);
  }
  console.log('STEP_CODE', await p.evaluate(()=>document.getElementById('mf_code').value));
  await p.evaluate(()=>masterSave()); await p.waitForTimeout(250);
  console.log('USERS', await p.evaluate(()=>DB.users.map(u=>u.code+'/'+u.name).join(' , ')));
  console.log('ERRORS', errs.length);
  await b.close();
})();
