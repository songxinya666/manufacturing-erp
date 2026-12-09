const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  await p.evaluate(() => {
    DB.items=[{id:'i1',code:'SP00046',name:'智能音箱 成品',spec:'A1',unit:'台',supply:'自制',enabled:true},
              {id:'i2',code:'SP00047',name:'外壳组件',spec:'ABS',unit:'个',supply:'采购',enabled:true}];
    DB.warehouses=[{id:'w1',code:'CK001',name:'南山仓'}];
    DB.docs.bom=[{id:'b1',code:'BOM00003',cat:'成品BOM',version:'V1.0',itemId:'i1',yieldRate:100,skipLevel:'否',status:'已审核',creator:'u1',
      lines:[{itemId:'i2',name:'外壳组件',qty:1,lossRate:2,issueType:'直接领料',whId:'w1',opSeq:'10 组装',keyPart:'是'}]}];
    openPage('dash');
  });
  await p.waitForTimeout(500);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-dash.png' });
  await p.evaluate(() => { openPage('bom.maint'); openDoc('bom','b1'); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-bom-small.png' });
  await p.evaluate(() => UI.close());
  await p.evaluate(() => openPage('inv.qty'));
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/kd-report.png' });
  console.log('OK');
  await b.close();
})();
