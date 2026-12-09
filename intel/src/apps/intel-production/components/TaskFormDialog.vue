<template>
  <el-dialog
    :model-value="modelValue"
    title="新建分析任务"
    width="680px"
    top="12vh"
    class="task-form-dialog"
    :close-on-click-modal="false"
    append-to-body
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="tfd-body">
      <!-- 1. 选择分析任务类型 -->
      <section class="tfd-section">
        <div class="tfd-sec-head">
          <span class="ip-section-title">选择分析任务类型</span>
          <small class="tfd-sec-hint">点击确认后将进入分析区域与任务参数配置工作台</small>
        </div>
        <div class="tfd-type-grid">
          <button
            v-for="item in TASK_TYPES"
            :key="item.key"
            type="button"
            class="tfd-type-card"
            :class="{ 'is-active': form.type === item.key }"
            :style="{ '--type-color': item.color }"
            @click="selectType(item.key)"
          >
            <span class="tfd-type-icon">
              <i class="iconfont" :class="item.icon"></i>
            </span>
            <div class="tfd-type-info">
              <strong>{{ item.label }}</strong>
              <span>{{ item.desc }}</span>
            </div>
            <i v-if="form.type === item.key" class="iconfont icon-check-circle-fill tfd-type-check"></i>
          </button>
        </div>
      </section>

      <!-- 2. 填写任务名称 -->
      <section class="tfd-section">
        <div class="tfd-sec-head">
          <span class="ip-section-title" :style="{ '--ip-accent': activeTypeMeta.color }">任务名称</span>
          <small class="tfd-sec-hint">确认后即可在地图划定分析区域、调整任务参数并直接发起分析</small>
        </div>
        <div class="tfd-name-box">
          <el-input
            ref="nameInputRef"
            v-model="form.name"
            :placeholder="namePlaceholder"
            maxlength="80"
            clearable
            @keyup.enter="submit"
          />
        </div>
      </section>
    </div>

    <template #footer>
      <div class="tfd-footer">
        <span class="tfd-footer-tip">已选类型：<b :style="{ color: activeTypeMeta.color }">{{ activeTypeMeta.label }}</b></span>
        <div class="tfd-footer-btns">
          <el-button @click="emit('update:modelValue', false)">取消</el-button>
          <el-button type="primary" @click="submit">
            确认
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { TASK_TYPE_MAP, TASK_TYPES } from '../store/tasks.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  presetType: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const nameInputRef = ref(null)

const form = reactive({
  type: 'area',
  name: '',
})

const activeTypeMeta = computed(() => TASK_TYPE_MAP[form.type] || TASK_TYPES[0])

const PLACEHOLDERS = {
  area: '例如：东部边境前沿空域活动热力分析',
  time: '例如：F-16V 东部边境活动时段与周期规律分析',
  route: '例如：卡萨布兰卡方向入出航线与任务航路聚类',
  airport: '例如：摩洛哥主力空军基地100km起降潮汐研判',
  em: '例如：前沿任务区机载雷达开关机与Link16载荷规律',
  commnet: '例如：NET-1107/2318 协同网拓扑与频段规律分析',
}

const namePlaceholder = computed(() => PLACEHOLDERS[form.type] || '请输入分析任务名称')

const initForm = () => {
  form.type = TASK_TYPE_MAP[props.presetType] ? props.presetType : 'area'
  form.name = ''
  nextTick(() => {
    nameInputRef.value?.focus?.()
  })
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) initForm()
  },
  { immediate: true }
)

const selectType = (typeKey) => {
  form.type = typeKey
}

const submit = () => {
  const trimmed = form.name.trim()
  if (!trimmed) {
    ElMessage.warning('请输入任务名称')
    nameInputRef.value?.focus?.()
    return
  }
  emit('confirm', {
    type: form.type,
    name: trimmed,
  })
  emit('update:modelValue', false)
}
</script>

<style scoped>
.tfd-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.tfd-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tfd-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tfd-sec-hint {
  font-size: 12px;
  color: #7d93ab;
}

.tfd-type-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.tfd-type-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 11px;
  border: 1px solid #1c3551;
  border-radius: 5px;
  background: linear-gradient(155deg, #0f1f34 0%, #0a1626 100%);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease;
}
.tfd-type-card:hover {
  border-color: rgba(100, 184, 255, 0.52);
  background: linear-gradient(155deg, #142842 0%, #0d1d31 100%);
}
.tfd-type-card.is-active {
  border-color: var(--type-color, #64b8ff);
  background: linear-gradient(155deg, rgba(100, 184, 255, 0.16) 0%, #0d1d31 100%);
  box-shadow: inset 0 0 0 1px rgba(100, 184, 255, 0.18);
}

.tfd-type-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 4px;
  border: 1px solid color-mix(in srgb, var(--type-color, #64b8ff) 42%, transparent);
  background: color-mix(in srgb, var(--type-color, #64b8ff) 14%, transparent);
  color: var(--type-color, #64b8ff);
}
.tfd-type-icon i {
  font-size: 16px;
}

.tfd-type-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.tfd-type-info strong {
  font-size: 13px;
  font-weight: 500;
  color: #e2ecf5;
}
.tfd-type-info span {
  font-size: 11.5px;
  line-height: 1.45;
  color: #8b9cb0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tfd-type-check {
  position: absolute;
  top: 7px;
  right: 8px;
  font-size: 14px;
  color: var(--type-color, #64b8ff);
}

.tfd-name-box {
  padding: 12px 14px;
  border: 1px solid #182e47;
  border-radius: 5px;
  background: rgba(11, 23, 39, 0.65);
}

.tfd-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.tfd-footer-tip {
  font-size: 12px;
  color: #8b9cb0;
}
.tfd-footer-tip b {
  font-weight: 500;
}
.tfd-footer-btns {
  display: flex;
  gap: 8px;
}
.tfd-footer-btns .el-button + .el-button {
  margin-left: 0;
}

@media (max-width: 720px) {
  .tfd-type-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
