<template>
  <div class="ip-result-stage">
    <!-- 核心指标 -->
    <div class="ip-kpi-grid">
      <div v-for="kpi in kpis" :key="kpi.label" class="ip-kpi-card">
        <span>{{ kpi.label }}</span>
        <strong :style="{ color: kpi.color }">{{ kpi.value }}</strong>
        <small>{{ kpi.note }}</small>
      </div>
    </div>

    <el-tabs v-model="tab" class="ip-result-tabs">
      <!-- 1. 物理/逻辑拓扑与用频规律 -->
      <el-tab-pane label="物理/逻辑拓扑与用频规律" name="topology">
        <div class="cn-net-bar">
          <span class="cn-bar-label">查看通信网络</span>
          <el-select v-model="netId" size="small" style="width: 170px">
            <el-option v-for="n in scopedNets" :key="n.id" :label="n.id" :value="n.id" />
          </el-select>
          <template v-if="currentMeta">
            <el-tag size="small" effect="plain" type="primary">{{ currentMeta.structure }}</el-tag>
            <span class="cn-metric"><em>主用频段</em>{{ currentMeta.mainBand }}</span>
            <span class="cn-metric"><em>跳频/带宽</em>{{ currentMeta.hopBw }}</span>
            <span class="cn-metric"><em>核心枢纽</em>{{ currentMeta.hub }}</span>
          </template>
        </div>

        <div class="ip-charts cols-2" style="margin-bottom: 10px">
          <ChartPanel title="物理组网拓扑（GIS 空间节点与射频链路）" :note="`${netId} · 成员空间位置与同网共现关系`" :accent="ACCENT">
            <div class="ip-gis-wrap" style="height: 295px">
              <AMapGis :points="memberPoints" :links="memberLinks" height="100%" />
              <span class="ip-gis-tag">{{ netId }} 物理拓扑</span>
            </div>
          </ChartPanel>
          <ChartPanel title="逻辑组网拓扑（指挥-中继-作战层级）" :note="`${netId} · 核心通联结构`" is-chart :accent="ACCENT">
            <EChart :option="logicalTopoOption" :height="295" />
          </ChartPanel>
        </div>

        <div class="ip-charts cols-2">
          <ChartPanel title="通信组网用频规律分布（按频段统计）" is-chart :accent="ACCENT">
            <EChart :option="netFreqUsageOption" :height="245" />
          </ChartPanel>
          <ChartPanel title="各通信网拓扑形态与用频规律汇总" :accent="ACCENT">
            <el-table :data="summaryRows" height="245" size="small">
              <el-table-column prop="netId" label="通信网" width="88" class-name="mono" />
              <el-table-column prop="structure" label="逻辑拓扑形态" min-width="104" show-overflow-tooltip />
              <el-table-column prop="mainBand" label="主用频段" min-width="112" show-overflow-tooltip />
              <el-table-column prop="hopBw" label="跳频与带宽" min-width="98" show-overflow-tooltip />
              <el-table-column prop="activeWindow" label="活跃时段" width="104" align="center" class-name="mono" />
            </el-table>
          </ChartPanel>
        </div>
      </el-tab-pane>

      <!-- 2. 组网规模与出入网规律 -->
      <el-tab-pane label="组网规模与出入网规律" name="scale">
        <div class="ip-charts cols-2" style="margin-bottom: 10px">
          <ChartPanel title="各通信网观测频次与平均规模" is-chart :accent="ACCENT">
            <EChart :option="netOverviewOption" :height="250" />
          </ChartPanel>
          <ChartPanel :title="`${netId} 成员规模变化轨迹`" note="虚线为该网历史平均成员数" is-chart :accent="ACCENT">
            <EChart :option="changeOption" :height="250" />
          </ChartPanel>
        </div>

        <ChartPanel :title="`${netId} 历次出入网成员变动明细`" :accent="ACCENT">
          <el-table :data="diffRows" size="small" max-height="240">
            <el-table-column prop="time" label="观测时间" width="148" class-name="mono" />
            <el-table-column prop="count" label="在网成员数" width="92" align="center" class-name="mono" />
            <el-table-column label="规模变化" width="88" align="center" class-name="mono">
              <template #default="{ row }">
                <span :style="{ color: row.delta > 0 ? '#5fe3a1' : row.delta < 0 ? '#ef7777' : '#8b9cb0' }">
                  {{ row.delta > 0 ? `+${row.delta}` : row.delta }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="common" label="持续在网成员" min-width="165" show-overflow-tooltip />
            <el-table-column prop="added" label="新入网成员" min-width="140" show-overflow-tooltip />
            <el-table-column prop="removed" label="离网成员" min-width="140" show-overflow-tooltip />
            <el-table-column prop="similarity" label="成员重合率" width="96" align="center" class-name="mono" />
          </el-table>
        </ChartPanel>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import AMapGis from '../AMapGis.vue'
import { commNetData } from '../../data/analyses.js'
import { TOOLTIP, GRID, legend, catAxis, valAxis, barSeries, lineSeries } from '../../utils/chart.js'

const ACCENT = '#aa87f5'
const props = defineProps({
  task: { type: Object, required: true },
})

const tab = ref('topology')

const rawData = computed(() => {
  const p = props.task?.params || {}
  const targetId = p.commTargetIds?.length === 1 ? p.commTargetIds[0] : ''
  return commNetData({
    start: p.timeRange?.[0] || '',
    end: p.timeRange?.[1] || '',
    targetId,
  })
})

const scopedNets = computed(() => {
  const ids = props.task?.params?.netIds || []
  if (!ids.length) return rawData.value.nets
  const set = new Set(ids)
  const list = rawData.value.nets.filter((n) => set.has(n.id))
  return list.length ? list : rawData.value.nets
})

const netId = ref(scopedNets.value[0]?.id || '')
watch(
  () => [props.task?.id, scopedNets.value.map((n) => n.id).join(',')],
  () => {
    if (!scopedNets.value.some((n) => n.id === netId.value)) {
      netId.value = scopedNets.value[0]?.id || ''
    }
  },
  { immediate: true }
)

const currentNet = computed(() => scopedNets.value.find((n) => n.id === netId.value) || scopedNets.value[0] || null)
const compositionRows = computed(() => (currentNet.value ? rawData.value.composition(currentNet.value.id) : []))
const memberRows = computed(() => (currentNet.value ? rawData.value.memberFreq(currentNet.value.id) : []))

const kpis = computed(() => {
  const nets = scopedNets.value
  const totalObs = nets.reduce((s, n) => s + n.obsCount, 0)
  const avgMembers = nets.length ? (nets.reduce((s, n) => s + n.avgMembers, 0) / nets.length).toFixed(1) : '0'
  const maxMembers = nets.length ? Math.max(...nets.map((n) => n.maxMembers)) : 0
  return [
    { label: '纳入分析通信网', value: `${nets.length} 个`, note: nets.map((n) => n.id).slice(0, 3).join(' · '), color: '#aa87f5' },
    { label: '组网观测记录', value: `${totalObs} 次`, note: '按时间窗口聚合全部网情观测', color: '#64b8ff' },
    { label: '平均在网规模', value: `${avgMembers} 个`, note: `单次最大观测规模 ${maxMembers} 个成员`, color: '#17c7bb' },
    { label: '当前聚焦网络', value: netId.value || '—', note: currentMeta.value?.structure || '', color: '#e6b01d' },
  ]
})

const NET_PROFILES = [
  { structure: '星型指通 + 网状协同', mainBand: 'L波段 960~1215 MHz (Link16)', hopBw: '51频点跳频 · 3MHz', hub: '湾流 G550 预警指挥节点', activeWindow: '08:00~12:00', vhf: 14, uhf: 38, lband: 62, sat: 24 },
  { structure: '分层树状侦察中继网', mainBand: 'UHF 225~400 MHz + Ku 卫通', hopBw: 'HAVE QUICK II · 25kHz/6MHz', hub: '地面电子侦察指挥中心', activeWindow: '14:00~18:00', vhf: 18, uhf: 54, lband: 29, sat: 46 },
  { structure: '双枢纽电子压制协同网', mainBand: 'UHF 240~360 MHz + IDM', hopBw: '短突发跳频 · 25~50kHz', hub: '20F-ECM 电子干扰中继', activeWindow: '09:30~11:30', vhf: 11, uhf: 48, lband: 42, sat: 16 },
  { structure: '环状海域巡逻通联网', mainBand: 'VHF 118~137 MHz + C波段', hopBw: '定频主用 + 8MHz 图像回传', hub: '卡萨布兰卡海岸空管枢纽', activeWindow: '07:00~15:00', vhf: 42, uhf: 33, lband: 21, sat: 19 },
]

const summaryRows = computed(() =>
  scopedNets.value.map((n, idx) => ({ netId: n.id, ...NET_PROFILES[idx % NET_PROFILES.length] }))
)
const currentMeta = computed(() => summaryRows.value.find((r) => r.netId === netId.value) || summaryRows.value[0] || null)

const memberPoints = computed(() => (currentNet.value ? rawData.value.memberPositions(currentNet.value.id) : []))
const memberLinks = computed(() => {
  const pts = memberPoints.value
  if (pts.length < 2 || !currentNet.value) return []
  const top = rawData.value.coOccur(currentNet.value.id, 8)
  const byName = Object.fromEntries(pts.map((p) => [p.name, p]))
  const links = []
  for (const c of top) {
    const [a, b] = c.pair.split(' + ')
    if (byName[a] && byName[b]) {
      links.push({
        name: `同网共现 ×${c.count}`,
        coords: [[byName[a].lon, byName[a].lat], [byName[b].lon, byName[b].lat]],
        color: 'rgba(170,135,245,0.58)',
      })
    }
  }
  return links
})

const logicalTopoOption = computed(() => {
  const members = memberRows.value.slice(0, 7)
  const meta = currentMeta.value || NET_PROFILES[0]
  const categories = [
    { name: '指挥/预警枢纽', itemStyle: { color: '#ef7777' } },
    { name: '电战/中继节点', itemStyle: { color: '#e6b01d' } },
    { name: '作战/侦察节点', itemStyle: { color: '#64b8ff' } },
  ]
  const nodes = [{ name: meta.hub, category: 0, symbolSize: 36, value: '核心逻辑指挥节点', x: 250, y: 98 }]
  const links = []
  members.forEach((m, idx) => {
    const isRelay = idx < 2
    const x = isRelay ? 140 + idx * 220 : 60 + ((idx - 2) * 380) / Math.max(1, members.length - 3)
    const y = isRelay ? 176 : 252 + (idx % 2) * 14
    nodes.push({
      name: m.member,
      category: isRelay ? 1 : 2,
      symbolSize: isRelay ? 32 : 25,
      value: `观测 ${m.count} 次 · 占比 ${m.ratio}`,
      x,
      y,
    })
    if (isRelay) {
      links.push({ source: meta.hub, target: m.member, value: '态势分发/中继指令', lineStyle: { color: '#e6b01d', width: 2, curveness: 0.08 } })
    } else {
      const parent = members[idx % 2]?.member || meta.hub
      links.push({ source: parent, target: m.member, value: '战术编队协同链', lineStyle: { color: '#64b8ff', width: 1.5, curveness: 0.12 } })
    }
  })
  return {
    tooltip: {
      ...TOOLTIP,
      trigger: 'item',
      formatter: (p) => (p.dataType === 'edge' ? `${p.data.source} → ${p.data.target}<br/>关系：${p.data.value}` : `${p.name}<br/>${p.value || ''}`),
    },
    legend: { ...legend(), data: categories.map((c) => c.name), top: 4, left: 'center', right: 'auto' },
    series: [
      {
        type: 'graph',
        layout: 'none',
        top: 44,
        bottom: 30,
        roam: true,
        categories,
        data: nodes,
        links,
        edgeSymbol: ['none', 'arrow'],
        edgeSymbolSize: [4, 8],
        label: { show: true, position: 'bottom', color: '#dbe4f0', fontSize: 11 },
        emphasis: { focus: 'adjacency' },
      },
    ],
  }
})

const netFreqUsageOption = computed(() => {
  const rows = summaryRows.value
  const selectedBands = props.task?.params?.freqBands || []
  const allSeries = [
    { key: 'VHF 118-137MHz', field: 'vhf', color: '#17c7bb' },
    { key: 'UHF 225-400MHz', field: 'uhf', color: '#64b8ff' },
    { key: 'L波段 Link16', field: 'lband', color: '#aa87f5' },
    { key: 'Ku/Ka 卫通', field: 'sat', color: '#e6b01d' },
  ].filter((s) => !selectedBands.length || selectedBands.includes(s.key))

  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 48, bottom: 34, top: 38 },
    xAxis: catAxis(rows.map((r) => r.netId)),
    yAxis: valAxis('观测频次'),
    series: allSeries.map((s) => ({
      name: s.key,
      type: 'bar',
      stack: 'band',
      data: rows.map((r) => r[s.field]),
      itemStyle: { color: s.color },
      barMaxWidth: 32,
    })),
  }
})

const netOverviewOption = computed(() => {
  const rows = scopedNets.value
  const avgs = rows.map((r) => r.avgMembers)
  const obs = rows.map((r) => r.obsCount)
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 52, right: 52, top: 40, bottom: 36 },
    xAxis: catAxis(rows.map((r) => r.id)),
    yAxis: [valAxis('观测次数'), valAxis('平均成员', { splitLine: { show: false } })],
    series: [
      barSeries('观测次数', obs, ACCENT, { barMaxWidth: 36 }),
      lineSeries('平均成员数', avgs, '#e6b01d', { yAxisIndex: 1, symbolSize: 7 }),
    ],
  }
})

const changeOption = computed(() => {
  const rows = compositionRows.value
  const avg = currentNet.value ? currentNet.value.avgMembers : 0
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 44, bottom: 52, top: 38 },
    xAxis: catAxis(rows.map((r) => r.time.slice(5, 16)), { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 1, rotate: 30 } }),
    yAxis: valAxis('成员数'),
    series: [
      lineSeries('在网成员数', rows.map((r) => r.count), ACCENT, { symbolSize: 6 }),
      { ...lineSeries('平均规模', rows.map(() => avg), '#e6b01d', { symbol: 'none' }), lineStyle: { color: '#e6b01d', width: 1.5, type: 'dashed' } },
    ],
  }
})

const diffRows = computed(() => {
  const rows = compositionRows.value
  return rows.slice(1).map((r, i) => ({
    time: r.time,
    count: r.count,
    delta: r.count - rows[i].count,
    common: r.common,
    added: r.added,
    removed: r.removed,
    similarity: r.similarity,
  }))
})
</script>

<style scoped>
.cn-net-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-bottom: 10px;
  padding: 8px 12px;
  border: 1px solid #1c3551;
  border-radius: 5px;
  background: rgba(13, 27, 44, 0.85);
}
.cn-bar-label {
  font-size: 12px;
  color: #8b9cb0;
}
.cn-metric {
  font-size: 12px;
  color: #d6e4f2;
}
.cn-metric em {
  font-style: normal;
  color: #8b9cb0;
  margin-right: 6px;
}
</style>
