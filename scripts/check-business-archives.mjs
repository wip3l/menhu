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
  let disposed = false
  const events = new Map()
  const chart = { option: null, element, setOption(value) { this.option = value; mounted.add(this) }, on(type, handler) { events.set(type, handler) }, emit(type, event) { events.get(type)?.(event) }, dispose() { disposed = true; mounted.delete(this) }, resize() {}, isDisposed: () => disposed,
    convertToPixel: (_, [lon, lat]) => [(lon + 14) * 48, (37 - lat) * 38], getWidth: () => 700, getHeight: () => 365 }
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
  radar_object: ['track', 'work-mode', 'frequency'],
  airport: ['map', 'flights', 'deployment'],
  active_area: ['map', 'analysis', 'targets'],
  main_route: ['map', 'tracks', 'controls'],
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
      if (previousTrackHeading) assert.equal(content.querySelector('#archive-track'), previousTrackHeading)
      else {
        previousTrackHeading = content.querySelector('#archive-track')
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
window.document.querySelector('.ua-nav [data-view="flights"]').click()
const flightSection = window.document.querySelector('[data-section-body="professional"]')
const airportMap = flightSection.querySelector('[data-professional-view="map"] [data-chart]')
const nextFlightPage = flightSection.querySelector('[data-pagination="flights"] [data-value="2"]')
assert.ok(nextFlightPage && !nextFlightPage.disabled)
window.document.querySelector('.ua-nav [data-view="map"]').click()
assert.equal(window.document.querySelector('[data-section-body="professional"]'), flightSection)
nextFlightPage.click()
assert.match(flightSection.querySelector('[data-pagination="flights"]').textContent, /2 \/ /)
assert.equal(flightSection.querySelector('[data-professional-view="map"] [data-chart]'), airportMap)
const flightChart = flightSection.querySelector('[data-professional-view="flights"] [data-chart]')
const periodSelect = window.document.querySelector('[data-days]')
Object.defineProperty(periodSelect, 'value', { value: '7' })
Object.defineProperty(window.document.querySelector('[data-month]'), 'value', { value: '', writable: true })
periodSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
assert.equal(app.getState().days, 7)
assert.notEqual(flightSection.querySelector('[data-professional-view="map"] [data-chart]'), airportMap)
assert.notEqual(flightSection.querySelector('[data-professional-view="flights"] [data-chart]'), flightChart)
assert.match(flightSection.querySelector('[data-pagination="flights"]').textContent, /1 \/ /)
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
window.document.querySelector('.ua-nav [data-view="work-mode"]').click()
const radarProfile = window.document.querySelector('.business-profile')
assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => anchor.textContent), ['航段与任务区', '工作模式', '频率变化趋势'])
assert.deepEqual([...radarProfile.querySelectorAll('[data-chart]')].map(node => node.getAttribute('aria-label')), [
  '航段和任务区地图，可拖动和缩放', '速度与高度随时间变化的双轴折线图，时间为协调世界时',
  '工作模式时序分布', '工作模式时间占比', '工作频率变化趋势',
])
assert.doesNotMatch(radarProfile.textContent, /PRI/)
const radarMap = window.document.querySelector('.business-profile-map [data-chart]')
for (const option of [C.profileMap(trackProfile, trackAnalysis), app.chartOptions.get(radarMap.id)]) {
  assert.ok(!option.series.some(series => series.name === '演示观测站'))
}
const radarPopup = radarProfile.querySelector('[data-profile-popup]')
const radarReadouts = () => ['time', 'speed', 'height', 'frequency', 'mode'].map(key => radarPopup.querySelector(`[data-popup-${key}]`).textContent)
const radarBeforeSeek = radarReadouts()
const radarMapInstance = [...mounted].find(chart => chart.element === radarMap)
const radarStartPosition = radarMapInstance.option.series[0].data[0]
const radarSeek = radarProfile.querySelector('[data-profile-seek]')
radarSeek.value = '900'
radarSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
const radarAfterSeek = radarReadouts()
radarAfterSeek.forEach((value, index) => assert.ok(value && value !== radarBeforeSeek[index]))
assert.deepEqual(radarAfterSeek.slice(3), ['13.6 吉赫兹', '火控模式'])
assert.equal(radarAfterSeek[0], `${radarProfile.querySelector('[data-profile-time]').textContent} UTC`)
assert.notDeepEqual(radarMapInstance.option.series[0].data[0], radarStartPosition)
const radarSubject = app.getState().entity
const radarForm = radarProfile.querySelector('[data-task-form]')
radarForm.querySelector('[name="name"]').value = '雷达测试任务区'
radarForm.querySelector('[name="category"]').querySelector('option[selected]').removeAttribute('selected')
radarForm.querySelector('[name="category"] option[value="区域观测"]').setAttribute('selected', '')
radarForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
const savedRadarArea = taskAreas.list().find(area => area.target.id === radarSubject.id)
assert.equal(savedRadarArea.target.type, 'radar_object')
assert.equal(savedRadarArea.name, '雷达测试任务区')
assert.equal(savedRadarArea.category, '区域观测')
assert.ok(browserData.query(savedRadarArea, 60).every(row => row.targetId === radarSubject.id))
assert.ok(browserData.query(savedRadarArea, 60).length > 0)
app.openEntity(radarSubject, false)
assert.match(window.document.querySelector('[data-section-body="relations"]').textContent, /雷达测试任务区.*关联任务区/)
window.document.querySelector('.ua-nav [data-view="track"]').click()
window.document.querySelector('[data-area-state="saved"] [data-action="select-task-area"]').click()
window.document.querySelector('[data-task-areas] [data-open-id]').click()
assert.equal(app.getState().entity.id, savedRadarArea.id)
assert.match(window.document.querySelector('[data-section-body="relations"]').textContent, /关联雷达目标/)
window.document.querySelector('[data-back]').click()
assert.equal(app.getState().entity.id, radarSubject.id)
window.document.querySelector('.ua-nav [data-view="track"]').click()
const radarExpectedCatalogAreas = [...new Set(browserData.query(radarSubject, 60).map(row => row.areaId).filter(Boolean))]
assert.ok(radarExpectedCatalogAreas.length > 0)
assert.equal(Number(window.document.querySelector('[data-related-count]').textContent), radarExpectedCatalogAreas.length + 1)
window.document.querySelector('[data-action="task-area-tab"][data-value="related"]').click()
const radarRelatedList = window.document.querySelector('[data-related-task-areas]')
assert.match(radarRelatedList.textContent, /雷达测试任务区/)
const catalogAreaButton = [...window.document.querySelectorAll('[data-action="select-related-area"]')].find(button => button.dataset.value !== savedRadarArea.id)
assert.ok(catalogAreaButton)
const catalogAreaId = catalogAreaButton.dataset.value
catalogAreaButton.click()
assert.equal(window.document.querySelector('[data-action="select-related-area"][aria-pressed="true"]').dataset.value, catalogAreaId)
assert.equal(window.document.querySelector('[data-task-areas] [data-open-id]').dataset.openId, catalogAreaId)
const radarRelatedMap = window.document.querySelector('.business-profile-map [data-chart]')
const radarRelatedInstance = [...mounted].find(chart => chart.element === radarRelatedMap)
assert.equal(radarRelatedInstance.option.series[0].data.length, radarExpectedCatalogAreas.length + 1)
window.document.querySelector('[data-task-areas] [data-open-id]').click()
assert.equal(app.getState().entity.id, catalogAreaId)
window.document.querySelector('[data-back]').click()
assert.equal(app.getState().entity.id, radarSubject.id)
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
assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => anchor.textContent), ['航段与任务区', '信号特征'])
window.document.querySelector('.ua-nav [data-view="track"]').click()
assert.equal(scrolledHeading.id, 'archive-track')
assert.equal(scrollBehavior, 'smooth')
const commMap = window.document.querySelector('.business-profile-map [data-chart]')
const commMapOption = app.chartOptions.get(commMap.id)
const frequencyMarkers = commMapOption.series.find(series => series.name === '通信频点').data
assert.equal(frequencyMarkers.length, 3)
assert.ok(frequencyMarkers.every(marker => marker.detail.endsWith('兆赫兹')))
assert.equal(window.document.querySelector('.business-radar-charts'), null)
assert.ok(!commMapOption.series.some(series => series.name === '演示观测站'))
const commRecommendations = taskAreas.recommendations(commSubject, commHistory)
assert.ok(commRecommendations.length > 0)
assert.equal(commMapOption.series.find(series => series.id === 'profile-area-shapes').data.length, commRecommendations.length)
window.document.querySelector('.ua-nav [data-view="signal-features"]').click()
assert.equal(scrolledHeading.id, 'archive-signal-features')
assert.equal(scrollBehavior, 'smooth')
const signalSection = scrolledHeading.closest('section')
assertArchiveHeadings()
assert.deepEqual([...signalSection.querySelectorAll('h4')].map(heading => heading.textContent), ['中心频率', '瞬时带宽', '传输体制编码'])
assert.doesNotMatch(window.document.querySelector('.business-profile').textContent, /设备覆盖|语言编码|威胁等级/)
const signalCharts = [...signalSection.querySelectorAll('[data-chart]')].map(node => app.chartOptions.get(node.id))
for (const [index, key] of ['frequency', 'bandwidth', 'protocol'].entries()) {
  const option = signalCharts[index]
  assert.equal(option.series[0].step, 'end')
  assert.equal(option.xAxis.min, communicationProfile.start)
  assert.equal(option.xAxis.max, communicationProfile.end)
  const readings = Array.from(option.series[0].data, reading => Array.from(reading))
  assert.deepEqual(readings.slice(0, -1), Array.from(communicationProfile[key], sample => [sample.start, sample.value]))
  assert.deepEqual(readings.at(-1), [communicationProfile.end, communicationProfile[key].at(-1).value])
  ssr(option)
}
const commMotion = window.document.querySelector('[aria-labelledby="archive-track-motion"] [data-chart]')
const commMotionOption = app.chartOptions.get(commMotion.id)
assert.deepEqual(Array.from(commMotionOption.series, series => series.data.length), [37, 37])
ssr(commMapOption)
ssr(commMotionOption)
const commSeek = window.document.querySelector('.business-task-map-column [data-profile-seek]')
const commPopup = window.document.querySelector('[data-profile-popup]')
const commReadouts = () => ['time', 'speed', 'height', 'frequency', 'bandwidth'].map(key => commPopup.querySelector(`[data-popup-${key}]`).textContent)
const initialCommReadouts = commReadouts()
const commInstance = [...mounted].find(instance => instance.element === commMap)
const initialCommPosition = commInstance.option.series[0].data[0]
commSeek.value = '810'
commSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
const commReadings = commReadouts()
commReadings.forEach((value, index) => assert.ok(value && value !== initialCommReadouts[index]))
const commTime = communicationProfile.start + (communicationProfile.end - communicationProfile.start) * .81
assert.equal(commReadings[0], `${D.stamp(commTime)} UTC`)
assert.equal(commReadings[3], `${signalCharts[0].series[0].data.findLast(([time]) => time <= commTime)[1].toFixed(3)} 兆赫兹`)
assert.equal(commReadings[4], `${signalCharts[1].series[0].data.findLast(([time]) => time <= commTime)[1]} 千赫兹`)
assert.notDeepEqual(commInstance.option.series[0].data[0], initialCommPosition)
const commForm = window.document.querySelector('[data-task-form]')
commForm.querySelector('[name="name"]').value = '通信测试任务区'
commForm.querySelector('option[selected]').removeAttribute('selected')
commForm.querySelector('option[value="区域观测"]').setAttribute('selected', '')
commForm.querySelector('[name="notes"]').value = '通信演示航迹'
commForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
const savedCommArea = taskAreas.list().find(area => area.target.id === commSubject.id)
assert.equal(savedCommArea.target.type, 'comm_object')
assert.equal(savedCommArea.category, '区域观测')
assert.equal(savedCommArea.notes, '通信演示航迹')
assert.ok(savedCommArea.evidence.every(item => browserData.observation(item.id)?.targetId === commSubject.id))
app.openEntity(commSubject, false)
assert.match(window.document.querySelector('[data-section-body="relations"]').textContent, /通信测试任务区.*关联任务区/)
window.document.querySelector('.ua-nav [data-view="track"]').click()
assert.match(window.document.querySelector('[data-area-state="saved"]').textContent, /通信测试任务区/)
window.document.querySelector('[data-area-state="saved"] [data-action="select-task-area"]').click()
window.document.querySelector('[data-task-areas] [data-open-id]').click()
assert.equal(app.getState().entity.id, savedCommArea.id)
assert.ok(renderedAttributes().some(([label]) => label === '关联通信目标'))
assert.match(window.document.querySelector('[data-section-body="relations"]').textContent, /关联通信目标/)
assert.ok(window.document.querySelector('[data-section-body="events"] [data-mission]'))
window.document.querySelector('.ua-nav [data-view="targets"]').click()
assert.match(window.document.querySelector('[data-section-body="professional"]').textContent, /通信测试任务区/)
window.document.querySelector('[data-back]').click()
assert.equal(app.getState().entity.id, commSubject.id)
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
assert.deepEqual([...window.document.querySelectorAll('.ua-nav-professional a')].map(anchor => anchor.textContent), ['航段与任务区', '起降机场'])
window.document.querySelector('.ua-nav [data-view="track"]').click()
assert.equal(scrolledHeading.id, 'archive-track')
assert.equal(scrollBehavior, 'smooth')
const fusedHistory = taskAreas.history(fused, browserData)
const switchFusedTrack = id => {
  const select = window.document.querySelector('[data-fused-track]')
  select.querySelector('option[selected]').removeAttribute('selected')
  select.querySelector(`option[value="${id}"]`).setAttribute('selected', '')
  select.dispatchEvent(new window.Event('change', { bubbles: true }))
}
assert.equal(window.document.querySelectorAll('[data-fused-track] option').length, fusedHistory.length)
switchFusedTrack(fusedHistory[0].id)
assert.equal(window.document.querySelector('[data-popup-time]').textContent, `${D.stamp(fusedHistory[0].points[0].time)} UTC`)
const pastObservation = browserData.observation(fusedHistory[0].id)
assert.deepEqual([...window.document.querySelectorAll('.business-flight-airports [data-open-id]')].map(button => button.dataset.openId), [pastObservation.origin, pastObservation.destination])
switchFusedTrack(fusedHistory.at(-1).id)
const fusedMap = window.document.querySelector('.business-profile-map [data-chart]')
const fusedOption = app.chartOptions.get(fusedMap.id)
const fusedInstance = [...mounted].find(instance => instance.element === fusedMap)
const fusedLegs = fusedOption.series.find(series => series.id === 'flight-legs').data
assert.deepEqual(Array.from(fusedLegs, item => item.name), ['出航航线', '任务航线', '返航航线'])
ssr(fusedOption)
const missionFilter = window.document.querySelector('[data-action="track-filter"][data-value="mission"]')
missionFilter.click()
assert.equal(fusedInstance.option.series.find(series => series.id === 'flight-legs').data.length, 1)
assert.equal(missionFilter.getAttribute('aria-pressed'), 'true')
missionFilter.click()
assert.equal(fusedInstance.option.series.find(series => series.id === 'flight-legs').data.length, 3)
const fusedProfile = browserData.fusedProfile(fusedHistory.at(-1))
const fusedSeek = window.document.querySelector('[data-profile-seek]')
const fusedPopup = window.document.querySelector('[data-profile-popup]')
const fusedReadings = () => ['time', 'speed', 'height', 'frequency', 'mode', 'communication'].map(key => fusedPopup.querySelector(`[data-popup-${key}]`).textContent)
const initialFusedReadings = fusedReadings()
fusedInstance.emit('click', { data: fusedLegs[1] })
assert.equal(fusedReadings()[0], `${D.stamp(fusedLegs[1].segmentStart)} UTC`)
const firstFusedPosition = fusedInstance.option.series[0].data[0]
fusedSeek.value = '910'
fusedSeek.dispatchEvent(new window.Event('input', { bubbles: true }))
const time = fusedProfile.start + (fusedProfile.end - fusedProfile.start) * .91
const reading = fusedReadings()
assert.notDeepEqual(fusedInstance.option.series[0].data[0], firstFusedPosition)
reading.forEach((value, index) => assert.ok(value && value !== initialFusedReadings[index]))
assert.equal(reading[0], `${D.stamp(time)} UTC`)
assert.equal(reading[3], `${fusedProfile.frequency.findLast(item => item.start <= time).value.toFixed(1)} 吉赫兹`)
assert.equal(reading[4], fusedProfile.modes.findLast(item => item.start <= time).name)
assert.equal(reading[5], `${fusedProfile.communication.findLast(item => item.start <= time).value.toFixed(1)} 兆赫兹`)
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
window.document.querySelector('.ua-nav [data-view="flight-airports"]').click()
assert.equal(scrolledHeading.id, 'archive-flight-airports')
assertArchiveHeadings()
assert.equal(window.document.querySelectorAll('.business-flight-airports [data-open-id]').length, 2)
assert.match(window.document.querySelector('[data-area-state="saved"]').textContent, /融合演示任务区/)
const fusedAirport = fusedOption.series.find(series => series.id === 'flight-airports').data[0]
const currentFusedMap = window.document.querySelector('.business-profile-map [data-chart]')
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
