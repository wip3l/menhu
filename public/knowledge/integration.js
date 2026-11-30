/* The two approved local prototypes share the portal's navigation and object context. */
const fieldSchemas = {
  main_route: [['航线类别', ['常规航线', '训练航线', '观测航线']], ['融合轨迹条数', [18, 12, 24]], ['主航线点数', [24, 16, 32]]],
  elec_object: [['目标类别', ['空中目标', '地面目标', '海上目标']], ['平台类型', ['飞机', '车辆', '舰船']], ['首次截获', ['2026-10-02', '2026-10-06', '2026-10-12']]],
  airport: [['机场类型', ['军用', '军民合用', '军用']], ['国家地区', ['摩洛哥', '示例地区 B', '示例地区 C']], ['高程', ['430 m', '320 m', '210 m']]],
  active_area: [['几何类别', ['面', '面', '面']], ['任务类别', ['观测任务', '训练任务', '验证任务']], ['区域点数量', [4, 6, 8]]],
  plane: [['平台类型', ['战斗机', '运输机', '侦察机']], ['最大时速', ['2.2 Mach', '850 km/h', '920 km/h']], ['最大航程', ['3,300 km', '5,100 km', '4,200 km']]],
  radar: [['设备用途', ['搜索', '跟踪', '测量']], ['工作波段', ['S 波段', 'L 波段', 'X 波段']], ['扫描体制', ['相控阵', '机械扫描', '频率扫描']]],
  comm: [['设备用途', ['战术通信', '数据通信', '指挥通信']], ['工作频段', ['30–88 MHz', '225–400 MHz', '3–30 MHz']], ['调制方式', ['FM', 'QPSK', 'AM']]],
  flight_mission: [['航迹类别', ['融合航迹', '原始航迹', '融合航迹']], ['持续时间', ['32 min', '48 min', '25 min']], ['轨迹点数', [128, 192, 96]]],
}
const groupSchemas = {
  equipment: [['装备类别', ['侦察装备', '保障装备', '通用装备']], ['国家地区', ['示例地区 A', '示例地区 B', '示例地区 C']], ['装备状态', ['在用', '在用', '待确认']]],
  signal: [['信号类别', ['脉冲信号', '连续波', '数字信号']], ['工作频段', ['示例频段 A', '示例频段 B', '示例频段 C']], ['记录数量', [12, 18, 9]]],
  space: [['空间类别', ['点', '线', '面']], ['关联记录', [12, 24, 18]], ['所属区域', ['示例区域 A', '示例区域 B', '示例区域 C']]],
  activity: [['业务类别', ['侦察', '训练', '保障']], ['记录时间', ['2026-10-28', '2026-10-27', '2026-10-26']], ['关联区域', ['示例区域 A', '示例区域 B', '示例区域 C']]],
  content: [['资料类型', ['图像资料', '视频资料', '文档资料']], ['资料格式', ['PNG', 'MP4', 'PDF']], ['资料版本', ['v1.0', 'v2.0', 'v1.1']]],
  software: [['服务类别', ['数据服务', '业务服务', '基础服务']], ['版本', ['v1.0', 'v2.0', 'v1.1']], ['运行状态', ['可用', '可用', '待确认']]],
}
const firstNames = { plane: '达索幻影 F1CH' }
const schemaOf = t => fieldSchemas[t.id] || groupSchemas[t.group]

records = function (t) {
  return Array.from({ length: t.count }, (_, i) => {
    const r = { id: `${t.id}-${String(i + 1).padStart(4, '0')}`, name: t.id === 'main_route' ? routeNames[i] : i === 0 && firstNames[t.id] ? firstNames[t.id] : `${t.name} · ${String(i + 1).padStart(3, '0')}`, type: t.id, kind: '示例对象', relations: [8, 12, 6, 15, 4, 9, 7][i % 7], status: i % 4 === 2 ? '待核验' : '已校验', source: i % 3 === 1 ? '演示数据集 B' : '演示数据集 A', date: `2026-10-${String(28 - i % 12).padStart(2, '0')}` }
    schemaOf(t).forEach(([, values], index) => { r[`field${index + 1}`] = values[i % values.length] })
    const business = globalThis.KnowledgeArchiveData?.summary(t.id, i)
    if (business) {
      r.id = business.id; r.name = business.name; r.date = business.date; r.source = business.source
      business.fields.forEach((value, index) => { r[`field${index + 1}`] = value })
    }
    return r
  })
}
recordCache.clear()
state.columns = ['field1', 'field2', 'field3', 'relations', 'date', 'status']
availableCols = function () { return [...schemaOf(state.type).map(([name], i) => [`field${i + 1}`, name]), ['relations', '关联对象'], ['source', '数据来源'], ['date', '更新时间'], ['status', '校验状态']] }

const originalTopbar = topbar
topbar = function () {
  return originalTopbar().replace('<header class="topbar">', `<header class="topbar"><button class="portal-back" data-action="portal-back" title="返回门户">${ico('back')}<span>返回门户</span></button>`).replace('<span>工作空间</span>', '<span>辅助工具</span>')
}
// Source choices come from the current type's actual records.
filters = function () {
  const host = document.getElementById('filter-popover')
  if (host.innerHTML) { host.innerHTML = ''; return }
  document.getElementById('column-popover').innerHTML = ''
  const sources = [...new Set(data(state.type).map(row => row.source))]
  host.innerHTML = `<div class="popover"><h3>筛选对象</h3><label>校验状态<select id="filter-status"><option value="">全部状态</option>${['已校验','待核验'].map(value => `<option${state.status === value ? ' selected' : ''}>${value}</option>`).join('')}</select></label><label>数据来源<select id="filter-source"><option value="">全部来源</option>${sources.map(value => `<option${state.source === value ? ' selected' : ''}>${esc(value)}</option>`).join('')}</select></label><div class="actions"><button class="btn quiet" data-action="close-popovers">取消</button><button class="btn primary" data-action="apply-filters">应用筛选</button></div></div>`
}
const originalSide = side
side = function () {
  return originalSide()
    .replace('<div class="brand">' + ico('logo') + '</div>', '<div class="brand"><img src="system-logo.png" width="35" height="35" alt="中电安世"></div>')
    .replace(/(<button class="rail-btn[^"]*"[^>]*title="([^"]+)"[^>]*>)([\s\S]*?)(<\/button>)/g, '$1$3<span>$2</span>$4')
}
const originalHomeShell = homeShell
homeShell = function () {
  const markup = originalHomeShell()
  // The domain navigation lives in the sidebar; do not repeat it as horizontal tabs.
  return markup.replace(/<div class="category-tabs">[\s\S]*?<\/div>/, '').replace('KNOWLEDGE CONNECTS EVERYTHING', '电子对抗知识体系 · 示例数据')
}
const originalDetailBody = detailBody
detailBody = function (r, t) {
  if (state.detailTab !== 'basic') return originalDetailBody(r, t)
  const fields = schemaOf(t).map(([label], i) => [label, r[`field${i + 1}`]])
  return `<h3 class="section-title">对象属性</h3><dl class="detail-list">${[['对象名称', r.name], ['所属类型', t.name], ...fields, ['校验状态', r.status], ['更新时间', r.date]].map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><h3 class="section-title">对象说明</h3><div class="description">${esc(r.name)}为${esc(t.name)}类型下的原型示例。完整档案提供平铺属性、状态、关系、事件、影像，以及该类型的专业视图。</div><h3 class="section-title" style="margin-top:24px">原始标识</h3><dl class="detail-list"><div><dt>对象 ID</dt><dd class="mono">${esc(r.id)}</dd></div><div><dt>类型标识</dt><dd class="mono">${esc(t.id)}</dd></div><div><dt>数据来源</dt><dd>${esc(r.source)}</dd></div></dl>`
}
const originalDrawer = drawer
drawer = function () {
  originalDrawer()
  const footer = root.querySelector('.drawer-footer')
  if (footer) footer.innerHTML = `<span>原型 · 示例数据</span><button class="btn primary" data-action="full-archive">${ico('expand')}查看完整档案</button>`
  root.querySelector('[data-action="expand-detail"]')?.setAttribute('aria-label', '查看完整档案')
  root.querySelector('[data-action="expand-detail"]')?.setAttribute('title', '查看完整档案')
}

let archiveTrigger = null
let archiveReturnPosition = { x: 0, y: 0 }
function openArchive(r = state.selected) {
  const t = types.find(t => t.id === r?.type)
  if (!r || !t) return
  archiveTrigger = document.activeElement
  archiveReturnPosition = { x: window.scrollX, y: window.scrollY }
  const attributes = schemaOf(t).map(([name], i) => [name, r[`field${i + 1}`]])
  window.parent.postMessage({ type: 'knowledge:archive', record: r, ontology: t, attributes }, window.location.origin)
}
// Every object entry opens its final archive directly, preserving the result page.
showDetail = function (id, typeId = state.type?.id) {
  const type = types.find(t => t.id === typeId)
  const record = type && data(type).find(r => r.id === id)
  if (record) openArchive(record)
}
const originalResultShell = resultShell
resultShell = function () {
  return originalResultShell().replace('点击对象名称查看详情 · 查询条件在查看详情时保留', '点击对象进入档案 · 返回时保留查询条件与列表位置')
}
document.addEventListener('click', event => {
  const action = event.target.closest('[data-action]')?.dataset.action
  if (action === 'portal-back') window.parent.postMessage({ type: 'knowledge:back' }, window.location.origin)
  if (action === 'full-archive' || action === 'expand-detail') {
    event.preventDefault()
    event.stopImmediatePropagation()
    openArchive()
  }
}, true)
window.addEventListener('message', event => {
  if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'knowledge:restore-focus') return
  requestAnimationFrame(() => {
    archiveTrigger?.isConnected && archiveTrigger.focus({ preventScroll: true })
    window.scrollTo(archiveReturnPosition.x, archiveReturnPosition.y)
  })
})
// Keep cards concise while allowing the comparison table to show additional fields.
const originalRenderResults = renderResults
renderResults = function () {
  originalRenderResults()
  document.querySelectorAll('.record-card dl').forEach(dl => [...dl.children].slice(4).forEach(field => field.remove()))
}
render()
