<template>
  <el-input
    ref="eleRef"
    class="custom-input"
    :model-value="modelValue"
    :type="type"
    :maxlength="maxlength"
    @input="handleInput"
    @blur="handleBlur"
    v-bind="$attrs"
  >
    <template v-if="hasPrefix" #prefix>
      <div ref="prefixRef"><slot name="prefix" /></div>
    </template>
    <template v-if="hasSuffix" #suffix>
      <div ref="suffixRef"><slot name="suffix" /></div>
    </template>
    <template v-if="hasPrepend" #prepend>
      <div ref="prependRef"><slot name="prepend" /></div>
    </template>
    <template v-if="hasAppend" #append>
      <div ref="appendRef"><slot name="append" /></div>
    </template>
  </el-input>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  type: { type: String, default: 'text' },
  maxlength: { type: [String, Number], default: 255 },
})
const emit = defineEmits(['update:modelValue', 'input', 'blur'])
if (props.type === 'textarea') throw new Error('Use CustomTextarea instead.')

const handleInput = (value) => {
  emit('update:modelValue', value)
  emit('input', value)
}
const handleBlur = (e) => {
  emit('update:modelValue', props.modelValue?.trim())
  emit('blur', e)
}

const prefixRef = ref()
const hasPrefix = ref(true)
const suffixRef = ref()
const hasSuffix = ref(true)
const prependRef = ref()
const hasPrepend = ref(true)
const appendRef = ref()
const hasAppend = ref(true)
onMounted(() => {
  hasPrefix.value = prefixRef.value?.childElementCount > 0
  hasSuffix.value = suffixRef.value?.childElementCount > 0
  hasPrepend.value = prependRef.value?.childElementCount > 0
  hasAppend.value = appendRef.value?.childElementCount > 0
})

const eleRef = ref()
defineExpose({ eleRef })
</script>

<style scoped lang="scss">
.custom-input.el-input {
}
</style>
