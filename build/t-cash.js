const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs=[]; p.on('pageerror', e=>errs.push('PAGEERROR: '+e.message));
  p.on('console', m=>{ if(m.type()==='error') errs.push('CONSOLE: '+m.text()); });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(1000);
  console.log('LOADED', await p.evaluate(()=>!!DOC.recv.subTable));
  // 造数据
  await p.evaluate(()=>{
    DB.items=[{id:'i1',code:'SP00046',name:'智能音箱 成品',spec:'A1',unit:'台',supply:'自制',enabled:true}];
    DB.customers=[{id:'c1',code:'KH001',name:'深圳市声悦科技有限公司',settle:'月结30天',enabled:true}];
    DB.suppliers=[{id:'s1',code:'GYS001',name:'东莞精工电子有限公司',settle:'月结60天',enabled:true}];
    DB.depts=[{id:'d1',code:'D01',name:'销售部'}];
    DB.accounts=[{id:'a1',code:'1002',name:'工商银行 6222'},{id:'a2',code:'1001',name:'库存现金'}];
    DB.docs.sout=[
      {id:'o1',code:'XSCK-20261101-00001',date:'2026-11-01',status:'已审核',creator:'u1',customerId:'c1',deptId:'d1',amountSum:23920,
        lines:[{itemId:'i1',qty:80,price:299,amount:23920}]},
      {id:'o2',code:'XSCK-20261120-00002',date:'2026-11-20',status:'已审核',creator:'u1',customerId:'c1',deptId:'d1',amountSum:11960,
        lines:[{itemId:'i1',qty:40,price:299,amount:11960}]}
    ];
    DB.docs.pin=[{id:'p1',code:'CGRK-20261115-00001',date:'2026-11-15',status:'已审核',creator:'u1',supplierId:'s1',amountSum:27200,
      lines:[{itemId:'i1',qty:400,price:68,amount:27200}]}];
  });
  // 打开收款单
  await p.evaluate(()=>{ openPage('ar.recv'); openDoc('recv','new'); });
  await p.waitForTimeout(400);
  console.log('CODE', await p.evaluate(()=>DB.docs.recv[0]?DB.docs.recv[0].code:'(new not pushed)'));
  console.log('NEWCODE', await p.evaluate(()=>UI._curDoc.code));
  console.log('HAS_SELBTN', await p.evaluate(()=>[...document.querySelectorAll('.docbar .db')].map(x=>x.textContent.trim()).join('|')));
  console.log('HAS_SUBTB', await p.evaluate(()=>!!document.getElementById('fld_discount')));
  console.log('HAS_TOTALBAR', await p.evaluate(()=>!!document.getElementById('docTotalBar')));
  // 选择客户
  await p.evaluate(()=>{ document.getElementById('fld_customerId').value='c1'; onHeaderChange('fld_customerId'); });
  await p.waitForTimeout(200);
  console.log('BAL', await p.evaluate(()=>document.querySelector('.fi .ro')?document.querySelector('.fi .ro').textContent:''));
  // 打开选择源单
  await p.evaluate(()=>openSrcPicker('recv'));
  await p.waitForTimeout(400);
  console.log('SP_ROWS', await p.evaluate(()=>document.querySelectorAll('#spTable tbody tr').length));
  console.log('SP_TEXT', await p.evaluate(()=>document.querySelector('#spTable tbody tr')?document.querySelector('#spTable tbody tr').innerText.replace(/\n/g,' | '):''));
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/cash-picker.png' });
  // 全选并确定
  await p.evaluate(()=>{ spAll(true); });
  await p.waitForTimeout(200);
  console.log('SP_COUNT', await p.evaluate(()=>document.getElementById('spCount2').textContent));
  await p.evaluate(()=>spConfirm());
  await p.waitForTimeout(350);
  console.log('LINES', await p.evaluate(()=>JSON.stringify(UI._curDoc.lines.map(l=>({c:l.srcCode,t:l.srcType,d:l.srcDate,s:l.srcSettleDate,r:l.srcRemark,tot:l.srcTotal,p:l.paidAmt,o:l.openAmt,th:l.thisAmt})))));
  // 填写收款信息
  await p.evaluate(()=>{ addSubLine('recv'); });
  await p.waitForTimeout(250);
  await p.evaluate(()=>{ document.getElementById('sb_0_accountId').value='a1'; document.getElementById('sb_0_amt').value='23920'; onSubChange('recv'); });
  await p.waitForTimeout(200);
  console.log('AMT', await p.evaluate(()=>UI._curDoc.amt));
  await p.evaluate(()=>autoWriteOff('recv'));
  await p.waitForTimeout(300);
  console.log('WO_RESULT', await p.evaluate(()=>UI._curDoc.lines.map(l=>l.thisAmt).join(',')));
  console.log('TOTALBAR', await p.evaluate(()=>document.getElementById('docTotalBar')?document.getElementById('docTotalBar').innerText.replace(/\n/g,' '):''));
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/cash-recv.png' });
  await p.evaluate(()=>UI.close());
  // 付款单
  await p.evaluate(()=>{ openPage('ap.pay'); openDoc('pay','new'); });
  await p.waitForTimeout(300);
  await p.evaluate(()=>{ document.getElementById('fld_supplierId').value='s1'; onHeaderChange('fld_supplierId'); });
  await p.evaluate(()=>openSrcPicker('pay')); await p.waitForTimeout(300);
  console.log('PAY_SP_ROWS', await p.evaluate(()=>document.querySelectorAll('#spTable tbody tr').length));
  console.log('PAY_TABS', await p.evaluate(()=>[...document.querySelectorAll('.sp-tabs span')].map(x=>x.textContent).join('|')));
  await p.evaluate(()=>spGoTab('woFee')); await p.waitForTimeout(250);
  console.log('PAY_WOFEE_ROWS', await p.evaluate(()=>document.querySelectorAll('#spTable tbody tr').length));
  await p.evaluate(()=>spGoTab('pin')); await p.waitForTimeout(200);
  await p.evaluate(()=>spAll(true)); await p.waitForTimeout(150);
  await p.evaluate(()=>spConfirm()); await p.waitForTimeout(300);
  await p.evaluate(()=>{ addSubLine('pay'); }); await p.waitForTimeout(250);
  await p.evaluate(()=>{ document.getElementById('sb_0_accountId').value='a1'; document.getElementById('sb_0_amt').value='20000'; onSubChange('pay'); });
  await p.evaluate(()=>autoWriteOff('pay')); await p.waitForTimeout(250);
  console.log('PAY_WO', await p.evaluate(()=>UI._curDoc.lines.map(l=>l.thisAmt).join(',')));
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/cash-pay.png' });
  await p.evaluate(()=>UI.close());
  // 列表页
  await p.evaluate(()=>{ openPage('ar.recv'); }); await p.waitForTimeout(250);
  await p.screenshot({ path:'C:/Users/song/Desktop/ERP/build/cash-list.png' });
  console.log('ERRORS', errs.length); errs.slice(0,10).forEach(e=>console.log('  ',e));
  await b.close();
})();
