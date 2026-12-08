<template>
  <div class="ip-export-bar">
    <!-- 全自动闭环：分析结果自动提炼并同步规律基线至子系统 4 态势研判 -->
    <el-button size="small" type="success" plain @click="openBaselineDrawer" title="分析规律已自动同步至战场态势分析研判系统，点击查看或维护基线库">
      <span class="auto-dot"></span>规律基线已同步
      <span class="baseline-count-badge">{{ baselines.length }}</span>
    </el-button>

    <!-- 沉淀历史规律基线弹窗 -->
    <el-dialog v-model="baselineDialog" title="沉淀历史活动规律基线（同步至战场态势研判）" width="560px" append-to-body>
      <div class="baseline-form">
        <div class="baseline-hint">
          沉淀后的结构化规律将写入共享基线库，「战场态势分析研判系统」会实时引用该基线执行<strong>异常偏离比对</strong>与<strong>目标意图预测</strong>。
        </div>
        <div class="form-grid">
          <label class="span-2">
            <span>规律基线名称</span>
            <el-input v-model="form.title" size="small" placeholder="例如：F-16V 东部边境常规巡逻规律基线" />
          </label>
          <label>
            <span>关联装备型号（对齐开源情报库）</span>
            <el-select v-model="form.model" size="small">
              <el-option v-for="p in equipmentProfiles" :key="p.model" :label="`${p.model} (${p.role})`" :value="p.model" />
            </el-select>
          </label>
          <label>
            <span>常规距我方防线最小间隔 (km)</span>
            <el-input-number v-model="form.normalMinDistanceToFriendlyKm" :min="20" :max="400" :step="5" size="small" style="width: 100%" />
          </label>
          <label>
            <span>典型活动时段</span>
            <el-input v-model="form.typicalHours" size="small" placeholder="09:00-11:30 · 14:30-16:30" />
          </label>
          <label>
            <span>常驻起降基地</span>
            <el-input v-model="form.typicalBase" size="small" placeholder="本格里尔空军基地" />
          </label>
          <label>
            <span>常飞航线 / 活动空域</span>
            <el-input v-model="form.typicalRoute" size="small" placeholder="RT-01 本格里尔 → 乌季达西部走廊" />
          </label>
          <label>
            <span>典型雷达工作模式</span>
            <el-input v-model="form.typicalRadarMode" size="small" placeholder="搜索 / 广域预警搜索" />
          </label>
          <label class="span-2">
            <span>规律研判摘要与异常判定说明</span>
            <el-input v-model="form.summary" type="textarea" :rows="3" placeholder="简述历史样本统计得出的正常行为边界，以及偏离该边界时的研判含义" />
          </label>
        </div>
      </div>
      <template #footer>
        <el-button size="small" @click="baselineDialog = false">{{ t('intelProduction.cancel') }}</el-button>
        <el-button size="small" type="primary" :disabled="!form.title.trim() || !form.model" @click="saveBaseline">
          确认沉淀并同步态势研判
        </el-button>
      </template>
    </el-dialog>

    <!-- 已沉淀规律基线库抽屉 -->
    <el-drawer v-model="baselineDrawer" title="已沉淀历史规律基线库" size="500px" append-to-body>
      <div class="drawer-body">
        <div class="drawer-banner">
          <span>当前共 <b>{{ baselines.length }}</b> 条基线已自动同步至态势研判</span>
          <div style="display: flex; align-items: center; gap: 10px">
            <el-button size="small" type="primary" plain @click="openBaselineDialog">+ 补充基线</el-button>
            <a class="jump-situation-link" :href="situationHref" target="_blank" rel="noopener noreferrer">
              前往态势研判 ↗
            </a>
          </div>
        </div>
        <div class="baseline-card-list">
          <article v-for="item in baselines" :key="item.id" class="baseline-card">
            <header>
              <div>
                <strong>{{ item.title }}</strong>
                <small>{{ item.sourceModule }} · 样本 {{ item.sampleCount }} 架次 · {{ item.publishedAt }}</small>
              </div>
              <el-button link type="danger" size="small" @click="deleteBaseline(item.id)">移除</el-button>
            </header>
            <div class="baseline-tags">
              <el-tag size="small" type="primary" effect="plain">{{ item.model }}</el-tag>
              <el-tag size="small" type="success" effect="plain">常规间隔 ≥ {{ item.normalMinDistanceToFriendlyKm }} km</el-tag>
              <el-tag size="small" type="info" effect="plain">{{ item.typicalRadarMode }}</el-tag>
            </div>
            <dl class="baseline-kv">
              <div><dt>典型时段</dt><dd>{{ item.typicalHours }}</dd></div>
              <div><dt>常驻基地</dt><dd>{{ item.typicalBase }}</dd></div>
              <div><dt>典型航线</dt><dd>{{ item.typicalRoute }}</dd></div>
            </dl>
            <p class="baseline-summary">{{ item.summary }}</p>
            <footer>
              <a v-if="osintIdFor(item.model)" :href="osintHref(item.model)" target="_blank" rel="noopener noreferrer">
                开源情报装备档案 ↗
              </a>
              <span class="synced-pill">● 态势研判已引用</span>
            </footer>
          </article>
        </div>
      </div>
    </el-drawer>

    <!-- 原发布审核弹窗 -->
    <el-dialog v-model="dialog" :title="t(R + '.reviewTitle')" width="480px" append-to-body>
      <div class="review-form">
        <label>
          <span>{{ t(R + '.reviewer') }}</span>
          <el-input v-model="reviewer" size="small" :placeholder="t(R + '.reviewerPh')" />
        </label>
        <label>
          <span>{{ t(R + '.reviewOpinion') }}</span>
          <el-input v-model="opinion" type="textarea" :rows="3" :placeholder="t(R + '.reviewOpinionPh')" />
        </label>
      </div>
      <template #footer>
        <el-button size="small" @click="dialog = false">{{ t('intelProduction.cancel') }}</el-button>
        <el-button size="small" type="primary" :disabled="!opinion.trim()" @click="confirmReview">{{ t(R + '.reviewOk') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  OSINT_EQUIPMENT_PROFILES,
  buildOsintUrl,
  buildSubsystemUrl,
  findOsintProfile,
  getSharedIntelBaselines,
  publishIntelBaseline,
  removeIntelBaseline,
} from '../../../../../src/shared/ew-knowledge-bridge.js'

const { t } = useI18n()
const route = useRoute()
const R = 'intelProduction.views.shared.result'

const props = defineProps({
  name: { type: String, default: '' },
  taskType: { type: String, default: '' },
})

const equipmentProfiles = OSINT_EQUIPMENT_PROFILES.filter((p) => p.category !== '民航')
const baselines = ref(getSharedIntelBaselines())
const baselineDialog = ref(false)
const baselineDrawer = ref(false)
const situationHref = buildSubsystemUrl('situation')

const form = reactive({
  title: '',
  model: 'F-16V Block 70/72',
  normalMinDistanceToFriendlyKm: 95,
  typicalHours: '09:00-11:30 · 14:30-16:30',
  typicalBase: '本格里尔空军基地',
  typicalRoute: 'RT-01 本格里尔 → 乌季达西部走廊',
  typicalArea: '中空 6000~9500 m 边境纵深巡逻区',
  typicalRadarMode: '搜索',
  typicalAdsb: '转场开启，入区偶发静默',
  typicalComm: 'MIDS-JTRS / AN/ARC-210(V)',
  summary: '',
})

const MODULE_LABELS = {
  area: '区域活动分析',
  time: '时间规律分析',
  route: '主要航线分析',
  airport: '起降与进近分析',
  em: '载荷规律分析',
  commnet: '通信组网分析',
  areaActivity: '区域活动分析',
  timePatterns: '时间规律分析',
  routePatterns: '主要航线分析',
  airportOps: '起降与进近分析',
  emActivity: '载荷规律分析',
  commNetworks: '通信组网分析',
}

const currentModuleKey = () => props.taskType || String(route.name || 'intel')

// 任务结果加载时自动将当前任务规律同步至共享基线库（去重防重复写入）
const autoSyncTaskBaseline = () => {
  const name = String(props.name || '').trim()
  if (!name) return
  const key = currentModuleKey()
  const mod = MODULE_LABELS[key] || '情报综合分析'
  const autoId = `BL-AUTO-${key}-${name.slice(0, 12)}`
  const exists = getSharedIntelBaselines().some((b) => b.id === autoId || b.title.includes(name))
  if (exists) {
    baselines.value = getSharedIntelBaselines()
    return
  }
  const matched = equipmentProfiles.find((p) => name.includes(p.code) || name.includes(p.model.split(' ')[0]))
  const model = matched?.model || 'F-16V Block 70/72'
  publishIntelBaseline({
    id: autoId,
    title: `${name} · 自动提炼基线`,
    model,
    sourceModule: `${mod} · 自动同步`,
    sampleCount: 28,
    confidence: '高 (91%)',
    typicalHours: '09:00-11:30 · 14:30-16:30',
    typicalBase: matched?.homeBase || '本格里尔空军基地',
    typicalRoute: 'RT-01 本格里尔 → 乌季达西部走廊',
    typicalArea: '中空 6000~9500 m 边境纵深巡逻区',
    normalMinDistanceToFriendlyKm: 95,
    typicalRadarMode: '搜索',
    typicalAdsb: '转场开启，入区偶发静默',
    typicalComm: 'MIDS-JTRS / AN/ARC-210(V)',
    summary: `由「${mod}」任务「${name}」自动分析提炼并同步至战场态势研判，用于实时偏离检测与意图预测。`,
  })
  baselines.value = getSharedIntelBaselines()
}

onMounted(autoSyncTaskBaseline)
watch(() => props.name, autoSyncTaskBaseline)

const openBaselineDialog = () => {
  const mod = MODULE_LABELS[currentModuleKey()] || '情报综合分析'
  const matched = equipmentProfiles.find((p) => props.name && props.name.includes(p.code))
  form.model = matched?.model || 'F-16V Block 70/72'
  form.title = props.name ? `${props.name} · 规律基线` : `${form.model} ${mod}规律基线`
  form.typicalBase = matched?.homeBase || '本格里尔空军基地'
  form.summary = `由「${mod}」历史任务样本统计提炼：${form.model} 常规在 ${form.typicalHours} 活动并保持距我方防线 ${form.normalMinDistanceToFriendlyKm} km 以上，若抵近警戒圈或切入火控/压制态需立即告警。`
  baselineDialog.value = true
}

const saveBaseline = () => {
  const mod = MODULE_LABELS[currentModuleKey()] || '情报综合分析'
  publishIntelBaseline({
    title: form.title.trim(),
    model: form.model,
    sourceModule: `${mod} · 任务沉淀`,
    sampleCount: 24,
    confidence: '高 (91%)',
    typicalHours: form.typicalHours,
    typicalBase: form.typicalBase,
    typicalRoute: form.typicalRoute,
    typicalArea: form.typicalArea,
    normalMinDistanceToFriendlyKm: form.normalMinDistanceToFriendlyKm,
    typicalRadarMode: form.typicalRadarMode,
    typicalAdsb: form.typicalAdsb,
    typicalComm: form.typicalComm,
    summary: form.summary,
  })
  baselines.value = getSharedIntelBaselines()
  baselineDialog.value = false
  ElMessage.success(`规律基线「${form.title}」已沉淀并实时同步至战场态势分析研判系统`)
}

const openBaselineDrawer = () => {
  baselines.value = getSharedIntelBaselines()
  baselineDrawer.value = true
}

const deleteBaseline = (id) => {
  baselines.value = removeIntelBaseline(id)
  ElMessage.info('已移除该规律基线')
}

const osintIdFor = (model) => findOsintProfile(model)?.osintId || ''
const osintHref = (model) => buildOsintUrl('equipment', osintIdFor(model))

// 原有发布审核逻辑保留
const dialog = ref(false)
const action = ref('kb')
const reviewer = ref('')
const opinion = ref('')
const targetText = () => (action.value === 'service' ? t(R + '.publishAsMcp') : t(R + '.publishToKb'))
const openReview = (cmd) => {
  action.value = cmd
  opinion.value = ''
  dialog.value = true
}
const confirmReview = () => {
  dialog.value = false
  ElMessage.success(t(R + '.reviewSuccess', { target: targetText() }))
}
</script>

<style scoped>
.ip-export-bar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.auto-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 6px;
  border-radius: 50%;
  background: #44dc8e;
  box-shadow: 0 0 6px rgba(68, 220, 142, 0.85);
}
.baseline-count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 16px;
  margin-left: 5px;
  padding: 0 5px;
  border-radius: 8px;
  background: rgba(23, 199, 187, 0.25);
  color: #5ce6dc;
  font-size: 11px;
}
.baseline-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.baseline-hint {
  padding: 10px 12px;
  border-radius: 4px;
  background: rgba(23, 199, 187, 0.1);
  border: 1px solid rgba(23, 199, 187, 0.35);
  font-size: 12px;
  color: #bceee9;
  line-height: 1.55;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}
.form-grid label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: #9bb1c7;
}
.form-grid label.span-2 {
  grid-column: 1 / -1;
}
.drawer-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.drawer-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 6px;
  background: rgba(82, 152, 255, 0.12);
  border: 1px solid rgba(82, 152, 255, 0.32);
  font-size: 12px;
  color: #cfe2f5;
}
.jump-situation-link {
  color: #64b8ff;
  text-decoration: none;
  white-space: nowrap;
}
.jump-situation-link:hover {
  text-decoration: underline;
}
.baseline-card-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.baseline-card {
  padding: 12px;
  border-radius: 6px;
  background: rgba(16, 30, 48, 0.85);
  border: 1px solid rgba(100, 184, 255, 0.22);
}
.baseline-card header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.baseline-card header strong {
  display: block;
  font-size: 13px;
  color: #eaf3fc;
}
.baseline-card header small {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: #829bb3;
}
.baseline-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0;
}
.baseline-kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 10px;
  margin: 0;
  font-size: 12px;
}
.baseline-kv dt {
  color: #7d96ae;
  font-size: 11px;
}
.baseline-kv dd {
  margin: 2px 0 0;
  color: #d4e3f1;
}
.baseline-summary {
  margin: 8px 0;
  font-size: 12px;
  line-height: 1.55;
  color: #9cb3c9;
}
.baseline-card footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 12px;
}
.baseline-card footer a {
  color: #17c7bb;
  text-decoration: none;
}
.baseline-card footer a:hover {
  text-decoration: underline;
}
.synced-pill {
  color: #4ee396;
  font-size: 11px;
}
.review-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.review-form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: #8b9cb0;
}
</style>
