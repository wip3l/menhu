<template>
  <aside v-if="selectedAssessment && target" class="td-drawer" aria-label="目标态势解读与威胁研判详情">
    <header class="td-head">
      <div class="td-head-main">
        <span class="td-level-pill" :class="levelClass">
          {{ selectedAssessment.threatLevel }}危 · {{ selectedAssessment.threatScore }}分
        </span>
        <strong :title="`${target.id} · ${target.model}`">{{ target.id }} · {{ target.model }}</strong>
      </div>
      <button type="button" class="td-close" title="关闭" aria-label="关闭" @click="clearTargetSelection">×</button>
    </header>

    <!-- 实时运动与识别摘要 -->
    <div class="td-hero">
      <div class="td-hero-row">
        <span class="td-name">{{ target.name }}</span>
        <span class="td-conf-badge">
          {{ target.confirmedModel ? '人工确认 100%' : `置信度 ${target.probability}%` }}
        </span>
      </div>
      <div class="td-metrics mono">
        <span>航速 <b>{{ target.speed }} km/h</b></span>
        <span>高度 <b>{{ target.altitude }} m</b></span>
        <span>航向 <b>{{ target.heading }}°</b></span>
      </div>
      <div class="td-payload-line">
        <span v-if="target.radarModel">雷达：{{ target.radarModel }} ({{ target.radarMode || '辐射' }})</span>
        <span v-if="target.commModel">通信：{{ target.commModel }}</span>
      </div>
    </div>

    <div class="td-body">
      <!-- 1. 智能态势解读（核心：任务区预测 + 主航线匹配 + qbcl 我情威胁） -->
      <section class="td-sec">
        <div class="td-sec-head">
          <h3>态势解读结论</h3>
          <div class="td-quick-actions">
            <button
              v-if="selectedAssessment.areaRelation.area"
              type="button"
              @click="focusArea(selectedAssessment.areaRelation.area)"
            >
              定位任务区
            </button>
            <button
              v-if="selectedAssessment.routeMatch.route && selectedAssessment.routeMatch.status !== 'unmatched'"
              type="button"
              @click="focusRoute(selectedAssessment.routeMatch.route)"
            >
              高亮主航线
            </button>
            <button
              v-if="selectedAssessment.nearestFriendly"
              type="button"
              @click="focusDevice(selectedAssessment.nearestFriendly.device)"
            >
              定位我情
            </button>
          </div>
        </div>

        <div class="interp-list">
          <div
            v-for="(item, idx) in selectedAssessment.interpretations"
            :key="idx"
            class="interp-card"
            :class="`sev-${item.severity}`"
          >
            <span class="interp-tag">{{ item.tag }}</span>
            <p>{{ item.text }}</p>
          </div>
        </div>
      </section>

      <!-- 2. 我情设备逼近态势 + 处置建议 -->
      <section v-if="selectedAssessment.nearestFriendly" class="td-sec">
        <h3>我情设备威胁与处置建议</h3>
        <div class="friendly-box">
          <div class="fb-top">
            <div>
              <small>最近我情设备 · {{ selectedAssessment.nearestFriendly.device.type }}</small>
              <strong>
                {{ selectedAssessment.nearestFriendly.device.name }}
                <em v-if="selectedAssessment.nearestFriendly.device.equipCode" class="mono">
                  #{{ selectedAssessment.nearestFriendly.device.equipCode }}
                </em>
              </strong>
            </div>
            <span class="fb-zone">{{ selectedAssessment.nearestFriendly.ringZone }}</span>
          </div>
          <div class="fb-grid mono">
            <div>
              <small>直线距离</small>
              <b>{{ selectedAssessment.nearestFriendly.distanceKm }} km</b>
            </div>
            <div>
              <small>接近态势</small>
              <b>{{ selectedAssessment.nearestFriendly.isApproaching ? '正对逼近' : '侧向/远离' }}</b>
            </div>
            <div>
              <small>预计抵近</small>
              <b>
                {{
                  selectedAssessment.nearestFriendly.isApproaching && selectedAssessment.nearestFriendly.etaMinutes
                    ? `${selectedAssessment.nearestFriendly.etaMinutes} 分钟`
                    : '—'
                }}
              </b>
            </div>
          </div>
          <div class="advice-box">
            <strong>处置建议：</strong>{{ selectedAssessment.disposalAdvice }}
          </div>
        </div>
      </section>

      <!-- 3. 威胁评估四维拆解 -->
      <section class="td-sec">
        <h3>威胁评分拆解</h3>
        <div class="factor-list">
          <div v-for="f in selectedAssessment.factors" :key="f.key" class="factor-item">
            <div class="factor-top">
              <span>{{ f.label }} <em>({{ f.weight }}%)</em></span>
              <b class="mono">{{ f.score }}</b>
            </div>
            <div class="factor-bar"><i :style="{ width: `${f.score}%` }"></i></div>
            <small>{{ f.note }}</small>
          </div>
        </div>
      </section>

      <!-- 4. 前三个系统溯源 Tab -->
      <section class="td-sec">
        <div class="source-tabs" role="tablist">
          <button type="button" :class="{ 'is-active': sourceTab === 'fusion' }" @click="sourceTab = 'fusion'">
            多源融合 (系统2)
          </button>
          <button type="button" :class="{ 'is-active': sourceTab === 'intel' }" @click="sourceTab = 'intel'">
            情报对照 (系统3)
          </button>
          <button type="button" :class="{ 'is-active': sourceTab === 'osint' }" @click="sourceTab = 'osint'">
            开源档案 (系统1)
          </button>
        </div>

        <div v-if="sourceTab === 'fusion'" class="source-box">
          <p class="source-note">判定方式：<b>{{ target.inference?.methodLabel || '多源载荷 + 开源库推理' }}</b></p>
          <div class="member-list">
            <div v-for="m in target.memberSources" :key="m.id" class="member-row">
              <strong>{{ m.label }}</strong>
              <small>{{ m.detail }}</small>
            </div>
          </div>
        </div>

        <div v-else-if="sourceTab === 'intel'" class="source-box">
          <div class="intel-kv">
            <div>
              <small>任务区关系</small>
              <b>{{ selectedAssessment.areaRelation.summary }}</b>
            </div>
            <div>
              <small>主航线匹配</small>
              <b>{{ selectedAssessment.routeMatch.summary }}</b>
            </div>
            <div v-if="selectedAssessment.baseline">
              <small>历史规律基线（{{ selectedAssessment.baseline.sampleCount }} 架次）</small>
              <b>{{ selectedAssessment.baseline.title }}</b>
              <p>{{ selectedAssessment.baseline.summary }}</p>
            </div>
          </div>
        </div>

        <div v-else class="source-box">
          <template v-if="target.osintProfile">
            <strong class="osint-title">{{ target.osintProfile.fullName }}</strong>
            <small class="osint-sub">{{ target.osintProfile.operator }} · {{ target.osintProfile.role }}</small>
            <dl class="osint-dl">
              <div><dt>常驻基地</dt><dd>{{ target.osintProfile.homeBase }}</dd></div>
              <div><dt>作战半径</dt><dd class="mono">{{ target.osintProfile.combatRadiusKm }} km</dd></div>
              <div><dt>最大时速</dt><dd class="mono">{{ target.osintProfile.maxSpeedKmh }} km/h</dd></div>
              <div><dt>实用升限</dt><dd class="mono">{{ target.osintProfile.ceilingM }} m</dd></div>
            </dl>
            <div class="weapon-chips">
              <span v-for="w in target.osintProfile.weapons" :key="w">{{ w }}</span>
            </div>
          </template>
          <p v-else class="source-note">该目标为商业民航对照目标，无军用装备开源情报档案。</p>
        </div>
      </section>
    </div>

    <footer class="td-foot">
      <a v-if="target.osintId" class="foot-btn is-osint" :href="osintHref" target="_blank" rel="noopener noreferrer">
        开源档案 ↗
      </a>
      <a class="foot-btn is-fusion" :href="fusionHref" target="_blank" rel="noopener noreferrer">
        目标跟踪 ↗
      </a>
      <a class="foot-btn is-intel" :href="intelHref" target="_blank" rel="noopener noreferrer">
        情报综合 ↗
      </a>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { buildOsintUrl, buildSubsystemUrl } from '../../../src/shared/ew-knowledge-bridge.js'
import {
  clearTargetSelection,
  focusArea,
  focusDevice,
  focusRoute,
  selectedAssessment,
} from '../stores/situationStore'

const sourceTab = ref<'fusion' | 'intel' | 'osint'>('fusion')

watch(
  () => selectedAssessment.value?.target.id,
  () => {
    sourceTab.value = 'fusion'
  }
)

const target = computed(() => selectedAssessment.value?.target ?? null)
const levelClass = computed(() =>
  selectedAssessment.value?.threatLevel === '高'
    ? 'lv-high'
    : selectedAssessment.value?.threatLevel === '中'
      ? 'lv-mid'
      : 'lv-low'
)
const osintHref = computed(() => buildOsintUrl('equipment', target.value?.osintId || ''))
const fusionHref = computed(() =>
  buildSubsystemUrl(
    'fusion',
    `/multi-source-fusion/results?targetId=${encodeURIComponent(target.value?.id || '')}&mode=current`
  )
)
const intelHref = computed(() => buildSubsystemUrl('intel', '/intel/tasks'))
</script>

<style scoped>
.td-drawer {
  position: absolute;
  top: 58px;
  right: 14px;
  bottom: 14px;
  z-index: 16;
  width: 392px;
  max-width: calc(100% - 28px);
  display: flex;
  flex-direction: column;
  background: rgba(11, 23, 39, 0.96);
  border: 1px solid rgba(100, 184, 255, 0.42);
  border-radius: 6px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.56);
  backdrop-filter: blur(8px);
  overflow: hidden;
}

.td-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 11px 13px;
  background: #0d1d31;
  border-bottom: 1px solid var(--sit-border-light);
}

.td-head-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.td-head-main strong {
  font-size: 13.5px;
  color: var(--sit-text-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.td-level-pill {
  flex: none;
  padding: 2px 7px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 600;
}

.td-level-pill.lv-high {
  background: rgba(243, 47, 96, 0.22);
  color: #ff8c9b;
  border: 1px solid rgba(243, 47, 96, 0.5);
}

.td-level-pill.lv-mid {
  background: rgba(230, 176, 29, 0.2);
  color: #f4d06b;
  border: 1px solid rgba(230, 176, 29, 0.5);
}

.td-level-pill.lv-low {
  background: rgba(100, 184, 255, 0.18);
  color: #8cc8ff;
  border: 1px solid rgba(100, 184, 255, 0.45);
}

.td-close {
  border: 0;
  background: transparent;
  color: var(--sit-text-secondary);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.td-close:hover {
  color: #ffffff;
}

.td-hero {
  flex: none;
  padding: 10px 13px;
  background: rgba(16, 31, 51, 0.85);
  border-bottom: 1px solid var(--sit-border-light);
}

.td-hero-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.td-name {
  font-size: 12.5px;
  color: var(--sit-text-primary);
  font-weight: 500;
}

.td-conf-badge {
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 11px;
  background: rgba(23, 199, 187, 0.16);
  color: #5ae8de;
}

.td-metrics {
  display: flex;
  gap: 14px;
  margin-top: 6px;
  font-size: 11.5px;
  color: var(--sit-text-secondary);
}

.td-metrics b {
  color: var(--sit-text-strong);
  font-weight: 500;
}

.td-payload-line {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 5px;
  font-size: 11px;
  color: #8fb4d6;
}

.td-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 13px;
}

.td-sec {
  margin-bottom: 15px;
}

.td-sec:last-child {
  margin-bottom: 0;
}

.td-sec h3 {
  margin: 0 0 8px;
  font-size: 12.5px;
  color: var(--sit-primary);
  font-weight: 600;
}

.td-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 8px;
}

.td-sec-head h3 {
  margin: 0;
}

.td-quick-actions {
  display: flex;
  gap: 5px;
}

.td-quick-actions button {
  padding: 2px 7px;
  border-radius: 3px;
  border: 1px solid var(--sit-border);
  background: #122640;
  color: #8cc8ff;
  font-size: 11px;
  cursor: pointer;
}

.td-quick-actions button:hover {
  border-color: var(--sit-primary);
  color: #ffffff;
}

.interp-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.interp-card {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 4px;
  background: var(--sit-bg-card);
  border: 1px solid var(--sit-border-light);
  border-left-width: 3px;
}

.interp-card.sev-high {
  border-left-color: #f32f60;
  background: rgba(56, 20, 31, 0.42);
}

.interp-card.sev-medium {
  border-left-color: #e6b01d;
  background: rgba(58, 48, 22, 0.34);
}

.interp-card.sev-info {
  border-left-color: #17c7bb;
}

.interp-tag {
  flex: none;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 10.5px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.08);
  color: #e6f3ff;
  margin-top: 1px;
}

.interp-card p {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--sit-text-primary);
}

.friendly-box {
  padding: 10px;
  border-radius: 5px;
  background: rgba(13, 33, 31, 0.55);
  border: 1px solid rgba(30, 187, 108, 0.36);
}

.fb-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.fb-top small {
  display: block;
  font-size: 10.5px;
  color: #84b89f;
}

.fb-top strong {
  display: block;
  margin-top: 2px;
  font-size: 12.5px;
  color: #e6fbf0;
}

.fb-top em {
  margin-left: 5px;
  font-style: normal;
  font-size: 11px;
  color: #5be59e;
  font-weight: 400;
}

.fb-zone {
  flex: none;
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 10.5px;
  background: rgba(230, 176, 29, 0.2);
  color: #f4d06b;
}

.fb-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 9px;
  padding-top: 8px;
  border-top: 1px solid rgba(30, 187, 108, 0.22);
}

.fb-grid small {
  display: block;
  font-size: 10.5px;
  color: #84b89f;
}

.fb-grid b {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: #ffde82;
}

.advice-box {
  margin-top: 9px;
  padding: 7px 9px;
  border-radius: 4px;
  background: rgba(6, 16, 26, 0.65);
  border: 1px solid rgba(100, 184, 255, 0.24);
  font-size: 11.5px;
  line-height: 1.55;
  color: #d6eaf8;
}

.advice-box strong {
  color: #64b8ff;
}

.factor-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.factor-item {
  padding: 8px 10px;
  border-radius: 4px;
  background: var(--sit-bg-card);
  border: 1px solid var(--sit-border-light);
}

.factor-top {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  margin-bottom: 4px;
}

.factor-top em {
  font-style: normal;
  font-size: 11px;
  color: var(--sit-text-secondary);
}

.factor-top b {
  color: var(--sit-primary);
}

.factor-bar {
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.factor-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #5298ff, #e6b01d, #ef7777);
}

.factor-item small {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: var(--sit-text-secondary);
}

.source-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  margin-bottom: 8px;
}

.source-tabs button {
  height: 29px;
  border-radius: 4px;
  border: 1px solid var(--sit-border-light);
  background: var(--sit-bg-card);
  color: var(--sit-text-secondary);
  font-size: 11.5px;
  cursor: pointer;
}

.source-tabs button.is-active {
  color: #ebf4fe;
  border-color: var(--sit-primary);
  background: rgba(100, 184, 255, 0.16);
}

.source-box {
  padding: 10px;
  border-radius: 5px;
  background: var(--sit-bg-card);
  border: 1px solid var(--sit-border-light);
}

.source-note {
  margin: 0 0 8px;
  font-size: 11.5px;
  color: var(--sit-text-secondary);
}

.source-note b {
  color: var(--sit-text-primary);
}

.member-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.member-row {
  padding: 7px 8px;
  border-radius: 4px;
  background: rgba(9, 20, 35, 0.72);
  border: 1px solid var(--sit-border-light);
}

.member-row strong {
  display: block;
  font-size: 12px;
  color: var(--sit-text-strong);
}

.member-row small {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--sit-text-secondary);
}

.intel-kv {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.intel-kv small {
  display: block;
  font-size: 10.5px;
  color: var(--sit-text-secondary);
}

.intel-kv b {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--sit-text-primary);
  font-weight: 500;
}

.intel-kv p {
  margin: 4px 0 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--sit-text-secondary);
}

.osint-title {
  display: block;
  font-size: 13px;
  color: var(--sit-text-strong);
}

.osint-sub {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--sit-text-secondary);
}

.osint-dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 10px;
  margin: 9px 0 8px;
}

.osint-dl dt {
  font-size: 10.5px;
  color: var(--sit-text-secondary);
}

.osint-dl dd {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: var(--sit-text-primary);
}

.weapon-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.weapon-chips span {
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 10.5px;
  background: rgba(100, 184, 255, 0.14);
  color: #a9d5fa;
}

.td-foot {
  flex: none;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 9px 10px;
  border-top: 1px solid var(--sit-border-light);
  background: #0c1b2e;
}

.foot-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  border-radius: 4px;
  font-size: 11.5px;
  text-decoration: none;
  border: 1px solid transparent;
}

.foot-btn.is-osint {
  background: rgba(23, 199, 187, 0.16);
  border-color: rgba(23, 199, 187, 0.45);
  color: #5ae8de;
}

.foot-btn.is-fusion {
  background: rgba(230, 176, 29, 0.16);
  border-color: rgba(230, 176, 29, 0.45);
  color: #f4d06b;
}

.foot-btn.is-intel {
  background: rgba(100, 184, 255, 0.16);
  border-color: rgba(100, 184, 255, 0.45);
  color: #8cc8ff;
}
</style>
