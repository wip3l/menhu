<template>
  <custom-table
    :data="rows"
    :height="height"
    :row-key="rowKey"
    :show-filter="false"
    class="fusion-record-table"
    v-bind="$attrs"
  >
    <template #empty
      ><slot name="empty">{{ $t('multiSourceFusion.noData') }}</slot></template
    >
    <custom-table-column v-for="column in columns" :key="column.prop" v-bind="column">
      <template #header>
        <span :class="{ 'fusion-table-header-nowrap': column.prop === 'memberTotal' }">
          {{ column.label }}
        </span>
      </template>
      <template #default="{ row }">
        <slot :name="column.prop" :row="row"
          ><span>{{ column.format ? column.format(row) : (row[column.prop] ?? '—') }}</span></slot
        >
      </template>
    </custom-table-column>
  </custom-table>
</template>

<script setup>
import CustomTable from '@/components/CustomUI/CustomTable.vue'
import CustomTableColumn from '@/components/CustomUI/CustomTableColumn.vue'

defineProps({
  rows: { type: Array, default: () => [] },
  columns: { type: Array, required: true },
  height: { type: [String, Number], default: '100%' },
})
const rowKey = (row) => `${row.vid || row.id || row.source || ''}-${row.businessTime || row.time || ''}`
</script>
