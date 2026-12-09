/* =======================================================================
 * 收付款单（金蝶式）：收款/付款信息子表 + 选择源单 + 自动核销 + 底部汇总
 * =====================================================================*/

/* ---------------- 1. 资金子表（收款信息 / 付款信息） ---------------- */
function docSubTableHTML(key,doc,ro){
  const cfg=DOC[key].subTable; if(!cfg) return '';
  const rows=doc[cfg.field]||(doc[cfg.field]=[]);
  let h='<div class="card2"><div class="card2-hd"><span class="tg" onclick="toggleCard(this)">▼</span>'+
    U.h(cfg.title||'收付款信息')+'<span class="sub">'+U.h(cfg.tip||'可按账户分多笔登记，金额合计用于核销源单')+'</span>'+
    '<div class="hd-r">'+
    (ro?'':'<span class="su">优惠金额</span><input class="inp" style="width:96px;height:24px" type="number" step="any" id="fld_discount" value="'+U.h(doc.discount||0)+'" onchange="onSubChange(\''+key+'\')">'+
      '<button class="btn sm" onclick="addSubLine(\''+key+'\')">+ 增行</button>')+
    '</div></div>';
  h+='<div class="card2-bd tight"><table class="tb tb-mini"><thead><tr><th class="ctr" style="width:34px">#</th>';
  (cfg.cols||[]).forEach(c=>{ h+='<th class="'+(c.align||'')+'" style="'+(c.w?'width:'+c.w+';':'')+'">'+U.h(c.label)+(c.req?'<span class="req">*</span>':'')+'</th>'; });
  if(!ro) h+='<th class="ctr" style="width:52px">操作</th>';
  h+='</tr></thead><tbody>';
  if(!rows.length){
    h+='<tr><td colspan="'+((cfg.cols||[]).length+2)+'" style="padding:0"><div class="empty" style="padding:18px">'+
      '<div class="et">尚未登记'+U.h(cfg.title||'')+'</div><div class="es">点右上角「+ 增行」按账户逐笔登记，合计金额自动参与核销</div></div></td></tr>';
  }
  rows.forEach((r,i)=>{
    h+='<tr><td class="ctr" style="color:#9aa8b8">'+(i+1)+'</td>';
    (cfg.cols||[]).forEach(c=>{
      const id='sb_'+i+'_'+c.k;
      if(ro){ h+='<td class="'+(c.align||'')+'"><span style="display:block;padding:0 6px">'+(c.type==='num'?U.n(r[c.k]||0):U.h(r[c.k]||''))+'</span></td>'; return; }
      if(c.type==='master'){
        const arr=(DB[c.coll]||[]).filter(x=>!c.filter||c.filter(x));
        h+='<td class="'+(c.align||'')+'"><select class="sel" id="'+id+'" onchange="onSubChange(\''+key+'\')"><option value="">请选择</option>'+
          arr.map(x=>'<option value="'+x.id+'" '+(r[c.k]===x.id?'selected':'')+'>'+U.h(masterLabel(x))+'</option>').join('')+'</select></td>';
      } else if(c.type==='select'){
        const arr=typeof c.opts==='function'?c.opts():c.opts||[];
        h+='<td class="'+(c.align||'')+'"><select class="sel" id="'+id+'" onchange="onSubChange(\''+key+'\')">'+
          arr.map(o=>{ const v=typeof o==='object'?o.v:o,t=typeof o==='object'?o.t:o;
            return '<option value="'+U.h(v)+'" '+(r[c.k]===v?'selected':'')+'>'+U.h(t)+'</option>'; }).join('')+'</select></td>';
      } else {
        const t=c.type==='num'?'number':'text';
        h+='<td class="'+(c.align||'')+'"><input class="inp" type="'+t+'" '+(c.type==='num'?'step="any"':'')+' id="'+id+
          '" value="'+U.h(r[c.k]==null?'':r[c.k])+'" onchange="onSubChange(\''+key+'\')"></td>';
      }
    });
    if(!ro) h+='<td class="ctr"><span class="btn-lnk" style="color:#c0272d" onclick="delSubLine(\''+key+'\','+i+')">删除</span></td>';
    h+='</tr>';
  });
  const tot=(cfg.total||[]).map(k=>U.sum(rows,k));
  h+='</tbody><tfoot><tr><td></td>';
  (cfg.cols||[]).forEach((c,ci)=>{
    if(ci===0) h+='<td style="font-weight:600">合计</td>';
    else { const idx=(cfg.total||[]).indexOf(c.k); h+='<td class="num" style="font-weight:700">'+(idx>=0?U.n(tot[idx]):'')+'</td>'; }
  });
  h+='<td></td></tr></tfoot></table></div></div>';
  return h;
}
function collectSubTable(key,doc){
  const cfg=DOC[key].subTable; if(!cfg) return;
  const arr=doc[cfg.field]||[];
  arr.forEach((r,i)=>{
    (cfg.cols||[]).forEach(c=>{
      if(c.type==='calc') return;
      const e=document.getElementById('sb_'+i+'_'+c.k); if(!e) return;
      r[c.k]= c.type==='num'?U.num(e.value):e.value;
    });
  });
  const d=document.getElementById('fld_discount'); if(d) doc.discount=U.num(d.value);
  if(cfg.amtField) doc[cfg.amtField]=+U.sum(arr,cfg.amtField==='amt'?'amt':'amt').toFixed(2);
}
function addSubLine(key){
  const doc=UI._curDoc; if(!doc) return;
  collectDoc(key,doc);
  const cfg=DOC[key].subTable, arr=doc[cfg.field]||(doc[cfg.field]=[]);
  const row={};
  (cfg.cols||[]).forEach(c=>{ row[c.k]= c.type==='num'?0:(c.def!=null?c.def:''); });
  arr.push(row);
  refreshDocForm(key,doc);
}
function delSubLine(key,i){
  const doc=UI._curDoc; if(!doc) return;
  collectDoc(key,doc);
  const cfg=DOC[key].subTable, arr=doc[cfg.field]||[];
  if(!confirm('确认删除第 '+(i+1)+' 行'+(DOC[key].subTable.title||'')+'？')) return;
  arr.splice(i,1);
  refreshDocForm(key,doc);
}
function onSubChange(key){
  const doc=UI._curDoc; if(!doc) return;
  collectDoc(key,doc);
  const bar=document.getElementById('docTotalBar'); if(bar) bar.innerHTML=docTotalBarInner(key,doc);
}

/* ---------------- 2. 底部汇总条（核销总金额 / 转预收） ---------------- */
function writeOffTarget(doc){
  return +Math.max(0,U.num(doc.amt)-U.num(doc.discount||0)).toFixed(2);
}
function docTotalBarInner(key,doc){
  const m=DOC[key]; if(!m.cashFlow) return '';
  const target=writeOffTarget(doc), w=+U.sum(doc.lines||[],'thisAmt').toFixed(2);
  const rest=+(target-w).toFixed(2);
  const isRecv=m.cashFlow==='recv';
  const over=rest<-0.005;
  return '<div class="dtb-item"><span>'+(isRecv?'收款':'付款')+'核销总金额</span><b>¥'+U.n(w)+'</b></div>'+
    '<div class="dtb-item"><span>'+(isRecv?'转预收':'转预付')+'金额</span><b class="'+(over?'neg':'')+'">¥'+U.n(over?0:rest)+'</b></div>'+
    (over?'<div class="dtb-item"><span class="neg">核销超出'+(isRecv?'收款':'付款')+'金额</span><b class="neg">¥'+U.n(-rest)+'</b></div>':'');
}
function docTotalBarHTML(key,doc){
  if(!DOC[key].cashFlow) return '';
  return '<div class="doc-totalbar" id="docTotalBar">'+docTotalBarInner(key,doc)+'</div>';
}

/* ---------------- 3. 客户/供应商往来余额 ---------------- */
function arpCustOpenTotal(custId){
  if(!custId) return 0;
  let s=0;
  DB.docs.sout.filter(d=>d.status==='已审核'&&d.customerId===custId).forEach(d=>{
    s+=Math.max(0,docAmtSum(d)-arpRecvOf(d.code));
  });
  return +s.toFixed(2);
}
function arpSuppOpenTotal(suppId){
  if(!suppId) return 0;
  let s=0;
  DB.docs.pin.filter(d=>d.status==='已审核'&&d.supplierId===suppId).forEach(d=>{
    s+=Math.max(0,docAmtSum(d)-arpPayOf(d.code));
  });
  docSet('woFee').filter(d=>d.status==='已审核'&&d.supplierId===suppId).forEach(d=>{
    s+=Math.max(0,docAmtSum(d)-arpPayOf(d.code));
  });
  return +s.toFixed(2);
}
function arpIsWoFee(code){
  return !DB.docs.pin.some(d=>d.code===code) && docSet('woFee').some(d=>d.code===code);
}

/* ---------------- 4. 选择源单（页签式多选） ---------------- */
function spTabs(key){
  return DOC[key].cashFlow==='recv'
    ? [{k:'sout',label:'销售出库单',type:'销售出库单'}]
    : [{k:'pin',label:'采购入库单',type:'采购入库单'},{k:'woFee',label:'委外加工费用单',type:'委外加工费用单'}];
}
function srcPickerRows(key,tab){
  const doc=UI._curDoc, cfg=DOC[key].srcPicker, isRecv=DOC[key].cashFlow==='recv';
  const partyId=isRecv?doc.customerId:doc.supplierId;
  let list=[];
  if(tab==='pin') list=DB.docs.pin.slice();
  else if(tab==='woFee') list=docSet('woFee').slice();
  else list=(DB.docs[tab]||[]).slice();
  list=list.filter(d=>d.status==='已审核'&&(!partyId||d[isRecv?'customerId':'supplierId']===partyId));
  const used={}; (doc.lines||[]).forEach(l=>{ if(l.srcCode) used[l.srcCode]=1; });
  return list.map(d=>{
    const st=arpDocState(tab==='woFee'?'pin':tab,d.code);
    return {code:d.code,date:d.date,party:isRecv?Find.custName(d.customerId):Find.suppName(d.supplierId),
      emp:d.empName||Find.userName(d.creator)||'',dept:Find.deptName(d.deptId)||'',
      status:d.status,settle:st.settle||'',total:st.due,paid:st.paid,open:st.open,
      remark:d.remark||'',used:!!used[d.code],_d:d};
  }).filter(r=>r.open>0.005);
}
function openSrcPicker(key){
  const doc=UI._curDoc; if(!doc) return;
  collectDoc(key,doc);
  const isRecv=DOC[key].cashFlow==='recv';
  if(isRecv&&!doc.customerId) return UI.toast('请先选择客户，再选择源单','warn');
  if(!isRecv&&!doc.supplierId) return UI.toast('请先选择供应商，再选择源单','warn');
  UI._sp={key:key,tab:spTabs(key)[0].k,checked:{},sel:{}};
  paintSrcPicker(false);
}
function paintSrcPicker(repaint){
  const sp=UI._sp, key=sp.key, isRecv=DOC[key].cashFlow==='recv';
  const tabs=spTabs(key);
  const rows=srcPickerRows(key,sp.tab);
  sp.sel={}; rows.forEach(r=>{ sp.sel[r.code]=r; });
  let body='<div class="sp-tabs">';
  tabs.forEach(t=>{ body+='<span class="'+(sp.tab===t.k?'on':'')+'" onclick="spGoTab(\''+t.k+'\')">'+U.h(t.label)+'</span>'; });
  body+='</div>';
  body+='<div class="sp-query"><input class="inp w220" id="spKw" placeholder="搜索单据编号 / '+(isRecv?'客户':'供应商')+'" value="'+U.h(sp.kw||'')+'" oninput="spFilter()">'+
    '<button class="btn" onclick="spFilter()">显示筛选</button>'+
    '<span class="su" style="margin-left:auto">已选中 <b id="spCount">0</b> 条</span></div>';
  body+='<div class="sp-tb"><table class="tb" id="spTable"><thead><tr>'+
    '<th class="ctr" style="width:34px"><input type="checkbox" onclick="spAll(this.checked)"></th>'+
    '<th style="width:92px">单据日期</th><th style="width:150px">单据编号</th>'+
    '<th>'+(isRecv?'客户':'供应商')+'</th><th style="width:84px">业务员</th><th style="width:84px">部门</th>'+
    '<th style="width:78px">审核状态</th><th style="width:86px">'+(isRecv?'收款状态':'付款状态')+'</th>'+
    '<th class="num" style="width:100px">成交金额</th><th class="num" style="width:100px">已'+(isRecv?'收':'付')+'</th>'+
    '<th class="num" style="width:104px">未'+(isRecv?'收':'付')+'</th><th style="width:96px">结算日期</th></tr></thead><tbody>';
  if(!rows.length){
    body+='<tr><td colspan="12" style="padding:0"><div class="empty" style="padding:26px"><div class="et">没有可核销的单据</div>'+
      '<div class="es">'+(isRecv?'该客户':'该供应商')+'暂无「已审核且未结清」的'+U.h((tabs.find(t=>t.k===sp.tab)||{}).label||'')+'</div></div></td></tr>';
  }
  rows.forEach(r=>{
    const chk=!!sp.checked[r.code];
    body+='<tr class="sp-row'+(r.used?' used':'')+'" data-code="'+U.h(r.code)+'">'+
      '<td class="ctr"><input type="checkbox" '+(chk?'checked':'')+' onchange="spToggle(this,\''+U.h(r.code)+'\')"></td>'+
      '<td>'+U.h(r.date)+'</td><td class="mono">'+U.h(r.code)+(r.used?' <span class="tag t-blue">已在本单</span>':'')+'</td>'+
      '<td>'+U.h(r.party)+'</td><td>'+U.h(r.emp)+'</td><td>'+U.h(r.dept)+'</td>'+
      '<td>'+tagOf(r.status)+'</td><td>'+(r.open<=0.005?'<span class="tag t-green">已结清</span>':'<span class="tag t-orange">未结清</span>')+'</td>'+
      '<td class="num">'+U.n(r.total)+'</td><td class="num">'+U.n(r.paid)+'</td>'+
      '<td class="num"><b style="color:#c0272d">'+U.n(r.open)+'</b></td><td>'+U.h(r.settle||'—')+'</td></tr>';
  });
  body+='</tbody><tfoot><tr><td></td><td colspan="8" style="font-weight:600">合计</td>'+
    '<td class="num" style="font-weight:700">'+U.n(U.sum(rows,'total'))+'</td>'+
    '<td class="num">'+U.n(U.sum(rows,'paid'))+'</td>'+
    '<td class="num" style="font-weight:700;color:#c0272d">'+U.n(U.sum(rows,'open'))+'</td><td></td></tr></tfoot></table></div>';
  body+='<div class="hint" style="margin-top:7px">勾选需要的源单，点「确定」带入到「源单信息」；带出后可用「自动核销」按金额依次填满未核销余额。</div>';
  const footer='<div class="meta">共 '+rows.length+' 条　已选 <b id="spCount2">0</b> 条</div>'+
    '<button class="btn" data-close>取消</button><button class="btn pri" onclick="spConfirm()">确定</button>';
  if(repaint){
    document.getElementById('modalTitle').innerHTML='选择源单';
    document.getElementById('modalBody').innerHTML=body;
    document.getElementById('modalFoot').innerHTML=footer;
    document.querySelectorAll('#modalFoot [data-close]').forEach(b=>b.onclick=()=>UI.close());
    spSyncCount();
  } else {
    UI.modal({title:'选择源单',width:'wide',body,footer,onMount(){ spSyncCount(); }});
  }
}
function spGoTab(k){ UI._sp.tab=k; paintSrcPicker(true); }
function spFilter(){ const e=document.getElementById('spKw'); UI._sp.kw=e?e.value:''; paintSrcPicker(true); }
function spToggle(el,code){
  if(el.checked) UI._sp.checked[code]=UI._sp.sel[code]||{code:code}; else delete UI._sp.checked[code];
  spSyncCount();
}
function spAll(on){
  const sp=UI._sp;
  if(on) Object.keys(sp.sel).forEach(c=>{ sp.checked[c]=sp.sel[c]; }); else sp.checked={};
  paintSrcPicker(true);
}
function spSyncCount(){
  const n=Object.keys(UI._sp.checked||{}).length;
  ['spCount','spCount2'].forEach(id=>{ const e=document.getElementById(id); if(e) e.textContent=n; });
}
function spConfirm(){
  const sp=UI._sp, key=sp.key;
  const doc=UI._curDoc;
  const picked=Object.keys(sp.checked).map(c=>sp.checked[c]).filter(Boolean);
  if(!picked.length) return UI.toast('请先勾选要核销的源单','warn');
  const isRecv=DOC[key].cashFlow==='recv';
  const keep=(doc.lines||[]).filter(l=>l.srcCode&&!picked.some(p=>p.code===l.srcCode));
  const add=picked.map(r=>({srcCode:r.code,srcType:r.type||(isRecv?'销售出库单':'采购入库单'),srcDate:r.date,
    srcSettleDate:r.settle||'',srcRemark:r.remark||'',srcTotal:r.total,paidAmt:r.paid,openAmt:r.open,thisAmt:0}));
  doc.lines=keep.concat(add);
  UI.close();
  refreshDocForm(key,doc);
  UI.toast('已带入 '+add.length+' 张源单，可点「自动核销」或手工填本次核销金额','ok');
}

/* ---------------- 5. 自动核销 ---------------- */
function autoWriteOff(key){
  const doc=UI._curDoc; if(!doc) return;
  collectDoc(key,doc);
  if(!(doc.lines||[]).length) return UI.toast('请先点「选择源单」带入待核销单据','warn');
  const isRecv=DOC[key].cashFlow==='recv';
  let left=writeOffTarget(doc);
  if(left<=0) return UI.toast('请先填写'+(isRecv?'收款':'付款')+'金额','warn');
  doc.lines.forEach(l=>{
    const st=arpDocState(isRecv?'sout':'pin',l.srcCode);
    const v=Math.min(st.open,left);
    l.thisAmt=+v.toFixed(2);
    left=+(left-v).toFixed(2);
  });
  refreshDocForm(key,doc);
  UI.toast(left>0.005?('已自动核销，剩余 ¥'+U.n(left)+' 转为'+(isRecv?'预收':'预付')):'已按金额自动核销全部源单','ok');
}

/* ---------------- 6. 收款单 / 付款单 ---------------- */
const RECV_CASH_FIELDS=[
  {k:'code',label:'单据编号',type:'ro',ro:true},
  {k:'customerId',label:'客户',type:'master',coll:'customers',req:true},
  {k:'date',label:'单据日期',type:'date',req:true},
  {k:'deptId',label:'部门',type:'master',coll:'depts'},
  {k:'empName',label:'业务员',type:'text',def:()=>DB.users[0]?DB.users[0].name:''},
  {k:'balTips',label:'应收款余额',type:'ro',ro:true,val:d=>'￥ '+U.n(arpCustOpenTotal(d.customerId))},
  {k:'remark',label:'单据备注',type:'textarea',span:4}
];
const RECV_CASH_SUB={field:'payLines',title:'收款信息',act:'收款',amtField:'amt',
  tip:'可按账户分多笔登记，金额合计 = 收款金额，用于核销源单',
  cols:[{k:'accountId',label:'收款账户',type:'master',coll:'accounts',w:'170px',req:true},
    {k:'way',label:'收款方式',type:'select',opts:['银行转账','现金','承兑汇票','支票','其他'],w:'120px',def:'银行转账'},
    {k:'amt',label:'收款金额',type:'num',align:'num',w:'120px',req:true},
    {k:'fee',label:'手续费',type:'num',align:'num',w:'96px'},
    {k:'tradeNo',label:'交易号/票号',w:'150px'},
    {k:'remark',label:'收款备注'}],
  total:['amt','fee']};

function cashLines(isRecv){
  return [
    {k:'srcDate',label:'源单日期',type:'calc',w:'92px',fmt:v=>U.h(v||'')},
    {k:'srcType',label:'源单类型',type:'calc',w:'104px',fmt:v=>U.h(v||'')},
    {k:'srcCode',label:'源单编号',type:'select',w:'180px',opts:(l,doc)=>isRecv?arpOpenSources(doc.customerId,'sout'):arpOpenPaySources(doc.supplierId)},
    {k:'srcSettleDate',label:'源单结算日期',type:'calc',w:'110px',fmt:v=>U.h(v||'')},
    {k:'srcRemark',label:'源单备注',type:'calc',fmt:v=>U.h(v||'')},
    {k:'srcTotal',label:'源单总额',type:'calc',align:'num',w:'98px',fmt:v=>U.n(v||0)},
    {k:'paidAmt',label:'源单已核销金额',type:'calc',align:'num',w:'124px',fmt:v=>U.n(v||0)},
    {k:'openAmt',label:'源单未核销金额',type:'calc',align:'num',w:'124px',fmt:v=>U.n(v||0)},
    {k:'thisAmt',label:'本次核销金额',type:'num',align:'num',w:'116px',def:0}
  ];
}
function cashFoot(doc,isRecv){
  const s=+U.sum(doc.lines||[],'thisAmt').toFixed(2), target=writeOffTarget(doc);
  const diff=+(s-target).toFixed(2);
  return '<td></td><td></td><td></td><td></td><td></td>'+
    '<td class="num">'+U.n(U.sum(doc.lines||[],'srcTotal'))+'</td>'+
    '<td class="num">'+U.n(U.sum(doc.lines||[],'paidAmt'))+'</td>'+
    '<td class="num">'+U.n(U.sum(doc.lines||[],'openAmt'))+'</td>'+
    '<td class="num" style="font-weight:700;color:'+(Math.abs(diff)>0.01?'#c0272d':'#0a7d4f')+'">'+U.n(s)+
    (Math.abs(diff)>0.01?'（差 '+U.n(diff)+'）':' ✓')+'</td>';
}
function cashValidate(doc,isRecv){
  const target=writeOffTarget(doc), s=+U.sum(doc.lines||[],'thisAmt').toFixed(2);
  if(target<=0) return (isRecv?'收款':'付款')+'金额必须大于 0';
  if(!(doc.lines||[]).length) return '请点「选择源单」带入待核销单据';
  if(s<=0) return '请填写本次核销金额';
  if(Math.abs(s-target)>0.01) return '核销合计 '+U.n(s)+' 与'+(isRecv?'收款':'付款')+'金额 '+U.n(target)+' 不一致';
  const seen={};
  for(const l of doc.lines){
    if(!l.srcCode) return '源单信息存在未选择源单的行';
    if(seen[l.srcCode]) return '源单 '+l.srcCode+' 重复核销，请合并为一行';
    seen[l.srcCode]=1;
    const st=arpDocState(isRecv?'sout':'pin',l.srcCode);
    if(U.num(l.thisAmt)>st.open+0.005) return '源单 '+l.srcCode+' 核销金额超过未核销余额';
  }
  return '';
}

DOC.recv={key:'recv',title:'收款单',lineTitle:'源单信息',cashFlow:'recv',noLines:false,
  tip:'收到客户货款时录入：先选客户，再点「选择源单」勾选未收清的销售出库单，系统按未收余额自动核销；多收的部分转为预收。',
  srcPicker:{mode:'recv'},
  fields:RECV_CASH_FIELDS,
  subTable:RECV_CASH_SUB,
  lines:cashLines(true),
  actions:AR_ACTS,
  onLine(l,doc,k){ if(k==='srcCode') arpFillLine(l,'recv'); },
  calcLine(l){ arpCalcLine(l,'recv'); },
  footLine(doc){ return cashFoot(doc,true); },
  validate(doc){ return cashValidate(doc,true); },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请至少核销一张销售出库单','err'),false; setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      const err=cashValidate(d,true);
      if(err) return UI.toast(err,'err'),false;
      setStatus(d,'已审核','审核'); notify('收款单 '+d.code+' 已审核，核销 '+d.lines.length+' 张出库单');
      UI.toast('审核成功：出库单已收金额与客户应收余额已更新','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('反审核成功，核销金额已回退','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'176px'},{k:'date',label:'日期',w:'96px'},{k:'customerName',label:'客户'},
    {k:'amt',label:'收款金额',align:'num',fmt:v=>'<b>'+U.n(v||0)+'</b>'},
    {k:'written',label:'已核销',align:'num',fmt:(v,r)=>U.n(U.sum(r.lines||[],'thisAmt'))},
    {k:'openRest',label:'转预收',align:'num',fmt:(v,r)=>U.n(Math.max(0,U.num(r.amt)-U.num(r.discount||0)-U.sum(r.lines||[],'thisAmt')))},
    {k:'way',label:'收款方式',w:'100px'},{k:'status',label:'状态',w:'80px'}]
};

const PAY_CASH_FIELDS=[
  {k:'code',label:'单据编号',type:'ro',ro:true},
  {k:'supplierId',label:'供应商',type:'master',coll:'suppliers',req:true},
  {k:'date',label:'单据日期',type:'date',req:true},
  {k:'deptId',label:'部门',type:'master',coll:'depts'},
  {k:'empName',label:'业务员',type:'text',def:()=>DB.users[0]?DB.users[0].name:''},
  {k:'balTips',label:'应付款余额',type:'ro',ro:true,val:d=>'￥ '+U.n(arpSuppOpenTotal(d.supplierId))},
  {k:'remark',label:'单据备注',type:'textarea',span:4}
];
DOC.pay={key:'pay',title:'付款单',lineTitle:'源单信息',cashFlow:'pay',noLines:false,
  tip:'支付供应商货款或委外加工费时录入：先选供应商，再点「选择源单」勾选未付清的采购入库单 / 委外加工费用单，按未付余额自动核销。',
  srcPicker:{mode:'pay'},
  fields:PAY_CASH_FIELDS,
  subTable:{field:'payLines',title:'付款信息',act:'付款',amtField:'amt',
    tip:'可按账户分多笔登记，金额合计 = 付款金额，用于核销源单',
    cols:[{k:'accountId',label:'付款账户',type:'master',coll:'accounts',w:'170px',req:true},
      {k:'way',label:'付款方式',type:'select',opts:['银行转账','现金','承兑汇票','支票','其他'],w:'120px',def:'银行转账'},
      {k:'amt',label:'付款金额',type:'num',align:'num',w:'120px',req:true},
      {k:'fee',label:'手续费',type:'num',align:'num',w:'96px'},
      {k:'tradeNo',label:'交易号/票号',w:'150px'},
      {k:'remark',label:'付款备注'}],
    total:['amt','fee']},
  lines:cashLines(false),
  actions:AR_ACTS,
  onLine(l,doc,k){ if(k==='srcCode') arpFillLine(l,'pay'); },
  calcLine(l){ arpCalcLine(l,'pay'); },
  footLine(doc){ return cashFoot(doc,false); },
  validate(doc){ return cashValidate(doc,false); },
  handlers:{
    submit(k,d){ if(!d.lines.length) return UI.toast('请至少核销一张应付单据','err'),false; setStatus(d,'已提交','提交'); UI.toast('已提交','ok'); },
    audit(k,d){
      const err=cashValidate(d,false);
      if(err) return UI.toast(err,'err'),false;
      setStatus(d,'已审核','审核'); notify('付款单 '+d.code+' 已审核，核销 '+d.lines.length+' 张应付单据');
      UI.toast('审核成功：入库单已付金额与供应商应付余额已更新','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('反审核成功，核销金额已回退','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'176px'},{k:'date',label:'日期',w:'96px'},{k:'supplierName',label:'供应商'},
    {k:'amt',label:'付款金额',align:'num',fmt:v=>'<b>'+U.n(v||0)+'</b>'},
    {k:'written',label:'已核销',align:'num',fmt:(v,r)=>U.n(U.sum(r.lines||[],'thisAmt'))},
    {k:'openRest',label:'转预付',align:'num',fmt:(v,r)=>U.n(Math.max(0,U.num(r.amt)-U.num(r.discount||0)-U.sum(r.lines||[],'thisAmt')))},
    {k:'way',label:'付款方式',w:'100px'},{k:'status',label:'状态',w:'80px'}]
};
