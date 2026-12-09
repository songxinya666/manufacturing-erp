const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  await p.goto('file:///C:/Users/song/Desktop/ERP/index.html'); await p.waitForTimeout(900);
  await p.evaluate(() => {
    // 造一小批数据让报表有内容
    DB.items=[{id:'i1',code:'SP1',name:'成品',unit:'台',supply:'自制',enabled:true,safetyStock:5},
              {id:'i2',code:'SP2',name:'子件',unit:'个',supply:'采购',enabled:true,safetyStock:5}];
    DB.customers=[{id:'c1',code:'KH1',name:'客户甲',settle:'月结30天',enabled:true}];
    DB.suppliers=[{id:'s1',code:'GYS1',name:'供应商甲',settle:'月结30天',enabled:true}];
    DB.warehouses=[{id:'w1',code:'CK1',name:'主仓'}];
    const old=U.addDays(U.date(),-60);
    DB.docs.sout=[{id:'o1',code:'XSCK-1',date:old,status:'已审核',creator:'u1',customerId:'c1',amountSum:1000,
      lines:[{itemId:'i1',name:'成品',qty:2,price:500,amount:1000}]}];
    DB.docs.pin=[{id:'p1',code:'CGRK-1',date:old,status:'已审核',creator:'u1',supplierId:'s1',amountSum:800,
      lines:[{itemId:'i2',name:'子件',qty:10,price:80,amount:800}]}];
    DB.docs.so=[{id:'s1',code:'XSDD-1',date:old,status:'已审核',creator:'u1',customerId:'c1',
      lines:[{itemId:'i1',qty:5,doneQty:1,price:500,amount:2500}]}];
    DB.docs.po=[{id:'po1',code:'CGDD-1',date:old,status:'已审核',creator:'u1',supplierId:'s1',
      lines:[{itemId:'i2',qty:10,doneQty:2,price:80,amount:800}]}];
  });
  const bad = await p.evaluate(() => {
    const out=[];
    const scan=(name,cols,rows)=>{
      (rows||[]).slice(0,30).forEach(r=>{
        cols.forEach(c=>{
          const v=r[c.k];
          if(typeof v==='string'&&v.indexOf('<')===0&&!c.raw&&!c.fmt) out.push(name+' / '+c.label);
        });
      });
    };
    Object.keys(REPORT).forEach(k=>{
      try { const cfg=REPORT[k]; const f={from:'',to:'',kw:'',type:'',group:(cfg.groupOpts?cfg.groupOpts[0].v:''),status:''};
        scan('REPORT:'+k,cfg.cols,cfg.rows(f)); } catch(e){ out.push('ERR '+k+': '+e.message); }
    });
    Object.keys(PAGE2DOC).forEach(k=>{
      try { const key=PAGE2DOC[k]; const m=DOC[key]; if(!m||!m.listCols) return;
        const rows=(DB.docs[key]||[]).map(d=>docRow(key,d));
        scan('DOC:'+key,m.listCols,rows); } catch(e){ out.push('ERR '+k+': '+e.message); }
    });
    return [...new Set(out)];
  });
  console.log(bad.length? bad.join('\n') : 'ALL_CLEAN');
  await b.close();
})();
