/* =======================================================================
 * 委外管理模块（二）：报表 / 委外成本核算 / 成本构成分析
 * =====================================================================*/

/* ---------------- 1. 报表取数 ---------------- */
/** 委外产品明细：入库 − 退货 */
function woProductRows(f){
  const out=[];
  docSet('woIn').forEach(d=>{
    if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{
      out.push({kind:'入库',code:d.code,date:d.date,woCode:d.woCode||'',supplierName:Find.suppName(d.supplierId),
        itemName:l.name||Find.itemName(l.itemId),itemCode:(Find.item(l.itemId)||{}).code||'',
        spec:l.spec||Find.itemSpec(l.itemId),unit:l.unit||Find.itemUnit(l.itemId),
        qty:U.num(l.qty),price:U.num(l.price),amount:U.num(l.amount)});
    });
  });
  docSet('woInRet').forEach(d=>{
    if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{
      out.push({kind:'退货',code:d.code,date:d.date,woCode:d.woCode||'',supplierName:Find.suppName(d.supplierId),
        itemName:l.name||Find.itemName(l.itemId),itemCode:(Find.item(l.itemId)||{}).code||'',
        spec:l.spec||Find.itemSpec(l.itemId),unit:l.unit||Find.itemUnit(l.itemId),
        qty:-U.num(l.qty),price:U.num(l.price),amount:-U.num(l.amount)});
    });
  });
  return out.sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.code).localeCompare(String(b.code)));
}
/** 委外材料明细：发料 − 退料 */
function woMaterialRows(){
  const out=[];
  docSet('woIssue').forEach(d=>{
    if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{
      out.push({kind:'发料',code:d.code,date:d.date,woCode:d.woCode||'',supplierName:Find.suppName(d.supplierId),
        itemName:l.name||Find.itemName(l.itemId),spec:l.spec||Find.itemSpec(l.itemId),unit:l.unit||Find.itemUnit(l.itemId),
        qty:U.num(l.qty),price:U.num(l.price),amount:U.num(l.amount)});
    });
  });
  docSet('woRet').forEach(d=>{
    if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{
      out.push({kind:'退料',code:d.code,date:d.date,woCode:d.woCode||'',supplierName:Find.suppName(d.supplierId),
        itemName:l.name||Find.itemName(l.itemId),spec:l.spec||Find.itemSpec(l.itemId),unit:l.unit||Find.itemUnit(l.itemId),
        qty:-U.num(l.qty),price:U.num(l.price),amount:-U.num(l.amount)});
    });
  });
  return out.sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.code).localeCompare(String(b.code)));
}
/** 加工单跟踪 */
function woTrackRows(){
  return docSet('wo').filter(d=>d.status==='已审核'||d.status==='已关闭').map(w=>{
    const inQty=woInQty(w.code), inAmt=woInAmt(w.code), fee=woFeeAmt(w.code);
    return {code:w.code,date:w.date,supplierName:Find.suppName(w.supplierId),itemName:Find.itemName(w.itemId),
      planQty:U.num(w.planQty),issueAmt:woIssuedAmt(w.code),inQty:inQty,inAmt:inAmt,feeAmt:fee,
      paidAmt:docSet('woFee').filter(x=>x.status==='已审核'&&x.woCode===w.code).reduce((a,x)=>a+arpPayOf(x.code),0),
      rate:woInRate(w),stage:woStage(w)};
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function woInAmt(woCode){
  let s=0;
  docSet('woIn').forEach(d=>{ if(d.status==='已审核'&&d.woCode===woCode) s+=U.sum(d.lines||[],'amount'); });
  docSet('woInRet').forEach(d=>{ if(d.status==='已审核'&&d.woCode===woCode) s-=U.sum(d.lines||[],'amount'); });
  return +s.toFixed(2);
}
/** 加工费明细 */
function woFeeRows(){
  const out=[];
  docSet('woFee').forEach(d=>{
    if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{
      out.push({kind:'加工费',code:d.code,date:d.date,period:d.period||'',woCode:d.woCode||'',
        supplierName:Find.suppName(d.supplierId),feeItem:l.feeItem||'加工费',itemName:l.name||Find.itemName(l.itemId),
        qty:U.num(l.qty),price:U.num(l.price),amount:U.num(l.amount),paid:arpPayOf(d.code)});
    });
  });
  docSet('woFeeRet').forEach(d=>{
    if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{
      out.push({kind:'退货冲减',code:d.code,date:d.date,period:'',woCode:d.woCode||'',
        supplierName:Find.suppName(d.supplierId),feeItem:l.feeItem||'加工费',itemName:l.name||Find.itemName(l.itemId),
        qty:-U.num(l.qty),price:U.num(l.price),amount:-U.num(l.amount),paid:0});
    });
  });
  return out.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
}
/** 加工执行明细：加工单 × 材料 */
function woExecRows(){
  const out=[];
  docSet('wo').filter(d=>d.status==='已审核').forEach(w=>{
    (w.lines||[]).forEach(l=>{
      const req=U.num(l.reqQty), got=woIssuedQty(w.code,l.itemId);
      out.push({woCode:w.code,supplierName:Find.suppName(w.supplierId),itemName:Find.itemName(w.itemId),
        matName:l.name||Find.itemName(l.itemId),unit:l.unit||Find.itemUnit(l.itemId),
        reqQty:req,issuedQty:got,remain:+(req-got).toFixed(4),
        rate:req>0?+(got/req*100).toFixed(1):0});
    });
  });
  return out.sort((a,b)=>String(a.woCode).localeCompare(String(b.woCode)));
}
/** 加工执行汇总：按供应商 */
function woExecSumRows(){
  const map={};
  docSet('wo').filter(d=>d.status==='已审核').forEach(w=>{
    const k=w.supplierId||'—';
    const o=map[k]||(map[k]={supplierName:Find.suppName(w.supplierId),orders:0,planQty:0,inQty:0,matAmt:0,feeAmt:0});
    o.orders++; o.planQty+=U.num(w.planQty); o.inQty+=woInQty(w.code);
    o.matAmt+=woIssuedAmt(w.code); o.feeAmt+=woFeeAmt(w.code);
  });
  return Object.values(map).map(o=>{
    const total=+(o.matAmt+o.feeAmt).toFixed(2);
    const unit=o.inQty>0?+(total/o.inQty).toFixed(2):0;
    return Object.assign(o,{totalAmt:total,unitCost:unit,
      rate:o.planQty>0?+(o.inQty/o.planQty*100).toFixed(1):0});
  }).sort((a,b)=>b.totalAmt-a.totalAmt);
}

/* ---------------- 2. 委外成本核算 ---------------- */
/** 按加工单归集：入库数量、材料成本、加工费、单位成本 */
function woCostRows(period){
  const rows=[];
  docSet('wo').forEach(w=>{
    if(w.status!=='已审核'&&w.status!=='已关闭') return;
    const inDocs=docSet('woIn').filter(d=>d.status==='已审核'&&d.woCode===w.code);
    if(!inDocs.length) return;
    if(period&&!inDocs.some(d=>String(d.date).slice(0,7)===period)) return;
    const inQty=woInQty(w.code);
    if(inQty<=0) return;
    const mat=woIssuedAmt(w.code), fee=woFeeAmt(w.code);
    const total=+(mat+fee).toFixed(2);
    const unit=inQty>0?+(total/inQty).toFixed(2):0;
    const unitMat=inQty>0?+(mat/inQty).toFixed(2):0;
    const unitFee=inQty>0?+(fee/inQty).toFixed(2):0;
    const old=(DB.woRuns[period]&&DB.woRuns[period].rows||[]).find(x=>x.woCode===w.code);
    rows.push({woCode:w.code,itemName:Find.itemName(w.itemId),itemCode:(Find.item(w.itemId)||{}).code||'',
      supplierName:Find.suppName(w.supplierId),inQty:inQty,mat:mat,fee:fee,total:total,
      unitMat:unitMat,unitFee:unitFee,unit:unit,
      lastUnit:old?old.unit:null,diff:old?+(unit-old.unit).toFixed(2):null});
  });
  return rows.sort((a,b)=>String(a.woCode).localeCompare(String(b.woCode)));
}
function woNowPd(){ return (U.date()||'').slice(0,7); }

/** 执行核算：把实际单位成本回写到入库单 */
function woCostRun(){
  const st=App.woState||(App.woState={period:woNowPd()});
  const period=st.period||woNowPd();
  if(!/^\d{4}-\d{2}$/.test(period)) return UI.toast('核算期间格式应为 YYYY-MM','err');
  const rows=woCostRows(period);
  if(!rows.length) return UI.toast('期间 '+period+' 没有可核算的委外入库单','warn');
  let back=0;
  rows.forEach(r=>{
    docSet('woIn').forEach(d=>{
      if(d.status!=='已审核'||d.woCode!==r.woCode) return;
      if(String(d.date).slice(0,7)!==period) return;
      (d.lines||[]).forEach(l=>{
        l.price=r.unit; l.amount=+(U.num(l.qty)*r.unit).toFixed(2);
      });
      back++;
    });
  });
  DB.woRuns[period]={at:new Date().toLocaleString('sv-SE').replace('T',' '),period:period,rows:rows};
  logOp('核算','wo.cost',period,'委外成本核算 '+rows.length+' 张加工单，回写 '+back+' 张入库单');
  notify('委外成本核算完成：期间 '+period+'，'+rows.length+' 张加工单，回写 '+back+' 张入库单');
  UI.toast('核算完成：'+rows.length+' 张加工单，单位成本已回写到 '+back+' 张入库单','ok');
  App.rerender();
}

/* ---------------- 3. 报表页面 ---------------- */
function woRptProductPage(){
  const f=App.filters['wo.rptProduct']||(App.filters['wo.rptProduct']={kw:''});
  const all=woProductRows(), list=all.filter(r=>!f.kw||U.like(r.code+r.woCode+r.supplierName+r.itemName,r.kw));
  const qty=U.sum(list,'qty'), amt=U.sum(list,'amount');
  let h='<div class="page">'+pageHead('委外产品明细表','逐行列出委外加工件的入库与退货，数量与金额已互相抵减。用于核对供应商交付数量与加工件成本。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
    kpi('','明细行数',list.length+' 行','','入库 + 退货','')+
    kpi('','净入库数量',U.q(qty),'','退货已抵减','t')+
    kpi('','净入库金额',U.n(amt),'元','按单据成本单价','')+
    kpi('','平均单位成本',U.n(qty>0?amt/qty:0),'元','金额 ÷ 数量','r')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>委外产品明细</b><span class="su">'+list.length+' 行</span><div class="spacer"></div>'+
    '<input class="inp w200" placeholder="单号 / 加工单 / 供应商 / 加工件" value="'+U.h(f.kw)+'" onchange="App.setFilter(\'wo.rptProduct\',\'kw\',this.value)">'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  h+=UI.table({id:'wortproduct',rows:list,pageSize:25,
    emptyTitle:'暂无委外入库记录',emptyDesc:'委外产品入库单审核后，这里会出现逐行明细。',
    cols:[{k:'kind',label:'类型',w:'76px',fmt:v=>'<span class="tag '+(v==='入库'?'t-green':'t-red')+'">'+v+'</span>'},
      {k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'woCode',label:'加工单',w:'140px'},
      {k:'supplierName',label:'供应商'},{k:'itemCode',label:'加工件编码',w:'118px'},{k:'itemName',label:'加工件'},
      {k:'qty',label:'数量',align:'num',w:'86px',fmt:v=>U.q(v)},
      {k:'price',label:'成本单价',align:'num',w:'96px',fmt:v=>U.n(v)},
      {k:'amount',label:'金额',align:'num',fmt:v=>U.n(v)}]});
  h+='</div></div>';
  return h;
}

function woRptMaterialPage(){
  const f=App.filters['wo.rptMaterial']||(App.filters['wo.rptMaterial']={kw:''});
  const all=woMaterialRows(), list=all.filter(r=>!f.kw||U.like(r.code+r.woCode+r.supplierName+r.itemName,r.kw));
  const amt=U.sum(list,'amount');
  let h='<div class="page">'+pageHead('委外材料明细表','逐行列出委外发料与退料，发料金额减退料金额等于该加工单实际耗用的材料成本。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
    kpi('','明细行数',list.length+' 行','','发料 + 退料','')+
    kpi('','发料金额',U.n(U.sum(list.filter(r=>r.kind==='发料'),'amount')),'元','已审核发料单','t')+
    kpi('','退料金额',U.n(U.sum(list.filter(r=>r.kind==='退料'),'amount')),'元','已审核退料单','r')+
    kpi('','净材料成本',U.n(amt),'元','发料 − 退料','')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>委外材料明细</b><span class="su">'+list.length+' 行</span><div class="spacer"></div>'+
    '<input class="inp w200" placeholder="单号 / 加工单 / 材料" value="'+U.h(f.kw)+'" onchange="App.setFilter(\'wo.rptMaterial\',\'kw\',this.value)">'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  h+=UI.table({id:'wortmaterial',rows:list,pageSize:25,
    emptyTitle:'暂无委外发料记录',emptyDesc:'委外发料单审核后，这里会出现逐行明细。',
    cols:[{k:'kind',label:'类型',w:'76px',fmt:v=>'<span class="tag '+(v==='发料'?'t-blue':'t-orange')+'">'+v+'</span>'},
      {k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'woCode',label:'加工单',w:'140px'},
      {k:'supplierName',label:'供应商'},{k:'itemName',label:'材料'},{k:'spec',label:'规格'},
      {k:'qty',label:'数量',align:'num',w:'86px',fmt:v=>U.q(v)},{k:'unit',label:'单位',w:'58px'},
      {k:'price',label:'单价',align:'num',w:'92px',fmt:v=>U.n(v)},
      {k:'amount',label:'金额',align:'num',fmt:v=>U.n(v)}]});
  h+='</div></div>';
  return h;
}

function woRptTrackPage(){
  const f=App.filters['wo.rptTrack']||(App.filters['wo.rptTrack']={kw:''});
  const all=woTrackRows(), list=all.filter(r=>!f.kw||U.like(r.code+r.supplierName+r.itemName,r.kw));
  let h='<div class="page">'+pageHead('委外加工单跟踪表','一张加工单一行，把发料、入库、加工费、付款四条进度放在一起看。入库率不到 100% 说明还没交完。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
    kpi('','加工单',list.length+' 张','','已审核','')+
    kpi('','委外数量',U.q(U.sum(list,'planQty')),'','计划总量','t')+
    kpi('','已入库',U.q(U.sum(list,'inQty')),'','含退货抵减','')+
    kpi('','应付加工费',U.n(U.sum(list,'feeAmt')),'元','已确认加工费','r')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>加工单执行进度</b><span class="su">'+list.length+' 张</span><div class="spacer"></div>'+
    '<input class="inp w200" placeholder="加工单 / 供应商 / 加工件" value="'+U.h(f.kw)+'" onchange="App.setFilter(\'wo.rptTrack\',\'kw\',this.value)">'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  h+=UI.table({id:'worttrack',rows:list,pageSize:25,
    emptyTitle:'暂无委外加工单',emptyDesc:'新增并审核委外加工单后，这里会显示执行进度。',
    cols:[{k:'code',label:'加工单号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'supplierName',label:'供应商'},
      {k:'itemName',label:'加工件'},{k:'planQty',label:'委外数量',align:'num',w:'92px',fmt:v=>U.q(v)},
      {k:'issueAmt',label:'已发料',align:'num',w:'100px',fmt:v=>U.n(v)},
      {k:'inQty',label:'已入库',align:'num',w:'90px',fmt:v=>U.q(v)},
      {k:'rate',label:'入库率',align:'num',w:'90px',fmt:v=>'<span style="color:'+(v>=100?'#0a7d4f':'#b0781e')+'">'+v+'%</span>'},
      {k:'feeAmt',label:'加工费',align:'num',w:'100px',fmt:v=>U.n(v)},
      {k:'paidAmt',label:'已付款',align:'num',w:'100px',fmt:v=>U.n(v)},
      {k:'stage',label:'执行状态',w:'96px',fmt:v=>'<span class="tag '+(v==='已完工'?'t-green':v==='已审核'?'t-blue':'t-orange')+'">'+U.h(v)+'</span>'}]});
  h+='</div></div>';
  return h;
}

function woRptFeePage(){
  const f=App.filters['wo.rptFee']||(App.filters['wo.rptFee']={kw:''});
  const all=woFeeRows(), list=all.filter(r=>!f.kw||U.like(r.code+r.woCode+r.supplierName+r.feeItem,r.kw));
  const amt=U.sum(list,'amount'), paid=U.sum(list,'paid');
  let h='<div class="page">'+pageHead('委外加工费用明细表','按单据逐行列出加工费与退货冲减。已付款列来自付款单核销结果，未付部分即委外加工费应付余额。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
    kpi('','明细行数',list.length+' 行','','含退货冲减','')+
    kpi('','加工费合计',U.n(amt),'元','净额（冲减后）','t')+
    kpi('','已付款',U.n(paid),'元','付款单核销','')+
    kpi('','未付余额',U.n(amt-paid),'元','应付余额','r')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>加工费明细</b><span class="su">'+list.length+' 行</span><div class="spacer"></div>'+
    '<input class="inp w200" placeholder="单号 / 加工单 / 供应商" value="'+U.h(f.kw)+'" onchange="App.setFilter(\'wo.rptFee\',\'kw\',this.value)">'+
    '<button class="btn" onclick="App.rerender()">刷新</button><button class="btn pri" onclick="openPage(\'ap.pay\')">去付款</button></div>';
  h+=UI.table({id:'wortfee',rows:list,pageSize:25,
    emptyTitle:'暂无加工费记录',emptyDesc:'委外加工费用单审核后，这里会出现明细。',
    cols:[{k:'kind',label:'类型',w:'92px',fmt:v=>'<span class="tag '+(v==='加工费'?'t-green':'t-red')+'">'+v+'</span>'},
      {k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'period',label:'期间',w:'90px'},
      {k:'woCode',label:'加工单',w:'140px'},{k:'supplierName',label:'供应商'},{k:'feeItem',label:'费用项目',w:'110px'},
      {k:'qty',label:'数量',align:'num',w:'86px',fmt:v=>U.q(v)},
      {k:'price',label:'单价',align:'num',w:'92px',fmt:v=>U.n(v)},
      {k:'amount',label:'金额',align:'num',fmt:v=>U.n(v)},
      {k:'paid',label:'已付款',align:'num',fmt:v=>U.n(v)}]});
  h+='</div></div>';
  return h;
}

function woRptExecPage(){
  const f=App.filters['wo.rptExec']||(App.filters['wo.rptExec']={kw:''});
  const all=woExecRows(), list=all.filter(r=>!f.kw||U.like(r.woCode+r.supplierName+r.itemName+r.matName,r.kw));
  const req=U.sum(list,'reqQty'), got=U.sum(list,'issuedQty');
  let h='<div class="page">'+pageHead('委外加工执行明细表','加工单的每种材料一行：应发多少、已发多少、还差多少。差额大于 0 说明材料还没发齐，加工件不该入库。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
    kpi('','材料行数',list.length+' 行','','加工单 × 材料','')+
    kpi('','应发数量',U.q(req),'','按 BOM 计算','t')+
    kpi('','已发数量',U.q(got),'','发料 − 退料','')+
    kpi('','齐套率',(req>0?(got/req*100).toFixed(1):'0')+' %','','已发 ÷ 应发','r')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>材料执行情况</b><span class="su">'+list.length+' 行</span><div class="spacer"></div>'+
    '<input class="inp w200" placeholder="加工单 / 加工件 / 材料" value="'+U.h(f.kw)+'" onchange="App.setFilter(\'wo.rptExec\',\'kw\',this.value)">'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  h+=UI.table({id:'wortexec',rows:list,pageSize:25,
    emptyTitle:'暂无执行数据',emptyDesc:'委外加工单审核后，这里按材料展示应发与已发。',
    cols:[{k:'woCode',label:'加工单',w:'146px'},{k:'supplierName',label:'供应商'},{k:'itemName',label:'加工件'},
      {k:'matName',label:'材料'},{k:'unit',label:'单位',w:'56px'},
      {k:'reqQty',label:'应发',align:'num',w:'90px',fmt:v=>U.q(v)},
      {k:'issuedQty',label:'已发',align:'num',w:'90px',fmt:v=>U.q(v)},
      {k:'remain',label:'未发',align:'num',w:'90px',fmt:v=>v>0.0001?'<b style="color:#c0272d">'+U.q(v)+'</b>':'<span style="color:#0a7d4f">0</span>'},
      {k:'rate',label:'齐套率',align:'num',w:'92px',fmt:v=>v+'%'}]});
  h+='</div></div>';
  return h;
}

function woRptExecSumPage(){
  const rows=woExecSumRows();
  let h='<div class="page">'+pageHead('委外加工执行汇总表','按供应商汇总：接了多少单、交了多少件、耗了多少材料、付了多少加工费，算出这家供应商的平均加工成本。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
    kpi('','供应商数',rows.length+' 家','','有委外业务','')+
    kpi('','加工单数',U.sum(rows,'orders')+' 张','','已审核','t')+
    kpi('','入库数量',U.q(U.sum(rows,'inQty')),'','已入库 − 退货','')+
    kpi('','材料 + 加工费',U.n(U.sum(rows,'totalAmt')),'元','委外总投入','r')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>供应商执行汇总</b><span class="su">'+rows.length+' 家</span><div class="spacer"></div>'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  h+=UI.table({id:'wortexecsum',rows:rows,pageSize:20,
    emptyTitle:'暂无委外业务',emptyDesc:'审核委外加工单后按供应商汇总。',
    cols:[{k:'supplierName',label:'供应商'},{k:'orders',label:'加工单',align:'num',w:'84px'},
      {k:'planQty',label:'委外数量',align:'num',w:'96px',fmt:v=>U.q(v)},
      {k:'inQty',label:'已入库',align:'num',w:'94px',fmt:v=>U.q(v)},
      {k:'rate',label:'入库率',align:'num',w:'90px',fmt:v=>v+'%'},
      {k:'matAmt',label:'材料成本',align:'num',w:'110px',fmt:v=>U.n(v)},
      {k:'feeAmt',label:'加工费',align:'num',w:'104px',fmt:v=>U.n(v)},
      {k:'totalAmt',label:'合计',align:'num',w:'110px',fmt:v=>'<b>'+U.n(v)+'</b>'},
      {k:'unitCost',label:'平均单位成本',align:'num',w:'120px',fmt:v=>U.n(v)}]});
  h+='</div></div>';
  return h;
}

/* ---------------- 4. 委外成本核算页面 ---------------- */
function woCostPage(){
  const st=App.woState||(App.woState={period:woNowPd()});
  const period=st.period||woNowPd();
  const rows=woCostRows(period);
  const inQty=U.sum(rows,'inQty'), mat=U.sum(rows,'mat'), fee=U.sum(rows,'fee'), total=U.sum(rows,'total');
  const ran=(DB.woRuns||{})[period];
  let h='<div class="page">'+pageHead('委外成本核算',
    '把每张委外加工单的「材料成本 + 加工费」除以入库数量，得到加工件实际单位成本，并回写到该期间的委外产品入库单。材料成本取发料减退料，加工费取已审核的委外加工费用。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(5,1fr)">'+
    kpi('','核算期间',U.h(period),'','','')+
    kpi('','加工单',rows.length+' 张','','有入库记录','t')+
    kpi('','入库数量',U.q(inQty),'','已入库 − 退货','')+
    kpi('','成本合计',U.n(total),'元','材料 '+U.n(mat)+' + 加工费 '+U.n(fee),'')+
    kpi('','平均单位成本',U.n(inQty>0?total/inQty:0),'元','合计 ÷ 数量','r')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>核算参数</b><div class="spacer"></div>'+
    '<span class="su">核算期间</span><input class="inp w120" value="'+U.h(period)+'" placeholder="YYYY-MM" onchange="App.woState.period=this.value;App.rerender()">'+
    '<button class="btn pri" onclick="woCostRun()">执行核算</button>'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  h+='<div class="hint" style="margin:0 0 8px">上一次核算：'+(ran?U.h(ran.at)+'，'+ran.rows.length+' 张加工单':'尚未核算')+
    '。核算只影响单据金额，已过账的库存结存金额不追溯调整，差额体现在本期成本差异里。</div>';
  h+=UI.table({id:'wocost',rows:rows,pageSize:25,
    emptyTitle:'该期间没有可核算的委外入库',
    emptyDesc:'先做「委外产品入库单」并审核，或换一个核算期间。',
    cols:[{k:'woCode',label:'加工单',w:'146px'},{k:'itemCode',label:'加工件编码',w:'118px'},{k:'itemName',label:'加工件'},
      {k:'supplierName',label:'供应商'},{k:'inQty',label:'入库数量',align:'num',w:'94px',fmt:v=>U.q(v)},
      {k:'mat',label:'材料成本',align:'num',w:'110px',fmt:v=>U.n(v)},
      {k:'fee',label:'加工费',align:'num',w:'104px',fmt:v=>U.n(v)},
      {k:'total',label:'成本合计',align:'num',w:'110px',fmt:v=>'<b>'+U.n(v)+'</b>'},
      {k:'unitMat',label:'单位材料',align:'num',w:'96px',fmt:v=>U.n(v)},
      {k:'unitFee',label:'单位加工费',align:'num',w:'104px',fmt:v=>U.n(v)},
      {k:'unit',label:'单位成本',align:'num',w:'100px',fmt:v=>'<b style="color:#1f3a5f">'+U.n(v)+'</b>'},
      {k:'diff',label:'较上次',align:'num',w:'92px',fmt:v=>v==null?'—':(Math.abs(v)<0.005?'0.00':'<span style="color:'+(v>0?'#c0272d':'#0a7d4f')+'">'+(v>0?'+':'')+U.n(v)+'</span>')}]});
  h+='</div>';
  h+='<div class="card"><div class="toolbar"><b>本期成本闭环</b></div>'+
    '<table class="tb" style="width:100%"><thead><tr><th>环节</th><th>取数来源</th><th class="num">金额</th><th>说明</th></tr></thead><tbody>'+
    '<tr><td>材料成本</td><td>委外发料单 − 委外退料单</td><td class="num">'+U.n(mat)+'</td><td>按发料时的库存成本单价</td></tr>'+
    '<tr><td>加工费</td><td>委外加工费用 − 加工费（退货）</td><td class="num">'+U.n(fee)+'</td><td>审核后形成应付，付款单核销</td></tr>'+
    '<tr><td><b>成本合计</b></td><td>—</td><td class="num"><b>'+U.n(total)+'</b></td><td>材料 + 加工费</td></tr>'+
    '<tr><td>入库数量</td><td>委外产品入库单 − 退货单</td><td class="num">'+U.q(inQty)+'</td><td>—</td></tr>'+
    '<tr><td><b>单位成本</b></td><td>成本合计 ÷ 入库数量</td><td class="num"><b>'+U.n(inQty>0?total/inQty:0)+'</b></td><td>回写到入库单成本单价</td></tr>'+
    '</tbody></table></div>';
  h+='</div>';
  return h;
}

function woCostQueryPage(){
  const st=App.woState||(App.woState={period:woNowPd()});
  const keys=Object.keys(DB.woRuns||{}).sort().reverse();
  const period=st.qPeriod||(keys[0]||woNowPd());
  const run=(DB.woRuns||{})[period];
  let h='<div class="page">'+pageHead('委外成本核算结果查询','按期间查看已固化的核算结果。核算结果一旦生成就会留档，后续单据变动不会改历史结果。');
  h+='<div class="card"><div class="toolbar"><b>核算批次</b><span class="su">'+keys.length+' 个期间</span><div class="spacer"></div>'+
    '<select class="sel" onchange="App.woState.qPeriod=this.value;App.rerender()">'+
    (keys.length?keys.map(k=>'<option value="'+U.h(k)+'"'+(k===period?' selected':'')+'>'+U.h(k)+'</option>').join(''):'<option value="">暂无</option>')+
    '</select><button class="btn" onclick="App.rerender()">刷新</button></div>';
  if(!run){
    h+='<div class="empty" style="padding:36px"><div class="et">还没有核算结果</div><div class="es">到「委外成本核算」选好期间点「执行核算」，结果会出现在这里。</div>'+
      '<div style="margin-top:12px"><button class="btn pri" onclick="openPage(\'wo.cost\')">去核算</button></div></div>';
  } else {
    const inQty=U.sum(run.rows,'inQty'), total=U.sum(run.rows,'total');
    h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
      kpi('','核算时间',U.h(run.at),'','','')+kpi('','加工单',run.rows.length+' 张','','','t')+
      kpi('','入库数量',U.q(inQty),'','','')+kpi('','单位成本',U.n(inQty>0?total/inQty:0),'元','加权平均','r')+'</div>';
    h+=UI.table({id:'wocostq',rows:run.rows,pageSize:30,
      cols:[{k:'woCode',label:'加工单',w:'146px'},{k:'itemName',label:'加工件'},{k:'supplierName',label:'供应商'},
        {k:'inQty',label:'入库数量',align:'num',w:'94px',fmt:v=>U.q(v)},
        {k:'mat',label:'材料成本',align:'num',w:'110px',fmt:v=>U.n(v)},
        {k:'fee',label:'加工费',align:'num',w:'104px',fmt:v=>U.n(v)},
        {k:'total',label:'合计',align:'num',w:'110px',fmt:v=>U.n(v)},
        {k:'unit',label:'单位成本',align:'num',w:'100px',fmt:v=>'<b>'+U.n(v)+'</b>'}]});
  }
  h+='</div></div>';
  return h;
}

function woCostDetailPage(){
  const st=App.woState||(App.woState={period:woNowPd()});
  const period=st.dPeriod||woNowPd();
  const rows=woCostRows(period).map(r=>{
    const mi=r.total>0?+(r.mat/r.total*100).toFixed(1):0;
    const fi=r.total>0?+(r.fee/r.total*100).toFixed(1):0;
    return Object.assign({},r,{matPct:mi,feePct:fi});
  });
  const mat=U.sum(rows,'mat'), fee=U.sum(rows,'fee'), total=U.sum(rows,'total');
  let h='<div class="page">'+pageHead('委外成本构成明细表','把单位成本拆成「材料」和「加工费」两段，看这家供应商的钱主要花在料上还是工上。材料占比高说明 BOM 用量或料价有问题，加工费占比高说明加工单价偏高。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
    kpi('','核算期间',U.h(period),'','','')+
    kpi('','材料成本',U.n(mat),'元',(total>0?(mat/total*100).toFixed(1):'0')+'% 占比','t')+
    kpi('','加工费',U.n(fee),'元',(total>0?(fee/total*100).toFixed(1):'0')+'% 占比','r')+
    kpi('','成本合计',U.n(total),'元','材料 + 加工费','')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>成本构成</b><span class="su">'+rows.length+' 张加工单</span><div class="spacer"></div>'+
    '<input class="inp w120" value="'+U.h(period)+'" placeholder="YYYY-MM" onchange="App.woState.dPeriod=this.value;App.rerender()">'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  h+=UI.table({id:'wocostdetail',rows:rows,pageSize:25,
    emptyTitle:'该期间没有委外入库',emptyDesc:'换一个期间，或先做委外产品入库。',
    cols:[{k:'woCode',label:'加工单',w:'146px'},{k:'itemName',label:'加工件'},{k:'supplierName',label:'供应商'},
      {k:'inQty',label:'入库数量',align:'num',w:'94px',fmt:v=>U.q(v)},
      {k:'unitMat',label:'单位材料',align:'num',w:'100px',fmt:v=>U.n(v)},
      {k:'unitFee',label:'单位加工费',align:'num',w:'108px',fmt:v=>U.n(v)},
      {k:'unit',label:'单位成本',align:'num',w:'100px',fmt:v=>'<b>'+U.n(v)+'</b>'},
      {k:'matPct',label:'材料占比',align:'num',w:'96px',fmt:v=>v+'%'},
      {k:'feePct',label:'加工费占比',align:'num',w:'108px',fmt:v=>v+'%'},
      {k:'total',label:'成本合计',align:'num',w:'112px',fmt:v=>U.n(v)}]});
  h+='<div class="hint" style="margin-top:8px">口径：单位材料 = 材料成本 ÷ 入库数量，单位加工费 = 加工费 ÷ 入库数量。加工费尚未结算的加工单，单位成本会偏低，结算后重跑核算即可修正。</div>';
  h+='</div></div>';
  return h;
}

/* ---------------- 5. 页面注册 ---------------- */
const WO_PAGES={
  'wo.rptProduct':woRptProductPage,'wo.rptMaterial':woRptMaterialPage,
  'wo.rptTrack':woRptTrackPage,'wo.rptFee':woRptFeePage,
  'wo.rptExec':woRptExecPage,'wo.rptExecSum':woRptExecSumPage,
  'wo.cost':woCostPage,'wo.costq':woCostQueryPage,'wo.costdetail':woCostDetailPage
};
