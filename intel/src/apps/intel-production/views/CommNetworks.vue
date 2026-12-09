<template>
  <section class="ip-page ip-commnet">
    <div class="ip-toolbar">
      <div class="ip-toolbar-title">
        <i class="iconfont icon-connection" style="color: #aa87f5; font-size: 20px"></i>
        <span class="text-ellipsis">{{ $t('intelProduction.views.commNetworks.pageTitle') }}</span>
      </div>
      <div class="ip-toolbar-spacer"></div>
      <div class="ip-toolbar-actions">
        <ResultExportBar :name="$t('intelProduction.views.commNetworks.pageTitle')" />
      </div>
    </div>

    <!-- 查询条件:时间范围、通信网编号、通信目标编号、数据来源(文档 3.1.1) -->
    <form class="ip-filters" @submit.prevent="query">
      <div class="filter-field filter-time">
        <label for="cn-range">{{ $t('intelProduction.views.commNetworks.filters.queryTimeRange') }}</label>
        <el-date-picker
          v-model="draft.range"
          type="datetimerange"
          value-format="YYYY-MM-DD HH:mm"
          range-separator="~"
          :start-placeholder="$t('datePicker.startTime')"
          :end-placeholder="$t('datePicker.endTime')"
        />
      </div>
      <div class="filter-field">
        <label for="cn-net">{{ $t('intelProduction.views.commNetworks.filters.netId') }}</label>
        <el-select id="cn-net" v-model="draft.netId" :placeholder="$t('intelProduction.views.commNetworks.filters.allNets')" clearable>
          <el-option v-for="n in COMM_NETS" :key="n.id" :label="n.id" :value="n.id" />
        </el-select>
      </div>
      <div class="filter-field">
        <label for="cn-target">{{ $t('intelProduction.views.commNetworks.filters.targetId') }}</label>
        <el-select id="cn-target" v-model="draft.targetId" :placeholder="$t('intelProduction.views.commNetworks.filters.allTargets')" clearable filterable>
          <el-option v-for="c in allCommIds" :key="c" :label="c" :value="c" />
        </el-select>
      </div>
      <div class="filter-buttons">
        <el-button type="primary" native-type="submit" :loading="loading"><i v-if="!loading" class="iconfont icon-search"></i>&nbsp;{{ $t('intelProduction.views.commNetworks.actions.query') }}</el-button>
        <el-button @click="reset">{{ $t('intelProduction.views.commNetworks.actions.reset') }}</el-button>
      </div>
    </form>

    <!-- 结果区外层:作为 flex 容器才能让 .ip-result 真正填满剩余高度 -->
    <div v-loading="loading" class="ip-result-wrap">
      <StatCards :cards="overviewCards" :cols="5" />
      <div class="ip-result">
        <el-tabs v-model="tab" class="ip-result-tabs">
          <!-- ================= 1. 目标物理/逻辑拓扑与用频规律 (技术书 3.3.3) ================= -->
          <el-tab-pane label="物理/逻辑拓扑与用频规律" name="topology">
            <div class="cn-net-bar">
              <span class="cn-bar-label">选择分析网络</span>
              <el-select v-model="netId" style="width: 190px">
                <el-option v-for="n in data.nets" :key="n.id" :label="n.id" :value="n.id" />
              </el-select>
              <template v-if="currentTopologyMeta">
                <el-tag size="small" effect="plain" type="primary">{{ currentTopologyMeta.structure }}</el-tag>
                <span class="cn-metric"><em>主用频段</em>{{ currentTopologyMeta.mainBand }}</span>
                <span class="cn-metric"><em>跳频/带宽</em>{{ currentTopologyMeta.hopBw }}</span>
                <span class="cn-metric"><em>核心枢纽</em>{{ currentTopologyMeta.hub }}</span>
              </template>
            </div>
            <div class="ip-charts cols-2" style="margin-bottom: 12px">
              <ChartPanel title="目标物理组网拓扑（GIS 空间节点与射频链路）" :note="`${netId} · 基于成员地理坐标与同网观测关系构建物理空间拓扑`">
                <div class="ip-gis-wrap" style="height: 310px">
                  <AMapGis :points="memberPoints" :links="memberLinks" height="100%" />
                  <span class="ip-gis-tag">物理组网拓扑 · ArcGIS 卫星底图</span>
                </div>
              </ChartPanel>
              <ChartPanel title="目标逻辑组网拓扑（指挥-中继-作战层级关系）" :note="`${netId} · 揭示指通枢纽、电子协同与战机编队的逻辑通联结构`" is-chart :accent="ACCENT">
                <EChart :option="logicalTopoOption" :height="310" />
              </ChartPanel>
            </div>
            <div class="ip-charts cols-2">
              <ChartPanel title="通信组网用频规律分布（按频段统计）" note="对比各通信网络在 VHF / UHF / Link16(L波段) / Ku卫通 频段上的观测活跃度" is-chart :accent="ACCENT">
                <EChart :option="netFreqUsageOption" :height="270" />
              </ChartPanel>
              <ChartPanel title="各通信网物理/逻辑拓扑与用频规律汇总" note="沉淀组网规模、出入网与用频规律，同步服务下游研判">
                <el-table :data="netTopologySummaryRows" height="270" size="small">
                  <el-table-column prop="netId" label="通信网编号" width="124" />
                  <el-table-column prop="structure" label="逻辑拓扑形态" width="134" />
                  <el-table-column prop="mainBand" label="主用频段" min-width="145" show-overflow-tooltip />
                  <el-table-column prop="hopBw" label="跳频与带宽规律" min-width="156" show-overflow-tooltip />
                  <el-table-column prop="activeWindow" label="高频活跃时段" width="134" align="center" />
                </el-table>
              </ChartPanel>
            </div>
          </el-tab-pane>

          <!-- ================= 2. 组网规模规律 (技术书 3.3.3) ================= -->
          <el-tab-pane class="is-fill" label="组网规模规律" name="overview">
            <ChartPanel
              class="cn-chart-block"
              :title="$t('intelProduction.views.commNetworks.overview.chartTitle')"
              :note="$t('intelProduction.views.commNetworks.overview.chartNote')"
              is-chart
              :accent="ACCENT"
            >
              <EChart :option="netOverviewOption" height="100%" />
            </ChartPanel>
            <ChartPanel
              class="cn-fill-panel"
              :title="$t('intelProduction.views.commNetworks.overview.panelTitle')"
              :note="$t('intelProduction.views.commNetworks.overview.panelNote')"
            >
              <el-table :data="data.nets" height="100%">
                <el-table-column prop="id" :label="$t('intelProduction.views.commNetworks.filters.netId')" width="130" />
                <el-table-column prop="obsCount" :label="$t('intelProduction.views.commNetworks.overview.obsCount')" width="124" align="center" sortable />
                <el-table-column prop="firstObs" :label="$t('intelProduction.views.commNetworks.overview.firstObs')" width="174" />
                <el-table-column prop="lastObs" :label="$t('intelProduction.views.commNetworks.overview.lastObs')" width="174" />
                <el-table-column prop="memberCount" :label="$t('intelProduction.views.commNetworks.overview.seenMembers')" width="124" align="center" />
                <el-table-column prop="avgMembers" :label="$t('intelProduction.views.commNetworks.overview.avgMembers')" width="122" align="center" />
                <el-table-column prop="maxMembers" :label="$t('intelProduction.views.commNetworks.overview.maxSingleMembers')" width="138" align="center" />
                <el-table-column :label="$t('intelProduction.operation')" width="130" fixed="right">
                  <template #default="{ row }">
                    <el-button link type="primary" @click="netId = row.id; tab = 'topology'">查看拓扑</el-button>
                  </template>
                </el-table-column>
              </el-table>
            </ChartPanel>
          </el-tab-pane>

          <!-- ================= 3. 出入网规律 (技术书 3.3.3) ================= -->
          <el-tab-pane class="is-fill" label="出入网规律" name="change">
            <div class="cn-net-bar">
              <span class="cn-bar-label">{{ $t('intelProduction.views.commNetworks.members.selectNet') }}</span>
              <el-select v-model="netId" style="width: 200px">
                <el-option v-for="n in data.nets" :key="n.id" :label="n.id" :value="n.id" />
              </el-select>
              <span class="cn-bar-note">{{ $t('intelProduction.views.commNetworks.change.notePrefix') }}</span>
            </div>
            <div class="ip-charts cols-2 cn-fill-row">
              <ChartPanel :title="$t('intelProduction.views.commNetworks.change.title')" :note="netId" is-chart :accent="ACCENT">
                <EChart :option="changeOption" height="100%" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.commNetworks.change.diffTitle')" :note="$t('intelProduction.views.commNetworks.change.diffNote')">
                <el-table v-if="diffRows.length" :data="diffRows" height="100%" size="small">
                  <el-table-column prop="time" :label="$t('intelProduction.views.commNetworks.change.obsTime')" width="174" />
                  <el-table-column prop="count" :label="$t('intelProduction.views.commNetworks.charts.memberCount')" width="110" align="center" />
                  <el-table-column :label="$t('intelProduction.views.commNetworks.change.countChange')" width="108" align="center">
                    <template #default="{ row }">
                      <span :style="{ color: row.delta > 0 ? '#1ebb6c' : row.delta < 0 ? '#f32f60' : '' }">
                        {{ row.delta > 0 ? `+${row.delta}` : row.delta }}
                      </span>
                    </template>
                  </el-table-column>
                  <el-table-column prop="common" :label="$t('intelProduction.views.commNetworks.change.commonMembers')" min-width="160" show-overflow-tooltip />
                  <el-table-column prop="added" :label="$t('intelProduction.views.commNetworks.change.newlyObserved')" min-width="140" show-overflow-tooltip />
                  <el-table-column prop="removed" :label="$t('intelProduction.views.commNetworks.change.noLongerSeen')" min-width="140" show-overflow-tooltip />
                  <el-table-column prop="similarity" :label="$t('intelProduction.views.commNetworks.change.similarity')" width="118" align="center" />
                </el-table>
                <div v-else class="ip-empty-tip">{{ $t('intelProduction.views.commNetworks.change.empty') }}</div>
              </ChartPanel>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import EChart from '../components/EChart.vue'
import ChartPanel from '../components/ChartPanel.vue'
import StatCards from '../components/StatCards.vue'
import ResultExportBar from '../components/ResultExportBar.vue'
import AMapGis from '@/apps/intel-production/components/AMapGis.vue'
import { commNetData } from '../data/analyses.js'
import { COMM_NETS, COMM_TARGETS } from '../data/world.js'
import { TOOLTIP, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../utils/chart.js'
import '../styles.css'

const { t } = useI18n()
const ACCENT = '#aa87f5'
const HIGH_FREQ = 0.7

const allCommIds = COMM_TARGETS.map((c) => c.id)

// ---------- 查询条件(草稿 → 点击查询后生效;所有页签共用同一份筛选结果) ----------
const emptyDraft = () => ({ range: null, netId: '', targetId: '' })
const draft = ref(emptyDraft())
const applied = ref({ start: '', end: '', netId: '', targetId: '' })

const data = computed(() =>
  commNetData({
    start: applied.value.start,
    end: applied.value.end,
    netId: applied.value.netId,
    targetId: applied.value.targetId,
  })
)

const loading = ref(false)
const query = () => {
  const r = draft.value.range
  applied.value = {
    start: r && r[0] ? r[0] : '',
    end: r && r[1] ? r[1] : '',
    netId: draft.value.netId || '',
    targetId: draft.value.targetId || '',
  }
  loading.value = true
  setTimeout(() => (loading.value = false), 400)
  ElMessage.success(t('intelProduction.views.commNetworks.actions.queryDone'))
}
const reset = () => {
  draft.value = emptyDraft()
  applied.value = { start: '', end: '', netId: '', targetId: '' }
  ElMessage.success(t('intelProduction.views.commNetworks.actions.resetDone'))
}

// ---------- 页签(仅保存在组件内,不写入 URL) ----------
// 注意:App.vue 以 route.fullPath 作为 keep-alive 缓存键,回写 query 会使 fullPath 变化
// 并整体重建本视图,因此页签状态不能同步到 URL(与电磁活动页同一处理)。
const tab = ref('topology')

// ---------- 当前选中的通信网 / 通信目标 / 观测记录 ----------
const netId = ref(COMM_NETS[0].id)
const historyTarget = ref(allCommIds[0])
const selectedRecord = ref(null)
const archiveVisible = ref(false)
const archiveNetId = ref(COMM_NETS[0].id)

// 查询结果变化后,修正选择项,避免停留在已不在范围内的对象上
watch(
  () => data.value.nets.map((n) => n.id).join(','),
  () => {
    const ids = data.value.nets.map((n) => n.id)
    if (!ids.includes(netId.value)) netId.value = ids[0] || ''
  },
  { immediate: true }
)
watch(
  () => data.value.records,
  (rows) => {
    if (!rows.length) {
      selectedRecord.value = null
      return
    }
    if (!selectedRecord.value || !rows.some((r) => r.rid === selectedRecord.value.rid)) selectedRecord.value = rows[rows.length - 1]
  },
  { immediate: true }
)
const selectableTargets = computed(() => (data.value.allObsMembers.length ? data.value.allObsMembers : allCommIds))
watch(
  () => selectableTargets.value.join(','),
  () => {
    if (!selectableTargets.value.includes(historyTarget.value)) historyTarget.value = selectableTargets.value[0] || ''
  }
)

const currentNet = computed(() => data.value.netById(netId.value) || null)
const compositionRows = computed(() => (currentNet.value ? data.value.composition(netId.value) : []))
const memberRows = computed(() => (currentNet.value ? data.value.memberFreq(netId.value) : []))
const coOccurRows = computed(() => (currentNet.value ? data.value.coOccur(netId.value, 12) : []))
const highFreqMembers = computed(() => memberRows.value.filter((r) => r.high !== '—'))

const isHighFreq = (net, member) => {
  const n = data.value.netById(net)
  if (!n || !n.records.length) return false
  return n.records.filter((rec) => rec.members.includes(member)).length / n.records.length >= HIGH_FREQ
}

const overlapPeers = (id) => data.value.overlap.rows.filter((r) => r.netA === id || r.netB === id).length

const viewNet = (id) => {
  netId.value = id
  tab.value = 'members'
}
const openArchive = (id) => {
  archiveNetId.value = id
  archiveVisible.value = true
}
const onRecordSelect = (row) => {
  if (row) selectedRecord.value = row
}

const targetInfo = computed(() => data.value.targetSummary(historyTarget.value))

// 档案内容:基于当前查询范围(与页面口径一致)
const archiveData = computed(() => {
  if (!archiveVisible.value) return null
  const net = data.value.netById(archiveNetId.value)
  if (!net) return null
  const peerRows = data.value.overlap.rows
    .filter((r) => r.netA === net.id || r.netB === net.id)
    .map((r) => ({
      net: r.netA === net.id ? r.netB : r.netA,
      commonCount: r.commonCount,
      ratio: r.ratio,
      common: r.common,
    }))
  return {
    ...net,
    memberFreq: data.value.memberFreq(net.id),
    coOccur: data.value.coOccur(net.id, 8),
    composition: data.value.composition(net.id),
    overlapPeers: peerRows,
  }
})

// ---------- 概览统计卡 ----------
const overviewCards = computed(() => [
  { label: t('intelProduction.views.commNetworks.cards.netCount'), value: data.value.overview.netCount, note: t('intelProduction.views.commNetworks.cards.netCountNote'), color: ACCENT },
  { label: t('intelProduction.views.commNetworks.cards.recordCount'), value: data.value.overview.recordCount, note: t('intelProduction.views.commNetworks.cards.recordCountNote'), color: '#5298ff' },
  { label: t('intelProduction.views.commNetworks.cards.involvedTargets'), value: data.value.overview.targetCount, note: t('intelProduction.views.commNetworks.cards.involvedTargetsNote'), color: '#17c7bb' },
  { label: t('intelProduction.views.commNetworks.cards.avgMembers'), value: data.value.overview.avgMembers, note: t('intelProduction.views.commNetworks.cards.avgMembersNote'), color: '#e6b01d' },
  { label: t('intelProduction.views.commNetworks.cards.maxMembers'), value: data.value.overview.maxMembers, note: t('intelProduction.views.commNetworks.cards.maxMembersNote'), color: '#ef7777' },
])

// ---------- GIS:成员位置与“同网成员观测”无向连线 ----------
// 只画同网成员观测关系,不画有方向的通信链路或指挥关系(文档 3.9)。
// 连线取共现次数最高的若干成员对(与"频次共现"页签同一口径),
// 不设中心/枢纽节点——高频成员只表示出现频繁,不代表指挥或地理中心。
const buildLinks = (pts, net) => {
  if (pts.length < 2 || !net) return []
  const top = data.value.coOccur(net, 8)
  const byName = Object.fromEntries(pts.map((p) => [p.name, p]))
  const links = []
  for (const c of top) {
    const [a, b] = c.pair.split(' + ')
    const pa = byName[a]
    const pb = byName[b]
    if (!pa || !pb) continue
    links.push({
      name: `${t('intelProduction.views.commNetworks.links.sameNetObs')} ×${c.count}`,
      coords: [
        [pa.lon, pa.lat],
        [pb.lon, pb.lat],
      ],
      color: 'rgba(170,135,245,0.5)',
    })
    if (links.length >= 8) break
  }
  return links
}

const memberPoints = computed(() => (currentNet.value ? data.value.memberPositions(netId.value) : []))
const memberLinks = computed(() => buildLinks(memberPoints.value, netId.value))

// 观测记录页签:成员位置按该次观测的成员集合生成(仅示意同网关系)
const recordPoints = computed(() => {
  if (!selectedRecord.value) return []
  const all = data.value.memberPositions(selectedRecord.value.net)
  const set = new Set(selectedRecord.value.members)
  return all.filter((p) => set.has(p.name))
})
const recordLinks = computed(() => buildLinks(recordPoints.value, selectedRecord.value?.net))

// ---------- 图表 ----------
const netOverviewOption = computed(() => {
  const rows = data.value.nets
  const avgs = rows.map((r) => r.avgMembers)
  const obs = rows.map((r) => r.obsCount)
  // 成员数差异很小(5.2~5.7),右轴从 0 起会把折线压成一条直线;按数据范围留出余量
  const lo = Math.max(0, Math.floor(Math.min(...avgs) - 1))
  const hi = Math.ceil(Math.max(...avgs) + 1)
  const maxObs = Math.max(1, ...obs)
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 62, right: 62, top: 44, bottom: 46 },
    xAxis: catAxis(rows.map((r) => r.id), { axisLabel: { color: '#a6b0c0', fontSize: 14 } }),
    yAxis: [
      // 固定 3 段刻度:默认分段在 200px 高度里会挤成 6 行并互相重叠
      valAxis(t('intelProduction.views.commNetworks.charts.netObsCount'), {
        splitNumber: 3,
        max: Math.ceil(maxObs / 3) * 3,
        nameLocation: 'middle',
        nameGap: 34,
      }),
      valAxis(t('intelProduction.views.commNetworks.charts.avgMembers'), {
        min: lo,
        max: hi,
        splitNumber: 3,
        nameLocation: 'middle',
        nameGap: 34,
        splitLine: { show: false },
      }),
    ],
    series: [
      barSeries(t('intelProduction.views.commNetworks.charts.netObsCount'), obs, ACCENT, { barMaxWidth: 44 }),
      lineSeries(t('intelProduction.views.commNetworks.charts.avgMembers'), avgs, '#e6b01d', { yAxisIndex: 1, symbolSize: 7 }),
    ],
  }
})

const memberFreqOption = computed(() => {
  const rows = memberRows.value.slice(0, 12)
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID, left: 96, right: 40, bottom: 58, top: 30 },
    // 该图 x 轴是数值轴:name 默认落在轴末端并竖排,余量不足时被裁;
    // 改为轴下方居中横排,既不被裁也更易读
    xAxis: valAxis(t('intelProduction.views.commNetworks.freq.freqAxis'), { nameLocation: 'middle', nameGap: 30 }),
    yAxis: catAxis(rows.map((r) => r.member), { axisLabel: { color: '#a6b0c0', fontSize: 14 } }),
    series: [
      {
        ...barSeries(t('intelProduction.views.commNetworks.charts.observedCount'), rows.map((r) => r.count), ACCENT, { barMaxHeight: 15 }),
        // 高频成员用不同颜色区分,便于与“高频成员”口径对应
        itemStyle: {
          borderRadius: [0, 2, 2, 0],
          color: (p) => (rows[p.dataIndex].high !== '—' ? '#e6b01d' : ACCENT),
        },
      },
    ],
  }
})

const changeOption = computed(() => {
  const rows = compositionRows.value
  const avg = currentNet.value ? currentNet.value.avgMembers : 0
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 48, bottom: 58, top: 44 },
    xAxis: catAxis(rows.map((r) => r.time.slice(5, 16)), { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 1, rotate: 34 } }),
    yAxis: valAxis(t('intelProduction.views.commNetworks.charts.memberCount')),
    series: [
      lineSeries(t('intelProduction.views.commNetworks.charts.memberCount'), rows.map((r) => r.count), ACCENT, { symbolSize: 6 }),
      {
        ...lineSeries(t('intelProduction.views.commNetworks.change.avgLine'), rows.map(() => avg), '#e6b01d', { symbol: 'none' }),
        lineStyle: { color: '#e6b01d', width: 1.5, type: 'dashed' },
      },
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

const overlapOption = computed(() => {
  const o = data.value.overlap
  return {
    tooltip: {
      ...TOOLTIP,
      trigger: 'item',
      formatter: (p) => t('intelProduction.views.commNetworks.overlap.tooltip', { a: o.labels[p.value[0]], b: o.labels[p.value[1]], n: p.value[2] ?? 0 }),
    },
    grid: { left: 104, right: 30, top: 16, bottom: 66 },
    xAxis: catAxis(o.labels),
    yAxis: catAxis(o.labels),
    visualMap: heatVisualMap(o.max, { orient: 'horizontal', left: 'center', bottom: 4, itemHeight: 90 }),
    series: [
      {
        type: 'heatmap',
        data: o.labels.flatMap((_, i) => o.labels.map((_, j) => (i === j ? null : [i, j, o.data[i]?.[j] ?? 0]))).filter(Boolean),
        label: { show: true, color: '#e5e9f1', fontSize: 14 },
        labelLayout: { hideOverlap: true },
        itemStyle: { borderColor: '#16161a', borderWidth: 1 },
      },
    ],
  }
})

// ---------- 3.3.3 物理/逻辑组网拓扑与用频规律 ----------
const NET_TOPOLOGY_PROFILES = [
  { structure: '星型指通 + 网状协同', mainBand: 'L波段 960~1215 MHz (Link16)', hopBw: '51频点跳频 · 3MHz', hub: '湾流 G550 预警指挥节点', activeWindow: '08:00~12:00', vhf: 14, uhf: 38, lband: 62, sat: 24 },
  { structure: '分层树状侦察中继网', mainBand: 'UHF 225~400 MHz + Ku 卫通', hopBw: 'HAVE QUICK II · 25kHz/6MHz', hub: '地面电子侦察指挥中心', activeWindow: '14:00~18:00', vhf: 18, uhf: 54, lband: 29, sat: 46 },
  { structure: '双枢纽电子压制协同网', mainBand: 'UHF 240~360 MHz + IDM', hopBw: '短突发跳频 · 25~50kHz', hub: '20F-ECM 电子干扰中继', activeWindow: '09:30~11:30', vhf: 11, uhf: 48, lband: 42, sat: 16 },
  { structure: '环状海域巡逻通联网', mainBand: 'VHF 118~137 MHz + C波段', hopBw: '定频主用 + 8MHz 图像回传', hub: '卡萨布兰卡海岸空管枢纽', activeWindow: '07:00~15:00', vhf: 42, uhf: 33, lband: 21, sat: 19 },
]

const netTopologySummaryRows = computed(() =>
  data.value.nets.map((n, idx) => {
    const p = NET_TOPOLOGY_PROFILES[idx % NET_TOPOLOGY_PROFILES.length]
    return {
      netId: n.id,
      ...p,
    }
  })
)

const currentTopologyMeta = computed(() => {
  return netTopologySummaryRows.value.find((r) => r.netId === netId.value) || netTopologySummaryRows.value[0] || null
})

const logicalTopoOption = computed(() => {
  const members = memberRows.value.slice(0, 7)
  const meta = currentTopologyMeta.value || NET_TOPOLOGY_PROFILES[0]
  const categories = [
    { name: '指挥/预警枢纽', itemStyle: { color: '#ef7777' } },
    { name: '电战/中继节点', itemStyle: { color: '#e6b01d' } },
    { name: '一线作战/侦察节点', itemStyle: { color: '#5298ff' } },
  ]
  const nodes = [
    {
      name: meta.hub,
      category: 0,
      symbolSize: 44,
      value: '核心逻辑指挥节点',
      x: 260,
      y: 70,
    },
  ]
  const links = []
  members.forEach((m, idx) => {
    const isRelay = idx < 2
    const angle = ((idx + 1) / (members.length + 1)) * Math.PI
    const x = isRelay ? 140 + idx * 240 : 60 + ((idx - 2) * 400) / Math.max(1, members.length - 3)
    const y = isRelay ? 165 : 265 + (idx % 2) * 18
    nodes.push({
      name: m.member,
      category: isRelay ? 1 : 2,
      symbolSize: isRelay ? 34 : 26,
      value: `观测 ${m.count} 次 · 占比 ${m.ratio}`,
      x,
      y,
    })
    if (isRelay) {
      links.push({
        source: meta.hub,
        target: m.member,
        value: '态势分发/中继指令',
        lineStyle: { color: '#e6b01d', width: 2.2, curveness: 0.08 },
      })
    } else {
      const parent = members[idx % 2]?.member || meta.hub
      links.push({
        source: parent,
        target: m.member,
        value: '战术编队协同链',
        lineStyle: { color: '#5298ff', width: 1.6, curveness: 0.12 },
      })
      if (idx === 2 || idx === 3) {
        links.push({
          source: meta.hub,
          target: m.member,
          value: '直连 Link16 引导',
          lineStyle: { color: 'rgba(170,135,245,0.65)', width: 1.3, type: 'dashed' },
        })
      }
    }
  })
  return {
    tooltip: {
      ...TOOLTIP,
      trigger: 'item',
      formatter: (p) => (p.dataType === 'edge' ? `${p.data.source} → ${p.data.target}<br/>逻辑关系：${p.data.value}` : `${p.name}<br/>${p.value || ''}`),
    },
    legend: { ...legend(), data: categories.map((c) => c.name), top: 4 },
    series: [
      {
        type: 'graph',
        layout: 'none',
        roam: true,
        categories,
        data: nodes,
        links,
        edgeSymbol: ['none', 'arrow'],
        edgeSymbolSize: [4, 8],
        label: { show: true, position: 'bottom', color: '#dbe4f0', fontSize: 14 },
        emphasis: { focus: 'adjacency' },
      },
    ],
  }
})

const netFreqUsageOption = computed(() => {
  const rows = netTopologySummaryRows.value
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 48, bottom: 38, top: 40 },
    xAxis: catAxis(rows.map((r) => r.netId)),
    yAxis: valAxis('观测频次'),
    series: [
      { name: 'VHF 118-137MHz', type: 'bar', stack: 'band', data: rows.map((r) => r.vhf), itemStyle: { color: '#17c7bb' }, barMaxWidth: 32 },
      { name: 'UHF 225-400MHz', type: 'bar', stack: 'band', data: rows.map((r) => r.uhf), itemStyle: { color: '#5298ff' }, barMaxWidth: 32 },
      { name: 'L波段 Link16', type: 'bar', stack: 'band', data: rows.map((r) => r.lband), itemStyle: { color: '#aa87f5' }, barMaxWidth: 32 },
      { name: 'Ku/Ka 卫通', type: 'bar', stack: 'band', data: rows.map((r) => r.sat), itemStyle: { color: '#e6b01d' }, barMaxWidth: 32 },
    ],
  }
})
</script>
