<template>
  <div class="threat-panel-content">
    <div class="threat-overview">
      <button
        type="button"
        class="ov-card ov-all"
        :class="{ active: battleAssessmentState.threatFilter === '全部' }"
        @click="battleAssessmentState.threatFilter = '全部'"
      >
        <span><i></i>融合目标</span>
        <strong>{{ assessedTargets.length }}<em>批</em></strong>
      </button>
      <button
        type="button"
        class="ov-card ov-high"
        :class="{ active: battleAssessmentState.threatFilter === '高' }"
        @click="toggleFilter('高')"
      >
        <span><i></i>高危威胁</span>
        <strong>{{ highThreatCount }}<em>批</em></strong>
      </button>
      <button
        type="button"
        class="ov-card ov-mid"
        :class="{ active: battleAssessmentState.threatFilter === '中' }"
        @click="toggleFilter('中')"
      >
        <span><i></i>中危威胁</span>
        <strong>{{ mediumThreatCount }}<em>批</em></strong>
      </button>
      <button
        type="button"
        class="ov-card ov-ring"
        @click="openFriendlyDefense"
      >
        <span><i></i>警戒圈内</span>
        <strong>{{ inAlertRingCount }}<em>批</em></strong>
      </button>
    </div>

    <div class="threat-sync-bar">
      <span>
        已联动：目标跟踪 {{ assessedTargets.length }} 批 · 情报基线 {{ battleAssessmentState.baselines.length }} 条
      </span>
      <span class="auto-sync-indicator"><i></i>全自动实时同步</span>
    </div>

    <div class="threat-list">
      <button
        v-for="{ target, assessment } in filteredAssessedTargets"
        :key="target.id"
        type="button"
        class="threat-card"
        :class="[
          levelClass(assessment.threatLevel),
          { selected: battleAssessmentState.selectedTargetId === target.id }
        ]"
        @click="onPickTarget(target.id)"
      >
        <div class="threat-score-col">
          <strong>{{ assessment.threatScore }}</strong>
          <span>{{ assessment.threatLevel }}危</span>
        </div>
        <div class="threat-body">
          <div class="threat-head">
            <b>{{ target.id }} · {{ target.model }}</b>
            <em class="prob-tag">{{ target.probability }}%</em>
          </div>
          <div class="threat-sub-row">
            <span class="method-pill" :class="target.hasAdsb ? 'is-adsb' : 'is-osint'">
              {{ target.hasAdsb ? 'ADS-B锁定' : '载荷+开源库推理' }}
            </span>
            <span class="intent-pill">{{ assessment.primaryIntent }} {{ assessment.primaryIntentProb }}%</span>
          </div>
          <div class="threat-approach">
            <span>距 {{ assessment.nearestAsset.name.slice(0, 8) }} <b>{{ assessment.minDistanceKm }} km</b></span>
            <span v-if="assessment.isApproaching" class="approaching-flag">
              接近中{{ assessment.etaMinutes ? ` · ETA ${assessment.etaMinutes}分` : '' }}
            </span>
            <span v-else class="non-approaching">{{ assessment.ringZone }}</span>
          </div>
          <div v-if="deviatedCount(assessment) > 0" class="threat-dev-hint">
            偏离历史基线 {{ deviatedCount(assessment) }} 项 · 点击展开四系统研判
          </div>
        </div>
      </button>
      <div v-if="!filteredAssessedTargets.length" class="threat-empty">当前威胁等级下暂无融合目标</div>
    </div>

    <footer class="threat-footer">
      <button type="button" @click="openBaselineWorkbench">
        打开底部「历史规律基线比对」工作台
      </button>
      <button type="button" class="secondary" @click="openFriendlyDefense">
        我方防务与警戒圈设置
      </button>
    </footer>
  </div>
</template>

<script setup lang="ts">
import {
  assessedTargets,
  battleAssessmentState,
  filteredAssessedTargets,
  highThreatCount,
  inAlertRingCount,
  mediumThreatCount,
  selectBattleTarget,
} from '../stores/battleAssessmentStore'
import { clearEntitySelection } from '../stores/entityStore'
import { selectMapTool } from '../stores/mapToolStore'
import { openActivityTab } from '../stores/bottomPanelStore'
import type { TargetThreatAssessment } from '../../../src/shared/ew-knowledge-bridge'

function toggleFilter(level: '高' | '中' | '低') {
  battleAssessmentState.threatFilter = battleAssessmentState.threatFilter === level ? '全部' : level
}

function levelClass(level: string) {
  return level === '高' ? 'lv-high' : level === '中' ? 'lv-mid' : 'lv-low'
}

function deviatedCount(assessment: TargetThreatAssessment) {
  return assessment.baselineComparisons.filter((c) => c.deviated).length
}

function onPickTarget(targetId: string) {
  clearEntitySelection()
  selectBattleTarget(targetId, true)
}

function openFriendlyDefense() {
  selectMapTool('我方防务')
}

function openBaselineWorkbench() {
  openActivityTab('', '历史规律基线比对')
}
</script>

<style scoped>
.threat-panel-content {
  height: calc(100% - 38px);
  display: flex;
  flex-direction: column;
  min-height: 0;
  font-size: 14px;
}
.threat-overview {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(71, 140, 190, 0.2);
  flex: none;
}
.ov-card {
  --tone: #71c5f3;
  display: grid;
  gap: 5px;
  padding: 7px 8px;
  text-align: left;
  color: #dcecf6;
  background: #0e1e2b;
  border: 1px solid rgba(70, 124, 165, 0.34);
  border-radius: 3px;
  cursor: pointer;
}
.ov-card.ov-high { --tone: #ff6879; }
.ov-card.ov-mid { --tone: #e6c763; }
.ov-card.ov-ring { --tone: #5ee6dc; }
.ov-card.active,
.ov-card:hover {
  background: rgba(37, 103, 148, 0.34);
  border-color: var(--tone);
}
.ov-card span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  color: #a6c3d5;
  white-space: nowrap;
}
.ov-card span i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tone);
}
.ov-card strong {
  color: var(--tone);
  font-size: 20px;
  line-height: 1;
}
.ov-card em {
  margin-left: 3px;
  font-size: 14px;
  font-style: normal;
  color: #8faac0;
}
.threat-sync-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 12px;
  background: rgba(12, 27, 40, 0.9);
  border-bottom: 1px solid rgba(71, 140, 190, 0.16);
  color: #8ab0c8;
  font-size: 14px;
  flex: none;
}
.auto-sync-indicator {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #5be59e;
  font-size: 14px;
  white-space: nowrap;
}
.auto-sync-indicator i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #44dc8e;
  box-shadow: 0 0 6px rgba(68, 220, 142, 0.85);
}
.threat-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 12px;
  scrollbar-width: thin;
  scrollbar-color: #355e79 #0c1924;
}
.threat-card {
  --tone: #64b9e8;
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  width: 100%;
  padding: 0;
  margin-bottom: 9px;
  overflow: hidden;
  text-align: left;
  background: rgba(13, 27, 39, 0.92);
  border: 1px solid rgba(70, 124, 165, 0.34);
  border-radius: 4px;
  color: #d7e5ef;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}
.threat-card.lv-high { --tone: #ff7888; }
.threat-card.lv-mid { --tone: #e8cd77; }
.threat-card:hover,
.threat-card.selected {
  border-color: var(--tone);
  background: rgba(20, 44, 65, 0.94);
}
.threat-score-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: linear-gradient(160deg, rgba(16, 44, 66, 0.9), rgba(7, 19, 30, 0.96));
  border-right: 1px solid rgba(74, 137, 181, 0.25);
}
.threat-score-col strong {
  font-size: 20px;
  color: var(--tone);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.threat-score-col span {
  font-size: 14px;
  color: var(--tone);
}
.threat-body {
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.threat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.threat-head b {
  font-size: 14px;
  color: #ecf6fd;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.prob-tag {
  flex: none;
  font-style: normal;
  font-size: 14px;
  padding: 1px 5px;
  border-radius: 2px;
  background: rgba(100, 184, 255, 0.16);
  color: #8ed1f5;
}
.threat-sub-row {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.method-pill {
  font-size: 14px;
  padding: 1px 5px;
  border-radius: 2px;
}
.method-pill.is-adsb {
  background: rgba(30, 187, 108, 0.18);
  color: #5be59e;
}
.method-pill.is-osint {
  background: rgba(230, 176, 29, 0.18);
  color: #f5ce62;
}
.intent-pill {
  font-size: 14px;
  padding: 1px 6px;
  border-radius: 2px;
  background: rgba(170, 135, 245, 0.2);
  color: #cdb6ff;
}
.threat-approach {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 14px;
  color: #9cb8cc;
}
.threat-approach b {
  color: #e4f2fb;
}
.approaching-flag {
  color: #ff8c99;
  font-weight: 500;
}
.non-approaching {
  color: #7ea3bc;
}
.threat-dev-hint {
  font-size: 14px;
  color: #f3c867;
  padding-top: 2px;
  border-top: 1px dashed rgba(243, 200, 103, 0.25);
}
.threat-empty {
  text-align: center;
  padding: 28px 0;
  color: #7d9cb2;
}
.threat-footer {
  flex: none;
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  border-top: 1px solid rgba(71, 140, 190, 0.22);
  background: #0d1f2d;
}
.threat-footer button {
  height: 32px;
  border-radius: 3px;
  border: 1px solid #4897c7;
  background: #17496b;
  color: #e7f6ff;
  font-size: 14px;
  cursor: pointer;
}
.threat-footer button.secondary {
  border-color: #345c76;
  background: #102636;
  color: #a5cde5;
}
.threat-footer button:hover {
  filter: brightness(1.12);
}
</style>
