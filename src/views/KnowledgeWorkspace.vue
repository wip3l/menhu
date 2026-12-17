<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { KNOWLEDGE_ARCHIVE_HASH, readReconnaissanceArchive } from '../shared/reconnaissance-archive.js'

const emit = defineEmits(['back'])
const libraryFrame = ref(null)
const archiveFrame = ref(null)
// Message payloads must remain plain objects for the iframe's structured clone.
const archive = shallowRef(null)
const archiveReturnLabel = computed(() => archive.value?.fromReconnaissance ? '返回实时侦察' : '返回查询结果')
const archiveStatus = ref('loading')
const notice = ref('')
const base = import.meta.env.BASE_URL
let previousFocus
let archiveTimer
let initializationSent = false
const LIBRARY_HASH = '#/tools/domain-knowledge'

function readInitialType() {
  const [, query = ''] = window.location.hash.split('?')
  return new URLSearchParams(query).get('type') || ''
}
const initialType = ref(readInitialType())
const librarySrc = computed(() =>
  initialType.value ? `${base}knowledge/index.html?type=${encodeURIComponent(initialType.value)}` : `${base}knowledge/index.html`
)

function failArchive(error) {
  window.clearTimeout(archiveTimer)
  archiveStatus.value = 'error'
  console.error('Unable to initialize object archive:', error)
}
function initializeArchive() {
  if (!archive.value || !archiveFrame.value || initializationSent) return
  try {
    archiveFrame.value.contentWindow.postMessage({
      type: 'archive:initialize',
      payload: archive.value,
      returnLabel: archiveReturnLabel.value,
    }, window.location.origin)
    initializationSent = true
  } catch (error) { failArchive(error) }
}

function openArchive(payload, fromReconnaissance = false) {
  previousFocus = document.activeElement
  notice.value = ''
  archive.value = { ...payload, fromReconnaissance }
  archiveStatus.value = 'loading'
  initializationSent = false
  window.clearTimeout(archiveTimer)
  archiveTimer = window.setTimeout(() => failArchive('档案初始化超时'), 10000)
}

function receive(event) {
  if (event.origin !== window.location.origin) return
  if (event.source === libraryFrame.value?.contentWindow) {
    if (event.data?.type === 'knowledge:back') emit('back')
    if (event.data?.type === 'knowledge:archive' && event.data.record && event.data.ontology) {
      openArchive(event.data)
      window.history.pushState({ knowledgeArchive: true }, '', KNOWLEDGE_ARCHIVE_HASH)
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
  if (archive.value?.fromReconnaissance) {
    window.location.replace('./intel/#/multi-source-fusion/sources')
    return
  }
  if (window.history.state?.knowledgeArchive) window.history.back()
  else {
    window.history.replaceState(null, '', LIBRARY_HASH)
    returnToLibrary()
  }
}
function onHistory() {
  const [path, query] = window.location.hash.split('?')
  if (path !== KNOWLEDGE_ARCHIVE_HASH) {
    initialType.value = new URLSearchParams(query).get('type') || ''
  }
  if (path === KNOWLEDGE_ARCHIVE_HASH) {
    const targetId = new URLSearchParams(query).get('target')
    if (archive.value && (!targetId || archive.value.record.id === targetId)) return
    const payload = targetId && readReconnaissanceArchive(targetId)
    if (payload) {
      openArchive(payload, true)
      return
    }
    window.history.replaceState(null, '', LIBRARY_HASH)
    notice.value = targetId ? '未找到对应的电子目标档案。' : '请选择一个对象打开档案。'
  } else if (path.startsWith(`${LIBRARY_HASH}/`)) {
    window.history.replaceState(null, '', LIBRARY_HASH)
  }
  if (archive.value) returnToLibrary()
}
onMounted(() => {
  window.addEventListener('message', receive)
  window.addEventListener('popstate', onHistory)
  window.addEventListener('hashchange', onHistory)
  onHistory()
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
    <div v-show="!archive" class="kw-frame-wrap">
      <iframe ref="libraryFrame" :key="librarySrc" :src="librarySrc" title="情报知识库" class="knowledge-frame" />
    </div>
    <section v-if="archive" :key="`${archive.ontology.id}:${archive.record.id}`" class="archive-workspace" aria-label="完整对象档案">
      <iframe ref="archiveFrame" :src="`${base}knowledge/archive.html?design=final`" title="对象档案：属性、影像及专业视图" class="knowledge-frame" @load="initializeArchive" />
      <div v-if="archiveStatus !== 'ready'" class="archive-status" role="status">
        <p>{{ archiveStatus === 'error' ? '档案暂时无法打开，请返回后重试。' : '正在打开对象档案…' }}</p>
        <button v-if="archiveStatus === 'error'" type="button" @click="closeArchive">{{ archiveReturnLabel }}</button>
      </div>
    </section>
    <span v-if="notice && !archive" class="knowledge-notice" role="status" @click="notice = ''">{{ notice }}</span>
  </main>
</template>

<style scoped>
.knowledge-workspace { height: 100dvh; background: #0a1424; position: relative; display: flex; flex-direction: column; }
.kw-frame-wrap { flex: 1; min-height: 0; }
.knowledge-frame { display: block; width: 100%; height: 100%; border: 0; color-scheme: dark; }
.archive-workspace { position: relative; display: flex; flex-direction: column; height: 100%; }
.archive-workspace .knowledge-frame { flex: 1; min-height: 0; }
.archive-status { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #0a1424; color: #8b9cb0; font-size: 14px; }
.archive-status button { border: 1px solid #64b8ff; border-radius: 4px; background: #64b8ff; color: #081525; padding: 6px 14px; font: inherit; cursor: pointer; }
.knowledge-notice { position: absolute; bottom: 20px; right: 24px; padding: 10px 18px; border-radius: 4px; background: #17283f; border: 1px solid #243b57; color: #e2ecf5; font-size: 14px; }
</style>
