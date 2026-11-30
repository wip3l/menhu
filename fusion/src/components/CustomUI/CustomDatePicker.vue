<template>
  <el-date-picker
    ref="eleRef"
    class="custom-date-picker"
    popper-class="custom-date-picker-popover"
    :type="type"
    :format="displayFormat"
    :value-format="valueFormat"
    :placeholder="$t(placeholder)"
    :start-placeholder="$t(startPlaceholder)"
    :end-placeholder="$t(endPlaceholder)"
    :prefix-icon="renderIcon('icon-date')"
    :clear-icon="renderIcon('icon-close')"
    v-bind="$attrs"
    @change="handleValueChange"
  />
</template>

<script setup>
import { ref, computed } from 'vue'
import { renderIcon } from '@/utils'

const DISPLAY_FORMAT_MAP = {
  date: 'DD/MM/YYYY',
  dates: 'DD/MM/YYYY',
  daterange: 'DD/MM/YYYY',
  datetime: 'DD/MM/YYYY HH:mm:ss',
  datetimerange: 'DD/MM/YYYY HH:mm:ss',
  month: 'MM/YYYY',
  months: 'MM/YYYY',
  monthrange: 'MM/YYYY',
}

const props = defineProps({
  type: { type: String, default: 'datetimerange' },
  valueFormat: { type: String, default: 'YYYY-MM-DD HH:mm:ss' },
  format: { type: String, default: undefined },
  startPlaceholder: { type: String, default: 'datePicker.startTime' },
  endPlaceholder: { type: String, default: 'datePicker.endTime' },
  placeholder: { type: String, default: 'datePicker.dateTime' },
})
const displayFormat = computed(() => props.format || DISPLAY_FORMAT_MAP[props.type])
const emit = defineEmits(['change'])

const handleValueChange = (value) => {
  const isRange = props.type.endsWith('range')
  const newValue = isRange && !value ? ['', ''] : value
  emit('change', newValue)
}

const eleRef = ref()
defineExpose({ eleRef })
</script>

<style lang="scss">
.custom-date-picker.el-date-editor {
  .el-range-input {
    width: 43%;
  }
  .icon-time {
    font-size: 16px;
  }
  .el-range-separator {
    color: var(--custom-text-color-placeholder);
  }
}
.custom-date-picker-popover.el-popper {
  .el-date-table__row {
    .prev-month,
    .next-month {
      .el-date-table-cell__text {
        color: var(--custom-text-color-disabled);
      }
    }
  }
}
</style>
