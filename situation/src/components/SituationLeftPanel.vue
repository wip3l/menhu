<template>
  <aside class="sit-left-panel" :class="{ 'is-collapsed': situationState.panelCollapsed }">
    <div v-show="!situationState.panelCollapsed" class="lp-inner">
      <!-- ==================== 视图 1：融合目标（系统 2） ==================== -->
      <template v-if="situationState.activeTab === 'targets'">
        <div class="lp-kpi-grid">
          <button
            type="button"
            class="lp-kpi"
            :class="{ 'is-active': situationState.threatFilter === '全部' }"
            @click="situationState.threatFilter = '全部'"
          >
            <span>融合目标</span>
            <strong style="color: #64b8ff">{{ assessedTargets.length }}<em>批</em></strong>
          </button>
          <button
            type="button"
            class="lp-kpi"
            :class="{ 'is-active': situationState.threatFilter === '高' }"
            @click="toggleThreatFilter('高')"
          >
            <span>高危威胁</span>
            <strong style="color: #ef7777">{{ highThreatCount }}<em>批</em></strong>
          </button>
          <button type="button" class="lp-kpi" @click="jumpToTab('intel')">
            <span>入区/在区</span>
            <strong style="color: #e6b01d">{{ enteringOrInsideAreaCount }}<em>批</em></strong>
          </button>
          <button type="button" class="lp-kpi" @click="jumpToTab('intel')">
            <span>主航线匹配</span>
            <strong style="color: #17c7bb">{{ matchedRouteCount }}<em>批</em></strong>
          </button>
        </div>

        <div class="lp-toolbar">
          <el-input
            v-model="situationState.targetKeyword"
            size="small"
            clearable
            placeholder="搜索批号、型号、任务区或解读关键词"
          />
          <div class="lp-chip-row">
            <button
              v-for="lv in threatOptions"
              :key="lv"
              type="button"
              class="lp-chip"
              :class="{ 'is-active': situationState.threatFilter === lv }"
              @click="situationState.threatFilter = lv"
            >
              {{ lv === '全部' ? '全部' : `${lv}危` }}
            </button>
          </div>
        </div>

        <div class="lp-scroll">
          <button
            v-for="item in filteredTargets"
            :key="item.target.id"
            type="button"
            class="target-card"
            :class="[
              `lv-${item.threatLevel === '高' ? 'high' : item.threatLevel === '中' ? 'mid' : 'low'}`,
              { 'is-selected': situationState.selectedTargetId === item.target.id },
            ]"
            @click="selectTarget(item.target.id, true)"
          >
            <div class="tc-score">
              <strong class="mono">{{ item.threatScore }}</strong>
              <span>{{ item.threatLevel }}危</span>
            </div>
            <div class="tc-body">
              <div class="tc-top">
                <b :title="`${item.target.id} · ${item.target.model}`">
                  {{ item.target.id }} · {{ item.target.model }}
                </b>
                <span class="tc-conf mono">{{ item.target.probability }}%</span>
              </div>
              <div class="tc-headline" :class="{ 'is-alert': item.threatLevel === '高' }">
                {{ item.headline }}
              </div>
              <div class="tc-meta">
                <span>{{ item.target.speed }} km/h · {{ item.target.altitude }} m</span>
                <span v-if="item.nearestFriendly" class="tc-dist">
                  距{{ shortName(item.nearestFriendly.device.name) }}
                  <b class="mono">{{ item.nearestFriendly.distanceKm }}km</b>
                </span>
              </div>
              <div class="tc-tags">
                <span v-if="item.areaRelation.status === 'entering'" class="tag-pill is-warn">
                  预计{{ item.areaRelation.etaMinutes }}分入区
                </span>
                <span v-else-if="item.areaRelation.status === 'inside'" class="tag-pill is-danger">
                  位于任务区内
                </span>
                <span v-if="item.routeMatch.status === 'matched'" class="tag-pill is-teal">
                  匹配{{ item.routeMatch.route?.id }} ({{ item.routeMatch.matchScore }}%)
                </span>
                <span v-else-if="item.routeMatch.status === 'deviated'" class="tag-pill is-danger">
                  偏离主航线
                </span>
                <span v-if="item.target.adsbSpoofSuspected" class="tag-pill is-danger">疑似伪装</span>
              </div>
            </div>
          </button>
          <div v-if="!filteredTargets.length" class="lp-empty">当前筛选条件下暂无融合目标</div>
        </div>
      </template>

      <!-- ==================== 视图 2：情报数据（系统 3：任务区域 + 主要航线） ==================== -->
      <template v-else-if="situationState.activeTab === 'intel'">
        <header class="lp-head">
          <div class="lp-head-title">
            <strong>情报综合数据接入</strong>
            <span class="lp-source-tag">系统 3</span>
          </div>
          <a class="lp-ext-link" :href="intelUrl" target="_blank" rel="noopener noreferrer">情报综合 ↗</a>
        </header>

        <div class="lp-sub-bar">
          <span>已同步任务区 {{ situationState.intelAreas.length }} 个 · 主航线 {{ situationState.intelRoutes.length }} 条</span>
          <button type="button" class="lp-mini-btn" @click="onRefreshIntel">刷新同步</button>
        </div>

        <div class="lp-scroll">
          <!-- 任务区域清单 -->
          <section class="lp-section">
            <div class="lp-sec-head">
              <strong>任务区域（{{ visibleAreaCount }}/{{ situationState.intelAreas.length }}）</strong>
              <label class="lp-sec-toggle">
                <input v-model="situationState.layers.taskAreas" type="checkbox" />
                <span>图层显示</span>
              </label>
            </div>

            <div class="intel-list">
              <div
                v-for="area in situationState.intelAreas"
                :key="area.id"
                class="intel-card"
                :class="{
                  'is-muted': !area.visible,
                  'is-highlighted': situationState.highlightedAreaId === area.id,
                }"
                @click="focusArea(area)"
              >
                <div class="intel-card-top">
                  <label class="intel-check" @click.stop>
                    <input :checked="area.visible" type="checkbox" @change="toggleAreaVisibility(area.id)" />
                    <i class="swatch-box" :style="{ background: area.color }"></i>
                    <strong>{{ area.name }}</strong>
                  </label>
                  <span class="intel-kind-pill">{{ area.taskKind || '监测' }}</span>
                </div>
                <p class="intel-note">{{ area.note || area.sourceTaskName }}</p>
                <div class="intel-foot">
                  <small>
                    {{ area.fromIntelTask ? '同步自系统3任务' : `任务 ${area.sourceTaskId || 'T-AR'}` }}
                  </small>
                  <div class="intel-badges">
                    <span v-if="areaTargetStats[area.id]?.inside.length" class="tag-pill is-danger">
                      区内 {{ areaTargetStats[area.id].inside.length }} 批
                    </span>
                    <span v-if="areaTargetStats[area.id]?.entering.length" class="tag-pill is-warn">
                      预计进入 {{ areaTargetStats[area.id].entering.length }} 批
                    </span>
                    <span
                      v-if="!areaTargetStats[area.id]?.inside.length && !areaTargetStats[area.id]?.entering.length"
                      class="intel-idle"
                    >
                      暂无目标进入
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- 主要航线清单 -->
          <section class="lp-section">
            <div class="lp-sec-head">
              <strong>主要航线（{{ visibleRouteCount }}/{{ situationState.intelRoutes.length }}）</strong>
              <label class="lp-sec-toggle">
                <input v-model="situationState.layers.mainRoutes" type="checkbox" />
                <span>图层显示</span>
              </label>
            </div>

            <div class="intel-list">
              <div
                v-for="route in situationState.intelRoutes"
                :key="route.id"
                class="intel-card"
                :class="{
                  'is-muted': !route.visible,
                  'is-highlighted': situationState.highlightedRouteId === route.id,
                }"
                @click="focusRoute(route)"
              >
                <div class="intel-card-top">
                  <label class="intel-check" @click.stop>
                    <input :checked="route.visible" type="checkbox" @change="toggleRouteVisibility(route.id)" />
                    <i class="swatch-line" :style="{ background: route.color }"></i>
                    <strong>{{ route.name }}</strong>
                  </label>
                  <span class="intel-kind-pill is-route">{{ route.category }}</span>
                </div>
                <div class="intel-foot">
                  <small class="mono">{{ route.id }} · 历史 {{ route.useCount }} 次</small>
                  <div class="intel-badges">
                    <span
                      v-for="m in routeTargetStats[route.id]?.matched || []"
                      :key="m.id"
                      class="tag-pill is-teal"
                    >
                      匹配 {{ m.id }} ({{ m.score }}%)
                    </span>
                    <span
                      v-for="did in routeTargetStats[route.id]?.deviated || []"
                      :key="did"
                      class="tag-pill is-danger"
                    >
                      {{ did }} 偏离
                    </span>
                    <span
                      v-if="
                        !(routeTargetStats[route.id]?.matched.length || routeTargetStats[route.id]?.deviated.length)
                      "
                      class="intel-idle"
                    >
                      当前无匹配目标
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- 历史规律基线摘要 -->
          <section class="lp-section">
            <div class="lp-sec-head">
              <strong>历史活动规律基线（{{ situationState.intelBaselines.length }}）</strong>
            </div>
            <div class="baseline-mini-list">
              <div v-for="bl in situationState.intelBaselines" :key="bl.id" class="baseline-mini-card">
                <div class="bm-top">
                  <strong>{{ bl.model }}</strong>
                  <span>常规间隔 ≥ {{ bl.normalMinDistanceToFriendlyKm }} km</span>
                </div>
                <small>{{ bl.typicalRoute }} · {{ bl.typicalRadarMode }}</small>
              </div>
            </div>
          </section>
        </div>
      </template>

      <!-- ==================== 视图 3：我情设备 ==================== -->
      <template v-else-if="situationState.activeTab === 'friendly'">
        <header class="lp-head">
          <div class="lp-head-title">
            <strong>我情设备部署</strong>
          </div>
        </header>

        <div class="lp-scroll">
          <!-- 三层警戒圈紧凑设置 -->
          <section class="lp-section">
            <div class="lp-sec-head">
              <strong>三层警戒圈阈值</strong>
              <div class="lp-sec-actions">
                <label class="lp-sec-toggle">
                  <input v-model="situationState.layers.alertRings" type="checkbox" />
                  <span>地图圈层</span>
                </label>
                <button type="button" class="lp-text-btn" @click="onResetQbcl">恢复默认</button>
              </div>
            </div>
            <div class="ring-box">
              <label class="ring-row">
                <span><i class="dot is-crit"></i>高危禁入圈</span>
                <b class="mono">{{ situationState.defense.rings.criticalKm }} km</b>
                <input
                  :value="situationState.defense.rings.criticalKm"
                  type="range"
                  min="20"
                  max="80"
                  step="5"
                  @input="onRingInput('critical', $event)"
                />
              </label>
              <label class="ring-row">
                <span><i class="dot is-alert"></i>二级警戒圈</span>
                <b class="mono">{{ situationState.defense.rings.alertKm }} km</b>
                <input
                  :value="situationState.defense.rings.alertKm"
                  type="range"
                  min="60"
                  max="150"
                  step="5"
                  @input="onRingInput('alert', $event)"
                />
              </label>
              <label class="ring-row">
                <span><i class="dot is-warn"></i>远距预警圈</span>
                <b class="mono">{{ situationState.defense.rings.warningKm }} km</b>
                <input
                  :value="situationState.defense.rings.warningKm"
                  type="range"
                  min="110"
                  max="260"
                  step="10"
                  @input="onRingInput('warning', $event)"
                />
              </label>
            </div>
          </section>

          <!-- 我情设备清单 -->
          <section class="lp-section">
            <div class="lp-sec-head">
              <strong>我情设备清单（{{ situationState.defense.assets.length }}）</strong>
              <button type="button" class="lp-mini-btn" @click="addingDevice = !addingDevice">
                {{ addingDevice ? '取消' : '+ 新增设备' }}
              </button>
            </div>

            <form v-if="addingDevice" class="add-dev-form" @submit.prevent="submitNewDevice">
              <input v-model.trim="devDraft.name" type="text" placeholder="设备名称，如：艾因塞夫拉雷达侦收站" required />
              <div class="add-dev-grid">
                <input v-model.trim="devDraft.equipCode" type="text" placeholder="设备代码（选填，如 10105）" />
                <select v-model="devDraft.type">
                  <option value="雷达侦收">雷达侦收</option>
                  <option value="通信侦收">通信侦收</option>
                  <option value="无人机测控">无人机测控</option>
                </select>
              </div>
              <div class="add-dev-grid" :class="{ 'is-three': devDraft.type === '雷达侦收' }">
                <input v-model.number="devDraft.lng" type="number" step="0.01" placeholder="经度" required />
                <input v-model.number="devDraft.lat" type="number" step="0.01" placeholder="纬度" required />
                <input
                  v-if="devDraft.type === '雷达侦收'"
                  v-model.number="devDraft.height"
                  type="number"
                  step="10"
                  placeholder="高度 m"
                />
              </div>
              <button type="submit" class="add-dev-submit">写入我情部署并叠加地图</button>
            </form>

            <div class="device-list">
              <article
                v-for="dev in situationState.defense.assets"
                :key="dev.id"
                class="device-card"
                :class="{
                  'is-disabled': !dev.enabled,
                  'is-highlighted': situationState.highlightedDeviceId === dev.id,
                }"
              >
                <div class="dev-top">
                  <label class="intel-check">
                    <input v-model="dev.enabled" type="checkbox" @change="persistDefenseConfig" />
                    <strong>{{ dev.name }}</strong>
                  </label>
                  <span class="dev-type-pill" :class="deviceChannelClass(dev.type)">
                    {{ dev.type }}
                  </span>
                </div>
                <div class="dev-sub">
                  <span class="mono">代码 {{ dev.equipCode || dev.id }}</span>
                  <template v-if="dev.updatedAt">
                    <span>·</span>
                    <span class="mono">上报 {{ formatReportTime(dev.updatedAt) }}</span>
                  </template>
                </div>

                <button
                  v-if="deviceThreatMap[dev.id]?.nearestTargetId"
                  type="button"
                  class="dev-threat-bar"
                  :class="deviceThreatClass(deviceThreatMap[dev.id].ringZone)"
                  @click="selectTarget(deviceThreatMap[dev.id].nearestTargetId, true)"
                >
                  <span>
                    最近敌情：<b>{{ deviceThreatMap[dev.id].nearestTargetId }}</b>
                    ({{ deviceThreatMap[dev.id].nearestTargetModel }})
                  </span>
                  <strong class="mono">{{ deviceThreatMap[dev.id].minDistanceKm }} km</strong>
                </button>

                <div class="dev-foot">
                  <small class="mono">
                    {{ formatCoord(dev.lng, dev.lat) }}<template v-if="dev.height != null"> · 高 {{ dev.height }}m</template>
                  </small>
                  <div class="dev-ops">
                    <button type="button" @click="focusDevice(dev)">定位</button>
                    <button
                      v-if="situationState.defense.assets.length > 1"
                      type="button"
                      class="is-danger"
                      @click="removeQbclDevice(dev.id)"
                    >
                      删除
                    </button>
                  </div>
                </div>
              </article>
            </div>
          </section>
        </div>
      </template>

      <!-- ==================== 视图 4：威胁告警与态势解读 ==================== -->
      <template v-else>
        <header class="lp-head">
          <div class="lp-head-title">
            <strong>威胁告警与态势解读</strong>
            <span class="lp-count-tag">{{ situationAlerts.length }} 条</span>
          </div>
        </header>

        <div class="lp-toolbar">
          <div class="lp-chip-row is-wrap">
            <button
              v-for="cat in alertCategories"
              :key="cat.key"
              type="button"
              class="lp-chip"
              :class="{ 'is-active': situationState.alertCategoryFilter === cat.key }"
              @click="situationState.alertCategoryFilter = cat.key"
            >
              {{ cat.label }}
              <em class="mono">{{ cat.count }}</em>
            </button>
          </div>
        </div>

        <div class="lp-scroll">
          <button
            v-for="al in filteredAlerts"
            :key="al.id"
            type="button"
            class="alert-card"
            :class="`sev-${al.severity}`"
            @click="selectAlert(al)"
          >
            <div class="ac-head">
              <span class="ac-cat" :class="`cat-${al.severity}`">{{ al.category }}</span>
              <span class="ac-level">{{ al.level === '低' ? '态势解读' : `${al.level}危告警` }}</span>
              <time class="mono">{{ al.time }}</time>
            </div>
            <strong class="ac-title">{{ al.title }}</strong>
            <p class="ac-detail">{{ al.detail }}</p>
          </button>
          <div v-if="!filteredAlerts.length" class="lp-empty">当前分类下暂无威胁告警</div>
        </div>
      </template>
    </div>

    <!-- 侧栏折叠手柄 -->
    <button
      type="button"
      class="lp-collapse-handle"
      :title="situationState.panelCollapsed ? '展开态势面板' : '收起态势面板'"
      :aria-label="situationState.panelCollapsed ? '展开态势面板' : '收起态势面板'"
      @click="situationState.panelCollapsed = !situationState.panelCollapsed"
    >
      {{ situationState.panelCollapsed ? '»' : '«' }}
    </button>
  </aside>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { buildSubsystemUrl } from '../../../src/shared/ew-knowledge-bridge.js'
import {
  addQbclDevice,
  areaTargetStats,
  assessedTargets,
  deviceThreatMap,
  enteringOrInsideAreaCount,
  filteredAlerts,
  filteredTargets,
  focusArea,
  focusDevice,
  focusRoute,
  highThreatCount,
  matchedRouteCount,
  persistDefenseConfig,
  refreshAllSharedData,
  removeQbclDevice,
  resetQbclConfig,
  routeTargetStats,
  selectAlert,
  selectTarget,
  situationAlerts,
  situationState,
  toggleAreaVisibility,
  toggleRouteVisibility,
  updateAlertRings,
  type NavTabKey,
} from '../stores/situationStore'
import type { AlertCategory, ThreatLevel } from '../services/situationAnalysisEngine'

const intelUrl = buildSubsystemUrl('intel', '/intel/tasks')
const threatOptions: Array<'全部' | ThreatLevel> = ['全部', '高', '中', '低']

const visibleAreaCount = computed(() => situationState.intelAreas.filter((a) => a.visible).length)
const visibleRouteCount = computed(() => situationState.intelRoutes.filter((r) => r.visible).length)

const alertCategories = computed<Array<{ key: '全部' | AlertCategory; label: string; count: number }>>(() => {
  const counts: Record<string, number> = {}
  for (const a of situationAlerts.value) counts[a.category] = (counts[a.category] || 0) + 1
  return [
    { key: '全部', label: '全部', count: situationAlerts.value.length },
    { key: '我情抵近', label: '我情抵近', count: counts['我情抵近'] || 0 },
    { key: '任务区预警', label: '任务区预警', count: counts['任务区预警'] || 0 },
    { key: '主航线研判', label: '主航线研判', count: counts['主航线研判'] || 0 },
    { key: '电磁异常', label: '电磁异常', count: counts['电磁异常'] || 0 },
  ]
})

const addingDevice = ref(false)
const devDraft = reactive({
  name: '',
  equipCode: '',
  type: '雷达侦收' as '雷达侦收' | '通信侦收' | '无人机测控',
  lng: -0.62,
  lat: 32.85,
  height: 620 as number | null,
})

function toggleThreatFilter(level: ThreatLevel) {
  situationState.threatFilter = situationState.threatFilter === level ? '全部' : level
}

function jumpToTab(tab: NavTabKey) {
  situationState.activeTab = tab
  situationState.panelCollapsed = false
}

function shortName(name: string) {
  return name.length > 7 ? name.slice(0, 7) : name
}

function deviceChannelClass(type: string) {
  if (type === '通信侦收') return 'is-comm'
  if (type === '无人机测控') return 'is-uav'
  return 'is-radar'
}

function formatReportTime(ts?: string) {
  if (!ts) return '—'
  return ts.length >= 19 ? ts.slice(11, 19) : ts
}

function formatCoord(lng: number, lat: number) {
  const lonStr = `${Math.abs(lng).toFixed(2)}°${lng < 0 ? 'W' : 'E'}`
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat < 0 ? 'S' : 'N'}`
  return `${lonStr}, ${latStr}`
}

function deviceThreatClass(ringZone: string) {
  if (ringZone === '高危禁入圈内') return 'is-crit'
  if (ringZone === '警戒圈内') return 'is-alert'
  return 'is-safe'
}

function onRefreshIntel() {
  refreshAllSharedData()
  ElMessage.success('已从情报综合与分析系统同步最新任务区域与主航线')
}

function onResetQbcl() {
  resetQbclConfig()
  ElMessage.info('已恢复默认我情设备清单与三层警戒圈参数')
}

function onRingInput(kind: 'critical' | 'alert' | 'warning', ev: Event) {
  const val = Number((ev.target as HTMLInputElement).value)
  const r = situationState.defense.rings
  if (kind === 'critical') updateAlertRings(val, r.alertKm, r.warningKm)
  else if (kind === 'alert') updateAlertRings(r.criticalKm, val, r.warningKm)
  else updateAlertRings(r.criticalKm, r.alertKm, val)
}

function submitNewDevice() {
  if (!devDraft.name) return
  addQbclDevice({
    name: devDraft.name,
    equipCode: devDraft.equipCode,
    type: devDraft.type,
    lng: devDraft.lng,
    lat: devDraft.lat,
    height: devDraft.type === '雷达侦收' ? devDraft.height : null,
  })
  devDraft.name = ''
  devDraft.equipCode = ''
  addingDevice.value = false
  ElMessage.success('已新增我情设备并实时重算战场威胁态势')
}
</script>

<style scoped>
.sit-left-panel {
  position: relative;
  z-index: 15;
  flex: 0 0 348px;
  width: 348px;
  height: 100vh;
  background: var(--sit-bg-panel);
  border-right: 1px solid var(--sit-border);
  transition: width 0.2s ease, flex-basis 0.2s ease;
}

.sit-left-panel.is-collapsed {
  flex: 0 0 0;
  width: 0;
  border-right: 0;
}

.lp-inner {
  display: flex;
  flex-direction: column;
  width: 348px;
  height: 100%;
  min-height: 0;
}

.lp-collapse-handle {
  position: absolute;
  top: 50%;
  right: -18px;
  transform: translateY(-50%);
  width: 18px;
  height: 52px;
  border: 1px solid var(--sit-border);
  border-left: 0;
  border-radius: 0 5px 5px 0;
  background: #0d1d31;
  color: #8cb2d1;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  z-index: 20;
}

.lp-collapse-handle:hover {
  color: #e6f3ff;
  background: #152b47;
}

.lp-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 13px 14px;
  border-bottom: 1px solid var(--sit-border-light);
  background: #0b1727;
}

.lp-head-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.lp-head-title strong {
  font-size: 14px;
  color: var(--sit-text-strong);
  font-weight: 600;
}

.lp-source-tag,
.lp-count-tag {
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 500;
}

.lp-source-tag {
  background: rgba(23, 199, 187, 0.16);
  color: #4ee6db;
}

.lp-count-tag {
  background: rgba(239, 119, 119, 0.18);
  color: #ff8e99;
}

.lp-ext-link {
  color: var(--sit-primary);
  font-size: 12px;
  text-decoration: none;
}

.lp-ext-link:hover {
  text-decoration: underline;
}

.lp-kpi-grid {
  flex: none;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--sit-border-light);
}

.lp-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 7px 6px;
  text-align: left;
  background: var(--sit-bg-card);
  border: 1px solid var(--sit-border-light);
  border-radius: 4px;
  color: var(--sit-text-primary);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}

.lp-kpi:hover,
.lp-kpi.is-active {
  border-color: var(--sit-primary);
  background: var(--sit-bg-card-hover);
}

.lp-kpi span {
  font-size: 11px;
  color: var(--sit-text-secondary);
  white-space: nowrap;
}

.lp-kpi strong {
  font-size: 19px;
  line-height: 1;
}

.lp-kpi em {
  margin-left: 2px;
  font-size: 11px;
  font-style: normal;
  color: var(--sit-text-secondary);
}

.lp-toolbar {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--sit-border-light);
}

.lp-chip-row {
  display: flex;
  gap: 6px;
}

.lp-chip-row.is-wrap {
  flex-wrap: wrap;
}

.lp-chip {
  flex: 1;
  min-width: fit-content;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid var(--sit-border-light);
  background: var(--sit-bg-card);
  color: var(--sit-text-secondary);
  font-size: 12px;
  cursor: pointer;
}

.lp-chip em {
  font-style: normal;
  font-size: 11px;
  opacity: 0.85;
}

.lp-chip:hover {
  color: var(--sit-text-primary);
  border-color: var(--sit-border);
}

.lp-chip.is-active {
  color: #ebf4fe;
  border-color: var(--sit-primary);
  background: rgba(100, 184, 255, 0.16);
}

.lp-sub-bar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  font-size: 11px;
  color: var(--sit-text-secondary);
  border-bottom: 1px solid var(--sit-border-light);
  background: rgba(9, 20, 34, 0.7);
}

.lp-mini-btn {
  padding: 3px 9px;
  border-radius: 4px;
  border: 1px solid var(--sit-border);
  background: var(--sit-bg-card);
  color: var(--sit-primary);
  font-size: 11px;
  cursor: pointer;
}

.lp-mini-btn.is-primary {
  background: rgba(100, 184, 255, 0.16);
  border-color: rgba(100, 184, 255, 0.5);
}

.lp-mini-btn:hover {
  background: var(--sit-bg-card-hover);
}

.lp-text-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--sit-primary);
  font-size: 11px;
  cursor: pointer;
}

.lp-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 12px 16px;
}

.lp-empty {
  padding: 32px 12px;
  text-align: center;
  color: var(--sit-text-secondary);
  font-size: 12px;
}

/* 融合目标卡片 */
.target-card {
  --tone: #64b8ff;
  display: grid;
  grid-template-columns: 50px minmax(0, 1fr);
  width: 100%;
  padding: 0;
  margin-bottom: 9px;
  text-align: left;
  background: var(--sit-bg-card);
  border: 1px solid var(--sit-border-light);
  border-radius: 5px;
  overflow: hidden;
  color: var(--sit-text-primary);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}

.target-card.lv-high {
  --tone: #ef7777;
}

.target-card.lv-mid {
  --tone: #e6b01d;
}

.target-card:hover,
.target-card.is-selected {
  border-color: var(--tone);
  background: var(--sit-bg-card-hover);
}

.tc-score {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: rgba(6, 15, 27, 0.65);
  border-right: 1px solid var(--sit-border-light);
}

.tc-score strong {
  font-size: 19px;
  color: var(--tone);
  line-height: 1.1;
}

.tc-score span {
  font-size: 11px;
  color: var(--tone);
}

.tc-body {
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.tc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.tc-top b {
  font-size: 12.5px;
  color: var(--sit-text-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tc-conf {
  flex: none;
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(100, 184, 255, 0.14);
  color: #8cc8ff;
}

.tc-headline {
  font-size: 11.5px;
  line-height: 1.45;
  color: #cbe2f7;
}

.tc-headline.is-alert {
  color: #ffc5cb;
}

.tc-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: var(--sit-text-secondary);
}

.tc-dist b {
  color: var(--sit-text-primary);
  margin-left: 2px;
}

.tc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tag-pill {
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 3px;
  white-space: nowrap;
}

.tag-pill.is-danger {
  background: rgba(243, 47, 96, 0.18);
  color: #ff8e9b;
}

.tag-pill.is-warn {
  background: rgba(230, 176, 29, 0.18);
  color: #f4d06b;
}

.tag-pill.is-teal {
  background: rgba(23, 199, 187, 0.18);
  color: #5ae8de;
}

/* 情报数据区块 */
.lp-section {
  margin-bottom: 16px;
}

.lp-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.lp-sec-head strong {
  font-size: 12.5px;
  color: var(--sit-text-strong);
}

.lp-sec-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lp-sec-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--sit-text-secondary);
  cursor: pointer;
}

.intel-list,
.device-list,
.baseline-mini-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.intel-card,
.device-card {
  padding: 9px 10px;
  border-radius: 5px;
  background: var(--sit-bg-card);
  border: 1px solid var(--sit-border-light);
  transition: border-color 0.15s, background 0.15s;
}

.intel-card {
  cursor: pointer;
}

.intel-card:hover,
.intel-card.is-highlighted,
.device-card.is-highlighted {
  border-color: var(--sit-primary);
  background: var(--sit-bg-card-hover);
}

.intel-card.is-muted,
.device-card.is-disabled {
  opacity: 0.52;
}

.intel-card-top,
.dev-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.intel-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  cursor: pointer;
}

.intel-check strong {
  font-size: 12px;
  color: var(--sit-text-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.swatch-box {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  flex: none;
  opacity: 0.88;
}

.swatch-line {
  width: 14px;
  height: 3px;
  border-radius: 2px;
  flex: none;
}

.intel-kind-pill {
  flex: none;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 10.5px;
  background: rgba(239, 119, 119, 0.16);
  color: #ff9aa6;
}

.intel-kind-pill.is-route {
  background: rgba(170, 135, 245, 0.18);
  color: #cbb4ff;
}

.intel-note {
  margin: 5px 0 6px;
  font-size: 11px;
  line-height: 1.45;
  color: var(--sit-text-secondary);
}

.intel-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.intel-foot small {
  font-size: 10.5px;
  color: #7c96b0;
}

.intel-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.intel-idle {
  font-size: 10.5px;
  color: #6a829c;
}

.baseline-mini-card {
  padding: 7px 9px;
  border-radius: 4px;
  background: rgba(14, 29, 48, 0.72);
  border: 1px solid var(--sit-border-light);
}

.bm-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--sit-text-primary);
}

.bm-top span {
  font-size: 10.5px;
  color: #5ae8de;
}

.baseline-mini-card small {
  display: block;
  margin-top: 3px;
  font-size: 10.5px;
  color: var(--sit-text-secondary);
}

/* 警戒圈与设备卡片 */
.ring-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 5px;
  background: var(--sit-bg-card);
  border: 1px solid var(--sit-border-light);
}

.ring-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 8px;
  font-size: 11.5px;
  color: var(--sit-text-regular);
}

.ring-row b {
  color: var(--sit-primary);
}

.ring-row input[type='range'] {
  grid-column: 1 / -1;
  width: 100%;
  accent-color: var(--sit-primary);
}

.dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-right: 5px;
}

.dot.is-crit {
  background: #ef7777;
}

.dot.is-alert {
  background: #e6b01d;
}

.dot.is-warn {
  background: #64b8ff;
}

.add-dev-form {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px;
  margin-bottom: 10px;
  border-radius: 5px;
  background: #0d1f35;
  border: 1px solid var(--sit-border);
}

.add-dev-form input,
.add-dev-form select {
  height: 28px;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid var(--sit-border);
  background: var(--sit-bg-input);
  color: var(--sit-text-primary);
  font-size: 12px;
}

.add-dev-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.add-dev-grid.is-three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.add-dev-submit {
  height: 30px;
  border-radius: 4px;
  border: 1px solid var(--sit-primary);
  background: var(--sit-primary);
  color: #081525;
  font-weight: 600;
  font-size: 12px;
  cursor: pointer;
}

.dev-type-pill {
  flex: none;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 10.5px;
}

.dev-type-pill.is-radar {
  background: rgba(100, 184, 255, 0.16);
  color: #8cc8ff;
}

.dev-type-pill.is-comm {
  background: rgba(23, 199, 187, 0.16);
  color: #5ae8de;
}

.dev-type-pill.is-uav {
  background: rgba(170, 135, 245, 0.18);
  color: #cbb4ff;
}

.dev-sub {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 5px;
  font-size: 10.5px;
  color: #7ca3c4;
}

.dev-threat-bar {
  margin-top: 7px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 4px;
  border: 1px solid transparent;
  font-size: 11px;
  cursor: pointer;
  text-align: left;
}

.dev-threat-bar.is-crit {
  background: rgba(243, 47, 96, 0.16);
  border-color: rgba(243, 47, 96, 0.45);
  color: #ff9ca8;
}

.dev-threat-bar.is-alert {
  background: rgba(230, 176, 29, 0.14);
  border-color: rgba(230, 176, 29, 0.4);
  color: #f5d375;
}

.dev-threat-bar.is-safe {
  background: rgba(100, 184, 255, 0.1);
  border-color: rgba(100, 184, 255, 0.26);
  color: #9ecdf7;
}

.dev-foot {
  margin-top: 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.dev-foot small {
  font-size: 10.5px;
  color: var(--sit-text-secondary);
}

.dev-ops {
  display: flex;
  gap: 5px;
}

.dev-ops button {
  padding: 2px 7px;
  border-radius: 3px;
  border: 1px solid var(--sit-border);
  background: #13253d;
  color: var(--sit-primary);
  font-size: 11px;
  cursor: pointer;
}

.dev-ops button.is-danger {
  border-color: rgba(239, 119, 119, 0.45);
  color: #ff949e;
}

/* 威胁告警卡片 */
.alert-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 11px;
  margin-bottom: 9px;
  text-align: left;
  background: var(--sit-bg-card);
  border: 1px solid var(--sit-border-light);
  border-left-width: 3px;
  border-radius: 5px;
  color: var(--sit-text-primary);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}

.alert-card.sev-critical {
  border-left-color: #f32f60;
}

.alert-card.sev-warning {
  border-left-color: #e6b01d;
}

.alert-card.sev-info {
  border-left-color: #17c7bb;
}

.alert-card:hover {
  border-color: var(--sit-primary);
  background: var(--sit-bg-card-hover);
}

.ac-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}

.ac-cat {
  padding: 1px 6px;
  border-radius: 3px;
  font-weight: 500;
}

.ac-cat.cat-critical {
  background: rgba(243, 47, 96, 0.2);
  color: #ff8c9b;
}

.ac-cat.cat-warning {
  background: rgba(230, 176, 29, 0.2);
  color: #f4d06b;
}

.ac-cat.cat-info {
  background: rgba(23, 199, 187, 0.18);
  color: #5ae8de;
}

.ac-level {
  color: var(--sit-text-secondary);
}

.ac-head time {
  margin-left: auto;
  color: #7995b0;
  font-size: 10.5px;
}

.ac-title {
  font-size: 12.5px;
  line-height: 1.4;
  color: var(--sit-text-strong);
}

.ac-detail {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--sit-text-secondary);
}
</style>
