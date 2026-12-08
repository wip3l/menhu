<template>
  <div v-if="ruleCount > 0" class="ust-bar" role="region" aria-label="已生效筛选条件">
    <span class="ust-label">筛选条件：</span>

    <div class="ust-chips">
      <template v-if="isFlatAnd">
        <span v-for="(item, idx) in rules.children" :key="item.id || idx" class="ust-chip">
          <button type="button" class="ust-chip-text" title="点击编辑筛选条件" @click="emit('edit')">
            {{ describeCondition(item, fields) }}
          </button>
          <button
            type="button"
            class="ust-chip-del"
            :title="`移除条件：${describeCondition(item, fields)}`"
            :aria-label="`移除条件：${describeCondition(item, fields)}`"
            @click="removeSingle(idx)"
          >
            <svg viewBox="0 0 24 24"><path :d="mdiClose" /></svg>
          </button>
        </span>
      </template>

      <span v-else class="ust-chip">
        <button type="button" class="ust-chip-text" title="点击编辑筛选条件" @click="emit('edit')">
          {{ summaryText }}
        </button>
        <button
          type="button"
          class="ust-chip-del"
          title="清空筛选条件"
          aria-label="清空筛选条件"
          @click="emit('update:rules', null)"
        >
          <svg viewBox="0 0 24 24"><path :d="mdiClose" /></svg>
        </button>
      </span>
    </div>

    <div class="ust-ops">
      <button type="button" class="ust-link" @click="emit('edit')">编辑条件</button>
      <button type="button" class="ust-link is-muted" @click="emit('update:rules', null)">清空</button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { mdiClose } from '@mdi/js'
import { cloneRules, countConditions, describeCondition, summarizeRules } from '../utils/conditionQuery.js'

const props = defineProps({
  rules: { type: Object, default: null },
  fields: { type: Array, required: true },
})

const emit = defineEmits(['update:rules', 'edit'])

const ruleCount = computed(() => countConditions(props.rules))

const isFlatAnd = computed(() => {
  if (!props.rules || props.rules.logic !== 'and') return false
  return Array.isArray(props.rules.children) && props.rules.children.every((c) => !Array.isArray(c.children))
})

const summaryText = computed(() => summarizeRules(props.rules, props.fields))

const removeSingle = (idx) => {
  const next = cloneRules(props.rules)
  if (!next || !Array.isArray(next.children)) return
  next.children.splice(idx, 1)
  emit('update:rules', next.children.length ? next : null)
}
</script>

<style scoped>
.ust-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  padding: 6px 14px;
  border: 1px solid #1c3551;
  border-radius: 5px;
  background: rgba(11, 23, 38, 0.92);
  flex-shrink: 0;
}
.ust-label {
  font-size: 11.5px;
  color: #8b9cb0;
  white-space: nowrap;
}
.ust-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}
.ust-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 5px 2px 8px;
  border: 1px solid rgba(100, 184, 255, 0.42);
  border-radius: 3px;
  background: rgba(100, 184, 255, 0.14);
  color: #b8dcff;
  font-size: 11.5px;
  line-height: 1.4;
}
.ust-chip-text {
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ust-chip-text:hover {
  color: #ffffff;
  text-decoration: underline;
}
.ust-chip-del {
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: #8abef0;
  cursor: pointer;
  flex-shrink: 0;
}
.ust-chip-del:hover {
  background: rgba(100, 184, 255, 0.24);
  color: #ffffff;
}
.ust-chip-del svg {
  width: 12px;
  height: 12px;
  fill: currentColor;
}
.ust-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.ust-link {
  border: 0;
  padding: 0;
  background: transparent;
  color: #64b8ff;
  font-size: 11.5px;
  cursor: pointer;
}
.ust-link:hover {
  text-decoration: underline;
}
.ust-link.is-muted {
  color: #8b9cb0;
}
.ust-link.is-muted:hover {
  color: #e2ecf5;
}
</style>
