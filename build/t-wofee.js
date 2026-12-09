const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs=[]; p.on('pageerror', e=>errs.push('PAGEERROR: '+e.message));
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  await p.evaluate(()=>{
    DB.items=[{id:'i1',code:'SP1',name:'委外件',unit:'个',supply:'委外'}];
    DB.suppliers=[{id:'s1',code:'GYS1',name:'东莞精工',settle:'月结60天'}];
    DB.accounts=[{id:'a1',code:'1002',name:'工商银行'}];
    DB.docs.woFee=[{id:'f1',code:'WWFY-20261120-00001',date:'2026-11-20',status:'已审核',creator:'u1',supplierId:'s1',
      woCode:'WWJG-20261110-00001',amountSum:8600,lines:[{feeItem:'加工费',itemId:'i1',qty:200,price:43,amount:8600}]}];
    openPage('ap.pay'); openDoc('pay','new');
    document.getElementById('fld_supplierId').value='s1';
  });
  await p.waitForTimeout(250);
  await p.evaluate(()=>openSrcPicker('pay')); await p.waitForTimeout(250);
  await p.evaluate(()=>spGoTab('woFee')); await p.waitForTimeout(300);
  console.log('WOFEE_ROWS', await p.evaluate(()=>[...document.querySelectorAll('#spTable tbody tr')].map(r=>r.innerText.replace(/\n/g,' | ')).join(' // ')));
  await p.evaluate(()=>spAll(true)); await p.waitForTimeout(150);
  await p.evaluate(()=>spConfirm()); await p.waitForTimeout(300);
  console.log('LINE', await p.evaluate(()=>JSON.stringify(UI._curDoc.lines[0])));
  await p.evaluate(()=>{ addSubLine('pay'); }); await p.waitForTimeout(200);
  await p.evaluate(()=>{ document.getElementById('sb_0_accountId').value='a1'; document.getElementById('sb_0_amt').value='8600'; onSubChange('pay'); });
  await p.evaluate(()=>autoWriteOff('pay')); await p.waitForTimeout(250);
  console.log('WO', await p.evaluate(()=>UI._curDoc.lines.map(l=>l.thisAmt).join(',')));
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/cash-wofee.png' });
  console.log('ERRORS', errs.length); errs.slice(0,5).forEach(e=>console.log('  ',e));
  await b.close();
})();
