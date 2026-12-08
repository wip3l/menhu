// Exercise the real Vue state and both sides of the iframe initialization protocol.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import { computed, ref, shallowRef, markRaw, isProxy } from 'vue'
import { KNOWLEDGE_ARCHIVE_HASH, saveReconnaissanceArchive, readReconnaissanceArchive } from '../src/shared/reconnaissance-archive.js'

const origin = 'http://localhost:5173'
const payload = { type: 'knowledge:archive', record: { id: 'main_route-0002', name: '联合编队训练航线' }, ontology: { id: 'main_route', name: '主航线' }, attributes: [['融合轨迹条数', 12]] }
assert.throws(() => structuredClone({ payload: ref(payload).value }), { name: 'DataCloneError' })

const timers = new Map()
const hostEvents = new Map()
const addedClasses = new Set()
const messages = []
let timerId = 0
let failInitialization = false
let initializedPayload
let workspace
let backButton
let backCount = 0
let replacedLocation

const archiveWindow = markRaw({ postMessage(data, targetOrigin) {
  assert.equal(targetOrigin, origin)
  const cloned = structuredClone(data)
  messages.push(cloned)
  hostEvents.get('message')?.({ origin, source: hostWindow.parent, data: cloned })
} })
const libraryWindow = markRaw({ postMessage(data, targetOrigin) { assert.equal(targetOrigin, origin); structuredClone(data) } })
const parentWindow = { postMessage(data, targetOrigin) {
  assert.equal(targetOrigin, origin)
  const cloned = structuredClone(data)
  workspace.receive({ origin, source: archiveWindow, data: cloned })
} }
const hostWindow = { parent: parentWindow, location: { origin }, addEventListener(name, callback) { hostEvents.set(name, callback) } }
const hostDocument = {
  querySelector(selector) { return selector === '.ua-sidebar-top' ? { prepend(button) { backButton = button } } : null },
  createElement() { return { addEventListener(name, handler) { this[name] = handler } } }, addEventListener() {},
  documentElement: { classList: { add(name) { addedClasses.add(name) } } },
}
const host = vm.createContext({ window: hostWindow, document: hostDocument })
vm.runInContext(fs.readFileSync('public/knowledge/archive-host.js', 'utf8'), host)

const storedArchives = new Map()
const mockWindow = {
  location: { origin, hash: '#/tools/domain-knowledge', replace(url) { replacedLocation = new URL(url, origin) } },
  history: {
    pushState(state, title, hash) { this.state = state; mockWindow.location.hash = hash },
    replaceState(state, title, hash) { this.pushState(state, title, hash) },
    back() { backCount++ },
  },
  localStorage: { getItem: key => storedArchives.get(key) ?? null, setItem: (key, value) => storedArchives.set(key, value) },
  setTimeout(callback) { timers.set(++timerId, callback); return timerId },
  clearTimeout(id) { timers.delete(id) }, addEventListener() {}, removeEventListener() {},
}
globalThis.window = mockWindow
const runtime = vm.createContext({ computed, ref, shallowRef, defineEmits: () => () => {}, onMounted() {}, onBeforeUnmount() {}, window: mockWindow, URLSearchParams, KNOWLEDGE_ARCHIVE_HASH, readReconnaissanceArchive, document: { activeElement: { focus() {} } }, console: { error() {} } })
const component = fs.readFileSync('src/views/KnowledgeWorkspace.vue', 'utf8').match(/<script setup>([\s\S]*?)<\/script>/)[1]
vm.runInContext(component.replace(/^import .*$/gm, '').replace('import.meta.env.BASE_URL', JSON.stringify('/')), runtime)
workspace = {
  receive(event) { runtime.event = event; vm.runInContext('receive(event)', runtime) },
  get(expression) { return vm.runInContext(expression, runtime) },
}
runtime.libraryElement = markRaw({ contentWindow: libraryWindow })
runtime.archiveElement = markRaw({ contentWindow: archiveWindow })
vm.runInContext('libraryFrame.value=libraryElement;archiveFrame.value=archiveElement', runtime)

host.initialize = data => { if (failInitialization) throw Error('Rendering failed'); initializedPayload = data }
function connectHost() { vm.runInContext('window.connectArchiveToPortal({initialize})', host) }

workspace.receive({ origin, source: libraryWindow, data: structuredClone(payload) })
assert.equal(isProxy(workspace.get('archive.value')), false)
assert.equal(workspace.get('archiveStatus.value'), 'loading')
connectHost()
assert.equal(initializedPayload.record.id, 'main_route-0002')
assert.equal(initializedPayload.record.name, '联合编队训练航线')
assert.equal(workspace.get('archiveStatus.value'), 'ready')
assert.ok(addedClasses.has('archive-ready'))
assert.equal(timers.size, 0)
assert.equal(messages.filter(m => m.type === 'archive:initialize').length, 1)
vm.runInContext('initializeArchive()', runtime)
assert.equal(messages.filter(m => m.type === 'archive:initialize').length, 1, 'load and ready events do not initialize twice')
assert.match(backButton.innerHTML, /<svg[\s\S]*<span>返回<\/span>/)
backButton.click()
assert.equal(backCount, 1)

workspace.receive({ origin, source: libraryWindow, data: structuredClone(payload) })
failInitialization = true
connectHost()
assert.equal(workspace.get('archiveStatus.value'), 'error')
assert.equal(timers.size, 0)

workspace.receive({ origin, source: libraryWindow, data: structuredClone(payload) })
const timeout = [...timers.values()].at(-1)
timeout()
assert.equal(workspace.get('archiveStatus.value'), 'error')
workspace.receive({ origin: 'https://unrelated.example', source: archiveWindow, data: { type: 'archive:initialized' } })
assert.equal(workspace.get('archiveStatus.value'), 'error')
failInitialization = false
const first = { id: 'FT-260911', name: '多源融合侦察监视机 11', model: '超级空中国王 200T' }
const second = { id: 'source:TRK-260910', name: '侦察目标 729490', model: '幻影 F1CH' }
const sourcePage = `${origin}/fusion/#/multi-source-fusion/sources`
const firstUrl = new URL(saveReconnaissanceArchive(first, [['目标编号', '529895']]), sourcePage)
const secondUrl = new URL(saveReconnaissanceArchive(second, [['目标编号', '729490']]), sourcePage)
assert.equal(firstUrl.pathname, '/')
assert.equal(secondUrl.hash, `${KNOWLEDGE_ARCHIVE_HASH}?target=source%3ATRK-260910`)
for (const [url, record] of [[firstUrl, first], [secondUrl, second]]) {
  mockWindow.location.hash = url.hash
  mockWindow.history.state = null
  workspace.get('onHistory()')
  connectHost()
  assert.deepEqual(initializedPayload.record, record)
  assert.equal(initializedPayload.ontology.id, 'elec_object')
  assert.equal(workspace.get('archiveStatus.value'), 'ready')
  assert.match(backButton.innerHTML, /<span>返回<\/span>/)
}
backButton.click()
assert.equal(replacedLocation.href, sourcePage)
assert.equal(backCount, 1)
mockWindow.location.hash = `${KNOWLEDGE_ARCHIVE_HASH}?target=missing`
workspace.get('onHistory()')
assert.equal(workspace.get('notice.value'), '未找到对应的电子目标档案。')
mockWindow.location.hash = '#/tools/domain-knowledge/object-types'
workspace.get('onHistory()')
assert.equal(mockWindow.location.hash, '#/tools/domain-knowledge')
mockWindow.location.hash = '#/'
workspace.get('onHistory()')
assert.equal(mockWindow.location.hash, '#/')
console.log('通过档案初始化、跨页面目标定位、关闭与异常处理检查。')
