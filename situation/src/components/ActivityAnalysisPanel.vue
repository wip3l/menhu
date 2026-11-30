<template>
  <section
    class="activity-analysis-panel baseline-workbench-panel"
    :class="{ collapsed: !bottomPanelState.expanded }"
    aria-label="历史规律基线比对工作台"
  >
    <BottomPanelTabs />
    <template v-if="bottomPanelState.expanded">
      <header class="wb-head">
        <nav role="tablist">
          <button
            type="button"
            role="tab"
            :class="{ active: activeView === 'matrix' }"
            @click="activeView = 'matrix'"
          >
            实时态势 vs 历史基线比对矩阵 ({{ assessedTargets.length }})
          </button>
          <button
            type="button"
            role="tab"
            :class="{ active: activeView === 'baselines' }"
            @click="activeView = 'baselines'"
          >
            已引用情报综合规律基线库 ({{ battleAssessmentState.baselines.length }})
          </button>
        </nav>
        <div class="wb-actions">
          <span class="wb-auto-sync"><i></i>全自动同步中 · {{ battleAssessmentState.lastSyncedAt }}</span>
          <a :href="intelHref" target="_blank" rel="noopener noreferrer">情报综合与分析系统 ↗</a>
        </div>
      </header>

      <div class="wb-body">
        <!-- 视图 1：实时融合目标 vs 历史规律基线比对矩阵 -->
        <table v-if="activeView === 'matrix'" class="wb-table">
          <thead>
            <tr>
              <th>目标编号 / 型号</th>
              <th>判定通道</th>
              <th>距我方最近防务要地</th>
              <th>历史基线常规间隔</th>
              <th>实时电磁模式 vs 历史常态</th>
              <th>偏离判定</th>
              <th>威胁评分</th>
              <th>预测意图</th>
              <th>联动</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="{ target, assessment } in assessedTargets"
              :key="target.id"
              :class="{ selected: battleAssessmentState.selectedTargetId === target.id }"
              @click="pickRow(target.id)"
            >
              <td>
                <strong>{{ target.id }}</strong>
                <small>{{ target.model }} ({{ target.probability }}%)</small>
              </td>
              <td>
                <span class="wb-pill" :class="target.hasAdsb ? 'is-adsb' : 'is-osint'">
                  {{ target.hasAdsb ? 'ADS-B锁定' : '载荷+开源库推理' }}
                </span>
              </td>
              <td>
                <strong>{{ assessment.minDistanceKm }} km</strong>
                <small>{{ assessment.nearestAsset.name.slice(0, 10) }} · {{ assessment.ringZone }}</small>
              </td>
              <td>
                {{ assessment.baseline ? `≥ ${assessment.baseline.normalMinDistanceToFriendlyKm} km` : '未建基线' }}
              </td>
              <td>
                <strong>{{ target.radarMode || '常规辐射' }}</strong>
                <small>基线：{{ assessment.baseline?.typicalRadarMode || '—' }}</small>
              </td>
              <td>
                <span
                  class="dev-badge"
                  :class="devCount(assessment) > 0 ? 'is-dev' : 'is-ok'"
                >
                  {{ devCount(assessment) > 0 ? `偏离 ${devCount(assessment)} 项` : '符合基线' }}
                </span>
              </td>
              <td>
                <b class="score-cell" :class="`lv-${assessment.threatLevel}`">
                  {{ assessment.threatScore }} ({{ assessment.threatLevel }}危)
                </b>
              </td>
              <td>{{ assessment.primaryIntent }} ({{ assessment.primaryIntentProb }}%)</td>
              <td @click.stop>
                <a
                  v-if="target.osintId"
                  class="tbl-osint-link"
                  :href="osintHref(target.osintId)"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  开源档案
                </a>
                <span v-else class="muted">—</span>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- 视图 2：从子系统 3 沉淀同步的历史规律基线库 -->
        <div v-else class="wb-baseline-grid">
          <article v-for="bl in battleAssessmentState.baselines" :key="bl.id" class="wb-bl-card">
            <header>
              <strong>{{ bl.title }}</strong>
              <span>{{ bl.model }}</span>
            </header>
            <small>{{ bl.sourceModule }} · 样本 {{ bl.sampleCount }} 架次 · 常规间隔 ≥ {{ bl.normalMinDistanceToFriendlyKm }} km</small>
            <p>{{ bl.summary }}</p>
            <footer>
              <span>典型时段：{{ bl.typicalHours }}</span>
              <span>常态雷达：{{ bl.typicalRadarMode }}</span>
            </footer>
          </article>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import BottomPanelTabs from './BottomPanelTabs.vue'
import { bottomPanelState } from '../stores/bottomPanelStore'
import {
  assessedTargets,
  battleAssessmentState,
  selectBattleTarget,
} from '../stores/battleAssessmentStore'
import { clearEntitySelection } from '../stores/entityStore'
import { buildOsintUrl, buildSubsystemUrl, type TargetThreatAssessment } from '../../../src/shared/ew-knowledge-bridge.js'

const activeView = ref<'matrix' | 'baselines'>('matrix')
const intelHref = buildSubsystemUrl('intel', '/intel/comprehensive')
const osintHref = (id: string) => buildOsintUrl('equipment', id)

function devCount(assessment: TargetThreatAssessment) {
  return assessment.baselineComparisons.filter((c) => c.deviated).length
}

function pickRow(targetId: string) {
  clearEntitySelection()
  battleAssessmentState.detailTab = 'baseline'
  selectBattleTarget(targetId, true)
}
</script>

<style scoped>
.baseline-workbench-panel {
  position: absolute;
  left: 48px;
  right: 0;
  bottom: 0;
  z-index: 9;
  height: var(--bottom-panel-height, 320px);
  display: flex;
  flex-direction: column;
  color: #dce9f2;
  background: linear-gradient(to bottom, transparent 0 34px, rgba(9, 18, 26, 0.97) 34px);
}
.baseline-workbench-panel.collapsed {
  height: 34px;
}
.wb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 40px;
  padding: 0 14px;
  border-bottom: 1px solid rgba(74, 137, 181, 0.24);
  background: rgba(12, 25, 36, 0.72);
}
.wb-head nav {
  display: flex;
  gap: 4px;
}
.wb-head nav button {
  height: 38px;
  padding: 0 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #8ba9be;
  font-size: 12px;
  cursor: pointer;
}
.wb-head nav button.active {
  color: #b8e5ff;
  border-bottom-color: #4aa9ee;
}
.wb-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.wb-auto-sync {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #5be59e;
  font-size: 11px;
}
.wb-auto-sync i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #44dc8e;
  box-shadow: 0 0 6px rgba(68, 220, 142, 0.85);
}
.wb-actions a {
  color: #5ce6dc;
  font-size: 12px;
  text-decoration: none;
}
.wb-actions a:hover {
  text-decoration: underline;
}
.wb-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 10px 14px;
  scrollbar-width: thin;
  scrollbar-color: #355f7d transparent;
}
.wb-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.wb-table th {
  text-align: left;
  padding: 7px 10px;
  color: #8aa9be;
  font-weight: 500;
  border-bottom: 1px solid rgba(74, 137, 181, 0.25);
  background: rgba(14, 30, 44, 0.9);
  position: sticky;
  top: 0;
}
.wb-table td {
  padding: 8px 10px;
  border-bottom: 1px solid rgba(74, 137, 181, 0.14);
  vertical-align: middle;
}
.wb-table tbody tr {
  cursor: pointer;
}
.wb-table tbody tr:hover,
.wb-table tbody tr.selected {
  background: rgba(42, 108, 155, 0.24);
}
.wb-table td strong {
  display: block;
  color: #e6f4fc;
}
.wb-table td small {
  display: block;
  color: #7e9eb4;
  font-size: 11px;
}
.wb-pill {
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 11px;
}
.wb-pill.is-adsb { background: rgba(30, 187, 108, 0.18); color: #5be59e; }
.wb-pill.is-osint { background: rgba(230, 176, 29, 0.18); color: #f5ce62; }
.dev-badge {
  padding: 2px 7px;
  border-radius: 3px;
  font-size: 11px;
}
.dev-badge.is-dev { background: rgba(255, 104, 121, 0.22); color: #ff8291; }
.dev-badge.is-ok { background: rgba(30, 187, 108, 0.16); color: #5ce49e; }
.score-cell.lv-高 { color: #ff7888; }
.score-cell.lv-中 { color: #f0d473; }
.score-cell.lv-低 { color: #7bcaf5; }
.tbl-osint-link {
  color: #5ce6dc;
  text-decoration: none;
}
.tbl-osint-link:hover {
  text-decoration: underline;
}
.muted {
  color: #6b889e;
}
.wb-baseline-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 10px;
}
.wb-bl-card {
  padding: 10px 12px;
  border-radius: 4px;
  background: rgba(13, 28, 41, 0.9);
  border: 1px solid rgba(74, 137, 181, 0.28);
}
.wb-bl-card header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.wb-bl-card header strong {
  color: #eaf6fe;
  font-size: 12px;
}
.wb-bl-card header span {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 3px;
  background: rgba(82, 152, 255, 0.2);
  color: #93ccff;
}
.wb-bl-card small {
  display: block;
  margin-top: 4px;
  color: #7ea3bc;
  font-size: 11px;
}
.wb-bl-card p {
  margin: 7px 0;
  color: #b4cde0;
  font-size: 11px;
  line-height: 1.55;
}
.wb-bl-card footer {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(74, 137, 181, 0.16);
  color: #84a6bd;
  font-size: 11px;
}
</style>
