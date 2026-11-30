<template>
  <aside v-if="selectedBattleTarget" class="battle-detail-panel" aria-label="目标综合研判详情">
    <header class="bd-head">
      <div class="bd-head-title">
        <span class="bd-level-pill" :class="levelClass">
          {{ assessment.threatLevel }}危 · {{ assessment.threatScore }}分
        </span>
        <strong>{{ target.id }} · {{ target.model }}</strong>
      </div>
      <button type="button" title="关闭" aria-label="关闭" @click="clearBattleTargetSelection">×</button>
    </header>

    <div class="bd-hero">
      <div class="bd-hero-meta">
        <span>{{ target.name }}</span>
        <small>{{ target.region }} · {{ target.speed }} km/h · 高度 {{ target.altitude }} m · 航向 {{ target.heading }}°</small>
      </div>
      <div class="bd-hero-badges">
        <span class="badge-method" :class="target.hasAdsb ? 'is-adsb' : 'is-osint'">
          {{ target.hasAdsb ? `ADS-B锁定 (${target.probability}%)` : `载荷+开源库推理 (${target.probability}%)` }}
        </span>
        <span class="badge-intent">预测意图：{{ assessment.primaryIntent }} {{ assessment.primaryIntentProb }}%</span>
      </div>
    </div>

    <nav class="bd-tabs" role="tablist">
      <button type="button" :class="{ active: battleAssessmentState.detailTab === 'threat' }" @click="battleAssessmentState.detailTab = 'threat'">
        威胁与意图
      </button>
      <button type="button" :class="{ active: battleAssessmentState.detailTab === 'fusion' }" @click="battleAssessmentState.detailTab = 'fusion'">
        型号与融合
      </button>
      <button type="button" :class="{ active: battleAssessmentState.detailTab === 'baseline' }" @click="battleAssessmentState.detailTab = 'baseline'">
        历史基线比对
      </button>
      <button type="button" :class="{ active: battleAssessmentState.detailTab === 'osint' }" @click="battleAssessmentState.detailTab = 'osint'">
        开源情报
      </button>
    </nav>

    <div class="bd-body">
      <!-- Tab 1: 威胁评估与意图预测 -->
      <template v-if="battleAssessmentState.detailTab === 'threat'">
        <section class="bd-section">
          <h3>接近我方态势</h3>
          <div class="approach-box">
            <div>
              <small>最近我方防务要地</small>
              <strong>{{ assessment.nearestAsset.name }}</strong>
            </div>
            <div class="approach-metrics">
              <span><small>直线距离</small><b>{{ assessment.minDistanceKm }} km</b></span>
              <span><small>当前圈层</small><b>{{ assessment.ringZone }}</b></span>
              <span>
                <small>预计抵近 ETA</small>
                <b>{{ assessment.isApproaching && assessment.etaMinutes ? `${assessment.etaMinutes} 分钟` : '未直指我方' }}</b>
              </span>
            </div>
          </div>
        </section>

        <section class="bd-section">
          <h3>威胁评估四因子拆解</h3>
          <div class="factor-list">
            <div v-for="f in assessment.factors" :key="f.key" class="factor-row">
              <div class="factor-head">
                <span>{{ f.label }} <em>(权重 {{ f.weight }}%)</em></span>
                <b>{{ f.score }}</b>
              </div>
              <div class="bar-track"><i :style="{ width: `${f.score}%` }"></i></div>
              <small>{{ f.note }}</small>
            </div>
          </div>
        </section>

        <section class="bd-section">
          <h3>目标意图预测（多源 + 历史规律联合推理）</h3>
          <div class="intent-bars">
            <div v-for="item in assessment.intents" :key="item.label" class="intent-row">
              <div class="intent-head">
                <span>{{ item.label }}</span>
                <b>{{ item.probability }}%</b>
              </div>
              <div class="bar-track intent"><i :style="{ width: `${item.probability}%` }"></i></div>
            </div>
          </div>
          <ul class="reason-list">
            <li v-for="(r, idx) in assessment.intentReasons" :key="idx">{{ r }}</li>
          </ul>
        </section>
      </template>

      <!-- Tab 2: 目标型号分析与多源融合（来自子系统 2） -->
      <template v-else-if="battleAssessmentState.detailTab === 'fusion'">
        <section class="bd-section">
          <header>
            <h3>多源融合型号判定</h3>
            <a :href="fusionHref" target="_blank" rel="noopener noreferrer">目标跟踪详情 ↗</a>
          </header>
          <p class="bd-note">
            判定路径：<strong>{{ target.inference.methodLabel }}</strong>
          </p>
          <div class="cand-list">
            <div v-for="(cand, idx) in target.inference.candidates" :key="cand.model" class="cand-card">
              <div class="cand-top">
                <span>#{{ idx + 1 }} {{ cand.model }}</span>
                <b>{{ cand.probability }}%</b>
              </div>
              <div class="bar-track"><i :style="{ width: `${cand.probability}%` }"></i></div>
              <div class="cand-tags">
                <span v-for="feat in cand.matchedFeatures" :key="feat">{{ feat }}</span>
              </div>
            </div>
          </div>
        </section>

        <section class="bd-section">
          <h3>参与融合侦察源（{{ target.memberSources.length }}）</h3>
          <div class="source-list">
            <div v-for="src in target.memberSources" :key="src.id" class="source-item">
              <strong>{{ src.label }}</strong>
              <small>{{ src.detail }}</small>
            </div>
          </div>
        </section>
      </template>

      <!-- Tab 3: 历史规律基线比对（来自子系统 3） -->
      <template v-else-if="battleAssessmentState.detailTab === 'baseline'">
        <section class="bd-section">
          <header>
            <h3>关联历史规律基线</h3>
            <a :href="intelHref" target="_blank" rel="noopener noreferrer">情报综合分析 ↗</a>
          </header>
          <div v-if="assessment.baseline" class="baseline-meta-card">
            <strong>{{ assessment.baseline.title }}</strong>
            <small>{{ assessment.baseline.sourceModule }} · 历史样本 {{ assessment.baseline.sampleCount }} 架次 · 置信度 {{ assessment.baseline.confidence }}</small>
            <p>{{ assessment.baseline.summary }}</p>
          </div>
          <div v-else class="bd-note">该目标尚未匹配专属历史规律基线，可在「情报综合与分析系统」中建立任务并沉淀。</div>
        </section>

        <section class="bd-section">
          <h3>实时行为 vs 历史基线逐项比对</h3>
          <div class="compare-list">
            <div
              v-for="row in assessment.baselineComparisons"
              :key="row.dimension"
              class="compare-row"
              :class="`sev-${row.severity}`"
            >
              <div class="compare-head">
                <strong>{{ row.dimension }}</strong>
                <span>{{ row.deviated ? '异常偏离' : '符合常态' }}</span>
              </div>
              <dl>
                <div><dt>历史基线</dt><dd>{{ row.baselineValue }}</dd></div>
                <div><dt>当前实时</dt><dd>{{ row.currentValue }}</dd></div>
              </dl>
            </div>
          </div>
        </section>
      </template>

      <!-- Tab 4: 开源情报档案联动（来自子系统 1） -->
      <template v-else>
        <section v-if="target.osintProfile" class="bd-section">
          <header>
            <h3>开源情报装备档案</h3>
            <a v-if="target.osintId" class="osint-btn" :href="osintHref" target="_blank" rel="noopener noreferrer">
              打开开源情报完整档案 ↗
            </a>
          </header>
          <div class="osint-card">
            <strong>{{ target.osintProfile.fullName }}</strong>
            <small>{{ target.osintProfile.operator }} · {{ target.osintProfile.role }}</small>
            <p>{{ target.osintProfile.summary }}</p>
            <dl class="osint-grid">
              <div><dt>常驻基地</dt><dd>{{ target.osintProfile.homeBase }}</dd></div>
              <div><dt>隶属编制</dt><dd>{{ target.osintProfile.unit }}</dd></div>
              <div><dt>作战半径</dt><dd>{{ target.osintProfile.combatRadiusKm }} km</dd></div>
              <div><dt>最大航程</dt><dd>{{ target.osintProfile.maxRangeKm }} km</dd></div>
              <div><dt>最大时速</dt><dd>{{ target.osintProfile.maxSpeedKmh }} km/h</dd></div>
              <div><dt>实用升限</dt><dd>{{ target.osintProfile.ceilingM }} m</dd></div>
            </dl>
          </div>

          <h3>机载雷达与通信载荷指纹</h3>
          <div class="payload-list">
            <div v-for="r in target.osintProfile.radars" :key="r.model" class="payload-item">
              <b>雷达 · {{ r.model }}</b>
              <small>{{ r.band }} · {{ r.rfRangeMHz[0] }}~{{ r.rfRangeMHz[1] }} MHz · {{ r.role }}</small>
            </div>
            <div v-for="c in target.osintProfile.comms" :key="c.model" class="payload-item">
              <b>通信 · {{ c.model }}</b>
              <small>{{ c.band }} · {{ c.standard }}</small>
            </div>
          </div>

          <h3>典型挂载与作战能力</h3>
          <div class="weapon-tags">
            <span v-for="w in target.osintProfile.weapons" :key="w">{{ w }}</span>
          </div>
        </section>
        <div v-else class="bd-note">该目标为商业民航白名单对照目标，无军用装备开源情报档案。</div>
      </template>
    </div>

    <footer class="bd-foot">
      <a v-if="target.osintId" class="foot-link osint" :href="osintHref" target="_blank" rel="noopener noreferrer">
        查开源情报 ↗
      </a>
      <a class="foot-link fusion" :href="fusionHref" target="_blank" rel="noopener noreferrer">
        查多源融合 ↗
      </a>
      <a class="foot-link intel" :href="intelHref" target="_blank" rel="noopener noreferrer">
        查历史规律 ↗
      </a>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  battleAssessmentState,
  clearBattleTargetSelection,
  selectedBattleTarget,
} from '../stores/battleAssessmentStore'
import { buildOsintUrl, buildSubsystemUrl } from '../../../src/shared/ew-knowledge-bridge.js'

const target = computed(() => selectedBattleTarget.value!.target)
const assessment = computed(() => selectedBattleTarget.value!.assessment)
const levelClass = computed(() =>
  assessment.value.threatLevel === '高' ? 'lv-high' : assessment.value.threatLevel === '中' ? 'lv-mid' : 'lv-low'
)
const osintHref = computed(() => buildOsintUrl('equipment', target.value.osintId))
const fusionHref = computed(() =>
  buildSubsystemUrl('fusion', `/multi-source-fusion/results?targetId=${encodeURIComponent(target.value.id)}&mode=current`)
)
const intelHref = computed(() => buildSubsystemUrl('intel', '/intel/comprehensive'))
</script>

<style scoped>
.battle-detail-panel {
  position: absolute;
  top: 56px;
  right: 14px;
  bottom: calc(var(--bottom-panel-visible-height, 92px) + 12px);
  z-index: 14;
  width: 382px;
  max-width: calc(100vw - 72px);
  display: flex;
  flex-direction: column;
  background: rgba(9, 20, 31, 0.96);
  border: 1px solid rgba(77, 152, 204, 0.48);
  border-radius: 5px;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.5);
  color: #dcecf6;
  font-size: 12px;
  overflow: hidden;
}
.bd-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  background: #102536;
  border-bottom: 1px solid rgba(74, 137, 181, 0.3);
}
.bd-head-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bd-head-title strong {
  font-size: 13px;
  color: #eef7fe;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bd-level-pill {
  flex: none;
  padding: 2px 7px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 600;
}
.bd-level-pill.lv-high { background: rgba(255, 104, 121, 0.24); color: #ff808e; border: 1px solid rgba(255, 104, 121, 0.5); }
.bd-level-pill.lv-mid { background: rgba(230, 199, 99, 0.22); color: #f0d473; border: 1px solid rgba(230, 199, 99, 0.5); }
.bd-level-pill.lv-low { background: rgba(100, 185, 232, 0.2); color: #7cccf5; border: 1px solid rgba(100, 185, 232, 0.45); }
.bd-head button {
  border: 0;
  background: transparent;
  color: #8cb2c9;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
.bd-hero {
  padding: 10px 12px;
  background: rgba(14, 31, 46, 0.85);
  border-bottom: 1px solid rgba(74, 137, 181, 0.2);
}
.bd-hero-meta span {
  display: block;
  font-size: 12px;
  color: #d6eaf7;
}
.bd-hero-meta small {
  display: block;
  margin-top: 3px;
  color: #84a7be;
  font-size: 11px;
}
.bd-hero-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.badge-method,
.badge-intent {
  padding: 2px 7px;
  border-radius: 3px;
  font-size: 11px;
}
.badge-method.is-adsb { background: rgba(30, 187, 108, 0.2); color: #5ce49e; }
.badge-method.is-osint { background: rgba(230, 176, 29, 0.2); color: #f5ce62; }
.badge-intent { background: rgba(170, 135, 245, 0.22); color: #d3bfff; }

.bd-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-bottom: 1px solid rgba(74, 137, 181, 0.28);
  background: #0d1d2b;
}
.bd-tabs button {
  height: 34px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #87a7bd;
  font-size: 12px;
  cursor: pointer;
}
.bd-tabs button.active {
  color: #bce6ff;
  border-bottom-color: #4aa9ee;
  background: rgba(53, 127, 183, 0.16);
}
.bd-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
  scrollbar-width: thin;
  scrollbar-color: #355e79 #0c1924;
}
.bd-section {
  margin-bottom: 15px;
}
.bd-section > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.bd-section h3 {
  margin: 0 0 8px;
  font-size: 12px;
  color: #8cc9ec;
  font-weight: 600;
}
.bd-section > header h3 {
  margin: 0;
}
.bd-section > header a {
  color: #5ce6dc;
  font-size: 11px;
  text-decoration: none;
}
.approach-box {
  padding: 10px;
  border-radius: 4px;
  background: #0d2030;
  border: 1px solid rgba(70, 124, 165, 0.32);
}
.approach-box > div:first-child small {
  display: block;
  color: #7ea3bc;
  font-size: 11px;
}
.approach-box > div:first-child strong {
  display: block;
  margin-top: 2px;
  color: #ecf6fd;
  font-size: 13px;
}
.approach-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 9px;
  padding-top: 8px;
  border-top: 1px solid rgba(70, 124, 165, 0.22);
}
.approach-metrics small {
  display: block;
  color: #7ea3bc;
  font-size: 10px;
}
.approach-metrics b {
  display: block;
  margin-top: 2px;
  color: #ffd37a;
  font-size: 12px;
}
.factor-list,
.intent-bars,
.cand-list,
.source-list,
.compare-list,
.payload-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.factor-row,
.cand-card,
.source-item,
.compare-row,
.payload-item {
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(13, 28, 41, 0.88);
  border: 1px solid rgba(70, 124, 165, 0.26);
}
.factor-head,
.intent-head,
.cand-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 12px;
}
.factor-head em {
  font-style: normal;
  color: #799ab2;
  font-size: 11px;
}
.factor-head b,
.intent-head b,
.cand-top b {
  color: #79cbf5;
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.bar-track i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #3b96eb, #f0b93b);
}
.bar-track.intent i {
  background: linear-gradient(90deg, #7e5cf3, #5ce6dc);
}
.factor-row small,
.source-item small,
.payload-item small {
  display: block;
  margin-top: 4px;
  color: #86a5bc;
  font-size: 11px;
}
.reason-list {
  margin: 8px 0 0;
  padding-left: 16px;
  color: #a6c3d7;
  line-height: 1.6;
  font-size: 11px;
}
.cand-tags,
.weapon-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
}
.cand-tags span,
.weapon-tags span {
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 11px;
  background: rgba(82, 152, 255, 0.16);
  color: #b1d9f7;
}
.baseline-meta-card,
.osint-card {
  padding: 10px;
  border-radius: 4px;
  background: #0d2131;
  border: 1px solid rgba(92, 230, 220, 0.32);
}
.baseline-meta-card strong,
.osint-card strong {
  display: block;
  color: #ecf7fe;
  font-size: 13px;
}
.baseline-meta-card small,
.osint-card small {
  display: block;
  margin-top: 3px;
  color: #7ea3bc;
  font-size: 11px;
}
.baseline-meta-card p,
.osint-card p {
  margin: 7px 0 0;
  color: #b1cde0;
  line-height: 1.55;
}
.compare-row.sev-high {
  border-color: rgba(255, 104, 121, 0.55);
  background: rgba(65, 24, 34, 0.42);
}
.compare-row.sev-medium {
  border-color: rgba(230, 199, 99, 0.5);
  background: rgba(56, 46, 20, 0.38);
}
.compare-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
}
.compare-row.sev-high .compare-head span { color: #ff8291; font-weight: 600; }
.compare-row.sev-medium .compare-head span { color: #f0d473; font-weight: 600; }
.compare-row.sev-normal .compare-head span { color: #5ce49e; }
.compare-row dl,
.osint-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 10px;
  margin: 6px 0 0;
}
.compare-row dt,
.osint-grid dt {
  color: #7d9cb2;
  font-size: 10px;
}
.compare-row dd,
.osint-grid dd {
  margin: 2px 0 0;
  color: #d7eaf7;
  font-size: 11px;
}
.bd-note {
  color: #93b2c8;
  margin: 0 0 8px;
  line-height: 1.5;
}
.bd-foot {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 9px 10px;
  border-top: 1px solid rgba(74, 137, 181, 0.25);
  background: #0d1f2d;
}
.foot-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 29px;
  border-radius: 3px;
  font-size: 11px;
  text-decoration: none;
  border: 1px solid transparent;
}
.foot-link.osint { background: rgba(23, 199, 187, 0.16); border-color: rgba(23, 199, 187, 0.45); color: #67ebe1; }
.foot-link.fusion { background: rgba(240, 197, 58, 0.16); border-color: rgba(240, 197, 58, 0.45); color: #ffe07c; }
.foot-link.intel { background: rgba(82, 152, 255, 0.16); border-color: rgba(82, 152, 255, 0.45); color: #96cbff; }
</style>
