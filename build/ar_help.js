/* =======================================================================
 * 帮助中心：采购 / 销售 / 库存 / 生产 / 委外 五张流程图，节点可点击跳转
 * =====================================================================*/
const HC_CSS='<style>'+
'.hc-hero{background:linear-gradient(90deg,#f5f9fe,#eef4fb);border:1px solid #e2ebf6;border-radius:6px;padding:13px 16px;margin-bottom:10px}'+
'.hc-hero-t{font-size:15px;font-weight:700;color:#1f3a5f}'+
'.hc-hero-s{font-size:12px;color:#7b8a9c;margin-top:4px}'+
'.hc-tabs{display:flex;gap:6px;margin:2px 0 10px;flex-wrap:wrap}'+
'.hc-tab{padding:6px 14px;border:1px solid #dbe3ee;border-radius:4px;background:#fff;font-size:12.5px;cursor:pointer;color:#5a6b7f}'+
'.hc-tab:hover{border-color:#9db8d8;color:#1f3a5f}'+
'.hc-tab.on{background:#1f3a5f;color:#fff;border-color:#1f3a5f}'+
'.hc-card{padding:4px}'+
'.hc-band{margin:10px 0 4px}'+
'.hc-band-t{font-size:12px;font-weight:600;color:#1f3a5f;margin-bottom:6px;display:flex;align-items:center;gap:6px}'+
'.hc-band-t:before{content:"";width:3px;height:12px;background:#2f7fd6;border-radius:2px;display:inline-block}'+
'.hc-row{display:flex;align-items:center;overflow-x:auto;padding:4px 0}'+
'.hc-n{flex:0 0 118px;box-sizing:border-box;background:#fff;border:1px solid #dbe3ee;border-left:3px solid #2f7fd6;border-radius:4px;padding:8px 9px;cursor:pointer;box-shadow:0 1px 2px rgba(20,40,80,.04);transition:.15s}'+
'.hc-n:hover{border-color:#2f7fd6;box-shadow:0 4px 12px rgba(47,127,214,.15);transform:translateY(-1px)}'+
'.hc-n b{display:block;font-size:12.5px;font-weight:600;color:#1f2d3d;line-height:1.4}'+
'.hc-n i{display:block;font-style:normal;font-size:10.5px;color:#8a99ab;margin-top:2px;line-height:1.4}'+
'.hc-n.pur{border-left-color:#e8506b}.hc-n.sal{border-left-color:#e8912d}'+
'.hc-n.inv{border-left-color:#2f7fd6}.hc-n.prd{border-left-color:#17a2a2}'+
'.hc-n.fin{border-left-color:#0a7d4f}'+
'.hc-n.off{border-left-color:#c3ccd8;background:#fafbfc;cursor:default;opacity:.75}'+
'.hc-n.off:hover{transform:none;box-shadow:0 1px 2px rgba(20,40,80,.04);border-color:#dbe3ee;border-left-color:#c3ccd8}'+
'.hc-a{flex:0 0 76px;height:1px;background:#c9d4e2;position:relative}'+
'.hc-a span{position:absolute;left:50%;top:-16px;transform:translateX(-50%);font-size:10px;color:#8a99ab;white-space:nowrap}'+
'.hc-a:after{content:"";position:absolute;right:-1px;top:-3px;border-left:6px solid #c9d4e2;border-top:4px solid transparent;border-bottom:4px solid transparent}'+
'.hc-a.none:after{display:none}'+
'.hc-a.left:after{right:auto;left:-1px;border-left:0;border-right:6px solid #c9d4e2}'+
'.hc-v{height:26px;width:2px;background:#c9d4e2;margin:0 auto;position:relative;flex:0 0 auto}'+
'.hc-v:after{content:"";position:absolute;left:-3px;bottom:-1px;border-top:6px solid #c9d4e2;border-left:4px solid transparent;border-right:4px solid transparent}'+
'.hc-v span{position:absolute;left:8px;top:6px;font-size:10px;color:#8a99ab;white-space:nowrap}'+
'.hc-mid>.hc-n{flex:0 0 auto;width:100%}'+
'.hc-br1{padding-left:194px}.hc-br2{padding-left:388px}.hc-br3{padding-left:582px}'+
'.hc-grid3{display:grid;grid-template-columns:1.15fr .9fr 1.15fr;gap:12px;margin-top:6px}'+
'.hc-group{border:1px dashed #cfd9e6;border-radius:6px;padding:10px;background:#fbfcfe}'+
'.hc-group-t{font-size:11.5px;color:#8a99ab;margin-bottom:8px;font-weight:600}'+
'.hc-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}'+
'.hc-grid2 .hc-n{flex:none}'+
'.hc-mid{display:flex;flex-direction:column;justify-content:center;gap:8px}'+
'.hc-bottom{display:flex;align-items:center;justify-content:center;gap:0;margin-top:14px;padding:12px;border-top:1px dashed #cfd9e6}'+
'.hc-note{font-size:11.5px;color:#7b8a9c;background:#f7f9fc;border:1px dashed #dbe3ee;border-radius:4px;padding:8px 10px;margin-top:10px;line-height:1.7}'+
'.hc-branch{display:flex;align-items:center;gap:0;margin-top:6px;position:relative}'+
'.hc-tag{position:absolute;left:2px;top:15px;font-size:10.5px;color:#b0781e;background:#fdf6e8;border:1px solid #f3e0bd;border-radius:3px;padding:2px 6px}'+
'@media(max-width:980px){.hc-grid3{grid-template-columns:1fr}.hc-row{flex-wrap:wrap;gap:6px}}'+
'</style>';

function hcNode(k,title,sub,cls){
  const on=k?' onclick="openPage(\''+k+'\')"':'';
  const c='hc-n '+(cls||'')+(k?'':' off');
  return '<div class="'+c+'"'+on+'><b>'+title+'</b>'+(sub?'<i>'+sub+'</i>':'')+'</div>';
}
function hcArrow(txt,dir){ return '<div class="hc-a'+(dir==='left'?' left':'')+'">'+(txt?'<span>'+txt+'</span>':'')+'</div>'; }
function hcV(txt){ return '<div class="hc-v">'+(txt?'<span>'+txt+'</span>':'')+'</div>'; }
function hcRow(parts){ return '<div class="hc-row">'+parts.join('')+'</div>'; }
function hcBand(title,inner){ return '<div class="hc-band"><div class="hc-band-t">'+title+'</div>'+inner+'</div>'; }

function hcPurFlow(){
  let h='';
  h+=hcBand('主流程',hcRow([
    hcNode('pur.pr','采购申请单','非必须流程','pur'),hcArrow('确认申请'),
    hcNode('pur.po','采购订单','非必须流程','pur'),hcArrow('验收入库'),
    hcNode('pur.pin','采购入库单','库存增加','pur'),hcArrow('确认商品无误'),
    hcNode('ap.pay','付款单','核销应付','fin')]));
  h+='<div class="hc-branch hc-br2"><span class="hc-tag">分支</span>'+
    hcNode('pur.pin','采购入库单','来料不合格','pur')+hcArrow('需要退货')+hcNode('pur.pret','采购退货单','库存减少','pur')+'</div>';
  h+='<div class="hc-note">关键点：采购申请和采购订单都可跳过，直接开入库单只适用零星采购。<b>付款单必须核销到具体入库单</b>，'+
    '否则应付账款明细表里这张入库单会一直挂着未付；核销合计必须等于付款金额，多付的钱走「预付款单」。</div>';
  return h;
}
function hcSalFlow(){
  let h='';
  h+=hcBand('主流程',hcRow([
    hcNode('sal.quote','销售报价','非必须流程','sal'),hcArrow('投放'),
    hcNode('sal.so','销售订单','独立需求','sal'),hcArrow('投放'),
    hcNode('sal.sout','销售出库单','库存减少、确认应收','sal'),hcArrow('确认发货'),
    hcNode('ar.recv','收款单','核销应收','fin')]));
  h+='<div class="hc-branch hc-br2"><span class="hc-tag">分支</span>'+
    hcNode('sal.srr','销售退货申请单','客户要求退货','sal')+hcArrow('审核后')+
    hcNode('sal.srt','销售退货单','库存增加、冲减应收','sal')+'</div>';
  h+='<div class="hc-note">关键点：<b>应收是在销售出库审核那一刻产生的</b>。所以出库单一审核，应收账款明细表就有这张单，'+
    '按客户结算账期推算到期日；收款单核销后该行显示已收清。退货单会冲减应收，但要单独做收款退款才会动资金。</div>';
  return h;
}
function hcInvFlow(){
  let h='';
  const inNodes=[['pur.pin','采购入库单','采购到货'],['inv.trin','调拨入库','调拨收货'],['inv.oin','其他入库单','赠品/盘盈'],
    ['sal.srt','销售退货单','客户退回'],['inv.mvwh','移仓单','仓内移位'],['inv.gain','盘盈单','盘点生成']];
  const outNodes=[['inv.trout','调拨出库','调拨发出'],['sal.sout','销售出库单','销售发货'],['pur.pret','采购退货单','退回供应商'],
    ['inv.oout','其他出库单','领用/报废'],['inv.loss','盘亏单','盘点生成'],['inv.mvwh','移仓单','仓内移位']];
  h+='<div class="hc-grid3">';
  h+='<div class="hc-group"><div class="hc-group-t">入库业务</div><div class="hc-grid2">'+
    inNodes.map(x=>hcNode(x[0],x[1],x[2],'inv')).join('')+'</div></div>';
  h+='<div class="hc-mid">'+hcNode('inv.take','盘点单','账实核对','inv')+hcV('差异')+
    '<div class="hc-grid2">'+hcNode('inv.gain','盘盈单','','inv')+hcNode('inv.loss','盘亏单','','inv')+'</div></div>';
  h+='<div class="hc-group"><div class="hc-group-t">出库业务</div><div class="hc-grid2">'+
    outNodes.map(x=>hcNode(x[0],x[1],x[2],'inv')).join('')+'</div></div>';
  h+='</div>';
  h+='<div class="hc-bottom">'+hcNode('inv.selffin','入库核算','自制入库成本','inv')+hcArrow('')+
    hcNode('inv.close','业务结账','锁定本期','fin')+hcArrow('','left')+hcNode('inv.outcost','出库核算','移动加权平均','inv')+'</div>';
  h+='<div class="hc-note">关键点：所有出库都按<b>移动加权平均</b>结转成本，与单据上填的销售价无关；入库核算给自制件定成本，'+
    '出库核算重算本期出库单价，两边都做完才能业务结账。结账后本月单据锁定。</div>';
  return h;
}
function hcPrdFlow(){
  let h='';
  h+=hcBand('需求与计划',hcRow([
    hcNode('sal.so','销售订单','客户需求','sal'),hcArrow(''),
    hcNode('mrp.run','物料需求计划','MRP 运算','prd'),hcArrow(''),
    hcNode('mrp.plan','计划订单','建议清单','prd'),hcArrow('投放'),
    hcNode('prd.task','生产任务单','自制件','prd')]));
  h+='<div class="hc-branch hc-br2"><span class="hc-tag">投放</span>'+
    hcNode('','委外加工单','本系统未含委外','prd')+hcArrow('')+
    hcNode('pur.pr','采购申请单','外购件','pur')+hcArrow('')+hcNode('pur.po','采购订单','','pur')+'</div>';
  h+=hcBand('执行：领料与入库',hcRow([
    hcNode('prd.task','生产任务单','已下达','prd'),hcArrow('领料通知'),
    hcNode('prd.pick','生产领料单','原材料减少','prd'),hcArrow('如需退料'),
    hcNode('prd.matret','生产退料单','原材料增加','prd')]));
  h+='<div class="hc-row" style="margin-top:6px">'+hcNode('prd.task','生产任务单','已下达','prd')+hcArrow('完工入库')+
    hcNode('prd.fin','产品入库单','成品增加','prd')+hcArrow('如需退货')+hcNode('prd.finret','产品退库单','成品减少','prd')+'</div>';
  h+=hcBand('按生产订单核算成本',hcRow([
    hcNode('cost.collect','费用归集','人工/制造费用','prd'),hcArrow(''),
    hcNode('cost.alloc','费用分配','按工时分摊','prd'),hcArrow(''),
    hcNode('cost.wip','完工与在制归集','约当产量法','prd'),hcArrow(''),
    hcNode('cost.run','生产成本核算','单位成本','fin')]));
  h+='<div class="hc-note">关键点：MRP 只对<b>已审核</b>的 BOM 展开，计划订单要先审核才能投放；任务单必须先「下达」才会生成工序计划，'+
    '领料单里也才选得到它。领料按 BOM 应领量带出，倒冲就是「先入库、后领料」，数量由系统按 BOM 算。</div>';
  return h;
}

function hcWoFlow(){
  let h='';
  h+=hcBand('需求与下单：销售订单下达为委外加工单',hcRow([
    hcNode('sal.so','销售订单','需求来源','sal'),hcArrow('投放委外'),
    hcNode('wo.order','委外加工单','发料依据','prd')]));
  h+=hcBand('材料发货：加工单 → 发料单，用不完退回',hcRow([
    hcNode('wo.issue','委外发料单','材料出库','inv'),hcArrow('如需退料'),
    hcNode('wo.ret','委外退料单','材料退回','inv')]));
  h+=hcBand('验收入库：加工单 → 入库单，不合格退回',hcRow([
    hcNode('wo.in','委外产品入库单','加工件入库','pur'),hcArrow('如需退货'),
    hcNode('wo.inret','委外产品退货单','退回供应商','pur')]));
  h+=hcBand('加工费结算：入库后确认加工费，再付款',hcRow([
    hcNode('wo.fee','委外加工费用','形成应付','fin'),hcArrow('付款'),
    hcNode('ap.pay','付款单','核销应付','fin')]));
  h+=hcBand('退货结算：退货时冲减加工费，再退款',hcRow([
    hcNode('wo.feert','委外加工费退货','冲减应付','fin'),hcArrow('退款'),
    hcNode('ap.payRet','付款退款单','应付回增','fin')]));
  h+=hcBand('成本核算：按入库数量分摊材料与加工费',hcRow([
    hcNode('wo.cost','委外成本核算','按料工费核算','prd')]));
  h+='<div class="hc-note">关键点：<b>委外加工单是整条流程的根</b>。发料按「应发 − 已发」带出，入库按「计划 − 已入库」带出，加工费按「委外数量 × 加工单价」带出，'+
    '三张下游单据都从这张单取数，所以加工单一旦审核就不要随手反审核。<br>'+
    '材料出库在发料单审核那一刻发生，加工件入库在入库单审核那一刻发生；'+
    '<b>加工费审核后才形成应付</b>，在「付款单」里核销到这张费用单。最后按「材料成本 + 加工费 ÷ 入库数量」算出单位成本，回写入库单。</div>';
  return h;
}

function helpCenterPage(){
  const st=App.filters['help']||(App.filters['help']={tab:'pur'});
  const tab=st.tab||'pur';
  const TABS=[['pur','采购流程'],['sal','销售流程'],['inv','库存流程'],['prd','生产流程'],['wo','委外流程'],['doc','使用说明']];
  const HERO={
    pur:['助您了解采购流程','从采购申请到付款入账：申请 → 订单 → 入库 → 付款，退货走单独分支。'],
    sal:['助您了解销售流程','从报价到回款：报价 → 订单 → 出库 → 收款，退货走单独分支。'],
    inv:['助您了解库存流程','入库与出库两条线，盘点是两者的交汇点，最后统一做入库核算、出库核算与业务结账。'],
    prd:['助您了解生产流程','需求经 MRP 变成计划订单，再拆成生产任务单与采购申请；执行完领料入库后按订单核算成本。'],
    wo:['助您了解委外流程','销售需求转成委外加工单，材料发给供应商、加工件验收入库、确认加工费并付款，最后按材料加加工费核算单位成本。'],
    doc:['系统使用说明','系统约定、典型演示路径与常见问题，第一次上手建议先看这一页。']
  };
  let h='<div class="page">'+HC_CSS;
  h+=pageHead('帮助中心','五张业务流程图（采购 / 销售 / 库存 / 生产 / 委外），点任意节点直接跳到对应功能。换了模块不知道下一步做什么，回来看这张图。');
  h+='<div class="hc-hero"><div class="hc-hero-t">'+HERO[tab][0]+'</div><div class="hc-hero-s">'+HERO[tab][1]+'</div></div>';
  h+='<div class="hc-tabs">'+TABS.map(t=>'<div class="hc-tab '+(tab===t[0]?'on':'')+'" onclick="App.setFilter(\'help\',\'tab\',\''+t[0]+'\')">'+t[1]+'</div>').join('')+'</div>';
  if(tab==='doc'){
    h+='<div class="card" style="padding:16px">'+
      '<div style="font-size:13px;line-height:2;color:#3d4d5f">'+
      '<b>系统约定</b><br>· 零初始数据：所有档案、单据、报表初始为空，只保留结构与操作。<br>'+
      '· 数据存储：默认只在当前页面内存，刷新即清空；点右上角「登录同步」后账套保存到云端，换设备可恢复。<br>'+
      '· 统一审核流：草稿 → 已提交 → 已审核 → 已执行；已审核单据要先反审核才能改。<br>'+
      '· 选单与投放：<b>选单</b>是下游发起（新建入库单选订单），<b>投放</b>是上游推送（订单点投放直接生成入库单）。<br>'+
      '· 应收应付：收款单选销售出库单核销，付款单选采购入库单核销，核销金额实时回写到单据。<br><br>'+
      '<b>建议路径</b><br>基础资料建商品与仓库 → BOM 与工艺路线 → 销售订单 → MRP → 计划订单投放 → 采购入库 → 生产领料报工入库 → 销售出库 → 收款核销 → 月末结账。<br><br>'+
      '<b>常见问题</b><br>· 采购入库保存提示请先选单：入库必须关联已审核采购订单。<br>'+
      '· MRP 没有建议：检查销售订单是否审核、BOM 是否审核生效、库存是否已覆盖需求。<br>'+
      '· 收款单选不到出库单：该客户没有已审核且未收清的出库单。<br>'+
      '· 核销合计与收款金额不一致：收款单要求核销完，多收请开预收款单。<br>'+
      '· 库存不足无法审核：出库、领料、调拨都会校验库存，不足会提示具体商品与缺口。</div>'+
      '<div style="margin-top:14px"><button class="btn" onclick="openPage(\'help.doc\')">查看完整使用说明</button></div>'+
      '</div>';
  } else if(tab==='pur'){ h+='<div class="card hc-card" style="padding:10px 14px">'+hcPurFlow()+'</div>'; }
  else if(tab==='sal'){ h+='<div class="card hc-card" style="padding:10px 14px">'+hcSalFlow()+'</div>'; }
  else if(tab==='inv'){ h+='<div class="card hc-card" style="padding:10px 14px">'+hcInvFlow()+'</div>'; }
  else if(tab==='prd'){ h+='<div class="card hc-card" style="padding:10px 14px">'+hcPrdFlow()+'</div>'; }
  else if(tab==='wo'){ h+='<div class="card hc-card" style="padding:10px 14px">'+hcWoFlow()+'</div>'; }
  h+='</div>';
  return h;
}
