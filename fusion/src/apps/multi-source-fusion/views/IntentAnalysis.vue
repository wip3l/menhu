<template>
  <section class="tracking-page" style="--ip-accent: #aa87f5">
    <div class="stat-row">
      <div v-for="item in summary" :key="item.label" class="stat-box">
        <span>{{ item.label }}</span>
        <strong :style="{ color: item.color }">{{ item.value }}</strong>
        <small>{{ item.note }}</small>
      </div>
    </div>

    <!-- 意图分布:只统计"想干什么"(4 类 + 未判定) -->
    <div class="panel">
      <div class="panel-title">
        <span>意图分布</span>
        <span class="muted">意图只答"想干什么" · 身份 / 状态 / 威胁各自独立成轴 · 点击卡片可筛选</span>
      </div>
      <div class="channel-grid intent-cat-grid">
        <div
          v-for="item in distribution"
          :key="item.value"
          class="channel-card"
          :class="{ active: intentFilter === item.value }"
          @click="intentFilter = intentFilter === item.value ? '' : item.value"
        >
          <div class="channel-head">
            <span class="intent-badge" :style="{ background: `${item.color}22`, color: item.color }">
              {{ civilDict.intentTypes[item.value] || item.value }}
            </span>
            <strong style="flex: 1; text-align: right">{{ item.count }}</strong>
          </div>
          <div class="progress-thin">
            <i :style="{ width: `${item.percent}%`, background: item.color }"></i>
          </div>
          <small class="muted">{{ item.percent }}% · 最高威胁{{ civilDict.threats[item.threat] }}</small>
        </div>
      </div>
    </div>

    <!-- 主体:左目标列表 / 右四轴详情 -->
    <div class="two-col intent-main">
      <div class="panel">
        <div class="panel-title">
          <span>选择目标</span>
          <el-tag size="small" type="info">{{ filtered.length }}</el-tag>
        </div>
        <el-input
          v-model="keyword"
          clearable
          size="small"
          placeholder="搜索呼号 / 目标 ID"
          style="margin-bottom: 8px"
        />
        <div class="intent-picker">
          <button
            v-for="item in filtered"
            :key="item.targetId"
            class="picker-item"
            :class="[`threat-${item.threat}`, { selected: selectedId === item.targetId }]"
            @click="selectedId = item.targetId"
          >
            <strong>
              <span
                class="identity-badge"
                :style="{
                  background: `${identityColor(item.identityKind)}22`,
                  color: identityColor(item.identityKind),
                }"
              >
                {{ civilDict.identityKinds[item.identityKind] }}
              </span>
              <span class="picker-id">{{ item.callsign || item.targetId }}</span>
            </strong>
            <p v-if="item.aircraftType">{{ item.aircraftType }} · {{ item.airline }}</p>
            <p v-else class="muted">无广播身份</p>
            <div class="picker-meta">
              <span
                class="intent-badge small"
                :style="{
                  background: `${intentColor(item.intent)}22`,
                  color: intentColor(item.intent),
                }"
              >
                {{ civilDict.intentTypes[item.intent] || item.intent }}
              </span>
              <span class="threat-text" :style="{ color: threatColor(item.threat) }">
                {{ civilDict.threats[item.threat] }}
              </span>
              <span>{{ civilDict.flightPhases[item.phase] }}</span>
            </div>
          </button>
          <el-empty v-if="!filtered.length" description="无匹配目标" :image-size="56" />
        </div>
      </div>

      <div class="intent-detail">
        <template v-if="selected">
          <div class="panel">
            <div class="panel-title">
              <span>{{ selected.callsign || selected.targetId }} · 四轴判定</span>
              <span class="muted">{{ selected.updatedAt }}</span>
            </div>

            <!-- 四轴:每格只答一个问题,互不顶替 -->
            <div class="axis-row">
              <div class="axis-cell" :style="{ '--axis-color': identityColor(selected.identityKind) }">
                <label>{{ civilDict.axisIdentity }}</label>
                <strong>{{ civilDict.identityKinds[selected.identityKind] }}</strong>
                <small>{{ identityNote(selected) }}</small>
              </div>
              <div class="axis-cell" :style="{ '--axis-color': phaseColor(selected.phase) }">
                <label>{{ civilDict.axisPhase }}</label>
                <strong>{{ civilDict.flightPhases[selected.phase] }}</strong>
                <small>
                  {{ selected.features.altitude ?? '—' }} m ·
                  {{ selected.features.verticalSpeed > 0 ? '+' : '' }}{{ selected.features.verticalSpeed }} m/s
                </small>
              </div>
              <div class="axis-cell" :style="{ '--axis-color': intentColor(selected.intent) }">
                <label>{{ civilDict.axisIntent }}</label>
                <strong>{{ civilDict.intentTypes[selected.intent] }}</strong>
                <small>
                  {{ selected.intent === 'undetermined' ? '证据不足' : `置信度 ${(selected.confidence * 100).toFixed(0)}%` }}
                </small>
              </div>
              <div class="axis-cell" :style="{ '--axis-color': threatColor(selected.threat) }">
                <label>{{ civilDict.axisThreat }}</label>
                <strong :style="{ color: threatColor(selected.threat) }">
                  {{ civilDict.threats[selected.threat] }}
                </strong>
                <small>{{ threatNote(selected) }}</small>
              </div>
            </div>

            <div class="verdict-meta verdict-meta--row">
              <span v-if="selected.aircraftType">机型 <b>{{ selected.aircraftType }}</b></span>
              <span v-else>机型 <b class="danger-text">未知</b></span>
              <span>运营人 <b>{{ selected.airline || '—' }}</b></span>
              <span>高度 <b>{{ selected.features.altitude ?? '—' }} m</b></span>
              <span>速度 <b>{{ selected.features.speed ?? '—' }} km/h</b></span>
              <span>距边境 <b>{{ selected.features.borderDistanceKm }} km</b></span>
              <span>航路 <b :class="{ 'danger-text': !selected.features.inRoute }">
                {{ selected.features.inRoute ? '走廊内' : `偏离 ${selected.features.routeDeviation} km` }}
              </b></span>
            </div>

            <!-- 态势威胁:与意图解耦,单独提示 -->
            <div v-if="selected.threats.length" class="threat-list">
              <div
                v-for="threat in selected.threats"
                :key="threat.type"
                class="threat-row"
                :style="{ borderColor: `${threatColor(threat.level)}66` }"
              >
                <span class="threat-tag" :style="{ background: `${threatColor(threat.level)}22`, color: threatColor(threat.level) }">
                  {{ threat.title }}
                </span>
                <span class="threat-detail">{{ threat.detail }}</span>
              </div>
            </div>

            <!-- 推理依据:命中规则,可展开看逐项证据 -->
            <div class="rule-head">
              <span>意图推理依据</span>
              <span class="muted">意图规则库 {{ ruleCount }} 条 · 按证据分排序</span>
            </div>
            <div class="rule-list">
              <div
                v-for="(rule, index) in selected.rules"
                :key="rule.id"
                class="rule-card"
                :class="{ primary: index === 0 && rule.qualified }"
              >
                <button type="button" class="rule-line" @click="toggleRule(rule.id)">
                  <span class="rule-id">{{ rule.id }}</span>
                  <span class="rule-name">{{ rule.name }}</span>
                  <span class="rule-dim">{{ civilDict.dimensions[rule.dimension] || rule.dimension }}</span>
                  <span class="rule-score">证据分 {{ rule.score.toFixed(2) }}</span>
                  <span class="rule-toggle">{{ expandedRule === rule.id ? '−' : '+' }}</span>
                </button>
                <p class="rule-reason">{{ rule.reason }}</p>
                <div v-if="expandedRule === rule.id" class="evidence-list">
                  <div v-for="ev in rule.evidence" :key="ev.label" class="evidence-row">
                    <span class="ev-label">{{ ev.label }}</span>
                    <span class="ev-observed">{{ ev.observed }}</span>
                    <span class="ev-expected">判据 {{ ev.expected }}</span>
                    <span class="ev-flag" :class="ev.pass ? 'ok' : 'fail'">
                      {{ ev.pass ? '符合' : '不符合' }}
                    </span>
                  </div>
                </div>
              </div>
              <el-empty
                v-if="!selected.rules.length"
                description="无意图规则适用 —— 现有证据不足以支撑任何一类意图，结论为未判定"
                :image-size="48"
              />
            </div>

            <!-- 判定输入 -->
            <div class="rule-head">
              <span>判定输入特征</span>
            </div>
            <div class="feature-grid">
              <div class="feature-item">
                <label>身份三源一致度</label>
                <span :style="{ color: selected.identity.suspected ? '#ef7777' : '#17c7bb' }">
                  {{ selected.identity.available
                    ? selected.identity.suspected
                      ? `${selected.identity.failedCount} 项冲突`
                      : '三项一致'
                    : '无广播身份，不适用' }}
                </span>
              </div>
              <div class="feature-item">
                <label>ADS-B 链路</label>
                <span :style="{ color: selected.features.adsbValid ? '#17c7bb' : '#ef7777' }">
                  {{ selected.features.adsbValid
                    ? '广播正常'
                    : selected.features.adsbGapSeconds == null
                      ? '从未收到广播'
                      : `中断 ${selected.features.adsbGapSeconds} s` }}
                </span>
              </div>
              <div class="feature-item">
                <label>轨迹累计转弯</label>
                <span>{{ selected.features.turn?.totalTurn ?? 0 }}° / {{ selected.features.turn?.points ?? 0 }} 点</span>
              </div>
              <div class="feature-item">
                <label>管制空域</label>
                <span :style="{ color: selected.features.restrictedArea ? '#ef7777' : '#17c7bb' }">
                  {{ selected.features.restrictedArea ? selected.features.restrictedArea.name : '未进入' }}
                </span>
              </div>
              <div v-if="selected.features.groundFireControl" class="feature-item">
                <label>被地面火控照射</label>
                <span class="danger-text">
                  {{ selected.features.groundFireControl.id }} · {{ selected.features.groundFireControl.radarType }}
                </span>
              </div>
              <div v-if="selected.features.airborneFireControl" class="feature-item">
                <label>自身火控雷达</label>
                <span class="danger-text">
                  {{ selected.features.airborneFireControl.id }} · 已开机照射
                </span>
              </div>
              <div v-if="selected.features.emitter" class="feature-item">
                <label>关联辐射源</label>
                <span>{{ selected.features.emitter.id }} · {{ selected.features.emitter.radarType }}</span>
              </div>
            </div>
          </div>
        </template>
        <el-empty v-else description="请选择左侧目标" />
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import {
  analyzeAll,
  INTENT_RULES,
  INTENT_LABELS,
  IDENTITY_KINDS,
  FLIGHT_PHASES,
  THREAT_LEVELS,
} from '../services/civil-analysis.js'
import { zhCN } from '../../../i18n.js'
import '../styles-tracking.css'

const civilDict = zhCN.multiSourceFusion.civil
const ruleCount = INTENT_RULES.length

const keyword = ref('')
const intentFilter = ref('')
const expandedRule = ref('')

const result = analyzeAll()
// 已在 analyzeIntent 内按威胁等级排好序:紧急 → 高 → 关注 → 低
const intents = result.intents

const intentColor = (intent) => INTENT_LABELS[intent]?.color || '#9ba8b8'
const identityColor = (kind) => IDENTITY_KINDS[kind]?.color || '#9ba8b8'
const phaseColor = (phase) => FLIGHT_PHASES[phase]?.color || '#9ba8b8'
const threatColor = (threat) => THREAT_LEVELS[threat]?.color || '#9ba8b8'

// 默认选中威胁最高的已判定目标
const defaultPick = computed(
  () => intents.find((item) => item.intent !== 'undetermined') || intents[0]
)
const selectedId = ref(defaultPick.value?.targetId || '')

// 身份轴的补充说明:同样是"不可信",无广播和冒用身份的处理方式不同
const identityNote = (item) => {
  if (item.identityKind === 'unknown') return '无呼号 / 地址'
  if (item.identityKind === 'suspect') return `${item.identity.failedCount} 项三源冲突`
  if (item.identityKind === 'military') return '军种登记可验证'
  return item.identity.available ? '呼号 / 地址 / 运营人一致' : '无登记资料'
}

// 威胁轴的依据:来自意图本身,还是外部态势(被照射 / 闯入管制区)
const threatNote = (item) => {
  const basis = []
  if (item.intent !== 'undetermined') basis.push(`意图·${civilDict.intentTypes[item.intent]}`)
  for (const threat of item.threats) basis.push(threat.title)
  return basis.length ? basis.join(' / ') : '无军事行为特征'
}

const summary = computed(() => {
  const decided = intents.filter((item) => item.intent !== 'undetermined')
  const high = intents.filter((item) => ['high', 'urgent'].includes(item.threat)).length
  const doubtful = intents.filter((item) => ['suspect', 'unknown'].includes(item.identityKind)).length
  const blind = intents.filter((item) => item.identityKind === 'unknown').length
  const avg = decided.length
    ? (decided.reduce((sum, item) => sum + item.confidence, 0) / decided.length) * 100
    : 0
  return [
    { label: '目标总数', value: intents.length, color: '#e2ecf5', note: `含 ${blind} 个无广播目标` },
    { label: '高威胁目标', value: high, color: '#ef7777', note: '威胁等级 高 / 紧急' },
    { label: '身份不可信', value: doubtful, color: '#f39c3d', note: '无广播身份 / 三源冲突' },
    { label: '平均置信度', value: `${avg.toFixed(1)}%`, color: '#e6b01d', note: '已判定目标均值' },
  ]
})

// 分布按意图统计(5 项)。卡片上的威胁取该意图内目标的最高威胁
// —— 同样"抵近侦察",身份与态势不同,威胁等级也可能不同。
const distribution = computed(() => {
  const total = intents.length || 1
  const order = (threat) => THREAT_LEVELS[threat]?.order ?? 9
  return Object.keys(INTENT_LABELS).map((value) => {
    const items = intents.filter((item) => item.intent === value)
    const highest = items
      .map((item) => item.threat)
      .sort((a, b) => order(a) - order(b))[0]
    return {
      value,
      count: items.length,
      percent: Math.round((items.length / total) * 100),
      color: INTENT_LABELS[value].color,
      threat: highest || 'none',
    }
  })
})

const filtered = computed(() =>
  intents.filter((item) => {
    if (intentFilter.value && item.intent !== intentFilter.value) return false
    if (keyword.value) {
      const k = keyword.value.toLowerCase()
      const hay = `${item.targetId} ${item.callsign || ''} ${item.aircraftType || ''}`.toLowerCase()
      if (!hay.includes(k)) return false
    }
    return true
  })
)

const selected = computed(() => intents.find((item) => item.targetId === selectedId.value))

// 切换目标时默认展开证据分最高的一条规则
watch(
  selected,
  (value) => {
    expandedRule.value = value?.rules?.[0]?.id || ''
  },
  { immediate: true }
)

const toggleRule = (id) => {
  expandedRule.value = expandedRule.value === id ? '' : id
}
</script>

<style scoped>
.intent-badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 3px;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}
.intent-badge.small {
  font-size: 11px;
  line-height: 18px;
  padding: 0 6px;
}
.identity-badge {
  display: inline-block;
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
  margin-right: 6px;
}

/* 意图分布:5 项一排,窄屏回落 */
.intent-cat-grid {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}
@media (max-width: 1400px) {
  .intent-cat-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 900px) {
  .intent-cat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* 主体两栏:左 300px 列表 + 右详情 */
.intent-main {
  grid-template-columns: 300px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  margin-bottom: 0;
}
.intent-main > .panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  margin-bottom: 0;
}
.intent-picker {
  flex: 1;
  min-height: 200px;
  overflow: auto;
}
.picker-id {
  font-size: 13px;
  font-weight: 500;
}
/* 高危目标在列表左侧加一道色条,扫一眼就能定位 */
.picker-item.threat-high,
.picker-item.threat-urgent {
  position: relative;
}
.picker-item.threat-high::before,
.picker-item.threat-urgent::before {
  content: '';
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 6px;
  width: 2px;
  border-radius: 2px;
  background: #ef7777;
}
.picker-item.threat-urgent::before {
  background: #ff5c5c;
}
.threat-text {
  font-weight: 500;
}
.intent-detail {
  min-width: 0;
  min-height: 0;
  overflow: auto;
}
.intent-detail > .panel {
  margin-bottom: 0;
}

/* 四轴条:四个格子各答一个问题 */
.axis-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
.axis-cell {
  padding: 10px 12px;
  border-radius: 4px;
  background: var(--custom-fill-color-lighter);
  border: 1px solid var(--custom-border-color-lighter);
  border-left: 2px solid var(--axis-color);
  min-width: 0;
}
.axis-cell label {
  display: block;
  font-size: 11px;
  letter-spacing: 0.5px;
  color: var(--custom-text-color-placeholder);
  margin-bottom: 4px;
}
.axis-cell strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: var(--custom-text-color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.axis-cell small {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  line-height: 1.4;
  color: var(--custom-text-color-secondary);
  overflow-wrap: anywhere;
}
@media (max-width: 1200px) {
  .axis-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.verdict-meta {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--custom-text-color-secondary);
}
.verdict-meta--row {
  margin-bottom: 12px;
  padding: 8px 12px;
  border-radius: 4px;
  background: var(--custom-fill-color-lighter);
}
.verdict-meta b {
  color: var(--custom-text-color-primary);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.danger-text {
  color: #ef7777;
}

/* 态势威胁提示条 */
.threat-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
}
.threat-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border: 1px solid transparent;
  border-left-width: 2px;
  border-radius: 4px;
  background: var(--custom-fill-color-lighter);
  font-size: 12px;
}
.threat-tag {
  flex: none;
  padding: 1px 8px;
  border-radius: 3px;
  font-size: 12px;
  font-weight: 500;
}
.threat-detail {
  color: var(--custom-text-color-secondary);
}

/* 规则卡片 */
.rule-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--custom-text-color-primary);
}
.rule-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
}
.rule-card {
  padding: 8px 12px;
  border-radius: 4px;
  background: var(--custom-fill-color-lighter);
  border: 1px solid var(--custom-border-color-lighter);
}
.rule-card.primary {
  border-color: rgba(170, 135, 245, 0.45);
  background: rgba(170, 135, 245, 0.08);
}
.rule-line {
  display: grid;
  width: 100%;
  grid-template-columns: 34px minmax(0, 1fr) 64px 82px 16px;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.rule-id {
  color: #aa87f5;
  font-weight: 500;
}
.rule-name {
  color: var(--custom-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rule-dim {
  color: var(--custom-text-color-placeholder);
}
.rule-score {
  color: var(--custom-text-color-secondary);
  font-variant-numeric: tabular-nums;
}
.rule-toggle {
  color: var(--custom-text-color-placeholder);
  text-align: center;
}
.rule-reason {
  margin: 5px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--custom-text-color-secondary);
}

/* 证据明细 */
.evidence-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--custom-border-color-lighter);
}
.evidence-row {
  display: grid;
  grid-template-columns: 108px minmax(0, 1fr) minmax(0, 1fr) 48px;
  gap: 8px;
  font-size: 12px;
  align-items: center;
}
.ev-label {
  color: var(--custom-text-color-placeholder);
}
.ev-observed {
  color: var(--custom-text-color-primary);
  font-variant-numeric: tabular-nums;
}
.ev-expected {
  color: var(--custom-text-color-secondary);
}
.ev-flag {
  text-align: right;
}
.ev-flag.ok {
  color: #17c7bb;
}
.ev-flag.fail {
  color: #ef7777;
}

/* 特征栅格 */
.feature-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px 20px;
}
.feature-item {
  min-width: 0;
}
.feature-item label {
  display: block;
  font-size: 12px;
  color: var(--custom-text-color-placeholder);
  margin-bottom: 3px;
}
.feature-item span {
  font-size: 13px;
  color: var(--custom-text-color-primary);
  overflow-wrap: anywhere;
}

@media (max-width: 1200px) {
  .intent-main {
    grid-template-columns: minmax(0, 1fr);
  }
  .feature-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .rule-line {
    grid-template-columns: 34px minmax(0, 1fr) 16px;
  }
  .rule-dim,
  .rule-score {
    display: none;
  }
  .evidence-row {
    grid-template-columns: 88px minmax(0, 1fr) 48px;
  }
  .ev-expected {
    display: none;
  }
}
</style>
