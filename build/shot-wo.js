const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1540, height: 980 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html');
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    DB.suppliers.push({ id:'s1',code:'SUP01',name:'宁波塑业',settle:'月结30天',enabled:'true' });
    DB.items.push({ id:'i1',code:'SA-01',name:'滤芯组件',spec:'FC-300',unit:'件',supply:'自制',enabled:'true' });
    DB.items.push({ id:'r1',code:'RM-01',name:'HEPA滤纸',spec:'H13',unit:'平米',supply:'采购',purchPrice:28,enabled:'true',defWhId:'w1' });
    DB.items.push({ id:'r2',code:'RM-02',name:'密封胶条',unit:'米',supply:'采购',purchPrice:2.2,enabled:'true',defWhId:'w1' });
    DB.warehouses.push({ id:'w1',code:'WH01',name:'原材料仓' });
    DB.warehouses.push({ id:'w2',code:'WH02',name:'半成品仓' });
    DB.stock['r1|w1|']=500; DB.stockAmt['r1|w1|']=14000;
    DB.stock['r2|w1|']=1000; DB.stockAmt['r2|w1|']=2200;
    const bom=newDoc('bom'); bom.itemId='i1'; bom.version='V1.0'; bom.status='已审核';
    bom.lines=[{itemId:'r1',qty:0.85,lossRate:8,price:28},{itemId:'r2',qty:1.5,lossRate:0,price:2.2}];
    DB.docs.bom.push(bom);
    const wo=newDoc('wo'); wo.date='2026-12-01'; wo.supplierId='s1'; wo.itemId='i1'; wo.bomId=bom.id;
    wo.planQty=100; wo.price=12; wo.needDate='2026-12-15'; wo.whId='w2';
    wo.lines=buildTaskLines(wo,bom); wo.lines.forEach(l=>l.amount=+(l.reqQty*l.price).toFixed(2));
    DB.docs.wo.push(wo); DOC.wo.handlers.submit('wo',wo); DOC.wo.handlers.audit('wo',wo);
  });
  // 菜单：展开委外管理并滚动
  await p.evaluate(() => {
    const ms=[...document.querySelectorAll('.mtitle')];
    const el=ms.find(x=>x.textContent.includes('委外管理'));
    if(el && !el.parentElement.classList.contains('open')) el.click();
  });
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const leaf=document.querySelector('.mleaf[data-k="wo.order"]');
    const box=document.getElementById('menu');
    if(leaf&&box){ const a=leaf.getBoundingClientRect(), b=box.getBoundingClientRect();
      box.scrollTop=box.scrollTop+(a.top-b.top)-240; }
  });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/menu-wo5.png' });

  // 加工单弹窗
  await p.evaluate(() => { const d=DB.docs.wo[0]; openPage('wo.order'); openDoc('wo', d.id); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/wo-doc3.png' });

  // 发料单弹窗（新建 + 带料）
  await p.evaluate(() => { UI.close(); openPage('wo.issue'); openDoc('woIssue','new'); });
  await p.waitForTimeout(250);
  await p.evaluate(() => {
    const s=document.getElementById('fld_woCode');
    s.value=DB.docs.wo[0].code; s.dispatchEvent(new Event('change'));
  });
  await p.waitForTimeout(250);
  await p.evaluate(() => fillByWO('woIssue'));
  await p.waitForTimeout(350);
  await p.screenshot({ path: 'C:/Users/song/Desktop/ERP/build/wo-issue-doc3.png' });
  await b.close(); console.log('done');
})();
