const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs=[]; p.on('pageerror', e=>errs.push('PAGEERROR: '+e.message));
  p.on('console', m=>{ if(m.type()==='error') errs.push('CONSOLE: '+m.text()); });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  await p.evaluate(() => {
    DB.items=[{id:'i1',code:'SP1',name:'成品',unit:'台',supply:'自制',safetyStock:0,enabled:true}];
    DB.docs.po=[{id:'p1',code:'CGDD-1',date:U.date(),status:'已审核',creator:'u1',supplierId:'',lines:[],amountSum:0}];
  });
  // 列表双击
  await p.evaluate(() => openPage('pur.po')); await p.waitForTimeout(300);
  await p.evaluate(() => UI.tblDbl('doc_po',0)); await p.waitForTimeout(350);
  console.log('DBLCLICK_OPEN', await p.evaluate(() => !!document.getElementById('modalBody').querySelector('.docpage')));
  console.log('DOC_BTNS', await p.evaluate(() => [...document.querySelectorAll('.docbar .db')].map(x=>x.textContent.trim()).join('|')));
  // 复制
  const cp = await p.evaluate(() => { copyDoc('po'); return DB.docs.po.length; });
  console.log('COPY_NEW', cp);
  await p.waitForTimeout(300);
  console.log('COPied_TITLE', await p.evaluate(() => document.getElementById('modalTitle').textContent));
  await p.evaluate(() => UI.close());
  // 保存流程：新建 BOM 并保存
  const save = await p.evaluate(() => {
    DB.items.push({id:'i2',code:'SP2',name:'子件',unit:'个',supply:'采购',enabled:true});
    openPage('bom.maint'); openDoc('bom','new');
    const set=(id,v)=>{ const e=document.getElementById(id); if(e){ e.value=v; } };
    set('fld_itemId','i1'); set('fld_yieldRate','100'); set('fld_skipLevel','否');
    saveDoc('bom');
    return { n: DB.docs.bom.length, status: DB.docs.bom[0] && DB.docs.bom[0].status };
  });
  console.log('SAVE_BOM(empty lines should toast)', JSON.stringify(save));
  // 明细行
  const r = await p.evaluate(() => {
    openDoc('bom','new');
    const e=document.getElementById('fld_itemId'); if(e) e.value='i1';
    addLine('bom');
    const l0=UI._curDoc.lines[0]; l0.itemId='i2'; l0.qty=2; l0.issueType='倒冲领料'; l0.whId='';
    const body=document.getElementById('lineBody'); body.innerHTML=lineRowsHTML('bom',UI._curDoc,false);
    saveDoc('bom');
    const d=DB.docs.bom[DB.docs.bom.length-1];
    return { status:d.status, lines:d.lines.length, qty:d.lines[0]&&d.lines[0].qty, issue:d.lines[0]&&d.lines[0].issueType };
  });
  console.log('BOM_SAVED', JSON.stringify(r));
  console.log('ERRORS', errs.length); errs.slice(0,8).forEach(e=>console.log('  ',e));
  await b.close();
})();
