const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(1000);

  console.log('DEFAULT', await p.evaluate(() => JSON.stringify(DB.users.map(u => ({ code: u.code, name: u.name, role: u.role })))));
  console.log('TOPBAR', await p.evaluate(() => document.getElementById('curUser').textContent + ' / ' + document.getElementById('curAvatar').textContent));

  // 拼音函数直测
  console.log('PY', await p.evaluate(() => ['宋忻亚', '张三', '李思彤', '王小明', '欧阳娜娜', 'John'].map(n => n + '→' + pyName(n)).join(' | ')));

  // 打开用户管理，新增「张三」
  await p.evaluate(() => openPage('sys.user')); await p.waitForTimeout(300);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/user-list.png' });

  await p.evaluate(() => masterAdd('sys.user', 0)); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const n = document.getElementById('mf_name');
    n.value = '张三';
    n.dispatchEvent(new Event('input'));
  });
  await p.waitForTimeout(200);
  console.log('AUTO_CODE_1', await p.evaluate(() => document.getElementById('mf_code').value));
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/user-add.png' });
  await p.evaluate(() => masterSave()); await p.waitForTimeout(300);
  console.log('AFTER_SAVE_1', await p.evaluate(() => JSON.stringify(DB.users.map(u => u.code + '/' + u.name))));

  // 同名第二个 → 02
  await p.evaluate(() => masterAdd('sys.user', 0)); await p.waitForTimeout(250);
  await p.evaluate(() => { const n = document.getElementById('mf_name'); n.value = '张三'; n.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(200);
  console.log('AUTO_CODE_2', await p.evaluate(() => document.getElementById('mf_code').value));
  await p.evaluate(() => masterSave()); await p.waitForTimeout(300);

  // 另一个名字
  await p.evaluate(() => masterAdd('sys.user', 0)); await p.waitForTimeout(250);
  await p.evaluate(() => { const n = document.getElementById('mf_name'); n.value = '李思彤'; n.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(150);
  console.log('AUTO_CODE_3', await p.evaluate(() => document.getElementById('mf_code').value));
  // 手工改账号后不再覆盖
  await p.evaluate(() => { const c = document.getElementById('mf_code'); c.value = 'lisi_custom'; c.dispatchEvent(new Event('input')); });
  await p.evaluate(() => { const n = document.getElementById('mf_name'); n.value = '李思彤2'; n.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(150);
  console.log('MANUAL_LOCK', await p.evaluate(() => document.getElementById('mf_code').value));
  await p.evaluate(() => masterSave()); await p.waitForTimeout(300);

  console.log('FINAL', await p.evaluate(() => JSON.stringify(DB.users.map(u => u.code + '/' + u.name))));
  console.log('LIST_ROWS', await p.evaluate(() => [...document.querySelectorAll('#tbl_users tbody tr')].map(r => r.innerText.replace(/\n/g, ' | ')).join(' // ')));
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/user-list2.png' });
  console.log('ERRORS', errs.length); errs.slice(0, 8).forEach(e => console.log('  ', e));
  await b.close();
})();
