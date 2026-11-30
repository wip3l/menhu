import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import * as echarts from 'echarts'
import { parseHTML } from 'linkedom'

const model = vm.createContext({})
for (const file of ['archive-data.js', 'archive-charts.js', 'archive-geography.js']) vm.runInContext(fs.readFileSync(`public/knowledge/${file}`, 'utf8'), model)
const D = model.KnowledgeArchiveData, C = model.KnowledgeArchiveCharts
const sum = values => values.reduce((a, b) => a + b, 0)
for (const mission of D.missions) {
  for (const key of ['targetId', 'origin', 'destination', 'routeId', 'areaId']) assert.ok(D.entity(mission[key]), `${mission.id}/${key}`)
  assert.equal((mission.end - mission.start) / 60000, mission.duration)
  assert.ok(mission.quality >= 0 && mission.quality <= 100)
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
  for (const option of [C.trend(ctx.daily.map(r => r.date), [{ name: '任务', data: ctx.daily.map(r => r.count) }], '次', { integer: true }), C.donut(ctx.models), C.bars(ctx.heights), C.dual(ctx.points), C.status(ctx.daily), C.geo(selected, selected.type === 'airport' ? 'approach' : 'controls', ctx.rows, ctx.points, D)]) ssr(option)
  const summary = D.summary(selected.type, selected.index)
  assert.equal(summary.name, selected.name)
}
ssr(C.graph([{ id: 'a', name: '对象A' }, { id: 'b', name: '对象B' }], [{ source: 'a', target: 'b', relation: '关联' }]))
ssr(C.empty())

// Execute the actual archive renderer in a DOM. Separately SSR-render its options
// with real ECharts; this catches missing markup and invalid chart configurations.
const { window } = parseHTML(fs.readFileSync('public/knowledge/archive.html', 'utf8'))
const sent = [], mounted = new Set()
window.window = window
window.parent = { postMessage(data) { structuredClone(data); sent.push(data) } }
window.location = { origin: 'http://localhost:5173' }
window.scrollTo = () => {}
window.requestAnimationFrame = () => 1
window.cancelAnimationFrame = () => {}
window.echarts = { registerMap() {}, init(element) {
  let disposed = false
  const chart = { option: null, setOption(value) { this.option = value; mounted.add(this) }, on() {}, dispose() { disposed = true; mounted.delete(this) }, resize() {}, isDisposed: () => disposed }
  return chart
} }
const browser = vm.createContext(window)
for (const file of ['archive-data.js', 'archive-charts.js', 'archive-geography.js', 'archive-host.js', 'archive-runtime.js']) vm.runInContext(fs.readFileSync(`public/knowledge/${file}`, 'utf8'), browser, { filename: file })
const app = window.KnowledgeArchiveApp
assert.ok(app)
const event = new window.Event('message')
Object.assign(event, { origin: window.location.origin, source: window.parent, data: { type: 'archive:initialize', payload: { record: { id: 'main_route-0002', name: '联合编队训练航线' }, ontology: { id: 'main_route', name: '主航线' } } } })
window.dispatchEvent(event)
assert.ok(sent.some(m => m.type === 'archive:initialized'), 'Archive initialization must acknowledge completion')
assert.equal(window.document.querySelector('[data-name]').textContent, '联合编队训练航线')
assert.ok(window.document.documentElement.classList.contains('archive-ready'))
const menus = {
  elec_object: ['attributes', 'status', 'relations', 'events', 'media', 'equipment', 'activity', 'map'],
  airport: ['attributes', 'status', 'relations', 'events', 'media', 'map', 'flights', 'deployment'],
  active_area: ['attributes', 'status', 'relations', 'events', 'media', 'map', 'analysis', 'targets'],
  main_route: ['attributes', 'status', 'relations', 'events', 'media', 'map', 'tracks', 'controls'],
}
let views = 0
for (const selected of [window.KnowledgeArchiveData.targets[0], window.KnowledgeArchiveData.airports[0], window.KnowledgeArchiveData.areas[0], window.KnowledgeArchiveData.routes[1]]) {
  app.openEntity(selected, false)
  for (const view of menus[selected.type]) {
    const button = window.document.querySelector(`.ua-nav [data-view="${view}"]`)
    assert.ok(button, `${selected.type}/${view}`)
    button.dispatchEvent(new window.Event('click', { bubbles: true }))
    assert.equal(app.getState().view, view)
    assert.ok(!/NaN|undefined/.test(window.document.querySelector('.ua-content').textContent), `${selected.type}/${view} invalid text`)
    assert.equal(mounted.size, window.document.querySelectorAll('.ua-content [data-chart]').length)
    for (const option of app.chartOptions.values()) ssr(option)
    views++
  }
}
app.openEntity(window.KnowledgeArchiveData.airports[0], false)
app.getState().days = 7; app.renderContent()
assert.ok(app.getContext().rows.length <= window.KnowledgeArchiveData.query(window.KnowledgeArchiveData.airports[0], 30).length)
app.getState().month = '2026-09'; app.renderContent()
assert.ok(app.getContext().rows.every(m => m.date.startsWith('2026-09')))
app.getState().view = 'relations'; app.renderContent()
const modeButton = window.document.querySelector('[data-action="rel-mode"][data-value="list"]')
modeButton.dispatchEvent(new window.Event('click', { bubbles: true }))
assert.equal(app.getState().relationMode, 'list')
assert.ok(window.document.querySelector('.ua-content tbody'))
app.dispose(); assert.equal(mounted.size, 0)
assert.ok(!sent.some(m => m.type === 'archive:error'))
console.log(`PASS: ${D.missions.length} linked training records, consistent aggregations, ${views} archive views, ${rendered} real ECharts SVG renders, initialization, filters, graph/list and disposal.`)
