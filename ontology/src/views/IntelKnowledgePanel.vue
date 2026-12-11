<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

const props = defineProps({
  initialType: { type: String, default: '' },
})
const emit = defineEmits(['back'])

const libraryFrame = ref(null)
const archiveFrame = ref(null)
const archive = shallowRef(null)
const archiveStatus = ref('loading')

let previousFocus
let archiveTimer
let initializationSent = false

const librarySrc = computed(() => {
  const qs = new URLSearchParams({ embedded: '1' })
  if (props.initialType) qs.set('type', props.initialType)
  return `../knowledge/index.html?${qs.toString()}`
})

const archiveSrc = '../knowledge/archive.html?design=final'

function failArchive(error) {
  window.clearTimeout(archiveTimer)
  archiveStatus.value = 'error'
  console.error('Unable to initialize object archive:', error)
}

function initializeArchive() {
  if (!archive.value || !archiveFrame.value || initializationSent) return
  try {
    archiveFrame.value.contentWindow.postMessage(
      {
        type: 'archive:initialize',
        payload: archive.value,
        returnLabel: '返回查询结果',
      },
      window.location.origin
    )
    initializationSent = true
  } catch (error) {
    failArchive(error)
  }
}

function openArchive(payload) {
  previousFocus = document.activeElement
  archive.value = { ...payload, fromReconnaissance: false }
  archiveStatus.value = 'loading'
  initializationSent = false
  window.clearTimeout(archiveTimer)
  archiveTimer = window.setTimeout(() => failArchive('档案初始化超时'), 10000)
}

function closeArchive() {
  window.clearTimeout(archiveTimer)
  initializationSent = false
  archive.value = null
  previousFocus?.focus?.()
  libraryFrame.value?.contentWindow?.postMessage({ type: 'knowledge:restore-focus' }, window.location.origin)
}

function receive(event) {
  if (event.origin !== window.location.origin) return
  if (event.source === libraryFrame.value?.contentWindow) {
    if (event.data?.type === 'knowledge:back') emit('back')
    if (event.data?.type === 'knowledge:archive' && event.data.record && event.data.ontology) {
      openArchive(event.data)
    }
  }
  if (event.source === archiveFrame.value?.contentWindow) {
    if (event.data?.type === 'archive:ready') initializeArchive()
    else if (event.data?.type === 'archive:initialized') {
      window.clearTimeout(archiveTimer)
      archiveStatus.value = 'ready'
    } else if (event.data?.type === 'archive:error') {
      failArchive(event.data.message)
    } else if (event.data?.type === 'archive:close') {
      closeArchive()
    }
  }
}

onMounted(() => {
  window.addEventListener('message', receive)
})

onBeforeUnmount(() => {
  window.clearTimeout(archiveTimer)
  window.removeEventListener('message', receive)
})
</script>

<template>
  <section class="ont-intel-kb" aria-label="情报知识库">
    <div v-show="!archive" class="ont-intel-kb-frame-wrap">
      <iframe
        ref="libraryFrame"
        :key="librarySrc"
        :src="librarySrc"
        title="情报知识库"
        class="ont-intel-kb-frame"
      />
    </div>
    <div
      v-if="archive"
      :key="`${archive.ontology.id}:${archive.record.id}`"
      class="ont-intel-kb-archive"
      aria-label="完整对象档案"
    >
      <iframe
        ref="archiveFrame"
        :src="archiveSrc"
        title="对象档案：属性、影像及专业视图"
        class="ont-intel-kb-frame"
        @load="initializeArchive"
      />
      <div v-if="archiveStatus !== 'ready'" class="ont-intel-kb-status" role="status">
        <p>{{ archiveStatus === 'error' ? '档案暂时无法打开，请返回后重试。' : '正在打开对象档案…' }}</p>
        <el-button v-if="archiveStatus === 'error'" type="primary" @click="closeArchive">返回查询结果</el-button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ont-intel-kb {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #0a1424;
  overflow: hidden;
}
.ont-intel-kb-frame-wrap,
.ont-intel-kb-archive {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  height: 100%;
}
.ont-intel-kb-frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  color-scheme: dark;
}
.ont-intel-kb-status {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: #0a1424;
  color: #8b9cb0;
  font-size: 14px;
}
</style>
