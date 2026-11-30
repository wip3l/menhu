<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

const emit = defineEmits(['back'])
const libraryFrame = ref(null)
const archiveFrame = ref(null)
// Message payloads must remain plain objects for the iframe's structured clone.
const archive = shallowRef(null)
const archiveStatus = ref('loading')
const notice = ref('')
const base = import.meta.env.BASE_URL
let previousFocus
let archiveTimer
let initializationSent = false
const LIBRARY_HASH = '#/tools/domain-knowledge'
const OBJECT_TYPES_HASH = '#/tools/domain-knowledge/object-types'

function failArchive(error) {
  window.clearTimeout(archiveTimer)
  archiveStatus.value = 'error'
  console.error('Unable to initialize object archive:', error)
}
function initializeArchive() {
  if (!archive.value || !archiveFrame.value || initializationSent) return
  try {
    archiveFrame.value.contentWindow.postMessage({ type: 'archive:initialize', payload: archive.value }, window.location.origin)
    initializationSent = true
  } catch (error) { failArchive(error) }
}

function currentFrameRoute() {
  if (window.location.hash.endsWith('/archive')) return 'archive'
  return window.location.hash === OBJECT_TYPES_HASH ? 'object-types' : 'library'
}
function syncFrameRoute() {
  const route = currentFrameRoute()
  libraryFrame.value?.contentWindow?.postMessage({ type: 'knowledge:route', route: route === 'object-types' ? 'object-types' : 'library' }, window.location.origin)
}
function routeTo(target) {
  const hash = target === 'object-types' ? OBJECT_TYPES_HASH : LIBRARY_HASH
  if (window.location.hash === hash) return
  window.history.pushState({ knowledgeRoute: target }, '', hash)
}

function receive(event) {
  if (event.origin !== window.location.origin) return
  if (event.source === libraryFrame.value?.contentWindow) {
    if (event.data?.type === 'knowledge:back') emit('back')
    if (event.data?.type === 'knowledge:navigate') routeTo(event.data.route === 'object-types' ? 'object-types' : 'library')
    if (event.data?.type === 'knowledge:archive' && event.data.record && event.data.ontology) {
      previousFocus = document.activeElement
      archive.value = event.data
      archiveStatus.value = 'loading'
      initializationSent = false
      window.clearTimeout(archiveTimer)
      archiveTimer = window.setTimeout(() => failArchive('Archive initialization timed out'), 10000)
      window.history.pushState({ knowledgeArchive: true }, '', '#/tools/domain-knowledge/archive')
    }
  }
  if (event.source === archiveFrame.value?.contentWindow && event.data?.type === 'archive:ready') {
    initializeArchive()
  }
  if (event.source === archiveFrame.value?.contentWindow && event.data?.type === 'archive:initialized') {
    window.clearTimeout(archiveTimer)
    archiveStatus.value = 'ready'
  }
  if (event.source === archiveFrame.value?.contentWindow && event.data?.type === 'archive:error') failArchive(event.data.message)
  if (event.source === archiveFrame.value?.contentWindow && event.data?.type === 'archive:close') closeArchive()
}

function returnToLibrary() {
  window.clearTimeout(archiveTimer)
  initializationSent = false
  archive.value = null
  previousFocus?.focus()
  libraryFrame.value?.contentWindow.postMessage({ type: 'knowledge:restore-focus' }, window.location.origin)
}
function closeArchive() {
  if (window.history.state?.knowledgeArchive) window.history.back()
  else returnToLibrary()
}
function onHistory() {
  if (archive.value) {
    if (!window.location.hash.endsWith('/archive')) returnToLibrary()
    return
  }
  syncFrameRoute()
}
onMounted(() => {
  window.addEventListener('message', receive)
  window.addEventListener('popstate', onHistory)
  window.addEventListener('hashchange', onHistory)
  if (window.location.hash.endsWith('/archive')) {
    window.history.replaceState(null, '', '#/tools/domain-knowledge')
    notice.value = '请选择一个对象打开档案。'
  }
})
onBeforeUnmount(() => {
  window.clearTimeout(archiveTimer)
  window.removeEventListener('message', receive)
  window.removeEventListener('popstate', onHistory)
  window.removeEventListener('hashchange', onHistory)
})
</script>

<template>
  <main class="knowledge-workspace">
    <iframe ref="libraryFrame" v-show="!archive" :src="`${base}knowledge/index.html`" title="领域知识库：类型、对象检索与详情" class="knowledge-frame" @load="syncFrameRoute" />
    <section v-if="archive" class="archive-workspace" aria-label="完整对象档案">
      <iframe ref="archiveFrame" :src="`${base}knowledge/archive.html?design=final`" title="对象档案：属性、影像及专业视图" class="knowledge-frame" @load="initializeArchive" />
      <div v-if="archiveStatus !== 'ready'" class="archive-status" role="status">
        <p>{{ archiveStatus === 'error' ? '档案暂时无法打开，请返回后重试。' : '正在打开对象档案…' }}</p>
        <button v-if="archiveStatus === 'error'" type="button" @click="closeArchive">返回查询结果</button>
      </div>
    </section>
    <span v-if="notice && !archive" class="knowledge-notice" role="status" @click="notice = ''">{{ notice }}</span>
  </main>
</template>

<style scoped>
.knowledge-workspace { height: 100dvh; background: #0a1424; position: relative; }
.knowledge-frame { display: block; width: 100%; height: 100%; border: 0; color-scheme: dark; }
.archive-workspace { position: relative; display: flex; flex-direction: column; height: 100%; }
.archive-workspace .knowledge-frame { flex: 1; min-height: 0; }
.archive-status { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #0a1424; color: #8b9cb0; font-size: 14px; }
.archive-status button { border: 1px solid #64b8ff; border-radius: 4px; background: #64b8ff; color: #081525; padding: 6px 14px; font: inherit; cursor: pointer; }
.knowledge-notice { position: absolute; bottom: 20px; right: 24px; padding: 10px 18px; border-radius: 4px; background: #17283f; border: 1px solid #243b57; color: #e2ecf5; font-size: 13px; }
</style>
