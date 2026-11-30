// Model, generated markup and handoff checks without a browser dependency.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const elements = new Map()
const node = () => ({ innerHTML: '', textContent: '', style: {}, value: '', querySelector: () => null, querySelectorAll: () => [], focus() {} })
const document = {
  getElementById(id) { if (!elements.has(id)) elements.set(id, node()); return elements.get(id) },
  addEventListener() {}, querySelector() { return null }, querySelectorAll() { return [] }, body: node(), activeElement: null,
}
const handoffs = []
const context = vm.createContext({ document, console, localStorage: { getItem() { return null }, setItem() {} }, window: { location: { origin: 'http://localhost:5173' }, parent: { postMessage(data, origin) { handoffs.push({ data, origin }) } }, addEventListener() {}, scrollTo() {} }, setTimeout, clearTimeout })
for (const filename of ['archive-data.js', 'app.js', 'integration.js']) {
  const source = fs.readFileSync(`public/knowledge/${filename}`, 'utf8').replace(/\brender\(\);?\s*$/, '')
  vm.runInContext(source, context, { filename })
}
const evaluate = code => vm.runInContext(code, context)
assert.equal(evaluate('types.length'), 40)
assert.equal(evaluate('new Set(types.map(t=>t.id)).size'), 40)
assert.equal(evaluate('groups.length'), 7)
for (const type of evaluate('types.map(t=>({id:t.id,count:t.count}))')) {
  evaluate(`state.type=types.find(t=>t.id===${JSON.stringify(type.id)});state.search='';state.status='';state.source='';state.sort='default'`)
  assert.equal(evaluate('filteredRecords().length'), type.count, type.id)
  assert.equal(evaluate('availableCols().filter(([id])=>id.startsWith("field")).length'), 3)
  evaluate('renderResults()')
  if (!type.count) assert.match(elements.get('records').innerHTML, /该类型暂无对象/)
  else {
    assert.match(elements.get('records').innerHTML, /record-card/)
    evaluate("state.status='待核验'")
    assert.equal(evaluate('filteredRecords().every(r=>r.status===state.status)'), true)
    evaluate("state.source='演示数据集 A'")
    assert.equal(evaluate('filteredRecords().every(r=>r.source===state.source)'), true)
    evaluate("state.search='no-such-object';renderResults()")
    assert.match(elements.get('records').innerHTML, /没有符合条件的对象/)
  }
}
for (const id of ['main_route', 'elec_object', 'airport', 'active_area', 'plane', 'radar']) {
  evaluate(`state.type=types.find(t=>t.id===${JSON.stringify(id)});state.selected=data(state.type)[0];state.detailTab='basic';openArchive()`)
  const handoff = handoffs.at(-1)
  assert.equal(handoff.data.type, 'knowledge:archive')
  assert.equal(handoff.data.ontology.id, id)
  assert.equal(handoff.data.attributes.length, 3)
  assert.equal(handoff.origin, 'http://localhost:5173')
  const markup = evaluate('detailBody(state.selected,state.type)')
  for (const [label, value] of handoff.data.attributes) {
    assert.ok(markup.includes(label), label)
    assert.ok(markup.includes(String(value)), String(value))
  }
}
const archive = fs.readFileSync('public/knowledge/archive.html', 'utf8')
// Cards, table names and search results all use showDetail: it must bypass drawers.
evaluate(`
  drawer=()=>{throw new Error('Object entries must open the archive directly')};
  state.type=types.find(t=>t.id==='main_route');
  state.view='cards';state.search='训练';state.status='已校验';state.pageNum=1;
  showDetail('main_route-0002');
`)
assert.equal(handoffs.at(-1).data.record.id, 'main_route-0002')
assert.equal(handoffs.at(-1).data.record.name, '联合编队训练航线')
assert.equal(handoffs.at(-1).data.ontology.id, 'main_route')
assert.equal(evaluate('state.view'), 'cards')
assert.equal(evaluate('state.search'), '训练')
assert.equal(evaluate('state.status'), '已校验')
evaluate("showDetail('airport-0001','airport')")
assert.equal(handoffs.at(-1).data.ontology.id, 'airport')
assert.equal(evaluate('state.type.id'), 'main_route')
for (const match of archive.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(match[1])
assert.ok(archive.includes('archive-runtime.js'))
assert.ok(archive.includes('vendor/echarts.min.js'))
for (const file of ['archive-runtime.js', 'archive-charts.js', 'archive-data.js']) new vm.Script(fs.readFileSync(`public/knowledge/${file}`, 'utf8'))
assert.ok(!/data-view="overview"/.test(archive))
assert.ok(!/<(?:script|img|link)\b[^>]*(?:src|href)=["']https?:/i.test(archive))
for (const id of ['generic', 'electronic', 'airport', 'area', 'route']) {
  assert.equal([...archive.matchAll(/<img\b[^>]*data-archives="([^"]+)"/g)].filter(m => m[1].split(' ').includes(id)).length, 3, `${id} banner media`)
}
assert.match(evaluate('homeShell()'), /40/)
assert.ok(!evaluate('homeShell()').includes('category-tabs'))
console.log('PASS: 40 types, contextual fields, filtered results and empty states, six archive handoffs, five shared carousels, local assets and script syntax.')
