/* =======================================================================
 * 应收应付模块（二）：资金流水 / 报表 / 台账页 / 对账函 / 帮助中心
 * =====================================================================*/

/* ---------------- 1. 资金与账龄基础 ---------------- */
function arpAcctName(id){ const a=DB.accounts.find(x=>x.id===id); return a?(a.code+' '+a.name):'—'; }
function arpOverdueDays(deadline){
  if(!deadline) return 0;
  const a=new Date(String(deadline).replace(/-/g,'/')), b=new Date(U.date().replace(/-/g,'/'));
  if(isNaN(a.getTime())) return 0;
  return Math.round((b-a)/86400000);
}
/** 所有已审核资金类单据的逐笔流水（收付 / 退款 / 其他收支 / 转账） */
function arpCashRows(f){
  const out=[];
  const push=(d,kind,dir,amt,party,acctId,summary,srcCode)=>{
    if(!d||d.status!=='已审核') return;
    if(f&&!dateIn(d.date,f)) return;
    out.push({code:d.code,date:d.date,kind:kind,dir:dir,amt:amt,party:party||'—',
      accountId:acctId||'',summary:summary||'',srcCode:srcCode||''});
  };
  docSet('recv').forEach(d=>push(d,'收款','in',U.num(d.amt),Find.custName(d.customerId),d.accountId,d.remark));
  docSet('recvRet').forEach(d=>push(d,'收款退款','out',U.num(d.amt),Find.custName(d.customerId),d.accountId,d.reason||d.remark,d.srcCode));
  docSet('preRecv').forEach(d=>push(d,'预收款','in',U.num(d.amt),Find.custName(d.customerId),d.accountId,d.remark));
  docSet('preRecvRet').forEach(d=>push(d,'预收退款','out',U.num(d.amt),Find.custName(d.customerId),d.accountId,d.reason||d.remark,d.srcCode));
  docSet('othInc').forEach(d=>push(d,'其他收入','in',U.num(d.amt),'—',d.accountId,d.summary));
  docSet('othIncRet').forEach(d=>push(d,'其他收入退款','out',U.num(d.amt),'—',d.accountId,d.reason||d.remark,d.srcCode));
  docSet('pay').forEach(d=>push(d,'付款','out',U.num(d.amt),Find.suppName(d.supplierId),d.accountId,d.remark));
  docSet('payRet').forEach(d=>push(d,'付款退款','in',U.num(d.amt),Find.suppName(d.supplierId),d.accountId,d.reason||d.remark,d.srcCode));
  docSet('prePay').forEach(d=>push(d,'预付款','out',U.num(d.amt),Find.suppName(d.supplierId),d.accountId,d.remark));
  docSet('prePayRet').forEach(d=>push(d,'预付退款','in',U.num(d.amt),Find.suppName(d.supplierId),d.accountId,d.reason||d.remark,d.srcCode));
  docSet('othExp').forEach(d=>push(d,'其他支出','out',U.num(d.amt),'—',d.accountId,d.summary));
  docSet('othExpRet').forEach(d=>push(d,'其他支出退款','in',U.num(d.amt),'—',d.accountId,d.reason||d.remark,d.srcCode));
  docSet('fundTrans').forEach(d=>{
    if(d.status!=='已审核'||(f&&!dateIn(d.date,f))) return;
    out.push({code:d.code,date:d.date,kind:'资金转出',dir:'out',amt:U.num(d.amt),
      party:arpAcctName(d.toAccountId),accountId:d.fromAccountId||'',summary:d.summary||'资金转出'});
    out.push({code:d.code,date:d.date,kind:'资金转入',dir:'in',amt:U.num(d.amt),
      party:arpAcctName(d.fromAccountId),accountId:d.toAccountId||'',summary:d.summary||'资金转入'});
  });
  return out.sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(a.code).localeCompare(String(b.code)));
}
/** 账户当前余额 = 期初 + 已审核收 − 已审核支 */
function arpAccountBalance(id){
  const a=DB.accounts.find(x=>x.id===id);
  let bal=a?U.num(a.balance):0;
  arpCashRows().forEach(r=>{ if(r.accountId!==id) return; bal+=(r.dir==='in'?r.amt:-r.amt); });
  return +bal.toFixed(2);
}
/** 客户应收汇总（期间内应收、核销、未收） */
function arpReceivableByCust(f){
  const map={};
  const put=id=>map[id||'—']||(map[id||'—']={custId:id||'',custName:Find.custName(id),sale:0,ret:0,recv:0,cnt:0});
  DB.docs.sout.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{const o=put(d.customerId);o.sale+=docAmtSum(d);o.cnt++;});
  DB.docs.srt.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{put(d.customerId).ret+=docAmtSum(d);});
  docSet('recv').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{put(d.customerId).recv+=U.num(d.amt);});
  docSet('writeoff').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{put(d.customerId).recv+=U.sum(d.lines||[],'thisAmt');});
  docSet('recvRet').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{put(d.customerId).recv-=U.num(d.amt);});
  return Object.values(map).map(o=>{
    const due=+(o.sale-o.ret).toFixed(2), open=+(due-o.recv).toFixed(2);
    return Object.assign(o,{due:due,open:open,pre:arpPreBalance(o.custId),
      rate:due>1e-9?Math.min(999,Math.round(o.recv/due*100))+'%':'—',
      state:open<=0.005?'<span class="tag t-green">已收清</span>':o.recv<=0.005?'<span class="tag t-red">未收款</span>':'<span class="tag t-orange">部分收款</span>'});
  }).filter(o=>Math.abs(o.due)>0.005||Math.abs(o.recv)>0.005||Math.abs(o.pre)>0.005);
}
/** 供应商应付汇总 */
function arpPayableBySupp(f){
  const map={};
  const put=id=>map[id||'—']||(map[id||'—']={suppId:id||'',suppName:Find.suppName(id),buy:0,ret:0,paid:0,cnt:0});
  DB.docs.pin.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{const o=put(d.supplierId);o.buy+=docAmtSum(d);o.cnt++;});
  DB.docs.pret.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{put(d.supplierId).ret+=docAmtSum(d);});
  docSet('pay').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{put(d.supplierId).paid+=U.num(d.amt);});
  docSet('payRet').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{put(d.supplierId).paid-=U.num(d.amt);});
  DB.docs.estadj.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{put(d.supplierId).buy+=U.num(d.diffSum);});
  return Object.values(map).map(o=>{
    const due=+(o.buy-o.ret).toFixed(2), open=+(due-o.paid).toFixed(2);
    return Object.assign(o,{due:due,open:open,pre:arpPrePaidBalance(o.suppId),
      rate:due>1e-9?Math.min(999,Math.round(o.paid/due*100))+'%':'—',
      state:open<=0.005?'<span class="tag t-green">已付清</span>':o.paid<=0.005?'<span class="tag t-red">未付款</span>':'<span class="tag t-orange">部分付款</span>'});
  }).filter(o=>Math.abs(o.due)>0.005||Math.abs(o.paid)>0.005||Math.abs(o.pre)>0.005);
}

/* ---------------- 2. 往来报表 ---------------- */
REPORT['ar.detail']={
  title:'应收账款明细表',desc:'逐张销售出库单列出应收、已收与未收，并按客户结算账期推算到期日与逾期天数。已收金额来自已审核收款单与核销单。',
  filters:['date','kw'],
  cols:[RC('code','出库单号',{w:'150px'}),RC('date','出库日期',{w:'96px'}),RC('customerName','客户'),
    RC('due','应收金额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'}),
    RC('paid','已收金额',{align:'num',fmt:v=>U.n(v)}),
    RC('open','未收余额',{align:'num',fmt:v=>v>0.005?'<span style="color:#c0272d;font-weight:700">'+U.n(v)+'</span>':U.n(0)}),
    RC('settle','结算账期',{w:'96px'}),RC('deadline','到期日',{w:'100px'}),
    RC('overdue','逾期天数',{align:'num',w:'90px',fmt:v=>v>0?'<span style="color:#c0272d">'+v+'</span>':(v>-8?'<span style="color:#c8791a">'+v+'</span>':'—')}),
    RC('state','状态',{w:'90px'})],
  rows(f){
    return DB.docs.sout.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).map(d=>{
      const due=docAmtSum(d), paid=arpRecvOf(d.code), open=+Math.max(0,due-paid).toFixed(2);
      const c=Find.cust(d.customerId), settle=(c&&c.settle)||'月结30天';
      const dl=arpAddDays(d.date,arpSettleDays(c));
      return {code:d.code,date:d.date,customerName:Find.custName(d.customerId),due:due,paid:paid,open:open,
        settle:settle,deadline:dl,overdue:arpOverdueDays(dl),
        state:open<=0.005?'<span class="tag t-green">已收清</span>':paid<=0.005?'<span class="tag t-red">未收款</span>':'<span class="tag t-orange">部分收款</span>'};
    }).filter(r=>!f.kw||U.like(r.code+r.customerName,f.kw))
      .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  },
  sumRows(rows){ return {label:'未收合计',at:0,amountAt:5,amount:U.sum(rows,'open')}; }
};

REPORT['ap.detail']={
  title:'应付账款明细表',desc:'逐张采购入库单列出应付、已付与未付，按供应商结算账期推算到期日。已付金额来自已审核付款单。',
  filters:['date','kw'],
  cols:[RC('code','入库单号',{w:'150px'}),RC('date','入库日期',{w:'96px'}),RC('suppName','供应商'),
    RC('due','应付金额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'}),
    RC('paid','已付金额',{align:'num',fmt:v=>U.n(v)}),
    RC('open','未付余额',{align:'num',fmt:v=>v>0.005?'<span style="color:#c0272d;font-weight:700">'+U.n(v)+'</span>':U.n(0)}),
    RC('settle','结算账期',{w:'96px'}),RC('deadline','到期日',{w:'100px'}),
    RC('overdue','逾期天数',{align:'num',w:'90px',fmt:v=>v>0?'<span style="color:#c0272d">'+v+'</span>':(v>-8?'<span style="color:#c8791a">'+v+'</span>':'—')}),
    RC('state','状态',{w:'90px'})],
  rows(f){
    return DB.docs.pin.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).map(d=>{
      const due=docAmtSum(d), paid=arpPayOf(d.code), open=+Math.max(0,due-paid).toFixed(2);
      const s=Find.supp(d.supplierId), settle=(s&&s.settle)||'月结30天';
      const dl=arpAddDays(d.date,arpSettleDays(s));
      return {code:d.code,date:d.date,suppName:Find.suppName(d.supplierId),due:due,paid:paid,open:open,
        settle:settle,deadline:dl,overdue:arpOverdueDays(dl),
        state:open<=0.005?'<span class="tag t-green">已付清</span>':paid<=0.005?'<span class="tag t-red">未付款</span>':'<span class="tag t-orange">部分付款</span>'};
    }).filter(r=>!f.kw||U.like(r.code+r.suppName,f.kw))
      .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  },
  sumRows(rows){ return {label:'未付合计',at:0,amountAt:5,amount:U.sum(rows,'open')}; }
};

REPORT['ar.sum']={
  title:'应收账款汇总表',desc:'按客户汇总应收、已核销、未收与预收余额，并给出回款率。预收余额指客户已付但尚未核销到具体出库单的金额。',
  filters:['date','kw'],
  cols:[RC('custName','客户'),RC('cnt','出库单数',{align:'num',w:'90px'}),
    RC('sale','出库金额',{align:'num',fmt:v=>U.n(v)}),RC('ret','退货冲减',{align:'num',fmt:v=>U.n(v)}),
    RC('due','应收金额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'}),
    RC('recv','已核销',{align:'num',fmt:v=>U.n(v)}),
    RC('open','未收余额',{align:'num',fmt:v=>v>0.005?'<span style="color:#c0272d;font-weight:700">'+U.n(v)+'</span>':U.n(0)}),
    RC('pre','预收余额',{align:'num',fmt:v=>U.n(v)}),RC('rate','回款率',{align:'num',w:'86px'}),RC('state','状态',{w:'90px'})],
  rows(f){ return arpReceivableByCust(f).filter(r=>!f.kw||U.like(r.custName,f.kw)); },
  sumRows(rows){ return {label:'未收合计',at:0,amountAt:5,amount:U.sum(rows,'open')}; }
};

REPORT['ap.sum']={
  title:'应付账款汇总表',desc:'按供应商汇总应付、已核销、未付与预付余额，并给出付款率。',
  filters:['date','kw'],
  cols:[RC('suppName','供应商'),RC('cnt','入库单数',{align:'num',w:'90px'}),
    RC('buy','入库金额',{align:'num',fmt:v=>U.n(v)}),RC('ret','退货冲减',{align:'num',fmt:v=>U.n(v)}),
    RC('due','应付金额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'}),
    RC('paid','已核销',{align:'num',fmt:v=>U.n(v)}),
    RC('open','未付余额',{align:'num',fmt:v=>v>0.005?'<span style="color:#c0272d;font-weight:700">'+U.n(v)+'</span>':U.n(0)}),
    RC('pre','预付余额',{align:'num',fmt:v=>U.n(v)}),RC('rate','付款率',{align:'num',w:'86px'}),RC('state','状态',{w:'90px'})],
  rows(f){ return arpPayableBySupp(f).filter(r=>!f.kw||U.like(r.suppName,f.kw)); },
  sumRows(rows){ return {label:'未付合计',at:0,amountAt:5,amount:U.sum(rows,'open')}; }
};

REPORT['ar.warn']={
  title:'应收账款预警表',desc:'只看需要跟催的单据：已逾期，或距到期日不足 7 天。逾期 30 天以上标红，7 天内到期标蓝。',
  filters:['date','kw'],
  cols:[RC('customerName','客户'),RC('code','出库单号',{w:'150px'}),RC('date','出库日期',{w:'96px'}),
    RC('deadline','到期日',{w:'100px'}),RC('overdue','逾期天数',{align:'num',w:'90px',fmt:v=>v>0?'<span style="color:#c0272d;font-weight:700">'+v+'</span>':'—'}),
    RC('open','未收余额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'}),
    RC('level','预警级别',{w:'110px'})],
  rows(f){
    const out=[];
    DB.docs.sout.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{
      const due=docAmtSum(d), paid=arpRecvOf(d.code), open=+Math.max(0,due-paid).toFixed(2);
      if(open<=0.005) return;
      const c=Find.cust(d.customerId);
      const dl=arpAddDays(d.date,arpSettleDays(c)), od=arpOverdueDays(dl);
      if(od< -7) return;
      const level=od>30?'<span class="tag t-red">高危逾期</span>':od>0?'<span class="tag t-orange">已逾期</span>':'<span class="tag t-blue">即将到期</span>';
      out.push({customerName:Find.custName(d.customerId),code:d.code,date:d.date,deadline:dl,overdue:od,open:open,level:level});
    });
    return out.filter(r=>!f.kw||U.like(r.code+r.customerName,f.kw)).sort((a,b)=>b.overdue-a.overdue);
  },
  sumRows(rows){ return {label:'预警金额',at:0,amountAt:5,amount:U.sum(rows,'open')}; }
};

REPORT['ap.warn']={
  title:'应付账款预警表',desc:'列出已到期或 7 天内到期的应付单据，用于安排付款计划，避免逾期影响供应商关系。',
  filters:['date','kw'],
  cols:[RC('suppName','供应商'),RC('code','入库单号',{w:'150px'}),RC('date','入库日期',{w:'96px'}),
    RC('deadline','到期日',{w:'100px'}),RC('overdue','逾期天数',{align:'num',w:'90px',fmt:v=>v>0?'<span style="color:#c0272d;font-weight:700">'+v+'</span>':'—'}),
    RC('open','未付余额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'}),
    RC('level','预警级别',{w:'110px'})],
  rows(f){
    const out=[];
    DB.docs.pin.filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>{
      const due=docAmtSum(d), paid=arpPayOf(d.code), open=+Math.max(0,due-paid).toFixed(2);
      if(open<=0.005) return;
      const s=Find.supp(d.supplierId);
      const dl=arpAddDays(d.date,arpSettleDays(s)), od=arpOverdueDays(dl);
      if(od< -7) return;
      const level=od>30?'<span class="tag t-red">高危逾期</span>':od>0?'<span class="tag t-orange">已逾期</span>':'<span class="tag t-blue">即将到期</span>';
      out.push({suppName:Find.suppName(d.supplierId),code:d.code,date:d.date,deadline:dl,overdue:od,open:open,level:level});
    });
    return out.filter(r=>!f.kw||U.like(r.code+r.suppName,f.kw)).sort((a,b)=>b.overdue-a.overdue);
  },
  sumRows(rows){ return {label:'应付预警',at:0,amountAt:5,amount:U.sum(rows,'open')}; }
};

/** 对账单：按客户/供应商逐笔列往来，余额按对象累计 */
function arpStmtRows(f,side){
  const list=[];
  const inF=d=>d.status==='已审核'&&dateIn(d.date,f);
  if(side==='ar'){
    DB.docs.sout.filter(inF).forEach(d=>list.push({partyId:d.customerId,partyName:Find.custName(d.customerId),
      date:d.date,kind:'销售出库',code:d.code,txt:'应收增加',debit:docAmtSum(d),credit:0}));
    DB.docs.srt.filter(inF).forEach(d=>list.push({partyId:d.customerId,partyName:Find.custName(d.customerId),
      date:d.date,kind:'销售退货',code:d.code,txt:'应收减少',debit:-docAmtSum(d),credit:0}));
    docSet('recv').filter(inF).forEach(d=>list.push({partyId:d.customerId,partyName:Find.custName(d.customerId),
      date:d.date,kind:'收款核销',code:d.code,txt:'收款核销',debit:0,credit:U.num(d.amt)}));
    docSet('recvRet').filter(inF).forEach(d=>list.push({partyId:d.customerId,partyName:Find.custName(d.customerId),
      date:d.date,kind:'收款退款',code:d.code,txt:'退款冲回',debit:U.num(d.amt),credit:0}));
    docSet('writeoff').filter(inF).forEach(d=>list.push({partyId:d.customerId,partyName:Find.custName(d.customerId),
      date:d.date,kind:'预收核销',code:d.code,txt:'预收核销',debit:0,credit:U.sum(d.lines||[],'thisAmt')}));
  } else {
    DB.docs.pin.filter(inF).forEach(d=>list.push({partyId:d.supplierId,partyName:Find.suppName(d.supplierId),
      date:d.date,kind:'采购入库',code:d.code,txt:'应付增加',debit:docAmtSum(d),credit:0}));
    DB.docs.pret.filter(inF).forEach(d=>list.push({partyId:d.supplierId,partyName:Find.suppName(d.supplierId),
      date:d.date,kind:'采购退货',code:d.code,txt:'应付减少',debit:-docAmtSum(d),credit:0}));
    docSet('pay').filter(inF).forEach(d=>list.push({partyId:d.supplierId,partyName:Find.suppName(d.supplierId),
      date:d.date,kind:'付款核销',code:d.code,txt:'付款核销',debit:0,credit:U.num(d.amt)}));
    docSet('payRet').filter(inF).forEach(d=>list.push({partyId:d.supplierId,partyName:Find.suppName(d.supplierId),
      date:d.date,kind:'付款退款',code:d.code,txt:'退款冲回',debit:U.num(d.amt),credit:0}));
  }
  list.sort((a,b)=>String(a.partyName).localeCompare(String(b.partyName))||String(a.date).localeCompare(String(b.date))||String(a.code).localeCompare(String(b.code)));
  const bal={};
  list.forEach(r=>{ bal[r.partyId]=(bal[r.partyId]||0)+r.debit-r.credit; r.balance=+bal[r.partyId].toFixed(2); });
  return list.filter(r=>!f.kw||U.like(r.partyName+r.code,f.kw));
}
const AR_STMT_COLS=[RC('partyName','对象'),RC('date','日期',{w:'96px'}),RC('kind','业务类型',{w:'100px'}),
  RC('code','单据编号',{w:'150px'}),RC('txt','摘要',{w:'100px'}),
  RC('debit','增加',{align:'num',fmt:v=>v?U.n(v):''}),RC('credit','减少',{align:'num',fmt:v=>v?U.n(v):''}),
  RC('balance','往来余额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'})];

REPORT['ar.stmt']={
  title:'客户对账单',desc:'按客户逐笔列出出库、退货、收款核销与退款，并累计往来余额。在上方关键字输入客户名称可只对一家。',
  filters:['date','kw'],cols:AR_STMT_COLS,
  rows(f){ return arpStmtRows(f,'ar'); },
  sumRows(rows){ return {label:'对账笔数',at:0,amountAt:7,amount:rows.length?null:null,txt:rows.length+' 笔'}; }
};
REPORT['ap.stmt']={
  title:'供应商对账单',desc:'按供应商逐笔列出采购入库、退货、付款核销与退款，并累计往来余额。',
  filters:['date','kw'],cols:AR_STMT_COLS,
  rows(f){ return arpStmtRows(f,'ap'); },
  sumRows(rows){ return {label:'对账笔数',at:0,amountAt:7,amount:null,txt:rows.length+' 笔'}; }
};

/* ---------------- 3. 资金分析 ---------------- */
REPORT['fund.daily']={
  title:'企业收支明细表',desc:'全部已审核资金单据的逐笔流水：收款、付款、预收预付、退款、其他收支与账户转账。转入记收入，转出记支出。',
  filters:['date','kw'],
  cols:[RC('date','日期',{w:'96px'}),RC('kind','单据类型',{w:'110px'}),RC('code','单据编号',{w:'150px'}),
    RC('party','往来对象'),RC('summary','摘要'),
    RC('inAmt','收入',{align:'num',fmt:v=>v?U.n(v):''}),RC('outAmt','支出',{align:'num',fmt:v=>v?U.n(v):''}),
    RC('acctName','账户',{w:'150px'})],
  rows(f){
    return arpCashRows(f).map(r=>({date:r.date,kind:r.kind,code:r.code,party:r.party,summary:r.summary,
      inAmt:r.dir==='in'?r.amt:0,outAmt:r.dir==='out'?r.amt:0,acctName:arpAcctName(r.accountId)}))
      .filter(r=>!f.kw||U.like(r.kind+r.code+r.party+r.summary,f.kw));
  },
  sumRows(rows){
    const i=U.sum(rows,'inAmt'), o=U.sum(rows,'outAmt');
    return {label:'合计',at:0,amount:null,txt:'收入 '+U.n(i)+' ／ 支出 '+U.n(o)+' ／ 净额 '+U.n(i-o)};
  }
};

REPORT['fund.age']={
  title:'账龄分析表',desc:'按客户统计未收账款落在各账龄区间：未逾期、逾期 1–30 天、31–60 天、61–90 天、90 天以上。账龄按结算到期日起算。',
  filters:['date','kw'],
  cols:[RC('custName','客户'),RC('total','未收总额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'}),
    RC('b0','未逾期',{align:'num',fmt:v=>U.n(v)}),RC('b30','逾期1-30天',{align:'num',fmt:v=>U.n(v)}),
    RC('b60','31-60天',{align:'num',fmt:v=>U.n(v)}),RC('b90','61-90天',{align:'num',fmt:v=>U.n(v)}),
    RC('b999','90天以上',{align:'num',fmt:v=>v>0.005?'<span style="color:#c0272d;font-weight:700">'+U.n(v)+'</span>':U.n(v)}),
    RC('maxOd','最长逾期',{align:'num',w:'90px',fmt:v=>v>0?v+' 天':'—'})],
  rows(f){
    const map={};
    DB.docs.sout.filter(d=>d.status==='已审核').forEach(d=>{
      const due=docAmtSum(d), paid=arpRecvOf(d.code), open=+Math.max(0,due-paid).toFixed(2);
      if(open<=0.005) return;
      const c=Find.cust(d.customerId);
      const dl=arpAddDays(d.date,arpSettleDays(c)), od=arpOverdueDays(dl);
      const o=map[d.customerId]||(map[d.customerId]={custName:Find.custName(d.customerId),total:0,b0:0,b30:0,b60:0,b90:0,b999:0,maxOd:0});
      o.total+=open;
      if(od<=0) o.b0+=open; else if(od<=30) o.b30+=open; else if(od<=60) o.b60+=open; else if(od<=90) o.b90+=open; else o.b999+=open;
      o.maxOd=Math.max(o.maxOd,od);
    });
    return Object.values(map).map(o=>{ ['total','b0','b30','b60','b90','b999'].forEach(k=>o[k]=+o[k].toFixed(2)); return o; })
      .filter(r=>!f.kw||U.like(r.custName,f.kw)).sort((a,b)=>b.total-a.total);
  },
  sumRows(rows){ return {label:'未收合计',at:0,amountAt:1,amount:U.sum(rows,'total')}; }
};

REPORT['fund.other']={
  title:'其他收支明细表',desc:'只统计与购销无关的收支：其他收入、其他支出及各自的退款。用于核对费用与营业外收支。',
  filters:['date','kw'],
  cols:[RC('date','日期',{w:'96px'}),RC('kind','类型',{w:'120px'}),RC('code','单据编号',{w:'150px'}),
    RC('catName','类别'),RC('summary','摘要'),
    RC('inAmt','收入',{align:'num',fmt:v=>v?U.n(v):''}),RC('outAmt','支出',{align:'num',fmt:v=>v?U.n(v):''})],
  rows(f){
    const list=[];
    docSet('othInc').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>list.push({date:d.date,kind:'其他收入',code:d.code,
      catName:(DB.incats.find(x=>x.id===d.incatId)||{}).name||'—',summary:d.summary||d.remark||'',inAmt:U.num(d.amt),outAmt:0}));
    docSet('othIncRet').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>list.push({date:d.date,kind:'其他收入退款',code:d.code,
      catName:(DB.incats.find(x=>x.id===d.incatId)||{}).name||'—',summary:d.reason||'',inAmt:0,outAmt:U.num(d.amt)}));
    docSet('othExp').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>list.push({date:d.date,kind:'其他支出',code:d.code,
      catName:(DB.expcats.find(x=>x.id===d.expcatId)||{}).name||'—',summary:d.summary||d.remark||'',inAmt:0,outAmt:U.num(d.amt)}));
    docSet('othExpRet').filter(d=>d.status==='已审核'&&dateIn(d.date,f)).forEach(d=>list.push({date:d.date,kind:'其他支出退款',code:d.code,
      catName:(DB.expcats.find(x=>x.id===d.expcatId)||{}).name||'—',summary:d.reason||'',inAmt:U.num(d.amt),outAmt:0}));
    return list.filter(r=>!f.kw||U.like(r.kind+r.code+r.catName+r.summary,f.kw)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  },
  sumRows(rows){
    const i=U.sum(rows,'inAmt'), o=U.sum(rows,'outAmt');
    return {label:'合计',at:0,amount:null,txt:'收入 '+U.n(i)+' ／ 支出 '+U.n(o)+' ／ 净额 '+U.n(i-o)};
  }
};

REPORT['fund.acct']={
  title:'账户收支明细表',desc:'按结算账户汇总本期收入、支出与净流入，转出转入按两个账户分别计入。',
  filters:['date'],
  cols:[RC('acctName','账户',{w:'200px'}),RC('inAmt','收入',{align:'num',fmt:v=>U.n(v)}),
    RC('outAmt','支出',{align:'num',fmt:v=>U.n(v)}),
    RC('net','净流入',{align:'num',fmt:v=>'<b style="color:'+(v<0?'#c0272d':'#0a7d4f')+'">'+U.n(v)+'</b>'}),
    RC('cnt','笔数',{align:'num',w:'80px'})],
  rows(f){
    const map={};
    arpCashRows(f).forEach(r=>{
      const o=map[r.accountId]||(map[r.accountId]={acctName:arpAcctName(r.accountId),inAmt:0,outAmt:0,cnt:0});
      if(r.dir==='in') o.inAmt+=r.amt; else o.outAmt+=r.amt; o.cnt++;
    });
    return Object.values(map).map(o=>{ o.inAmt=+o.inAmt.toFixed(2); o.outAmt=+o.outAmt.toFixed(2); o.net=+(o.inAmt-o.outAmt).toFixed(2); return o; });
  },
  sumRows(rows){ return {label:'净流入合计',at:0,amountAt:3,amount:U.sum(rows,'net')}; }
};

REPORT['fund.balance']={
  title:'账户余额表',desc:'账户期初余额加本期已审核收支，得到当前余额。审核收付款即时影响本表。',
  filters:['date'],
  cols:[RC('acctName','账户',{w:'200px'}),RC('bank','开户银行'),
    RC('begin','期初余额',{align:'num',fmt:v=>U.n(v)}),RC('inAmt','本期收入',{align:'num',fmt:v=>U.n(v)}),
    RC('outAmt','本期支出',{align:'num',fmt:v=>U.n(v)}),
    RC('end','当前余额',{align:'num',fmt:v=>'<b>'+U.n(v)+'</b>'})],
  rows(f){
    return DB.accounts.map(a=>{
      const begin=U.num(a.balance);
      let i=0,o=0;
      arpCashRows(f).forEach(r=>{ if(r.accountId!==a.id) return; if(r.dir==='in') i+=r.amt; else o+=r.amt; });
      return {acctName:arpAcctName(a.id),bank:a.bank||'—',begin:begin,inAmt:+i.toFixed(2),outAmt:+o.toFixed(2),
        end:+(begin+i-o).toFixed(2)};
    });
  },
  sumRows(rows){ return {label:'余额合计',at:0,amountAt:5,amount:U.sum(rows,'end')}; }
};

/* ---------------- 4. 台账页 ---------------- */
/** 待收款清单 */
function arpTodoPage(){
  const f=App.filters['ar.todo']||(App.filters['ar.todo']={kw:''});
  const rows=[];
  DB.docs.sout.filter(d=>d.status==='已审核').forEach(d=>{
    const due=docAmtSum(d), paid=arpRecvOf(d.code), open=+Math.max(0,due-paid).toFixed(2);
    if(open<=0.005) return;
    const c=Find.cust(d.customerId), dl=arpAddDays(d.date,arpSettleDays(c)), od=arpOverdueDays(dl);
    rows.push({code:d.code,date:d.date,customerName:Find.custName(d.customerId),due:due,paid:paid,open:open,
      deadline:dl,overdue:od,
      level:od>30?'<span class="tag t-red">高危</span>':od>0?'<span class="tag t-orange">逾期</span>':od>=-7?'<span class="tag t-blue">临期</span>':'<span class="tag t-gray">正常</span>'});
  });
  rows.sort((a,b)=>b.overdue-a.overdue);
  const list=rows.filter(r=>!f.kw||U.like(r.code+r.customerName,f.kw));
  const tot=U.sum(list,'open'), over=U.sum(list.filter(r=>r.overdue>0),'open');
  let h='<div class="page">'+pageHead('待收款清单','列出所有已审核但未收清的销售出库单，按逾期天数排序。点「去收款」直接打开收款单，系统会自动带出该客户的未收单据。');
  h+='<div class="kpi-row" style="grid-template-columns:repeat(4,1fr)">'+
    kpi('','待收单据',list.length+' 张','','未收清出库单','')+
    kpi('','待收金额',U.n(tot,0),'元','含未到期','')+
    kpi('','已逾期',U.n(over,0),'元','需要立即跟催','r')+
    kpi('','逾期单据',rows.filter(r=>r.overdue>0).length+' 张','','按到期日判断','t')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>待收款明细</b><span class="su">'+list.length+' 张</span><div class="spacer"></div>'+
    '<input class="inp w200" placeholder="单号 / 客户" value="'+U.h(f.kw)+'" onchange="App.setFilter(\'ar.todo\',\'kw\',this.value)">'+
    '<button class="btn pri" onclick="openPage(\'ar.recv\')">去收款</button>'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  h+=UI.table({id:'artodo',rows:list,pageSize:20,
    emptyTitle:'没有待收款项',emptyDesc:'审核销售出库单后，未收清的出库单会自动出现在这里。',
    cols:[{k:'level',label:'预警',w:'80px'},{k:'customerName',label:'客户'},{k:'code',label:'出库单号',w:'150px'},
      {k:'date',label:'出库日期',w:'96px'},{k:'deadline',label:'到期日',w:'100px'},
      {k:'overdue',label:'逾期天数',align:'num',w:'90px',fmt:v=>v>0?'<span style="color:#c0272d;font-weight:700">'+v+'</span>':'—'},
      {k:'due',label:'应收',align:'num',fmt:v=>U.n(v)},{k:'paid',label:'已收',align:'num',fmt:v=>U.n(v)},
      {k:'open',label:'未收',align:'num',fmt:v=>'<b style="color:#c0272d">'+U.n(v)+'</b>'}]});
  h+='<div class="hint" style="margin-top:8px">去收款：新建收款单 → 选客户 → 明细里点「销售出库单」下拉，只能选到该客户未收清的单据 → 本次核销金额默认等于未收余额。</div>';
  h+='</div></div>';
  return h;
}

/** 合并收款记录 */
function arpMergePage(){
  let h='<div class="page">'+pageHead('合并收款记录',
    '把同一客户、同一账户下多张草稿收款单合并成一张，便于一次入账。合并后原单标记为「已合并」，不再参与核算。');
  const groups={};
  docSet('recv').filter(d=>d.status==='草稿'&&d.lines&&d.lines.length).forEach(d=>{
    const k=(d.customerId||'')+'|'+(d.accountId||'');
    (groups[k]=groups[k]||{custId:d.customerId,acctId:d.accountId,list:[]}).list.push(d);
  });
  const gs=Object.values(groups).filter(g=>g.list.length>=2);
  h+='<div class="kpi-row" style="grid-template-columns:repeat(3,1fr)">'+
    kpi('','草稿收款单',docSet('recv').filter(d=>d.status==='草稿').length+' 张','','可参与合并','')+
    kpi('','可合并分组',gs.length+' 组','','同客户同账户且≥2张','')+
    kpi('','已合并单据',docSet('recv').filter(d=>d.status==='已合并').length+' 张','','仅作历史留档','t')+'</div>';
  h+='<div class="card"><div class="toolbar"><b>合并候选</b><span class="su">'+gs.length+' 组</span><div class="spacer"></div>'+
    '<button class="btn" onclick="App.rerender()">刷新</button></div>';
  if(!gs.length){
    h+='<div class="empty"><div class="et">暂无可合并的收款单</div><div class="es">同一客户、同一结算账户下存在 2 张以上草稿收款单时，会在这里出现合并入口。</div></div>';
  } else {
    gs.forEach((g,gi)=>{
      h+='<div class="card-hd" style="margin-top:6px">'+U.h(Find.custName(g.custId))+'　'+U.h(arpAcctName(g.acctId))+
        '　<span class="su">'+g.list.length+' 张，合计 '+U.n(U.sum(g.list,'amt'))+' 元</span></div>';
      h+='<table class="tb"><thead><tr><th>单据编号</th><th>日期</th><th class="num">收款金额</th><th class="num">核销行数</th><th>操作</th></tr></thead><tbody>';
      g.list.forEach(d=>{ h+='<tr><td>'+U.h(d.code)+'</td><td>'+U.h(d.date)+'</td><td class="num">'+U.n(d.amt)+'</td>'+
        '<td class="num">'+((d.lines||[]).length)+'</td><td><span class="btn-lnk" onclick="jumpDoc(\'recv\',\''+d.id+'\')">查看</span></td></tr>'; });
      h+='</tbody></table>';
      h+='<div style="padding:8px 0"><button class="btn pri" onclick="arpMergeRun('+gi+')">合并为一单</button></div>';
    });
  }
  h+='</div></div>';
  window._arpMergeGroups=gs;
  return h;
}
function arpMergeRun(gi){
  const g=(window._arpMergeGroups||[])[gi];
  if(!g||g.list.length<2) return UI.toast('该分组已不满足合并条件','warn');
  UI.confirm('将 '+g.list.length+' 张收款单合并为一张，金额合计 '+U.n(U.sum(g.list,'amt'))+' 元？合并后原单标记为已合并。',()=>{
    const d=newDoc('recv');
    d.customerId=g.custId; d.accountId=g.acctId; d.date=U.date();
    d.remark='由 '+g.list.map(x=>x.code).join('、')+' 合并生成';
    d.lines=[];
    let total=0;
    g.list.forEach(src=>{
      (src.lines||[]).forEach(l=>{ d.lines.push(Object.assign({},l)); total+=U.num(l.thisAmt); });
      src.status='已合并'; src.mergedTo=d.code;
    });
    d.amt=+total.toFixed(2);
    docSet('recv').push(d);
    Cloud.touch(); UI.toast('已合并为 '+d.code+'，请补充日期后提交审核','ok'); App.rerender();
  },'合并收款单');
}

/** 对账函模板 */
function arpLetterTplPage(){
  const c=conf();
  if(c.letterTpl==null) c.letterTpl=[
    '往来对账函','',
    '致：{客户}','',
    '　　感谢贵司长期以来的支持。为核对双方往来账款，现将截至 {截止日} 的往来情况函告如下：',
    '　　本期应收发生额 {应收} 元，已核销 {已收} 元，未收余额 {未收} 元。',
    '　　请贵司核对无误后盖章确认；如有差异，请在下方注明并回传。','',
    '　　顺颂商祺。','',
    '{我方单位}　{日期}'].join('\n');
  let h='<div class="page">'+pageHead('对账函模板','维护对账函正文。占位符会在生成时自动替换：{客户} {截止日} {应收} {已收} {未收} {我方单位} {日期}。');
  h+='<div class="card"><div class="toolbar"><b>模板正文</b><div class="spacer"></div>'+
    '<button class="btn pri" onclick="arpTplSave()">保存模板</button>'+
    '<button class="btn" onclick="arpTplReset()">恢复默认</button></div>';
  h+='<div style="padding:10px"><textarea id="arpTplBox" style="width:100%;height:320px;font-family:var(--ff);line-height:1.9;padding:10px;border:1px solid var(--line);border-radius:3px">'+U.h(c.letterTpl)+'</textarea>';
  h+='<div class="hint" style="margin-top:8px">保存后立即生效，「往来对账函」页面会用这份模板生成函件。</div></div></div></div>';
  return h;
}
function arpTplSave(){
  const v=document.getElementById('arpTplBox').value;
  conf().letterTpl=v; Cloud.touch(); UI.toast('模板已保存','ok');
}
function arpTplReset(){
  conf().letterTpl=null; Cloud.touch(); UI.toast('已恢复默认模板','ok'); App.rerender();
}

/** 往来对账函 */
function arpLetterPage(){
  const f=App.filters['ar.letter']||(App.filters['ar.letter']={custId:'',to:''});
  const custs=DB.customers.map(c=>'<option value="'+c.id+'" '+(f.custId===c.id?'selected':'')+'>'+U.h(c.name)+'</option>').join('');
  let h='<div class="page">'+pageHead('往来对账函','选客户与截止日，按模板生成对账函，可直接打印或另存为 PDF 发给客户。');
  h+='<div class="card"><div class="toolbar"><b>生成条件</b><div class="spacer"></div></div>';
  h+='<div class="query"><label>客户</label><select class="sel w200" onchange="App.setFilter(\'ar.letter\',\'custId\',this.value)"><option value="">请选择客户</option>'+custs+'</select>'+
    '<label>截止日</label><input class="inp" type="date" style="width:140px" value="'+U.h(f.to||U.date())+'" onchange="App.setFilter(\'ar.letter\',\'to\',this.value)">'+
    '<button class="btn pri" onclick="arpLetterPrint()">打印 / 另存 PDF</button></div>';
  if(!f.custId){
    h+='<div class="empty"><div class="et">请选择客户</div><div class="es">选择客户与截止日后，这里会显示对账函预览。</div></div>';
  } else {
    h+='<div id="arpLetterBox" style="background:#fff;border:1px solid var(--line);border-radius:3px;padding:34px 40px;max-width:760px;margin:12px auto;line-height:2;font-size:13px">'+
      arpLetterHTML(f.custId,f.to||U.date())+'</div>';
  }
  h+='</div></div>';
  return h;
}
function arpLetterHTML(custId,to){
  const c=Find.cust(custId)||{};
  const rows=arpStmtRows({to:to},'ar').filter(r=>r.partyId===custId);
  const due=U.sum(rows,'debit'), recv=U.sum(rows,'credit');
  const open=+(due-recv).toFixed(2);
  const tpl=conf().letterTpl||'致：{客户}\n未收余额 {未收} 元。';
  const txt=tpl.replace(/\{客户\}/g,c.name||'')
    .replace(/\{截止日\}/g,to).replace(/\{应收\}/g,U.n(due)).replace(/\{已收\}/g,U.n(recv))
    .replace(/\{未收\}/g,U.n(open)).replace(/\{我方单位\}/g,DB.org).replace(/\{日期\}/g,U.date());
  const body=txt.split('\n').map(l=>l?('<p style="margin:0 0 10px">'+U.h(l)+'</p>'):'<p style="margin:0 0 10px">&nbsp;</p>').join('');
  const detail='<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:12px">'+
    '<thead><tr style="background:#f5f7fa"><th style="border:1px solid #dcdfe6;padding:6px;text-align:left">日期</th>'+
    '<th style="border:1px solid #dcdfe6;padding:6px;text-align:left">单据</th>'+
    '<th style="border:1px solid #dcdfe6;padding:6px;text-align:right">应收增加</th>'+
    '<th style="border:1px solid #dcdfe6;padding:6px;text-align:right">收款减少</th>'+
    '<th style="border:1px solid #dcdfe6;padding:6px;text-align:right">余额</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><td style="border:1px solid #dcdfe6;padding:5px">'+U.h(r.date)+'</td>'+
      '<td style="border:1px solid #dcdfe6;padding:5px">'+U.h(r.kind+' '+r.code)+'</td>'+
      '<td style="border:1px solid #dcdfe6;padding:5px;text-align:right">'+(r.debit?U.n(r.debit):'')+'</td>'+
      '<td style="border:1px solid #dcdfe6;padding:5px;text-align:right">'+(r.credit?U.n(r.credit):'')+'</td>'+
      '<td style="border:1px solid #dcdfe6;padding:5px;text-align:right">'+U.n(r.balance)+'</td></tr>').join('')+
    '</tbody></table>';
  return '<div style="font-size:17px;font-weight:700;text-align:center;margin-bottom:18px">'+
    U.h((tpl.split('\n')[0]||'往来对账函'))+'</div>'+body+detail+
    '<div style="margin-top:26px;display:flex;justify-content:space-between;font-size:12px">'+
    '<div>贵司确认（盖章）：____________</div><div>日期：____________</div></div>';
}
function arpLetterPrint(){
  const f=App.filters['ar.letter']||{};
  if(!f.custId) return UI.toast('请先选择客户','warn');
  const html='<html><head><meta charset="utf-8"><title>往来对账函</title>'+
    '<style>body{font-family:"Microsoft YaHei",sans-serif;padding:18mm 16mm;color:#222;line-height:1.9;font-size:13px}'+
    'table{border-collapse:collapse;width:100%}@page{size:A4;margin:12mm}</style></head><body>'+
    arpLetterHTML(f.custId,f.to||U.date())+'</body></html>';
  const f2=document.createElement('iframe');
  f2.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f2);
  const d=f2.contentDocument; d.open(); d.write(html); d.close();
  setTimeout(()=>{ try{ f2.contentWindow.focus(); f2.contentWindow.print(); }catch(e){ UI.toast('打印窗口被浏览器拦截','warn'); }
    setTimeout(()=>f2.remove(),1500); },320);
}

/* ---------------- 5. 页面注册 ---------------- */
const AR_PAGES={'ar.todo':arpTodoPage,'ar.merge':arpMergePage,'ar.tpl':arpLetterTplPage,'ar.letter':arpLetterPage};
