const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  await p.evaluate(()=>{
    DB.customers=[{id:'c1',code:'KH001',name:'深圳声悦',settle:'月结30天'}];
    DB.accounts=[{id:'a1',code:'1002',name:'工商银行'}];
    DB.docs.sout=[{id:'o1',code:'XSCK-20261101-00001',date:'2026-11-01',status:'已审核',creator:'u1',customerId:'c1',amountSum:23920,lines:[{itemId:'i1',qty:1,price:23920,amount:23920}]}];
    openPage('ar.recv'); openDoc('recv','new');
    document.getElementById('fld_customerId').value='c1';
  });
  await p.waitForTimeout(300);
  await p.evaluate(()=>openSrcPicker('recv')); await p.waitForTimeout(250);
  await p.evaluate(()=>{ spAll(true); spConfirm(); }); await p.waitForTimeout(300);
  const info = await p.evaluate(()=>{
    const tb=document.getElementById('lineTb');
    const ths=[...tb.querySelectorAll('thead th')].map(th=>Math.round(th.getBoundingClientRect().width));
    const sel=document.querySelector('#lineBody select');
    return {tableW:Math.round(tb.getBoundingClientRect().width), ths,
      selW:sel?Math.round(sel.getBoundingClientRect().width):0,
      bodyW:Math.round(document.getElementById('modalBody').getBoundingClientRect().width),
      fixed:getComputedStyle(tb).tableLayout};
  });
  console.log(JSON.stringify(info));
  await b.close();
})();
