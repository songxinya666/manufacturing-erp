/* =======================================================================
 * 生产成本核算模块
 * 费用类型 / 费用归集 / 完工与在制品归集 / 费用分配 / 生产成本核算 / 结果查询
 * 挂在「生产管理」最后，接在 BOM → MRP → 任务单 → 领料 → 入库 之后
 * =====================================================================*/

/* ---------------- 1. 菜单：接在生产管理末尾 ---------------- */
(function(){
  const G={t:'生产成本核算',items:[
    {t:'费用类型',k:'cost.feetype'},
    {t:'费用归集',k:'cost.collect'},
    {t:'完工与在制品归集',k:'cost.wip'},
    {t:'费用分配',k:'cost.alloc'},
    {t:'生产成本核算',k:'cost.run'},
    {t:'生产成本核算结果查询',k:'cost.result'}]};
  const pm=MENU.find(m=>m.t==='生产管理');
  if(pm){ pm.groups=pm.groups||[]; if(!pm.groups.some(g=>g.t==='生产成本核算')) pm.groups.push(G); }
  else MENU.push({t:'生产管理',ic:'产',groups:[G]});
  G.items.forEach(i=>{ PAGE_TITLE[i.k]=i.t; });
})();

/* ---------------- 2. 数据集合 ---------------- */
if(!Array.isArray(DB.feeTypes)) DB.feeTypes=[];
if(!DB.costRuns||typeof DB.costRuns!=='object') DB.costRuns={};
if(!DB.costCfg||typeof DB.costCfg!=='object') DB.costCfg={};
Object.assign(DB.docs,{feecoll:[],feealloc:[]});
if(!DB.codeRules.feecoll) DB.codeRules.feecoll={prefix:'FYGJ',datefmt:'YYYYMMDD',len:4,reset:'日'};
if(!DB.codeRules.feealloc) DB.codeRules.feealloc={prefix:'FYFP',datefmt:'YYYYMMDD',len:4,reset:'日'};

/* ---------------- 3. 基础工具 ---------------- */
const COST_BASIS={hour:'按工时',qty:'按产量',mat:'按材料成本'};
function costPd(s){ const p=String(s||'').slice(0,7); return /^\d{4}-\d{2}$/.test(p)?p:''; }
function costNowPd(){ return U.date().slice(0,7); }
/** 有生产业务的期间（领料、入库、归集单），倒序 */
function costBusyPeriods(){
  const set={};
  const put=d=>{ const p=costPd(d); if(p) set[p]=1; };
  DB.docs.pick.forEach(d=>{ if(d.status==='已审核') put(d.date); });
  DB.docs.fin.forEach(d=>{ if(d.status==='已审核') put(d.date); });
  DB.docs.feecoll.forEach(d=>put(d.period||d.date));
  DB.docs.feealloc.forEach(d=>put(d.period||d.date));
  return Object.keys(set).sort().reverse();
}
function costPeriods(){
  const arr=costBusyPeriods();
  if(!arr.includes(costNowPd())) arr.push(costNowPd());
  return arr.sort().reverse();
}
function costPeriodSel(cur,onch){
  const list=costPeriods().slice();
  if(cur&&!list.includes(cur)) list.unshift(cur);
  return '<select class="sel" onchange="'+onch+'">'+
    list.map(p=>'<option value="'+p+'" '+(p===cur?'selected':'')+'>'+p+'</option>').join('')+'</select>';
}
function costState(){
  if(!App.costState){
    const b=costBusyPeriods();
    App.costState={period:b.length?b[0]:costNowPd()};
  }
  return App.costState;
}
App.setCostPeriod=function(v){ costState().period=v; App.rerender(); };
App.setWipDeg=function(taskCode,v){
  const p=costState().period;
  if(!DB.costCfg) DB.costCfg={};
  const c=DB.costCfg[p]||(DB.costCfg[p]={deg:{}});
  c.deg=c.deg||{};
  c.deg[taskCode]=Math.max(0,Math.min(100,U.num(v)));
  App.rerender();
};

/* ---------------- 4. 取数：归集池 / 分配台账 / 任务单投入 ---------------- */
/** 本期已审核费用归集单的合计（只归集人工与制造费用，材料从领料单取） */
function costCollected(period){
  const o={labor:0,oh:0,total:0,cnt:0};
  DB.docs.feecoll.forEach(d=>{
    if(d.status!=='已审核'||costPd(d.period||d.date)!==period) return;
    o.cnt++;
    (d.lines||[]).forEach(l=>{
      const a=U.num(l.amt);
      if(l.cat==='直接人工') o.labor+=a; else o.oh+=a;
      o.total+=a;
    });
  });
  o.labor=+o.labor.toFixed(2); o.oh=+o.oh.toFixed(2); o.total=+o.total.toFixed(2);
  return o;
}
/** 本期已审核费用分配单落到任务单上的金额 */
function costAllocOf(period){
  const m={};
  DB.docs.feealloc.forEach(d=>{
    if(d.status!=='已审核'||costPd(d.period||d.date)!==period) return;
    (d.lines||[]).forEach(l=>{
      if(!l.taskCode) return;
      const o=m[l.taskCode]||(m[l.taskCode]={labor:0,oh:0,amt:0});
      o.labor+=U.num(l.labor); o.oh+=U.num(l.oh); o.amt+=U.num(l.amt);
    });
  });
  return m;
}
function costWipDeg(period,taskCode){
  const c=(DB.costCfg||{})[period];
  const v=c&&c.deg?c.deg[taskCode]:null;
  return v==null?50:U.num(v);
}
/** 任务单本期投入与完工 / 在制拆分（约当产量法） */
function costCompute(period){
  const map={};
  const T=code=>{ if(!code) return null; return map[code]||(map[code]={taskCode:code,mat:0,hours:0,fin:0,pick:0}); };
  DB.docs.pick.forEach(d=>{ if(d.status!=='已审核'||costPd(d.date)!==period) return;
    const t=T(d.taskCode); if(t){ t.mat+=U.sum(d.lines||[],'amount'); t.pick++; } });
  DB.docs.matret.forEach(d=>{ if(d.status!=='已审核'||costPd(d.date)!==period) return;
    const t=T(d.taskCode); if(t) t.mat-=U.sum(d.lines||[],'amount'); });
  DB.docs.workrep.forEach(d=>{ if(d.status!=='已审核'||costPd(d.date)!==period) return;
    const t=T(d.taskCode); if(t) t.hours+=U.num(d.hours); });
  DB.docs.fin.forEach(d=>{ if(d.status!=='已审核'||costPd(d.date)!==period) return;
    const t=T(d.taskCode); if(t) t.fin+=U.sum(d.lines||[],'qty'); });
  DB.docs.finret.forEach(d=>{ if(d.status!=='已审核'||costPd(d.date)!==period) return;
    const t=T(d.taskCode); if(t) t.fin-=U.sum(d.lines||[],'qty'); });

  const alloc=costAllocOf(period);
  return Object.keys(map).map(code=>{
    const t=map[code];
    const task=DB.docs.task.find(x=>x.code===code)||{};
    const it=Find.item(task.itemId)||{};
    const a=alloc[code]||{labor:0,oh:0,amt:0};
    const mat=+t.mat.toFixed(2), labor=+a.labor.toFixed(2), oh=+a.oh.toFixed(2);
    const input=+(mat+labor+oh).toFixed(2);
    const planQty=U.num(task.planQty);
    const wipQty=Math.max(0,+(planQty-U.num(task.finishedQty)).toFixed(2));
    const deg=costWipDeg(period,code);
    const wipEq=+(wipQty*deg/100).toFixed(2);
    const finQty=+t.fin.toFixed(2);
    const denom=finQty+wipEq;
    const wipCost=denom>0?+(input*wipEq/denom).toFixed(2):0;
    const finCost=+(input-wipCost).toFixed(2);
    const unit=finQty>0?+(finCost/finQty).toFixed(2):0;
    let stdMat=0;
    try{ stdMat=task.itemId?+itemRollupCost(task.itemId).toFixed(2):0; }catch(e){ stdMat=0; }
    return {taskCode:code,itemId:task.itemId||'',itemName:it.name||'—',itemCode:it.code||'',
      planQty:planQty,finQty:finQty,hours:Math.round(t.hours),mat:mat,labor:labor,oh:oh,input:input,
      wipQty:wipQty,deg:deg,wipEq:wipEq,wipCost:wipCost,finCost:finCost,unit:unit,stdMat:stdMat,
      diff:unit>0&&stdMat>0?+(unit-stdMat).toFixed(2):0};
  }).sort((x,y)=>String(x.taskCode).localeCompare(String(y.taskCode)));
}

/* ---------------- 5. 费用类型（档案） ---------------- */
MASTER['cost.feetype']={title:'费用类型',
  desc:'定义生产成本的费用项目与取数依据。直接人工、制造费用通过「费用归集单」按期间归集，再通过「费用分配」摊到各生产任务单；直接材料由生产领料单自动取数，无需在此维护。',
  sections:[{name:'费用类型',coll:'feeTypes',codePrefix:'FY',fields:[
    {k:'code',label:'费用编码',req:true},{k:'name',label:'费用名称',req:true},
    {k:'cat',label:'费用类别',type:'select',opts:['直接人工','制造费用'],def:'制造费用'},
    {k:'basis',label:'取数依据',type:'select',
      opts:[{v:'hour',t:'按工时'},{v:'qty',t:'按产量'},{v:'manual',t:'手工录入'}],def:'manual'},
    {k:'rate',label:'单位费率',type:'num',def:0,hint:'按工时=元/小时；按产量=元/件；手工录入时忽略'},
    {k:'subject',label:'对应科目',def:'生产成本'},
    {k:'enabled',label:'启用',type:'select',opts:[{v:'true',t:'是'},{v:'false',t:'否'}],def:'true'},
    {k:'remark',label:'备注',span:2}],
    cols:[{k:'code',label:'费用编码',w:'110px'},{k:'name',label:'费用名称'},
      {k:'cat',label:'类别',w:'100px',fmt:v=>'<span class="tag '+(v==='直接人工'?'t-blue':'t-orange')+'">'+U.h(v||'')+'</span>'},
      {k:'basis',label:'取数依据',w:'100px',fmt:v=>COST_BASIS[v]||'手工录入'},
      {k:'rate',label:'单位费率',align:'num',w:'96px',fmt:v=>U.n(v)},
      {k:'subject',label:'对应科目'},
      {k:'enabled',label:'启用',w:'66px',fmt:v=>v==='false'?'<span class="tag t-gray">停用</span>':'<span class="tag t-green">启用</span>'}]}]};

/** 一键载入标准费用类型（演示/教学用，属配置模板而非业务数据） */
function costSeedTypes(){
  if(DB.feeTypes.length) return UI.toast('已有费用类型，无需重复载入','warn');
  const arr=[
    {code:'FY001',name:'直接人工',cat:'直接人工',basis:'hour',rate:45,subject:'生产成本-直接人工',enabled:'true'},
    {code:'FY002',name:'制造费用-折旧',cat:'制造费用',basis:'hour',rate:18,subject:'制造费用-折旧',enabled:'true'},
    {code:'FY003',name:'制造费用-水电',cat:'制造费用',basis:'hour',rate:7,subject:'制造费用-水电',enabled:'true'},
    {code:'FY004',name:'制造费用-修理',cat:'制造费用',basis:'hour',rate:5,subject:'制造费用-修理',enabled:'true'}];
  DB.feeTypes=arr.map(o=>Object.assign({id:U.uid('ft')},o));
  logOp('载入','cost.feetype','标准费用类型','4 条');
  UI.toast('已载入 4 条标准费用类型（人工 45、折旧 18、水电 7、修理 5 元/小时）','ok');
  App.rerender();
}

/* ---------------- 6. 费用归集单 ---------------- */
DOC.feecoll={key:'feecoll',title:'费用归集单',lineTitle:'归集明细',
  tip:'按期间归集本期发生的人工与制造费用。选好期间后点「按费用类型取数」，系统按各类型的取数依据自动计算：按工时=本期报工工时/60×费率，按产量=本期完工数量×费率，手工录入的留空由你填。审核后进入本期归集池，供「费用分配」使用。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'period',label:'归集期间',type:'text',req:true,def:()=>costNowPd(),hint:'格式 YYYY-MM，必须与单据日期同月，否则核算取不到数'},
    {k:'dept',label:'归集部门',type:'master',coll:'depts'},
    {k:'src',label:'归集来源',type:'select',opts:['工资表','折旧计提','水电费','车间经费','手工录入'],def:'手工录入'},
    {k:'remark',label:'备注',span:2}],
  lines:[
    {k:'feetypeId',label:'费用类型',type:'select',w:'170px',
      opts:()=>DB.feeTypes.filter(t=>t.enabled!=='false').map(t=>({v:t.id,t:t.code+' '+t.name}))},
    {k:'cat',label:'费用类别',type:'calc',w:'96px',fmt:v=>U.h(v||'')},
    {k:'basis',label:'取数依据',type:'calc',w:'96px',fmt:v=>COST_BASIS[v]||'手工录入'},
    {k:'qty',label:'工时/产量',type:'num',align:'num',w:'96px',def:0},
    {k:'rate',label:'费率',type:'num',align:'num',w:'88px',def:0},
    {k:'amt',label:'金额',type:'num',align:'num',w:'110px',def:0}
  ],
  actions:STD,
  extraActions(doc){
    if(doc.status!=='草稿') return [];
    return [{label:'按费用类型取数',cls:'pri',onclick:"costFillCollect()"}];
  },
  onLine(l,doc,k){
    if(k!=='feetypeId') return;
    const t=DB.feeTypes.find(x=>x.id===l.feetypeId);
    if(!t){ l.cat=''; l.basis=''; l.rate=0; return; }
    l.cat=t.cat; l.basis=t.basis; l.rate=U.num(t.rate);
    if(t.basis==='manual') l.qty=0;
    l.amt=+((U.num(l.qty)||0)*U.num(l.rate)).toFixed(2);
  },
  calcLine(l){
    if(l.basis!=='manual') l.amt=+((U.num(l.qty)||0)*U.num(l.rate)).toFixed(2);
  },
  footLine(d){
    const s=U.sum(d.lines||[],'amt');
    return '<td colspan="5" style="text-align:right;font-weight:600">归集合计</td>'+
      '<td class="num" style="font-weight:700">'+U.n(s)+'</td><td></td>';
  },
  handlers:{
    submit(k,d){
      if(!d.lines.length) return UI.toast('请至少录入一条归集明细','err'),false;
      if(!costPd(d.period)) return UI.toast('归集期间格式应为 YYYY-MM','err'),false;
      if(U.sum(d.lines||[],'amt')<=0) return UI.toast('归集金额必须大于 0','err'),false;
      setStatus(d,'已提交','提交'); UI.toast('已提交','ok');
    },
    audit(k,d){
      if(!costPd(d.period)) return UI.toast('归集期间格式应为 YYYY-MM','err'),false;
      if(costPd(d.date)!==costPd(d.period))
        return UI.toast('单据日期 '+d.date+' 与归集期间 '+d.period+' 不在同一个月，核算时取不到这张单','err'),false;
      const bad=(d.lines||[]).find(l=>!l.feetypeId);
      if(bad) return UI.toast('存在未选择费用类型的明细行','err'),false;
      setStatus(d,'已审核','审核');
      logOp('审核','cost.collect',d.code,'归集 '+U.n(U.sum(d.lines||[],'amt')));
      notify('费用归集单 '+d.code+' 已审核，期间 '+d.period+' 归集 '+U.n(U.sum(d.lines||[],'amt'))+' 元');
      UI.toast('审核成功：本期归集池已更新','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('反审核成功，归集金额已退出本期归集池','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},
    {k:'period',label:'归集期间',w:'96px'},{k:'src',label:'归集来源',w:'110px'},
    {k:'amtSum',label:'归集金额',align:'num',w:'110px',fmt:(v,r)=>'<b>'+U.n(U.sum(r.lines||[],'amt'))+'</b>'},
    {k:'lineCount',label:'明细行',align:'num',w:'76px',fmt:(v,r)=>(r.lines||[]).length},
    {k:'status',label:'状态',w:'80px',raw:true}]
};

/** 「按费用类型取数」：按取数依据自动生成归集明细 */
function costFillCollect(id){
  const d=id?docSet('feecoll').find(x=>x.id===id):UI._curDoc;
  if(!d) return UI.toast('请先打开一张费用归集单','err');
  const pe=document.getElementById('fld_period');
  if(pe&&pe.value) d.period=pe.value;
  const p=costPd(d.period);
  if(!p) return UI.toast('请先填写归集期间（YYYY-MM）','err');
  const types=DB.feeTypes.filter(t=>t.enabled!=='false');
  if(!types.length) return UI.toast('还没有费用类型，请先到「费用类型」新增，或载入标准类型','err');

  // 本期该期间的实际工时（分钟）与完工数量
  let hours=0, finQty=0, matAmt=0;
  DB.docs.workrep.forEach(x=>{ if(x.status==='已审核'&&costPd(x.date)===p) hours+=U.num(x.hours); });
  DB.docs.fin.forEach(x=>{ if(x.status==='已审核'&&costPd(x.date)===p) finQty+=U.sum(x.lines||[],'qty'); });
  DB.docs.pick.forEach(x=>{ if(x.status==='已审核'&&costPd(x.date)===p) matAmt+=U.sum(x.lines||[],'amount'); });

  const lines=[];
  types.forEach(t=>{
    let qty=0;
    if(t.basis==='hour') qty=+(hours/60).toFixed(2);
    else if(t.basis==='qty') qty=finQty;
    else qty=0;
    lines.push({feetypeId:t.id,cat:t.cat,basis:t.basis,qty:qty,rate:U.num(t.rate),
      amt:+((qty*U.num(t.rate))||0).toFixed(2)});
  });
  d.lines=lines;
  if(UI._curDoc===d) refreshDocForm('feecoll',d); else App.rerender();
  UI.toast('已按 '+types.length+' 个费用类型取数：本期工时 '+(hours/60).toFixed(2)+' 小时、完工 '+U.q(finQty)+'、领料 '+U.n(matAmt)+' 元（材料不在此归集）','ok');
}

/* ---------------- 7. 费用分配单 ---------------- */
DOC.feealloc={key:'feealloc',title:'费用分配单',lineTitle:'分配明细',
  tip:'把本期归集的人工与制造费用按选定标准分摊到各生产任务单。点「按标准生成分配」后，系统以各任务单的工时/产量/材料成本为权重计算分配率，逐单算金额。审核后分配结果参与生产成本核算。',
  fields:[{k:'code',label:'单据编号',type:'ro',ro:true},{k:'date',label:'单据日期',type:'date',req:true},
    {k:'period',label:'分配期间',type:'text',req:true,def:()=>costNowPd()},
    {k:'basis',label:'分配标准',type:'select',
      opts:[{v:'hour',t:'按工时'},{v:'qty',t:'按产量'},{v:'mat',t:'按材料成本'}],def:'hour'},
    {k:'remark',label:'备注',span:2}],
  lines:[
    {k:'taskCode',label:'生产任务单',type:'text',w:'150px'},
    {k:'itemName',label:'产品',type:'calc',w:'150px',fmt:v=>U.h(v||'')},
    {k:'std',label:'分配标准值',type:'num',align:'num',w:'110px',def:0},
    {k:'rate',label:'分配率',type:'calc',align:'num',w:'100px',fmt:v=>U.n(v,4)},
    {k:'labor',label:'直接人工',type:'num',align:'num',w:'110px',def:0},
    {k:'oh',label:'制造费用',type:'num',align:'num',w:'110px',def:0},
    {k:'amt',label:'合计',type:'calc',align:'num',w:'110px',fmt:v=>'<b>'+U.n(v||0)+'</b>'}
  ],
  actions:STD,
  extraActions(doc){
    if(doc.status!=='草稿') return [];
    return [{label:'按标准生成分配',cls:'pri',onclick:"costGenAlloc()"}];
  },
  calcLine(l){ l.amt=+(U.num(l.labor)+U.num(l.oh)).toFixed(2); },
  footLine(d){
    return '<td colspan="4" style="text-align:right;font-weight:600">分配合计</td>'+
      '<td class="num" style="font-weight:700">'+U.n(U.sum(d.lines||[],'labor'))+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(U.sum(d.lines||[],'oh'))+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(U.sum(d.lines||[],'amt'))+'</td><td></td>';
  },
  handlers:{
    submit(k,d){
      if(!d.lines.length) return UI.toast('请先生成或录入分配明细','err'),false;
      if(!costPd(d.period)) return UI.toast('分配期间格式应为 YYYY-MM','err'),false;
      if(U.sum(d.lines||[],'amt')<=0) return UI.toast('分配合计必须大于 0','err'),false;
      setStatus(d,'已提交','提交'); UI.toast('已提交','ok');
    },
    audit(k,d){
      if(!costPd(d.period)) return UI.toast('分配期间格式应为 YYYY-MM','err'),false;
      if(costPd(d.date)!==costPd(d.period))
        return UI.toast('单据日期 '+d.date+' 与分配期间 '+d.period+' 不在同一个月','err'),false;
      const col=costCollected(costPd(d.period||d.date));
      const sum=U.sum(d.lines||[],'amt');
      if(!col.cnt) return UI.toast('期间 '+d.period+' 没有已审核的费用归集单，先做费用归集','err'),false;
      if(Math.abs(sum-col.total)>0.01)
        return UI.toast('分配合计 '+U.n(sum)+' 与本期归集额 '+U.n(col.total)+' 不一致，请重新生成','err'),false;
      setStatus(d,'已审核','审核');
      logOp('审核','cost.alloc',d.code,'分配 '+U.n(sum));
      notify('费用分配单 '+d.code+' 已审核，'+d.lines.length+' 张任务单分摊 '+U.n(sum)+' 元');
      UI.toast('审核成功：费用已分摊到 '+d.lines.length+' 张任务单','ok');
    },
    unaudit(k,d){ setStatus(d,'草稿','反审核'); UI.toast('反审核成功，分配结果已回退','ok'); }
  },
  listCols:[{k:'code',label:'单据编号',w:'150px'},{k:'date',label:'日期',w:'96px'},
    {k:'period',label:'分配期间',w:'96px'},{k:'basis',label:'分配标准',w:'100px',fmt:v=>COST_BASIS[v]||'按工时'},
    {k:'amtSum',label:'分配合计',align:'num',w:'110px',fmt:(v,r)=>'<b>'+U.n(U.sum(r.lines||[],'amt'))+'</b>'},
    {k:'lineCount',label:'任务单数',align:'num',w:'86px',fmt:(v,r)=>(r.lines||[]).length},
    {k:'status',label:'状态',w:'80px',raw:true}]
};

function costGenAlloc(id){
  const d=id?docSet('feealloc').find(x=>x.id===id):UI._curDoc;
  if(!d) return UI.toast('请先打开一张费用分配单','err');
  const pe=document.getElementById('fld_period');
  if(pe&&pe.value) d.period=pe.value;
  const be=document.getElementById('fld_basis');
  if(be&&be.value) d.basis=be.value;
  const p=costPd(d.period);
  if(!p) return UI.toast('请先填写分配期间（YYYY-MM）','err');
  const col=costCollected(p);
  if(!col.cnt) return UI.toast('期间 '+p+' 还没有已审核的费用归集单，请先做费用归集','err');
  const rows=costCompute(p);
  if(!rows.length) return UI.toast('期间 '+p+' 没有领料/报工/入库记录，无法确定分配对象','err');

  const basis=d.basis||'hour';
  const stdOf=r=>basis==='hour'?U.num(r.hours)/60:(basis==='qty'?U.num(r.finQty):U.num(r.mat));
  const tot=rows.reduce((s,r)=>s+stdOf(r),0);
  if(tot<=0) return UI.toast('按'+(COST_BASIS[basis]||'工时')+'计算的标准值合计为 0，请换一种分配标准','err');

  d.lines=rows.map(r=>{
    const std=+stdOf(r).toFixed(2), ratio=std/tot;
    const labor=+(col.labor*ratio).toFixed(2), oh=+(col.oh*ratio).toFixed(2);
    return {taskCode:r.taskCode,itemName:r.itemName||'—',std:std,rate:+(col.total/tot).toFixed(4),
      labor:labor,oh:oh,amt:+(labor+oh).toFixed(2)};
  });
  if(UI._curDoc===d) refreshDocForm('feealloc',d); else App.rerender();
  UI.toast('已按'+(COST_BASIS[basis]||'工时')+'分配到 '+rows.length+' 张任务单，合计 '+U.n(col.total)+' 元','ok');
}

/* ---------------- 8. 页面：完工与在制品归集 ---------------- */
function costWipPage(){
  const st=costState(), p=st.period;
  const rows=costCompute(p);
  const col=costCollected(p);
  const sum={mat:0,labor:0,oh:0,input:0,wipCost:0,finCost:0,finQty:0,wipQty:0};
  rows.forEach(r=>{ sum.mat+=r.mat; sum.labor+=r.labor; sum.oh+=r.oh; sum.input+=r.input;
    sum.wipCost+=r.wipCost; sum.finCost+=r.finCost; sum.finQty+=r.finQty; sum.wipQty+=r.wipQty; });

  let h='<div class="page">'+pageHead('完工与在制品归集',
    '把本期投入成本在「已完工入库」与「期末在制品」之间划分。在制品按完工程度折算约当产量，与完工数量按比例分摊成本，完工程度可直接改。');
  h+='<div class="card"><div class="toolbar"><label class="su">归集期间</label>'+
    costPeriodSel(p,"App.setCostPeriod(this.value)")+
    '<span class="su" style="margin-left:8px">本期归集：人工 '+U.n(col.labor)+' / 制费 '+U.n(col.oh)+' / 共 '+col.cnt+' 张单</span>'+
    '<div class="spacer"></div><button class="btn" onclick="App.rerender()">刷新</button>'+
    '<button class="btn pri" onclick="openPage(\'cost.run\')">去核算</button></div>';
  h+='<div class="card-bd" style="padding:0">';
  if(!rows.length){
    h+='<div class="empty"><div class="eico">◫</div><div class="et">'+p+' 没有生产投入</div>'+
      '<div class="es">这个期间没有已审核的生产领料单、报工单或产品入库单。先做领料与入库，再回来归集在制。</div></div>';
  } else {
    h+='<div class="stat-strip"><span>材料投入：<b>'+U.n(sum.mat)+'</b></span>'+
      '<span>人工：<b>'+U.n(sum.labor)+'</b></span><span>制造费用：<b>'+U.n(sum.oh)+'</b></span>'+
      '<span>完工转出：<b>'+U.n(sum.finCost)+'</b></span><span>期末在制：<b class="warn-txt">'+U.n(sum.wipCost)+'</b></span></div>';
    h+='<div style="overflow:auto"><table class="tb"><thead><tr>'+
      '<th style="width:150px">生产任务单</th><th>产品</th><th class="num" style="width:80px">计划量</th>'+
      '<th class="num" style="width:80px">本期完工</th><th class="num" style="width:90px">期末在制</th>'+
      '<th class="ctr" style="width:88px">完工程度</th><th class="num" style="width:90px">约当产量</th>'+
      '<th class="num" style="width:110px">本期投入</th><th class="num" style="width:110px">在制成本</th>'+
      '<th class="num" style="width:110px">完工转出</th></tr></thead><tbody>';
    rows.forEach(r=>{
      h+='<tr><td>'+U.h(r.taskCode)+'</td><td>'+U.h(r.itemCode+' '+r.itemName)+'</td>'+
        '<td class="num">'+U.q(r.planQty)+'</td><td class="num">'+U.q(r.finQty)+'</td>'+
        '<td class="num">'+U.q(r.wipQty)+'</td>'+
        '<td class="ctr"><input class="inp" style="width:60px;text-align:center;padding:2px 4px" value="'+r.deg+'" '+
          'onchange="App.setWipDeg(\''+r.taskCode+'\',this.value)">%</td>'+
        '<td class="num">'+U.q(r.wipEq)+'</td>'+
        '<td class="num">'+U.n(r.input)+'</td>'+
        '<td class="num" style="color:#b0781e">'+U.n(r.wipCost)+'</td>'+
        '<td class="num"><b>'+U.n(r.finCost)+'</b></td></tr>';
    });
    h+='</tbody><tfoot><tr><td colspan="6" style="text-align:right;font-weight:600">合计</td>'+
      '<td class="num"></td><td class="num" style="font-weight:700">'+U.n(sum.input)+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(sum.wipCost)+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(sum.finCost)+'</td></tr></tfoot></table></div>';
  }
  h+='</div></div>';
  h+='<div class="hint">算法：在制成本 = 本期投入 × 在制约当量 ÷（本期完工数量 + 在制约当量）；完工转出 = 本期投入 − 在制成本。'+
    '在制约当量 = 期末在制数量 × 完工程度。完工程度改了立即重算，不用保存。</div>';
  h+='</div>';
  return h;
}

/* ---------------- 9. 页面：生产成本核算 ---------------- */
function costDoRun(){
  const p=costState().period;
  const rows=costCompute(p);
  if(!rows.length) return UI.toast('期间 '+p+' 没有可核算的生产投入','err');
  const col=costCollected(p), alloc=costAllocOf(p);
  const allocSum=Object.keys(alloc).reduce((s,k)=>s+alloc[k].amt,0);
  if(col.total>0&&Math.abs(allocSum-col.total)>0.01)
    return UI.toast('费用尚未分配完：本期归集 '+U.n(col.total)+'，已分配 '+U.n(allocSum)+'，请先做「费用分配」','err');
  if(!DB.costRuns) DB.costRuns={};
  DB.costRuns[p]={at:new Date().toLocaleString('sv-SE').replace('T',' '),rows:rows,
    collected:col,allocSum:+allocSum.toFixed(2)};
  logOp('核算','cost.run',p,'完工 '+U.q(U.sum(rows,'finQty'))+' 件');
  notify('生产成本核算完成：期间 '+p+'，'+rows.length+' 张任务单，完工 '+U.q(U.sum(rows,'finQty'))+' 件');
  UI.toast('核算完成：'+rows.length+' 张任务单，完工 '+U.q(U.sum(rows,'finQty'))+' 件','ok');
  App.rerender();
}

function costRunPage(){
  const st=costState(), p=st.period;
  const rows=costCompute(p);
  const col=costCollected(p), alloc=costAllocOf(p);
  const allocSum=+Object.keys(alloc).reduce((s,k)=>s+alloc[k].amt,0).toFixed(2);
  const sum={mat:0,labor:0,oh:0,input:0,finCost:0,wipCost:0,finQty:0};
  rows.forEach(r=>{ sum.mat+=r.mat; sum.labor+=r.labor; sum.oh+=r.oh; sum.input+=r.input;
    sum.finCost+=r.finCost; sum.wipCost+=r.wipCost; sum.finQty+=r.finQty; });
  const unit=sum.finQty>0?+(sum.finCost/sum.finQty).toFixed(2):0;
  const ran=(DB.costRuns||{})[p];

  let h='<div class="page">'+pageHead('生产成本核算',
    '把材料（领料单自动取数）、直接人工、制造费用（费用分配单分摊）汇总到每张生产任务单，按约当产量法拆出期末在制，算出完工入库产品的单位成本。');
  h+='<div class="card"><div class="toolbar"><label class="su">核算期间</label>'+
    costPeriodSel(p,"App.setCostPeriod(this.value)")+
    '<div class="spacer"></div><button class="btn" onclick="App.rerender()">刷新</button>'+
    '<button class="btn pri" onclick="costDoRun()">执行核算</button></div>';

  h+='<div class="kpi-row" style="grid-template-columns:repeat(5,1fr)">'+
    kpi('','材料成本',U.n(sum.mat,0),'元','生产领料 − 退料','')+
    kpi('','直接人工',U.n(sum.labor,0),'元','费用分配单分摊','')+
    kpi('','制造费用',U.n(sum.oh,0),'元','折旧/水电/修理等','')+
    kpi('','完工入库',U.q(sum.finQty),'件','本期已审核入库','')+
    kpi('','单位成本',U.n(unit,2),'元/件','完工成本 ÷ 完工数量','t')+'</div>';

  h+='<div class="card"><div class="card-hd">核算明细<span class="sub">'+p+'　投入合计 '+U.n(sum.input)+' 元，其中期末在制 '+U.n(sum.wipCost)+' 元暂不计入完工成本</span></div>';
  h+='<div class="card-bd" style="padding:0">';
  if(!rows.length){
    h+='<div class="empty"><div class="eico">◫</div><div class="et">'+p+' 没有可核算的任务</div>'+
      '<div class="es">核算对象来自本期的生产领料单、报工单与产品入库单。先完成领料和入库，再回来核算。</div></div>';
  } else {
    h+='<div style="overflow:auto"><table class="tb"><thead><tr>'+
      '<th style="width:150px">生产任务单</th><th>产品</th><th class="num" style="width:100px">材料</th>'+
      '<th class="num" style="width:90px">人工</th><th class="num" style="width:90px">制费</th>'+
      '<th class="num" style="width:100px">投入合计</th><th class="num" style="width:76px">完工</th>'+
      '<th class="num" style="width:90px">在制</th><th class="num" style="width:100px">完工成本</th>'+
      '<th class="num" style="width:100px">单位成本</th><th class="num" style="width:110px">标准材料</th>'+
      '<th class="num" style="width:90px">材料差异</th></tr></thead><tbody>';
    rows.forEach(r=>{
      h+='<tr><td>'+U.h(r.taskCode)+'</td><td>'+U.h(r.itemCode+' '+r.itemName)+'</td>'+
        '<td class="num">'+U.n(r.mat)+'</td><td class="num">'+U.n(r.labor)+'</td><td class="num">'+U.n(r.oh)+'</td>'+
        '<td class="num"><b>'+U.n(r.input)+'</b></td><td class="num">'+U.q(r.finQty)+'</td>'+
        '<td class="num">'+U.q(r.wipQty)+'</td><td class="num">'+U.n(r.finCost)+'</td>'+
        '<td class="num" style="font-weight:700;color:#0a7d4f">'+U.n(r.unit,2)+'</td>'+
        '<td class="num">'+U.n(r.stdMat)+'</td>'+
        '<td class="num" style="color:'+(r.diff>0.01?'#c0272d':r.diff<-0.01?'#0a7d4f':'#667')+'">'+
          (r.stdMat>0?(r.diff>0?'+':'')+U.n(r.diff):'—')+'</td></tr>';
    });
    h+='</tbody><tfoot><tr><td colspan="2" style="text-align:right;font-weight:600">合计</td>'+
      '<td class="num" style="font-weight:700">'+U.n(sum.mat)+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(sum.labor)+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(sum.oh)+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(sum.input)+'</td>'+
      '<td class="num" style="font-weight:700">'+U.q(sum.finQty)+'</td><td></td>'+
      '<td class="num" style="font-weight:700">'+U.n(sum.finCost)+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(unit,2)+'</td><td colspan="2"></td></tr></tfoot></table></div>';
  }
  h+='</div></div>';

  // 费用闭环检查
  const gap=+(col.total-allocSum).toFixed(2);
  h+='<div class="card"><div class="card-hd">本期费用闭环</div><div class="card-bd">'+
    '<div class="stat-strip"><span>费用归集额：<b>'+U.n(col.total)+'</b>（'+col.cnt+' 张单）</span>'+
    '<span>已分配：<b>'+U.n(allocSum)+'</b></span>'+
    '<span>未分配：<b class="'+(Math.abs(gap)>0.01?'warn-txt':'')+'">'+U.n(gap)+'</b></span>'+
    '<span>核算状态：'+(ran?'<b class="ok-txt">已核算 '+U.h(ran.at)+'</b>':'<b>未核算</b>')+'</span></div>';
  if(Math.abs(gap)>0.01&&col.total>0)
    h+='<div class="alert blue" style="margin-top:8px">本期还有 '+U.n(gap)+' 元费用没分配：去「费用分配」新建单据，选好分配标准后点「按标准生成分配」，审核完再回来核算。</div>';
  h+='</div></div>';
  h+='<div class="hint">执行核算只生成结果台账，不改动已审核的领料单、入库单，也不改库存成本。看历史结果去「生产成本核算结果查询」。</div>';
  h+='</div>';
  return h;
}

/* ---------------- 10. 页面：核算结果查询 ---------------- */
function costResultPage(){
  const st=costState(), p=st.period;
  const run=(DB.costRuns||{})[p];
  let h='<div class="page">'+pageHead('生产成本核算结果查询',
    '按期间查看已执行核算的结果：每张任务单的材料、人工、制造费用、完工成本与单位成本，以及期末在制余额。');
  h+='<div class="card"><div class="toolbar"><label class="su">核算期间</label>'+
    costPeriodSel(p,"App.setCostPeriod(this.value)")+
    '<div class="spacer"></div><button class="btn" onclick="App.rerender()">刷新</button>'+
    '<button class="btn pri" onclick="openPage(\'cost.run\')">去核算</button></div>';
  if(!run){
    h+='<div class="card-bd" style="padding:0"><div class="empty"><div class="eico">◫</div>'+
      '<div class="et">'+p+' 还没有核算结果</div><div class="es">先到「生产成本核算」选同一期间，点「执行核算」生成结果。</div></div></div>';
    h+='</div></div>';
    return h;
  }
  const rows=run.rows||[];
  const sum={mat:0,labor:0,oh:0,input:0,finCost:0,wipCost:0,finQty:0};
  rows.forEach(r=>{ sum.mat+=r.mat; sum.labor+=r.labor; sum.oh+=r.oh; sum.input+=r.input;
    sum.finCost+=r.finCost; sum.wipCost+=r.wipCost; sum.finQty+=r.finQty; });
  const unit=sum.finQty>0?+(sum.finCost/sum.finQty).toFixed(2):0;
  h+='<div class="card-bd">'+
    '<div class="stat-strip"><span>核算时间：<b>'+U.h(run.at)+'</b></span>'+
    '<span>任务单：<b>'+rows.length+' 张</b></span><span>完工：<b>'+U.q(sum.finQty)+' 件</b></span>'+
    '<span>完工成本：<b>'+U.n(sum.finCost)+' 元</b></span>'+
    '<span>单位成本：<b class="ok-txt">'+U.n(unit,2)+' 元/件</b></span></div>';
  h+='<div style="overflow:auto"><table class="tb"><thead><tr>'+
    '<th style="width:150px">生产任务单</th><th>产品</th><th class="num" style="width:100px">材料</th>'+
    '<th class="num" style="width:90px">人工</th><th class="num" style="width:90px">制费</th>'+
    '<th class="num" style="width:100px">投入合计</th><th class="num" style="width:76px">完工</th>'+
    '<th class="num" style="width:90px">完工成本</th><th class="num" style="width:90px">在制成本</th>'+
    '<th class="num" style="width:100px">单位成本</th></tr></thead><tbody>';
  rows.forEach(r=>{
    h+='<tr><td>'+U.h(r.taskCode)+'</td><td>'+U.h(r.itemCode+' '+r.itemName)+'</td>'+
      '<td class="num">'+U.n(r.mat)+'</td><td class="num">'+U.n(r.labor)+'</td><td class="num">'+U.n(r.oh)+'</td>'+
      '<td class="num">'+U.n(r.input)+'</td><td class="num">'+U.q(r.finQty)+'</td>'+
      '<td class="num">'+U.n(r.finCost)+'</td><td class="num">'+U.n(r.wipCost)+'</td>'+
      '<td class="num" style="font-weight:700">'+U.n(r.unit,2)+'</td></tr>';
  });
  h+='</tbody><tfoot><tr><td colspan="2" style="text-align:right;font-weight:600">合计</td>'+
    '<td class="num" style="font-weight:700">'+U.n(sum.mat)+'</td>'+
    '<td class="num" style="font-weight:700">'+U.n(sum.labor)+'</td>'+
    '<td class="num" style="font-weight:700">'+U.n(sum.oh)+'</td>'+
    '<td class="num" style="font-weight:700">'+U.n(sum.input)+'</td>'+
    '<td class="num" style="font-weight:700">'+U.q(sum.finQty)+'</td>'+
    '<td class="num" style="font-weight:700">'+U.n(sum.finCost)+'</td>'+
    '<td class="num" style="font-weight:700">'+U.n(sum.wipCost)+'</td>'+
    '<td class="num" style="font-weight:700">'+U.n(unit,2)+'</td></tr></tfoot></table></div>';
  h+='</div></div>';
  h+='<div class="hint">结果按执行核算那一刻的数据固化。之后如果补了领料单或改了完工程度，需要重新执行核算才会更新。</div>';
  h+='</div>';
  return h;
}

/* ---------------- 11. 注册 ---------------- */
const COST_PAGES={'cost.wip':costWipPage,'cost.run':costRunPage,'cost.result':costResultPage};
Object.assign(PAGE2DOC,{'cost.collect':'feecoll','cost.alloc':'feealloc'});
