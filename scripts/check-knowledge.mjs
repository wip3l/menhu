// Model, generated markup and handoff checks without a browser dependency.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const elements = new Map()
const captureClicks = []
const node = () => ({ innerHTML: '', textContent: '', style: {}, value: '', querySelector: () => null, querySelectorAll: () => [], focus() {} })
const document = {
  getElementById(id) { if (!elements.has(id)) elements.set(id, node()); return elements.get(id) },
  addEventListener(type, handler, capture) { if (type === 'click' && capture) captureClicks.push(handler) },
  querySelector() { return null }, querySelectorAll() { return [] }, body: node(), activeElement: null,
}
const handoffs = []
const storage = new Map()
const browserEvents = new Map()
const location = { origin: 'http://localhost:5173', search: '' }
const localStorage = { get length() { return storage.size }, key: index => [...storage.keys()][index], getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) }
const context = vm.createContext({ document, console, location, URLSearchParams, localStorage, structuredClone, window: { location, parent: { postMessage(data, origin) { handoffs.push({ data, origin }) } }, addEventListener(type, handler) { browserEvents.set(type, handler) }, scrollTo() {} }, setTimeout, clearTimeout })
for (const filename of ['archive-aircraft.js', 'archive-task-areas.js', 'archive-data.js', 'condition-filter.js', 'app.js', 'integration.js']) {
  const source = fs.readFileSync(`public/knowledge/${filename}`, 'utf8')
  vm.runInContext(source, context, { filename })
}
const evaluate = code => vm.runInContext(code, context)
assert.equal(evaluate('types.length'), 18)
assert.equal(evaluate('total'), 2052)
assert.equal(evaluate('new Set(types.map(t=>t.id)).size'), 18)
const removedTypes = ['observation_area', 'unit', 'organization', 'knowledge_entry', 'comm_radar_vehicle', 'ship', 'optoelectronic', 'drone', 'investigation', 'inter_station', 'iff', 'tacan', 'radar_signal', 'comm_signal', 'inter_signal', 'radiation_source', 'zcxdrj', 'zhkzrj', 'xckzrj', 'qbclrj', 'ssxxcs', 'wdfwrj', 'jsxxrj', 'data_service']
const catalogIds = new Set(evaluate('types.map(type => type.id)'))
for (const id of removedTypes) assert.ok(!catalogIds.has(id), id)
assert.equal(evaluate("types.find(type => type.id === 'fused_elec_object').group"), 'signal')
assert.equal(evaluate(`types[types.findIndex(t=>t.id==='comm_object')+1].id`), 'aircraft_object')
assert.equal(evaluate('groups.length'), 6)
assert.equal(evaluate("groups.some(([id]) => id === 'software')"), false)
assert.doesNotMatch(elements.get('app').innerHTML, /favorites-only|仅显示收藏类型|data-action="favorite"|data-action="object-types"|类型统计|id="type-search"|saved-queries|已保存的查询|data-action="save-query"|保存查询|data-action="load-query"|data-action="delete-query"/)
assert.doesNotMatch(elements.get('types').innerHTML, /data-action="favorite"|软件与服务/)
assert.equal(evaluate('state.type.id'), 'elec_object')
assert.equal(evaluate('state.view'), 'table')
assert.match(evaluate('topbar()'), /<button[^>]*class="brand-button"[^>]*data-action="portal-back"[^>]*><img[^>]*src="system-logo\.png"/)
assert.match(evaluate('topbar()'), /class="btn knowledge-home-btn"[^>]*data-action="portal-back"[^>]*>[\s\S]*返回门户/)
assert.doesNotMatch(elements.get('app').innerHTML, /class="rail"/)
assert.match(elements.get('app').innerHTML, /class="query-fields"[^>]+aria-label="对象列表筛选"/)
assert.match(elements.get('types').innerHTML, /data-id="elec_object" aria-current="true"/)
assert.match(elements.get('records').innerHTML, /knowledge-table/)
assert.match(elements.get('pagination').innerHTML, /id="page-number"/)
evaluate("state.globalSearch = '融合电子目标'; globalResults()")
assert.match(elements.get('global-results').innerHTML, /data-id="fused_elec_object"/)
assert.equal(evaluate("openType('fused_elec_object')"), true)
assert.equal(evaluate('filteredRecords().length'), 12)
assert.match(elements.get('records').innerHTML, /融合战斗机/)
assert.equal(evaluate("openType('comm_radar_vehicle')"), false)
evaluate("openType('elec_object')")
for (const click of captureClicks) click({ target: { closest: () => ({ dataset: { action: 'portal-back' } }) } })
assert.equal(handoffs.pop()?.data.type, 'knowledge:back')
for (const type of evaluate('types.map(t=>({id:t.id,count:t.count}))')) {
  evaluate(`state.type=types.find(t=>t.id===${JSON.stringify(type.id)});state.search='';state.rules=null;state.sort='default';state.view='cards'`)
  assert.equal(evaluate('filteredRecords().length'), type.count, type.id)
  assert.equal(evaluate('availableCols().filter(([id])=>id.startsWith("field")).length'), 3)
  assert.equal(evaluate('availableCols().some(([id])=>id==="status")'), false, type.id)
  const shell = evaluate('resultShell()')
  assert.doesNotMatch(shell, /selection-head|stat-filter|全部对象|id="filter-status"|id="filter-source"|id="filter-facet"|data-action="save-query"|保存查询/, type.id)
  assert.match(shell, new RegExp(`id="selected-type"[^>]*>${evaluate(`types.find(t=>t.id===${JSON.stringify(type.id)}).name`)}</h2>`), type.id)
  assert.match(shell, /data-action="open-filter"/, type.id)
  evaluate('renderResults()')
  if (!type.count) assert.match(elements.get('records').innerHTML, /该类型暂无对象/)
  else {
    assert.match(elements.get('records').innerHTML, /record-card/)
    assert.doesNotMatch(elements.get('records').innerHTML, /class="status\b|校验状态/, type.id)
    evaluate("state.view='table';renderResults()")
    assert.match(elements.get('records').innerHTML, /knowledge-table/, type.id)
    assert.doesNotMatch(elements.get('records').innerHTML, /class="status\b|校验状态/, type.id)
    evaluate("{ const sample = data(state.type)[0]; state.rules = { logic: 'and', children: [{ field: 'source', operator: 'eq', value: String(sample.source) }, { field: 'relations', operator: 'gte', value: String(sample.relations) }] }; renderResults() }")
    assert.ok(evaluate('filteredRecords().length > 0'), type.id)
    assert.equal(evaluate('filteredRecords().every(r => r.source === data(state.type)[0].source && r.relations >= data(state.type)[0].relations)'), true, type.id)
    assert.match(elements.get('filter-tags').innerHTML, /数据来源 等于/)
    assert.match(elements.get('filter-tags').innerHTML, /关联对象 大于或等于/)
    evaluate("{ const sample = data(state.type)[0]; state.rules = { logic: 'and', children: [{ field: 'field1', operator: 'eq', value: String(sample.field1) }] }; state.search = String(sample.field1) }")
    assert.ok(evaluate('filteredRecords().length > 0'), type.id)
    assert.equal(evaluate('filteredRecords().every(r=>String(r.field1)===String(data(state.type)[0].field1))'), true)
    evaluate("state.rules = null; state.search='no-such-object';renderResults()")
    assert.match(elements.get('records').innerHTML, /没有符合条件的对象/)
  }
}
for (const id of ['main_route', 'elec_object', 'fused_elec_object', 'airport', 'active_area', 'plane', 'radar', 'radar_object', 'comm_object', 'comm_net', 'aircraft_object']) {
  evaluate(`state.type=types.find(t=>t.id===${JSON.stringify(id)});showDetail(data(state.type)[0].id)`)
  const handoff = handoffs.at(-1)
  assert.equal(handoff.data.type, 'knowledge:archive')
  assert.equal(handoff.data.ontology.id, id)
  assert.equal(handoff.data.attributes.length, 3)
  assert.equal(handoff.origin, 'http://localhost:5173')
  for (const [index, [label, value]] of handoff.data.attributes.entries()) {
    assert.ok(label)
    assert.equal(value, handoff.data.record[`field${index + 1}`])
  }
}
evaluate(`state.type=types.find(t=>t.id==='aircraft_object');state.search='F00001';state.rules=null`)
assert.equal(evaluate('filteredRecords().length'), 1)
assert.equal(evaluate('filteredRecords()[0].id'), 'aircraft_object-0001')
const archive = fs.readFileSync('public/knowledge/archive.html', 'utf8')
// Cards, table names and search results all use showDetail: it must bypass drawers.
evaluate(`
  state.type=types.find(t=>t.id==='main_route');
  state.view='cards';state.search='训练';state.rules={ logic: 'and', children: [{ field: 'relations', operator: 'gte', value: '6' }] };state.pageNum=1;
  showDetail('main_route-0002');
`)
assert.equal(handoffs.at(-1).data.record.id, 'main_route-0002')
assert.equal(handoffs.at(-1).data.record.name, '联合编队训练航线')
assert.equal(handoffs.at(-1).data.ontology.id, 'main_route')
assert.equal(evaluate('state.view'), 'cards')
assert.equal(evaluate('state.search'), '训练')
assert.equal(evaluate('KnowledgeConditionFilter.count(state.rules)'), 1)
evaluate("showDetail('airport-0001','airport')")
assert.equal(handoffs.at(-1).data.ontology.id, 'airport')
evaluate("showDetail('airport-0010','airport')")
assert.match(handoffs.at(-1).data.record.name, /阿尔及尔/)
assert.equal(evaluate('state.type.id'), 'main_route')
const savedTaskArea = evaluate(`
  const target = KnowledgeArchiveData.targets[0]
  const detected = KnowledgeTaskAreas.recommendations(target, KnowledgeTaskAreas.history(target, KnowledgeArchiveData))[0]
  KnowledgeTaskAreas.save(detected, { name: '新观测区', category: '区域观测', notes: '验证知识库联动' })
`)
browserEvents.get('storage')({ key: [...storage.keys()].find(key => key.includes(savedTaskArea.id)) })
assert.equal(evaluate('total'), 2053)
assert.equal(evaluate("types.find(type => type.id === 'active_area').count"), 16)
assert.equal(evaluate("data(types.find(type => type.id === 'active_area')).filter(record => record.kind === '已入库任务区').length"), 1)
assert.equal(evaluate("openType('active_area')"), true)
assert.match(elements.get('records').innerHTML, /新观测区/)
evaluate(`showDetail(${JSON.stringify(savedTaskArea.id)})`)
assert.equal(handoffs.at(-1).data.ontology.id, 'active_area')
assert.equal(handoffs.at(-1).data.record.id, savedTaskArea.id)
for (const match of archive.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(match[1])
assert.ok(archive.includes('archive-runtime.js'))
assert.ok(archive.includes('vendor/echarts.min.js'))
for (const file of ['archive-runtime.js', 'archive-charts.js', 'archive-data.js', 'archive-aircraft.js']) new vm.Script(fs.readFileSync(`public/knowledge/${file}`, 'utf8'))
assert.ok(!archive.includes('data-business-tags'))
assert.ok(!/data-view="overview"/.test(archive))
assert.ok(!/<(?:script|img|link)\b[^>]*(?:src|href)=["']https?:/i.test(archive))
for (const id of ['generic', 'electronic', 'radar-target', 'airport', 'area', 'route']) {
  assert.equal([...archive.matchAll(/<img\b[^>]*data-archives="([^"]+)"/g)].filter(m => m[1].split(' ').includes(id)).length, 3, `${id} banner media`)
}
for (const [id, images, videos, audio] of [['electronic', 3, 2, 2], ['fused-target', 4, 2, 2], ['radar-target', 3, 2, 2], ['communication-target', 2, 2, 2], ['comm-net', 2, 2, 2], ['aircraft', 3, 2, 1], ['airport', 3, 1, 1]]) {
  for (const [tag, count] of [['img', images], ['video', videos], ['audio', audio]]) {
    const samples = [...archive.matchAll(new RegExp(`<${tag} data-archives="([^"]+)"[^>]+src="([^"]+)"`, 'g'))].filter(([, groups]) => groups.split(' ').includes(id))
    assert.equal(samples.length, count)
    for (const [, , src] of samples) assert.ok(fs.statSync(`public/knowledge/${src}`).size > 0)
  }
}
evaluate("openType('plane'); state.view = 'table'; state.rules = { logic: 'or', children: [{ field: 'field1', operator: 'eq', value: String(data(types.find(t=>t.id==='plane'))[0].field1) }, { field: 'date', operator: 'gte', value: '2026-10-28' }] }; renderResults()")
assert.equal(evaluate('state.type.id'), 'plane')
assert.equal(evaluate('KnowledgeConditionFilter.count(state.rules)'), 2)
assert.match(elements.get('filter-tags').innerHTML, /或/)
assert.ok(evaluate('filteredRecords().length > 0 && filteredRecords().length <= state.type.count'))
assert.match(elements.get('types').innerHTML, /data-id="plane" aria-current="true"/)
console.log('PASS: 18 types, contextual fields, filtered results and empty states, archive handoffs, local media, and script syntax.')
