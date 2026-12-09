const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs=[]; p.on('pageerror', e=>errs.push(e.message));
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  await p.evaluate(()=>{
    DB.customers=[{id:'c1',code:'KH001',name:'深圳声悦',settle:'月结30天'}];
    DB.accounts=[{id:'a1',code:'1002',name:'工商银行'}];
    DB.docs.sout=[{id:'o1',code:'XSCK-20261101-00001',date:'2026-11-01',status:'已审核',creator:'u1',customerId:'c1',amountSum:23920,lines:[{itemId:'i1',qty:80,price:299,amount:23920}]}];
    DB.docs.recv=[{id:'r1',code:'SKD-20261205-00001',date:'2026-12-05',status:'已审核',creator:'u1',customerId:'c1',deptId:'',empName:'管理员',
      amt:23920,discount:0,payLines:[{accountId:'a1',way:'银行转账',amt:23920,fee:0,tradeNo:'T20261205001',remark:'首款'}],
      lines:[{srcCode:'XSCK-20261101-00001',srcType:'销售出库单',srcDate:'2026-11-01',srcSettleDate:'2026-12-01',srcRemark:'',srcTotal:23920,paidAmt:0,openAmt:23920,thisAmt:23920}]}];
    openPage('ar.recv');
  });
  await p.waitForTimeout(300);
  await p.evaluate(()=>openDoc('recv','r1')); await p.waitForTimeout(350);
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/cash-ro.png' });
  console.log('COLS', await p.evaluate(()=>{
    const t=document.querySelector('#modalBody table.cash-tb');
    return [...t.querySelectorAll('thead th')].length+' / '+(t.querySelector('tfoot tr')?[...t.querySelector('tfoot tr').children].length:'-');
  }));
  console.log('ERRORS', errs.length);
  await b.close();
})();
