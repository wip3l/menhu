<template>
  <header class="map-toolbar" aria-label="地图工具栏">
    <button
      v-for="item in toolbarItems"
      :key="item.name"
      class="map-tool"
      :class="{ active: mapToolState.activeTool === item.name }"
      :data-tool="item.name"
      type="button"
      :title="item.title || item.name"
      :aria-label="item.title || item.name"
      @click="handleTool(item.name)"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg>
    </button>
  </header>
</template>

<script setup lang="ts">
import {
  mdiDraw,
  mdiLayersTripleOutline,
  mdiMapMarkerPath,
  mdiMapOutline,
  mdiRulerSquare,
  mdiShieldAlertOutline,
  mdiStarOutline,
} from '@mdi/js'
import { mapToolState, selectMapTool, type MapToolName } from '../stores/mapToolStore'

const toolbarItems: Array<{ name: MapToolName; icon: string; title?: string }> = [
  { name: '图层', icon: mdiLayersTripleOutline, title: '战场要素图层' },
  { name: '电子围栏', icon: mdiShieldAlertOutline, title: '电子围栏管理' },
  { name: '关注', icon: mdiStarOutline, title: '关注目标' },
  { name: '标绘', icon: mdiMapMarkerPath, title: '地图标绘' },
  { name: '地图', icon: mdiMapOutline, title: '地图类型与视图' },
  { name: '绘制', icon: mdiDraw, title: '临时绘制' },
  { name: '测量', icon: mdiRulerSquare, title: '空间测量' },
]

function handleTool(name: MapToolName) {
  selectMapTool(name)
}
</script>
