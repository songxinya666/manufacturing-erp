/* =======================================================================
 * 应收应付模块（一）：菜单 / 数据集合 / 核销计算 / 单据定义
 * 与采购、销售、库存一级菜单并列；核销到具体业务单据
 * =====================================================================*/

/* ---------------- 1. 菜单：插在「库存管理」之前 ---------------- */
(function(){
  const AR_MENU={t:'应收应付', ic:'往', groups:[
    {t:'应收单据',items:[
      {t:'收款单',k:'ar.recv'},{t:'收款退款单',k:'ar.recvRet'},{t:'预收款单',k:'ar.preRecv'},
      {t:'预收退款单',k:'ar.preRecvRet'},{t:'其他收入单',k:'ar.othInc'},{t:'其他收入退款单',k:'ar.othIncRet'},
      {t:'核销单',k:'ar.writeoff'},{t:'待收款清单',k:'ar.todo'},{t:'合并收款记录',k:'ar.merge'}]},
    {t:'应付单据',items:[
      {t:'付款单',k:'ap.pay'},{t:'付款退款单',k:'ap.payRet'},{t:'预付款单',k:'ap.prePay'},
      {t:'预付退款单',k:'ap.prePayRet'},{t:'其他支出单',k:'ap.othExp'},{t:'其他支出退款单',k:'ap.othExpRet'},
      {t:'资金转账单',k:'ap.fundTrans'}]},
    {t:'往来报表',items:[
      {t:'应收账款明细表',k:'ar.detail'},{t:'应付账款明细表',k:'ap.detail'},
      {t:'应收账款汇总表',k:'ar.sum'},{t:'应付账款汇总表',k:'ap.sum'},
      {t:'应收账款预警表',k:'ar.warn'},{t:'应付账款预警表',k:'ap.warn'},
      {t:'客户对账单',k:'ar.stmt'},{t:'供应商对账单',k:'ap.stmt'},
      {t:'对账函模板',k:'ar.tpl'},{t:'往来对账函',k:'ar.letter'}]},
    {t:'资金分析',items:[
      {t:'企业收支明细表',k:'fund.daily'},{t:'账龄分析表',k:'fund.age'},
      {t:'其他收支明细表',k:'fund.other'},{t:'账户收支明细表',k:'fund.acct'},{t:'账户余额表',k:'fund.balance'}]}
  ]};
  const at=MENU.findIndex(m=>m.t==='库存管理');
  if(at>=0) MENU.splice(at,0,AR_MENU); else MENU.push(AR_MENU);
  // 页面标题（PAGE_TITLE 在上一段脚本已构建，这里补齐新增项）
  (function walk(m){ (m.items||[]).forEach(i=>PAGE_TITLE[i.k]=i.t);
    (m.groups||[]).forEach(g=>g.items.forEach(i=>PAGE_TITLE[i.k]=i.t)); })(AR_MENU);
  PAGE_TITLE['help']='帮助中心'; PAGE_TITLE['help.doc']='使用说明';
  // 角色权限范围补上「应收应付」，避免权限下拉里缺项
  DB.roles.forEach(r=>{ if(r.scopes&&r.scopes.includes('全部')&&!r.scopes.includes('应收应付')) r.scopes.push('应收应付'); });
})();

/* ---------------- 2. 数据集合 ---------------- */
Object.assign(DB.docs,{ recv:[],recvRet:[],preRecv:[],preRecvRet:[],othInc:[],othIncRet:[],writeoff:[],
  pay:[],payRet:[],prePay:[],prePayRet:[],othExp:[],othExpRet:[],fundTrans:[] });

/* ---------------- 3. 核销计算 ---------------- */
/** 日期加天数 */
function arpAddDays(s,n){
  if(!s) return '';
  const d=new Date(String(s).slice(0,10).replace(/-/g,'/'));
  if(isNaN(d.getTime())) return '';
  d.setDate(d.getDate()+(n||0));
  const p=x=>String(x).padStart(2,'0');
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
}
/** 客户账期天数 */
function arpSettleDays(cust){
  const t=(cust&&cust.settle)||'月结30天';
  const m={'现结':0,'月结30天':30,'月结60天':60,'月结90天':90};
  return m[t]==null?30:m[t];
}
/** 某张出库/入库单的应收应付状态 */
function arpDocState(key,code){
  let d=DB.docs[key]?DB.docs[key].find(x=>x.code===code):null;
  // 应付核销的源单除采购入库单外，还包括委外加工费用单
  if(!d&&key==='pin'){
    d=docSet('woFee').find(x=>x.code===code)||docSet('woFeeRet').find(x=>x.code===code)||null;
  }
  if(!d) return {due:0,paid:0,open:0,date:'',doc:null};
  const due=docAmtSum(d);
  const paid=(key==='sout')?arpRecvOf(code):arpPayOf(code);
  return {due:+due.toFixed(2),paid:+paid.toFixed(2),open:+Math.max(0,due-paid).toFixed(2),date:d.date,doc:d};
}
/** 出库单已收（收款单核销 + 核销单核销） */
function arpRecvOf(code){
  let s=0;
  docSet('recv').forEach(d=>{ if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{ if(l.srcCode===code) s+=U.num(l.thisAmt); }); });
  docSet('writeoff').forEach(d=>{ if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{ if(l.srcCode===code) s+=U.num(l.thisAmt); }); });
  return +s.toFixed(2);
}
/** 采购入库单已付（付款单核销） */
function arpPayOf(code){
  let s=0;
  docSet('pay').forEach(d=>{ if(d.status!=='已审核') return;
    (d.lines||[]).forEach(l=>{ if(l.srcCode===code) s+=U.num(l.thisAmt); }); });
  return +s.toFixed(2);
}
/** 客户预收余额 = 预收款 − 预收退款 − 核销单已用 */
function arpPreBalance(custId){
  if(!custId) return 0;
  let s=0;
  docSet('preRecv').filter(d=>d.status==='已审核'&&d.customerId===custId).forEach(d=>s+=U.num(d.amt));
  docSet('preRecvRet').filter(d=>d.status==='已审核'&&d.customerId===custId).forEach(d=>s-=U.num(d.amt));
  docSet('writeoff').filter(d=>d.status==='已审核'&&d.customerId===custId).forEach(d=>s-=U.sum(d.lines||[],'thisAmt'));
  return +s.toFixed(2);
}
/** 供应商预付余额 */
function arpPrePaidBalance(suppId){
  if(!suppId) return 0;
  let s=0;
  docSet('prePay').filter(d=>d.status==='已审核'&&d.supplierId===suppId).forEach(d=>s+=U.num(d.amt));
  docSet('prePayRet').filter(d=>d.status==='已审核'&&d.supplierId===suppId).forEach(d=>s-=U.num(d.amt));
  return +s.toFixed(2);
}
/** 可选源单（该客户/供应商尚未收清的出库单、入库单） */
function arpOpenSources(partyId,key){
  if(!partyId) return [{v:'',t:'请先选择'+(key==='sout'?'客户':'供应商')}];
  const field=(key==='sout')?'customerId':'supplierId';
  const rows=DB.docs[key].filter(d=>d.status==='已审核'&&d[field]===partyId)
    .map(d=>{ const st=arpDocState(key,d.code); return {d:d,st:st}; })
    .filter(x=>x.st.open>0.005)
    .sort((a,b)=>String(a.d.date).localeCompare(String(b.d.date)));
  if(!rows.length) return [{v:'',t:'—— 没有未'+(key==='sout'?'收':'付')+'单据 ——'}];
  return [{v:'',t:'请选择单据'}].concat(rows.map(x=>({v:x.d.code,
    t:x.d.code+'　'+(key==='sout'?'未收 ':'未付 ')+U.n(x.st.open)})));
}
/** 付款可选源单：采购入库单 + 委外加工费用单（同一供应商、未付清） */
function arpOpenPaySources(suppId){
  if(!suppId) return [{v:'',t:'请先选择供应商'}];
  const rows=[];
  DB.docs.pin.filter(d=>d.status==='已审核'&&d.supplierId===suppId).forEach(d=>{
    const st=arpDocState('pin',d.code); if(st.open>0.005) rows.push({d:d,st:st,label:'采购入库'});
  });
  docSet('woFee').filter(d=>d.status==='已审核'&&d.supplierId===suppId).forEach(d=>{
    const st=arpDocState('pin',d.code); if(st.open>0.005) rows.push({d:d,st:st,label:'委外加工费'});
  });
  if(!rows.length) return [{v:'',t:'—— 没有未付单据 ——'}];
  rows.sort((a,b)=>String(a.d.date).localeCompare(String(b.d.date)));
  return [{v:'',t:'请选择单据'}].concat(rows.map(x=>({v:x.d.code,
    t:x.d.code+'　'+x.label+'　未付 '+U.n(x.st.open)})));
}
/** 行内选源单后回填 */function arpFillLine(l,mode){
  const st=arpDocState(mode==='pay'?'pin':'sout',l.srcCode);
  l.srcDate=st.date||''; l.dueAmt=st.due; l.paidAmt=st.paid; l.openAmt=st.open;
  l.thisAmt=st.open;
}
/** 行金额重算（防超核销） */
function arpCalcLine(l,mode){
  if(!l.srcCode){ l.srcDate=''; l.dueAmt=0; l.paidAmt=0; l.openAmt=0; l.thisAmt=0; return; }
  const st=arpDocState(mode==='pay'?'pin':'sout',l.srcCode);
  l.srcDate=st.date||''; l.dueAmt=st.due; l.paidAmt=st.paid; l.openAmt=st.open;
  let v=U.num(l.thisAmt);
  if(v<0) v=0;
  if(st.open>0&&v>st.open) v=st.open;
  l.thisAmt=+v.toFixed(2);
}

/* ---------------- 4. 页面到单据的映射 ---------------- */
Object.assign(PAGE2DOC,{
  'ar.recv':'recv','ar.recvRet':'recvRet','ar.preRecv':'preRecv','ar.preRecvRet':'preRecvRet',
  'ar.othInc':'othInc','ar.othIncRet':'othIncRet','ar.writeoff':'writeoff',
  'ap.pay':'pay','ap.payRet':'payRet','ap.prePay':'prePay','ap.prePayRet':'prePayRet',
  'ap.othExp':'othExp','ap.othExpRet':'othExpRet','ap.fundTrans':'fundTrans'});

/* ---------------- 5. 公共字段 ---------------- */
const ARF={
  code:{k:'code',label:'单据编号',type:'ro',ro:true},
  date:{k:'date',label:'单据日期',type:'date',req:true},
  cust:{k:'customerId',label:'客户',type:'master',coll:'customers',req:true},
  supp:{k:'supplierId',label:'供应商',type:'master',coll:'suppliers',req:true},
  acct:{k:'accountId',label:'结算账户',type:'master',coll:'accounts'},
  way:{k:'way',label:'结算方式',type:'select',opts:()=>['银行转账','现金','承兑汇票','支票','其他'],def:'银行转账'},
  person:{k:'person',label:'经办人',def:()=>DB.users[0]?DB.users[0].name:''},
  remark:{k:'remark',label:'备注',type:'textarea',span:2}
};
const AR_ACTS=[ACTS.submit,ACTS.audit,ACTS.unaudit];

/* ---------------- 6. 应收单据 ---------------- */

DOC.recv={key:'recv',title:'收款单',lineTitle:'核销明细',linesHint:'',noLines:false,
  tip:'收到客户货款时录入。左侧选客户，明细里挑未收清的销售出库单并填本次核销金额；核销合计必须等于收款金额，多收的部分请单独开「预收款单」。审核后出库单的已收金额立即更新。',
  fields:[ARF.code,ARF.date,ARF.cust,ARF.acct,ARF.way,
    {k:'amt',label:'收款金额',type:'num',req:true,def:0},ARF.person,ARF.remark],
  lines:[
    {k:'srcCode',label:'销售出库单',type:'select',w:'168px',opts:(l,doc)=>arpOpenSources(doc.customerId,'sout')},
    {k:'srcDate',label:'出库日期',type:'calc',w:'92px',fmt:v=>U.h(v||'')},
    {k:'dueAmt',label:'应收金额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'paidAmt',label:'已收金额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'openAmt',label:'未收余额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'thisAmt',label:'本次核销',type:'num',align:'num',w:'100px',def:0}
  ],
  actions:AR_ACTS,
  onLine(l,doc,k){ if(k==='srcCode') arpFillLine(l,'recv'); },
  calcLine(l){ arpCalcLine(l,'recv'); },
  footLine(doc){
    const open=U.sum(doc.lines||[],'openAmt'), s=U.sum(doc.lines||[],'thisAmt'), amt=U.num(doc.amt);
    const diff=+(s-amt).toFixed(2);
    return '<td></td><td></td><td></td><td></td><td class="num">'+U.n(open)+'</td>'+
      '<td class="num" style="font-weight:700;color:'+(Math.abs(diff)>0.01?'#c0272d':'#0a7d4f')+'">'+U.n(s)+
      (Math.abs(diff)>0.01?'（差 '+U.n(diff)+'）':' ✓')+'</td>';
  },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请至少核销一张销售出库单','err'),false; setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.customerId) return UI.toast('请选择客户','err'),false;
      const amt=U.num(d.amt); if(amt<=0) return UI.toast('收款金额必须大于 0','err'),false;
      const s=U.sum(d.lines||[],'thisAmt');
      if(s<=0) return UI.toast('请填写本次核销金额','err'),false;
      if(Math.abs(s-amt)>0.01) return UI.toast('核销合计 '+U.n(s)+' 与收款金额 '+U.n(amt)+' 不一致','err'),false;
      const seen={};
      for(const l of d.lines){
        if(!l.srcCode) return UI.toast('核销明细存在未选择源单的行','err'),false;
        if(seen[l.srcCode]) return UI.toast('出库单 '+l.srcCode+' 重复核销，请合并为一行','err'),false;
        seen[l.srcCode]=1;
        const st=arpDocState('sout',l.srcCode);
        if(U.num(l.thisAmt)>st.open+0.005) return UI.toast('出库单 '+l.srcCode+' 核销金额超过未收余额','err'),false;
      }
      setStatus(d,'已审核','审核'); notify('收款单 '+d.code+' 已审核，核销 '+d.lines.length+' 张出库单');
      UI.toast('审核成功：出库单已收金额与客户应收余额已更新','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('反审核成功，核销金额已回退','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'customerName',label:'客户'},
    {k:'amt',label:'收款金额',align:'num',fmt:v=>'<b>'+U.n(v||0)+'</b>'},
    {k:'childCount',label:'核销单数',align:'num',w:'86px'},{k:'way',label:'结算方式',w:'100px'},{k:'status',label:'状态',w:'80px'}]
};

DOC.pay={key:'pay',title:'付款单',lineTitle:'核销明细',noLines:false,
  tip:'支付供应商货款或委外加工费时录入。明细里挑未付清的采购入库单 / 委外加工费用单并填本次核销金额；核销合计必须等于付款金额，多付的部分请单独开「预付款单」。审核后入库单的已付金额立即更新。',
  fields:[ARF.code,ARF.date,ARF.supp,ARF.acct,ARF.way,
    {k:'amt',label:'付款金额',type:'num',req:true,def:0},ARF.person,ARF.remark],
  lines:[
    {k:'srcCode',label:'应付单据',type:'select',w:'168px',opts:(l,doc)=>arpOpenPaySources(doc.supplierId)},
    {k:'srcDate',label:'单据日期',type:'calc',w:'92px',fmt:v=>U.h(v||'')},
    {k:'dueAmt',label:'应付金额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'paidAmt',label:'已付金额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'openAmt',label:'未付余额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'thisAmt',label:'本次核销',type:'num',align:'num',w:'100px',def:0}
  ],
  actions:AR_ACTS,
  onLine(l,doc,k){ if(k==='srcCode') arpFillLine(l,'pay'); },
  calcLine(l){ arpCalcLine(l,'pay'); },
  footLine(doc){
    const open=U.sum(doc.lines||[],'openAmt'), s=U.sum(doc.lines||[],'thisAmt'), amt=U.num(doc.amt);
    const diff=+(s-amt).toFixed(2);
    return '<td></td><td></td><td></td><td></td><td class="num">'+U.n(open)+'</td>'+
      '<td class="num" style="font-weight:700;color:'+(Math.abs(diff)>0.01?'#c0272d':'#0a7d4f')+'">'+U.n(s)+
      (Math.abs(diff)>0.01?'（差 '+U.n(diff)+'）':' ✓')+'</td>';
  },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请至少核销一张应付单据','err'),false; setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.supplierId) return UI.toast('请选择供应商','err'),false;
      const amt=U.num(d.amt); if(amt<=0) return UI.toast('付款金额必须大于 0','err'),false;
      const s=U.sum(d.lines||[],'thisAmt');
      if(s<=0) return UI.toast('请填写本次核销金额','err'),false;
      if(Math.abs(s-amt)>0.01) return UI.toast('核销合计 '+U.n(s)+' 与付款金额 '+U.n(amt)+' 不一致','err'),false;
      const seen={};
      for(const l of d.lines){
        if(!l.srcCode) return UI.toast('核销明细存在未选择源单的行','err'),false;
        if(seen[l.srcCode]) return UI.toast('单据 '+l.srcCode+' 重复核销，请合并为一行','err'),false;
        seen[l.srcCode]=1;
        const st=arpDocState('pin',l.srcCode);
        if(U.num(l.thisAmt)>st.open+0.005) return UI.toast('单据 '+l.srcCode+' 核销金额超过未付余额','err'),false;
      }
      setStatus(d,'已审核','审核'); notify('付款单 '+d.code+' 已审核，核销 '+d.lines.length+' 张应付单据');
      UI.toast('审核成功：入库单已付金额与供应商应付余额已更新','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('反审核成功，核销金额已回退','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'supplierName',label:'供应商'},
    {k:'amt',label:'付款金额',align:'num',fmt:v=>'<b>'+U.n(v||0)+'</b>'},
    {k:'childCount',label:'核销单数',align:'num',w:'86px'},{k:'way',label:'结算方式',w:'100px'},{k:'status',label:'状态',w:'80px'}]
};

/* ---- 收款退款单 ---- */
DOC.recvRet={key:'recvRet',title:'收款退款单',noLines:true,
  tip:'客户退款、多收款退回时使用。选原收款单后自动带出可退金额，退款金额不得超过该单收款金额。审核后客户应收余额相应增加。',
  fields:[ARF.code,ARF.date,ARF.cust,
    {k:'srcCode',label:'原收款单',type:'select',opts:()=>[{v:'',t:'请选择收款单'}].concat(
      docSet('recv').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+U.n(d.amt)+' 元'})))},
    {k:'amt',label:'退款金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'reason',label:'退款原因',span:2},ARF.person,ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.customerId) return UI.toast('请选择客户','err'),false;
      const amt=U.num(d.amt); if(amt<=0) return UI.toast('退款金额必须大于 0','err'),false;
      if(d.srcCode){ const o=docSet('recv').find(x=>x.code===d.srcCode);
        if(o&&amt>U.num(o.amt)+0.005) return UI.toast('退款金额不能超过原收款单金额','err'),false; }
      setStatus(d,'已审核','审核'); UI.toast('审核成功：客户应收余额已增加','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'customerName',label:'客户'},
    {k:'srcCode',label:'原收款单',w:'150px'},{k:'amt',label:'退款金额',align:'num',fmt:v=>U.n(v||0)},
    {k:'reason',label:'原因'},{k:'status',label:'状态',w:'80px'}]
};

/* ---- 预收款单 ---- */
DOC.preRecv={key:'preRecv',title:'预收款单',noLines:true,
  tip:'客户先付钱、后发货时使用。预收款不核销具体单据，形成客户预收余额；后续可用「核销单」把预收余额抵到具体出库单上。',
  fields:[ARF.code,ARF.date,ARF.cust,
    {k:'amt',label:'预收金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'expectMonth',label:'预计核销月份',placeholder:'如 2026-12',type:'text'},
    {k:'person',label:'经办人',def:()=>DB.users[0]?DB.users[0].name:''},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.customerId) return UI.toast('请选择客户','err'),false;
      if(U.num(d.amt)<=0) return UI.toast('预收金额必须大于 0','err'),false;
      setStatus(d,'已审核','审核');
      UI.toast('审核成功：客户预收余额 '+U.n(arpPreBalance(d.customerId))+' 元','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'customerName',label:'客户'},
    {k:'amt',label:'预收金额',align:'num',fmt:v=>'<b>'+U.n(v||0)+'</b>'},
    {k:'expectMonth',label:'预计核销月份',w:'120px'},{k:'status',label:'状态',w:'80px'}]
};

/* ---- 预收退款单 ---- */
DOC.preRecvRet={key:'preRecvRet',title:'预收退款单',noLines:true,
  tip:'把客户预付的钱退回去。退款金额不得超过该客户当前预收余额。',
  fields:[ARF.code,ARF.date,ARF.cust,
    {k:'srcCode',label:'原预收款单',type:'select',opts:()=>[{v:'',t:'请选择预收款单'}].concat(
      docSet('preRecv').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+U.n(d.amt)+' 元'})))},
    {k:'amt',label:'退款金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'reason',label:'退款原因',span:2},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.customerId) return UI.toast('请选择客户','err'),false;
      const amt=U.num(d.amt), bal=arpPreBalance(d.customerId);
      if(amt<=0) return UI.toast('退款金额必须大于 0','err'),false;
      if(amt>bal+0.005) return UI.toast('退款金额超过可退预收余额 '+U.n(bal)+' 元','err'),false;
      setStatus(d,'已审核','审核'); UI.toast('审核成功：客户预收余额剩余 '+U.n(arpPreBalance(d.customerId))+' 元','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'customerName',label:'客户'},
    {k:'srcCode',label:'原预收款单',w:'150px'},{k:'amt',label:'退款金额',align:'num',fmt:v=>U.n(v||0)},
    {k:'reason',label:'原因'},{k:'status',label:'状态',w:'80px'}]
};

/* ---- 其他收入单 ---- */
DOC.othInc={key:'othInc',title:'其他收入单',noLines:true,
  tip:'与销售无关的收入：利息、租金、罚款、废料变卖等。只影响资金与损益，不冲减客户应收。',
  fields:[ARF.code,ARF.date,
    {k:'incatId',label:'收入类别',type:'master',coll:'incats',req:true},
    {k:'amt',label:'收入金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'summary',label:'摘要',span:2},{k:'person',label:'经办人',def:()=>DB.users[0]?DB.users[0].name:''},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(U.num(d.amt)<=0) return UI.toast('收入金额必须大于 0','err'),false;
      setStatus(d,'已审核','审核'); UI.toast('审核成功：其他收入已登记','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},
    {k:'summary',label:'摘要'},{k:'incatId',label:'收入类别',w:'120px',fmt:v=>{const x=DB.incats.find(y=>y.id===v);return x?x.name:'—';}},
    {k:'amt',label:'收入金额',align:'num',fmt:v=>U.n(v||0)},{k:'status',label:'状态',w:'80px'}]
};

/* ---- 其他收入退款单 ---- */
DOC.othIncRet={key:'othIncRet',title:'其他收入退款单',noLines:true,
  tip:'其他收入退回时使用，须关联原其他收入单。',
  fields:[ARF.code,ARF.date,{k:'srcCode',label:'原其他收入单',type:'text',req:true},
    {k:'incatId',label:'收入类别',type:'master',coll:'incats'},
    {k:'amt',label:'退款金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'reason',label:'退款原因',span:2},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(U.num(d.amt)<=0) return UI.toast('退款金额必须大于 0','err'),false;
      setStatus(d,'已审核','审核'); UI.toast('审核成功：其他收入退款已登记','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'srcCode',label:'原收入单',w:'150px'},
    {k:'amt',label:'退款金额',align:'num',fmt:v=>U.n(v||0)},{k:'status',label:'状态',w:'80px'}]
};

/* ---- 核销单（预收转应收） ---- */
DOC.writeoff={key:'writeoff',title:'核销单',lineTitle:'核销明细',noLines:false,
  tip:'把客户的预收余额抵到具体出库单上。核销合计不能超过该客户当前预收余额；审核后出库单的已收金额增加，预收余额相应减少。',
  fields:[ARF.code,ARF.date,ARF.cust,
    {k:'fromCode',label:'预收款单',type:'select',opts:(doc)=>[{v:'',t:'按客户预收余额核销'}].concat(
      docSet('preRecv').filter(d=>d.status==='已审核'&&(!doc.customerId||d.customerId===doc.customerId))
        .map(d=>({v:d.code,t:d.code+'　'+U.n(d.amt)+' 元'})))},
    {k:'remark',label:'核销说明',type:'textarea',span:2}],
  lines:[
    {k:'srcCode',label:'销售出库单',type:'select',w:'168px',opts:(l,doc)=>arpOpenSources(doc.customerId,'sout')},
    {k:'srcDate',label:'出库日期',type:'calc',w:'92px',fmt:v=>U.h(v||'')},
    {k:'dueAmt',label:'应收金额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'paidAmt',label:'已收金额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'openAmt',label:'未收余额',type:'calc',align:'num',w:'92px',fmt:v=>U.n(v||0)},
    {k:'thisAmt',label:'本次核销',type:'num',align:'num',w:'100px',def:0}
  ],
  actions:AR_ACTS,
  onLine(l,doc,k){ if(k==='srcCode') arpFillLine(l,'recv'); },
  calcLine(l){ arpCalcLine(l,'recv'); },
  footLine(doc){
    const s=U.sum(doc.lines||[],'thisAmt');
    return '<td></td><td></td><td></td><td></td><td></td>'+
      '<td class="num" style="font-weight:700">'+U.n(s)+'</td>';
  },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请至少核销一张出库单','err'),false; setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.customerId) return UI.toast('请选择客户','err'),false;
      const use=U.sum(d.lines||[],'thisAmt');
      if(use<=0) return UI.toast('请填写核销金额','err'),false;
      const bal=arpPreBalance(d.customerId);
      if(use>bal+0.005) return UI.toast('核销合计 '+U.n(use)+' 超过客户预收余额 '+U.n(bal)+' 元','err'),false;
      setStatus(d,'已审核','审核');
      UI.toast('审核成功：预收余额剩余 '+U.n(arpPreBalance(d.customerId))+' 元','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'customerName',label:'客户'},
    {k:'fromCode',label:'预收款单',w:'150px'},{k:'amountSum',label:'核销金额',align:'num',fmt:v=>U.n(v||0)},
    {k:'status',label:'状态',w:'80px'}]
};

/* ---------------- 7. 应付单据 ---------------- */

DOC.payRet={key:'payRet',title:'付款退款单',noLines:true,
  tip:'供应商退回多收的货款时使用。退款金额不得超过原付款单金额。',
  fields:[ARF.code,ARF.date,ARF.supp,
    {k:'srcCode',label:'原付款单',type:'select',opts:()=>[{v:'',t:'请选择付款单'}].concat(
      docSet('pay').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+U.n(d.amt)+' 元'})))},
    {k:'amt',label:'退款金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'reason',label:'退款原因',span:2},ARF.person,ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.supplierId) return UI.toast('请选择供应商','err'),false;
      const amt=U.num(d.amt); if(amt<=0) return UI.toast('退款金额必须大于 0','err'),false;
      if(d.srcCode){ const o=docSet('pay').find(x=>x.code===d.srcCode);
        if(o&&amt>U.num(o.amt)+0.005) return UI.toast('退款金额不能超过原付款单金额','err'),false; }
      setStatus(d,'已审核','审核'); UI.toast('审核成功：供应商应付余额已增加','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'supplierName',label:'供应商'},
    {k:'srcCode',label:'原付款单',w:'150px'},{k:'amt',label:'退款金额',align:'num',fmt:v=>U.n(v||0)},
    {k:'status',label:'状态',w:'80px'}]
};

DOC.prePay={key:'prePay',title:'预付款单',noLines:true,
  tip:'先付钱、后收货时使用。预付款不核销具体入库单，形成供应商预付余额。',
  fields:[ARF.code,ARF.date,ARF.supp,
    {k:'amt',label:'预付金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'expectMonth',label:'预计核销月份',type:'text'},
    {k:'person',label:'经办人',def:()=>DB.users[0]?DB.users[0].name:''},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.supplierId) return UI.toast('请选择供应商','err'),false;
      if(U.num(d.amt)<=0) return UI.toast('预付金额必须大于 0','err'),false;
      setStatus(d,'已审核','审核');
      UI.toast('审核成功：供应商预付余额 '+U.n(arpPrePaidBalance(d.supplierId))+' 元','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'supplierName',label:'供应商'},
    {k:'amt',label:'预付金额',align:'num',fmt:v=>'<b>'+U.n(v||0)+'</b>'},
    {k:'expectMonth',label:'预计核销月份',w:'120px'},{k:'status',label:'状态',w:'80px'}]
};

DOC.prePayRet={key:'prePayRet',title:'预付退款单',noLines:true,
  tip:'收回预付款时使用。退款金额不得超过该供应商当前预付余额。',
  fields:[ARF.code,ARF.date,ARF.supp,
    {k:'srcCode',label:'原预付款单',type:'select',opts:()=>[{v:'',t:'请选择预付款单'}].concat(
      docSet('prePay').filter(d=>d.status==='已审核').map(d=>({v:d.code,t:d.code+'　'+U.n(d.amt)+' 元'})))},
    {k:'amt',label:'退款金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'reason',label:'退款原因',span:2},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.supplierId) return UI.toast('请选择供应商','err'),false;
      const amt=U.num(d.amt), bal=arpPrePaidBalance(d.supplierId);
      if(amt<=0) return UI.toast('退款金额必须大于 0','err'),false;
      if(amt>bal+0.005) return UI.toast('退款金额超过可退预付余额 '+U.n(bal)+' 元','err'),false;
      setStatus(d,'已审核','审核'); UI.toast('审核成功：供应商预付余额剩余 '+U.n(arpPrePaidBalance(d.supplierId))+' 元','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'supplierName',label:'供应商'},
    {k:'srcCode',label:'原预付款单',w:'150px'},{k:'amt',label:'退款金额',align:'num',fmt:v=>U.n(v||0)},
    {k:'status',label:'状态',w:'80px'}]
};

DOC.othExp={key:'othExp',title:'其他支出单',noLines:true,
  tip:'与采购无关的支出：运费、办公费、利息、罚款等。只影响资金与损益，不冲减供应商应付。',
  fields:[ARF.code,ARF.date,
    {k:'expcatId',label:'支出类别',type:'master',coll:'expcats',req:true},
    {k:'amt',label:'支出金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'summary',label:'摘要',span:2},{k:'person',label:'经办人',def:()=>DB.users[0]?DB.users[0].name:''},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(U.num(d.amt)<=0) return UI.toast('支出金额必须大于 0','err'),false;
      setStatus(d,'已审核','审核'); UI.toast('审核成功：其他支出已登记','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},
    {k:'summary',label:'摘要'},{k:'expcatId',label:'支出类别',w:'120px',fmt:v=>{const x=DB.expcats.find(y=>y.id===v);return x?x.name:'—';}},
    {k:'amt',label:'支出金额',align:'num',fmt:v=>U.n(v||0)},{k:'status',label:'状态',w:'80px'}]
};

DOC.othExpRet={key:'othExpRet',title:'其他支出退款单',noLines:true,
  tip:'其他支出退回时使用，须关联原其他支出单。',
  fields:[ARF.code,ARF.date,{k:'srcCode',label:'原其他支出单',type:'text',req:true},
    {k:'expcatId',label:'支出类别',type:'master',coll:'expcats'},
    {k:'amt',label:'退款金额',type:'num',req:true,def:0},ARF.acct,ARF.way,
    {k:'reason',label:'退款原因',span:2},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(U.num(d.amt)<=0) return UI.toast('退款金额必须大于 0','err'),false;
      setStatus(d,'已审核','审核'); UI.toast('审核成功：其他支出退款已登记','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},{k:'srcCode',label:'原支出单',w:'150px'},
    {k:'amt',label:'退款金额',align:'num',fmt:v=>U.n(v||0)},{k:'status',label:'状态',w:'80px'}]
};

DOC.fundTrans={key:'fundTrans',title:'资金转账单',noLines:true,
  tip:'账户之间划转资金：银行转现金、A 账户转 B 账户。只改变账户余额分布，不影响应收应付与损益。',
  fields:[ARF.code,ARF.date,
    {k:'fromAccountId',label:'转出账户',type:'master',coll:'accounts',req:true},
    {k:'toAccountId',label:'转入账户',type:'master',coll:'accounts',req:true},
    {k:'amt',label:'转账金额',type:'num',req:true,def:0},ARF.way,
    {k:'summary',label:'摘要',span:2},ARF.remark],
  actions:AR_ACTS,
  handlers:{
    submit(k,d){ setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      if(!d.fromAccountId||!d.toAccountId) return UI.toast('请选择转出与转入账户','err'),false;
      if(d.fromAccountId===d.toAccountId) return UI.toast('转出与转入账户不能相同','err'),false;
      if(U.num(d.amt)<=0) return UI.toast('转账金额必须大于 0','err'),false;
      const bal=arpAccountBalance(d.fromAccountId);
      if(U.num(d.amt)>bal+0.005&&!confirm('转出账户当前余额 '+U.n(bal)+' 元，不足本次转账，仍要审核吗？')) return false;
      setStatus(d,'已审核','审核'); UI.toast('审核成功：账户余额已划转','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('已反审核','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},
    {k:'fromAccountId',label:'转出账户',w:'140px',fmt:v=>arpAcctName(v)},
    {k:'toAccountId',label:'转入账户',w:'140px',fmt:v=>arpAcctName(v)},
    {k:'amt',label:'转账金额',align:'num',fmt:v=>U.n(v||0)},{k:'status',label:'状态',w:'80px'}]
};
