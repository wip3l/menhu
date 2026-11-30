<template>
  <el-dialog
    ref="eleRef"
    class="custom-dialog"
    :class="{ 'full-body': fullBody }"
    :model-value="true"
    :title="title"
    align-center
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :style="{ '--dialog-body-height': height }"
    v-bind="$attrs"
    @close="$emit('on-close')"
  >
    <template #header>
      <slot name="title"></slot>
    </template>
    <slot />
    <template v-if="!noFooter" #footer>
      <slot v-if="!customFooter" name="footer">
        <div class="dialog-btn-wrap">
          <div>
            <slot name="footerLeft" />
          </div>
          <div>
            <el-button @click="$emit('on-close')">
              {{ $t('oper.cancel') }}
            </el-button>
            <el-button
              type="primary"
              :loading="loading"
              :disabled="disabled"
              @click="$emit('on-confirm')"
            >
              {{ confirmText || $t('oper.confirm') }}
            </el-button>
          </div>
        </div>
      </slot>
      <slot v-else name="footer" />
    </template>
  </el-dialog>
</template>

<script setup>
import { ref } from 'vue'

defineProps({
  title: { type: String, default: 'Custom Dialog' },
  height: { type: String, default: 'auto' },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  noFooter: { type: Boolean, default: false },
  fullBody: { type: Boolean, default: false },
  customFooter: { type: Boolean, default: false },
  confirmText: { type: String },
})
defineEmits(['on-confirm', 'on-close'])

const eleRef = ref()
defineExpose({ eleRef })
</script>

<style lang="scss">
.custom-dialog {
  padding: 0 !important;
  border-radius: 4px;
  background-color: var(--custom-card-color);
  .el-dialog__header {
    padding: 16px 52px 16px 20px;
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    box-shadow: 0 -1px 0 var(--custom-border-color-light) inset;
    background-color: var(--custom-bg-color-overlay);
    .el-dialog__title {
      font-size: 16px;
      line-height: 24px;
    }
    .el-dialog__headerbtn {
      top: 6px;
    }
  }
  .el-dialog__body {
    height: var(--dialog-body-height);
    padding: 20px;
    overflow: hidden auto;
  }
  &.full-body .el-dialog__body {
    padding: 0;
  }
  .el-dialog__footer {
    padding: 0;
    font-size: 14px;
    border-top: 1px solid var(--custom-border-color-light);
  }
  .el-dialog__close {
    font-size: 20px;
    font-weight: bold;
  }
  .dialog-btn-wrap {
    padding: 14px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
}

.light .custom-dialog {
  background-color: var(--custom-basic-white);
}
</style>
