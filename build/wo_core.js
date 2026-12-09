/* =======================================================================
 * 委外管理模块（一）：菜单 / 数据集合 / 加工台账 / 单据定义
 * 与生产管理并列，承接「销售订单 → 委外加工 → 材料发放 → 产品入库 → 加工费 → 成本核算」
 * =====================================================================*/

/* ---------------- 1. 菜单：插在「生产管理」之后 ---------------- */
(function(){
  const WO_MENU={t:'委外管理', ic:'外', groups:[
    {t:'BOM',items:[
      {t:'BOM维护',k:'bom.maint'},{t:'BOM批量修改',k:'bom.batch'},{t:'BOM正向查询',k:'bom.forward'},
      {t:'BOM子件反查',k:'bom.reverse'},{t:'BOM成本查询',k:'bom.cost'}]},
    {t:'委外单据',items:[
      {t:'委外加工单',k:'wo.order'},{t:'委外发料单',k:'wo.issue'},{t:'委外退料单',k:'wo.ret'},
      {t:'委外产品入库单',k:'wo.in'},{t:'委外产品退货单',k:'wo.inret'},
      {t:'委外加工费用',k:'wo.fee'},{t:'委外加工费（退货）',k:'wo.feert'}]},
    {t:'委外报表',items:[
      {t:'委外产品明细表',k:'wo.rptProduct'},{t:'委外材料明细表',k:'wo.rptMaterial'},
      {t:'委外加工单跟踪表',k:'wo.rptTrack'},{t:'委外加工费用明细表',k:'wo.rptFee'},
      {t:'委外加工执行明细表',k:'wo.rptExec'},{t:'委外加工执行汇总表',k:'wo.rptExecSum'}]},
    {t:'委外入库核算',items:[
      {t:'委外成本核算',k:'wo.cost'},{t:'委外成本核算结果查询',k:'wo.costq'},{t:'委外成本构成明细表',k:'wo.costdetail'}]}
  ]};
  const at=MENU.findIndex(m=>m.t==='生产管理');
  if(at>=0) MENU.splice(at+1,0,WO_MENU); else MENU.push(WO_MENU);
  (function walk(m){ (m.items||[]).forEach(i=>PAGE_TITLE[i.k]=i.t);
    (m.groups||[]).forEach(g=>g.items.forEach(i=>PAGE_TITLE[i.k]=i.t)); })(WO_MENU);
  DB.roles.forEach(r=>{ if(r.scopes&&r.scopes.includes('全部')&&!r.scopes.includes('委外管理')) r.scopes.push('委外管理'); });
})();

/* ---------------- 2. 数据集合 ---------------- */
['wo','woIssue','woRet','woIn','woInRet','woFee','woFeeRet'].forEach(k=>docSet(k));
if(!DB.woRuns) DB.woRuns={};
/* 编码规则兜底：恢复旧快照时可能缺新前缀 */
(function(){
  if(!DB.codeRules) DB.codeRules={};
  const P={wo:'WWJG',woIssue:'WWFL',woRet:'WWTL',woIn:'WWRK',woInRet:'WWTH',woFee:'WWFY',woFeeRet:'WWFT'};
  Object.keys(P).forEach(k=>{ if(!DB.codeRules[k]) DB.codeRules[k]={prefix:P[k],datefmt:'YYYYMMDD',len:4,reset:'日'}; });
})();

/* ---------------- 3. 加工台账：发料 / 入库 / 加工费的实时归集 ---------------- */
function woByCode(code){ return docSet('wo').find(x=>x.code===code)||null; }
function woIssuedQty(woCode,itemId){
  if(!woCode) return 0;
  let s=0;
  docSet('woIssue').forEach(d=>{ if(d.status!=='已审核'||d.woCode!==woCode) return;
    (d.lines||[]).forEach(l=>{ if(l.itemId===itemId) s+=U.num(l.qty); }); });
  docSet('woRet').forEach(d=>{ if(d.status!=='已审核'||d.woCode!==woCode) return;
    (d.lines||[]).forEach(l=>{ if(l.itemId===itemId) s-=U.num(l.qty); }); });
  return +s.toFixed(4);
}
function woInQty(woCode){
  if(!woCode) return 0;
  let s=0;
  docSet('woIn').forEach(d=>{ if(d.status==='已审核'&&d.woCode===woCode) s+=U.sum(d.lines||[],'qty'); });
  docSet('woInRet').forEach(d=>{ if(d.status==='已审核'&&d.woCode===woCode) s-=U.sum(d.lines||[],'qty'); });
  return +s.toFixed(4);
}
function woIssuedAmt(woCode){
  let s=0;
  docSet('woIssue').forEach(d=>{ if(d.status==='已审核'&&d.woCode===woCode) s+=U.sum(d.lines||[],'amount'); });
  docSet('woRet').forEach(d=>{ if(d.status==='已审核'&&d.woCode===woCode) s-=U.sum(d.lines||[],'amount'); });
  return +s.toFixed(2);
}
function woFeeAmt(woCode){
  let s=0;
  docSet('woFee').forEach(d=>{ if(d.status==='已审核'&&d.woCode===woCode) s+=U.sum(d.lines||[],'amount'); });
  docSet('woFeeRet').forEach(d=>{ if(d.status==='已审核'&&d.woCode===woCode) s-=U.sum(d.lines||[],'amount'); });
  return +s.toFixed(2);
}
/** 加工单发料进度：材料齐套率（按应发数量） */
function woIssueRate(wo){
  if(!wo||!(wo.lines||[]).length) return 0;
  const need=U.sum(wo.lines||[],'reqQty');
  if(need<=0) return 0;
  const got=(wo.lines||[]).reduce((a,l)=>a+Math.min(woIssuedQty(wo.code,l.itemId),U.num(l.reqQty)),0);
  return +(got/need*100).toFixed(1);
}
/** 已入库数 / 计划数 */
function woInRate(wo){
  const q=U.num(wo&&wo.planQty);
  return q>0?+(woInQty(wo.code)/q*100).toFixed(1):0;
}
/** 加工单状态文本（不改单据状态，按执行进度显示） */
function woStage(wo){
  if(!wo) return '—';
  if(wo.status!=='已审核') return wo.status;
  const inQ=woInQty(wo.code), plan=U.num(wo.planQty);
  if(plan>0&&inQ>=plan-1e-6) return '已完工';
  if(inQ>0) return '部分入库';
  if(woIssueRate(wo)>0) return '已发料';
  return '已下达';
}
/** 可发料的加工单（已审核且未发齐） */
function woOpenOrders(){
  return docSet('wo').filter(d=>d.status==='已审核').map(d=>({d:d,rate:woIssueRate(d)}))
    .filter(x=>x.rate<99.999).map(x=>x.d);
}
/** 可入库的加工单（已审核且未入完） */
function woOpenInOrders(){
  return docSet('wo').filter(d=>d.status==='已审核').filter(d=>woInQty(d.code)<U.num(d.planQty)-1e-6);
}

/* ---------------- 4. 按加工单带料 ---------------- */
function fillByWO(key){
  const doc=UI._curDoc; if(!doc) return;
  if(UI._curKey===key&&document.getElementById('modalBody')) collectDoc(key,doc);
  if(key==='wo'){
    if(!doc.itemId) return UI.toast('请先选择加工件','err');
    const bom=Find.bom(doc.bomId)||activeBOM(doc.itemId);
    if(!bom) return UI.toast('未找到该加工件已审核的 BOM，请先在「BOM维护」建立并审核','err');
    doc.lines=buildTaskLines(doc,bom); doc.bomId=bom.id;
    doc.lines.forEach(l=>{ l.amount=+(U.num(l.reqQty)*U.num(l.price)).toFixed(2); });
    refreshDocForm(key,doc);
    UI.toast('已按 BOM 带出 '+doc.lines.length+' 行材料','ok');
    return;
  }
  const wo=woByCode(doc.woCode);
  if(!wo) return UI.toast('请先选择委外加工单','err');
  if(!doc.supplierId) doc.supplierId=wo.supplierId;
  if(key==='woIssue'){
    doc.lines=(wo.lines||[]).map(l=>{
      const it=Find.item(l.itemId)||{};
      const req=U.num(l.reqQty), got=woIssuedQty(wo.code,l.itemId);
      return {itemId:l.itemId,name:l.name||it.name,spec:l.spec||it.spec,unit:l.unit||it.unit,
        whId:it.defWhId||doc.whId||'',reqQty:req,qty:+Math.max(0,req-got).toFixed(4),
        price:U.num(l.price)||Stock.unitCost(l.itemId)||purchPriceFor(l.itemId,1),amount:0};
    }).filter(l=>l.reqQty>0);
    doc.lines.forEach(l=>l.amount=+(U.num(l.qty)*U.num(l.price)).toFixed(2));
    if(!doc.whId){ const f=doc.lines.find(l=>l.whId); if(f) doc.whId=f.whId; }
  } else if(key==='woRet'){
    doc.lines=(wo.lines||[]).filter(l=>woIssuedQty(wo.code,l.itemId)>0).map(l=>{
      const it=Find.item(l.itemId)||{};
      return {itemId:l.itemId,name:l.name||it.name,spec:l.spec||it.spec,unit:l.unit||it.unit,
        whId:it.defWhId||doc.whId||'',qty:0,
        price:Stock.unitCost(l.itemId)||U.num(l.price)||purchPriceFor(l.itemId,1),amount:0};
    });
    if(!doc.whId){ const f=doc.lines.find(l=>l.whId); if(f) doc.whId=f.whId; }
  } else if(key==='woIn'){
    const it=Find.item(wo.itemId)||{};
    const qty=+Math.max(0,U.num(wo.planQty)-woInQty(wo.code)).toFixed(4);
    const matCost=woIssuedAmt(wo.code), fee=woFeeAmt(wo.code);
    const unitQty=woInQty(wo.code)>0?woInQty(wo.code):qty;
    const est=unitQty>0?+(((matCost+fee)/unitQty)||U.num(wo.price)||purchPriceFor(wo.itemId,1)).toFixed(2):U.num(wo.price);
    doc.lines=[{itemId:wo.itemId,name:it.name,spec:it.spec,unit:it.unit,qty:qty,price:est,amount:+(qty*est).toFixed(2)}];
  } else if(key==='woFee'||key==='woFeeRet'){
    const it=Find.item(wo.itemId)||{};
    const qty=key==='woFee'?U.num(wo.planQty):woInQty(wo.code);
    const price=U.num(wo.price);
    doc.lines=[{feeItem:'加工费',itemId:wo.itemId,name:it.name,qty:qty,price:price,amount:+(qty*price).toFixed(2)}];
  }
  if(doc.woCode&&doc.supplierId!==wo.supplierId) doc.supplierId=wo.supplierId;
  refreshDocForm(key,doc);
  UI.toast('已按加工单带出 '+doc.lines.length+' 行明细','ok');
}

/* ---------------- 5. 公共字段 ---------------- */
const WOF={
  code:{k:'code',label:'单据编号',type:'ro',ro:true},
  date:{k:'date',label:'单据日期',type:'date',req:true},
  woCode:(opts)=>({k:'woCode',label:'委外加工单',type:'select',req:true,w:'200px',opts:opts||(()=>[{v:'',t:'请选择加工单'}])}),
  supp:{k:'supplierId',label:'委外供应商',type:'master',coll:'suppliers',req:true},
  wh:{k:'whId',label:'仓库',type:'master',coll:'warehouses',req:true},
  bin:{k:'binId',label:'仓位',type:'master',coll:'bins'},
  remark:{k:'remark',label:'备注',type:'textarea',span:2}
};

/* ---------------- 6. 委外加工单 ---------------- */
DOC.wo={key:'wo',title:'委外加工单',lineTitle:'材料清单（按 BOM 自动带出）',fillFromBOM:true,
  tip:'把加工件发给供应商加工时开这张单。选好加工件与 BOM 后点「按 BOM 带料」，系统按加工数量 × 单位用量 ×（1+损耗率）算出应发材料；审核后即可据以发料、入库与结算加工费。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'supplierId',label:'委外供应商',type:'master',coll:'suppliers',req:true},
    {k:'itemId',label:'加工件',type:'master',coll:'items',req:true,filter:x=>x.supply!=='采购'},
    {k:'bomId',label:'BOM',type:'select',opts:()=>[{v:'',t:'按加工件自动匹配'}].concat(
      DB.docs.bom.filter(b=>b.status==='已审核').map(b=>({v:b.id,t:b.code+' '+(Find.itemName(b.itemId)||'')+' '+b.version})))},
    {k:'planQty',label:'委外数量',type:'num',req:true,def:0},
    {k:'price',label:'加工单价',type:'num',def:0,hint:'元/件，委外加工费 = 委外数量 × 加工单价'},
    {k:'needDate',label:'要求交期',type:'date'},
    {k:'whId',label:'默认收料仓',type:'master',coll:'warehouses'},
    {k:'status',label:'状态',type:'ro'},{k:'remark',label:'备注',span:2}],
  lines:[LC.item(),LC.name,LC.spec,LC.unit,
    {k:'reqQty',label:'应发数量',type:'num',align:'num',w:'96px',def:0},
    LC.price('参考单价'),LC.amount()],
  actions:STD,
  calcLine(l){ l.amount=+(U.num(l.reqQty)*U.num(l.price)).toFixed(2); },
  handlers:{
    submit(k,d){
      if(!U.num(d.planQty)) return UI.toast('委外数量必须大于 0','err'),false;
      if(!(d.lines||[]).length){
        const b=Find.bom(d.bomId)||activeBOM(d.itemId);
        if(b) d.lines=buildTaskLines(d,b);
      }
      if(!(d.lines||[]).length) return UI.toast('请先选择加工件与 BOM，点「按 BOM 带料」带出材料清单','err'),false;
      setStatus(d,'已提交','提交'); UI.toast('已提交','ok');
    },
    audit(k,d){
      if(!d.supplierId) return UI.toast('请选择委外供应商','err'),false;
      if(!d.itemId) return UI.toast('请选择加工件','err'),false;
      if(!(d.lines||[]).length) return UI.toast('材料清单为空，无法审核','err'),false;
      setStatus(d,'已审核','审核');
      notify('委外加工单 '+d.code+' 已审核：'+Find.itemName(d.itemId)+' '+U.q(d.planQty)+'，供应商 '+Find.suppName(d.supplierId));
      UI.toast('审核成功：可据此做发料、入库与加工费结算','ok');
    },
    unaudit(k,d){
      const has=['woIssue','woRet','woIn','woInRet','woFee','woFeeRet']
        .some(kk=>docSet(kk).some(x=>x.woCode===d.code&&x.status!=='草稿'));
      if(has) return UI.toast('该加工单已发生发料 / 入库 / 加工费业务，请先反审核下游单据','err'),false;
      setStatus(d,'草稿','反审核'); UI.toast('反审核成功','ok');
    }
  },
  onHeader(doc,k){
    if(k==='itemId'){
      const b=DB.docs.bom.find(x=>x.itemId===doc.itemId&&x.status==='已审核');
      if(b) doc.bomId=b.id;
    }
  },
  listCols:[{k:'code',label:'加工单号',w:'150px'},{k:'date',label:'日期',w:'96px'},
    {k:'supplierName',label:'委外供应商'},{k:'itemName',label:'加工件'},
    {k:'planQty',label:'委外数量',align:'num',w:'96px'},
    {k:'matAmt',label:'材料金额',align:'num',w:'106px',fmt:(v,r)=>U.n(woIssuedAmt(r.code))},
    {k:'inQty',label:'已入库',align:'num',w:'92px',fmt:(v,r)=>U.q(woInQty(r.code))},
    {k:'stage',label:'执行状态',w:'96px',fmt:(v,r)=>'<span class="tag '+(woStage(r)==='已完工'?'t-green':woStage(r)==='已审核'?'t-blue':'t-orange')+'">'+U.h(woStage(r))+'</span>'},
    {k:'status',label:'单据状态',w:'84px',raw:true}]
};

/* ---------------- 7. 委外发料单 ---------------- */
DOC.woIssue={key:'woIssue',title:'委外发料单',lineTitle:'发料明细',fillFromWO:true,
  tip:'把材料发给委外供应商时开这张单。选加工单后点「按加工单带料」，系统按「应发 − 已发」带出本次应发数量；审核后原材料库存立即扣减。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'woCode',label:'委外加工单',type:'select',req:true,opts:()=>[{v:'',t:'请选择加工单'}].concat(
      woOpenOrders().map(d=>({v:d.code,t:d.code+'　'+Find.itemName(d.itemId)+'　发料 '+woIssueRate(d)+'%'})))},
    {k:'supplierId',label:'委外供应商',type:'master',coll:'suppliers'},
    {k:'whId',label:'发料仓库',type:'master',coll:'warehouses',req:true},F.bin,
    {k:'remark',label:'备注',span:2}],
  lines:[LC.item(),LC.name,LC.spec,LC.unit,{k:'whId',label:'发料仓',type:'master',coll:'warehouses',w:'146px'},
    {k:'reqQty',label:'应发数量',type:'num',align:'num',w:'96px'},
    {k:'qty',label:'实发数量',type:'num',align:'num',w:'96px',def:0},
    LC.price('单价'),LC.amount()],
  actions:STD,
  calcLine(l){ l.amount=+(U.num(l.qty)*U.num(l.price)).toFixed(2); },
  onHeader(doc,k){
    // 发料仓与加工单的「默认收料仓」不是一回事，只带供应商
    if(k==='woCode'){ const w=woByCode(doc.woCode); if(w) doc.supplierId=w.supplierId; }
  },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请按加工单带出材料明细','err'),false;
      setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      const items=(d.lines||[]).filter(l=>U.num(l.qty)>0);
      if(!items.length) return UI.toast('实发数量必须大于 0','err'),false;
      const bad=items.find(l=>!l.itemId);
      if(bad) return UI.toast('存在未选择商品的明细行','err'),false;
      const err=stockEnoughLines(items,d.whId); if(err) return UI.toast(err,'err'),false;
      items.forEach(l=>Stock.take({itemId:l.itemId,wh:l.whId||d.whId,bin:d.binId,qty:l.qty,
        price:l.price,type:'委外发料',code:d.code,date:d.date}));
      setStatus(d,'已审核','审核');
      const w=woByCode(d.woCode);
      logOp('审核','wo.issue',d.code,'发料 '+U.n(U.sum(items,'amount'))+(w?'　加工单 '+w.code:''));
      notify('委外发料单 '+d.code+' 已审核，材料已出库');
      UI.toast('发料成功：材料库存已扣减'+(w?'，加工单发料进度 '+woIssueRate(w)+'%':''),'ok');
    },
    unaudit(k,d){
      d.lines.forEach(l=>Stock.move({dir:1,itemId:l.itemId,wh:l.whId||d.whId,bin:d.binId,qty:l.qty,
        price:l.price,type:'委外发料冲销',code:d.code}));
      setStatus(d,'草稿','反审核'); UI.toast('反审核成功，材料已退回库存','ok');
    }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'woCode',label:'委外加工单',w:'150px'},
    {k:'supplierName',label:'委外供应商'},{k:'whName',label:'发料仓'},
    {k:'qtySum',label:'发料数量',align:'num'},{k:'amountSum',label:'发料金额',align:'num',fmt:v=>U.n(v)},
    {k:'status',label:'状态',w:'84px',raw:true}]
};

/* ---------------- 8. 委外退料单 ---------------- */
DOC.woRet={key:'woRet',title:'委外退料单',lineTitle:'退料明细',fillFromWO:true,
  tip:'供应商用不完的材料退回时开这张单。选加工单后点「按加工单带料」，只列出已发过的材料；审核后库存增加，加工单已发数量相应冲减。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'woCode',label:'委外加工单',type:'select',req:true,opts:()=>[{v:'',t:'请选择加工单'}].concat(
      docSet('wo').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+Find.itemName(d.itemId)})))},
    {k:'supplierId',label:'委外供应商',type:'master',coll:'suppliers'},
    {k:'srcCode',label:'原发料单',type:'text'},
    {k:'whId',label:'退入仓库',type:'master',coll:'warehouses',req:true},F.bin,
    {k:'reason',label:'退料原因'},F.remark],
  lines:[LC.item(),LC.name,LC.spec,LC.unit,{k:'whId',label:'退入仓',type:'master',coll:'warehouses',w:'146px'},
    {k:'qty',label:'退料数量',type:'num',align:'num',w:'96px',def:0},
    LC.price('单价'),LC.amount()],
  actions:STD,
  calcLine(l){ l.amount=+(U.num(l.qty)*U.num(l.price)).toFixed(2); },
  onHeader(doc,k){
    if(k==='woCode'){ const w=woByCode(doc.woCode); if(w) doc.supplierId=w.supplierId; }
  },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请按加工单带出退料明细','err'),false;
      setStatus(d,'已提交','提交'); },
    audit(k,d){
      const items=(d.lines||[]).filter(l=>U.num(l.qty)>0);
      if(!items.length) return UI.toast('退料数量必须大于 0','err'),false;
      for(const l of items){
        const issued=woIssuedQty(d.woCode,l.itemId);
        if(U.num(l.qty)>issued+1e-6)
          return UI.toast('【'+Find.itemName(l.itemId)+'】退料数量超过已发数量（已发 '+U.q(issued)+'）','err'),false;
      }
      items.forEach(l=>Stock.move({dir:1,itemId:l.itemId,wh:l.whId||d.whId,bin:d.binId,qty:l.qty,
        price:l.price,type:'委外退料',code:d.code,date:d.date}));
      setStatus(d,'已审核','审核'); notify('委外退料单 '+d.code+' 已审核，材料退回库存');
      UI.toast('退料成功：库存已增加，加工单已发数量已冲减','ok');
    },
    unaudit(k,d){
      d.lines.forEach(l=>Stock.take({itemId:l.itemId,wh:l.whId||d.whId,bin:d.binId,qty:l.qty,
        price:l.price,type:'委外退料冲销',code:d.code}));
      setStatus(d,'草稿','反审核'); UI.toast('反审核成功，退料已冲回','ok');
    }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'woCode',label:'委外加工单',w:'150px'},
    {k:'supplierName',label:'委外供应商'},{k:'qtySum',label:'退料数量',align:'num'},
    {k:'amountSum',label:'退料金额',align:'num',fmt:v=>U.n(v)},{k:'status',label:'状态',w:'84px',raw:true}]
};

/* ---------------- 9. 委外产品入库单 ---------------- */
DOC.woIn={key:'woIn',title:'委外产品入库单',lineTitle:'入库明细',fillFromWO:true,
  tip:'供应商加工完成、验收合格后入库。选加工单后点「按加工单带料」带出待入库数量与暂估成本单价；审核后加工件库存增加，月末由「委外成本核算」把暂估成本改成实际成本。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'woCode',label:'委外加工单',type:'select',req:true,opts:()=>[{v:'',t:'请选择加工单'}].concat(
      woOpenInOrders().map(d=>({v:d.code,t:d.code+'　'+Find.itemName(d.itemId)+'　待入库 '+U.q(U.num(d.planQty)-woInQty(d.code))})))},
    {k:'supplierId',label:'委外供应商',type:'master',coll:'suppliers'},
    {k:'whId',label:'收料仓库',type:'master',coll:'warehouses',req:true},
    F.bin,{k:'remark',label:'备注',span:2}],
  lines:[LC.item(),LC.name,LC.spec,LC.unit,
    {k:'qty',label:'入库数量',type:'num',align:'num',w:'96px',def:0},
    LC.price('成本单价'),LC.amount()],
  actions:STD,
  calcLine(l){ l.amount=+(U.num(l.qty)*U.num(l.price)).toFixed(2); },
  onHeader(doc,k){
    if(k==='woCode'){ const w=woByCode(doc.woCode); if(w){ doc.supplierId=w.supplierId; if(!doc.whId) doc.whId=w.whId||''; } }
  },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请按加工单带出入库明细','err'),false;
      setStatus(d,'已提交','提交'); },
    audit(k,d){
      const items=(d.lines||[]).filter(l=>U.num(l.qty)>0);
      if(!items.length) return UI.toast('入库数量必须大于 0','err'),false;
      if(!d.whId) return UI.toast('请选择收料仓库','err'),false;
      const w=woByCode(d.woCode);
      if(w){
        const todo=U.num(w.planQty)-woInQty(w.code);
        const q=U.sum(items,'qty');
        if(q>todo+1e-6) return UI.toast('入库数量 '+U.q(q)+' 超过待入库数量 '+U.q(todo),'err'),false;
      }
      items.forEach(l=>Stock.move({dir:1,itemId:l.itemId,wh:d.whId,bin:d.binId,qty:l.qty,
        price:l.price,type:'委外入库',code:d.code,date:d.date}));
      setStatus(d,'已审核','审核'); notify('委外产品入库单 '+d.code+' 已审核，加工件入库');
      UI.toast('入库成功：加工件库存已增加'+(w?'，加工单入库进度 '+woInRate(w)+'%':''),'ok');
    },
    unaudit(k,d){
      const bad=d.lines.find(l=>Stock.get(l.itemId,d.whId,d.binId)<U.num(l.qty)-1e-9);
      if(bad) return UI.toast('加工件已出库，库存不足，无法反审核','err'),false;
      d.lines.forEach(l=>Stock.move({dir:-1,itemId:l.itemId,wh:d.whId,bin:d.binId,qty:l.qty,
        price:l.price,type:'委外入库冲销',code:d.code}));
      setStatus(d,'草稿','反审核'); UI.toast('反审核成功，库存已冲回','ok');
    }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'woCode',label:'委外加工单',w:'150px'},
    {k:'supplierName',label:'委外供应商'},{k:'whName',label:'收料仓'},
    {k:'qtySum',label:'入库数量',align:'num'},{k:'amountSum',label:'入库金额',align:'num',fmt:v=>U.n(v)},
    {k:'status',label:'状态',w:'84px',raw:true}]
};

/* ---------------- 10. 委外产品退货单 ---------------- */
DOC.woInRet={key:'woInRet',title:'委外产品退货单',lineTitle:'退货明细',fillFromWO:true,
  tip:'加工件验收不合格或后续发现质量问题，退回供应商时开这张单。选原入库单关联，审核后加工件库存减少。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'woCode',label:'委外加工单',type:'select',req:true,opts:()=>[{v:'',t:'请选择加工单'}].concat(
      docSet('wo').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+Find.itemName(d.itemId)})))},
    {k:'srcCode',label:'原入库单',type:'select',opts:()=>[{v:'',t:'请选择入库单'}].concat(
      docSet('woIn').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+Find.itemName(((d.lines||[])[0]||{}).itemId)})))},
    {k:'supplierId',label:'委外供应商',type:'master',coll:'suppliers'},
    {k:'whId',label:'退货仓库',type:'master',coll:'warehouses',req:true},
    F.bin,{k:'reason',label:'退货原因',span:2},F.remark],
  lines:[LC.item(),LC.name,LC.spec,LC.unit,
    {k:'qty',label:'退货数量',type:'num',align:'num',w:'96px',def:0},
    LC.price('单价'),LC.amount()],
  actions:STD,
  calcLine(l){ l.amount=+(U.num(l.qty)*U.num(l.price)).toFixed(2); },
  onHeader(doc,k){
    if(k==='woCode'){ const w=woByCode(doc.woCode); if(w){ doc.supplierId=w.supplierId; if(!doc.whId) doc.whId=w.whId||''; } }
    if(k==='srcCode'){ const s=docSet('woIn').find(x=>x.code===doc.srcCode);
      if(s){ if(!doc.woCode) doc.woCode=s.woCode; doc.supplierId=s.supplierId||doc.supplierId; if(!doc.whId) doc.whId=s.whId||'';
        if(!(doc.lines||[]).length) doc.lines=(s.lines||[]).map(l=>Object.assign({},l,{qty:0,amount:0})); } }
  },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请录入退货明细','err'),false;
      setStatus(d,'已提交','提交'); },
    audit(k,d){
      const items=(d.lines||[]).filter(l=>U.num(l.qty)>0);
      if(!items.length) return UI.toast('退货数量必须大于 0','err'),false;
      for(const l of items){
        const have=Stock.get(l.itemId,d.whId,d.binId);
        if(have<U.num(l.qty)-1e-9) return UI.toast('【'+Find.itemName(l.itemId)+'】库存不足，现存 '+U.q(have),'err'),false;
      }
      items.forEach(l=>Stock.take({itemId:l.itemId,wh:d.whId,bin:d.binId,qty:l.qty,
        price:l.price,type:'委外退货',code:d.code,date:d.date}));
      setStatus(d,'已审核','审核'); notify('委外产品退货单 '+d.code+' 已审核，加工件退回供应商');
      UI.toast('退货成功：加工件库存已减少','ok');
    },
    unaudit(k,d){
      d.lines.forEach(l=>Stock.move({dir:1,itemId:l.itemId,wh:d.whId,bin:d.binId,qty:l.qty,
        price:l.price,type:'委外退货冲销',code:d.code}));
      setStatus(d,'草稿','反审核'); UI.toast('反审核成功，退货已冲回','ok');
    }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'woCode',label:'委外加工单',w:'150px'},
    {k:'srcCode',label:'原入库单',w:'150px'},{k:'qtySum',label:'退货数量',align:'num'},
    {k:'amountSum',label:'退货金额',align:'num',fmt:v=>U.n(v)},{k:'status',label:'状态',w:'84px',raw:true}]
};

/* ---------------- 11. 委外加工费用 ---------------- */
DOC.woFee={key:'woFee',title:'委外加工费用',lineTitle:'加工费明细',fillFromWO:true,noLines:false,
  tip:'按加工单确认应付给供应商的加工费。可点「按加工单带料」按 委外数量 × 加工单价 自动带出；审核后形成应付，可在「付款单」里核销。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'woCode',label:'委外加工单',type:'select',req:true,opts:()=>[{v:'',t:'请选择加工单'}].concat(
      docSet('wo').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+Find.itemName(d.itemId)+'　单价 '+U.n(d.price)})))},
    {k:'supplierId',label:'委外供应商',type:'master',coll:'suppliers',req:true},
    {k:'period',label:'结算期间',type:'text',def:()=>U.date().slice(0,7),hint:'格式 YYYY-MM'},
    F.remark],
  lines:[
    {k:'feeItem',label:'费用项目',type:'select',w:'130px',opts:['加工费','材料损耗费','模具摊销','运输费','其他'],def:'加工费'},
    LC.item(),LC.name,
    {k:'qty',label:'数量',type:'num',align:'num',w:'96px',def:0},
    LC.price('单价'),LC.amount()],
  actions:STD,
  calcLine(l){ l.amount=+(U.num(l.qty)*U.num(l.price)).toFixed(2); },
  onHeader(doc,k){ if(k==='woCode'){ const w=woByCode(doc.woCode); if(w) doc.supplierId=w.supplierId; } },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请录入加工费明细','err'),false;
      if(U.sum(d.lines||[],'amount')<=0) return UI.toast('加工费金额必须大于 0','err'),false;
      setStatus(d,'已提交','提交'); },
    audit(k,d){
      if(!d.supplierId) return UI.toast('请选择委外供应商','err'),false;
      const amt=U.sum(d.lines||[],'amount');
      if(amt<=0) return UI.toast('加工费金额必须大于 0','err'),false;
      setStatus(d,'已审核','审核');
      notify('委外加工费用 '+d.code+' 已审核，形成应付 '+U.n(amt)+' 元');
      UI.toast('审核成功：已形成对 '+Find.suppName(d.supplierId)+' 的应付，可在付款单核销','ok');
    },
    unaudit(k,d){
      const paid=arpPayOf(d.code);
      if(paid>0.005) return UI.toast('该费用单已付款 '+U.n(paid)+' 元，请先反审核付款单','err'),false;
      setStatus(d,'草稿','反审核'); UI.toast('反审核成功，应付已冲回','ok');
    }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'woCode',label:'委外加工单',w:'150px'},
    {k:'supplierName',label:'委外供应商'},{k:'period',label:'结算期间',w:'100px'},
    {k:'amountSum',label:'加工费',align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'},
    {k:'paidAmt',label:'已付款',align:'num',fmt:(v,r)=>U.n(arpPayOf(r.code))},
    {k:'status',label:'状态',w:'84px',raw:true}]
};

/* ---------------- 12. 委外加工费（退货） ---------------- */
DOC.woFeeRet={key:'woFeeRet',title:'委外加工费（退货）',lineTitle:'退货加工费明细',fillFromWO:true,
  tip:'加工件退回供应商时，同步冲减已确认的加工费。审核后形成红字应付（应付减少），可配合「付款退款单」完成退款。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'woCode',label:'委外加工单',type:'select',req:true,opts:()=>[{v:'',t:'请选择加工单'}].concat(
      docSet('wo').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+Find.itemName(d.itemId)})))},
    {k:'supplierId',label:'委外供应商',type:'master',coll:'suppliers',req:true},
    {k:'srcCode',label:'原加工费单',type:'text'},
    {k:'reason',label:'退货原因'},F.remark],
  lines:[
    {k:'feeItem',label:'费用项目',type:'select',w:'130px',opts:['加工费','材料损耗费','运输费','其他'],def:'加工费'},
    LC.item(),LC.name,
    {k:'qty',label:'数量',type:'num',align:'num',w:'96px',def:0},
    LC.price('单价'),LC.amount()],
  actions:STD,
  calcLine(l){ l.amount=+(U.num(l.qty)*U.num(l.price)).toFixed(2); },
  onHeader(doc,k){ if(k==='woCode'){ const w=woByCode(doc.woCode); if(w) doc.supplierId=w.supplierId; } },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请录入退货加工费明细','err'),false;
      setStatus(d,'已提交','提交'); },
    audit(k,d){
      if(!d.supplierId) return UI.toast('请选择委外供应商','err'),false;
      const amt=U.sum(d.lines||[],'amount');
      if(amt<=0) return UI.toast('退货加工费必须大于 0','err'),false;
      const avail=woFeeAmt(d.woCode);
      if(d.woCode&&amt>avail+1e-6)
        return UI.toast('冲减金额 '+U.n(amt)+' 超过该加工单已确认加工费 '+U.n(avail),'err'),false;
      setStatus(d,'已审核','审核'); notify('委外加工费（退货）'+d.code+' 已审核，应付冲减 '+U.n(amt)+' 元');
      UI.toast('审核成功：应付已冲减','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('反审核成功','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'woCode',label:'委外加工单',w:'150px'},
    {k:'supplierName',label:'委外供应商'},{k:'amountSum',label:'冲减金额',align:'num',fmt:v=>U.n(v)},
    {k:'status',label:'状态',w:'84px',raw:true}]
};

/* ---------------- 13. 页面到单据的映射 ---------------- */
Object.assign(PAGE2DOC,{
  'wo.order':'wo','wo.issue':'woIssue','wo.ret':'woRet','wo.in':'woIn','wo.inret':'woInRet',
  'wo.fee':'woFee','wo.feert':'woFeeRet'});
