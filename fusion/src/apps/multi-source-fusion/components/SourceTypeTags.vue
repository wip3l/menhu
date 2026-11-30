<template>
  <span class="source-types" :class="{ 'is-single-line': singleLine }" :title="singleLine ? fullText : undefined">
    <template v-for="(item, index) in visibleItems" :key="item.type">
      <el-tag size="small" effect="plain" :style="{ color: item.color, borderColor: item.color }">
        {{ $t(item.label) }}
      </el-tag>
      <span v-if="index < visibleItems.length - 1" class="sep">+</span>
    </template>
    <!-- 单行模式下超出 max 的部分收成 +N:表格单元格里换行会把整行撑成两行高,
         导致同一张表的行高参差(接入通道标签最多可到 3 个)。 -->
    <span v-if="overflowCount > 0" class="more">+{{ overflowCount }}</span>
    <span v-if="!items.length" class="muted">—</span>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ingestChannels } from '../services/realtime.js'

// 统一的"来源类型/接入通道"展示组件。
// 各分析页共用同一套通道字典(ingestChannels),保证与"多源对象查看"页的
// 4 类接入通道(电子侦察/雷情/通信侦察/ADS-B)口径完全一致。
const props = defineProps({
  types: { type: Array, default: () => [] },
  // 单行模式:只显示前 max 个,其余折叠为 +N(悬停 title 给出完整清单)
  singleLine: { type: Boolean, default: false },
  max: { type: Number, default: 2 },
})

const { t } = useI18n()

const items = computed(() =>
  [...new Set(props.types)]
    .map((type) => {
      const channel = ingestChannels.find((item) => item.type === type)
      return channel
        ? { type, label: channel.label, color: channel.color }
        : { type, label: `multiSourceFusion.types.${type}`, color: '#9ba8b8' }
    })
    .filter(Boolean)
)

const visibleItems = computed(() =>
  props.singleLine ? items.value.slice(0, Math.max(1, props.max)) : items.value
)
const overflowCount = computed(() =>
  props.singleLine ? Math.max(0, items.value.length - visibleItems.value.length) : 0
)
// 悬停提示:完整的通道中文名清单,避免折叠后信息丢失
const fullText = computed(() => items.value.map((item) => t(item.label)).join(' / '))
</script>

<style scoped>
.source-types {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
/* 单行:禁止换行、不收缩,标签自身也不允许折行 */
.source-types.is-single-line {
  flex-wrap: nowrap;
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
}
.source-types.is-single-line :deep(.el-tag) {
  flex-shrink: 0;
  white-space: nowrap;
}
.source-types .sep {
  opacity: 0.45;
  font-size: 11px;
}
.source-types .more {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 3px;
  background: var(--custom-fill-color-dark);
  color: var(--custom-text-color-secondary);
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
}
.source-types .muted {
  opacity: 0.6;
}
</style>
