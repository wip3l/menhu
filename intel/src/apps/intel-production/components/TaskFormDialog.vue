<template>
  <el-dialog
    :model-value="modelValue"
    :title="isEdit ? '调整任务参数' : '新建分析任务'"
    width="780px"
    top="6vh"
    class="task-form-dialog"
    :close-on-click-modal="false"
    append-to-body
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="tfd-body">
      <!-- 1. 选择任务类型 -->
      <section class="tfd-section">
        <div class="tfd-sec-head">
          <span class="ip-section-title">选择分析任务类型</span>
          <small v-if="isEdit" class="tfd-sec-hint">编辑模式下保持当前任务类型，可直接调整分析参数</small>
          <small v-else class="tfd-sec-hint">选择类型后，下方将按任务特点展示对应参数配置项</small>
        </div>
        <div class="tfd-type-grid">
          <button
            v-for="item in TASK_TYPES"
            :key="item.key"
            type="button"
            class="tfd-type-card"
            :class="{ 'is-active': form.type === item.key, 'is-disabled': isEdit && form.type !== item.key }"
            :style="{ '--type-color': item.color }"
            :disabled="isEdit && form.type !== item.key"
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

      <!-- 2. 基础信息（任务名称 + 时间范围） -->
      <section class="tfd-section">
        <div class="tfd-sec-head">
          <span class="ip-section-title" :style="{ '--ip-accent': activeTypeMeta.color }">基础信息与时间范围</span>
          <div class="tfd-presets">
            <button type="button" @click="applyTimePreset('30d')">近30天</button>
            <button type="button" @click="applyTimePreset('90d')">近90天</button>
            <button type="button" @click="applyTimePreset('180d')">近半年</button>
          </div>
        </div>
        <div class="tfd-grid cols-2">
          <div class="tfd-field">
            <label>任务名称 <i class="req">*</i></label>
            <el-input
              v-model="form.name"
              :placeholder="namePlaceholder"
              maxlength="80"
              clearable
            />
          </div>
          <div class="tfd-field">
            <label>分析时间范围 <i class="req">*</i></label>
            <el-date-picker
              v-model="form.params.timeRange"
              type="daterange"
              value-format="YYYY-MM-DD"
              range-separator="~"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              style="width: 100%"
            />
          </div>
        </div>
      </section>

      <!-- 3. 专属任务参数（随所选任务类型动态切换） -->
      <section class="tfd-section">
        <div class="tfd-sec-head">
          <span class="ip-section-title" :style="{ '--ip-accent': activeTypeMeta.color }">
            {{ activeTypeMeta.label }} · 专项参数配置
          </span>
          <small class="tfd-sec-hint">未填写的筛选维度默认覆盖全量数据</small>
        </div>

        <!-- ① 区域活动分析 -->
        <div v-if="form.type === 'area'" class="tfd-grid cols-2">
          <div class="tfd-field span-2">
            <label>监测区域 <i class="req">*</i></label>
            <el-select
              v-model="form.params.areaIds"
              multiple
              collapse-tags
              collapse-tags-tooltip
              placeholder="选择分析区域（支持多选）"
              style="width: 100%"
            >
              <el-option
                v-for="a in taskStore.areas"
                :key="a.id"
                :label="`${a.name} (${a.kind === 'task' ? '任务区域' : '普通区域'})`"
                :value="a.id"
              >
                <div class="tfd-opt-row">
                  <span>{{ a.name }}</span>
                  <el-tag size="small" :type="a.kind === 'task' ? 'danger' : 'info'" effect="plain">
                    {{ a.kind === 'task' ? (a.taskKind || '任务区域') : '普通区域' }}
                  </el-tag>
                </div>
              </el-option>
            </el-select>
          </div>
          <div class="tfd-field">
            <label>目标类型筛选</label>
            <el-select
              v-model="form.params.targetTypes"
              multiple
              collapse-tags
              collapse-tags-tooltip
              clearable
              placeholder="默认全类型目标"
              style="width: 100%"
              @change="syncModelsWithTypes"
            >
              <el-option v-for="tp in TARGET_TYPES" :key="tp" :label="tp" :value="tp" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>目标型号筛选</label>
            <el-select
              v-model="form.params.targetModels"
              multiple
              collapse-tags
              collapse-tags-tooltip
              clearable
              placeholder="默认全部型号"
              style="width: 100%"
            >
              <el-option v-for="m in availableModels" :key="m" :label="m" :value="m" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>国家/地区</label>
            <el-select v-model="form.params.country" clearable placeholder="全部国家/地区" style="width: 100%">
              <el-option v-for="c in COUNTRIES" :key="c" :label="c" :value="c" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>周期对比方式</label>
            <el-select v-model="form.params.compareMode" style="width: 100%">
              <el-option v-for="c in COMPARE_MODES" :key="c.value" :label="c.label" :value="c.value" />
            </el-select>
          </div>
        </div>

        <!-- ② 时间规律分析 -->
        <div v-else-if="form.type === 'time'" class="tfd-grid cols-2">
          <div class="tfd-field">
            <label>目标类型筛选</label>
            <el-select
              v-model="form.params.targetTypes"
              multiple
              collapse-tags
              collapse-tags-tooltip
              clearable
              placeholder="默认全类型目标"
              style="width: 100%"
              @change="syncModelsWithTypes"
            >
              <el-option v-for="tp in TARGET_TYPES" :key="tp" :label="tp" :value="tp" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>目标型号筛选</label>
            <el-select
              v-model="form.params.targetModels"
              multiple
              collapse-tags
              collapse-tags-tooltip
              clearable
              placeholder="默认全部型号"
              style="width: 100%"
            >
              <el-option v-for="m in availableModels" :key="m" :label="m" :value="m" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>限定区域（可选）</label>
            <el-select
              v-model="form.params.areaIds"
              multiple
              collapse-tags
              clearable
              placeholder="不限区域（全战区）"
              style="width: 100%"
            >
              <el-option v-for="a in taskStore.areas" :key="a.id" :label="a.name" :value="a.id" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>国家/地区</label>
            <el-select v-model="form.params.country" clearable placeholder="全部国家/地区" style="width: 100%">
              <el-option v-for="c in COUNTRIES" :key="c" :label="c" :value="c" />
            </el-select>
          </div>
          <div class="tfd-field span-2">
            <label>时间对比维度</label>
            <el-radio-group v-model="form.params.compareMode">
              <el-radio-button v-for="c in COMPARE_MODES" :key="c.value" :value="c.value">
                {{ c.label }}
              </el-radio-button>
            </el-radio-group>
          </div>
        </div>

        <!-- ③ 主要航线分析 -->
        <div v-else-if="form.type === 'route'" class="tfd-grid cols-2">
          <div class="tfd-field span-2">
            <label>航线归口类型</label>
            <el-checkbox-group v-model="form.params.routeCategories">
              <el-checkbox v-for="c in ROUTE_CATEGORIES" :key="c" :value="c">{{ c }}</el-checkbox>
            </el-checkbox-group>
          </div>
          <div class="tfd-field">
            <label>目标类型筛选</label>
            <el-select
              v-model="form.params.targetTypes"
              multiple
              collapse-tags
              clearable
              placeholder="默认全类型目标"
              style="width: 100%"
              @change="syncModelsWithTypes"
            >
              <el-option v-for="tp in TARGET_TYPES" :key="tp" :label="tp" :value="tp" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>目标型号筛选</label>
            <el-select
              v-model="form.params.targetModels"
              multiple
              collapse-tags
              clearable
              placeholder="默认全部型号"
              style="width: 100%"
            >
              <el-option v-for="m in availableModels" :key="m" :label="m" :value="m" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>关联区域范围</label>
            <el-select
              v-model="form.params.areaIds"
              multiple
              collapse-tags
              clearable
              placeholder="不限区域（全战区航线）"
              style="width: 100%"
            >
              <el-option v-for="a in taskStore.areas" :key="a.id" :label="a.name" :value="a.id" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>聚类最小航次阈值</label>
            <el-input-number v-model="form.params.minSorties" :min="5" :max="100" :step="5" style="width: 100%" />
          </div>
        </div>

        <!-- ④ 起降与进近分析 -->
        <div v-else-if="form.type === 'airport'" class="tfd-grid cols-2">
          <div class="tfd-field span-2">
            <label>分析空军基地（留空则覆盖全部 9 座基地）</label>
            <el-select
              v-model="form.params.airportNames"
              multiple
              collapse-tags
              collapse-tags-tooltip
              clearable
              placeholder="全部 9 座空军基地"
              style="width: 100%"
            >
              <el-option
                v-for="ap in AIRPORT_BASES"
                :key="ap.icao"
                :label="`${ap.name} (${ap.icao})`"
                :value="ap.name"
              >
                <div class="tfd-opt-row">
                  <span>{{ ap.name }} ({{ ap.icao }})</span>
                  <el-tag size="small" :type="ap.status === '高频演训' ? 'danger' : 'success'" effect="plain">
                    {{ ap.status }}
                  </el-tag>
                </div>
              </el-option>
            </el-select>
          </div>
          <div class="tfd-field">
            <label>机场辐射半径 (km)：<b class="mono" style="color: #64b8ff">{{ form.params.radiusKm }} km</b></label>
            <el-slider v-model="form.params.radiusKm" :min="20" :max="250" :step="10" />
          </div>
          <div class="tfd-field">
            <label>起降机型筛选</label>
            <el-select
              v-model="form.params.targetTypes"
              multiple
              collapse-tags
              clearable
              placeholder="全部起降机型"
              style="width: 100%"
            >
              <el-option v-for="tp in TARGET_TYPES" :key="tp" :label="tp" :value="tp" />
            </el-select>
          </div>
        </div>

        <!-- ⑤ 载荷规律分析 -->
        <div v-else-if="form.type === 'em'" class="tfd-grid cols-2">
          <div class="tfd-field span-2">
            <label>分析载荷类型 <i class="req">*</i></label>
            <el-checkbox-group v-model="form.params.payloadTypes">
              <el-checkbox value="radar">雷达辐射源（开关机热力 / 工作模式 / RF·PRI·PW）</el-checkbox>
              <el-checkbox value="comm">通信载荷（调制样式 / 工作频率 / 带宽 / 跳频规律）</el-checkbox>
            </el-checkbox-group>
          </div>
          <div class="tfd-field">
            <label>目标类型筛选</label>
            <el-select
              v-model="form.params.targetTypes"
              multiple
              collapse-tags
              clearable
              placeholder="默认全类型目标"
              style="width: 100%"
              @change="syncModelsWithTypes"
            >
              <el-option v-for="tp in TARGET_TYPES" :key="tp" :label="tp" :value="tp" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>目标型号筛选</label>
            <el-select
              v-model="form.params.targetModels"
              multiple
              collapse-tags
              clearable
              placeholder="默认全部型号"
              style="width: 100%"
            >
              <el-option v-for="m in availableModels" :key="m" :label="m" :value="m" />
            </el-select>
          </div>
          <template v-if="form.params.payloadTypes.includes('radar')">
            <div class="tfd-field">
              <label>雷达工作模式</label>
              <el-select
                v-model="form.params.radarModes"
                multiple
                collapse-tags
                clearable
                placeholder="全部雷达模式"
                style="width: 100%"
              >
                <el-option v-for="m in RADAR_MODES" :key="m" :label="m" :value="m" />
              </el-select>
            </div>
            <div class="tfd-field">
              <label>雷达类型</label>
              <el-select v-model="form.params.radarType" clearable placeholder="全部机载雷达" style="width: 100%">
                <el-option v-for="rtp in RADAR_TYPES" :key="rtp" :label="rtp" :value="rtp" />
              </el-select>
            </div>
          </template>
          <template v-if="form.params.payloadTypes.includes('comm')">
            <div class="tfd-field">
              <label>通信信号类型</label>
              <el-select
                v-model="form.params.commSignals"
                multiple
                collapse-tags
                clearable
                placeholder="全部通信信号"
                style="width: 100%"
              >
                <el-option v-for="s in COMM_SIGNAL_TYPES" :key="s" :label="s" :value="s" />
              </el-select>
            </div>
            <div class="tfd-field">
              <label>传输体制</label>
              <el-select v-model="form.params.fixHop" clearable placeholder="定频 + 跳频" style="width: 100%">
                <el-option v-for="fh in FIXED_HOP_MODES" :key="fh" :label="fh" :value="fh" />
              </el-select>
            </div>
          </template>
          <div class="tfd-field">
            <label>限定区域（可选）</label>
            <el-select
              v-model="form.params.areaIds"
              multiple
              collapse-tags
              clearable
              placeholder="不限区域"
              style="width: 100%"
            >
              <el-option v-for="a in taskStore.areas" :key="a.id" :label="a.name" :value="a.id" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>关联航线（可选）</label>
            <el-select v-model="form.params.routeId" clearable placeholder="不限航线" style="width: 100%">
              <el-option v-for="rt in ROUTES" :key="rt.id" :label="`${rt.id} · ${rt.name}`" :value="rt.id" />
            </el-select>
          </div>
        </div>

        <!-- ⑥ 通信组网分析 -->
        <div v-else-if="form.type === 'commnet'" class="tfd-grid cols-2">
          <div class="tfd-field">
            <label>通信网编号</label>
            <el-select
              v-model="form.params.netIds"
              multiple
              collapse-tags
              clearable
              placeholder="全部通信网 (5网)"
              style="width: 100%"
            >
              <el-option v-for="n in COMM_NETS" :key="n.id" :label="`${n.id} (${n.allMembers.length}成员)`" :value="n.id" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>关注频段</label>
            <el-select
              v-model="form.params.freqBands"
              multiple
              collapse-tags
              clearable
              placeholder="全频段（VHF/UHF/L/Ku）"
              style="width: 100%"
            >
              <el-option v-for="b in FREQ_BANDS" :key="b" :label="b" :value="b" />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>指定通信目标（可选）</label>
            <el-select
              v-model="form.params.commTargetIds"
              multiple
              collapse-tags
              filterable
              clearable
              placeholder="全部通信目标成员"
              style="width: 100%"
            >
              <el-option
                v-for="c in COMM_TARGETS"
                :key="c.id"
                :label="`${c.id} · ${c.ownerModel}`"
                :value="c.id"
              />
            </el-select>
          </div>
          <div class="tfd-field">
            <label>限定区域（可选）</label>
            <el-select
              v-model="form.params.areaIds"
              multiple
              collapse-tags
              clearable
              placeholder="不限区域（全战区）"
              style="width: 100%"
            >
              <el-option v-for="a in taskStore.areas" :key="a.id" :label="a.name" :value="a.id" />
            </el-select>
          </div>
        </div>
      </section>
    </div>

    <template #footer>
      <div class="tfd-footer">
        <span class="tfd-footer-tip">任务创建后可在列表清晰查看所设参数并直接进入分析结果</span>
        <div class="tfd-footer-btns">
          <el-button @click="emit('update:modelValue', false)">取消</el-button>
          <el-button v-if="!isEdit" @click="submit(false)">仅保存任务</el-button>
          <el-button type="primary" @click="submit(true)">
            <i class="iconfont icon-analysis"></i>
            {{ isEdit ? '保存并重新分析' : '创建并立即分析' }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  AIRPORT_BASES,
  ALL_MODELS,
  COMM_SIGNAL_TYPES,
  COMPARE_MODES,
  FREQ_BANDS,
  RADAR_MODES,
  ROUTE_CATEGORIES,
  TASK_TYPE_MAP,
  TASK_TYPES,
  TARGET_TYPES,
  defaultParamsForType,
  taskStore,
} from '../store/tasks.js'
import {
  COMM_NETS,
  COMM_TARGETS,
  COUNTRIES,
  FIXED_HOP_MODES,
  MODELS,
  RADAR_TYPES,
  ROUTES,
} from '../data/world.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  editTask: { type: Object, default: null },
  presetType: { type: String, default: '' },
  presetAreaId: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'saved'])

const isEdit = computed(() => Boolean(props.editTask?.id))

const form = reactive({
  type: 'area',
  name: '',
  params: defaultParamsForType('area'),
})

const activeTypeMeta = computed(() => TASK_TYPE_MAP[form.type] || TASK_TYPES[0])

const PLACEHOLDERS = {
  area: '例如：任务区域A1 战斗机/侦察机空域热力分析',
  time: '例如：F-16V 东部边境活动时段与周期规律分析',
  route: '例如：卡萨布兰卡方向入出航线与任务航路聚类',
  airport: '例如：摩洛哥主力空军基地100km起降潮汐研判',
  em: '例如：任务区A1 机载雷达开关机与Link16载荷规律',
  commnet: '例如：NET-1107/2318 协同网拓扑与频段规律分析',
}

const namePlaceholder = computed(() => PLACEHOLDERS[form.type] || '请输入分析任务名称')

const availableModels = computed(() => {
  if (!form.params.targetTypes?.length) return ALL_MODELS
  return [...new Set(form.params.targetTypes.flatMap((t) => MODELS[t] || []))]
})

const syncModelsWithTypes = () => {
  const allowed = new Set(availableModels.value)
  form.params.targetModels = (form.params.targetModels || []).filter((m) => allowed.has(m))
}

const initForm = () => {
  if (props.editTask) {
    form.type = props.editTask.type
    form.name = props.editTask.name
    form.params = {
      ...defaultParamsForType(props.editTask.type),
      ...JSON.parse(JSON.stringify(props.editTask.params || {})),
    }
    return
  }
  const initType = TASK_TYPE_MAP[props.presetType] ? props.presetType : 'area'
  form.type = initType
  form.name = ''
  form.params = defaultParamsForType(initType)
  if (props.presetAreaId) {
    form.params.areaIds = [props.presetAreaId]
    const area = taskStore.areas.find((a) => a.id === props.presetAreaId)
    if (area) form.name = `${area.name} 空域活动规律分析`
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) initForm()
  },
  { immediate: true }
)

const selectType = (typeKey) => {
  if (isEdit.value || form.type === typeKey) return
  const prevRange = form.params.timeRange
  form.type = typeKey
  form.params = defaultParamsForType(typeKey)
  if (Array.isArray(prevRange) && prevRange.length === 2) {
    form.params.timeRange = [...prevRange]
  }
}

const applyTimePreset = (key) => {
  if (key === '30d') form.params.timeRange = ['2026-09-01', '2026-09-30']
  else if (key === '90d') form.params.timeRange = ['2026-07-01', '2026-09-30']
  else form.params.timeRange = ['2026-04-01', '2026-09-30']
}

const submit = (runNow) => {
  if (!form.name.trim()) {
    ElMessage.warning('请输入任务名称')
    return
  }
  if (!Array.isArray(form.params.timeRange) || form.params.timeRange.length !== 2) {
    ElMessage.warning('请选择分析时间范围')
    return
  }
  if (form.type === 'area' && !form.params.areaIds?.length) {
    ElMessage.warning('请至少选择一个监测区域')
    return
  }
  if (form.type === 'em' && !form.params.payloadTypes?.length) {
    ElMessage.warning('请至少选择一种载荷类型（雷达或通信）')
    return
  }
  if (form.type === 'route' && !form.params.routeCategories?.length) {
    form.params.routeCategories = [...ROUTE_CATEGORIES]
  }
  emit('saved', {
    id: props.editTask?.id || '',
    type: form.type,
    name: form.name.trim(),
    params: JSON.parse(JSON.stringify(form.params)),
    runNow,
  })
  emit('update:modelValue', false)
}
</script>

<style scoped>
.tfd-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-height: 70vh;
  overflow-y: auto;
  padding-right: 4px;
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

.tfd-presets {
  display: flex;
  gap: 6px;
}
.tfd-presets button {
  padding: 2px 8px;
  border: 1px solid #243b57;
  border-radius: 3px;
  background: #0d1b2c;
  color: #9fb4ca;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.16s, color 0.16s;
}
.tfd-presets button:hover {
  border-color: #64b8ff;
  color: #64b8ff;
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
.tfd-type-card:hover:not(:disabled) {
  border-color: rgba(100, 184, 255, 0.52);
  background: linear-gradient(155deg, #142842 0%, #0d1d31 100%);
}
.tfd-type-card.is-active {
  border-color: var(--type-color, #64b8ff);
  background: linear-gradient(155deg, rgba(100, 184, 255, 0.16) 0%, #0d1d31 100%);
  box-shadow: inset 0 0 0 1px rgba(100, 184, 255, 0.18);
}
.tfd-type-card.is-disabled {
  opacity: 0.38;
  cursor: not-allowed;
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

.tfd-grid {
  display: grid;
  gap: 12px 14px;
  padding: 12px 14px;
  border: 1px solid #182e47;
  border-radius: 5px;
  background: rgba(11, 23, 39, 0.65);
}
.tfd-grid.cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.tfd-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.tfd-field.span-2 {
  grid-column: 1 / -1;
}
.tfd-field > label {
  font-size: 12px;
  color: #9fb4ca;
}
.tfd-field > label .req {
  font-style: normal;
  color: #f32f60;
}

.tfd-opt-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tfd-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.tfd-footer-tip {
  font-size: 12px;
  color: #7d93ab;
}
.tfd-footer-btns {
  display: flex;
  gap: 8px;
}
.tfd-footer-btns .el-button + .el-button {
  margin-left: 0;
}

@media (max-width: 720px) {
  .tfd-type-grid,
  .tfd-grid.cols-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
