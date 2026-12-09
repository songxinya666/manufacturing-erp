const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs=[]; p.on('pageerror', e=>errs.push('PAGEERROR: '+e.message));
  p.on('console', m=>{ if(m.type()==='error') errs.push('CONSOLE: '+m.text()); });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(950);
  await p.evaluate(()=>{
    DB.customers=[{id:'c1',code:'KH001',name:'深圳声悦',settle:'月结30天'}];
    DB.accounts=[{id:'a1',code:'1002',name:'工商银行'}];
    DB.depts=[{id:'d1',code:'D01',name:'销售部'}];
    DB.docs.sout=[
      {id:'o1',code:'XSCK-20261101-00001',date:'2026-11-01',status:'已审核',creator:'u1',customerId:'c1',amountSum:23920,lines:[{itemId:'i1',qty:80,price:299,amount:23920}]},
      {id:'o2',code:'XSCK-20261120-00002',date:'2026-11-20',status:'已审核',creator:'u1',customerId:'c1',amountSum:11960,lines:[{itemId:'i1',qty:40,price:299,amount:11960}]}
    ];
    openPage('ar.recv'); openDoc('recv','new');
    document.getElementById('fld_customerId').value='c1';
  });
  await p.waitForTimeout(250);
  await p.evaluate(()=>{ openSrcPicker('recv'); }); await p.waitForTimeout(250);
  await p.evaluate(()=>{ spAll(true); spConfirm(); }); await p.waitForTimeout(300);
  // 部分收款 10000
  await p.evaluate(()=>{ addSubLine('recv'); }); await p.waitForTimeout(200);
  await p.evaluate(()=>{ document.getElementById('sb_0_accountId').value='a1'; document.getElementById('sb_0_amt').value='10000'; onSubChange('recv'); });
  await p.evaluate(()=>autoWriteOff('recv')); await p.waitForTimeout(250);
  console.log('PART', await p.evaluate(()=>UI._curDoc.lines.map(l=>l.srcCode+':'+l.thisAmt).join(' | ')));
  console.log('BAR', await p.evaluate(()=>document.getElementById('docTotalBar').innerText.replace(/\n/g,' ')));
  // 保存
  await p.evaluate(()=>saveDoc('recv')); await p.waitForTimeout(300);
  console.log('SAVED', await p.evaluate(()=>DB.docs.recv.length+' '+DB.docs.recv[0].code+' amt='+DB.docs.recv[0].amt+' lines='+DB.docs.recv[0].lines.length));
  // 提交 + 审核
  const r2 = await p.evaluate(()=>{ const d=DB.docs.recv[0]; d.status='已提交'; return d.status; });
  await p.evaluate(()=>{ const d=DB.docs.recv[0]; DOC.recv.handlers.audit('recv',d); });
  await p.waitForTimeout(200);
  console.log('AUDIT', await p.evaluate(()=>{ const d=DB.docs.recv[0]; return d.status+' | recvOf(o1)='+arpRecvOf('XSCK-20261101-00001')+' | open='+arpDocState('sout','XSCK-20261101-00001').open; }));
  // 保存并新增
  await p.evaluate(()=>{ openDoc('recv','new'); }); await p.waitForTimeout(200);
  await p.evaluate(()=>{ document.getElementById('fld_customerId').value='c1'; openSrcPicker('recv'); }); await p.waitForTimeout(250);
  await p.evaluate(()=>{ spAll(true); spConfirm(); }); await p.waitForTimeout(250);
  await p.evaluate(()=>{ addSubLine('recv'); }); await p.waitForTimeout(200);
  await p.evaluate(()=>{ document.getElementById('sb_0_accountId').value='a1'; document.getElementById('sb_0_amt').value='23920'; onSubChange('recv'); });
  await p.evaluate(()=>autoWriteOff('recv')); await p.waitForTimeout(200);
  await p.evaluate(()=>saveDocAndNew('recv')); await p.waitForTimeout(450);
  console.log('AFTER_NEW', await p.evaluate(()=>DB.docs.recv.length+' docs | cur='+(UI._curDoc?UI._curDoc.code:'none')+' | modal='+!!document.getElementById('modalBody').querySelector('.docpage')));
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/cash-new.png' });
  await p.evaluate(()=>UI.close());
  console.log('ERRORS', errs.length); errs.slice(0,6).forEach(e=>console.log('  ',e));
  await b.close();
})();
