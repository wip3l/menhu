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

    <!-- 网络切换与实有属性条 -->
    <div class="cn-net-bar">
      <span class="cn-bar-label">查看通信网络</span>
      <el-select v-model="netId" size="small" style="width: 170px">
        <el-option v-for="n in scopedNets" :key="n.id" :label="n.id" :value="n.id" />
      </el-select>
      <template v-if="currentMeta">
        <el-tag size="small" effect="plain" type="primary">{{ currentMeta.netType }}</el-tag>
        <span class="cn-metric"><em>用途</em>{{ currentMeta.usage }}</span>
        <span class="cn-metric"><em>传输系统</em>{{ currentMeta.transSystem }}</span>
        <span class="cn-metric"><em>主用频段</em>{{ currentMeta.mainBand }}</span>
        <span class="cn-metric"><em>主台节点</em>{{ currentMeta.masterNode }}</span>
      </template>
    </div>

    <!-- 第一行：目标物理组网拓扑（GIS） + 目标逻辑组网拓扑（Graph） -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel title="目标物理组网拓扑（GIS 空间节点与共现链路）" :note="`${netId} · 在网成员空间位置与同网共现连线`" :accent="ACCENT">
        <div class="ip-gis-wrap" style="height: 305px">
          <AMapGis :areas="taskAreas" :points="memberPoints" :links="memberLinks" height="100%" />
          <span class="ip-gis-tag">{{ netId }} 物理拓扑</span>
        </div>
      </ChartPanel>

      <ChartPanel
        title="目标逻辑组网拓扑（主从结构与通联关系）"
        :note="`${netId} · 节点大小按在网频次缩放，连线粗细按同网共现次数加权`"
        is-chart
        accent="#64b8ff"
      >
        <template #extra>
          <div class="ip-gran-switch" role="group" aria-label="逻辑拓扑布局方式">
            <button
              type="button"
              :class="{ 'is-active': topoLayout === 'circular' }"
              @click="topoLayout = 'circular'"
            >
              环形布局
            </button>
            <button
              type="button"
              :class="{ 'is-active': topoLayout === 'force' }"
              @click="topoLayout = 'force'"
            >
              力导布局
            </button>
          </div>
        </template>
        <EChart :option="logicalTopoOption" :height="305" />
      </ChartPanel>
    </div>

    <!-- 第二行：通信组网用频规律分布 + 各通信网观测频次与平均规模 -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel title="通信组网用频规律分布（按频段统计）" note="按通信网汇总各工作频段截获活跃度" is-chart :accent="ACCENT">
        <EChart :option="netFreqUsageOption" :height="255" />
      </ChartPanel>
      <ChartPanel title="各通信网观测频次与平均规模" note="对比多网累计观测次数与平均在网成员规模" is-chart :accent="ACCENT">
        <EChart :option="netOverviewOption" :height="255" />
      </ChartPanel>
    </div>

    <!-- 第三行：成员规模变化轨迹（按次/按天/按周/按月） + 各通信网属性与用频汇总 -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel :title="`${netId} 成员规模变化轨迹`" :note="scaleNote" is-chart :accent="ACCENT">
        <template #extra>
          <div class="ip-gran-switch" role="group" aria-label="成员规模时间粒度">
            <button
              v-for="opt in SCALE_GRANULARITIES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': scaleGranularity === opt.value }"
              @click="scaleGranularity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart :option="changeOption" :height="245" />
      </ChartPanel>

      <ChartPanel title="各通信网属性与用频规律汇总" note="汇总各网体制、用途、传输系统、主用频段与高频活跃时段" :accent="ACCENT">
        <el-table :data="summaryRows" height="245" size="small">
          <el-table-column prop="netId" label="通信网" width="108" class-name="mono" />
          <el-table-column prop="netType" label="通信网类型" min-width="116" show-overflow-tooltip />
          <el-table-column prop="usage" label="用途" min-width="108" show-overflow-tooltip />
          <el-table-column prop="transSystem" label="传输系统" min-width="124" show-overflow-tooltip />
          <el-table-column prop="mainBand" label="主用频段" min-width="148" class-name="mono" show-overflow-tooltip />
          <el-table-column prop="activeWindow" label="活跃时段" width="122" align="center" class-name="mono" />
        </el-table>
      </ChartPanel>
    </div>

    <!-- 第四行：历次出入网成员变动明细 -->
    <div class="ip-result-row">
      <ChartPanel :title="`${netId} 历次出入网成员变动明细`" note="对比相邻网情观测的成员增减、留存与集合重合率" :accent="ACCENT">
        <el-table :data="diffRows" size="small" max-height="245">
          <el-table-column prop="time" label="观测时间" width="174" class-name="mono" />
          <el-table-column prop="count" label="在网成员数" width="116" align="center" class-name="mono" />
          <el-table-column label="规模变化" width="104" align="center" class-name="mono">
            <template #default="{ row }">
              <span :style="{ color: row.delta > 0 ? '#5fe3a1' : row.delta < 0 ? '#ef7777' : '#8b9cb0' }">
                {{ row.delta > 0 ? `+${row.delta}` : row.delta }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="common" label="持续在网成员" min-width="165" show-overflow-tooltip />
          <el-table-column prop="added" label="新入网成员" min-width="140" show-overflow-tooltip />
          <el-table-column prop="removed" label="离网成员" min-width="140" show-overflow-tooltip />
          <el-table-column prop="similarity" label="成员重合率" width="116" align="center" class-name="mono" />
        </el-table>
      </ChartPanel>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import AMapGis from '../AMapGis.vue'
import { commNetData } from '../../data/analyses.js'
import { mulberry32 } from '../../data/world.js'
import { getTaskAreas } from '../../store/tasks.js'
import { TOOLTIP, TOOLTIP_ITEM, GRID, legend, catAxis, valAxis, barSeries, lineSeries } from '../../utils/chart.js'

const ACCENT = '#aa87f5'
const SCALE_GRANULARITIES = [
  { value: 'obs', label: '按次' },
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]

const props = defineProps({
  task: { type: Object, required: true },
})

const scaleGranularity = ref('obs')
const topoLayout = ref('circular')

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
    scaleGranularity.value = 'obs'
  },
  { immediate: true }
)

const currentNet = computed(() => scopedNets.value.find((n) => n.id === netId.value) || scopedNets.value[0] || null)
const compositionRows = computed(() => (currentNet.value ? rawData.value.composition(currentNet.value.id) : []))

const NET_PROFILES = [
  { netType: '战术数据链网', usage: '空情态势协同', transSystem: 'Link16 战术数据链', mainBand: 'L波段 960~1215 MHz', activeWindow: '08:00~12:00', vhf: 14, uhf: 38, lband: 62, sat: 24 },
  { netType: '超短波指挥网', usage: '侦察引导通信', transSystem: 'UHF 跳频电台系统', mainBand: 'UHF 225~400 MHz', activeWindow: '14:00~18:00', vhf: 18, uhf: 54, lband: 29, sat: 46 },
  { netType: '战术协同网', usage: '电子对抗协同', transSystem: 'UHF 宽带战术链', mainBand: 'UHF 240~360 MHz', activeWindow: '09:30~11:30', vhf: 11, uhf: 48, lband: 42, sat: 16 },
  { netType: '航空指挥管制网', usage: '海域巡逻通联', transSystem: 'VHF/C波段通信系统', mainBand: 'VHF 118~137 MHz', activeWindow: '07:00~15:00', vhf: 42, uhf: 33, lband: 21, sat: 19 },
]

const summaryRows = computed(() =>
  scopedNets.value.map((n, idx) => {
    const prof = NET_PROFILES[idx % NET_PROFILES.length]
    const topMember = rawData.value.memberFreq(n.id)[0]?.member || '—'
    return { netId: n.id, ...prof, masterNode: `${topMember}（主台）`, masterId: topMember }
  })
)
const currentMeta = computed(() => summaryRows.value.find((r) => r.netId === netId.value) || summaryRows.value[0] || null)

const kpis = computed(() => {
  const nets = scopedNets.value
  const totalObs = nets.reduce((s, n) => s + n.obsCount, 0)
  const avgMembers = nets.length ? (nets.reduce((s, n) => s + n.avgMembers, 0) / nets.length).toFixed(1) : '0'
  const maxMembers = nets.length ? Math.max(...nets.map((n) => n.maxMembers)) : 0
  return [
    { label: '纳入分析通信网', value: `${nets.length} 个`, note: nets.map((n) => n.id).slice(0, 3).join(' · '), color: '#aa87f5' },
    { label: '组网观测记录', value: `${totalObs} 次`, note: '按时间窗口聚合全部网情观测', color: '#64b8ff' },
    { label: '平均在网规模', value: `${avgMembers} 个`, note: `单次最大观测规模 ${maxMembers} 个成员`, color: '#17c7bb' },
    { label: '当前聚焦网络', value: netId.value || '—', note: currentMeta.value ? `${currentMeta.value.netType} · ${currentMeta.value.usage}` : '', color: '#e6b01d' },
  ]
})

const taskAreas = computed(() => getTaskAreas(props.task))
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

// 跨网归属索引（识别同时出现在多个通信网中的跨网桥接节点）
const memberCrossNets = computed(() => {
  const map = new Map()
  for (const n of scopedNets.value) {
    for (const m of n.allMembers || []) {
      if (!map.has(m)) map.set(m, [])
      map.get(m).push(n.id)
    }
  }
  return map
})

// 目标逻辑组网拓扑（对应技术开发书 3.3.3 目标逻辑组拓扑）
const logicalTopoOption = computed(() => {
  if (!currentNet.value) return {}
  const members = rawData.value.memberFreq(currentNet.value.id)
  const coPairs = rawData.value.coOccur(currentNet.value.id, 24)
  const masterId = currentMeta.value?.masterId || members[0]?.member || ''
  const maxObs = Math.max(1, ...members.map((m) => m.count))
  const maxCo = Math.max(1, ...coPairs.map((c) => c.count))

  const categories = [
    { name: '主台/高频核心', itemStyle: { color: '#e6b01d', borderColor: '#fff0c2', borderWidth: 2 } },
    { name: '跨网桥接成员', itemStyle: { color: '#17c7bb', borderColor: '#a8f5ee', borderWidth: 1.5 } },
    { name: '在网普通成员', itemStyle: { color: '#aa87f5', borderColor: '#dcd0fc', borderWidth: 1 } },
  ]

  const nodes = members.map((m) => {
    const netsOfM = memberCrossNets.value.get(m.member) || [currentNet.value.id]
    const isMaster = m.member === masterId
    const isBridge = !isMaster && netsOfM.length > 1
    const catIdx = isMaster ? 0 : isBridge ? 1 : 2
    const symbolSize = isMaster ? 42 : Math.round(24 + (m.count / maxObs) * 14)
    return {
      id: m.member,
      name: m.member,
      value: m.count,
      category: catIdx,
      symbolSize,
      obsRatio: m.ratio,
      netsText: netsOfM.join(' / '),
      roleLabel: isMaster ? '主台/高频核心' : isBridge ? '跨网桥接成员' : '在网普通成员',
      label: {
        show: true,
        color: '#e8f1fb',
        fontSize: 14,
        position: 'bottom',
        formatter: isMaster ? `${m.member}\n(主台)` : m.member,
      },
    }
  })

  const links = coPairs.map((c) => {
    const [source, target] = c.pair.split(' + ')
    const isMasterEdge = source === masterId || target === masterId
    const width = +(1.2 + (c.count / maxCo) * 3.2).toFixed(1)
    return {
      source,
      target,
      value: c.count,
      jaccard: c.jaccard,
      lift: c.lift,
      lineStyle: {
        width,
        curveness: topoLayout.value === 'circular' ? 0.18 : 0.1,
        color: isMasterEdge ? 'rgba(230, 176, 29, 0.72)' : 'rgba(100, 184, 255, 0.45)',
        type: isMasterEdge ? 'solid' : 'dashed',
      },
    }
  })

  return {
    tooltip: {
      ...TOOLTIP_ITEM,
      formatter: (p) => {
        if (p.dataType === 'edge') {
          return `${p.data.source} ↔ ${p.data.target}<br/>同网共现：<b>${p.data.value} 次</b><br/>集合重合率：<b>${p.data.jaccard}</b> · 关联提升度：<b>${p.data.lift}</b>`
        }
        return `<b>${p.data.name}</b>（${p.data.roleLabel}）<br/>在网观测：<b>${p.data.value} 次</b>（占比 ${p.data.obsRatio}）<br/>涉及通信网：${p.data.netsText}`
      },
    },
    legend: {
      ...legend({ top: 4, left: 'center', right: 'auto' }),
      data: categories.map((c) => c.name),
    },
    series: [
      {
        type: 'graph',
        layout: topoLayout.value,
        top: 44,
        bottom: 24,
        left: 24,
        right: 24,
        roam: true,
        draggable: true,
        circular: { rotateLabel: false },
        force: { repulsion: 260, edgeLength: [75, 130], gravity: 0.12 },
        categories,
        data: nodes,
        links,
        emphasis: {
          focus: 'adjacency',
          lineStyle: { width: 4 },
        },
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

const scaleSeriesBundle = computed(() => {
  const avg = currentNet.value ? currentNet.value.avgMembers : 4
  const maxM = currentNet.value ? currentNet.value.maxMembers : 6
  const key = netId.value || 'NET-1107'
  let seed = 20261001
  for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) >>> 0
  const rand = mulberry32(seed)
  const pad = (n) => String(n).padStart(2, '0')
  const clamp = (v) => +Math.max(2, Math.min(maxM + 0.5, v)).toFixed(1)

  const dayLabels = Array.from({ length: 14 }, (_, i) => `09-${pad(i + 15)}`)
  const dayVals = dayLabels.map(() => clamp(avg + (rand() - 0.45) * 2.2))

  const weekLabels = Array.from({ length: 12 }, (_, i) => `第${i + 1}周`)
  const weekVals = weekLabels.map((_, i) => clamp(avg + Math.sin(i * 0.6) * 0.9 + (rand() - 0.5) * 1.1))

  const monthLabels = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
  const monthVals = monthLabels.map((_, i) => clamp(avg + (i - 2.5) * 0.16 + (rand() - 0.5) * 0.8))

  return {
    day: { labels: dayLabels, values: dayVals },
    week: { labels: weekLabels, values: weekVals },
    month: { labels: monthLabels, values: monthVals },
  }
})

const scaleNote = computed(() => {
  if (scaleGranularity.value === 'day') return '按日均值统计在网成员规模变化（虚线为历史均值）'
  if (scaleGranularity.value === 'week') return '按自然周统计平均在网成员规模（虚线为历史均值）'
  if (scaleGranularity.value === 'month') return '按月统计平均在网成员规模（虚线为历史均值）'
  return '按历次网情观测统计在网成员数（虚线为历史均值）'
})

const changeOption = computed(() => {
  const g = scaleGranularity.value
  const avg = currentNet.value ? currentNet.value.avgMembers : 0
  let xLabels = compositionRows.value.map((r) => r.time.slice(5, 16))
  let vals = compositionRows.value.map((r) => r.count)
  let axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1, rotate: 28 } }

  if (g === 'day') {
    xLabels = scaleSeriesBundle.value.day.labels
    vals = scaleSeriesBundle.value.day.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }
  } else if (g === 'week') {
    xLabels = scaleSeriesBundle.value.week.labels
    vals = scaleSeriesBundle.value.week.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  } else if (g === 'month') {
    xLabels = scaleSeriesBundle.value.month.labels
    vals = scaleSeriesBundle.value.month.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  }

  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 44, bottom: g === 'obs' ? 52 : 34, top: 38 },
    xAxis: catAxis(xLabels, axisOpt),
    yAxis: valAxis('成员数'),
    series: [
      lineSeries(g === 'obs' ? '在网成员数' : '平均在网成员', vals, ACCENT, { symbolSize: 6 }),
      { ...lineSeries('平均规模', vals.map(() => avg), '#e6b01d', { symbol: 'none' }), lineStyle: { color: '#e6b01d', width: 1.5, type: 'dashed' } },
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
  padding: 8px 12px;
  border: 1px solid #1c3551;
  border-radius: 5px;
  background: rgba(13, 27, 44, 0.85);
  flex-shrink: 0;
}
.cn-bar-label {
  font-size: 14px;
  color: #8b9cb0;
}
.cn-metric {
  font-size: 14px;
  color: #d6e4f2;
}
.cn-metric em {
  font-style: normal;
  color: #8b9cb0;
  margin-right: 6px;
}
</style>
