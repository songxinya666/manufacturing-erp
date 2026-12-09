import io, re, sys
p = 'index.html'
s = open(p, encoding='utf-8').read()
orig = s

def rep(old, new, cnt=1, label=''):
    global s
    assert old in s, 'NOT FOUND: ' + (label or old[:60])
    s = s.replace(old, new, cnt)

# ---------------------------------------------------------------- 1. 编码规则
rep("""function nextCode(type){
  const r=DB.codeRules[type]||{prefix:'DJ',datefmt:'YYYYMMDD',len:4};
  const d=new Date(), p=n=>String(n).padStart(2,'0');
  const ds=(r.datefmt||'YYYYMMDD').replace('YYYY',d.getFullYear()).replace('MM',p(d.getMonth()+1)).replace('DD',p(d.getDate()));
  DB.seq[type]=(DB.seq[type]||0)+1;
  return r.prefix+ds+String(DB.seq[type]).padStart(r.len||4,'0');
}""",
"""function nextCode(type){
  const r=DB.codeRules[type]||{prefix:'DJ',datefmt:'YYYYMMDD',len:5};
  const d=new Date(), p=n=>String(n).padStart(2,'0');
  const ds=(r.datefmt||'YYYYMMDD').replace('YYYY',d.getFullYear()).replace('MM',p(d.getMonth()+1)).replace('DD',p(d.getDate()));
  // 金蝶规则：前缀-日期-流水，流水按「单据类型+日期」独立计数，跨天自动从 1 开始
  const sk=type+'@'+ds;
  DB.seq[sk]=(DB.seq[sk]||0)+1;
  return r.prefix+'-'+ds+'-'+String(DB.seq[sk]).padStart(r.len||5,'0');
}""", label='nextCode')

rep("Object.keys(R).forEach(k=>DB.codeRules[k]={prefix:R[k],datefmt:'YYYYMMDD',len:4,reset:'日'});",
    "Object.keys(R).forEach(k=>DB.codeRules[k]={prefix:R[k],datefmt:'YYYYMMDD',len:5,sep:'-',reset:'日'});",
    label='codeRules len')

rep("""  h+='<div style="overflow:auto"><table class="tb"><thead><tr><th style="width:150px">单据类型</th><th>单据名称</th><th style="width:150px">前缀</th><th style="width:150px">日期格式</th><th style="width:110px">流水位数</th><th style="width:220px">示例</th></tr></thead><tbody>';""",
"""  h+='<div class="hint" style="margin:0 0 8px">编码结构：<b>前缀</b> + 「-」+ <b>日期</b> + 「-」+ <b>流水号</b>，例如 <b class="mono">XSDD-20261205-00001</b>（销售订单）、<b class="mono">SKD-20261205-00001</b>（收款单）。流水号按单据类型 + 日期独立计数，跨天从 1 重新开始。</div>';
  h+='<div style="overflow:auto"><table class="tb"><thead><tr><th style="width:150px">单据类型</th><th>单据名称</th><th style="width:150px">前缀</th><th style="width:150px">日期格式</th><th style="width:110px">流水位数</th><th style="width:240px">示例</th></tr></thead><tbody>';""",
    label='codeRulePage head')

rep("""      '<td class="mono su">'+U.h(r.prefix+'20260101'+String(1).padStart(U.num(r.len),'0'))+'</td></tr>';""",
    """      '<td class="mono su">'+U.h(r.prefix+'-20260101-'+String(1).padStart(U.num(r.len),'0'))+'</td></tr>';""",
    label='codeRulePage sample')

rep("DB.codeRules[k]={prefix:p.value.trim()||DB.codeRules[k].prefix,datefmt:d.value,len:Math.max(3,Math.min(8,U.num(l.value)||4))};",
    "DB.codeRules[k]={prefix:p.value.trim()||DB.codeRules[k].prefix,datefmt:d.value,len:Math.max(3,Math.min(8,U.num(l.value)||5))};",
    label='saveCodeRules default len')

# ---------------------------------------------------------------- 2. 表头字段支持 val(doc)
rep("""  const fiHTML=f=>'<div class="fi '+(f.span?'span'+f.span:'')+'"><label>'+U.h(f.label)+(f.req?'<span class="req">*</span>':'')+'</label>'+
    fieldHTML(f,doc[f.k],ro||f.ro,'fld_'+f.k,doc)+'</div>';""",
"""  const fiHTML=f=>'<div class="fi '+(f.span?'span'+f.span:'')+'"><label>'+U.h(f.label)+(f.req?'<span class="req">*</span>':'')+'</label>'+
    fieldHTML(f,(f.val?f.val(doc):doc[f.k]),ro||f.ro,'fld_'+f.k,doc)+'</div>';""",
    label='field val')

# ---------------------------------------------------------------- 3. collectDoc 收集子表
rep("""  if(document.getElementById('fld_discRate')) doc.discRate=U.num(get('fld_discRate'));""",
"""  if(document.getElementById('fld_discRate')) doc.discRate=U.num(get('fld_discRate'));
  if(m.subTable) collectSubTable(key,doc);""",
    label='collectDoc subTable')

# ---------------------------------------------------------------- 4. docFormHTML 插入收款信息卡片 / 底部汇总
rep("""  h+=docBarHTML(key,doc);
  h+=docFieldCardsHTML(key,doc,ro);""",
"""  h+=docBarHTML(key,doc);
  h+=docFieldCardsHTML(key,doc,ro);
  if(m.subTable) h+=docSubTableHTML(key,doc,ro);""",
    label='docFormHTML subTable')

rep("""  // 费用及付款
  if(m.payPanel) h+=docPayPanelHTML(key,doc);
  // 关联信息
  h+= docExtraHTML(key,doc);
  h+='</div>';
  return h;
}""",
"""  // 费用及付款
  if(m.payPanel) h+=docPayPanelHTML(key,doc);
  // 关联信息（收付款单不显示上下游卡片，源单已在「源单信息」中逐行列出）
  if(!m.cashFlow) h+= docExtraHTML(key,doc);
  h+= docTotalBarHTML(key,doc);
  h+='</div>';
  return h;
}""",
    label='docFormHTML end')

# ---------------------------------------------------------------- 5. 源单信息卡片头按钮
rep("""     '<div class="hd-r">'+(ro?'':'<button class="btn sm" onclick="addLine(\\''+key+'\\')">+ 增行</button>'+""",
"""     '<div class="hd-r">'+(ro?'':(m.srcPicker?'<button class="btn sm" onclick="openSrcPicker(\\''+key+'\\')">选择源单</button>'+
       '<button class="btn sm" onclick="autoWriteOff(\\''+key+'\\')">自动核销</button>':'')+'<button class="btn sm" onclick="addLine(\\''+key+'\\')">+ 增行</button>'+""",
    label='lines card buttons')

# ---------------------------------------------------------------- 6. 顶部操作条：选择源单 / 保存并新增
rep("""  let h='<div class="docbar">';
  if(!ro&&st!=='作废'){
    h+='<button class="db pri" onclick="saveDoc(\\''+key+'\\')"><span class="bi">▣</span>保存</button>';
    h+='<button class="db" onclick="saveDoc(\\''+key+'\\',1)"><span class="bi">＋</span>保存并提交</button>';
    h+='<span class="sep"></span>';
  }""",
"""  let h='<div class="docbar">';
  if(!ro&&st!=='作废'&&m.srcPicker) h+='<button class="db" onclick="openSrcPicker(\\''+key+'\\')"><span class="bi">⇲</span>选择源单</button>';
  if(!ro&&st!=='作废'){
    h+='<button class="db pri" onclick="saveDoc(\\''+key+'\\')"><span class="bi">▣</span>保存</button>';
    h+='<button class="db" onclick="saveDocAndNew(\\''+key+'\\')"><span class="bi">＋</span>保存并提交</button>';
    h+='<span class="sep"></span>';
  }""",
    label='docbar')

# ---------------------------------------------------------------- 7. saveDocAndNew
rep("""/** 单据动作分发 */""",
"""/** 保存并新增：保存当前单据后立即开一张空白单据 */
function saveDocAndNew(key){
  const doc=UI._curDoc; if(!doc) return;
  const set=docSet(key);
  saveDoc(key);
  if(!set.find(x=>x.id===doc.id)) return;   // 保存失败（明细为空等）时不再新建
  setTimeout(()=>openDoc(key,'new'),50);
}

/** 单据动作分发 */""",
    label='saveDocAndNew')

# ---------------------------------------------------------------- 8. arpDocState 补结算日/备注
rep("""  if(!d) return {due:0,paid:0,open:0,date:'',doc:null};
  const due=docAmtSum(d);
  const paid=(key==='sout')?arpRecvOf(code):arpPayOf(code);
  return {due:+due.toFixed(2),paid:+paid.toFixed(2),open:+Math.max(0,due-paid).toFixed(2),date:d.date,doc:d};""",
"""  if(!d) return {due:0,paid:0,open:0,date:'',settle:'',remark:'',doc:null};
  const due=docAmtSum(d);
  const paid=(key==='sout')?arpRecvOf(code):arpPayOf(code);
  const party=(key==='sout')?Find.cust(d.customerId):Find.supp(d.supplierId);
  const settle=arpAddDays(d.date,arpSettleDays(party));
  return {due:+due.toFixed(2),paid:+paid.toFixed(2),open:+Math.max(0,due-paid).toFixed(2),date:d.date,
    settle:settle,remark:d.remark||'',doc:d};""",
    label='arpDocState')

# ---------------------------------------------------------------- 9. 行回填 / 重算
rep("""/** 行内选源单后回填 */function arpFillLine(l,mode){
  const st=arpDocState(mode==='pay'?'pin':'sout',l.srcCode);
  l.srcDate=st.date||''; l.dueAmt=st.due; l.paidAmt=st.paid; l.openAmt=st.open;
  l.thisAmt=st.open;
}""",
"""/** 行内选源单后回填（源单日期/类型/结算日期/备注/总额/已核销/未核销） */
function arpFillLine(l,mode){
  const st=arpDocState(mode==='pay'?'pin':'sout',l.srcCode);
  const woFee=mode==='pay'&&arpIsWoFee(l.srcCode);
  l.srcDate=st.date||''; l.dueAmt=st.due; l.paidAmt=st.paid; l.openAmt=st.open;
  l.srcTotal=st.due; l.srcSettleDate=st.settle||''; l.srcRemark=st.remark||'';
  l.srcType=mode==='pay'?(woFee?'委外加工费用单':'采购入库单'):'销售出库单';
  l.thisAmt=st.open;
}""",
    label='arpFillLine')

rep("""function arpCalcLine(l,mode){
  if(!l.srcCode){ l.srcDate=''; l.dueAmt=0; l.paidAmt=0; l.openAmt=0; l.thisAmt=0; return; }
  const st=arpDocState(mode==='pay'?'pin':'sout',l.srcCode);
  l.srcDate=st.date||''; l.dueAmt=st.due; l.paidAmt=st.paid; l.openAmt=st.open;""",
"""function arpCalcLine(l,mode){
  if(!l.srcCode){ l.srcDate=''; l.dueAmt=0; l.paidAmt=0; l.openAmt=0; l.thisAmt=0;
    l.srcTotal=0; l.srcSettleDate=''; l.srcRemark=''; l.srcType=''; return; }
  const st=arpDocState(mode==='pay'?'pin':'sout',l.srcCode);
  l.srcDate=st.date||''; l.dueAmt=st.due; l.paidAmt=st.paid; l.openAmt=st.open;
  l.srcTotal=st.due; l.srcSettleDate=st.settle||''; l.remarkSrc=st.remark||'';""",
    label='arpCalcLine')

# ---------------------------------------------------------------- 10. 替换收款单 / 付款单定义
i = s.index("DOC.recv={key:'recv'")
j = s.index("/* ---- 收款退款单 ---- */")
new_block = open('build/arp_v2.js', encoding='utf-8').read()
s = s[:i] + new_block + "\n" + s[j:]

# ---------------------------------------------------------------- 11. CSS
rep(""".mini-tabs span.on{color:var(--kd);border-bottom-color:var(--kd);font-weight:600}""",
""".mini-tabs span.on{color:var(--kd);border-bottom-color:var(--kd);font-weight:600}
/* 收付款：底部汇总条 */
.doc-totalbar{display:flex;justify-content:flex-end;align-items:center;gap:24px;padding:9px 14px;margin:2px 0 10px;
  background:#fbfcfe;border:1px solid var(--kd-line);border-radius:4px;font-size:12px;color:#5b6b7d}
.doc-totalbar .dtb-item{display:flex;align-items:center;gap:8px}
.doc-totalbar b{color:#c0272d;font-size:14.5px;font-weight:700;font-variant-numeric:tabular-nums}
.doc-totalbar b.neg{color:#c0272d}
.doc-totalbar .neg{color:#c0272d}
/* 选择源单弹窗 */
.sp-tabs{display:flex;gap:18px;border-bottom:1px solid var(--kd-line);margin:0 0 9px}
.sp-tabs span{padding:7px 2px;cursor:pointer;font-size:12.5px;color:#5b6b7d;border-bottom:2px solid transparent;white-space:nowrap}
.sp-tabs span:hover{color:var(--kd)}
.sp-tabs span.on{color:var(--kd);border-bottom-color:var(--kd);font-weight:600}
.sp-query{display:flex;align-items:center;gap:7px;margin-bottom:8px}
.sp-tb{max-height:352px;overflow:auto;border:1px solid var(--kd-line);border-radius:3px}
.sp-tb table.tb{margin:0}
.sp-tb tbody tr:hover{background:var(--kd-l2)}
.sp-tb tr.used{background:#f4f9ff}
.sp-tb tr.used td{color:#7b8a9c}""",
    label='css')

open(p, 'w', encoding='utf-8').write(s)
print('OK, size %d -> %d (delta %+d)' % (len(orig), len(s), len(s)-len(orig)))
