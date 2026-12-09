const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs=[]; p.on('pageerror', e=>errs.push('PAGEERROR: '+e.message));
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  await p.evaluate(()=>{ openPage('sys.code'); }); await p.waitForTimeout(300);
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/code-rule.png' });
  const codes = await p.evaluate(()=>{
    const out={};
    ['so','po','task','prd.pick','inv.take','ar.recv','ap.pay','bom'].forEach(k=>{});
    ['so','po','task','take','recv','pay','bom','pick'].forEach(k=>{ out[k]=nextCode(k); });
    return out;
  });
  console.log(JSON.stringify(codes,null,0));
  console.log('ERRORS', errs.length);
  await b.close();
})();
