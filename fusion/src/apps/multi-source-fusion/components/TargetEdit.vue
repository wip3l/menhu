<template>
  <custom-dialog
    :title="$t('multiSourceFusion.saveEditTitle')"
    width="min(560px, calc(100vw - 40px))"
    :loading="saving"
    :disabled="saving"
    :confirm-text="$t('multiSourceFusion.saveChanges')"
    append-to-body
    @on-close="close"
    @on-confirm="save"
  >
    <template #title
      ><span class="fs16">{{ $t('multiSourceFusion.saveEditTitle') }}</span></template
    >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item :label="$t('multiSourceFusion.targetId')"
        ><custom-input :model-value="target.id" disabled
      /></el-form-item>
      <el-form-item :label="$t('multiSourceFusion.targetName')" prop="name"
        ><custom-input
          v-model="form.name"
          :placeholder="$t('multiSourceFusion.enterTargetName')"
          :maxlength="80"
      /></el-form-item>
      <el-form-item :label="$t('multiSourceFusion.targetCategory')" prop="category"
        ><custom-select
          v-model="form.category"
          :placeholder="$t('multiSourceFusion.chooseCategory')"
          style="width: 100%"
          :filterable="false"
          ><el-option
            v-for="option in targetCategories"
            :key="option.value"
            :label="$t(option.label)"
            :value="option.value" /></custom-select
      ></el-form-item>
      <el-form-item :label="$t('multiSourceFusion.targetModel')"
        ><custom-input
          v-model="form.model"
          :placeholder="$t('multiSourceFusion.enterModel')"
          :maxlength="100"
      /></el-form-item>
      <el-form-item :label="$t('multiSourceFusion.remark')"
        ><custom-textarea
          v-model="form.remark"
          :placeholder="$t('multiSourceFusion.editRemarkPlaceholder')"
          :rows="3"
          :maxlength="500"
          show-word-limit
      /></el-form-item>
    </el-form>
    <el-alert :title="$t('multiSourceFusion.editNotice')" type="info" :closable="false" show-icon />
  </custom-dialog>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import CustomDialog from '@/components/CustomUI/CustomDialog.vue'
import CustomInput from '@/components/CustomUI/CustomInput.vue'
import CustomSelect from '@/components/CustomUI/CustomSelect.vue'
import CustomTextarea from '@/components/CustomUI/CustomTextarea.vue'
import { targetCategories } from '../data/demo.js'
import { fusionService } from '../services/fusion.js'
import { targetNameLabel, translateValue } from '../utils/format.js'

const props = defineProps({ target: { type: Object, required: true } })
const { t } = useI18n()
const emit = defineEmits(['close', 'saved'])
const initialName = targetNameLabel(props.target.name)
const initialModel = translateValue(props.target.model)
const form = reactive({
  name: initialName,
  category: props.target.category,
  model: initialModel,
  remark: props.target.remark || '',
})
const formRef = ref()
const saving = ref(false)
const rules = computed(() => ({
  name: [
    {
      required: true,
      whitespace: true,
      message: t('multiSourceFusion.nameRequired'),
      trigger: 'blur',
    },
  ],
  category: [
    { required: true, message: t('multiSourceFusion.categoryRequired'), trigger: 'change' },
  ],
}))
const close = () => {
  if (!saving.value) emit('close')
}
const save = async () => {
  if (saving.value) return
  if (!(await formRef.value.validate().catch(() => false))) return
  saving.value = true
  try {
    const values = {
      ...form,
      name: form.name === initialName ? props.target.name : form.name,
      model: form.model === initialModel ? props.target.model : form.model,
    }
    const result = await fusionService.saveTarget(props.target.id, values)
    ElMessage.success(t('multiSourceFusion.updated'))
    emit('saved', result)
  } catch (cause) {
    ElMessage.error(t(cause.message || 'multiSourceFusion.saveFailed'))
  } finally {
    saving.value = false
  }
}
</script>
