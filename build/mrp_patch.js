/* ==================== 物料需求建议（三步向导） ==================== */
function mrpSteps(step){
  const arr=[['1','计算公式及需求范围'],['2','执行计算并查看结果'],['3','投放计划']];
  return '<div class="steps">'+arr.map((a,i)=>{
    const n=i+1;
    const cls=n===step?'on':(n<step?'done':'');
    const click=n<step?' clickable" onclick="App.mrpStep='+n+';App.rerender()':'';
    return '<div class="st '+cls+click+'"><span class="n">'+a[0]+'</span>'+a[1]+'</div>';
  }).join('')+'</div>';
}
/** 需求单据清单（销售订单未出库行 + 生产任务单未完工量） */
function mrpDemandRows(srcs){
  const out=[];
  if(srcs.includes('so')) DB.docs.so.filter(d=>['已审核','部分出库'].includes(d.status)).forEach(d=>
    (d.lines||[]).forEach((l,i)=>{
      const rem=U.num(l.qty)-U.num(l.doneQty); if(rem<=1e-9||!l.itemId) return;
      const it=Find.item(l.itemId)||{}; const bom=activeBOM(l.itemId);
      out.push({src:'销售订单',code:d.code,idx:i+1,itemCode:it.code||'',itemName:it.name||'',spec:it.spec||'',
        bomCode:bom?bom.code:'—',unit:it.unit||'',qty:rem,needDate:d.delivDate||d.date||''});
    }));
  if(srcs.includes('task')) DB.docs.task.filter(d=>['已下达','生产中'].includes(d.status)).forEach(d=>{
    const rem=U.num(d.planQty)-U.num(d.finishedQty); if(rem<=1e-9||!d.itemId) return;
    const it=Find.item(d.itemId)||{}; const bom=Find.bom(d.bomId)||activeBOM(d.itemId);
    out.push({src:'生产任务单',code:d.code,idx:1,itemCode:it.code||'',itemName:it.name||'',spec:it.spec||'',
      bomCode:bom?bom.code:'—',unit:it.unit||'',qty:rem,needDate:d.planEnd||d.date||''});
  });
  return out;
}
function mrpPage(){
  const p=DB.params.mrp;
  const st=App.mrpOpt||(App.mrpOpt={sources:['so'],safety:true,grossType:'loss',deduct:'avail',lot:1,levels:p.explodeLevels});
  if(st.grossType==null) st.grossType='loss';
  if(st.deduct==null) st.deduct='avail';
  if(st.lot==null) st.lot=1;
  if(st.safety==null) st.safety=true;
  const step=App.mrpStep||1;
  let h='<div class="page">'+pageHead('物料需求建议',
    '按已审核 BOM 逐层展开毛需求，扣减现有库存、在途采购与在制生产，算出净需求并投放为计划订单。');
  h+=mrpSteps(step);
  if(step===1) h+=mrpStep1(st);
  else if(step===2) h+=mrpStep2();
  else h+=mrpStep3();
  return h+'</div>';
}
/* ---------- 第 1 步：公式与需求范围 ---------- */
function mrpStep1(st){
  const rows=mrpDemandRows(st.sources);
  let h='';
  h+='<div class="card2"><div class="card2-hd"><span class="tg" onclick="toggleCard(this)">▼</span>设置计算公式'+
    '<div class="hd-r"><button class="tb2" onclick="mrpSavePlan()">保存方案</button></div></div><div class="card2-bd">';
  h+='<div class="formula">';
  h+='<div class="frow"><span class="lhs">需求数量</span><span class="eq">=</span>'+
    '<span class="op">＋</span><span style="color:var(--txt2)">加项</span>'+
    '<select class="sel" style="height:28px;width:240px" onchange="App.mrpOpt.grossType=this.value;App.rerender()">'+
    [['none','毛需求（不考虑损耗）'],['gross','毛需求'],['loss','毛需求×(1+损耗率)+固定损耗']].map(o=>
      '<option value="'+o[0]+'" '+(st.grossType===o[0]?'selected':'')+'>'+o[1]+'</option>').join('')+'</select>'+
    '<span class="op">−</span><span style="color:var(--txt2)">减项</span>'+
    '<select class="sel" style="height:28px;width:168px" onchange="App.mrpOpt.deduct=this.value;App.rerender()">'+
    [['stock','现有库存'],['now','即时库存'],['avail','预计可用库存']].map(o=>
      '<option value="'+o[0]+'" '+(st.deduct===o[0]?'selected':'')+'>'+o[1]+'</option>').join('')+'</select>'+
    '<label style="display:flex;align-items:center;gap:5px;margin-left:8px;cursor:pointer">'+
    '<input type="checkbox" '+(st.safety?'checked':'')+' onchange="App.mrpOpt.safety=this.checked;App.rerender()">考虑安全库存</label>'+
    '</div>';
  h+='<div class="frow"><span class="lhs">计划订单量</span><span class="eq">=</span><span class="box">净需求量</span>'+
    '<span class="op">÷</span><span style="color:var(--txt2)">批量</span>'+
    '<input class="inp" type="number" min="1" step="1" style="width:64px;text-align:center" value="'+st.lot+'" '+
    'onchange="App.mrpOpt.lot=Math.max(1,Number(this.value)||1);App.rerender()">'+
    '<span class="hint" style="margin-left:8px">批量大于 1 时向上取整（净需求 90、批量 100 → 计划 100）</span></div>';
  h+='<div class="frow"><span class="lhs">展开层级</span><span class="eq">≤</span>'+
    '<input class="inp" type="number" min="1" max="20" style="width:64px;text-align:center" value="'+st.levels+'" '+
    'onchange="App.mrpOpt.levels=Math.min(20,Math.max(1,Number(this.value)||8))">'+
    '<span style="color:var(--txt2)">层（BOM 逐层展开的最大深度）</span></div>';
  h+='<div class="hint" style="border-top:1px dashed #d8e4f2;padding-top:8px;margin-top:2px">'+
    '毛需求 = Σ（需求单据数量 × BOM 单位用量）×（1 + 损耗率）＋ 固定损耗；<br>'+
    '预计可用库存 = 现有库存 ＋ 在途采购 ＋ 在制生产 − 安全库存；净需求 = 需求数量 − 减项（小于 0 取 0）。</div>';
  h+='</div></div></div>';

  h+='<div class="card2"><div class="card2-hd"><span class="tg" onclick="toggleCard(this)">▼</span>选择需求单据'+
    '<span class="sub">每次运算仅支持一种来源；勾选后仅对勾选行计算</span>'+
    '<div class="hd-r"><span class="chip '+(st.sources.includes('so')?'on':'')+'" onclick="mrpToggle(\'so\')">销售订单</span>'+
    '<span class="chip '+(st.sources.includes('task')?'on':'')+'" onclick="mrpToggle(\'task\')">生产任务单</span></div></div>';
  h+='<div class="card2-bd tight">';
  h+='<div id="tbl_mrp_dem">'+UI.table({id:'mrp_dem',checkbox:true,pageSize:12,rows,cols:[
    {k:'src',label:'需求来源',w:'100px'},
    {k:'code',label:'单据编号',w:'150px',fmt:v=>'<span class="code">'+U.h(v)+'</span>',raw:true},
    {k:'idx',label:'单据行号',w:'80px',align:'ctr'},
    {k:'itemCode',label:'商品编码',w:'100px'},
    {k:'itemName',label:'商品名称'},
    {k:'spec',label:'规格型号',w:'110px'},
    {k:'bomCode',label:'BOM编号',w:'110px'},
    {k:'unit',label:'单位',w:'56px',align:'ctr'},
    {k:'qty',label:'计划数量',align:'num',fmt:v=>U.q(v)},
    {k:'needDate',label:'需求日期',w:'104px'}],
    foot(trows){ return ['<td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td>',
      '<td class="num">'+U.q(trows.reduce((a,r)=>a+U.num(r.qty),0))+'</td><td></td>'].join(''); },
    emptyTitle:'暂无可计算的需求单据',
    emptyDesc:'本功能以「已审核销售订单的未出库行」和「已下达/生产中生产任务单的未完工量」作为需求来源。请先录入并审核销售订单。'})+'</div>';
  h+='</div></div>';
  h+='<div style="display:flex;gap:8px;justify-content:center;padding:4px 0 8px">'+
    '<button class="btn pri" style="height:30px;padding:0 28px" onclick="mrpCalc()">开始计算</button>'+
    '<button class="btn" style="height:30px;padding:0 22px" onclick="App.closeTab(App.active)">退出</button></div>';
  return h;
}
/* ---------- 第 2 步：执行计算并查看结果 ---------- */
function mrpStep2(){
  const m=App.mrp;
  let h='';
  if(!m){
    h+='<div class="card2"><div class="kd-empty"><div class="et">尚未执行计算</div>'+
      '<div>请先返回第 1 步设置计算公式与需求范围，再点击「开始计算」。</div>'+
      '<div style="margin-top:12px"><button class="btn pri" onclick="App.mrpStep=1;App.rerender()">返回设置公式</button></div></div></div>';
    return h;
  }
  const prod=m.suggestions.filter(s=>s.type==='生产'), buy=m.suggestions.filter(s=>s.type==='采购');
  h+='<div class="stat-strip" style="background:#f6faff;border:1px solid #dbe8f8;border-radius:3px;margin-bottom:10px">'+
    '<span>运算时间 <b>'+m.time+'</b></span><span>建议条数 <b>'+m.suggestions.length+'</b></span>'+
    '<span>生产类 <b>'+prod.length+'</b></span><span>采购类 <b>'+buy.length+'</b></span>'+
    '<span>建议生产量 <b>'+U.q(U.sum(prod,'net'))+'</b></span><span>建议采购量 <b>'+U.q(U.sum(buy,'net'))+'</b></span>'+
    '<span>批量 <b>'+m.lot+'</b></span></div>';
  h+='<div class="card2"><div class="card2-hd"><span class="tg" onclick="toggleCard(this)">▼</span>物料需求建议清单'+
    '<span class="sub">净需求 &gt; 0 的物料，按净需求降序</span></div><div class="card2-bd tight">';
  h+='<div id="tbl_mrp_res">'+UI.table({id:'mrp_res',pageSize:12,
    cols:[{k:'itemCode',label:'物料编码',w:'100px'},{k:'itemName',label:'物料名称'},{k:'spec',label:'规格',w:'110px'},
      {k:'level',label:'层级',align:'ctr',w:'60px',fmt:v=>'L'+v},
      {k:'gross',label:'毛需求',align:'num',fmt:v=>U.q(v)},{k:'avail',label:'可用量',align:'num',fmt:v=>U.q(v)},
      {k:'net',label:'净需求',align:'num',fmt:v=>'<b>'+U.q(v)+'</b>',raw:true},
      {k:'planQty',label:'计划订单量',align:'num',fmt:v=>'<span style="color:#1a63d6;font-weight:600">'+U.q(v)+'</span>',raw:true},
      {k:'type',label:'建议类型',w:'86px',fmt:v=>'<span class="tag '+(v==='生产'?'t-purple':'t-blue')+'">'+v+'</span>',raw:true},
      {k:'srcCode',label:'需求来源单号',w:'170px'}],
    foot(trows){ return ['<td></td><td></td><td></td><td></td>'].join('')+
      ['gross','avail','net','planQty'].map(k=>'<td class="num">'+U.q(trows.reduce((a,r)=>a+U.num(r[k]),0))+'</td>').join('')+
      '<td></td><td></td>'; },
    rows:m.suggestions,emptyTitle:'本次运算无净需求',emptyDesc:'现有库存与在途/在制量已可覆盖全部需求，无需下达计划。'})+'</div>';
  h+='</div></div>';
  h+='<div class="card2 closed"><div class="card2-hd"><span class="tg" onclick="toggleCard(this)">▼</span>运算日志与计算过程'+
    '<span class="sub">共 '+m.logs.length+' 条，点击标题展开</span></div><div class="card2-bd"><div class="mrp-log">'+
    m.logs.map(l=>'<div><span class="l2">['+l.t+']</span> <span class="l1">'+U.h(l.msg)+'</span></div>').join('')+'</div></div></div>';
  h+='<div style="display:flex;gap:8px;justify-content:center;padding:4px 0 8px">'+
    '<button class="btn" style="height:30px;padding:0 20px" onclick="App.mrpStep=1;App.rerender()">上一步</button>'+
    '<button class="btn" style="height:30px;padding:0 20px" onclick="mrpCalc()">重新计算</button>'+
    '<button class="btn pri" style="height:30px;padding:0 24px" onclick="App.mrpStep=3;App.rerender()">下一步：投放计划</button></div>';
  return h;
}
/* ---------- 第 3 步：投放计划 ---------- */
function mrpStep3(){
  const m=App.mrp;
  let h='';
  if(!m||!m.suggestions.length){
    h+='<div class="card2"><div class="kd-empty"><div class="et">没有可投放的建议</div><div>请先完成前两步的计算。</div>'+
      '<div style="margin-top:12px"><button class="btn pri" onclick="App.mrpStep=1;App.rerender()">返回设置公式</button></div></div></div>';
    return h;
  }
  const exist=new Set(DB.docs.planOrder.filter(p=>p.status!=='作废').map(p=>p.itemId+'@'+p.date));
  const rows=m.suggestions.map(s=>{
    const it=Find.item(s.itemId)||{};
    const lead=s.type==='采购'?U.num(it.purchLead):U.num(it.prodLead);
    return Object.assign({},s,{needDate:U.addDays(U.date(),lead||0),
      done:exist.has(s.itemId+'@'+U.date())?'已生成':'待生成',
      amt:+(U.num(s.planQty)*U.num(s.price)).toFixed(2)});
  });
  const todo=rows.filter(r=>r.done==='待生成');
  h+='<div class="stat-strip" style="background:#f6faff;border:1px solid #dbe8f8;border-radius:3px;margin-bottom:10px">'+
    '<span>待生成 <b>'+todo.length+'</b> 张</span><span>生产类 <b>'+rows.filter(r=>r.type==='生产'&&r.done==='待生成').length+'</b></span>'+
    '<span>采购类 <b>'+rows.filter(r=>r.type==='采购'&&r.done==='待生成').length+'</b></span>'+
    '<span>预计采购金额 <b>'+U.n(U.sum(rows.filter(r=>r.type==='采购'),'amt'))+'</b></span></div>';
  h+='<div class="card2"><div class="card2-hd"><span class="tg" onclick="toggleCard(this)">▼</span>计划订单预览'+
    '<span class="sub">生产类投放后生成生产任务单；采购类投放后生成采购申请单</span></div><div class="card2-bd tight">';
  h+='<div id="tbl_mrp_plan">'+UI.table({id:'mrp_plan',pageSize:15,rows,cols:[
    {k:'itemCode',label:'物料编码',w:'100px'},{k:'itemName',label:'物料名称'},{k:'spec',label:'规格',w:'110px'},
    {k:'unit',label:'单位',w:'56px',align:'ctr'},
    {k:'planQty',label:'计划数量',align:'num',fmt:v=>U.q(v)},
    {k:'type',label:'目标单据',w:'92px',fmt:v=>'<span class="tag '+(v==='生产'?'t-purple':'t-blue')+'">'+(v==='生产'?'生产任务单':'采购申请单')+'</span>',raw:true},
    {k:'needDate',label:'建议到货/完工',w:'120px'},
    {k:'srcType',label:'需求类型',w:'96px'},
    {k:'srcCode',label:'来源单号',w:'160px'},
    {k:'price',label:'参考单价',align:'num',w:'92px',fmt:v=>U.n(v)},
    {k:'amt',label:'预计金额',align:'num',w:'104px',fmt:v=>U.n(v)},
    {k:'done',label:'状态',w:'82px',fmt:v=>'<span class="tag '+(v==='已生成'?'t-green':'t-orange')+'">'+v+'</span>',raw:true}]})+'</div>';
  h+='</div></div>';
  h+='<div class="card2"><div class="card2-hd"><span class="tg" onclick="toggleCard(this)">▼</span>投放说明</div><div class="card2-bd">'+
    '<div class="hint">1. 生成的计划订单状态为「建议」，需在「计划订单」页审核；<br>'+
    '2. 审核后可单张或批量「投放」：生产类 → 生产任务单（带出 BOM 物料需求），采购类 → 采购申请单；<br>'+
    '3. 同一物料同一日期只生成一张计划订单，重复点击不会重复生成。</div></div></div>';
  h+='<div style="display:flex;gap:8px;justify-content:center;padding:4px 0 8px">'+
    '<button class="btn" style="height:30px;padding:0 20px" onclick="App.mrpStep=2;App.rerender()">上一步</button>'+
    '<button class="btn pri" style="height:30px;padding:0 26px" onclick="generatePlanOrders()">生成计划订单（'+todo.length+'）</button>'+
    '<button class="btn" style="height:30px;padding:0 20px" onclick="openPage(\'mrp.plan\')">查看计划订单</button></div>';
  return h;
}
function mrpCalc(){
  const o=App.mrpOpt;
  if(!o.sources.length) return UI.toast('请选择需求来源','warn');
  if(!DB.items.length) return UI.toast('请先建立商品档案','err');
  const res=runMRP({sources:o.sources,safety:o.safety,deduct:o.deduct,grossType:o.grossType,lot:o.lot,levels:o.levels});
  App.mrpStep=2;
  UI.toast('计算完成：'+res.suggestions.length+' 条物料需求建议','ok');
  Cloud.touch();
  App.rerender();
}
function mrpSavePlan(){
  DB.params.mrp=Object.assign({},DB.params.mrp,{includeSafety:App.mrpOpt.safety,explodeLevels:App.mrpOpt.levels});
  Cloud.touch();
  UI.toast('已保存为默认运算方案','ok');
}
function mrpToggle(s){
  const a=App.mrpOpt.sources, i=a.indexOf(s);
  if(i>=0) a.splice(i,1); else a.push(s);
  if(!a.length) return UI.toast('至少选择一个需求来源','warn');
  if(a.length>1) App.mrpOpt.sources=[s];   // 金蝶口径：单次只支持一种需求来源
  App.mrpStep=1;
  App.rerender();
}
