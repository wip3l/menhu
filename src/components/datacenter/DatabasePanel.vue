<script setup>
import { computed, ref } from 'vue'
import {
  mdiArrowLeft,
  mdiChartBar,
  mdiChevronLeft,
  mdiChevronRight,
  mdiClose,
  mdiContentCopy,
  mdiDatabaseOutline,
  mdiDeleteOutline,
  mdiFilterOutline,
  mdiFolderOutline,
  mdiMagnify,
  mdiPencilOutline,
  mdiPlus,
  mdiPoll,
  mdiRefresh,
  mdiTable,
  mdiTableLarge,
} from '@mdi/js'
import IconGlyph from '../IconGlyph.vue'
import InlineEChart from '../InlineEChart.vue'
import {
  DATABASE_TYPES,
  getSharedDatasources,
  saveSharedDatasources,
} from '../../shared/ew-ontology-store.js'

const emit = defineEmits(['notify', 'updated'])

const DEFAULT_PORTS = {
  MySQL: 3306,
  Oracle: 1521,
  PostgreSQL: 5432,
  DB2: 50000,
  'SQL Server': 1433,
  Hive: 10000,
  达梦: 5236,
  Clickhouse: 8123,
  HANA: 30015,
  Doris: 9030,
  Trino: 8080,
  Redshift: 5439,
  Oceanbase: 2881,
  Vertica: 5433,
  Iceberg: 9083,
}

const DB_BADGE_COLORS = {
  MySQL: '#64b8ff',
  PostgreSQL: '#818cf8',
  Clickhouse: '#f5b841',
  Doris: '#34d399',
  达梦: '#f472b6',
  Iceberg: '#38bdf8',
  Hive: '#fbbf24',
  Trino: '#c084fc',
  Oracle: '#fb7185',
}

const datasources = ref(getSharedDatasources())
const folderSearch = ref('')
const activeFolder = ref('全部')
const keyword = ref('')
const startDate = ref('')
const endDate = ref('')
const typeFilter = ref('')
const page = ref(1)
const pageSize = 10

// 新建 / 编辑连接弹窗
const dbModalOpen = ref(false)
const dbModalStep = ref(1)
const editingId = ref('')
const dbForm = ref({
  name: '',
  desc: '',
  folder: '默认',
  type: 'MySQL',
  host: '10.13.74.41',
  port: 3306,
  user: 'root',
  password: '',
  db: '',
  jdbcParams: 'useUnicode=true&characterEncoding=utf8&useSSL=false',
})

// 数据查询子视图
const queryDb = ref(null)
const queryTableSearch = ref('')
const queryTableName = ref('elec_object')
const queryInnerTab = ref('data')
const querySortCol = ref('')
const querySortAsc = ref(true)
const queryFilterOpen = ref(false)
const queryFilterText = ref('')
const queryPage = ref(1)
const vizColumn = ref('target_model')

const QUERY_TABLES = [
  {
    name: 'elec_object',
    comment: '识别电子目标',
    totalRows: 257,
    columns: [
      { key: 'plan_id', label: '计划编号', type: 'VARCHAR(64)', missing: 0 },
      { key: 'file_name', label: '任务文件名', type: 'VARCHAR(128)', missing: 0 },
      { key: 'object_id', label: '目标批号', type: 'BIGINT', missing: 0 },
      { key: 'intercept_time', label: '截获时间', type: 'TIMESTAMP', missing: 0 },
      { key: 'target_model', label: '目标型号', type: 'VARCHAR(64)', missing: 2 },
      { key: 'rf_mhz', label: '载频(MHz)', type: 'DOUBLE', missing: 1 },
      { key: 'country', label: '归属国家', type: 'VARCHAR(32)', missing: 0 },
    ],
    rows: [
      { plan_id: '25cfec2b8b', file_name: 'planName01_recon', object_id: 100001, intercept_time: '2026-08-18 10:12:04', target_model: 'F-16V Block 70', rf_mhz: 9420.5, country: '摩洛哥' },
      { plan_id: '6d6ad9cc61', file_name: '对机场要点侦察', object_id: 100002, intercept_time: '2026-08-18 09:54:18', target_model: 'G550 预警机', rf_mhz: 2860.0, country: '摩洛哥' },
      { plan_id: '7fa23608a9', file_name: '指挥计划_03', object_id: 100003, intercept_time: '2026-08-17 18:22:40', target_model: '20F-ECM 电子干扰机', rf_mhz: 6400.2, country: '摩洛哥' },
      { plan_id: '7fa23608a9', file_name: '指挥计划_03', object_id: 100004, intercept_time: '2026-08-17 17:41:12', target_model: '苍鹭 TP 无人机', rf_mhz: 13800.0, country: '摩洛哥' },
      { plan_id: '7fa23608a9', file_name: '指挥计划_04', object_id: 100005, intercept_time: '2026-08-16 14:05:31', target_model: 'F-16V Block 70', rf_mhz: 9510.8, country: '摩洛哥' },
      { plan_id: '17c1329fa3', file_name: '0110_边境巡逻', object_id: 100008, intercept_time: '2026-08-15 11:30:05', target_model: '幻影 F1 MF2000', rf_mhz: 9120.0, country: '摩洛哥' },
      { plan_id: '17c1329fa3', file_name: '0110_边境巡逻', object_id: 100009, intercept_time: '2026-08-15 11:18:47', target_model: 'C-130H 运输机', rf_mhz: 5420.4, country: '摩洛哥' },
      { plan_id: '7fa23608a9', file_name: '指挥计划_05', object_id: 100010, intercept_time: '2026-08-14 08:49:22', target_model: 'F-16V Block 70', rf_mhz: 9380.1, country: '摩洛哥' },
    ],
  },
  {
    name: 'elec_object_radar',
    comment: '识别电子目标_雷达辐射源',
    totalRows: 184,
    columns: [
      { key: 'emitter_id', label: '辐射源编号', type: 'VARCHAR(32)', missing: 0 },
      { key: 'radar_model', label: '雷达型号', type: 'VARCHAR(64)', missing: 0 },
      { key: 'rf_mhz', label: '载频(MHz)', type: 'DOUBLE', missing: 0 },
      { key: 'pw_us', label: '脉宽(μs)', type: 'DOUBLE', missing: 0 },
      { key: 'pri_us', label: '重频间隔(μs)', type: 'DOUBLE', missing: 0 },
      { key: 'work_mode', label: '工作模式', type: 'VARCHAR(32)', missing: 0 },
    ],
    rows: [
      { emitter_id: 'RAD-8001', radar_model: 'AN/APG-83 SABR', rf_mhz: 9420, pw_us: 1.8, pri_us: 420, work_mode: '边跟踪边扫描' },
      { emitter_id: 'RAD-8002', radar_model: 'EL/M-2085 CAEW', rf_mhz: 2860, pw_us: 12.4, pri_us: 1650, work_mode: '广域预警搜索' },
      { emitter_id: 'RAD-8003', radar_model: 'AN/ALR-46(V)3', rf_mhz: 6400, pw_us: 4.2, pri_us: 680, work_mode: '宽带压制干扰' },
      { emitter_id: 'RAD-8004', radar_model: 'RC-400 火控雷达', rf_mhz: 9120, pw_us: 1.5, pri_us: 390, work_mode: '火控照射' },
      { emitter_id: 'RAD-8005', radar_model: 'SAR 合成孔径雷达', rf_mhz: 13800, pw_us: 22.0, pri_us: 920, work_mode: '条带成像' },
    ],
  },
  {
    name: 'elec_object_comm_net',
    comment: '识别通信网',
    totalRows: 24,
    columns: [
      { key: 'comm_net_id', label: '通信网ID', type: 'VARCHAR(32)', missing: 0 },
      { key: 'net_name', label: '网络名称', type: 'VARCHAR(64)', missing: 0 },
      { key: 'center_freq', label: '中心频率(MHz)', type: 'DOUBLE', missing: 0 },
      { key: 'modulation', label: '调制体制', type: 'VARCHAR(32)', missing: 0 },
      { key: 'node_count', label: '成员节点数', type: 'INT', missing: 0 },
    ],
    rows: [
      { comm_net_id: 'CN-001', net_name: '摩洛哥Link-16防空主网', center_freq: 1090.5, modulation: 'JTIDS跳频', node_count: 14 },
      { comm_net_id: 'CN-002', net_name: '本格里尔空军战术语音网', center_freq: 284.2, modulation: 'UHF AM', node_count: 9 },
      { comm_net_id: 'CN-003', net_name: '东部边境预警协同链', center_freq: 312.8, modulation: 'VHF/UHF 跳频', node_count: 11 },
      { comm_net_id: 'CN-004', net_name: '无人机卫通测控链路', center_freq: 14250.0, modulation: 'Ku-QPSK', node_count: 4 },
    ],
  },
  {
    name: 'elec_object_comm_signal',
    comment: '识别通信信号',
    totalRows: 90,
    columns: [
      { key: 'sig_id', label: '信号ID', type: 'VARCHAR(32)', missing: 0 },
      { key: 'freq_mhz', label: '频率(MHz)', type: 'DOUBLE', missing: 0 },
      { key: 'bandwidth_khz', label: '带宽(kHz)', type: 'DOUBLE', missing: 0 },
      { key: 'protocol', label: '协议体制', type: 'VARCHAR(32)', missing: 0 },
      { key: 'snr_db', label: '信噪比(dB)', type: 'DOUBLE', missing: 0 },
    ],
    rows: [
      { sig_id: 'COM-101', freq_mhz: 284.2, bandwidth_khz: 25.0, protocol: 'HAVE QUICK II', snr_db: 21.4 },
      { sig_id: 'COM-102', freq_mhz: 1090.5, bandwidth_khz: 3000.0, protocol: 'Link-16 TDMA', snr_db: 24.8 },
      { sig_id: 'COM-103', freq_mhz: 131.55, bandwidth_khz: 12.5, protocol: 'ACARS', snr_db: 19.1 },
      { sig_id: 'COM-104', freq_mhz: 312.8, bandwidth_khz: 50.0, protocol: 'SATURN FH', snr_db: 17.6 },
    ],
  },
  {
    name: 'obj_track_point',
    comment: '历史航迹点',
    totalRows: 898,
    columns: [
      { key: 'track_id', label: '航迹编号', type: 'VARCHAR(32)', missing: 0 },
      { key: 'callsign', label: '目标呼号', type: 'VARCHAR(32)', missing: 0 },
      { key: 'lng', label: '经度', type: 'DOUBLE', missing: 0 },
      { key: 'lat', label: '纬度', type: 'DOUBLE', missing: 0 },
      { key: 'alt_m', label: '高度(m)', type: 'DOUBLE', missing: 0 },
      { key: 'speed_kmh', label: '地速(km/h)', type: 'DOUBLE', missing: 0 },
    ],
    rows: [
      { track_id: 'TRK-2026-01', callsign: 'RMAF-161', lng: -2.412, lat: 34.628, alt_m: 9800, speed_kmh: 790 },
      { track_id: 'TRK-2026-02', callsign: 'RMAF-550', lng: -3.118, lat: 33.892, alt_m: 12200, speed_kmh: 820 },
      { track_id: 'TRK-2026-03', callsign: 'ECM-20F', lng: -2.805, lat: 32.154, alt_m: 7400, speed_kmh: 640 },
      { track_id: 'TRK-2026-04', callsign: 'UAV-TP04', lng: -1.945, lat: 34.122, alt_m: 6200, speed_kmh: 215 },
    ],
  },
  {
    name: 'gis_airport',
    comment: '军用机场与跑道',
    totalRows: 9,
    columns: [
      { key: 'icao', label: 'ICAO代码', type: 'VARCHAR(16)', missing: 0 },
      { key: 'airport_name', label: '机场名称', type: 'VARCHAR(64)', missing: 0 },
      { key: 'runway_m', label: '跑道长度(m)', type: 'INT', missing: 0 },
      { key: 'country', label: '国家', type: 'VARCHAR(32)', missing: 0 },
    ],
    rows: [
      { icao: 'GMML', airport_name: '本格里尔空军基地', runway_m: 4182, country: '摩洛哥' },
      { icao: 'GMME', airport_name: '拉巴特-萨莱空军基地', runway_m: 3500, country: '摩洛哥' },
      { icao: 'GMFM', airport_name: '梅克内斯第2空军基地', runway_m: 2820, country: '摩洛哥' },
      { icao: 'GMFO', airport_name: '乌季达-安加德机场', runway_m: 3000, country: '摩洛哥' },
    ],
  },
]

const folders = computed(() => {
  const names = Array.from(new Set(['默认', ...datasources.value.map((d) => d.folder || '默认')]))
  const kw = folderSearch.value.trim().toLowerCase()
  const items = [
    { name: '全部', label: '全部目录', count: datasources.value.length },
    ...names.map((name) => ({
      name,
      label: name,
      count: datasources.value.filter((d) => (d.folder || '默认') === name).length,
    })),
  ]
  return kw ? items.filter((f) => f.label.toLowerCase().includes(kw)) : items
})

const filteredDatasources = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return datasources.value.filter((d) => {
    const matchFolder = activeFolder.value === '全部' || (d.folder || '默认') === activeFolder.value
    const matchType = !typeFilter.value || d.type === typeFilter.value
    const matchKw =
      !kw ||
      d.name.toLowerCase().includes(kw) ||
      (d.desc || '').toLowerCase().includes(kw) ||
      (d.host || '').toLowerCase().includes(kw) ||
      (d.db || '').toLowerCase().includes(kw)
    const dateStr = (d.createdAt || '').slice(0, 10)
    const matchStart = !startDate.value || (dateStr && dateStr >= startDate.value)
    const matchEnd = !endDate.value || (dateStr && dateStr <= endDate.value)
    return matchFolder && matchType && matchKw && matchStart && matchEnd
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredDatasources.value.length / pageSize)))
const pagedDatasources = computed(() => {
  const safePage = Math.min(page.value, totalPages.value)
  const start = (safePage - 1) * pageSize
  return filteredDatasources.value.slice(start, start + pageSize)
})

function resetFilters() {
  keyword.value = ''
  startDate.value = ''
  endDate.value = ''
  typeFilter.value = ''
  page.value = 1
}

function openCreateModal() {
  editingId.value = ''
  dbModalStep.value = 1
  dbForm.value = {
    name: '',
    desc: '',
    folder: activeFolder.value === '全部' ? '默认' : activeFolder.value,
    type: 'MySQL',
    host: '10.13.74.41',
    port: 3306,
    user: 'root',
    password: '',
    db: '',
    jdbcParams: 'useUnicode=true&characterEncoding=utf8&useSSL=false',
  }
  dbModalOpen.value = true
}

function pickDbType(type) {
  dbForm.value.type = type
  dbForm.value.port = DEFAULT_PORTS[type] || 3306
  dbModalStep.value = 2
}

function openEditModal(row) {
  editingId.value = row.id
  dbModalStep.value = 2
  dbForm.value = {
    name: row.name,
    desc: row.desc || '',
    folder: row.folder || '默认',
    type: row.type,
    host: row.host,
    port: row.port || DEFAULT_PORTS[row.type] || 3306,
    user: row.user || 'root',
    password: '********',
    db: row.db || '',
    jdbcParams: row.jdbcParams || 'useUnicode=true&characterEncoding=utf8&useSSL=false',
  }
  dbModalOpen.value = true
}

function testConnection() {
  if (!dbForm.value.host.trim() || !dbForm.value.db.trim()) {
    emit('notify', { text: '请先填写 IP 主机名与数据库名', type: 'warning' })
    return
  }
  emit('notify', {
    text: `连接测试成功：${dbForm.value.type}://${dbForm.value.host}:${dbForm.value.port}/${dbForm.value.db}（延迟 18ms）`,
    type: 'success',
  })
}

function saveDatasource() {
  if (!dbForm.value.name.trim() || !dbForm.value.host.trim() || !dbForm.value.db.trim()) {
    emit('notify', { text: '请填写必填项：名称、IP主机名、数据库', type: 'warning' })
    return
  }
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  if (editingId.value) {
    datasources.value = datasources.value.map((d) =>
      d.id === editingId.value
        ? {
            ...d,
            name: dbForm.value.name.trim(),
            desc: dbForm.value.desc.trim(),
            folder: dbForm.value.folder.trim() || '默认',
            type: dbForm.value.type,
            host: dbForm.value.host.trim(),
            port: Number(dbForm.value.port) || 3306,
            user: dbForm.value.user.trim(),
            db: dbForm.value.db.trim(),
            jdbcParams: dbForm.value.jdbcParams.trim(),
          }
        : d
    )
    emit('notify', { text: `已更新数据库连接「${dbForm.value.name.trim()}」`, type: 'success' })
  } else {
    datasources.value = [
      {
        id: `ds-${Date.now()}`,
        folder: dbForm.value.folder.trim() || '默认',
        name: dbForm.value.name.trim(),
        desc: dbForm.value.desc.trim(),
        type: dbForm.value.type,
        host: dbForm.value.host.trim(),
        port: Number(dbForm.value.port) || 3306,
        db: dbForm.value.db.trim(),
        schema: 'public',
        user: dbForm.value.user.trim() || 'root',
        jdbcParams: dbForm.value.jdbcParams.trim(),
        creator: '超级管理员',
        createdAt: now,
      },
      ...datasources.value,
    ]
    emit('notify', { text: `已新建数据库连接「${dbForm.value.name.trim()}」`, type: 'success' })
  }
  saveSharedDatasources(datasources.value)
  emit('updated')
  dbModalOpen.value = false
}

function copyDatasource(row) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  datasources.value = [
    {
      ...JSON.parse(JSON.stringify(row)),
      id: `ds-${Date.now()}`,
      name: `${row.name}_copy`,
      createdAt: now,
    },
    ...datasources.value,
  ]
  saveSharedDatasources(datasources.value)
  emit('updated')
  emit('notify', { text: `已复制连接「${row.name}」`, type: 'success' })
}

function deleteDatasource(row) {
  datasources.value = datasources.value.filter((d) => d.id !== row.id)
  saveSharedDatasources(datasources.value)
  emit('updated')
  emit('notify', { text: `已删除数据源「${row.name}」`, type: 'info' })
}

// 数据查询相关计算
function openDataQuery(row) {
  queryDb.value = row
  queryTableName.value = QUERY_TABLES[0].name
  queryInnerTab.value = 'data'
  queryFilterText.value = ''
  querySortCol.value = ''
  queryPage.value = 1
  vizColumn.value = QUERY_TABLES[0].columns[4]?.key || QUERY_TABLES[0].columns[0].key
}

const filteredQueryTables = computed(() => {
  const kw = queryTableSearch.value.trim().toLowerCase()
  if (!kw) return QUERY_TABLES
  return QUERY_TABLES.filter(
    (t) => t.name.toLowerCase().includes(kw) || t.comment.toLowerCase().includes(kw)
  )
})

const activeTableDef = computed(
  () => QUERY_TABLES.find((t) => t.name === queryTableName.value) || QUERY_TABLES[0]
)

function selectQueryTable(tbl) {
  queryTableName.value = tbl.name
  querySortCol.value = ''
  queryFilterText.value = ''
  queryPage.value = 1
  const preferred = tbl.columns.find((c) => /model|mode|country|protocol|name/.test(c.key)) || tbl.columns[0]
  vizColumn.value = preferred.key
}

function toggleSort(colKey) {
  if (querySortCol.value === colKey) querySortAsc.value = !querySortAsc.value
  else {
    querySortCol.value = colKey
    querySortAsc.value = true
  }
}

const displayQueryRows = computed(() => {
  let list = [...activeTableDef.value.rows]
  const kw = queryFilterText.value.trim().toLowerCase()
  if (kw) {
    list = list.filter((r) =>
      Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(kw))
    )
  }
  if (querySortCol.value) {
    const key = querySortCol.value
    const dir = querySortAsc.value ? 1 : -1
    list.sort((a, b) => {
      const va = a[key]
      const vb = b[key]
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
      return String(va ?? '').localeCompare(String(vb ?? '')) * dir
    })
  }
  return list
})

const columnStats = computed(() => {
  const rows = activeTableDef.value.rows
  return activeTableDef.value.columns.map((col) => {
    const vals = rows.map((r) => r[col.key]).filter((v) => v !== null && v !== undefined && v !== '')
    const numeric = vals.every((v) => typeof v === 'number')
    if (numeric && vals.length) {
      const min = Math.min(...vals)
      const max = Math.max(...vals)
      const avg = vals.reduce((s, n) => s + n, 0) / vals.length
      const std = Math.sqrt(vals.reduce((s, n) => s + (n - avg) ** 2, 0) / vals.length)
      return {
        ...col,
        summary: `最小值 ${min.toFixed(1)} · 最大值 ${max.toFixed(1)} · 平均值 ${avg.toFixed(1)} · 标准差 ${std.toFixed(1)}`,
      }
    }
    const freq = {}
    vals.forEach((v) => {
      freq[v] = (freq[v] || 0) + 1
    })
    const entries = Object.entries(freq).sort((a, b) => b[1] - a[1])
    const most = entries[0] ? `${entries[0][0]} (${entries[0][1]})` : '-'
    const least = entries[entries.length - 1] ? `${entries[entries.length - 1][0]} (${entries[entries.length - 1][1]})` : '-'
    return {
      ...col,
      summary: `唯一值 ${entries.length} · 最多: ${most} · 最少: ${least}`,
    }
  })
})

const vizChartOption = computed(() => {
  const col = activeTableDef.value.columns.find((c) => c.key === vizColumn.value) || activeTableDef.value.columns[0]
  const counts = {}
  activeTableDef.value.rows.forEach((r) => {
    const k = String(r[col.key] ?? 'Null')
    counts[k] = (counts[k] || 0) + 1
  })
  const labels = Object.keys(counts)
  const values = Object.values(counts)
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 52, right: 24, top: 34, bottom: 56 },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: { color: '#b4c9e0', fontSize: 14, rotate: labels.length > 5 ? 18 : 0 },
      axisLine: { lineStyle: { color: '#243b57' } },
    },
    yAxis: {
      type: 'value',
      name: 'count - 记录数',
      nameTextStyle: { color: '#8ea8c6', fontSize: 14 },
      axisLabel: { color: '#9bb4ce', fontSize: 14 },
      splitLine: { lineStyle: { color: 'rgba(63, 128, 200, 0.14)' } },
    },
    series: [
      {
        name: col.label,
        type: 'bar',
        data: values,
        barMaxWidth: 42,
        itemStyle: {
          color: '#64b8ff',
          borderRadius: [4, 4, 0, 0],
        },
        label: { show: true, position: 'top', color: '#e2effc', fontSize: 14 },
      },
    ],
  }
})
</script>

<template>
  <!-- 钻取子视图：数据查询（还原 8081 数据 / 统计 / 可视化三标签页） -->
  <div v-if="queryDb" class="dc-body" style="flex-direction: column">
    <div class="dc-subview-header">
      <div class="dc-subview-left">
        <button type="button" class="dc-btn sm" @click="queryDb = null">
          <IconGlyph :path="mdiArrowLeft" :size="16" />
          <span>返回数据库列表</span>
        </button>
        <span class="dc-subview-title">
          数据查询 · {{ queryDb.name }}
        </span>
        <span class="dc-tag primary">{{ queryDb.type }} · {{ queryDb.db }}</span>
      </div>
      <span style="color: var(--dc-text-secondary); font-size: 14px">
        当前数据表：{{ activeTableDef.comment }} ({{ activeTableDef.name }})
      </span>
    </div>

    <div class="dc-body">
      <aside class="dc-tree-aside" style="width: 274px; flex-basis: 274px">
        <div style="font-size: 14px; font-weight: 600; color: #dbe9f8; margin-bottom: 10px">
          选择数据库表
        </div>
        <select
          class="dc-select"
          style="width: 100%; margin-bottom: 10px"
          :value="queryDb.id"
          @change="(e) => { const found = datasources.find((d) => d.id === e.target.value); if (found) queryDb = found }"
        >
          <option v-for="d in datasources" :key="d.id" :value="d.id">{{ d.name }}</option>
        </select>
        <div class="dc-search-box" style="margin-bottom: 12px; flex: 0 0 auto">
          <input v-model="queryTableSearch" placeholder="搜索表名或中文注释" />
          <IconGlyph class="dc-search-icon" :path="mdiMagnify" :size="16" />
        </div>
        <div class="dc-tree-list">
          <button
            v-for="tbl in filteredQueryTables"
            :key="tbl.name"
            type="button"
            class="dc-tree-item"
            :class="{ active: queryTableName === tbl.name }"
            @click="selectQueryTable(tbl)"
          >
            <span class="dc-tree-item-left">
              <IconGlyph :path="mdiTable" :size="16" />
              <span class="dc-tree-item-name" :title="`${tbl.comment} - ${tbl.name}`">
                {{ tbl.comment }} - {{ tbl.name }}
              </span>
            </span>
          </button>
        </div>
      </aside>

      <div class="dc-main">
        <div class="dc-card-surface">
          <div class="dc-inner-tabs" style="justify-content: space-between">
            <div style="display: flex; gap: 6px">
              <button
                type="button"
                class="dc-inner-tab"
                :class="{ active: queryInnerTab === 'data' }"
                @click="queryInnerTab = 'data'"
              >
                <IconGlyph :path="mdiTableLarge" :size="16" />
                <span>数据</span>
              </button>
              <button
                type="button"
                class="dc-inner-tab"
                :class="{ active: queryInnerTab === 'stats' }"
                @click="queryInnerTab = 'stats'"
              >
                <IconGlyph :path="mdiPoll" :size="16" />
                <span>统计</span>
              </button>
              <button
                type="button"
                class="dc-inner-tab"
                :class="{ active: queryInnerTab === 'viz' }"
                @click="queryInnerTab = 'viz'"
              >
                <IconGlyph :path="mdiChartBar" :size="16" />
                <span>可视化</span>
              </button>
            </div>
            <div v-if="queryInnerTab === 'data'" style="display: flex; align-items: center; gap: 8px">
              <input
                v-if="queryFilterOpen"
                v-model="queryFilterText"
                class="dc-input"
                style="width: 220px"
                placeholder="按任意字段过滤结果"
              />
              <button
                type="button"
                class="dc-btn icon-only"
                :class="{ primary: queryFilterOpen }"
                title="字段筛选"
                @click="queryFilterOpen = !queryFilterOpen"
              >
                <IconGlyph :path="mdiFilterOutline" :size="17" />
              </button>
            </div>
          </div>

          <!-- Tab 1: 数据 -->
          <template v-if="queryInnerTab === 'data'">
            <div class="dc-table-wrap">
              <table class="dc-table">
                <thead>
                  <tr>
                    <th
                      v-for="col in activeTableDef.columns"
                      :key="col.key"
                      style="cursor: pointer"
                      @click="toggleSort(col.key)"
                    >
                      {{ col.key }}
                      <span style="color: #64b8ff; margin-left: 4px">
                        {{ querySortCol === col.key ? (querySortAsc ? '▲' : '▼') : '↕' }}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, idx) in displayQueryRows" :key="idx">
                    <td v-for="col in activeTableDef.columns" :key="col.key">
                      {{ row[col.key] }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="dc-footer">
              <span>已展示前 {{ displayQueryRows.length }} 条抽样记录</span>
              <div class="dc-pager">
                <span>共 {{ activeTableDef.totalRows }} 条</span>
                <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronLeft" :size="16" /></button>
                <button type="button" class="dc-page-btn active">1</button>
                <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronRight" :size="16" /></button>
              </div>
            </div>
          </template>

          <!-- Tab 2: 统计 -->
          <template v-else-if="queryInnerTab === 'stats'">
            <div class="dc-table-wrap">
              <table class="dc-table">
                <thead>
                  <tr>
                    <th>名称</th>
                    <th>字段注释</th>
                    <th>类型</th>
                    <th>丢失 (Null)</th>
                    <th>统计分布摘要</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="st in columnStats" :key="st.key">
                    <td style="font-family: Consolas, monospace; color: #82c8ff">{{ st.key }}</td>
                    <td>{{ st.label }}</td>
                    <td><span class="dc-tag info">{{ st.type }}</span></td>
                    <td>{{ st.missing }}</td>
                    <td>{{ st.summary }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <!-- Tab 3: 可视化 -->
          <template v-else>
            <div class="dc-toolbar" style="margin-bottom: 10px">
              <div class="dc-toolbar-left">
                <span style="color: var(--dc-text-secondary)">分布字段：</span>
                <select v-model="vizColumn" class="dc-select" style="min-width: 240px">
                  <option v-for="col in activeTableDef.columns" :key="col.key" :value="col.key">
                    {{ col.key }} - {{ col.label }}
                  </option>
                </select>
              </div>
              <div class="dc-toolbar-right">
                <span class="dc-tag info">
                  Null 缺失值：{{ (activeTableDef.columns.find((c) => c.key === vizColumn)?.missing) || 0 }}
                </span>
                <span class="dc-tag primary">总记录数：{{ activeTableDef.totalRows }}</span>
              </div>
            </div>
            <div style="flex: 1; min-height: 360px; background: #091525; border: 1px solid #182c45; border-radius: 6px; padding: 14px">
              <InlineEChart :option="vizChartOption" :height="360" />
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>

  <!-- 主视图：数据库列表 -->
  <div v-else class="dc-body">
    <aside class="dc-tree-aside" aria-label="数据库目录">
      <div class="dc-tree-search-row">
        <div class="dc-search-box">
          <input v-model="folderSearch" placeholder="搜索目录" />
          <IconGlyph class="dc-search-icon" :path="mdiMagnify" :size="16" />
        </div>
      </div>
      <div class="dc-tree-list">
        <button
          v-for="f in folders"
          :key="f.name"
          type="button"
          class="dc-tree-item"
          :class="{ active: activeFolder === f.name }"
          @click="activeFolder = f.name; page = 1"
        >
          <span class="dc-tree-item-left">
            <IconGlyph :path="mdiFolderOutline" :size="17" />
            <span class="dc-tree-item-name">{{ f.label }}</span>
          </span>
          <span class="dc-tree-item-count">{{ f.count }}</span>
        </button>
      </div>
    </aside>

    <div class="dc-main">
      <div class="dc-card-surface">
        <div class="dc-toolbar">
          <div class="dc-toolbar-left">
            <input
              v-model="keyword"
              class="dc-input"
              style="width: 176px"
              placeholder="名称/描述/IP"
              @input="page = 1"
            />
            <div class="dc-date-range">
              <input v-model="startDate" type="date" aria-label="开始时间" @change="page = 1" />
              <span>-</span>
              <input v-model="endDate" type="date" aria-label="结束时间" @change="page = 1" />
            </div>
            <select v-model="typeFilter" class="dc-select" style="width: 126px" @change="page = 1">
              <option value="">全部类型</option>
              <option v-for="t in DATABASE_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
            <button type="button" class="dc-btn primary icon-only" title="查询" @click="page = 1">
              <IconGlyph :path="mdiMagnify" :size="18" />
            </button>
            <button type="button" class="dc-btn icon-only" title="重置" @click="resetFilters">
              <IconGlyph :path="mdiRefresh" :size="18" />
            </button>
          </div>
          <div class="dc-toolbar-right">
            <button type="button" class="dc-btn primary" @click="openCreateModal">
              <IconGlyph :path="mdiPlus" :size="17" />
              <span>新建</span>
            </button>
          </div>
        </div>

        <div class="dc-table-wrap">
          <table v-if="pagedDatasources.length" class="dc-table">
            <thead>
              <tr>
                <th>名称</th>
                <th>描述</th>
                <th>类型</th>
                <th>IP主机名</th>
                <th>数据库</th>
                <th>创建人</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in pagedDatasources" :key="row.id">
                <td>
                  <div class="dc-name-cell" style="max-width: 195px">
                    <span
                      class="dc-entity-badge"
                      :style="{ '--badge-accent': DB_BADGE_COLORS[row.type] || '#64b8ff' }"
                    >
                      <IconGlyph :path="mdiDatabaseOutline" :size="15" />
                    </span>
                    <button type="button" class="dc-name-link" :title="row.name" @click="openDataQuery(row)">
                      {{ row.name }}
                    </button>
                  </div>
                </td>
                <td class="dc-desc-ellipsis" style="max-width: 150px" :title="row.desc || ''">{{ row.desc || '—' }}</td>
                <td><span class="dc-tag primary">{{ row.type }}</span></td>
                <td style="font-family: Consolas, monospace; white-space: nowrap">{{ row.host }}</td>
                <td style="font-family: Consolas, monospace; max-width: 112px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap" :title="row.db">{{ row.db }}</td>
                <td style="white-space: nowrap">{{ row.creator }}</td>
                <td style="white-space: nowrap; color: var(--dc-text-secondary)">{{ (row.createdAt || '').slice(0, 16) }}</td>
                <td>
                  <div class="dc-action-group">
                    <button type="button" class="dc-row-icon-btn" title="数据查询" @click="openDataQuery(row)">
                      <IconGlyph :path="mdiTableLarge" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="编辑" @click="openEditModal(row)">
                      <IconGlyph :path="mdiPencilOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="复制" @click="copyDatasource(row)">
                      <IconGlyph :path="mdiContentCopy" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn danger" title="删除" @click="deleteDatasource(row)">
                      <IconGlyph :path="mdiDeleteOutline" :size="17" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-else class="dc-empty">
            <IconGlyph :path="mdiDatabaseOutline" :size="36" />
            <span>暂无符合条件的数据库连接</span>
          </div>
        </div>

        <div class="dc-footer">
          <span>支持 15 种关系型 / 列式 / 数据湖数据源连接与在线探查</span>
          <div class="dc-pager">
            <span>共 {{ filteredDatasources.length }} 条</span>
            <button type="button" class="dc-page-btn" :disabled="page <= 1" @click="page--">
              <IconGlyph :path="mdiChevronLeft" :size="16" />
            </button>
            <button type="button" class="dc-page-btn active">{{ page }}</button>
            <button type="button" class="dc-page-btn" :disabled="page >= totalPages" @click="page++">
              <IconGlyph :path="mdiChevronRight" :size="16" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 新建 / 编辑连接弹窗 -->
    <div v-if="dbModalOpen" class="dc-modal-backdrop" @click.self="dbModalOpen = false">
      <div class="dc-modal" :class="{ wide: dbModalStep === 1 }">
        <div class="dc-modal-head">
          <h3>
            {{
              dbModalStep === 1
                ? '选择数据源类型（15 种）'
                : `${editingId ? '编辑连接' : '新建连接'} (${dbForm.type})`
            }}
          </h3>
          <button type="button" class="dc-row-icon-btn" @click="dbModalOpen = false">
            <IconGlyph :path="mdiClose" :size="18" />
          </button>
        </div>

        <div class="dc-modal-body">
          <div v-if="dbModalStep === 1" class="dc-db-grid">
            <button
              v-for="t in DATABASE_TYPES"
              :key="t"
              type="button"
              class="dc-db-type-btn"
              :class="{ selected: dbForm.type === t }"
              @click="pickDbType(t)"
            >
              <IconGlyph :path="mdiDatabaseOutline" :size="22" />
              <span>{{ t }}</span>
            </button>
          </div>

          <div v-else class="dc-form-grid">
            <div class="dc-form-field">
              <label><span class="req">*</span>名称</label>
              <input v-model="dbForm.name" class="dc-input" placeholder="例如：10.13.74.41-qbcl" />
            </div>
            <div class="dc-form-field">
              <label>目录</label>
              <input v-model="dbForm.folder" class="dc-input" placeholder="默认" />
            </div>
            <div class="dc-form-field span-2">
              <label>描述</label>
              <input v-model="dbForm.desc" class="dc-input" placeholder="填写业务用途说明" />
            </div>
            <div class="dc-form-field">
              <label><span class="req">*</span>IP主机名</label>
              <input v-model="dbForm.host" class="dc-input" placeholder="10.13.74.41" />
            </div>
            <div class="dc-form-field">
              <label><span class="req">*</span>端口</label>
              <input v-model="dbForm.port" type="number" class="dc-input" />
            </div>
            <div class="dc-form-field">
              <label>用户名</label>
              <input v-model="dbForm.user" class="dc-input" />
            </div>
            <div class="dc-form-field">
              <label>密码</label>
              <input v-model="dbForm.password" type="password" class="dc-input" />
            </div>
            <div class="dc-form-field span-2">
              <label><span class="req">*</span>数据库</label>
              <input v-model="dbForm.db" class="dc-input" placeholder="数据库名称" />
            </div>
            <div class="dc-form-field span-2">
              <label>JDBC 连接参数</label>
              <input v-model="dbForm.jdbcParams" class="dc-input" />
            </div>
          </div>
        </div>

        <div class="dc-modal-foot">
          <button
            v-if="dbModalStep === 2 && !editingId"
            type="button"
            class="dc-btn"
            style="margin-right: auto"
            @click="dbModalStep = 1"
          >
            重选类型
          </button>
          <button v-if="dbModalStep === 2" type="button" class="dc-btn" @click="testConnection">
            测试连接
          </button>
          <button type="button" class="dc-btn" @click="dbModalOpen = false">取消</button>
          <button v-if="dbModalStep === 2" type="button" class="dc-btn primary" @click="saveDatasource">
            确定
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
