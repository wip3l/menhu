<template>
  <span class="activity-target-glyph" :class="kind" :style="{ '--target-color': target?.color ?? '#58baff' }" aria-hidden="true">
    <svg viewBox="0 0 24 24"><path :d="icon" /></svg>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mdiAccessPoint, mdiAirplane, mdiRadar } from '@mdi/js'
import { entityTargets } from '../mock/entityData'

const props = defineProps<{ id: string }>()
const target = computed(() => entityTargets.find((item) => item.id === props.id))
const kind = computed(() => target.value?.category === '雷达目标' ? '雷达' : target.value?.category === '通信目标' ? '通信' : '电子')
const icon = computed(() => kind.value === '雷达' ? mdiRadar : kind.value === '通信' ? mdiAccessPoint : mdiAirplane)
</script>

<style scoped>
.activity-target-glyph { width: 30px; height: 30px; flex: none; display: grid; place-items: center; color: var(--target-color); background: #0d2a3f; border: 1px solid #315e7c; border-radius: 3px; }
.activity-target-glyph svg { width: 18px; height: 18px; fill: currentColor; }
.activity-target-glyph.雷达 { background: #27302d; border-color: #666747; }
.activity-target-glyph.通信 { background: #123738; border-color: #377879; }
</style>
