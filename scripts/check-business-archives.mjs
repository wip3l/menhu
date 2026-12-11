import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import * as echarts from 'echarts'
import { parseHTML } from 'linkedom'

const model = vm.createContext({})
for (const file of ['vendor/arcgis-basemap.js', 'archive-task-areas.js', 'archive-data.js', 'archive-aircraft.js', 'archive-charts.js', 'archive-geography.js']) vm.runInContext(fs.readFileSync(`public/knowledge/${file}`, 'utf8'), model)
const D = model.KnowledgeArchiveData, C = model.KnowledgeArchiveCharts
const gis = model.ArchiveArcgisBasemap
const tile = new URL(gis.arcgisTileUrl(17, 20882, 45803))
assert.equal(tile.hostname, 'ibasemaps-api.arcgis.com')
assert.equal(tile.pathname, '/arcgis/rest/services/World_Imagery/MapServer/tile/17/45803/20882')
const world = gis.visibleArcgisTiles([0.99, 0.3, 1.01, 0.32], 512, 512)
assert.ok(world.some(({ x }) => x < 0) && world.some(({ x }) => x >= 0))
for (const { url } of world) {
  const [z, y, x] = new URL(url).pathname.split('/').slice(-3).map(Number)
  assert.ok(x >= 0 && x < 2 ** z && y >= 0 && y < 2 ** z)
}
const point = [-6.2, 32.9]
assert.ok(gis.unprojectMercator(gis.projectMercator(point)).every((value, index) => Math.abs(value - point[index]) < 1e-8))
const sum = values => values.reduce((a, b) => a + b, 0)
for (const mission of D.missions) {
  for (const key of ['targetId', 'origin', 'destination', 'routeId', 'areaId']) assert.ok(D.entity(mission[key]), `${mission.id}/${key}`)
  assert.equal((mission.end - mission.start) / 60000, mission.duration)
  assert.ok(mission.quality >= 0 && mission.quality <= 100)
}
for (const target of D.fusedTargets) {
  const tasks = model.KnowledgeTaskAreas
  const history = tasks.history(target, D)
  const latest = history.at(-1)
  const observation = D.observation(latest.id)
  const flight = tasks.flightPhases(latest.points, D.airports)
  assert.ok(tasks.recommendations(target, history).some(area => area.evidence.some(item => item.id === latest.id)))
  assert.deepEqual(Array.from(flight.legs, leg => leg.id), ['outbound', 'mission', 'return'])
  assert.equal(flight.legs[0].points.at(-1), flight.legs[1].points[0])
  assert.equal(flight.legs[1].points.at(-1), flight.legs[2].points[0])
  assert.equal(flight.departure.id, observation.origin)
  assert.equal(flight.arrival.id, observation.destination)
}
const featured = [D.targets[0], D.airports[0], D.areas[0], D.routes[1]]
echarts.registerMap('knowledge-region', model.KnowledgeArchiveGeography)
let rendered = 0
function ssr(option) {
  const instance = echarts.init(null, null, { renderer: 'svg', ssr: true, width: 700, height: 330 })
  instance.setOption({ ...option, animation: false })
  const svg = instance.renderToSVGString()
  assert.ok(svg.includes('<svg'))
  assert.ok(!svg.includes('NaN'), 'Chart contains invalid coordinates')
  option.series?.forEach((series, index) => {
    if (series.id === 'profile-area-shapes') {
      const shapes = instance.getModel().getSeriesByIndex(index).getData()
      series.data.forEach((_, areaIndex) => assert.equal(shapes.getItemGraphicEl(areaIndex)?.type, 'polygon'))
    }
    if (series.coordinateSystem === 'calendar') {
      const cells = instance.getModel().getSeriesByIndex(index).getData()
      series.data.forEach((_, dayIndex) => assert.ok(cells.getItemGraphicEl(dayIndex), '每日状态应绘制为日历方格'))
    }
    if (series.type !== 'graph') return
    const renderedSeries = instance.getModel().getSeriesByIndex(index)
    assert.equal(renderedSeries.getData().count(), series.data.length, 'Graph nodes must survive category filtering')
    assert.equal(renderedSeries.getGraph().edges.length, series.links.length, 'Graph edges must be retained')
    series.data.forEach((_, nodeIndex) => assert.ok(renderedSeries.getData().getItemGraphicEl(nodeIndex), 'Graph node must have a rendered symbol'))
  })
  instance.dispose(); rendered++
}
for (const selected of featured) {
  const ctx = D.context(selected), seven = D.context(selected, 7)
  assert.ok(ctx.sessions > 0)
  assert.ok(seven.rows.every(m => ctx.rows.some(r => r.id === m.id)))
  assert.equal(sum(ctx.daily.map(r => r.count)), ctx.rows.length)
  assert.equal(sum(ctx.daily.map(r => r.minutes)), ctx.minutes)
  assert.ok(Math.abs(sum(ctx.hourly) - ctx.minutes) < 1)
  for (const rows of [ctx.models, ctx.countries, ctx.heights, ctx.speeds]) assert.equal(sum(rows.map(r => r.value)), ctx.seenTargets.length)
  for (const rows of [ctx.radarModes, ctx.links, ctx.origins, ctx.destinations]) assert.equal(sum(rows.map(r => r.value)), ctx.rows.length)
  for (const unit of ['day', 'week', 'month']) assert.equal(sum(D.aggregateTime(ctx.daily, unit).map(r => r.count)), ctx.rows.length)
  assert.equal(ctx.points.length, 50)
  assert.ok(ctx.points.every(p => p.speed > 0 && p.height > 0 && Number.isFinite(p.lon) && Number.isFinite(p.lat)))
  const status = D.status(ctx)
  const levels = status.dim.levels.map(([id, label]) => ({ id, label }))
  for (const option of [C.trend(ctx.daily.map(r => r.date), [{ name: '任务', data: ctx.daily.map(r => r.count) }], '次', { integer: true }), C.donut(ctx.models), C.bars(ctx.heights), C.dual(ctx.points), C.status(status.series, levels), C.geo(selected, selected.type === 'airport' ? 'approach' : 'controls', ctx.rows, ctx.points, D)]) ssr(option)
  const summary = D.summary(selected.type, selected.index)
  assert.equal(summary.name, selected.name)
}
ssr(C.graph([{ id: 'a', name: '对象A' }, { id: 'b', name: '对象B' }], [{ source: 'a', target: 'b', relation: '关联' }]))
ssr(C.empty())

// Execute the actual archive renderer in a DOM. Separately SSR-render its options
// with real ECharts; this catches missing markup and invalid chart configurations.
const { window } = parseHTML(fs.readFileSync('public/knowledge/archive.html', 'utf8'))
const sent = [], mounted = new Set()
let scrolledHeading, scrollBehavior, reducedMotion = false
window.HTMLElement.prototype.scrollIntoView = function ({ behavior }) {
  scrolledHeading = this
  scrollBehavior = behavior
}
window.matchMedia = () => ({ matches: reducedMotion })
window.window = window
window.parent = { postMessage(data) { structuredClone(data); sent.push(data) } }
window.location = { origin: 'http://localhost:5173' }
const localRecords = new Map()
window.localStorage = {
  get length() { return localRecords.size },
  key: index => [...localRecords.keys()][index],
  getItem: key => localRecords.get(key),
  setItem: (key, value) => localRecords.set(key, value),
}
window.scrollTo = () => {}
const frames = new Map()
let frameId = 0
window.requestAnimationFrame = callback => {
  frames.set(++frameId, callback)
  return frameId
}
window.cancelAnimationFrame = id => frames.delete(id)
function playFrame(time) {
  const callbacks = [...frames.values()]
  frames.clear()
  callbacks.forEach(callback => callback(time))
}
window.echarts = { registerMap() {}, init(element) {
  let disposed = false, geoBounds = null
  const events = new Map()
  const chart = { option: null, element, setOption(value) { if (value?.geo?.boundingCoords) geoBounds = value.geo.boundingCoords; this.option = value; mounted.add(this) }, on(type, handler) { events.set(type, handler) }, emit(type, event) { events.get(type)?.(event) }, dispose() { disposed = true; mounted.delete(this) }, resize() {}, isDisposed: () => disposed,
    convertToPixel(_, [lon, lat]) {
      if (geoBounds) {
        const [[west, north], [east, south]] = geoBounds
        return [(lon - west) / (east - west) * 700, (north - lat) / (north - south) * 365]
      }
      return [(lon + 14) * 48, (37 - lat) * 38]
    }, getWidth: () => 700, getHeight: () => 365 }
  return chart
} }
const browser = vm.createContext(window)
for (const file of ['vendor/arcgis-basemap.js', 'archive-task-areas.js', 'archive-data.js', 'archive-aircraft.js', 'archive-charts.js', 'archive-geography.js', 'archive-host.js', 'filter-bar.js', 'condition-filter.js', 'archive-runtime.js']) vm.runInContext(fs.readFileSync(`public/knowledge/${file}`, 'utf8'), browser, { filename: file })
const app = window.KnowledgeArchiveApp
assert.ok(app)
const event = new window.Event('message')
Object.assign(event, { origin: window.location.origin, source: window.parent, data: { type: 'archive:initialize', payload: { record: { id: 'main_route-0002', name: '联合编队训练航线' }, ontology: { id: 'main_route', name: '主航线' } } } })
window.dispatchEvent(event)
assert.ok(sent.some(m => m.type === 'archive:initialized'), 'Archive initialization must acknowledge completion')
assert.equal(window.document.querySelector('[data-name]').textContent, '联合编队训练航线')
assert.ok(window.document.documentElement.classList.contains('archive-ready'))
const menus = {
  elec_object: ['track', 'activity-pattern'],
  radar_object: ['radar-gis', 'radar-modes', 'radar-devices'],
  airport: ['airport-map', 'airport-ops', 'airport-records'],
  active_area: ['area-map', 'area-activity', 'area-targets'],
  main_route: ['route-map', 'route-profile', 'route-composition'],
}
const electronicFields = ['目标编号', '目标型号', '武器平台型号', '武器平台类型', '威胁等级', '显示名称']
const renderedAttributes = () => [...window.document.querySelectorAll('[data-section-body="attributes"] .ua-field')]
  .map(field => [field.querySelector('dt').textContent, field.querySelector('dd').textContent])
function assertArchiveHeadings() {
  for (const anchor of window.document.querySelectorAll('.ua-nav a[data-view]')) {
    const heading = window.document.querySelector(anchor.getAttribute('href'))
    if (heading) assert.equal(heading.textContent, anchor.querySelector('.ua-nav-name').textContent, heading.id)
  }
}
let views = 0
const browserData = window.KnowledgeArchiveData
for (const selected of [browserData.targets[0], browserData.entity('radar_object-0001'), browserData.airports[0], browserData.areas[0], browserData.routes[1]]) {
  app.openEntity(selected, false)
  const overview = ['attributes', 'status', 'relations', 'events', 'media', 'documents']
  const headings = [...window.document.querySelectorAll('.ua-overview-section h3')]
  assert.deepEqual(headings.map(h => h.id), overview.map(view => `archive-${view}`))
  assert.deepEqual(headings.map(h => h.textContent), ['属性', '状态', '关系', '事件', '影像', '文档'])
  assertArchiveHeadings()
  if (D.hasTargetProfile(selected.type)) {
    const fields = renderedAttributes()
    assert.deepEqual(fields.map(([name]) => name), electronicFields)
    assert.match(fields[0][1], /^\d{6}$/)
    assert.equal(fields[2][1], selected.platformModel || selected.model)
    assert.equal(fields[3][1], selected.platform)
    assert.equal(window.document.querySelector('[data-view="attributes"] small').textContent, '6')
  }
  for (const view of overview) {
    const anchor = window.document.querySelector(`.ua-nav a[data-view="${view}"]`)
    assert.ok(anchor?.querySelector('svg path'), `${selected.type}/${view}`)
    const heading = window.document.querySelector(anchor.getAttribute('href'))
    anchor.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }))
    assert.equal(scrolledHeading, heading)
    assert.equal(scrollBehavior, 'smooth')
    assert.equal(window.document.getElementById(heading.id), heading, '点击锚点时保留已渲染的区块')
    assert.equal(anchor.getAttribute('aria-current'), 'location')
    assert.equal(app.getState().view, view)
  }
  for (const option of app.chartOptions.values()) ssr(option)
  const content = window.document.querySelector('.ua-content')
  assert.equal(content.dataset.page, 'overview')
  assert.equal(content.querySelector('.business-profile, [data-section-body="professional"]'), null)
  assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(link => link.dataset.view), menus[selected.type])
  let previousTrackHeading
  for (const view of menus[selected.type]) {
    window.document.querySelector(`.ua-nav-professional [data-view="${view}"]`).click()
    assert.equal(content.dataset.page, 'professional')
    assert.equal(content.querySelector('.ua-overview-section'), null)
    assert.equal(window.document.querySelector('.ua-nav a[aria-current="location"]').dataset.view, view)
    assert.equal(scrolledHeading.id, `archive-${view}`)
    assertArchiveHeadings()
    assert.equal(scrollBehavior, 'smooth')
    assert.ok(!/NaN|undefined/.test(content.textContent), `${selected.type}/${view} invalid text`)
    assert.equal(mounted.size, content.querySelectorAll('[data-chart]').length)
    if (D.hasTargetProfile(selected.type)) {
      const anchorSelector = selected.type === 'radar_object' ? '#archive-radar-gis' : '#archive-track'
      if (previousTrackHeading) assert.equal(content.querySelector(anchorSelector), previousTrackHeading)
      else {
        previousTrackHeading = content.querySelector(anchorSelector)
        for (const option of app.chartOptions.values()) ssr(option)
      }
    } else for (const option of app.chartOptions.values()) ssr(option)
    views++
  }
  const mediaLink = window.document.querySelector('.ua-nav a[href="#archive-media"]')
  mediaLink.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }))
  assert.equal(scrolledHeading.id, 'archive-media')
  assert.equal(window.document.querySelectorAll('.ua-overview-section').length, overview.length)
  assert.equal(content.dataset.page, 'overview')
}
reducedMotion = true
window.document.querySelector('.ua-nav a[href="#archive-attributes"]').click()
assert.equal(scrolledHeading.id, 'archive-attributes')
assert.equal(scrollBehavior, 'auto')
reducedMotion = false
app.openEntity(window.KnowledgeArchiveData.airports[0], false)
assert.doesNotMatch(window.document.querySelector('[data-section-body="attributes"]').textContent, /容量评估|跑道配置/)
window.document.querySelector('.ua-nav [data-view="airport-records"]').click()
const airportPro = window.document.querySelector('.ap-pro-root')
assert.ok(airportPro)
assert.doesNotMatch(airportPro.textContent, /最大可部署架数|部署分析|当前部署|停机位/)
assert.equal(airportPro.querySelectorAll('.pro-kpi-card').length, 4)
const airportMap = airportPro.querySelector('[data-ap-map-stage] [data-chart]')
const nextApPage = airportPro.querySelector('[data-action="ap-record-page"][data-value="2"]')
assert.ok(nextApPage && !nextApPage.disabled)
window.document.querySelector('.ua-nav [data-view="airport-map"]').click()
assert.equal(window.document.querySelector('.ap-pro-root'), airportPro)
nextApPage.click()
assert.match(airportPro.querySelector('[data-pro-pager="ap-record-page"]').textContent, /2 \/ /)
assert.equal(airportPro.querySelector('[data-ap-map-stage] [data-chart]'), airportMap)
for (const tab of ['routes', 'areas', 'sectors']) {
  airportPro.querySelector(`[data-action="ap-drawer-tab"][data-value="${tab}"]`).click()
}
for (const gran of ['day', 'week', 'month', 'hour']) {
  airportPro.querySelector(`[data-action="ap-tide-gran"][data-value="${gran}"]`).click()
  ssr(app.chartOptions.get(airportPro.querySelector('[data-ap-tide-chart] [data-chart]').id))
}
const batchConfirmBtn = airportPro.querySelector('[data-action="ap-batch-confirm"]')
assert.ok(batchConfirmBtn, '50km 半径下应检出多机场重叠待确认架次')
batchConfirmBtn.click()
assert.equal(airportPro.querySelector('[data-action="ap-batch-confirm"]'), null)
assert.ok(airportPro.querySelector('[data-action="ap-reset-confirm"]'))
airportPro.querySelector('[data-action="ap-reset-confirm"]').click()
assert.ok(airportPro.querySelector('[data-action="ap-batch-confirm"]'))
const radiusSelect = window.document.querySelector('[data-airport-radius]')
Object.defineProperty(radiusSelect, 'value', { value: '100', writable: true, configurable: true })
radiusSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(app.getState().airportRadiusKm, 100)
const periodSelect = window.document.querySelector('[data-days]')
Object.defineProperty(periodSelect, 'value', { value: '7', writable: true, configurable: true })
Object.defineProperty(window.document.querySelector('[data-month]'), 'value', { value: '', writable: true, configurable: true })
periodSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(app.getState().days, 7)
for (const node of window.document.querySelectorAll('.ap-pro-root [data-chart]')) ssr(app.chartOptions.get(node.id))
// 重置统计周期回 30 天并验证任务区域专业视图
Object.defineProperty(window.document.querySelector('[data-days]'), 'value', { value: '30', writable: true, configurable: true })
window.document.querySelector('[data-days]').dispatchEvent(new window.Event('change', { bubbles: true }))
app.openEntity(window.KnowledgeArchiveData.areas[0], false)
assert.doesNotMatch(window.document.querySelector('[data-section-body="attributes"]').textContent, /管控要求/)
window.document.querySelector('.ua-nav [data-view="area-map"]').click()
const areaPro = window.document.querySelector('.area-pro-root')
assert.ok(areaPro)
assert.doesNotMatch(areaPro.textContent, /特殊标注/)
assert.equal(areaPro.querySelectorAll('.pro-kpi-card').length, 4)
areaPro.querySelector('[data-action="area-drawer-tab"][data-value="relations"]').click()
areaPro.querySelector('[data-action="area-drawer-tab"][data-value="hotspots"]').click()
areaPro.querySelector('[data-action="area-select-cell"]').click()
areaPro.querySelector('[data-action="area-select-pattern"]').click()
for (const gran of ['day', 'week', 'month', 'hour']) {
  areaPro.querySelector(`[data-action="area-inout-gran"][data-value="${gran}"]`).click()
  ssr(app.chartOptions.get(areaPro.querySelector('[data-area-inout-chart] [data-chart]').id))
}
for (const gran of ['week', 'month', 'day']) {
  areaPro.querySelector(`[data-action="area-trend-gran"][data-value="${gran}"]`).click()
  ssr(app.chartOptions.get(areaPro.querySelector('[data-area-trend-chart] [data-chart]').id))
}
for (const node of areaPro.querySelectorAll('[data-chart]')) ssr(app.chartOptions.get(node.id))
// 验证主航线专业视图
app.openEntity(window.KnowledgeArchiveData.routes[1], false)
window.document.querySelector('.ua-nav [data-view="route-map"]').click()
const routePro = window.document.querySelector('.rt-pro-root')
assert.ok(routePro)
assert.doesNotMatch(routePro.textContent, /特殊标注|活跃天数/)
assert.equal(routePro.querySelectorAll('.pro-kpi-card').length, 4)
routePro.querySelector('[data-action="rt-altitude-mode"]').click()
assert.ok(routePro.querySelector('.pro-alt-legend'))
ssr(app.chartOptions.get(routePro.querySelector('[data-rt-map-stage] [data-chart]').id))
for (const tab of ['features', 'areas', 'airports', 'controls']) {
  routePro.querySelector(`[data-action="rt-drawer-tab"][data-value="${tab}"]`).click()
}
routePro.querySelector('[data-action="rt-profile-mode"][data-value="deviation"]').click()
ssr(app.chartOptions.get(routePro.querySelector('[data-rt-profile-chart] [data-chart]').id))
routePro.querySelector('[data-action="rt-profile-mode"][data-value="kinematics"]').click()
for (const gran of ['day', 'week', 'month', 'hour']) {
  routePro.querySelector(`[data-action="rt-usage-gran"][data-value="${gran}"]`).click()
  ssr(app.chartOptions.get(routePro.querySelector('[data-rt-usage-chart] [data-chart]').id))
}
for (const node of routePro.querySelectorAll('[data-chart]')) ssr(app.chartOptions.get(node.id))
app.openEntity(window.KnowledgeArchiveData.airports[0], false)
window.document.querySelector('.ua-nav [data-view="events"]').click()
const eventPagination = window.document.querySelector('[data-pagination="events"]')
assert.match(eventPagination.textContent, /1 \/ /)
const statusBody = window.document.querySelector('[data-section-body="status"]')
const statusYearSelect = window.document.querySelector('[data-status-year]')
assert.equal(statusYearSelect.value, '2026')
assert.ok(!statusYearSelect.closest('.ua-overview-section').querySelector('[data-days], [data-month]'))
const originalRelationsChart = window.document.querySelector('[data-section-body="relations"] [data-chart]')
for (const [id, label] of [['activity', '活动状态'], ['quality', '数据质量'], ['continuity', '轨迹连续性'], ['observation', '观测状态']]) {
  statusBody.querySelector(`[data-action="status-dim"][data-value="${id}"]`).click()
  assert.deepEqual([...statusBody.querySelector('.business-grid').children].map(card => card.querySelector('h4').textContent), ['状态时间分布', `${label}依据`])
  const { calendar, series } = app.chartOptions.get(statusBody.querySelector('[data-chart]').id)
  const { daily: days, rows } = D.yearContext(D.airports[0], 2026)
  assert.equal(days.length, 365)
  assert.ok(rows.length > app.getContext().rows.length)
  assert.equal(calendar.dayLabel.firstDay, 1)
  assert.equal(calendar.range[0], days[0].date)
  assert.equal(calendar.range[1], days.at(-1).date)
  assert.deepEqual(Array.from(series).flatMap(level => Array.from(level.data, cell => cell[0])).sort(), Array.from(days, day => day.date))
  assert.equal(statusBody.querySelectorAll('tbody tr').length, days.length)
}
statusYearSelect.querySelector('option[selected]').removeAttribute('selected')
statusYearSelect.querySelector('option[value="2024"]').setAttribute('selected', '')
statusYearSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(app.getState().statusYear, 2024)
const leapCalendar = app.chartOptions.get(statusBody.querySelector('[data-chart]').id)
assert.equal(leapCalendar.calendar.range.join('/'), '2024-01-01/2024-12-31')
assert.ok(leapCalendar.series.some(level => level.data.some(([date]) => date === '2024-02-29')))
assert.equal(statusBody.querySelectorAll('tbody tr').length, 366)
assert.equal(statusBody.querySelector('tbody td').textContent, '2024-12-31')
assert.match(statusBody.querySelector('.business-caption').textContent, /共 366 天 · 本统计范围累计 0 条/)
assert.equal(window.document.getElementById(originalRelationsChart.id), originalRelationsChart)
assert.equal(window.document.querySelector('.ua-nav [data-view="status"] small').textContent, '0')
ssr(leapCalendar)
app.getState().days = 7; app.renderContent()
assert.ok(app.getContext().rows.length <= window.KnowledgeArchiveData.query(window.KnowledgeArchiveData.airports[0], 30).length)
app.getState().month = '2026-09'; app.renderContent()
assert.ok(app.getContext().rows.every(m => m.date.startsWith('2026-09')))
app.getState().view = 'relations'; app.renderContent()
const relationsBody = window.document.querySelector('[data-section-body="relations"]')
const statusChart = window.document.querySelector('[data-section-body="status"] [data-chart]')
assert.ok(relationsBody.querySelector('.business-grid > section[aria-label="关系图谱"] [data-chart]'))
assert.ok(relationsBody.querySelector('.business-grid > section[aria-label="关系列表"] tbody'))
assert.ok(relationsBody.querySelector('[data-action="fullscreen"]'))
assert.equal(relationsBody.querySelector('h4'), null)
assert.equal(relationsBody.querySelector('[data-action="rel-mode"]'), null)
for (const category of ['event', 'document', 'media', 'entity']) {
  relationsBody.querySelector(`[data-action="rel-category"][data-value="${category}"]`).click()
  const graph = app.chartOptions.get(relationsBody.querySelector('[data-chart]').id).series[0]
  const list = [...relationsBody.querySelectorAll('tbody tr')]
  const names = new Map(Array.from(graph.data, node => [node.id, node.name]))
  assert.equal(app.getState().relationCategory, category)
  assert.equal(list.length, graph.links.length)
  assert.deepEqual(list.map(row => row.querySelector('td').textContent),
    Array.from(graph.links, edge => names.get(edge.target)))
}
assert.equal(window.document.getElementById(statusChart.id), statusChart)
const reconnaissanceEvent = new window.Event('message')
Object.assign(reconnaissanceEvent, { origin: window.location.origin, source: window.parent, data: { type: 'archive:initialize', payload: {
  record: { id: 'FT-260911', name: '多源融合侦察监视机 11', model: '超级空中国王 200T', source: '实时侦察' },
  ontology: { id: 'elec_object', name: '电子目标' },
  attributes: [['目标编号', '529895'], ['目标型号', '超级空中国王 200T']],
} } })
window.dispatchEvent(reconnaissanceEvent)
assert.equal(window.document.querySelector('[data-name]').textContent, '多源融合侦察监视机 11')
assert.equal(window.document.querySelector('[data-ontology]').textContent, '电子目标')
assert.deepEqual(renderedAttributes(), electronicFields.map((name, index) => [
  name, ['529895', '超级空中国王 200T', '未识别', '未识别', '未评估', '多源融合侦察监视机 11'][index],
]))
const completeReconnaissanceEvent = new window.Event('message')
const completeValues = ['529895', '超级空中国王 200T', '超级空中国王 200T', '侦察机', '中', '多源融合侦察监视机 11']
const completeAttributes = electronicFields.map((name, index) => [name, completeValues[index]])
Object.assign(completeReconnaissanceEvent, { origin: window.location.origin, source: window.parent, data: {
  type: 'archive:initialize',
  payload: { ...reconnaissanceEvent.data.payload, attributes: completeAttributes },
} })
window.dispatchEvent(completeReconnaissanceEvent)
assert.deepEqual(renderedAttributes(), completeAttributes)
const electronicStatusBody = window.document.querySelector('[data-section-body="status"]')
const electronicYear = window.document.querySelector('[data-status-year]')
assert.deepEqual([...electronicStatusBody.querySelectorAll('.ua-panel h4')].map(heading => heading.textContent), ['轨迹点记录'])
assert.equal(electronicStatusBody.querySelector('[data-action="target-status"], [data-chart]'), null)
assert.deepEqual(Object.keys(browserData.targetStatus(app.getState().entity, 2026).samples), ['points'])
assert.ok(electronicStatusBody.querySelector('.query-fields[aria-label="轨迹点记录筛选"]'))
assert.equal(electronicStatusBody.querySelector('#track-filter-count'), null)
const trackRows = () => [...electronicStatusBody.querySelectorAll('tbody tr')].map(row => [...row.children].map(cell => cell.textContent))
const allTrackRows = trackRows()
const allTrackTimes = allTrackRows.map(row => row[0])
assert.deepEqual(allTrackTimes, [...allTrackTimes].sort().reverse())
assert.match(allTrackRows[0][3], /^-?\d+\.\d{4}$/)
function setTrackFilter(statusBody, field, value) {
  const input = statusBody.querySelector(`#track-filter-${field}`)
  Object.defineProperty(input, 'value', { value, writable: true, configurable: true })
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
}
const [lastSampleTime] = allTrackRows[0]
const lastSampleDate = lastSampleTime.slice(0, 10)
setTrackFilter(electronicStatusBody, 'from', lastSampleDate)
setTrackFilter(electronicStatusBody, 'to', lastSampleDate)
assert.deepEqual(trackRows(), [allTrackRows[0]])
assert.match(electronicStatusBody.querySelector('[role="status"]').textContent, /匹配 1 条/)
setTrackFilter(electronicStatusBody, 'from', '2026-12-31')
assert.match(electronicStatusBody.textContent, /开始日期应早于或等于结束日期/)
setTrackFilter(electronicStatusBody, 'to', '')
assert.match(electronicStatusBody.textContent, /没有轨迹点记录/)
electronicStatusBody.querySelector('[data-action="reset-track-filters"]').click()
assert.deepEqual(trackRows(), allTrackRows)
assert.ok([...electronicStatusBody.querySelectorAll('.query-fields input, .query-fields select')].every(input => input.value === ''))
setTrackFilter(electronicStatusBody, 'from', lastSampleDate)
electronicYear.querySelector('option[selected]').removeAttribute('selected')
electronicYear.querySelector('option[value="2024"]').setAttribute('selected', '')
electronicYear.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(electronicStatusBody.querySelector('#track-filter-from').value, '')
assert.equal(electronicStatusBody.querySelector('#track-filter-from').getAttribute('min'), '2024-01-01')
assert.match(electronicStatusBody.querySelector('tbody td').textContent, /^2024-/)
const mediaBody = window.document.querySelector('[data-section-body="media"]')
const filmstrip = window.document.querySelector('.ua-photo img')
const firstPhoto = filmstrip.getAttribute('src')
assert.equal(firstPhoto, 'electronic-media/apron.webp')
assert.equal(mediaBody.querySelectorAll('[data-open-photo]').length, 3)
assert.equal(window.document.querySelector('[data-view="media"] small').textContent, '7')
for (const type of ['video', 'audio']) {
  const tab = mediaBody.querySelector(`[data-action="media-type"][data-value="${type}"]`)
  tab.click()
  assert.equal(tab.getAttribute('aria-pressed'), 'true')
  assert.equal(mediaBody.querySelectorAll(`${type}[controls]`).length, 2)
  assert.equal(filmstrip.getAttribute('src'), firstPhoto)
}
assert.equal(mediaBody.querySelector('video'), null)
mediaBody.querySelector('[data-action="media-type"][data-value="image"]').click()
window.document.querySelector('[data-photo="next"]').click()
assert.equal(filmstrip.getAttribute('src'), mediaBody.querySelector('[data-open-photo="1"] img').getAttribute('src'))
const documentLink = window.document.querySelector('.ua-nav [data-view="documents"]')
assert.equal(documentLink.previousElementSibling.dataset.view, 'media')
const documentCards = [...window.document.querySelectorAll('[data-section-body="documents"] .business-document-card')]
assert.deepEqual(documentCards.map(card => card.dataset.format), ['PDF', 'DOCX', 'XLSX', 'PPTX', 'CSV', 'TXT'])
assert.equal(documentLink.querySelector('small').textContent, String(documentCards.length))
const reconnaissanceRelations = window.document.querySelector('[data-section-body="relations"]')
reconnaissanceRelations.querySelector('[data-action="rel-category"][data-value="document"]').click()
assert.deepEqual([...reconnaissanceRelations.querySelectorAll('tbody tr')].map(row => row.querySelector('td').textContent),
  documentCards.map(card => card.querySelector('h4').textContent))
reconnaissanceRelations.querySelector('[data-action="rel-category"][data-value="event"]').click()
assert.ok(reconnaissanceRelations.querySelector('[aria-label="关系图谱"] [data-chart]'))
assert.ok(reconnaissanceRelations.querySelector('[aria-label="关系列表"] .ua-empty'))
const typeLabel = window.document.querySelector('.ua-sidebar-top [data-ontology]')
const typeIcon = window.document.querySelector('.ua-sidebar-top [data-ontology-icon]')
assert.equal(typeLabel.textContent, '电子目标')
assert.equal(typeIcon.getAttribute('href'), '#archive-type-target')
window.document.querySelector('.ua-nav [data-view="track"]').click()
const gisLayer = window.document.querySelector('.business-profile-map [data-gis-tiles]')
assert.ok(gisLayer)
const motionChart = window.document.querySelector('[aria-labelledby="archive-track-motion"] [data-chart]')
assert.ok(motionChart && motionChart.closest('section').previousElementSibling.querySelector('[data-profile-seek]'))
assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => anchor.textContent), ['航段与任务区', '活动规律'])
assert.deepEqual([...motionChart.closest('section').querySelectorAll('h4')].map(heading => heading.textContent), ['速度与高度变化', '运动特性甘特图'])
const motion = app.chartOptions.get(motionChart.id)
assert.equal(motion.xAxis.type, 'time')
assert.equal(motion.yAxis.length, 2)
assert.deepEqual(Array.from(motion.series, series => [series.name, series.yAxisIndex]), [['速度', 0], ['高度', 1]])
for (const series of motion.series) {
  assert.ok(series.smooth > 0 && series.data.length > 1)
  assert.equal(series.data[0][0], motion.xAxis.min)
  assert.equal(series.data.at(-1)[0], motion.xAxis.max)
  assert.ok(series.data.every(([, value]) => Number.isFinite(value) && value > 0))
}
ssr(motion)
const playback = window.document.querySelector('[data-action="profile-play"]')
const seek = window.document.querySelector('[data-profile-seek]')
const popup = window.document.querySelector('[data-profile-popup]')
assert.match(popup.querySelector('[data-popup-speed]').textContent, /千米\/时/)
assert.match(popup.querySelector('[data-popup-height]').textContent, /米/)
const initialTime = popup.querySelector('[data-popup-time]').textContent
const initialLeft = popup.style.left
seek.value = '901'
seek.dispatchEvent(new window.Event('input', { bubbles: true }))
assert.notEqual(popup.querySelector('[data-popup-time]').textContent, initialTime)
assert.notEqual(popup.style.left, initialLeft)
const gisInstance = [...mounted].find(chart => chart.element.closest('.business-profile-map'))
const firstPosition = gisInstance.option.series[0].data[0]
seek.value = '902'
seek.dispatchEvent(new window.Event('input', { bubbles: true }))
assert.notDeepEqual(gisInstance.option.series[0].data[0], firstPosition, '同一采样间隔内拖动仍更新地图位置')
playback.click()
assert.equal(playback.getAttribute('aria-label'), '暂停航迹')
playFrame(0)
playFrame(2500)
assert.equal(seek.value, '1000')
assert.equal(playback.getAttribute('aria-label'), '播放航迹')
playback.click()
assert.equal(seek.value, '0')
assert.equal(window.document.querySelector('[data-profile-share]'), null)
const featuredTrack = D.context(D.targets[0])
const trackProfile = D.targetProfile(featuredTrack)
const trackAnalysis = D.analyzeTrack(trackProfile)
assert.equal(new Set(trackAnalysis.segments.map(segment => segment.type.id)).size, 4)
assert.ok(trackAnalysis.segments.every(segment => segment.start < segment.end && segment.points[0].time === segment.start && segment.points.at(-1).time === segment.end))
ssr(C.profileTrackTimeline(trackProfile, trackAnalysis))
const segmentLabels = filter => C.profileTrackLayers(trackAnalysis, filter).find(series => series.id === 'track-labels').data
assert.equal(segmentLabels().length, trackAnalysis.segments.length)
assert.deepEqual(Array.from(segmentLabels('acceleration'), label => label.segmentStart), Array.from(trackAnalysis.segments.filter(segment => segment.type.id === 'acceleration'), segment => segment.start))
const taskAreas = window.KnowledgeTaskAreas
const subject = app.getState().entity
const historical = taskAreas.history(subject, browserData)
const recommendations = taskAreas.recommendations(subject, historical)
assert.ok(recommendations.length > 0 && recommendations[0].vertices.length === 4)
assert.equal(taskAreas.recommendations(subject, [{ id: 'straight', points: historical[0].points.map((point, i) => ({ ...point, lon: i * .03, lat: 32 })) }]).length, 0)
const areaChart = app.chartOptions.get(gisInstance.element.id)
const areaSeries = areaChart.series.find(series => series.id === 'profile-area-shapes')
assert.equal(areaSeries.data.length, recommendations.length)
ssr(areaChart)
const areaForm = window.document.querySelector('[data-task-form]')
areaForm.querySelector('[name="name"]').value = '档案测试任务区'
areaForm.querySelector('[name="notes"]').value = '基于演示盘旋轨迹'
areaForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
const savedArea = taskAreas.list()[0]
assert.equal(savedArea.name, '档案测试任务区')
assert.equal(savedArea.category, '盘旋巡航')
assert.equal(savedArea.target.id, subject.id)
assert.equal(savedArea.notes, '基于演示盘旋轨迹')
assert.match(window.document.querySelector('[data-area-state="saved"]').textContent, /档案测试任务区/)
assert.equal(gisInstance.option.series[0].data.length, recommendations.length)
assert.equal(taskAreas.save(recommendations[0], { name: '重复区域', category: '区域观测', notes: '' }).id, savedArea.id)
assert.equal(taskAreas.list().length, 1)
app.openEntity(subject, false)
assert.match(window.document.querySelector('[data-section-body="relations"]').textContent, /档案测试任务区.*关联任务区/)
window.document.querySelector('.ua-nav [data-view="track"]').click()
window.document.querySelector('[data-area-state="saved"] [data-action="select-task-area"]').click()
window.document.querySelector('[data-task-areas] [data-open-id]').click()
assert.equal(app.getState().entity.id, savedArea.id)
assert.match(window.document.querySelector('[data-section-body="relations"]').textContent, /关联电子目标/)
window.document.querySelector('[data-back]').click()
assert.equal(app.getState().entity.id, subject.id)
window.document.querySelector('.ua-nav [data-view="track"]').click()
const relatedTab = window.document.querySelector('[data-action="task-area-tab"][data-value="related"]')
assert.ok(relatedTab)
assert.equal(Number(window.document.querySelector('[data-related-count]').textContent), 1)
relatedTab.click()
assert.equal(relatedTab.getAttribute('aria-selected'), 'true')
assert.match(window.document.querySelector('[data-related-task-areas]').textContent, /档案测试任务区/)
window.document.querySelector('[data-action="task-area-tab"][data-value="discover"]').click()
assert.ok(window.document.querySelector('[data-area-state="saved"]'))
window.document.querySelector('.ua-nav [data-view="attributes"]').click()
assert.equal(frames.size, 0)
const radarMessage = new window.Event('message')
Object.assign(radarMessage, { origin: window.location.origin, source: window.parent, data: {
  type: 'archive:initialize',
  payload: { record: { id: 'radar_object-0001', name: '雷达目标 · 001' }, ontology: { id: 'radar_object', name: '雷达目标' } },
} })
window.dispatchEvent(radarMessage)
assert.equal(typeLabel.textContent, '雷达目标')
assert.equal(typeIcon.getAttribute('href'), '#archive-type-target')
assert.equal(renderedAttributes()[0][1], '200001')
const radarStatus = window.document.querySelector('[data-section-body="status"]')
assert.equal(radarStatus.querySelector('[data-chart]'), null)
assert.deepEqual([...radarStatus.querySelectorAll('[data-action="target-status"]')].map(tab => tab.textContent), ['轨迹点', '工作频率', '工作模式'])
for (const tab of ['frequency', 'mode']) {
  radarStatus.querySelector(`[data-action="target-status"][data-value="${tab}"]`).click()
  assert.ok(radarStatus.querySelector('tbody tr'))
  const dateInput = radarStatus.querySelector('#track-filter-from')
  dateInput.value = '2026-12-01'
  dateInput.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(radarStatus.querySelector('tbody tr'), null)
  radarStatus.querySelector('[data-action="reset-track-filters"]').click()
  assert.ok(radarStatus.querySelector('tbody tr'))
}
assert.ok(window.document.querySelector('[aria-label="关系图谱"] [data-chart]'))
assert.ok(window.document.querySelector('[aria-label="关系列表"] tbody'))
assert.equal(window.document.querySelector('[data-view="media"] small').textContent, '7')
const radarPhotos = [...window.document.querySelectorAll('[data-open-photo] img')]
assert.equal(radarPhotos.length, 3)
assert.ok(radarPhotos.every(image => image.getAttribute('src').startsWith('radar-media/airborne-radar-')))
assert.equal(filmstrip.getAttribute('src'), radarPhotos[0].getAttribute('src'))
window.document.querySelector('[data-photo="next"]').click()
assert.equal(filmstrip.getAttribute('src'), radarPhotos[1].getAttribute('src'))
assert.equal(window.document.querySelector('[data-view="documents"] small').textContent, '6')
assert.equal(window.document.querySelector('.business-document-card h4').textContent, '雷达目标档案摘要')
const radarEvent = window.document.querySelector('[data-section-body="events"] [data-mission]')
assert.equal(D.observation(radarEvent.dataset.mission).targetId, 'radar_object-0001')
window.document.querySelector('.ua-nav [data-view="radar-modes"]').click()
const radarProfile = window.document.querySelector('.radar-pro-root')
assert.ok(radarProfile)
assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => anchor.textContent), ['GIS 定位回放', '工作模式与参数', '截获设备'])
assertArchiveHeadings()
assert.equal(scrolledHeading.id, 'archive-radar-modes')
assert.match(window.document.querySelector('.radar-pro-head').textContent, /R-DEMO-01.*样例 A.*2026-12-10 09:40/s)
const radarCharts = [...radarProfile.querySelectorAll('[data-chart]')]
assert.equal(radarCharts.length, 2)
for (const node of radarCharts) ssr(app.chartOptions.get(node.id))
const radarMap = radarProfile.querySelector('[data-radar-map-stage] [data-chart]')
const radarMapInstance = [...mounted].find(chart => chart.element === radarMap)
const radarPopup = radarProfile.querySelector('[data-radar-popup]')
const radarSeek = radarProfile.querySelector('[data-radar-seek]')
const radarClock = radarProfile.querySelector('[data-radar-clock]')
const radarModeSelect = radarProfile.querySelector('[data-radar-mode]')
assert.equal(radarSeek.value, '1200')
assert.equal(radarClock.textContent, '09:40:00')
assert.equal(radarPopup.hidden, false)
assert.equal(radarPopup.querySelector('[data-radar-popup-mode]').textContent, 'M-02')
assert.equal(radarModeSelect.value, 'M-02')
assert.equal(radarProfile.querySelectorAll('[data-radar-locations] tbody tr').length, 5)
assert.equal(radarProfile.querySelector('[data-radar-locations] tbody tr.is-current td:nth-child(2)').textContent, '09:40:00')
const radarStartArrow = radarMapInstance.option.series.find(series => series.id === 'radar-pro-arrow').data[0].value
radarSeek.value = '450'
radarSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
assert.equal(radarClock.textContent, '09:27:30 · 模拟回放')
assert.equal(radarPopup.hidden, true)
assert.notDeepEqual(radarMapInstance.option.series.find(series => series.id === 'radar-pro-arrow').data[0].value, radarStartArrow)
radarProfile.querySelector('[data-radar-locations] [data-action="radar-point"][data-value="0"]').click()
assert.equal(radarSeek.value, '0')
assert.equal(radarClock.textContent, '09:20:00')
assert.equal(radarPopup.hidden, false)
assert.equal(radarPopup.querySelector('[data-radar-popup-mode]').textContent, 'M-01')
assert.equal(radarModeSelect.value, 'M-01')
assert.match(radarProfile.querySelector('[data-radar-param-source]').textContent, /original_radar_mode/)
assert.equal(radarProfile.querySelector('[data-radar-param-table] tr.is-current td').textContent, '09:20:00')
assert.deepEqual([...radarProfile.querySelectorAll('[data-radar-param-table] th')].map(th => th.textContent), ['观测时间', 'RF（MHz） 最小值', 'RF（MHz） 最大值'])
assert.deepEqual([...radarProfile.querySelectorAll('[data-radar-param-table] tr.is-current td')].map(td => td.textContent), ['09:20:00', '9100', '9130'])
radarMapInstance.emit('click', { data: { radarPointIndex: 2 } })
assert.equal(radarSeek.value, '600')
assert.equal(radarClock.textContent, '09:30:00')
assert.equal(radarPopup.querySelector('[data-radar-popup-mode]').textContent, '未确认')
assert.equal(radarProfile.querySelector('[data-radar-param-notice]').hidden, false)
assert.equal(radarProfile.querySelector('[data-radar-param-table] tr.is-current'), null)
radarModeSelect.querySelector('option[selected]')?.removeAttribute('selected')
radarModeSelect.querySelector('option[value="M-02"]').setAttribute('selected', '')
radarModeSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(radarProfile.querySelector('[data-radar-follow-pill]').textContent, '已手动锁定模式')
assert.equal(radarProfile.querySelector('[data-radar-follow-btn]').hidden, false)
assert.equal(radarProfile.querySelectorAll('[data-radar-param-table] tbody tr').length, 2)
for (const [kind, unit, expectedMin, expectedMax] of [['PRI', 'μs', '140', '155'], ['PW', 'μs', '1.4', '1.7'], ['RF', 'MHz', '9200', '9235']]) {
  const kindBtn = radarProfile.querySelector(`[data-action="radar-param-kind"][data-value="${kind}"]`)
  kindBtn.click()
  assert.equal(kindBtn.getAttribute('aria-pressed'), 'true')
  assert.match(radarProfile.querySelector('[data-radar-param-source]').textContent, /original_radar_mode/)
  assert.deepEqual([...radarProfile.querySelectorAll('[data-radar-param-table] th')].map(th => th.textContent), ['观测时间', `${kind}（${unit}） 最小值`, `${kind}（${unit}） 最大值`])
  assert.deepEqual([...radarProfile.querySelectorAll('[data-radar-param-table] tbody tr:first-child td')].map(td => td.textContent), ['09:35:00', expectedMin, expectedMax])
  ssr(app.chartOptions.get(radarCharts[1].id))
}
radarProfile.querySelector('[data-radar-follow-btn]').click()
assert.equal(radarProfile.querySelector('[data-radar-follow-pill]').textContent, '跟随回放联动')
const radarLayerCheckbox = radarProfile.querySelector('[data-radar-layer]')
const deviceMarkersBefore = radarMapInstance.option.series.find(series => series.id === 'radar-pro-devices').data
assert.deepEqual(Array.from(deviceMarkersBefore, item => item.deviceId), ['1', '2'])
radarLayerCheckbox.checked = false
radarLayerCheckbox.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(radarMapInstance.option.series.find(series => series.id === 'radar-pro-devices').data.length, 0)
radarLayerCheckbox.checked = true
radarLayerCheckbox.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(radarMapInstance.option.series.find(series => series.id === 'radar-pro-devices').data.length, 2)
assert.match(radarProfile.querySelector('#archive-radar-devices').closest('section').textContent, /original_radar_interceptequip/)
assert.equal(radarProfile.querySelector('[data-radar-device-target]').textContent, 'R-DEMO-01')
const deviceSelect = radarProfile.querySelector('[data-radar-device-code]')
assert.deepEqual([...deviceSelect.querySelectorAll('option')].map(opt => opt.value), ['1', '2'])
assert.equal(radarProfile.querySelector('[data-radar-device-status]').textContent, '共 52 条 · 第 1 / 2 页')
assert.equal(radarProfile.querySelectorAll('[data-radar-device-rows] tr').length, 50)
assert.equal(radarProfile.querySelector('[data-action="radar-device-prev"]').disabled, true)
assert.equal(radarProfile.querySelector('[data-action="radar-device-next"]').disabled, false)
radarProfile.querySelector('[data-action="radar-device-next"]').click()
assert.equal(radarProfile.querySelector('[data-radar-device-status]').textContent, '共 52 条 · 第 2 / 2 页')
assert.equal(radarProfile.querySelectorAll('[data-radar-device-rows] tr').length, 2)
assert.equal(radarProfile.querySelector('[data-action="radar-device-next"]').disabled, true)
assert.equal(radarMapInstance.option.series.find(series => series.id === 'radar-pro-devices').data.length, 2)
deviceSelect.querySelector('option[selected]')?.removeAttribute('selected')
deviceSelect.querySelector('option[value="2"]').setAttribute('selected', '')
deviceSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(radarProfile.querySelector('[data-radar-device-status]').textContent, '共 2 条 · 第 1 / 1 页')
assert.equal(radarProfile.querySelectorAll('[data-radar-device-rows] tr').length, 2)
assert.equal(radarProfile.querySelector('[data-radar-device-rows] tr:last-child td:last-child').textContent, '—')
const pageSizeSelect = radarProfile.querySelector('[data-radar-device-pagesize]')
deviceSelect.querySelector('option[selected]')?.removeAttribute('selected')
deviceSelect.querySelector('option[value="1"]').setAttribute('selected', '')
deviceSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
pageSizeSelect.querySelector('option[selected]')?.removeAttribute('selected')
pageSizeSelect.querySelector('option[value="10"]').setAttribute('selected', '')
pageSizeSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(radarProfile.querySelector('[data-radar-device-status]').textContent, '共 52 条 · 第 1 / 6 页')
assert.equal(radarProfile.querySelectorAll('[data-radar-device-rows] tr').length, 10)
assert.equal(radarProfile.querySelector('[data-radar-device-rows] tr:nth-child(2) td:last-child').textContent, '—')
ssr(app.chartOptions.get(radarMap.id))
radarProfile.querySelector('[data-action="radar-point"][data-value="4"]').click()
radarProfile.querySelector('[data-action="radar-play"]').click()
assert.equal(radarSeek.value, '0')
playFrame(0)
playFrame(7000)
assert.equal(radarSeek.value, '1200')
assert.equal(frames.size, 0)
const communicationMessage = new window.Event('message')
Object.assign(communicationMessage, { origin: window.location.origin, source: window.parent, data: {
  type: 'archive:initialize',
  payload: { record: { id: 'comm_object-0001', name: '通信目标 · 001' }, ontology: { id: 'comm_object', name: '通信目标' }, attributes: [['状态模型', '旧版演示字段']] },
} })
window.dispatchEvent(communicationMessage)
assert.equal(typeLabel.textContent, '通信目标')
assert.deepEqual(renderedAttributes().map(([label]) => label), ['目标编号', '通信目标型号', '武器平台型号', '平台类型', '敌我属性', '技术体制', '显示名称'])
assert.equal(renderedAttributes()[0][1], '300001')
assert.ok(renderedAttributes().every(([, value]) => value))
assert.equal(window.document.querySelector('[data-view="attributes"] small').textContent, '7')
const commMedia = window.document.querySelector('[data-section-body="media"]')
const imageSources = [...commMedia.querySelectorAll('[data-open-photo] img')].map(image => image.getAttribute('src'))
assert.equal(imageSources.length, 2)
assert.equal(filmstrip.getAttribute('src'), imageSources[0])
assert.equal(window.document.querySelector('[data-view="media"] small').textContent, '6')
for (const type of ['video', 'audio']) {
  commMedia.querySelector(`[data-action="media-type"][data-value="${type}"]`).click()
  const players = [...commMedia.querySelectorAll(`${type}[controls]`)]
  assert.equal(players.length, 2)
  for (const player of players) {
    const src = player.getAttribute('src')
    assert.ok(src.startsWith('communication-media/'))
    assert.ok(fs.statSync(`public/knowledge/${src}`).size > 0)
  }
}
assert.deepEqual([...window.document.querySelectorAll('[data-section-body="documents"] .business-document-card')].map(card => card.dataset.format), ['PDF', 'DOCX', 'XLSX', 'PPTX', 'CSV', 'TXT'])
assert.equal(window.document.querySelector('[data-view="documents"] small').textContent, '6')
const commRelations = window.document.querySelector('[data-section-body="relations"]')
const commRelationChart = () => app.chartOptions.get(commRelations.querySelector('[data-chart]').id)
assert.deepEqual([...commRelations.querySelectorAll('tbody tr td:nth-child(2)')].map(cell => cell.textContent), ['搭载平台', '使用设备', '接入网络', '通联对端'])
assert.match(commRelations.querySelector('tbody').textContent, /固定翼飞机.*机载电台.*空地演示通信网/)
assert.equal(window.document.querySelector('[data-view="relations"] small').textContent, '4')
for (const [category, count] of [['entity', 4], ['document', 6], ['media', 6]]) {
  commRelations.querySelector(`[data-action="rel-category"][data-value="${category}"]`).click()
  assert.equal(commRelations.querySelectorAll('tbody tr').length, count)
  const option = commRelationChart()
  assert.equal(option.series[0].links.length, count)
  ssr(option)
}
const communicationStatus = window.document.querySelector('[data-section-body="status"]')
assert.equal(communicationStatus.querySelector('[data-chart]'), null)
assert.deepEqual([...communicationStatus.querySelectorAll('[data-action="target-status"]')].map(tab => tab.textContent), ['轨迹点', '工作频率'])
assert.equal(communicationStatus.querySelector('.business-status-basis h4').textContent, '轨迹点记录')
assert.ok(communicationStatus.querySelector('.query-fields[aria-label="轨迹点记录筛选"]'))
assert.match(communicationStatus.querySelector('tbody td:last-child').textContent, /^-?\d+\.\d{4}$/)
const commSubject = app.getState().entity
const commHistory = taskAreas.history(commSubject, browserData)
const communicationProfile = commHistory.at(-1)
assert.match(communicationStatus.querySelector('tbody tr').textContent, new RegExp(D.stamp(communicationProfile.end)))
const communicationDate = D.iso(communicationProfile.end)
const commPointCount = communicationStatus.querySelectorAll('tbody tr').length
assert.ok(commPointCount > 1)
setTrackFilter(communicationStatus, 'from', communicationDate)
setTrackFilter(communicationStatus, 'to', communicationDate)
assert.equal(communicationStatus.querySelectorAll('tbody tr').length, 1)
assert.equal(communicationStatus.querySelector('tbody td').textContent, D.stamp(communicationProfile.end))
communicationStatus.querySelector('[data-value="frequency"]').click()
assert.equal(communicationStatus.querySelector('.business-status-basis h4').textContent, '工作频率记录')
assert.ok(communicationStatus.querySelector('.query-fields[aria-label="工作频率记录筛选"]'))
assert.equal(communicationStatus.querySelector('#track-filter-from').value, communicationDate)
assert.equal(communicationStatus.querySelectorAll('tbody tr').length, 1)
assert.equal(communicationStatus.querySelector('tbody td:last-child').textContent, `${communicationProfile.frequency[0].value.toFixed(3)} 兆赫兹`)
communicationStatus.querySelector('[data-action="reset-track-filters"]').click()
assert.equal(communicationStatus.querySelectorAll('tbody tr').length, commPointCount)
setTrackFilter(communicationStatus, 'from', '2026-12-31')
assert.match(communicationStatus.textContent, /没有工作频率记录/)
const communicationYear = window.document.querySelector('[data-status-year]')
communicationYear.querySelector('option[selected]').removeAttribute('selected')
communicationYear.querySelector('option[value="2024"]').setAttribute('selected', '')
communicationYear.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(communicationStatus.querySelector('#track-filter-from').value, '')
assert.match(communicationStatus.querySelector('tbody td').textContent, /^2024-/)
assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => anchor.textContent), ['位置与截获时间', '目标上报', '关联信号'])
window.document.querySelector('.ua-nav [data-view="comm-track"]').click()
assert.equal(scrolledHeading.id, 'archive-comm-track')
assert.equal(scrollBehavior, 'smooth')
assertArchiveHeadings()
const commProfile = window.document.querySelector('.comm-pro-root')
assert.ok(commProfile)
assert.match(window.document.querySelector('.comm-pro-head').textContent, /1001.*301.*原始码 12.*2026-12-10 09:40:00/s)
const commCharts = [...commProfile.querySelectorAll('[data-chart]')]
assert.equal(commCharts.length, 2)
for (const node of commCharts) ssr(app.chartOptions.get(node.id))
const commMap = commProfile.querySelector('[data-comm-map-stage] [data-chart]')
const commMapInstance = [...mounted].find(instance => instance.element === commMap)
const commTimeline = commProfile.querySelector('[data-comm-timeline-stage] [data-chart]')
const commSeek = commProfile.querySelector('[data-comm-seek]')
const commClock = commProfile.querySelector('[data-comm-clock]')
const commPopup = commProfile.querySelector('[data-comm-popup]')
assert.equal(commSeek.value, '1200')
assert.equal(commClock.textContent, '09:40:00')
assert.equal(commPopup.hidden, false)
assert.equal(commPopup.querySelector('[data-comm-popup-spectrum]').textContent, '原始码 6')
assert.equal(commPopup.querySelector('[data-comm-popup-system]').textContent, '原始码 4')
assert.equal(commPopup.querySelector('[data-comm-popup-network]').textContent, '2001')
assert.equal(commPopup.querySelector('[data-comm-popup-threat]').textContent, '原始码 2')
assert.equal(commPopup.querySelector('[data-comm-popup-coord]').textContent, '114.1700° E，30.5850° N')
assert.match(commProfile.querySelector('[data-comm-hud-signals]').textContent, /5004/)
assert.equal(commProfile.querySelectorAll('[data-comm-reports-table] tbody tr').length, 5)
assert.equal(commProfile.querySelector('[data-comm-reports-table] tbody tr.is-current td').textContent, '2026-12-10 09:40:00')
assert.equal(commProfile.querySelectorAll('[data-comm-signals-table] tbody tr').length, 4)
assert.deepEqual([...commProfile.querySelectorAll('[data-comm-signals-table] tbody tr.is-active')].map(r => r.dataset.commSignalRow), ['5004'])
assert.equal(commProfile.querySelectorAll('[data-comm-param-tabs] button').length, 7)
assert.match(commProfile.querySelector('[data-comm-param-source]').textContent, /original_comm_signal_dpparams/)
assert.match(commProfile.textContent, /original_comm_target/)
const commStartArrow = commMapInstance.option.series.find(series => series.id === 'comm-pro-arrow').data[0].value
commSeek.value = '300'
commSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
assert.equal(commClock.textContent, '09:25:00')
assert.equal(commPopup.hidden, false)
assert.match(commProfile.querySelector('[data-comm-hud-signals]').textContent, /5001、5002/)
assert.deepEqual([...commProfile.querySelectorAll('[data-comm-signals-table] tbody tr.is-active')].map(r => r.dataset.commSignalRow), ['5001', '5002'])
assert.equal(commProfile.querySelector('[data-comm-param-table] tbody tr.is-active td').textContent, '09:25:00')
assert.match(commProfile.querySelector('[data-comm-param-status]').textContent, /09:25:00 回放 · 最近参数观测 09:25:00/)
assert.notDeepEqual(commMapInstance.option.series.find(series => series.id === 'comm-pro-arrow').data[0].value, commStartArrow)
for (const key of ['iffparams', 'link16params', 'tacanparams', 'tpparams', 'tpparams_info', 'ttnt', 'dpparams']) {
  commProfile.querySelector(`[data-action="comm-param-kind"][data-value="${key}"]`).click()
  assert.equal(commProfile.querySelector(`[data-action="comm-param-kind"][data-value="${key}"]`).getAttribute('aria-pressed'), 'true')
  assert.match(commProfile.querySelector('[data-comm-param-source]').textContent, new RegExp(`original_comm_signal_${key}`))
  assert.equal(commProfile.querySelectorAll('[data-comm-param-table] tbody tr').length, 3)
}
commSeek.value = '450'
commSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
assert.equal(commClock.textContent, '09:27:30 · 模拟回放')
assert.equal(commPopup.hidden, true)
assert.deepEqual([...commProfile.querySelectorAll('[data-comm-signals-table] tbody tr.is-active')].map(r => r.dataset.commSignalRow), ['5002'])
commProfile.querySelector('[data-comm-signals-table] [data-action="comm-open-signal"][data-value="5002"]').click()
assert.match(commProfile.querySelector('[data-comm-signal-detail-title]').textContent, /信号 5002/)
assert.match(commProfile.querySelector('[data-comm-param-source]').textContent, /original_comm_signal_tpparams/)
assert.equal(commProfile.querySelector('[data-comm-param-table] tbody tr.is-active td').textContent, '09:27:00')
commProfile.querySelector('[data-action="comm-param-kind"][data-value="dpparams"]').click()
assert.match(commProfile.querySelector('[data-comm-param-status]').textContent, /当前信号在此表暂无模拟参数记录/)
commProfile.querySelector('[data-comm-reports-table] [data-action="comm-point"][data-value="0"]').click()
assert.equal(commSeek.value, '0')
assert.equal(commPopup.querySelector('[data-comm-popup-system]').textContent, '原始码 3')
assert.equal(commPopup.querySelector('[data-comm-popup-network]').textContent, '2000')
assert.equal(commPopup.querySelector('[data-comm-popup-threat]').textContent, '原始码 1')
ssr(app.chartOptions.get(commMap.id))
ssr(app.chartOptions.get(commTimeline.id))
commProfile.querySelector('[data-action="comm-point"][data-value="4"]').click()
commProfile.querySelector('[data-action="comm-play"]').click()
assert.equal(commSeek.value, '0')
playFrame(0)
playFrame(7000)
assert.equal(commSeek.value, '1200')
assert.equal(frames.size, 0)
window.document.querySelector('.ua-nav [data-view="comm-signals"]').click()
assert.equal(scrolledHeading.id, 'archive-comm-signals')
const fused = browserData.fusedTargets[0]
const fusedMessage = new window.Event('message')
Object.assign(fusedMessage, { origin: window.location.origin, source: window.parent, data: {
  type: 'archive:initialize',
  payload: { record: { id: fused.id, name: fused.name }, ontology: { id: fused.type, name: '融合电子目标' } },
} })
window.dispatchEvent(fusedMessage)
assert.equal(app.getState().entity.id, fused.id)
assert.deepEqual(renderedAttributes().map(([label]) => label), ['目标编号', '目标型号', '目标类型', '威胁等级', '显示名称', '国家/地区', '军民属性', '敌我属性'])
assert.ok(renderedAttributes().every(([, value]) => value))
const fusedStatus = window.document.querySelector('[data-section-body="status"]')
assert.deepEqual([...fusedStatus.querySelectorAll('[data-action="target-status"]')].map(button => button.textContent), ['轨迹', '雷达频率', '雷达工作模式', '通信频率'])
const dialogPrototype = Object.getPrototypeOf(window.document.createElement('dialog'))
dialogPrototype.showModal = function () { this.setAttribute('open', '') }
dialogPrototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new window.Event('close')) }
const filterTrigger = () => fusedStatus.querySelector('[data-action="record-filter"]')
const openFilter = () => {
  filterTrigger().click()
  const filter = window.document.querySelector('.knowledge-filter-dialog[open]')
  assert.ok(filter)
  return filter
}
const filterField = (dialog, path, name, value) => {
  const input = dialog.querySelector(`[data-filter-path="${path}"] [data-filter-input="${name}"]`)
  if (input.localName === 'select') {
    input.querySelector('option[selected]')?.removeAttribute('selected')
    input.querySelector(`option[value="${value}"]`).setAttribute('selected', '')
  } else input.value = value
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
}
const applyFilter = dialog => dialog.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
const allFusedRows = fusedStatus.querySelectorAll('tbody tr').length
assert.ok(filterTrigger().querySelector('use[href="#archive-type-filter"]'))
const filter = openFilter()
filterField(filter, '0', 'field', 'column-2')
applyFilter(filter)
assert.match(filter.querySelector('[role="alert"]').textContent, /请选择|选择字段/)
filterField(filter, '0', 'operator', 'gte')
filterField(filter, '0', 'value', '50')
filter.querySelector('[data-filter-action="group"]').click()
filterField(filter, '1', 'logic', 'or')
filterField(filter, '1.0', 'field', 'column-0')
filterField(filter, '1.0', 'operator', 'eq')
const [latestFusedTime] = browserData.targetStatus(fused, 2026).samples.points.at(-1)
filterField(filter, '1.0', 'value', D.stamp(latestFusedTime).replace(' ', 'T'))
filter.querySelector('[data-filter-path="1"] [data-filter-action="condition"]').click()
filterField(filter, '1.1', 'field', 'column-2')
filterField(filter, '1.1', 'operator', 'gt')
filterField(filter, '1.1', 'value', '100')
applyFilter(filter)
assert.equal(filter.isConnected, false)
assert.equal(filterTrigger().dataset.filterActive, 'true')
assert.equal(fusedStatus.querySelectorAll('tbody tr').length, 1)
fusedStatus.querySelector('[data-action="target-status"][data-value="frequency"]').click()
assert.equal(filterTrigger().dataset.filterActive, 'false')
assert.ok(fusedStatus.querySelectorAll('tbody tr').length > 1)
fusedStatus.querySelector('[data-action="target-status"][data-value="points"]').click()
assert.equal(filterTrigger().dataset.filterActive, 'true')
assert.equal(fusedStatus.querySelectorAll('tbody tr').length, 1)
const cancelFilter = openFilter()
assert.equal(cancelFilter.querySelector('[data-filter-path="1"] [data-filter-input="logic"]').value, 'or')
cancelFilter.querySelector('[data-filter-action="clear"]').click()
cancelFilter.querySelector('footer [data-filter-action="cancel"]').click()
assert.equal(fusedStatus.querySelectorAll('tbody tr').length, 1)
const clearFilter = openFilter()
clearFilter.querySelector('[data-filter-action="clear"]').click()
applyFilter(clearFilter)
assert.equal(filterTrigger().dataset.filterActive, 'false')
assert.equal(fusedStatus.querySelectorAll('tbody tr').length, allFusedRows)
for (const key of ['frequency', 'mode', 'communication']) {
  fusedStatus.querySelector(`[data-action="target-status"][data-value="${key}"]`).click()
  assert.ok(fusedStatus.querySelector('tbody tr'))
}
setTrackFilter(fusedStatus, 'from', '2026-12-31')
assert.match(fusedStatus.textContent, /没有通信频率记录/)
fusedStatus.querySelector('[data-action="reset-track-filters"]').click()
assert.ok(fusedStatus.querySelector('tbody tr'))
const fusedMedia = window.document.querySelector('[data-section-body="media"]')
assert.equal(fusedMedia.querySelectorAll('[data-media-gallery] img').length, 4)
for (const tag of ['video', 'audio']) {
  fusedMedia.querySelector(`[data-action="media-type"][data-value="${tag}"]`).click()
  assert.equal(fusedMedia.querySelectorAll(`[data-media-gallery] ${tag}`).length, 2)
}
assert.equal(window.document.querySelectorAll('.ua-nav-professional .ua-nav-sublabel').length, 0)
assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => anchor.textContent), ['航迹与任务区', '起降机场', '活动统计', '融合来源'])
window.document.querySelector('.ua-nav [data-view="fused-track"]').click()
assert.equal(scrolledHeading.id, 'archive-fused-track')
assert.equal(scrollBehavior, 'smooth')
assertArchiveHeadings()
const fusedRoot = window.document.querySelector('.fused-pro-root')
assert.ok(fusedRoot)
assert.equal(window.document.querySelectorAll('.fused-pro-source-chip').length, 4)
assert.equal(window.document.querySelectorAll('.fused-pro-source-chip.is-present').length, 4)
assert.deepEqual([...window.document.querySelectorAll('[data-action="task-area-tab"]')].map(btn => btn.dataset.value), ['discover', 'related', 'features'])
const fusedHistory = taskAreas.history(fused, browserData)
const switchFusedTrack = id => {
  const select = window.document.querySelector('[data-fused-track]')
  select.querySelector('option[selected]').removeAttribute('selected')
  select.querySelector(`option[value="${id}"]`).setAttribute('selected', '')
  select.dispatchEvent(new window.Event('change', { bubbles: true }))
}
assert.equal(window.document.querySelectorAll('[data-fused-track] option').length, fusedHistory.length)
switchFusedTrack(fusedHistory[0].id)
const pastObservation = browserData.observation(fusedHistory[0].id)
assert.deepEqual([...window.document.querySelectorAll('.fused-pro-airports [data-open-id]')].map(button => button.dataset.openId), [pastObservation.origin, pastObservation.destination])
switchFusedTrack(fusedHistory.at(-1).id)
const fusedMap = window.document.querySelector('[data-fused-map-stage] [data-chart]')
const fusedOption = app.chartOptions.get(fusedMap.id)
const fusedInstance = [...mounted].find(instance => instance.element === fusedMap)
const fusedLegs = fusedOption.series.find(series => series.id === 'fused-flight-legs').data
assert.deepEqual(Array.from(fusedLegs, item => item.name), ['出航航线', '任务航线', '返航航线'])
assert.ok(window.document.querySelector('.fused-pro-motion-card [data-chart]'))
for (const node of window.document.querySelectorAll('.fused-pro-root [data-chart]')) ssr(app.chartOptions.get(node.id))
const missionFilter = window.document.querySelector('[data-action="fused-leg-filter"][data-value="mission"]')
missionFilter.click()
assert.equal(fusedInstance.option.series.find(series => series.id === 'fused-flight-legs').data.length, 1)
assert.equal(missionFilter.getAttribute('aria-pressed'), 'true')
missionFilter.click()
assert.equal(fusedInstance.option.series.find(series => series.id === 'fused-flight-legs').data.length, 3)
window.document.querySelector('[data-action="task-area-tab"][data-value="features"]').click()
assert.deepEqual([...window.document.querySelectorAll('[data-action="fused-behavior-filter"]')].map(btn => btn.dataset.value), ['loiter', 'acceleration', 'deceleration', 'climb', 'dive', 'turn'])
window.document.querySelector('[data-action="fused-behavior-filter"][data-value="loiter"]').click()
assert.ok(fusedInstance.option.series.find(series => series.id === 'fused-behavior-highlight').data.length >= 1)
window.document.querySelector('[data-action="fused-behavior-filter"][data-value=""]').click()
assert.equal(fusedInstance.option.series.find(series => series.id === 'fused-behavior-highlight').data.length, 0)
window.document.querySelector('[data-action="task-area-tab"][data-value="discover"]').click()
const fusedSeek = window.document.querySelector('[data-fused-seek]')
const fusedPopup = window.document.querySelector('[data-fused-popup]')
const initialFusedClock = window.document.querySelector('[data-fused-clock]').textContent
const initialFusedArrow = fusedInstance.option.series.find(series => series.id === 'fused-arrow').data[0].value
fusedSeek.value = '910'
fusedSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
assert.notEqual(window.document.querySelector('[data-fused-clock]').textContent, initialFusedClock)
assert.notDeepEqual(fusedInstance.option.series.find(series => series.id === 'fused-arrow').data[0].value, initialFusedArrow)
assert.match(fusedPopup.textContent, /速度.*高度.*经纬度/s)
assert.doesNotMatch(fusedPopup.textContent, /雷达模式|同时段通信|ADS-B/)
assert.equal(window.document.querySelectorAll('[data-fused-activity-body] [data-chart]').length, 4)
assert.match(window.document.querySelector('[data-fused-activity-body]').textContent, /每日活动时长趋势/)
assert.doesNotMatch(window.document.querySelector('[data-fused-activity-body]').textContent, /活动强度趋势/)
window.document.querySelector('[data-action="fused-activity-days"][data-value="7"]').click()
assert.match(window.document.querySelector('[data-fused-airports-meta]').textContent, /近7天/)
for (const node of window.document.querySelectorAll('[data-fused-activity-body] [data-chart], [data-fused-airports-body] [data-chart]')) ssr(app.chartOptions.get(node.id))
window.document.querySelector('[data-action="fused-activity-days"][data-value="30"]').click()
assert.equal(window.document.querySelector('#archive-fused-radar'), null)
assert.equal(window.document.querySelector('#archive-fused-comm'), null)
const sourcesSection = window.document.querySelector('#archive-fused-sources').closest('section')
assert.equal(sourcesSection.querySelectorAll('.fused-pro-source-card.is-present').length, 4)
assert.equal(sourcesSection.querySelectorAll('.fused-pro-source-card [data-open-id]').length, 4)
assert.match(sourcesSection.textContent, /original_radar_mode.*original_comm_target/s)
const areaMarker = fusedOption.series.find(series => series.id === 'profile-area-pins').data[0]
fusedInstance.emit('click', { data: areaMarker })
const fusedForm = window.document.querySelector('[data-task-form]')
assert.equal(window.document.querySelector('[data-action="select-task-area"][aria-pressed="true"]').dataset.value, areaMarker.taskAreaId)
fusedForm.querySelector('[name="name"]').value = '融合演示任务区'
fusedForm.querySelector('option[selected]').removeAttribute('selected')
fusedForm.querySelector('option[value="区域观测"]').setAttribute('selected', '')
fusedForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
const savedFusedArea = taskAreas.list().find(area => area.target.id === fused.id)
assert.equal(savedFusedArea.category, '区域观测')
assert.ok(savedFusedArea.evidence.every(item => browserData.observation(item.id)?.targetId === fused.id))
app.openEntity(fused, false)
assert.match(window.document.querySelector('[data-section-body="relations"]').textContent, /融合演示任务区.*关联任务区/)
window.document.querySelector('.ua-nav [data-view="fused-airports"]').click()
assert.equal(scrolledHeading.id, 'archive-fused-airports')
assertArchiveHeadings()
assert.equal(window.document.querySelectorAll('.fused-pro-airports [data-open-id]').length, 2)
assert.match(window.document.querySelector('[data-area-state="saved"]').textContent, /融合演示任务区/)
const fusedAirport = fusedOption.series.find(series => series.id === 'fused-airports').data[0]
const currentFusedMap = window.document.querySelector('[data-fused-map-stage] [data-chart]')
const currentFusedInstance = [...mounted].find(instance => instance.element === currentFusedMap)
currentFusedInstance.emit('click', { data: fusedAirport })
assert.equal(app.getState().entity.id, fusedAirport.entityId)
window.document.querySelector('[data-back]').click()
assert.equal(app.getState().entity.id, fused.id)
window.document.querySelector('[data-area-state="saved"] [data-action="select-task-area"]').click()
window.document.querySelector('[data-task-areas] [data-open-id]').click()
assert.equal(app.getState().entity.id, savedFusedArea.id)
assert.ok(renderedAttributes().some(([label]) => label === '关联融合电子目标'))
window.document.querySelector(`[data-section-body="relations"] [data-open-id="${fused.id}"]`).click()
assert.equal(app.getState().entity.id, fused.id)
const partialFused = browserData.fusedTargets[2]
app.openEntity(partialFused, false)
assert.equal(window.document.querySelectorAll('.ua-nav-professional .ua-nav-sublabel').length, 0)
assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => anchor.textContent), ['航迹与任务区', '起降机场', '活动统计', '融合来源'])
window.document.querySelector('.ua-nav [data-view="fused-sources"]').click()
assert.equal(scrolledHeading.id, 'archive-fused-sources')
assertArchiveHeadings()
assert.equal(window.document.querySelectorAll('.fused-pro-source-chip.is-present').length, 2)
assert.equal(window.document.querySelectorAll('.fused-pro-source-chip.is-absent').length, 2)
assert.equal(window.document.querySelectorAll('.fused-pro-source-card.is-present').length, 2)
assert.equal(window.document.querySelectorAll('.fused-pro-source-card.is-absent').length, 2)
for (const node of window.document.querySelectorAll('.fused-pro-root [data-chart]')) ssr(app.chartOptions.get(node.id))
const A = model.KnowledgeAircraft
const civilAirport = D.airports.find(airport => airport.code === 'DAAG')
const airportReport = A.airportReport(civilAirport.code)
assert.equal(airportReport.start, '2026-09-03')
assert.equal(airportReport.end, '2026-12-02')
assert.equal(airportReport.rows.length, airportReport.arrivals + airportReport.departures)
assert.equal(sum(airportReport.routes.map(route => route.count)), airportReport.rows.length)
for (const group of ['countries', 'operators', 'models', 'purposes', 'sources']) {
  assert.equal(sum(airportReport[group].map(item => item.value)), airportReport.rows.length)
}
assert.equal(sum(airportReport.hourly.map(hour => hour.arrivals)), airportReport.arrivals)
assert.equal(sum(airportReport.hourly.map(hour => hour.departures)), airportReport.departures)
assert.ok(airportReport.based.length && airportReport.visitors.length)
assert.ok(airportReport.visitors.every(({ count, target }) => count === 1 && target.base.code !== civilAirport.code))
assert.equal(sum([...A.airportCalendar(civilAirport.code, 2026).groups.values()].map(rows => rows.length)), airportReport.rows.length)
app.openEntity(window.KnowledgeArchiveData.entity(civilAirport.id), false)
assert.equal(window.document.querySelector('.ua-photo img').getAttribute('src'), 'airport-media/terminal.jpg')
assert.equal(window.document.querySelectorAll('[data-section-body="media"] [data-open-photo]').length, 3)
assert.equal(window.document.querySelectorAll('.business-document-link').length, 3)
window.document.querySelector('.ua-nav [data-view="map"]').click()
const airportViews = ['map', 'flights', 'deployment']
const airportHeadings = airportViews.map(view => window.document.getElementById(`archive-${view}`))
assert.ok(airportHeadings.every(heading => heading))
assertArchiveHeadings()
const airportCharts = [...window.document.querySelectorAll('[data-section-body="professional"] [data-chart]')]
for (const [index, view] of airportViews.entries()) {
  window.document.querySelector(`.ua-nav [data-view="${view}"]`).click()
  assert.equal(scrolledHeading, airportHeadings[index])
  assert.equal(scrollBehavior, 'smooth')
  assert.deepEqual([...window.document.querySelectorAll('[data-section-body="professional"] [data-chart]')], airportCharts)
}
for (const node of airportCharts) ssr(app.chartOptions.get(node.id))
window.document.querySelector('.ua-nav [data-view="flights"]').click()
const aircraftEntry = window.document.querySelector('[data-section-body="professional"] [data-open-id]')
const aircraftId = aircraftEntry.dataset.openId
aircraftEntry.click()
assert.equal(app.getState().entity.id, aircraftId)
window.document.querySelector('button[data-back]').click()
assert.equal(app.getState().entity.id, civilAirport.id)
assert.equal(app.getState().view, 'flights')
assert.equal(scrolledHeading.id, 'archive-flights')
for (const target of A.targets) {
  const report = A.analyze(target)
  assert.equal(sum(report.routes.map(route => route.count)), report.confirmed.length)
  for (const stats of [report.hourly, report.weekly, report.durations]) assert.equal(sum(stats.map(item => item.value)), report.rows.length)
  assert.equal(sum(report.shapes.map(shape => shape.count)), report.rows.length)
  assert.ok(report.rows.every((row, index) => !index || report.rows[index - 1].end <= row.start))
  assert.ok(report.airports[0].overnight > 50)
}
const aircraft = A.targets[0]
const aircraftMessage = new window.Event('message')
Object.assign(aircraftMessage, { origin: window.location.origin, source: window.parent, data: {
  type: 'archive:initialize',
  payload: { record: { id: aircraft.id, name: aircraft.name }, ontology: { id: aircraft.type, name: '航空器目标' } },
} })
window.dispatchEvent(aircraftMessage)
assert.equal(typeLabel.textContent, '航空器目标')
assert.equal(typeIcon.getAttribute('href'), '#archive-type-plane')
assert.equal(renderedAttributes()[0][1], aircraft.address)
assert.equal(window.document.querySelector('[data-business-tags]'), null)
assert.equal(window.document.querySelectorAll('[data-section-body="relations"] tbody tr').length, 6)
assert.equal(window.document.querySelectorAll('[data-section-body="documents"] .business-document-card').length, 6)
assert.equal(window.document.querySelector('[data-section-body="status"]').textContent, '无')
assert.equal(window.document.querySelector('[data-status-year]'), null)
const aircraftAnchor = id => window.document.querySelector(`.ua-nav [data-view="aircraft-${id}"]`).click()
const expectedAircraftTabs = [
  ['track-map', '轨迹地图'],
  ['callsign-routes', '呼号与航线'],
  ['history-patterns', '历史飞行规律'],
]
assert.deepEqual(
  [...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => [anchor.dataset.view, anchor.textContent]),
  expectedAircraftTabs.map(([id, label]) => [`aircraft-${id}`, label]),
)
for (const [id] of expectedAircraftTabs) {
  aircraftAnchor(id)
  assert.equal(scrolledHeading.id, `archive-aircraft-${id}`)
  assert.equal(scrollBehavior, 'smooth')
}
assertArchiveHeadings()
const aircraftPro = window.document.querySelector('.aircraft-pro-root')
assert.ok(aircraftPro)
assert.doesNotMatch(aircraftPro.textContent, /航线与基地|轨迹特征|平均航迹直线度|峰值爬升率|过夜占比|飞机信息|技术信息|归属信息/)
assert.equal(aircraftPro.querySelector('#archive-aircraft-info'), null)
const dataset = A.professionalDataset(aircraft)
const trackMapSection = aircraftPro.querySelector('#archive-aircraft-track-map').closest('section')
assert.ok(trackMapSection.querySelector('[data-aircraft-map-stage]'))
assert.ok(trackMapSection.querySelector('[data-aircraft-records]'))
assert.deepEqual([...aircraftPro.querySelectorAll('.aircraft-pro-pattern-kpis dt')].map(n => n.textContent), ['历史总架次', '主力往返航线', '单次飞行时长', '出勤节律'])
assert.deepEqual([...aircraftPro.querySelectorAll('.aircraft-pro-chart-head h4')].map(h => h.textContent), [
  '时间规律 · 星期 × 小时起飞热力',
  '机场规律 · 起飞与落地对比',
  '航线规律 · 有向航线占比',
  '航班规律 · ADS-B 呼号分布',
  '运行规律 · 飞行时长分布',
])
const durationBands = Array.from(dataset.dashboard.durations.bands, band => band.band)
assert.deepEqual(durationBands, [...durationBands].sort((a, b) => a - b))
const aircraftChartNodes = [...window.document.querySelectorAll('.business-profile [data-chart]')]
assert.equal(aircraftChartNodes.length, 6)
const aircraftMapEl = aircraftPro.querySelector('[data-aircraft-map-stage] [data-chart]')
assert.equal(app.chartOptions.get(aircraftMapEl.id).series[0].data.length, dataset.flights.length)
for (const node of aircraftChartNodes) ssr(app.chartOptions.get(node.id))
const routeDonutEl = aircraftPro.querySelector('#archive-aircraft-history-patterns').closest('section').querySelectorAll('[data-chart]')[2]
const routeDonutInstance = [...mounted].find(instance => instance.element === routeDonutEl)
const topRouteData = app.chartOptions.get(routeDonutEl.id).series[0].data[0]
routeDonutInstance.emit('click', { data: topRouteData })
assert.equal(aircraftPro.querySelector('[data-aircraft-drilldown]').hidden, false)
assert.match(aircraftPro.querySelector('[data-aircraft-drilldown-text]').textContent, new RegExp(topRouteData.name))
assert.equal(aircraftPro.querySelectorAll('[data-aircraft-records] tbody tr').length, topRouteData.value)
aircraftPro.querySelector('[data-action="aircraft-date-reset"]').click()
assert.equal(aircraftPro.querySelector('[data-aircraft-drilldown]').hidden, true)
assert.equal(aircraftPro.querySelectorAll('[data-aircraft-records] tbody tr').length, dataset.flights.length)
assert.ok(aircraftPro.querySelectorAll('[data-aircraft-map-legend] [data-action="aircraft-legend-route"]').length > 0)
assert.equal(aircraftPro.querySelector('[data-aircraft-mode-badge]').textContent, '时间段总览')
assert.ok(aircraftPro.querySelectorAll('.aircraft-pro-timeline24 i').length > 0)
assert.ok(aircraftPro.querySelectorAll('.aircraft-pro-slot.is-takeoff').length > 0)
assert.ok(aircraftPro.querySelectorAll('.aircraft-pro-slot.is-landing').length > 0)
const rate4Btn = aircraftPro.querySelector('[data-action="aircraft-map-rate"][data-value="4"]')
rate4Btn.click()
assert.equal(rate4Btn.getAttribute('aria-pressed'), 'true')
const callButtons = [...aircraftPro.querySelectorAll('[data-action="aircraft-call"]')]
assert.ok(callButtons.length > 1)
const targetCall = callButtons[1].dataset.value
callButtons[1].click()
const callCount = dataset.flights.filter(flight => flight.call === targetCall).length
assert.equal(aircraftPro.querySelector('[data-aircraft-map-call]').value, targetCall)
assert.equal(aircraftPro.querySelectorAll('[data-aircraft-records] tbody tr').length, callCount)
assert.match(aircraftPro.querySelector('[data-aircraft-pattern-heading]').textContent, new RegExp(targetCall))
const firstWeekdayBtn = [...aircraftPro.querySelectorAll('[data-action="aircraft-day"]')].find(button => !button.disabled)
const weekdayIndex = Number(firstWeekdayBtn.dataset.value)
firstWeekdayBtn.click()
assert.equal(aircraftPro.querySelector(`[data-action="aircraft-day"][data-value="${weekdayIndex}"]`).getAttribute('aria-pressed'), 'true')
assert.equal(aircraftPro.querySelector(`[data-aircraft-day="${weekdayIndex}"]`).checked, true)
assert.equal(aircraftPro.querySelector('[data-aircraft-daily-fields]').hidden, false)
const weekdayExpected = dataset.flights.filter(flight => flight.call === targetCall && flight.day === weekdayIndex)
assert.equal(aircraftPro.querySelectorAll('[data-aircraft-records] tbody tr').length, weekdayExpected.length)
const aircraftSeek = aircraftPro.querySelector('[data-aircraft-map-seek]')
aircraftSeek.value = '500'
aircraftSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
ssr(app.chartOptions.get(aircraftMapEl.id))
const firstRecordReplay = aircraftPro.querySelector('[data-action="aircraft-record-replay"]')
const replayedId = firstRecordReplay.dataset.value
const replayedFlight = dataset.flights.find(flight => flight.id === replayedId)
firstRecordReplay.click()
assert.equal(window.document.querySelector('.ua-nav a[aria-current="location"]').dataset.view, 'aircraft-track-map')
assert.ok(aircraftPro.querySelector(`[data-flight="${replayedId}"]`).classList.contains('is-current-flight'))
assert.equal(aircraftPro.querySelector('[data-action="aircraft-map-overview"]').disabled, false)
const aircraftMapInstance = [...mounted].find(instance => instance.element === aircraftMapEl)
const startArrowPos = aircraftMapInstance.option.series.find(series => series.id === 'aircraft-map-arrows').data[0].value
aircraftSeek.value = '500'
aircraftSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
const midArrow = aircraftMapInstance.option.series.find(series => series.id === 'aircraft-map-arrows').data[0]
assert.notDeepEqual(midArrow.value, startArrowPos)
assert.ok(Number.isFinite(midArrow.symbolRotate))
assert.equal(aircraftPro.querySelector('[data-aircraft-map-clock]').textContent, new Date((replayedFlight.start + replayedFlight.end) / 2 + 8 * 3_600_000).toISOString().slice(11, 19))
ssr(app.chartOptions.get(aircraftMapEl.id))
aircraftPro.querySelector('[data-action="aircraft-map-play"]').click()
playFrame(0)
playFrame(6000)
assert.equal(aircraftSeek.value, '1000')
aircraftPro.querySelector('[data-action="aircraft-map-overview"]').click()
assert.equal(aircraftPro.querySelector('[data-action="aircraft-map-overview"]').disabled, true)
assert.equal(aircraftPro.querySelector('[data-aircraft-date-form]'), null)
assert.equal(aircraftPro.querySelector('[data-aircraft-flight-pick]'), null)
const windowForm = aircraftPro.querySelector('[data-aircraft-window-form]')
const startDtInput = windowForm.querySelector('[data-aircraft-window-start]')
const endDtInput = windowForm.querySelector('[data-aircraft-window-end]')
const submitWindow = () => windowForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
startDtInput.value = '2026-12-30T00:00'
endDtInput.value = '2026-12-01T23:59'
submitWindow()
assert.match(aircraftPro.querySelector('[data-aircraft-window-error]').textContent, /结束时间须晚于开始时间/)
startDtInput.value = '2000-01-01T00:00'
endDtInput.value = '2000-01-02T23:59'
submitWindow()
assert.match(aircraftPro.querySelector('[data-aircraft-records]').textContent, /没有匹配的飞行记录/)
assert.equal(aircraftSeek.disabled, true)
aircraftPro.querySelector('[data-action="aircraft-date-reset"]').click()
assert.equal(aircraftPro.querySelectorAll('[data-aircraft-records] tbody tr').length, dataset.flights.length)
assert.equal(aircraftPro.querySelector('[data-aircraft-daily-fields]').hidden, true)
const commNet = browserData.commNets[0]
const commNetMessage = new window.Event('message')
Object.assign(commNetMessage, { origin: window.location.origin, source: window.parent, data: {
  type: 'archive:initialize',
  payload: { record: { id: commNet.id, name: commNet.name }, ontology: { id: 'comm_net', name: '通信网', icon: 'graph' }, attributes: [['信号类别', '脉冲信号']] },
} })
window.dispatchEvent(commNetMessage)
assert.equal(typeLabel.textContent, '通信网')
assert.equal(typeIcon.getAttribute('href'), '#archive-type-graph')
assert.deepEqual(renderedAttributes().map(([label]) => label), ['网络编号', '通信网名称', '通信网用途', '通信网类型', '敌我属性', '通信语言', '传输系统'])
assert.equal(renderedAttributes()[0][1], '500001')
assert.ok(renderedAttributes().every(([, value]) => value))
assert.equal(window.document.querySelector('[data-view="attributes"] small').textContent, '7')
const commNetStatus = window.document.querySelector('[data-section-body="status"]')
assert.equal(commNetStatus.querySelector('[data-chart]'), null)
assert.deepEqual([...commNetStatus.querySelectorAll('[data-action="target-status"]')].map(tab => tab.textContent), ['成员上报', '出入网动态'])
assert.equal(commNetStatus.querySelector('.business-status-basis h4').textContent, '成员上报记录')
assert.ok(commNetStatus.querySelectorAll('tbody tr').length > 0)
assert.ok(Number(window.document.querySelector('[data-view="status"] small').textContent) > 0)
const commNetAllRows = commNetStatus.querySelectorAll('tbody tr').length
const commNetFilter = commNetStatus.querySelector('[data-action="record-filter"]')
commNetFilter.click()
const commNetDialog = window.document.querySelector('.knowledge-filter-dialog[open]')
assert.ok(commNetDialog)
filterField(commNetDialog, '0', 'field', 'column-1')
filterField(commNetDialog, '0', 'operator', 'gte')
filterField(commNetDialog, '0', 'value', '3')
applyFilter(commNetDialog)
assert.ok(commNetStatus.querySelectorAll('tbody tr').length > 0 && commNetStatus.querySelectorAll('tbody tr').length < commNetAllRows)
commNetFilter.click()
const commNetClear = window.document.querySelector('.knowledge-filter-dialog[open]')
commNetClear.querySelector('[data-filter-action="clear"]').click()
applyFilter(commNetClear)
assert.equal(commNetStatus.querySelectorAll('tbody tr').length, commNetAllRows)
commNetStatus.querySelector('[data-action="target-status"][data-value="changes"]').click()
assert.equal(commNetStatus.querySelector('.business-status-basis h4').textContent, '出入网动态记录')
assert.ok(commNetStatus.querySelectorAll('tbody tr').length > 0)
setTrackFilter(commNetStatus, 'from', '2026-12-31')
assert.match(commNetStatus.textContent, /没有出入网动态记录/)
commNetStatus.querySelector('[data-action="reset-track-filters"]').click()
assert.ok(commNetStatus.querySelectorAll('tbody tr').length > 0)
const commNetYear = window.document.querySelector('[data-status-year]')
commNetYear.querySelector('option[selected]').removeAttribute('selected')
commNetYear.querySelector('option[value="2024"]').setAttribute('selected', '')
commNetYear.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.match(commNetStatus.querySelector('tbody td').textContent, /^2024-/)
const commNetRelations = window.document.querySelector('[data-section-body="relations"]')
for (const [category, count] of [['entity', 6], ['event', 12], ['document', 6], ['media', 6]]) {
  commNetRelations.querySelector(`[data-action="rel-category"][data-value="${category}"]`).click()
  assert.equal(commNetRelations.querySelectorAll('tbody tr').length, count)
  const option = app.chartOptions.get(commNetRelations.querySelector('[data-chart]').id)
  assert.equal(option.series[0].links.length, count)
  ssr(option)
}
assert.equal(window.document.querySelector('[data-view="media"] small').textContent, '6')
assert.ok(filmstrip.getAttribute('src').startsWith('communication-media/'))
assert.equal(window.document.querySelector('[data-view="documents"] small').textContent, '6')
assert.equal(window.document.querySelector('[data-section-body="documents"] .business-document-card h4').textContent, '通信网档案摘要')
assert.ok(window.document.querySelector('[data-section-body="events"] [data-comm-net-event]'))
assert.deepEqual(
  [...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => [anchor.dataset.view, anchor.textContent]),
  [['comm-net-stats', '目标基本统计'], ['comm-net-replay', '成员名单回放'], ['comm-net-history', '上报记录']],
)
window.document.querySelector('.ua-nav [data-view="comm-net-stats"]').click()
assert.equal(scrolledHeading.id, 'archive-comm-net-stats')
assertArchiveHeadings()
const commNetPro = window.document.querySelector('.comm-net-pro-root')
assert.ok(commNetPro)
assert.deepEqual(
  [...window.document.querySelectorAll('.comm-net-pro-chip')].map(chip => [chip.querySelector('span').textContent, chip.querySelector('strong').textContent]),
  [['网编号', '500001'], ['历史观测目标数', '4'], ['上报次数', '4']],
)
assert.equal(commNetPro.querySelector('[data-comm-net-summary-count]').textContent, '历史观测 4 个目标')
const statsDurations = [...commNetPro.querySelectorAll('[data-comm-net-stats] tr td:last-child')].map(cell => cell.textContent)
assert.deepEqual(statsDurations, ['30 分钟', '10 分钟', '20 分钟', '样本不足'])
assert.equal(commNetPro.querySelector('[data-comm-net-current-time]').textContent, '09:40')
assert.equal(commNetPro.querySelector('[data-comm-net-member-count]').textContent, '2 个成员')
assert.equal(commNetPro.querySelector('[data-comm-net-comparison]').textContent, '与 09:30 的上报名单比较')
assert.deepEqual(
  [...commNetPro.querySelectorAll('[data-comm-net-changes] tr td:first-child')].map(cell => cell.textContent),
  ['继续出现', '继续出现', '出网（本次未观测到）'],
)
const commNetTopoEl = commNetPro.querySelector('[data-comm-net-topo-stage] [data-chart]')
assert.ok(commNetTopoEl)
const commNetTopoSeries = id => app.chartOptions.get(commNetTopoEl.id).series.find(item => item.id === id).data
assert.equal(commNetTopoSeries('comm-net-topo-links-active').length, 2)
assert.equal(commNetTopoSeries('comm-net-topo-links-missing').length, 1)
assert.equal(commNetTopoSeries('comm-net-topo-nodes').length, 4)
ssr(app.chartOptions.get(commNetTopoEl.id))
const historyTimes = [...commNetPro.querySelectorAll('[data-comm-net-history] tr td:first-child')].map(cell => cell.textContent)
assert.deepEqual(historyTimes, ['09:50', '09:40', '09:30', '09:20'])
assert.ok(commNetPro.querySelector('[data-comm-net-report-index="2"]').classList.contains('is-current-report'))
const commNetSeek = commNetPro.querySelector('[data-comm-net-seek]')
commNetSeek.value = '0'
commNetSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
assert.equal(commNetPro.querySelector('[data-comm-net-current-time]').textContent, '09:20')
assert.equal(commNetPro.querySelector('[data-comm-net-comparison]').textContent, '首次上报，作为后续对比基线。')
assert.deepEqual(
  [...commNetPro.querySelectorAll('[data-comm-net-changes] tr td:first-child')].map(cell => cell.textContent),
  ['首次观测', '首次观测'],
)
assert.equal(commNetTopoSeries('comm-net-topo-links-active').length, 2)
assert.equal(commNetTopoSeries('comm-net-topo-links-missing').length, 0)
ssr(app.chartOptions.get(commNetTopoEl.id))
commNetPro.querySelector('[data-comm-net-report-index="1"] [data-action="comm-net-seek"]').click()
assert.equal(scrolledHeading.id, 'archive-comm-net-replay')
assert.equal(commNetPro.querySelector('[data-comm-net-current-time]').textContent, '09:30')
assert.equal(commNetPro.querySelector('[data-comm-net-member-count]').textContent, '3 个成员')
assert.ok(commNetPro.querySelector('[data-comm-net-report-index="1"]').classList.contains('is-current-report'))
assert.deepEqual(
  [...commNetPro.querySelectorAll('[data-comm-net-changes] tr td:first-child')].map(cell => cell.textContent),
  ['入网（新出现）', '继续出现', '继续出现'],
)
assert.equal(commNetTopoSeries('comm-net-topo-links-active').length, 3)
assert.equal(commNetTopoSeries('comm-net-topo-pulse').length, 2)
ssr(app.chartOptions.get(commNetTopoEl.id))
commNetPro.querySelector('[data-action="comm-net-step"][data-value="3"]').click()
assert.equal(commNetPro.querySelector('[data-comm-net-current-time]').textContent, '09:50')
assert.equal(commNetPro.querySelector('[data-comm-net-member-count]').textContent, '4 个成员')
assert.equal(commNetTopoSeries('comm-net-topo-links-active').length, 4)
assert.equal(commNetTopoSeries('comm-net-topo-links-missing').length, 0)
assert.equal(commNetTopoSeries('comm-net-topo-pulse').length, 3)
ssr(app.chartOptions.get(commNetTopoEl.id))
const commNetPlayBtn = commNetPro.querySelector('[data-action="comm-net-play"]')
commNetPlayBtn.click()
assert.equal(commNetPlayBtn.getAttribute('aria-pressed'), 'true')
assert.match(commNetPlayBtn.textContent, /暂停播放/)
commNetPlayBtn.click()
assert.equal(commNetPlayBtn.getAttribute('aria-pressed'), 'false')
assert.match(commNetPlayBtn.textContent, /自动播放/)
const commNetTopoInstance = [...mounted].find(instance => instance.element === commNetTopoEl)
const topoMemberNode = commNetTopoSeries('comm-net-topo-nodes').find(item => item.entityId === 'comm_object-0001')
assert.ok(topoMemberNode)
commNetTopoInstance.emit('click', { data: topoMemberNode })
assert.equal(app.getState().entity.id, 'comm_object-0001')
assert.equal(typeLabel.textContent, '通信目标')
window.document.querySelector('[data-back]').click()
assert.equal(app.getState().entity.id, commNet.id)
assert.equal(app.getState().view, 'comm-net-replay')
for (const [id, name, icon, expected] of [
  ['radar', '雷达设备', 'radar', 'radar'],
  ['comm', '通信设备', 'signal', 'signal'],
  ['ship', '舰船装备', 'ship', 'ship'],
  ['custom_type', '自定义对象', '', 'folder'],
]) {
  const message = new window.Event('message')
  Object.assign(message, { origin: window.location.origin, source: window.parent, data: {
    type: 'archive:initialize',
    payload: { record: { id: `${id}-0001`, name: '示例档案' }, ontology: { id, name, icon } },
  } })
  window.dispatchEvent(message)
  assert.equal(typeLabel.textContent, name)
  assert.equal(typeIcon.getAttribute('href'), `#archive-type-${expected}`)
  assert.ok(window.document.querySelector(`#archive-type-${expected} path`))
  assert.equal(window.document.querySelector('.ua-nav-professional'), null)
  assertArchiveHeadings()
}
app.dispose(); assert.equal(mounted.size, 0)
assert.ok(!sent.some(m => m.type === 'archive:error'))
console.log(`PASS: ${D.missions.length} linked training records, consistent aggregations, ${views} archive views, ${rendered} real ECharts SVG renders, initialization, filters, paired graph and list, and disposal.`)
