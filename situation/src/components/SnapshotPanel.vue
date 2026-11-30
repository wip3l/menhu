<template>
  <div class="snapshot-panel-content">
    <div class="snapshot-toolbar">
      <div class="snapshot-search"><svg viewBox="0 0 24 24"><path :d="mdiMagnify" /></svg><input v-model.trim="keyword" aria-label="搜索快照" placeholder="搜索名称或描述" /></div>
      <button type="button" class="snapshot-create" @click="openCreate"><svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg>保存快照</button>
    </div>
    <div class="snapshot-date-row">
      <span>保存日期</span>
      <el-date-picker
        v-model="dateRange"
        class="snapshot-date-range"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        format="YYYY-MM-DD"
        value-format="YYYY-MM-DD"
        popper-class="timeline-date-popper snapshot-date-popper"
        :editable="false"
        clearable
        unlink-panels
        aria-label="按保存日期范围筛选快照"
      />
    </div>
    <div class="snapshot-list">
      <div v-if="loadError" class="snapshot-empty">快照列表加载失败，请检查浏览器存储权限</div>
      <div v-else-if="!snapshotState.loaded" class="snapshot-empty">正在加载快照…</div>
      <div v-else-if="!filteredSnapshots.length" class="snapshot-empty">{{ snapshotState.items.length ? '没有符合条件的快照' : '暂无快照，点击“保存快照”记录当前地图' }}</div>
      <article v-for="item in filteredSnapshots" :key="item.id" class="snapshot-card">
        <button type="button" class="snapshot-thumb" :title="`放大查看 ${item.name}`" :aria-label="`放大查看快照 ${item.name}`" @click="openPreview(item)"><img :src="item.imageUrl" :alt="`${item.name}的地图快照`" /><span><svg viewBox="0 0 24 24"><path :d="mdiMagnifyPlusOutline" /></svg>查看大图</span></button>
        <div class="snapshot-card-body">
          <strong :title="item.name">{{ item.name }}</strong>
          <p :title="item.description">{{ item.description || '暂无描述' }}</p>
          <div class="snapshot-card-footer">
            <small>{{ formatTime(item.savedAt) }}</small>
            <div class="snapshot-card-actions">
              <button type="button" class="restore" :title="`恢复“${item.name}”的视图`" :aria-label="`恢复“${item.name}”的视图`" @click="restore(item)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiRestore" /></svg></button>
              <button type="button" class="danger" :title="`删除快照“${item.name}”`" :aria-label="`删除快照“${item.name}”`" @click="remove(item)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDeleteOutline" /></svg></button>
            </div>
          </div>
        </div>
      </article>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="creating" class="snapshot-dialog-backdrop" @click.self="closeCreate">
      <form class="snapshot-dialog snapshot-create-dialog" @submit.prevent="create">
        <header><strong>保存地图快照</strong><button type="button" aria-label="关闭" @click="closeCreate">×</button></header>
        <div class="snapshot-dialog-body"><label for="snapshot-name">快照名称 <em>*</em></label><input id="snapshot-name" v-model.trim="name" maxlength="60" required autofocus placeholder="请输入快照名称" /><label for="snapshot-description">描述 <span>选填</span></label><textarea id="snapshot-description" v-model.trim="description" maxlength="300" rows="3" placeholder="补充本次态势说明"></textarea><p>将保存当前地图范围、层级、图层筛选、目标图标及标绘状态。</p></div>
        <footer><button type="button" @click="closeCreate">取消</button><button type="submit" class="primary" :disabled="snapshotState.busy || !name.trim()">{{ snapshotState.busy ? '正在生成快照…' : '保存快照' }}</button></footer>
      </form>
    </div>
    <div v-if="preview" class="snapshot-dialog-backdrop snapshot-preview-backdrop" @click.self="closePreview">
      <div class="snapshot-preview-dialog" role="dialog" aria-modal="true" :aria-label="`快照大图：${preview.name}`">
        <header><span class="snapshot-preview-title"><strong>{{ preview.name }}</strong><small>{{ formatTime(preview.savedAt) }}</small></span><div class="snapshot-preview-actions"><span class="snapshot-zoom-level">{{ Math.round(previewScale * 100) }}%</span><button type="button" class="snapshot-preview-action" @click="resetPreviewZoom">还原</button><button type="button" class="snapshot-preview-action" @click="downloadPreview"><svg viewBox="0 0 24 24"><path :d="mdiDownloadOutline" /></svg>下载图片</button><button type="button" class="snapshot-preview-close" aria-label="关闭快照大图" @click="closePreview">×</button></div></header>
        <div ref="previewViewport" class="snapshot-preview-viewport" :class="{ zoomed: previewScale > 1, dragging: previewDragging }" @wheel.prevent="zoomPreview" @pointerdown="startPreviewDrag" @pointermove="movePreviewDrag" @pointerup="endPreviewDrag" @pointercancel="endPreviewDrag" @dblclick="resetPreviewZoom"><img ref="previewImage" :src="preview.imageUrl" :alt="`${preview.name}的地图快照大图`" :style="{ transform: `translate(${previewOffsetX}px, ${previewOffsetY}px) scale(${previewScale})` }" draggable="false" /></div>
        <p v-if="preview.description">{{ preview.description }}</p>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { mdiDeleteOutline, mdiDownloadOutline, mdiMagnify, mdiMagnifyPlusOutline, mdiPlus, mdiRestore } from '@mdi/js'
import { applySnapshot, deleteSnapshot, loadSnapshots, saveSnapshot, snapshotState } from '../stores/snapshotStore'
import type { MapSnapshot } from '../types/snapshot'

const keyword = ref('')
const dateRange = ref<[string, string] | null>(null)
const creating = ref(false)
const name = ref('')
const description = ref('')
const preview = ref<MapSnapshot | null>(null)
const previewViewport = ref<HTMLElement | null>(null)
const previewImage = ref<HTMLImageElement | null>(null)
const previewScale = ref(1)
const previewOffsetX = ref(0)
const previewOffsetY = ref(0)
const previewDragging = ref(false)
let dragPointerId: number | null = null
let dragStartX = 0
let dragStartY = 0
let dragOffsetX = 0
let dragOffsetY = 0
const loadError = ref(false)

const filteredSnapshots = computed(() => {
  const query = keyword.value.toLocaleLowerCase('zh-CN')
  return snapshotState.items.filter((item) => {
    const matchesText = !query || `${item.name} ${item.description}`.toLocaleLowerCase('zh-CN').includes(query)
    const savedDate = localDate(item.savedAt)
    const matchesDate = !dateRange.value || (savedDate >= dateRange.value[0] && savedDate <= dateRange.value[1])
    return matchesText && matchesDate
  })
})

onMounted(async () => {
  try { await loadSnapshots() }
  catch { loadError.value = true; ElMessage.error('快照列表加载失败，请检查浏览器存储权限') }
})

function formatTime(value: string) {
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value))
}

function localDate(value: string) {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function openCreate() {
  const now = new Date()
  const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  const time = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`
  name.value = `快照-${day}-${time}`
  description.value = ''
  creating.value = true
}

function openPreview(item: MapSnapshot) {
  resetPreviewZoom()
  preview.value = item
}

function closePreview() {
  previewDragging.value = false
  dragPointerId = null
  preview.value = null
}

function resetPreviewZoom() {
  previewScale.value = 1
  previewOffsetX.value = 0
  previewOffsetY.value = 0
}

function clampPreviewOffset() {
  const viewport = previewViewport.value
  const image = previewImage.value
  if (!viewport || !image) return
  const maxX = Math.max(0, (image.clientWidth * previewScale.value - viewport.clientWidth) / 2)
  const maxY = Math.max(0, (image.clientHeight * previewScale.value - viewport.clientHeight) / 2)
  previewOffsetX.value = Math.max(-maxX, Math.min(maxX, previewOffsetX.value))
  previewOffsetY.value = Math.max(-maxY, Math.min(maxY, previewOffsetY.value))
}

function zoomPreview(event: WheelEvent) {
  const viewport = previewViewport.value
  if (!viewport) return
  const oldScale = previewScale.value
  const nextScale = Math.max(1, Math.min(8, oldScale * Math.exp(-event.deltaY * 0.0015)))
  if (nextScale === oldScale) return
  const bounds = viewport.getBoundingClientRect()
  const focusX = event.clientX - bounds.left - bounds.width / 2
  const focusY = event.clientY - bounds.top - bounds.height / 2
  const ratio = nextScale / oldScale
  previewOffsetX.value = focusX - (focusX - previewOffsetX.value) * ratio
  previewOffsetY.value = focusY - (focusY - previewOffsetY.value) * ratio
  previewScale.value = nextScale
  clampPreviewOffset()
}

function startPreviewDrag(event: PointerEvent) {
  if (previewScale.value <= 1 || event.button !== 0) return
  const viewport = event.currentTarget as HTMLElement
  viewport.setPointerCapture(event.pointerId)
  dragPointerId = event.pointerId
  dragStartX = event.clientX
  dragStartY = event.clientY
  dragOffsetX = previewOffsetX.value
  dragOffsetY = previewOffsetY.value
  previewDragging.value = true
}

function movePreviewDrag(event: PointerEvent) {
  if (dragPointerId !== event.pointerId) return
  previewOffsetX.value = dragOffsetX + event.clientX - dragStartX
  previewOffsetY.value = dragOffsetY + event.clientY - dragStartY
  clampPreviewOffset()
}

function endPreviewDrag(event: PointerEvent) {
  if (dragPointerId !== event.pointerId) return
  const viewport = event.currentTarget as HTMLElement
  if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId)
  dragPointerId = null
  previewDragging.value = false
}

function downloadPreview() {
  const item = preview.value
  if (!item) return
  const link = document.createElement('a')
  link.href = item.imageUrl
  link.download = `${item.name.replace(/[\\/:*?"<>|]/g, '_')}.jpg`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

function closeCreate() {
  if (!snapshotState.busy) creating.value = false
}

async function create() {
  if (!name.value.trim() || snapshotState.busy) return
  try {
    await saveSnapshot(name.value, description.value)
    creating.value = false
    ElMessage.success('快照已保存')
  } catch (error) {
    ElMessage.error(error instanceof Error ? `快照保存失败：${error.message}` : '快照保存失败')
  }
}

async function remove(item: MapSnapshot) {
  try {
    await ElMessageBox.confirm(`确定删除快照“${item.name}”吗？删除后无法恢复。`, '删除快照', { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning', customClass: 'dark-message-box' })
  } catch { return }
  try { await deleteSnapshot(item.id); ElMessage.success('快照已删除') }
  catch { ElMessage.error('删除失败，请稍后重试') }
}

async function restore(item: MapSnapshot) {
  try {
    await ElMessageBox.confirm(`恢复“${item.name}”将替换当前图层筛选与标绘状态，是否继续？`, '恢复快照视图', { confirmButtonText: '恢复', cancelButtonText: '取消', type: 'warning', customClass: 'dark-message-box' })
  } catch { return }
  try { applySnapshot(item); ElMessage.success('已恢复快照视图') }
  catch (error) { ElMessage.error(error instanceof Error ? error.message : '快照恢复失败') }
}
</script>
