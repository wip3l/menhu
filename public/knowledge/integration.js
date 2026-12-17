const fieldSchemas = {
  main_route: [['航线类别', ['常规航线', '训练航线', '观测航线']], ['融合轨迹条数', [18, 12, 24]], ['主航线点数', [24, 16, 32]]],
  elec_object: [['目标类别', ['空中目标', '地面目标', '海上目标']], ['平台类型', ['飞机', '车辆', '舰船']], ['首次截获', ['2026-10-02', '2026-10-06', '2026-10-12']]],
  fused_elec_object: [['目标类型', []], ['目标型号', []], ['关联来源数', []]],
  aircraft_object: [['航空器类别', []], ['机型', []], ['运营航司', []]],
  comm_net: [['通信网用途', []], ['通信网类型', []], ['传输系统', []]],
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
}
const firstNames = { plane: '达索幻影 F1CH' }
const schemaOf = t => fieldSchemas[t.id] || groupSchemas[t.group]
const areaType = types.find(type => type.id === 'active_area')
const baseAreaCount = areaType.count
let localTaskAreas = []

const routeType = types.find(type => type.id === 'main_route')
const baseRouteCount = routeType.count
let localPublishedRoutes = []

function syncTaskAreaCatalog() {
  const updated = globalThis.KnowledgeTaskAreas.list()
  if (JSON.stringify(updated) === JSON.stringify(localTaskAreas)) return false
  total += updated.length - localTaskAreas.length
  localTaskAreas = updated
  areaType.count = baseAreaCount + updated.length
  recordCache.delete(areaType.id)
  return true
}

function syncPublishedRouteCatalog() {
  const updated = globalThis.KnowledgeArchiveData?.listPublishedMainRoutes?.() || []
  if (JSON.stringify(updated) === JSON.stringify(localPublishedRoutes)) return false
  total += updated.length - localPublishedRoutes.length
  localPublishedRoutes = updated
  routeType.count = baseRouteCount + updated.length
  recordCache.delete(routeType.id)
  return true
}

function refreshTaskAreaCatalog() {
  const areaChanged = syncTaskAreaCatalog()
  const routeChanged = syncPublishedRouteCatalog()
  if (!areaChanged && !routeChanged) return
  if ((areaChanged && state.type.id === areaType.id) || (routeChanged && state.type.id === routeType.id)) render()
  else {
    document.getElementById('catalog-total').textContent = `${types.length} 类 · ${number(total)} 个对象`
    renderTypes()
  }
}

function records(t) {
  if (t.id === 'aircraft_object') {
    const { targets, asOf } = globalThis.KnowledgeAircraft
    return targets.map(target => ({
      id: target.id, name: target.name, type: target.type, kind: '民航演示',
      relations: target.destinations.length + 3, status: target.index % 4 === 2 ? '待核验' : '已校验',
      source: target.source, date: asOf, field1: target.category, field2: target.model, field3: target.operator,
      registration: target.registration, icaoAddress: target.address,
    }))
  }
  const baseLength = t.id === areaType.id ? baseAreaCount : t.id === routeType.id ? baseRouteCount : t.count
  const list = Array.from({ length: baseLength }, (_, i) => {
    const r = { id: `${t.id}-${String(i + 1).padStart(4, '0')}`, name: t.id === 'main_route' ? routeNames[i] : i === 0 && firstNames[t.id] ? firstNames[t.id] : `${t.name} · ${String(i + 1).padStart(3, '0')}`, type: t.id, kind: '示例对象', relations: [8, 12, 6, 15, 4, 9, 7][i % 7], status: i % 4 === 2 ? '待核验' : '已校验', source: i % 3 === 1 ? '演示数据集 B' : '演示数据集 A', date: `2026-10-${String(28 - i % 12).padStart(2, '0')}` }
    schemaOf(t).forEach(([, values], index) => { r[`field${index + 1}`] = values[i % values.length] })
    const business = globalThis.KnowledgeArchiveData?.summary(t.id, i)
    if (business) {
      r.id = business.id; r.name = business.name; r.date = business.date; r.source = business.source
      business.fields.forEach((value, index) => { r[`field${index + 1}`] = value })
    }
    return r
  })
  if (t.id === routeType.id) {
    return [...localPublishedRoutes.map(route => ({
      id: route.id,
      name: route.name,
      type: t.id,
      kind: '聚类发布主航线',
      relations: 6,
      status: '已校验',
      source: route.source || '情报分析 · 主要航线聚类',
      date: (route.publishedAt || '').slice(0, 10) || globalThis.KnowledgeArchiveData.iso(route.savedAt),
      field1: route.category || '任务航线',
      field2: route.sampleCount || 24,
      field3: route.coords?.length || 50,
    })), ...list]
  }
  if (t.id !== areaType.id) return list
  return [...localTaskAreas.map(area => ({
    id: area.id, name: area.name, type: t.id, kind: '已入库任务区', relations: 1, status: '已校验',
    source: area.source, date: globalThis.KnowledgeArchiveData.iso(area.savedAt), field1: '面', field2: area.category, field3: area.vertices.length,
  })), ...list]
}

document.addEventListener('click', event => {
  if (event.target.closest('[data-action]')?.dataset.action !== 'portal-back') return
  if (window.parent === window) window.location.assign('../#/')
  else window.parent.postMessage({ type: 'knowledge:back' }, window.location.origin)
}, true)

let archiveTrigger = null
let archiveReturnPosition = { x: 0, y: 0 }

function showDetail(id, typeId = state.type.id) {
  const ontology = types.find(type => type.id === typeId)
  const record = ontology && data(ontology).find(item => item.id === id)
  if (!record) return
  archiveTrigger = document.activeElement
  archiveReturnPosition = { x: window.scrollX, y: window.scrollY }
  const attributes = schemaOf(ontology).map(([label], index) => [label, record[`field${index + 1}`]])
  window.parent.postMessage({ type: 'knowledge:archive', record, ontology, attributes }, window.location.origin)
}

window.addEventListener('message', event => {
  if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'knowledge:restore-focus') return
  refreshTaskAreaCatalog()
  requestAnimationFrame(() => {
    archiveTrigger?.isConnected && archiveTrigger.focus({ preventScroll: true })
    window.scrollTo(archiveReturnPosition.x, archiveReturnPosition.y)
  })
})
window.addEventListener('storage', event => {
  const routeKey = globalThis.KnowledgeArchiveData?.KB_PUBLISHED_ROUTES_KEY
  if (event.key === null || event.key.startsWith(globalThis.KnowledgeTaskAreas.storagePrefix) || (routeKey && event.key === routeKey)) {
    refreshTaskAreaCatalog()
  }
})

syncTaskAreaCatalog()
syncPublishedRouteCatalog()
const params = new URLSearchParams(location.search)
if (params.get('embedded') === '1') {
  document.documentElement.classList.add('is-embedded')
}
const initialType = params.get('type')
if (types.some(type => type.id === initialType)) openType(initialType)
else render()
