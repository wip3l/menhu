<template>
  <section class="decision-deck">
    <div class="dd-head">
      <div class="dd-title">
        <strong>6 步闭环指挥决策</strong>
        <select v-model="decisionLoopState.activeDecisionTargetId" class="dd-target-select">
          <option v-for="item in assessedTargets" :key="item.target.id" :value="item.target.id">
            {{ item.target.id }} · {{ item.target.model }} ({{ item.assessment.threatScore }}分)
          </option>
        </select>
      </div>
      <div class="dd-head-actions">
        <button type="button" class="dd-run-all" :disabled="decisionLoopState.decisionRunning" @click="runFullDecisionChain()">
          {{ decisionLoopState.decisionRunning ? '推演中...' : '一键全链路推演' }}
        </button>
        <button type="button" class="dd-download" @click="downloadDisposalDocument">下载处置建议</button>
      </div>
    </div>

    <!-- 8081 底部 6 大快捷动作胶囊 -->
    <div class="dd-quick-pills">
      <button
        v-for="btn in quickButtons"
        :key="btn.key"
        type="button"
        class="dd-pill"
        :class="{ done: hasStep(btn.key) }"
        @click="runDecisionStep(btn.key)"
      >
        {{ btn.label }}
      </button>
    </div>

    <!-- 6 步结构化研判输出卡片 -->
    <div v-if="decisionLoopState.decisionOutputs.length" class="dd-results">
      <article v-for="out in decisionLoopState.decisionOutputs" :key="`${out.key}-${out.targetId}`" class="dd-card">
        <header>
          <strong>{{ out.title }}</strong>
          <time>{{ out.generatedAt }}</time>
        </header>

        <!-- ① 目标识别 -->
        <template v-if="out.key === 'identify'">
          <div class="dd-kv-tag">{{ out.payload.vid }} · {{ out.payload.method }}</div>
          <div class="dd-param-grid">
            <div v-for="p in out.payload.emParams" :key="p.label" class="dd-param">
              <small>{{ p.label }}</small>
              <strong>{{ p.value }}</strong>
            </div>
          </div>
          <div class="dd-subhead">候选机型匹配度对比</div>
          <div v-for="c in out.payload.candidates" :key="c.model" class="dd-bar-row">
            <div class="dd-bar-meta">
              <span>{{ c.model }}</span>
              <strong>{{ c.probability }}%</strong>
            </div>
            <div class="dd-bar-track"><i :style="{ width: `${c.probability}%` }"></i></div>
          </div>
          <p class="dd-summary">{{ out.payload.summary }}</p>
        </template>

        <!-- ② 起降分析 -->
        <template v-else-if="out.key === 'airport'">
          <div v-for="ap in out.payload.airports" :key="ap.name" class="dd-bar-row">
            <div class="dd-bar-meta">
              <span>{{ ap.name }} ({{ ap.icao }})</span>
              <strong>{{ ap.prob }}%</strong>
            </div>
            <div class="dd-bar-track"><i class="teal" :style="{ width: `${ap.prob}%` }"></i></div>
            <small class="dd-note">端点距离 {{ ap.distanceKm }} km · {{ ap.evidence }}</small>
          </div>
        </template>

        <!-- ③ 主航线匹配 -->
        <template v-else-if="out.key === 'corridor'">
          <table class="dd-table">
            <thead>
              <tr><th>候选航线</th><th>匹配度</th><th>均偏/P95</th><th>航向一致</th></tr>
            </thead>
            <tbody>
              <tr v-for="c in out.payload.corridors" :key="c.name">
                <td>{{ c.name }}</td>
                <td><strong>{{ c.matchPct }}%</strong></td>
                <td>{{ c.avgDevKm }} / {{ c.p95Km }}km</td>
                <td>{{ c.headingAlignPct }}%</td>
              </tr>
            </tbody>
          </table>
        </template>

        <!-- ④ 轨迹预测 -->
        <template v-else-if="out.key === 'forecast'">
          <div class="dd-metric-strip">
            <span><small>预测点数</small><strong>{{ out.payload.predictedPoints }}</strong></span>
            <span><small>预计到达</small><strong>{{ out.payload.etaMinutes }} min</strong></span>
            <span><small>置信度</small><strong>{{ out.payload.confidencePct }}%</strong></span>
          </div>
          <div class="dd-subhead">任务区域入侵概率分布</div>
          <div v-for="z in out.payload.intrusionZones" :key="z.name" class="dd-bar-row">
            <div class="dd-bar-meta">
              <span>{{ z.name }}</span>
              <strong>{{ z.prob }}%</strong>
            </div>
            <div class="dd-bar-track"><i class="warn" :style="{ width: `${z.prob}%` }"></i></div>
          </div>
        </template>

        <!-- ⑤ 威胁评估报告 -->
        <template v-else-if="out.key === 'threatReport'">
          <div class="dd-threat-banner">
            <strong>综合评分 {{ out.payload.score5 }} / 5.0</strong>
            <span>{{ out.payload.riskTag }}</span>
          </div>
          <div class="dd-report-block"><b>态势判断：</b>{{ out.payload.sections.judgment }}</div>
          <div class="dd-report-block"><b>综合分析：</b>{{ out.payload.sections.analysis }}</div>
          <div class="dd-report-block"><b>处置建议：</b>{{ out.payload.sections.advice }}</div>
          <ul class="dd-evidence">
            <li v-for="e in out.payload.sections.evidence" :key="e">{{ e }}</li>
          </ul>
        </template>

        <!-- ⑥ 处置措施推荐 -->
        <template v-else-if="out.key === 'disposal'">
          <div v-for="p in out.payload.plans" :key="p.priority" class="dd-plan-card" :class="p.priority.toLowerCase()">
            <div class="dd-plan-top">
              <span class="dd-prio">优先级 {{ p.priority }}</span>
              <strong>{{ p.name }}</strong>
            </div>
            <div class="dd-plan-meta">{{ p.timing }} · {{ p.source }}</div>
            <ol class="dd-plan-steps">
              <li v-for="s in p.steps" :key="s">{{ s }}</li>
            </ol>
            <div class="dd-plan-foot">
              <div><b>协同资源：</b>{{ p.resources }}</div>
              <div><b>预期效果：</b>{{ p.effect }}</div>
              <div><b>升级条件：</b>{{ p.escalation }}</div>
            </div>
          </div>
          <button type="button" class="dd-download full" @click="downloadDisposalDocument">
            ⬇ 下载处置建议文档 (.md)
          </button>
        </template>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { assessedTargets } from '../stores/battleAssessmentStore'
import {
  decisionLoopState,
  downloadDisposalDocument,
  runDecisionStep,
  runFullDecisionChain,
  type DecisionStepKey,
} from '../stores/decisionLoopStore'

const quickButtons: Array<{ key: DecisionStepKey; label: string }> = [
  { key: 'identify', label: '目标识别' },
  { key: 'airport', label: '起降分析' },
  { key: 'corridor', label: '主航线匹配' },
  { key: 'forecast', label: '轨迹预测' },
  { key: 'threatReport', label: '威胁评估报告' },
  { key: 'disposal', label: '处置措施推荐' },
]

function hasStep(key: DecisionStepKey) {
  return decisionLoopState.decisionOutputs.some((o) => o.key === key)
}

onMounted(() => {
  if (!decisionLoopState.activeDecisionTargetId && assessedTargets.value.length) {
    decisionLoopState.activeDecisionTargetId = assessedTargets.value[0].target.id
  }
})
</script>

<style scoped>
.decision-deck {
  margin: 8px 10px 10px;
  padding: 10px;
  border-radius: 7px;
  background: rgba(12, 24, 40, 0.94);
  border: 1px solid #264366;
  color: #e2effb;
  font-size: 12px;
}
.dd-head {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 8px;
}
.dd-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.dd-title strong {
  color: #64b8ff;
  font-size: 12.5px;
  white-space: nowrap;
}
.dd-target-select {
  flex: 1;
  min-width: 0;
  padding: 4px 6px;
  border-radius: 4px;
  border: 1px solid #2a486b;
  background: #081524;
  color: #e4f2ff;
  font-size: 11px;
}
.dd-head-actions {
  display: flex;
  gap: 6px;
}
.dd-run-all,
.dd-download {
  flex: 1;
  padding: 5px 8px;
  border-radius: 4px;
  border: 1px solid #4ea9f8;
  background: #64b8ff;
  color: #061424;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}
.dd-download {
  background: rgba(30, 187, 108, 0.16);
  border-color: rgba(30, 187, 108, 0.5);
  color: #6be7a8;
}
.dd-download.full {
  width: 100%;
  margin-top: 6px;
}
.dd-quick-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 8px;
}
.dd-pill {
  padding: 4px 8px;
  border-radius: 99px;
  border: 1px solid #2a486b;
  background: #0d1d31;
  color: #bed7f0;
  font-size: 11px;
  cursor: pointer;
}
.dd-pill:hover,
.dd-pill.done {
  border-color: #64b8ff;
  background: rgba(100, 184, 255, 0.18);
  color: #dff0ff;
}
.dd-results {
  display: flex;
  flex-direction: column;
  gap: 9px;
  max-height: 360px;
  overflow-y: auto;
  padding-right: 2px;
}
.dd-card {
  padding: 9px 10px;
  border-radius: 6px;
  background: #0a1626;
  border: 1px solid #1e3754;
}
.dd-card header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
  color: #7cc5ff;
  font-size: 12px;
}
.dd-card time {
  font-size: 10.5px;
  color: #7c97b3;
}
.dd-kv-tag {
  font-size: 11px;
  color: #9ed2ff;
  margin-bottom: 6px;
}
.dd-param-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 5px;
  margin-bottom: 8px;
}
.dd-param {
  padding: 4px 6px;
  border-radius: 4px;
  background: #0f2036;
  display: flex;
  flex-direction: column;
}
.dd-param small {
  font-size: 10px;
  color: #849fb9;
}
.dd-param strong {
  font-size: 11px;
  color: #e7f3ff;
}
.dd-subhead {
  font-size: 11px;
  font-weight: 700;
  color: #9ec5ea;
  margin: 6px 0 4px;
}
.dd-bar-row {
  margin-bottom: 6px;
}
.dd-bar-meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  margin-bottom: 2px;
}
.dd-bar-track {
  height: 6px;
  border-radius: 99px;
  background: #162942;
  overflow: hidden;
}
.dd-bar-track i {
  display: block;
  height: 100%;
  background: #64b8ff;
  border-radius: 99px;
}
.dd-bar-track i.teal {
  background: #2bd4a7;
}
.dd-bar-track i.warn {
  background: #ff7a33;
}
.dd-note {
  display: block;
  font-size: 10.5px;
  color: #85a0bb;
  margin-top: 2px;
}
.dd-summary {
  margin: 6px 0 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: #c5daf0;
}
.dd-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.dd-table th,
.dd-table td {
  padding: 4px 5px;
  border-bottom: 1px solid #1b314a;
  text-align: left;
}
.dd-table th {
  color: #8fb4d8;
}
.dd-metric-strip {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-bottom: 6px;
}
.dd-metric-strip span {
  padding: 5px;
  border-radius: 4px;
  background: #0f2036;
  text-align: center;
  display: flex;
  flex-direction: column;
}
.dd-metric-strip small {
  font-size: 10px;
  color: #849fb9;
}
.dd-metric-strip strong {
  font-size: 12.5px;
  color: #64b8ff;
}
.dd-threat-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px;
  border-radius: 5px;
  background: rgba(255, 79, 97, 0.16);
  border: 1px solid rgba(255, 79, 97, 0.4);
  color: #ff8b97;
  margin-bottom: 6px;
}
.dd-report-block {
  font-size: 11.5px;
  line-height: 1.5;
  margin-bottom: 4px;
  color: #cde0f3;
}
.dd-evidence {
  margin: 4px 0 0 16px;
  padding: 0;
  font-size: 11px;
  color: #9cb8d4;
}
.dd-plan-card {
  padding: 7px 8px;
  border-radius: 5px;
  background: #0e1e33;
  border: 1px solid #223c5c;
  border-left: 3px solid #ff5c72;
  margin-bottom: 6px;
}
.dd-plan-card.p2 {
  border-left-color: #ffc83d;
}
.dd-plan-card.p3 {
  border-left-color: #64b8ff;
}
.dd-plan-top {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 3px;
}
.dd-prio {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(255, 92, 114, 0.22);
  color: #ff8c9a;
}
.dd-plan-card.p2 .dd-prio {
  background: rgba(255, 200, 61, 0.2);
  color: #ffd56b;
}
.dd-plan-card.p3 .dd-prio {
  background: rgba(100, 184, 255, 0.2);
  color: #8ccaff;
}
.dd-plan-meta {
  font-size: 10.5px;
  color: #84a0bc;
  margin-bottom: 4px;
}
.dd-plan-steps {
  margin: 0 0 5px 16px;
  padding: 0;
  font-size: 11px;
  line-height: 1.45;
  color: #d0e2f4;
}
.dd-plan-foot {
  font-size: 10.5px;
  line-height: 1.45;
  color: #9ab6d2;
}
</style>
