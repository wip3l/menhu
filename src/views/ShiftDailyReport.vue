<template>
  <div class="dr-shell">
    <header class="dr-topbar">
      <div class="dr-top-left">
        <button type="button" class="dr-back" @click="emit('back')">← 返回门户</button>
        <div class="dr-title">
          <strong>值班日报工作台</strong>
          <span>自动汇聚实时风险告警、电子围栏越界、融合目标轨迹与电磁态势</span>
        </div>
      </div>
      <div class="dr-top-actions">
        <button type="button" class="dr-btn" @click="syncFromLiveSituation">↻ 从实时态势自动汇聚</button>
        <button type="button" class="dr-btn" @click="createNewReport">+ 新建班次日报</button>
        <button type="button" class="dr-btn primary" @click="exportMarkdown">⬇ 导出日报 (.md)</button>
        <button type="button" class="dr-btn" @click="printReport">🖨 打印 / PDF</button>
      </div>
    </header>

    <div class="dr-body">
      <!-- 左侧历史日报清单 -->
      <aside class="dr-sidebar">
        <div class="dr-side-head">值班交接台账 ({{ reports.length }})</div>
        <div class="dr-list">
          <article
            v-for="r in reports"
            :key="r.id"
            class="dr-list-item"
            :class="{ active: activeReport?.id === r.id }"
            @click="activeId = r.id"
          >
            <div class="dr-item-top">
              <strong>{{ r.date }}</strong>
              <span class="dr-status-tag" :class="statusClass(r.status)">{{ r.status }}</span>
            </div>
            <div class="dr-item-shift">{{ r.shift }}</div>
            <div class="dr-item-meta">{{ r.dutyOfficer }} · {{ r.alertLevel }}</div>
          </article>
        </div>
      </aside>

      <!-- 主编辑与预览工作区 -->
      <main v-if="activeReport" class="dr-main">
        <div class="dr-kpi-row">
          <div class="dr-kpi">
            <small>当前实时融合目标</small>
            <strong>{{ liveTargets.length }} 批</strong>
          </div>
          <div class="dr-kpi">
            <small>实时风险告警累计</small>
            <strong class="danger">{{ liveAlerts.length }} 条</strong>
          </div>
          <div class="dr-kpi">
            <small>启用电子围栏</small>
            <strong>{{ liveGeofences.filter((g) => g.visible).length }} / {{ liveGeofences.length }}</strong>
          </div>
          <div class="dr-kpi">
            <small>当前审签状态</small>
            <strong class="ok">{{ activeReport.status }}</strong>
          </div>
        </div>

        <section class="dr-sheet">
          <div class="dr-sheet-head">
            <div>
              <h2>{{ activeReport.date }} · 电子对抗情报值班日报</h2>
              <small>最后保存：{{ activeReport.updatedAt }}</small>
            </div>
            <div class="dr-workflow-btns">
              <button type="button" class="dr-btn" @click="setStatus('草稿')">退回草稿</button>
              <button type="button" class="dr-btn" @click="setStatus('待审核')">提交审核</button>
              <button type="button" class="dr-btn primary" @click="setStatus('已归档')">审核归档</button>
            </div>
          </div>

          <div class="dr-meta-grid">
            <label><span>值班日期</span><input v-model="activeReport.date" type="date" /></label>
            <label>
              <span>值班班次</span>
              <select v-model="activeReport.shift">
                <option value="白班 (08:00-20:00)">白班 (08:00-20:00)</option>
                <option value="夜班 (20:00-08:00)">夜班 (20:00-08:00)</option>
              </select>
            </label>
            <label><span>值班参谋</span><input v-model="activeReport.dutyOfficer" /></label>
            <label>
              <span>戒备等级</span>
              <select v-model="activeReport.alertLevel">
                <option value="一级战备">一级战备</option>
                <option value="二级戒备">二级戒备</option>
                <option value="三级常态">三级常态</option>
              </select>
            </label>
          </div>

          <div class="dr-section">
            <h3>一、本班次整体态势综述</h3>
            <textarea v-model="activeReport.summary" rows="3"></textarea>
          </div>

          <div class="dr-section">
            <div class="dr-sec-head">
              <h3>二、重点关注目标与围栏越界动态（{{ activeReport.keyTargets.length }}）</h3>
              <button type="button" class="dr-mini-btn" @click="addTargetRow">+ 添加目标条目</button>
            </div>
            <table class="dr-table">
              <thead>
                <tr>
                  <th style="width: 170px">重点目标</th>
                  <th style="width: 170px">活动区域 / 围栏</th>
                  <th>行为与载荷表现</th>
                  <th>研判结论</th>
                  <th style="width: 55px">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in activeReport.keyTargets" :key="idx">
                  <td><input v-model="row.target" /></td>
                  <td><input v-model="row.area" /></td>
                  <td><input v-model="row.behavior" /></td>
                  <td><input v-model="row.assessment" /></td>
                  <td><button type="button" class="dr-del" @click="activeReport.keyTargets.splice(idx, 1)">删</button></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="dr-section">
            <h3>三、电磁频谱与通信网态势摘要</h3>
            <textarea v-model="activeReport.emSummary" rows="2"></textarea>
          </div>

          <div class="dr-section">
            <h3>四、处置措施执行记录</h3>
            <textarea v-model="activeReport.disposalRecords" rows="3"></textarea>
          </div>

          <div class="dr-section">
            <h3>五、下班次交接盯防事项</h3>
            <textarea v-model="activeReport.handoverNotes" rows="2"></textarea>
          </div>

          <div class="dr-save-row">
            <button type="button" class="dr-btn primary" @click="saveAll">保存当前值班日报</button>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getSharedDailyReports,
  getSharedFusionTargets,
  getSharedGeofences,
  getSharedRiskAlerts,
  saveSharedDailyReports,
} from '../shared/ew-knowledge-bridge'

const emit = defineEmits(['back'])

const reports = ref(getSharedDailyReports())
const activeId = ref(reports.value[0]?.id || '')
const liveTargets = ref(getSharedFusionTargets())
const liveAlerts = ref(getSharedRiskAlerts())
const liveGeofences = ref(getSharedGeofences())

const activeReport = computed(() => reports.value.find((r) => r.id === activeId.value) || reports.value[0])

function statusClass(st) {
  if (st === '已归档') return 'done'
  if (st === '待审核') return 'review'
  return 'draft'
}

function saveAll() {
  if (activeReport.value) {
    activeReport.value.updatedAt = new Date().toISOString().slice(0, 19).replace('T', ' ')
  }
  saveSharedDailyReports(reports.value)
  ElMessage.success('值班日报已持久化保存')
}

function setStatus(st) {
  if (!activeReport.value) return
  activeReport.value.status = st
  saveAll()
  ElMessage.success(`日报状态已流转为「${st}」`)
}

function createNewReport() {
  const today = new Date().toISOString().slice(0, 10)
  const created = {
    id: `dr-${Date.now()}`,
    date: today,
    shift: '白班 (08:00-20:00)',
    dutyOfficer: 'superadmin',
    reviewer: '值班主任',
    status: '草稿',
    alertLevel: '二级戒备',
    updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    summary: `自动初始化 ${today} 值班态势：当前在线融合目标 ${liveTargets.value.length} 批，实时风险告警 ${liveAlerts.value.length} 条。`,
    keyTargets: [],
    emSummary: '截获雷达辐射源 90 个，活跃通信网 24 个。',
    disposalRecords: '按预案完成当面防空预警与频谱巡检。',
    handoverNotes: '持续关注边境高危电子围栏动向。',
  }
  reports.value.unshift(created)
  activeId.value = created.id
  saveAll()
}

function syncFromLiveSituation() {
  liveTargets.value = getSharedFusionTargets()
  liveAlerts.value = getSharedRiskAlerts()
  liveGeofences.value = getSharedGeofences()
  if (!activeReport.value) return

  const highAlerts = liveAlerts.value.slice(0, 4)
  activeReport.value.keyTargets = highAlerts.map((a) => ({
    target: a.targetName,
    area: a.fenceName,
    behavior: a.summary,
    assessment: `${a.level}（风险分 ${Number(a.riskScore || 75).toFixed(1)}）`,
  }))
  activeReport.value.summary = `截至 ${new Date().toTimeString().slice(0, 8)}，实时监测融合目标 ${liveTargets.value.length} 批，累计电子围栏风险告警 ${liveAlerts.value.length} 条（高风险 ${liveAlerts.value.filter((a) => a.severity === 'critical').length} 条），已自动同步至本班次重点动态清单。`
  saveAll()
  ElMessage.success('已从分析决策与多源融合实时底座自动汇聚最新告警与重点目标')
}

function addTargetRow() {
  activeReport.value?.keyTargets.push({ target: '', area: '', behavior: '', assessment: '' })
}

function exportMarkdown() {
  const r = activeReport.value
  if (!r) return
  const md = [
    `# ${r.date} 电子对抗情报值班日报`,
    ``,
    `- **班次**：${r.shift}`,
    `- **值班参谋**：${r.dutyOfficer}`,
    `- **戒备等级**：${r.alertLevel}`,
    `- **状态**：${r.status}`,
    ``,
    `## 一、整体态势综述`,
    r.summary,
    ``,
    `## 二、重点目标与围栏动态`,
    `| 目标 | 区域/围栏 | 行为表现 | 研判结论 |`,
    `|---|---|---|---|`,
    ...r.keyTargets.map((t) => `| ${t.target} | ${t.area} | ${t.behavior} | ${t.assessment} |`),
    ``,
    `## 三、电磁频谱态势`,
    r.emSummary,
    ``,
    `## 四、处置记录`,
    r.disposalRecords,
    ``,
    `## 五、交接盯防事项`,
    r.handoverNotes,
  ].join('\n')

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `值班日报_${r.date}.md`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success(`已导出 值班日报_${r.date}.md`)
}

function printReport() {
  window.print()
}
</script>

<style scoped>
.dr-shell {
  min-height: 100dvh;
  background: #030912;
  color: #e6f2ff;
  display: flex;
  flex-direction: column;
}
.dr-topbar {
  min-height: 56px;
  padding: 8px 18px;
  background: #071222;
  border-bottom: 1px solid #1b314d;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}
.dr-top-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.dr-back {
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid #284566;
  background: #0d1d33;
  color: #e6f2ff;
  font-size: 12.5px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.dr-title strong {
  font-size: 16px;
  margin-right: 10px;
  white-space: nowrap;
}
.dr-title span {
  font-size: 12px;
  color: #8ba5c0;
}
.dr-top-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.dr-btn {
  padding: 6px 11px;
  border-radius: 6px;
  border: 1px solid #2a486b;
  background: #0f2138;
  color: #dcebfa;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.dr-btn.primary {
  background: #64b8ff;
  border-color: #64b8ff;
  color: #061424;
  font-weight: 700;
}
.dr-body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.dr-sidebar {
  width: 260px;
  background: #06101d;
  border-right: 1px solid #1a2f4a;
  padding: 14px 12px;
  overflow-y: auto;
}
.dr-side-head {
  font-size: 12px;
  font-weight: 700;
  color: #84a0bc;
  margin-bottom: 10px;
}
.dr-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dr-list-item {
  padding: 10px 12px;
  border-radius: 7px;
  background: #0d1b2e;
  border: 1px solid #1d334f;
  cursor: pointer;
}
.dr-list-item.active {
  border-color: #64b8ff;
  background: rgba(100, 184, 255, 0.14);
}
.dr-item-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.dr-status-tag {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 99px;
}
.dr-status-tag.done { background: rgba(30, 187, 108, 0.2); color: #6be7a8; }
.dr-status-tag.review { background: rgba(230, 176, 29, 0.2); color: #ffd56b; }
.dr-status-tag.draft { background: rgba(100, 184, 255, 0.2); color: #8ccaff; }
.dr-item-shift {
  font-size: 12px;
  color: #c2d7ec;
}
.dr-item-meta {
  font-size: 11px;
  color: #7c97b3;
  margin-top: 3px;
}
.dr-main {
  flex: 1;
  padding: 18px 24px 32px;
  overflow-y: auto;
  background: #0a1424;
}
.dr-kpi-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
.dr-kpi {
  background: #101f33;
  border: 1px solid #1e3550;
  border-radius: 8px;
  padding: 12px 14px;
}
.dr-kpi small {
  display: block;
  font-size: 11.5px;
  color: #84a0bc;
}
.dr-kpi strong {
  display: block;
  margin-top: 5px;
  font-size: 20px;
  color: #64b8ff;
}
.dr-kpi strong.danger { color: #ff6477; }
.dr-kpi strong.ok { color: #2bd4a7; }
.dr-sheet {
  background: #101f33;
  border: 1px solid #203956;
  border-radius: 10px;
  padding: 18px 20px;
}
.dr-sheet-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 12px;
  border-bottom: 1px solid #1d334f;
  margin-bottom: 14px;
}
.dr-sheet-head h2 {
  margin: 0 0 4px;
  font-size: 18px;
}
.dr-sheet-head small {
  font-size: 11.5px;
  color: #84a0bc;
}
.dr-workflow-btns {
  display: flex;
  gap: 8px;
}
.dr-meta-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
.dr-meta-grid label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: #9ab5d1;
}
.dr-meta-grid input,
.dr-meta-grid select,
.dr-section textarea,
.dr-table input {
  padding: 7px 10px;
  border-radius: 5px;
  border: 1px solid #294666;
  background: #091525;
  color: #eaf4ff;
  font-size: 12.5px;
  width: 100%;
  font-family: inherit;
}
.dr-section {
  margin-bottom: 16px;
}
.dr-section h3 {
  margin: 0 0 8px;
  font-size: 14px;
  color: #8ccaff;
}
.dr-sec-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.dr-mini-btn {
  padding: 4px 10px;
  border-radius: 5px;
  border: 1px solid #2a486b;
  background: #0d1d33;
  color: #8ccaff;
  font-size: 12px;
  cursor: pointer;
}
.dr-table {
  width: 100%;
  border-collapse: collapse;
}
.dr-table th,
.dr-table td {
  padding: 6px;
  border-bottom: 1px solid #1b304a;
  font-size: 12px;
  text-align: left;
}
.dr-table th {
  color: #9ec5ea;
}
.dr-del {
  background: none;
  border: none;
  color: #ff7c8a;
  cursor: pointer;
}
.dr-save-row {
  display: flex;
  justify-content: flex-end;
  padding-top: 10px;
  border-top: 1px solid #1d334f;
}
</style>
