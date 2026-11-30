// Exercise the real Vue state and both sides of the iframe initialization protocol.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import { ref, shallowRef, markRaw, isProxy } from 'vue'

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
  querySelector(selector) { return selector === '.ua-chrome-left' ? { prepend() {} } : null },
  createElement() { return { addEventListener() {} } }, addEventListener() {},
  documentElement: { classList: { add(name) { addedClasses.add(name) } } },
}
const host = vm.createContext({ window: hostWindow, document: hostDocument })
vm.runInContext(fs.readFileSync('public/knowledge/archive-host.js', 'utf8'), host)

const mockWindow = {
  location: { origin, hash: '#/tools/domain-knowledge' },
  history: { pushState(state, title, hash) { this.state = state; mockWindow.location.hash = hash }, back() {} },
  setTimeout(callback) { timers.set(++timerId, callback); return timerId },
  clearTimeout(id) { timers.delete(id) }, addEventListener() {}, removeEventListener() {},
}
const runtime = vm.createContext({ ref, shallowRef, defineEmits: () => () => {}, onMounted() {}, onBeforeUnmount() {}, window: mockWindow, document: { activeElement: { focus() {} } }, console: { error() {} } })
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
console.log('PASS: real Vue payload cloning, card-to-archive initialization, ready acknowledgement, duplicate events, error and timeout recovery, origin checks.')
