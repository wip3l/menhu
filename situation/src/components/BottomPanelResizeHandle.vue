<template>
  <div ref="handleElement" class="bottom-panel-resize-handle" :class="{ dragging: bottomPanelState.resizing }" role="separator" tabindex="0" aria-label="调整底部面板高度" aria-orientation="horizontal" :aria-valuemin="bottomPanelHeightLimits.minimum" :aria-valuemax="bottomPanelHeightLimits.maximum" :aria-valuenow="bottomPanelHeight" :aria-valuetext="`${bottomPanelHeight}像素`" title="上下拖拽调整高度，也可使用上下方向键" @pointerdown="startResize" @pointermove="resizePanel" @pointerup="stopResize" @pointercancel="stopResize" @lostpointercapture="stopResize" @keydown="resizeByKeyboard"><span /></div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { activeBottomTab, bottomPanelHeight, bottomPanelHeightLimits, bottomPanelState, setBottomPanelHeight } from '../stores/bottomPanelStore'

const handleElement = ref<HTMLElement | null>(null)
let pointerId: number | null = null
let startY = 0
let startHeight = 0

function startResize(event: PointerEvent) {
  if (event.button !== 0 || pointerId !== null) return
  event.preventDefault()
  pointerId = event.pointerId
  startY = event.clientY
  startHeight = bottomPanelHeight.value
  handleElement.value?.setPointerCapture(event.pointerId)
  bottomPanelState.resizing = true
  window.addEventListener('blur', stopResize)
}
function resizePanel(event: PointerEvent) {
  if (event.pointerId !== pointerId) return
  setBottomPanelHeight(startHeight + startY - event.clientY)
}
function stopResize() {
  const previousPointer = pointerId
  pointerId = null
  bottomPanelState.resizing = false
  if (previousPointer !== null && handleElement.value?.hasPointerCapture(previousPointer)) {
    handleElement.value.releasePointerCapture(previousPointer)
  }
  window.removeEventListener('blur', stopResize)
}
function resizeByKeyboard(event: KeyboardEvent) {
  const step = event.shiftKey ? 40 : 16
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const { minimum, maximum } = bottomPanelHeightLimits.value
  setBottomPanelHeight(event.key === 'Home' ? minimum : event.key === 'End' ? maximum : bottomPanelHeight.value + (event.key === 'ArrowUp' ? step : -step))
}
watch(() => [bottomPanelState.expanded, activeBottomTab.value?.id], stopResize, { flush: 'sync' })
onBeforeUnmount(stopResize)
</script>

<style scoped>
.bottom-panel-resize-handle { position: absolute; top: 28px; left: 50%; transform: translateX(-50%); z-index: 12; display: grid; place-items: center; width: 64px; height: 12px; cursor: ns-resize; touch-action: none; user-select: none; border-radius: 4px; }
.bottom-panel-resize-handle span { width: 40px; height: 3px; border-radius: 2px; background: #527d99; transition: background .15s; pointer-events: none; }
.bottom-panel-resize-handle:hover, .bottom-panel-resize-handle.dragging, .bottom-panel-resize-handle:focus-visible { background: #152736; }
.bottom-panel-resize-handle:hover span, .bottom-panel-resize-handle.dragging span, .bottom-panel-resize-handle:focus-visible span { background: #70bcf4; }
.bottom-panel-resize-handle:focus-visible { outline: 1px solid #70bcf4; outline-offset: 1px; }
</style>
