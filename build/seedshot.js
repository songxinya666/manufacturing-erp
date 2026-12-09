const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs=[]; p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(1000);

  await p.evaluate(() => {
    DB.items = [
      {id:'i1',code:'SP00046',name:'智能音箱 成品',spec:'A1',unit:'台',supply:'自制',safetyStock:0,salePrice:299,purchPrice:0,enabled:true},
      {id:'i2',code:'SP00047',name:'外壳组件',spec:'ABS 白色',unit:'个',supply:'自制',safetyStock:20,salePrice:0,purchPrice:12,enabled:true},
      {id:'i3',code:'SP00048',name:'主板',spec:'V2.1',unit:'块',supply:'采购',safetyStock:30,salePrice:0,purchPrice:68,enabled:true},
      {id:'i4',code:'SP00049',name:'扬声器单元',spec:'40mm',unit:'个',supply:'采购',safetyStock:50,salePrice:0,purchPrice:9.5,enabled:true},
      {id:'i5',code:'SP00050',name:'ABS 粒子',spec:'757K',unit:'公斤',supply:'采购',safetyStock:100,salePrice:0,purchPrice:14,enabled:true}
    ];
    DB.warehouses=[{id:'w1',code:'CK001',name:'南山仓'},{id:'w2',code:'CK002',name:'成品仓'}];
    DB.stock={'i2|w1|':120,'i3|w1|':40,'i4|w1|':35,'i5|w1|':60};
    DB.docs.bom=[
      {id:'b1',code:'BOM00003',cat:'成品BOM',version:'V1.0',itemId:'i1',yieldRate:100,skipLevel:'否',status:'已审核',creator:'u1',date:U.date(),effDate:'2026-01-01',expDate:'',remark:'智能音箱总装',
        lines:[{itemId:'i2',name:'外壳组件',qty:1,lossRate:2,issueType:'直接领料',whId:'w1',opSeq:'10 组装',keyPart:'是'},
               {itemId:'i3',name:'主板',qty:1,lossRate:1,issueType:'直接领料',whId:'w1',opSeq:'20 电装',keyPart:'是'},
               {itemId:'i4',name:'扬声器单元',qty:2,lossRate:0.5,issueType:'倒冲领料',whId:'w1',opSeq:'30 装配',keyPart:'否'}]},
      {id:'b2',code:'BOM00004',cat:'半成品BOM',version:'V1.0',itemId:'i2',yieldRate:98,skipLevel:'否',status:'已审核',creator:'u1',date:U.date(),remark:'外壳注塑',
        lines:[{itemId:'i5',name:'ABS 粒子',qty:0.35,lossRate:3,issueType:'倒冲领料',whId:'w1',opSeq:'10 注塑',keyPart:'否'}]}
    ];
    DB.docs.so=[{id:'s1',code:'XSDD-20261205-00001',date:U.date(),delivDate:U.addDays(U.date(),15),status:'已审核',creator:'u1',customerId:'',remark:'演示订单',
      lines:[{itemId:'i1',name:'智能音箱 成品',qty:100,doneQty:0,price:299,amount:29900}]}];
    App.mrpStep=1; App.mrpOpt=null; App.mrp=null;
  });

  await p.evaluate(() => openPage('pur.po')); await p.waitForTimeout(350);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-list.png' });

  await p.evaluate(() => { openPage('bom.maint'); openDoc('bom','b1'); }); await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-doc-bom.png' });
  await p.evaluate(() => { UI.close(); bomMultiLevel('b1'); }); await p.waitForTimeout(350);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-bom-tree.png' });
  await p.evaluate(() => UI.close());

  await p.evaluate(() => { App.mrpStep=1; App.mrpOpt=null; openPage('mrp.run'); }); await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-mrp1.png' });
  console.log('DEM_ROWS', await p.evaluate(() => TBL['mrp_dem'] ? TBL['mrp_dem'].opt.rows.length : -1));
  await p.evaluate(() => mrpCalc()); await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-mrp2.png' });
  console.log('SUG', await p.evaluate(() => App.mrp ? App.mrp.suggestions.length : -1));
  await p.evaluate(() => { App.mrpStep=3; App.rerender(); }); await p.waitForTimeout(350);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-mrp3.png' });

  // 采购入库单（看费用及付款风格的分区）
  await p.evaluate(() => { openPage('pur.pin'); openDoc('pin','new'); }); await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-doc-pin.png' });
  await p.evaluate(() => UI.close());

  console.log('ERRORS', errs.length); errs.slice(0,10).forEach(e=>console.log('  ',e));
  await b.close();
})();
