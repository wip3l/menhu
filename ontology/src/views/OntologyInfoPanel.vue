<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import {
  mdiAccessPoint,
  mdiAccountGroupOutline,
  mdiAirplane,
  mdiAirport,
  mdiCalendarClockOutline,
  mdiChevronDown,
  mdiChevronRight,
  mdiCodeTags,
  mdiCrosshairsGps,
  mdiCubeOutline,
  mdiDrone,
  mdiEarth,
  mdiFerry,
  mdiFileDocumentOutline,
  mdiKeyVariant,
  mdiMagnify,
  mdiMapMarkerRadiusOutline,
  mdiPlayBoxOutline,
  mdiPlus,
  mdiRadar,
  mdiRadioTower,
  mdiRefresh,
  mdiRocketLaunchOutline,
  mdiShieldAlertOutline,
  mdiSourceBranch,
  mdiTableSplitCell,
  mdiTagOutline,
  mdiTargetVariant,
  mdiVectorPolyline,
} from '@mdi/js'
import IconGlyph from '../../../src/components/IconGlyph.vue'
import { ensureEChartsMinFontTheme } from '../../../src/shared/echarts-min-font.js'
import {
  DEFAULT_ACTION_TYPES,
  DEFAULT_FUNCTIONS,
  getSharedMappings,
  getSharedStateModels,
  ONTOLOGY_COMMON_PROPERTIES,
  ONTOLOGY_OBJECT_TYPES,
  ONTOLOGY_PROPERTIES_GROUPED,
  ONTOLOGY_RELATION_TYPES,
  saveSharedMappings,
  saveSharedStateModels,
} from '../../../src/shared/ew-ontology-store.js'

const ECHARTS_THEME = ensureEChartsMinFontTheme(echarts)

const props = defineProps({
  section: { type: String, required: true },
  ontology: { type: Object, required: true },
})
const emit = defineEmits(['updated', 'navigate'])

const clonePlain = (v) => JSON.parse(JSON.stringify(v))

// 对象类型彩色领域图标映射（与 8081 对象类型/关系类型视觉一致）
function getEntityVisual(name = '', category = '') {
  if (category === '事件' || name.includes('事件') || name.includes('任务')) {
    return { icon: mdiCalendarClockOutline, color: '#9c88ff' }
  }
  if (category === '文档' || name.includes('文档') || name.includes('简报')) {
    return { icon: mdiFileDocumentOutline, color: '#e6b01d' }
  }
  if (category === '多媒体' || name.includes('多媒体')) {
    return { icon: mdiPlayBoxOutline, color: '#27c2b0' }
  }
  if (name.includes('舰船') || name.includes('港口')) return { icon: mdiFerry, color: '#53a8ff' }
  if (name.includes('无人机')) return { icon: mdiDrone, color: '#3dd68c' }
  if (name.includes('飞机')) return { icon: mdiAirplane, color: '#38d3b3' }
  if (name.includes('导弹')) return { icon: mdiRocketLaunchOutline, color: '#f26d7d' }
  if (name.includes('雷达') || name.includes('辐射源') || name.includes('侦收')) {
    return { icon: mdiRadar, color: '#f0b849' }
  }
  if (name.includes('通信') || name.includes('数据链') || name.includes('信标') || name.includes('频段') || name.includes('波形')) {
    return { icon: mdiRadioTower, color: '#38c7e8' }
  }
  if (name.includes('干扰') || name.includes('吊舱')) return { icon: mdiAccessPoint, color: '#f28b3c' }
  if (name.includes('电子目标')) return { icon: mdiTargetVariant, color: '#4ad687' }
  if (name.includes('机场') || name.includes('基地') || name.includes('空域')) {
    return { icon: mdiAirport, color: '#64b8ff' }
  }
  if (name.includes('航迹') || name.includes('航线') || name.includes('走廊')) {
    return { icon: mdiVectorPolyline, color: '#7ea8ff' }
  }
  if (name.includes('围栏') || name.includes('防空') || name.includes('威胁') || name.includes('预案')) {
    return { icon: mdiShieldAlertOutline, color: '#f35b7a' }
  }
  if (name.includes('区域') || name.includes('基线')) return { icon: mdiMapMarkerRadiusOutline, color: '#a78bfa' }
  if (name.includes('部队') || name.includes('人员') || name.includes('演习')) {
    return { icon: mdiAccountGroupOutline, color: '#64b8ff' }
  }
  if (name.includes('国家')) return { icon: mdiEarth, color: '#36c5e8' }
  if (name.includes('卫星')) return { icon: mdiCrosshairsGps, color: '#8ab8ff' }
  if (name.includes('算子') || name.includes('MCP') || name.includes('智能体')) {
    return { icon: mdiCodeTags, color: '#70b7ff' }
  }
  return { icon: mdiCubeOutline, color: '#64b8ff' }
}

function getDataTypeGlyph(type = '') {
  const t = String(type).toUpperCase()
  if (t.includes('INT') || t.includes('DOUBLE') || t.includes('FLOAT')) return '#'
  if (t.includes('TIME') || t.includes('DATE')) return '⏱'
  if (t.includes('GEO')) return '◎'
  if (t.includes('ARRAY')) return '[]'
  return 'T'
}

// ==================== 1. 总览：本体领域拓扑 + 数据映射 + 统计信息 + 双统计图 + 标签词云 ====================
const domainGraphRef = ref(null)
const objChartRef = ref(null)
const relChartRef = ref(null)
const objChartTab = ref('实体')
let charts = []

const mappingList = ref(getSharedMappings())
const mappingKeyword = ref('')
const mappingCreateDialog = ref(false)
const mappingDetailDialog = ref(false)
const activeMapping = ref(null)
const newMappingForm = ref({
  name: '',
  sourceTables: 'obj_elec_target, obj_track',
  targetTypes: '电子目标, 航迹',
  status: '待调度',
})

const filteredOverviewMappings = computed(() => {
  const kw = mappingKeyword.value.trim().toLowerCase()
  return mappingList.value.filter((m) => {
    const matchKw =
      !kw ||
      m.name.toLowerCase().includes(kw) ||
      (m.sourceTables || []).join(',').toLowerCase().includes(kw) ||
      (m.targetTypes || []).join(',').toLowerCase().includes(kw)
    return matchKw
  })
})

function openMappingDetail(item) {
  activeMapping.value = item
  mappingDetailDialog.value = true
}

function toggleMappingSchedule(item) {
  item.status = item.status === '调度中' ? '待调度' : '调度中'
  saveSharedMappings(mappingList.value)
  emit('updated')
  ElMessage.success(`数据映射「${item.name}」已切换为 ${item.status}`)
}

function submitNewMapping() {
  if (!newMappingForm.value.name.trim()) {
    ElMessage.warning('请输入数据映射名称')
    return
  }
  const created = {
    id: `map-${Date.now()}`,
    name: newMappingForm.value.name.trim(),
    ontologyId: props.ontology.id,
    ontologyName: props.ontology.name,
    status: newMappingForm.value.status,
    sourceTables: newMappingForm.value.sourceTables
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean),
    targetTypes: newMappingForm.value.targetTypes
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean),
    creator: 'superadmin',
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  }
  mappingList.value = [created, ...mappingList.value]
  saveSharedMappings(mappingList.value)
  emit('updated')
  mappingCreateDialog.value = false
  newMappingForm.value = { name: '', sourceTables: 'obj_elec_target, obj_track', targetTypes: '电子目标, 航迹', status: '待调度' }
  ElMessage.success('数据映射任务已新建')
}

// 标签统计交互数据（还原 8081 主词云：重点关注 / 极具威胁）
const tagCloudItems = [
  {
    name: '重点关注',
    level: 'primary',
    count: 68,
    summary: '涵盖抵近边境巡逻战斗机、电子战干扰机与高频活跃战术通信网节点。',
    samples: ['F-16V #001', '20F-ECM #003', 'G550 预警机', '本格里尔空军基地'],
  },
  {
    name: '极具威胁',
    level: 'secondary',
    count: 19,
    summary: '触发电子围栏越界或切入火控照射 / 宽带压制干扰模式的高危目标。',
    samples: ['F-16V #001 (火控照射)', '20F-ECM #003 (宽带干扰)', '联合演练区域1'],
  },
  {
    name: '电子干扰',
    level: 'chip',
    count: 14,
    summary: '携带电子战吊舱并在演训区开启大功率压制信号的电子目标。',
    samples: ['20F-ECM #003', 'ALQ-211 自卫干扰吊舱'],
  },
  {
    name: '边境抵近',
    level: 'chip',
    count: 27,
    summary: '近 7 日沿东部巡逻走廊抵近警戒线 50km 范围内的空中目标。',
    samples: ['F-16CJ #002', '幻影 F1CH #006'],
  },
  {
    name: '高频起降',
    level: 'chip',
    count: 34,
    summary: '日均起降超过基线均值 1.5 倍的重点空军基地及主力驻训中队。',
    samples: ['本格里尔空军基地', '拉巴特-萨莱基地'],
  },
]
const selectedTag = ref(tagCloudItems[0])

function disposeCharts() {
  charts.forEach((c) => c.dispose())
  charts = []
}

function renderOverviewCharts() {
  if (props.section !== 'identity-overview') return
  disposeCharts()

  // 1. 本体领域拓扑预览图
  if (domainGraphRef.value) {
    const g = echarts.init(domainGraphRef.value, ECHARTS_THEME)
    const nodes = [
      { name: '电子目标', x: 245, y: 112, symbolSize: 36, itemStyle: { color: '#4ad687', borderColor: '#aef2ca', borderWidth: 1.5 } },
      { name: '飞机装备', x: 115, y: 52, symbolSize: 28, itemStyle: { color: '#38d3b3' } },
      { name: '雷达信号', x: 112, y: 172, symbolSize: 26, itemStyle: { color: '#f0b849' } },
      { name: '通信信号', x: 245, y: 192, symbolSize: 26, itemStyle: { color: '#38c7e8' } },
      { name: '航迹', x: 375, y: 52, symbolSize: 28, itemStyle: { color: '#64b8ff' } },
      { name: '机场', x: 382, y: 158, symbolSize: 28, itemStyle: { color: '#5aa9ff' } },
      { name: '主航线', x: 486, y: 80, symbolSize: 24, itemStyle: { color: '#8b7cf6' } },
      { name: '通信网', x: 356, y: 204, symbolSize: 24, itemStyle: { color: '#38c7e8' } },
      { name: '任务区域', x: 486, y: 162, symbolSize: 24, itemStyle: { color: '#f28b3c' } },
      { name: '事件', x: 245, y: 26, symbolSize: 24, itemStyle: { color: '#a78bfa' } },
      { name: '导弹装备', x: 32, y: 112, symbolSize: 24, itemStyle: { color: '#f26d7d' } },
    ]
    const links = [
      { source: '电子目标', target: '飞机装备', value: '关联型号' },
      { source: '电子目标', target: '雷达信号', value: '辐射' },
      { source: '电子目标', target: '通信信号', value: '通联' },
      { source: '电子目标', target: '航迹', value: '执行' },
      { source: '电子目标', target: '机场', value: '起降于' },
      { source: '电子目标', target: '事件', value: '关联' },
      { source: '飞机装备', target: '导弹装备', value: '挂载' },
      { source: '航迹', target: '主航线', value: '匹配' },
      { source: '航迹', target: '任务区域', value: '途经' },
      { source: '通信信号', target: '通信网', value: '接入' },
    ]
    g.setOption({
      tooltip: {
        backgroundColor: '#081525',
        borderColor: '#2d4a6b',
        textStyle: { color: '#e6f1fc', fontSize: 14 },
        formatter: (p) => (p.dataType === 'edge' ? `${p.data.source} —(${p.data.value})→ ${p.data.target}` : `本体对象类型：${p.name}`),
      },
      series: [
        {
          type: 'graph',
          layout: 'none',
          roam: true,
          draggable: true,
          top: '10%',
          bottom: '16%',
          left: '6%',
          right: '6%',
          label: { show: true, position: 'bottom', distance: 4, color: '#dceaf8', fontSize: 14 },
          edgeSymbol: ['none', 'arrow'],
          edgeSymbolSize: [4, 7],
          lineStyle: { color: 'rgba(100, 184, 255, 0.45)', width: 1.5, curveness: 0.1 },
          emphasis: { focus: 'adjacency', lineStyle: { width: 2.5, color: '#64b8ff' } },
          data: nodes,
          links,
        },
      ],
    })
    g.on('click', (params) => {
      if (params.dataType === 'node') {
        const matched = ONTOLOGY_OBJECT_TYPES.find((o) => o.name === params.name)
        if (matched) openObjectDetail(matched)
      }
    })
    charts.push(g)
  }

  const axisCommon = {
    axisLabel: { color: '#9bb4cc', fontSize: 14 },
    axisLine: { lineStyle: { color: '#243b57' } },
    splitLine: { lineStyle: { color: '#172b44' } },
  }

  // 2. 对象统计（左，蓝色横向柱图，与 8081 实体/事件/文档/多媒体切换一致）
  if (objChartRef.value) {
    const c = echarts.init(objChartRef.value, ECHARTS_THEME)
    let items = []
    if (objChartTab.value === '实体') {
      // 保持电子目标(731)居首位，对齐 8081 实体柱状分布
      items = ONTOLOGY_OBJECT_TYPES.filter((o) => o.category === '实体' && o.name !== '航迹')
        .sort((a, b) => b.count - a.count)
        .slice(0, 10)
        .reverse()
    } else if (objChartTab.value === '事件') {
      items = ONTOLOGY_OBJECT_TYPES.filter((o) => o.category === '事件' || o.name === '航迹')
        .sort((a, b) => b.count - a.count)
        .reverse()
    } else {
      items = ONTOLOGY_OBJECT_TYPES.filter((o) => o.category === objChartTab.value)
        .sort((a, b) => b.count - a.count)
        .reverse()
    }
    c.setOption({
      grid: { left: 102, right: 44, top: 14, bottom: 26 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#081525',
        borderColor: '#2d4a6b',
        textStyle: { color: '#e6f1fc', fontSize: 14 },
      },
      xAxis: { type: 'value', ...axisCommon },
      yAxis: {
        type: 'category',
        data: items.map((i) => i.name),
        axisLabel: { color: '#c4d6e8', fontSize: 14 },
        axisLine: { lineStyle: { color: '#243b57' } },
        axisTick: { show: false },
      },
      series: [
        {
          type: 'bar',
          data: items.map((i) => i.count),
          barMaxWidth: 12,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: '#4298e8' },
              { offset: 1, color: '#7dd3fc' },
            ]),
            borderRadius: [0, 3, 3, 0],
          },
          label: { show: true, position: 'right', color: '#cfe4f9', fontSize: 14 },
        },
      ],
    })
    charts.push(c)
  }

  // 3. 关系统计（右，金黄色横向柱图，8081 格式：源_关系_目标）
  if (relChartRef.value) {
    const c = echarts.init(relChartRef.value, ECHARTS_THEME)
    const topRel = [...ONTOLOGY_RELATION_TYPES]
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
      .reverse()
    c.setOption({
      grid: { left: 214, right: 44, top: 14, bottom: 26 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#081525',
        borderColor: '#2d4a6b',
        textStyle: { color: '#e6f1fc', fontSize: 14 },
      },
      xAxis: { type: 'value', ...axisCommon },
      yAxis: {
        type: 'category',
        data: topRel.map((r) => `${r.source}_${r.name}_${r.target}`),
        axisLabel: {
          color: '#c4d6e8',
          fontSize: 14,
          width: 204,
          overflow: 'truncate',
        },
        axisLine: { lineStyle: { color: '#243b57' } },
        axisTick: { show: false },
      },
      series: [
        {
          type: 'bar',
          data: topRel.map((r) => r.count),
          barMaxWidth: 12,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: '#d49a2a' },
              { offset: 1, color: '#f5cb5c' },
            ]),
            borderRadius: [0, 3, 3, 0],
          },
          label: { show: true, position: 'right', color: '#f3d893', fontSize: 14 },
        },
      ],
    })
    charts.push(c)
  }
}

watch(
  () => [props.section, props.ontology?.id, objChartTab.value],
  async () => {
    await nextTick()
    renderOverviewCharts()
  },
  { immediate: true }
)

onMounted(() => {
  window.addEventListener('resize', renderOverviewCharts)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', renderOverviewCharts)
  disposeCharts()
})

// ==================== 2. 对象类型 (44) ====================
const objKeyword = ref('')
const objCategory = ref('全部')
const detailDrawer = ref(false)
const activeObjectType = ref(null)

const filteredObjectTypes = computed(() =>
  ONTOLOGY_OBJECT_TYPES.filter((o) => {
    const matchCat = objCategory.value === '全部' || o.category === objCategory.value
    const kw = objKeyword.value.trim().toLowerCase()
    const matchKw =
      !kw || o.name.toLowerCase().includes(kw) || o.enName.toLowerCase().includes(kw) || o.desc.toLowerCase().includes(kw)
    return matchCat && matchKw
  })
)

const activeObjectRelations = computed(() => {
  if (!activeObjectType.value) return []
  const n = activeObjectType.value.name
  return ONTOLOGY_RELATION_TYPES.filter((r) => r.source === n || r.target === n)
})

const activeObjectProps = computed(() => {
  if (!activeObjectType.value) return []
  const n = activeObjectType.value.name
  const matched = ONTOLOGY_PROPERTIES_GROUPED.find((g) => g.objectType.startsWith(n))
  if (matched) return matched.fields
  return ONTOLOGY_COMMON_PROPERTIES.slice(0, 8).map((c) => ({
    name: c.name,
    field: c.field,
    type: c.type,
    common: true,
    primary: c.isPrimary,
    display: c.field === 'display_name',
  }))
})

function mapToKnowledgeTypeId(enName = '') {
  const aliases = {
    radar_equipment: 'radar',
    comm_equipment: 'comm',
    missile_equipment: 'missile',
    mission_area: 'active_area',
    track_segment: 'flight_mission',
    intel_document: 'document',
    radar_signal: 'radar_object',
    comm_signal: 'comm_object',
  }
  return aliases[enName] || enName || ''
}

function openObjectDetail(row) {
  activeObjectType.value = row
  detailDrawer.value = true
}

function resetObjectFilter() {
  objKeyword.value = ''
  objCategory.value = '全部'
}

// ==================== 3. 关系类型 (49) ====================
const relKeyword = ref('')
const filteredRelations = computed(() => {
  const kw = relKeyword.value.trim().toLowerCase()
  if (!kw) return ONTOLOGY_RELATION_TYPES
  return ONTOLOGY_RELATION_TYPES.filter(
    (r) =>
      r.name.toLowerCase().includes(kw) ||
      r.source.toLowerCase().includes(kw) ||
      r.target.toLowerCase().includes(kw) ||
      r.enName.toLowerCase().includes(kw)
  )
})

// ==================== 4. 属性树表 (473) ====================
const propKeyword = ref('')
const expandedGroups = ref(new Set([ONTOLOGY_PROPERTIES_GROUPED[0].objectType, ONTOLOGY_PROPERTIES_GROUPED[1].objectType]))

const filteredPropGroups = computed(() => {
  const kw = propKeyword.value.trim().toLowerCase()
  if (!kw) return ONTOLOGY_PROPERTIES_GROUPED
  return ONTOLOGY_PROPERTIES_GROUPED.map((g) => ({
    ...g,
    fields: g.fields.filter((f) => f.name.toLowerCase().includes(kw) || f.field.toLowerCase().includes(kw)),
  })).filter((g) => g.fields.length > 0 || g.objectType.toLowerCase().includes(kw))
})

function togglePropGroup(key) {
  const next = new Set(expandedGroups.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedGroups.value = next
}

function toggleAllPropGroups() {
  if (expandedGroups.value.size >= filteredPropGroups.value.length) {
    expandedGroups.value = new Set()
  } else {
    expandedGroups.value = new Set(filteredPropGroups.value.map((g) => g.objectType))
  }
}

// ==================== 5. 公共属性 (13) ====================
const commonPropKeyword = ref('')
const filteredCommonProps = computed(() => {
  const kw = commonPropKeyword.value.trim().toLowerCase()
  if (!kw) return ONTOLOGY_COMMON_PROPERTIES
  return ONTOLOGY_COMMON_PROPERTIES.filter(
    (p) => p.name.toLowerCase().includes(kw) || p.field.toLowerCase().includes(kw) || p.desc.toLowerCase().includes(kw)
  )
})

// ==================== 6. 函数 (10) ====================
const functions = ref(clonePlain(DEFAULT_FUNCTIONS))
const fnKeyword = ref('')
const fnDialog = ref(false)
const fnForm = ref({ name: '', method: '', resultType: 'dict', desc: '' })

const filteredFunctions = computed(() => {
  const kw = fnKeyword.value.trim().toLowerCase()
  if (!kw) return functions.value
  return functions.value.filter(
    (f) => f.name.toLowerCase().includes(kw) || f.method.toLowerCase().includes(kw) || f.desc.toLowerCase().includes(kw)
  )
})

function createFunction() {
  if (!fnForm.value.name.trim() || !fnForm.value.method.trim()) {
    ElMessage.warning('请填写函数名称和方法名')
    return
  }
  functions.value.unshift({
    id: `fn-${Date.now()}`,
    ...fnForm.value,
    status: '待发布',
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  })
  fnForm.value = { name: '', method: '', resultType: 'dict', desc: '' }
  fnDialog.value = false
  ElMessage.success('函数创建成功')
}

function toggleFnStatus(row) {
  row.status = row.status === '已发布' ? '待发布' : '已发布'
  ElMessage.success(`函数「${row.name}」状态已切换为 ${row.status}`)
}

function testFunctionRun(row) {
  ElMessage.success(`函数 ${row.method}() 试运行通过，返回结果类型：${row.resultType}（耗时 36ms）`)
}

// ==================== 7. 动作类型 (10) ====================
const ACTION_OBJECT_MAP = {
  'act-01': '电子目标',
  'act-02': '电子围栏',
  'act-03': '电子围栏',
  'act-04': '事件',
  'act-05': '机场',
  'act-06': '主航线',
  'act-07': '航迹',
  'act-08': '电子目标',
  'act-09': '电子目标',
  'act-10': '活动规律基线',
}
const actions = ref(
  clonePlain(DEFAULT_ACTION_TYPES).map((a) => ({
    ...a,
    objectType: a.objectType || ACTION_OBJECT_MAP[a.id] || '电子目标',
  }))
)
const actionTypeFilter = ref('全部')
const actionStatusFilter = ref('全部')
const actionDialog = ref(false)
const actionForm = ref({ name: '', enName: '', type: '执行函数', objectType: '电子目标', desc: '' })

const filteredActions = computed(() =>
  actions.value.filter(
    (a) =>
      (actionTypeFilter.value === '全部' || a.type === actionTypeFilter.value) &&
      (actionStatusFilter.value === '全部' || a.status === actionStatusFilter.value)
  )
)

function createAction() {
  if (!actionForm.value.name.trim() || !actionForm.value.enName.trim()) {
    ElMessage.warning('请填写动作名称与英文名')
    return
  }
  actions.value.unshift({
    id: `act-${Date.now()}`,
    ...actionForm.value,
    status: '已发布',
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  })
  actionForm.value = { name: '', enName: '', type: '执行函数', objectType: '电子目标', desc: '' }
  actionDialog.value = false
  ElMessage.success('动作类型已新增')
}

function toggleActionStatus(row) {
  row.status = row.status === '已发布' ? '待发布' : '已发布'
  ElMessage.success(`动作「${row.name}」已切换为 ${row.status}`)
}

// ==================== 8. 状态模型 (5) ====================
const stateModels = ref(getSharedStateModels())
const smTypeFilter = ref('全部')
const smDialog = ref(false)
const smEditId = ref('')
const smForm = ref({ name: '', type: '目标轨迹', desc: '', attributes: [] })

const filteredStateModels = computed(() =>
  stateModels.value.filter((s) => smTypeFilter.value === '全部' || s.type === smTypeFilter.value)
)

function openSmDialog(item = null) {
  if (item) {
    smEditId.value = item.id
    smForm.value = clonePlain(item)
  } else {
    smEditId.value = ''
    smForm.value = {
      name: '',
      type: '目标轨迹',
      desc: '',
      attributes: [{ name: '时间戳', field: 'ts', dataType: 'TIMESTAMP', unit: 'UTC' }],
    }
  }
  smDialog.value = true
}

function addSmAttrFromDatasource() {
  smForm.value.attributes.push(
    { name: '工作载频(来源导入)', field: 'rf_mhz', dataType: 'DOUBLE', unit: 'MHz' },
    { name: '信噪比(来源导入)', field: 'snr_db', dataType: 'DOUBLE', unit: 'dB' }
  )
  ElMessage.success('已从 10.13.74.42-elint_ck 数据源导入 2 个字段')
}

function addSmAttrRow() {
  smForm.value.attributes.push({ name: '新状态属性', field: `attr_${smForm.value.attributes.length + 1}`, dataType: 'STRING', unit: '-' })
}

function saveSm() {
  if (!smForm.value.name.trim()) {
    ElMessage.warning('请填写状态模型名称')
    return
  }
  if (smEditId.value) {
    stateModels.value = stateModels.value.map((s) => (s.id === smEditId.value ? { ...smForm.value, id: smEditId.value } : s))
  } else {
    stateModels.value = [{ ...smForm.value, id: `sm-${Date.now()}` }, ...stateModels.value]
  }
  saveSharedStateModels(stateModels.value)
  emit('updated')
  smDialog.value = false
  ElMessage.success('状态模型已保存')
}
</script>

<template>
  <div>
    <!-- ==================== 1. 总览（8081 知识体系总览 5 大卡片完整还原） ==================== -->
    <template v-if="section === 'identity-overview'">
      <div class="ov-stack">
        <!-- Card 1: 本体领域 -->
        <section class="ov-card">
          <div class="ov-card-head">
            <div class="ov-card-title">
              <span>本体领域</span>
              <el-tag size="small" :type="ontology.status === 'materialized' ? 'success' : 'warning'" effect="plain">
                {{ ontology.statusLabel }}
              </el-tag>
              <span style="font-size: 14px; font-weight: 400; color: var(--text-secondary)">
                · 点击左侧拓扑节点可查看类型详情
              </span>
            </div>
            <button type="button" class="quick-nav-link" @click="emit('navigate', 'identity-lineage')">
              查看本体血缘 →
            </button>
          </div>
          <div class="ov-domain-grid">
            <div class="ov-graph-frame">
              <div ref="domainGraphRef" class="ov-graph-canvas"></div>
            </div>
            <div class="ov-meta-grid">
              <div class="ov-meta-item">
                <span class="ov-meta-label">名称</span>
                <span class="ov-meta-val">{{ ontology.name }}</span>
              </div>
              <div class="ov-meta-item">
                <span class="ov-meta-label">创建人</span>
                <span class="ov-meta-val">{{ ontology.creator || '--' }}</span>
              </div>
              <div class="ov-meta-item">
                <span class="ov-meta-label">创建时间</span>
                <span class="ov-meta-val">{{ ontology.createdAt }}</span>
              </div>
              <div class="ov-meta-item">
                <span class="ov-meta-label">更新时间</span>
                <span class="ov-meta-val">{{ ontology.updatedAt || ontology.createdAt }}</span>
              </div>
              <div class="ov-meta-item span-2">
                <span class="ov-meta-label">描述</span>
                <span class="ov-meta-val">{{ ontology.description }}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- Card 2: 数据映射 -->
        <section class="ov-card">
          <div class="ov-card-head">
            <div class="ov-card-title">数据映射</div>
            <div class="ov-mapping-tools">
              <el-input
                v-model="mappingKeyword"
                placeholder="搜索映射名称 / 源表"
                clearable
                style="width: 240px"
              >
                <template #suffix>
                  <IconGlyph :path="mdiMagnify" :size="16" style="color: #8b9cb0" />
                </template>
              </el-input>
              <el-button type="primary" @click="mappingCreateDialog = true">
                <IconGlyph :path="mdiPlus" :size="16" style="margin-right: 4px" />
                新建
              </el-button>
            </div>
          </div>

          <div class="ov-mapping-grid">
            <article
              v-for="m in filteredOverviewMappings"
              :key="m.id"
              class="ov-mapping-card"
              @click="openMappingDetail(m)"
            >
              <div class="ov-mapping-icon">
                <IconGlyph :path="mdiTableSplitCell" :size="22" />
              </div>
              <div class="ov-mapping-body">
                <div class="ov-mapping-top">
                  <span class="ov-mapping-name" :title="m.name">{{ m.name }}</span>
                  <span class="ov-status-pill" :class="m.status === '调度中' ? 'running' : 'idle'">
                    {{ m.status }}
                  </span>
                </div>
                <div class="ov-mapping-sub" :title="`${m.sourceTables.join(', ')} → ${m.targetTypes.join(' / ')}`">
                  {{ m.sourceTables.join(', ') }} → {{ m.targetTypes.join(' / ') }}
                </div>
              </div>
            </article>
          </div>
          <div class="ov-mapping-footer">共 {{ filteredOverviewMappings.length }} 条</div>
        </section>

        <!-- Card 3: 统计信息（8081 嵌套两栏：对象类型 14/44 + 关系类型 11/49） -->
        <section class="ov-card">
          <div class="ov-card-head">
            <div class="ov-card-title">统计信息</div>
          </div>
          <div class="ov-stats-grid">
            <!-- 左侧对象类型 4 列 -->
            <div class="ov-stat-box">
              <div class="ov-stat-box-head">
                <div class="ov-stat-box-title">
                  <IconGlyph :path="mdiCubeOutline" :size="18" style="color: #64b8ff" />
                  <span>对象类型</span>
                </div>
                <button type="button" class="ov-stat-fraction" @click="emit('navigate', 'object-types')">
                  <strong>{{ ontology.stats.objectTypesActive }}</strong>/{{ ontology.stats.objectTypesTotal }}
                </button>
              </div>
              <div class="ov-stat-quad">
                <div class="ov-stat-metric">
                  <div class="ov-stat-metric-row">
                    <span class="ov-stat-badge" style="--badge-color: #5aa9ff">
                      <IconGlyph :path="mdiCubeOutline" :size="20" />
                    </span>
                    <div class="ov-stat-nums">
                      <small>实体类型</small>
                      <strong>{{ ontology.stats.entityTypes }}</strong>
                    </div>
                  </div>
                  <div class="ov-stat-metric-divider"></div>
                  <div class="ov-stat-nums">
                    <small>实体个数</small>
                    <strong>{{ ontology.stats.entityCount }}</strong>
                  </div>
                </div>

                <div class="ov-stat-metric">
                  <div class="ov-stat-metric-row">
                    <span class="ov-stat-badge" style="--badge-color: #9c88ff">
                      <IconGlyph :path="mdiCalendarClockOutline" :size="20" />
                    </span>
                    <div class="ov-stat-nums">
                      <small>事件类型</small>
                      <strong>{{ ontology.stats.eventTypes }}</strong>
                    </div>
                  </div>
                  <div class="ov-stat-metric-divider"></div>
                  <div class="ov-stat-nums">
                    <small>事件个数</small>
                    <strong>{{ ontology.stats.eventCount }}</strong>
                  </div>
                </div>

                <div class="ov-stat-metric">
                  <div class="ov-stat-metric-row">
                    <span class="ov-stat-badge" style="--badge-color: #e6b01d">
                      <IconGlyph :path="mdiFileDocumentOutline" :size="20" />
                    </span>
                    <div class="ov-stat-nums">
                      <small>文档类型</small>
                      <strong>{{ ontology.stats.docTypes }}</strong>
                    </div>
                  </div>
                  <div class="ov-stat-metric-divider"></div>
                  <div class="ov-stat-nums">
                    <small>文档个数</small>
                    <strong>{{ ontology.stats.docCount }}</strong>
                  </div>
                </div>

                <div class="ov-stat-metric">
                  <div class="ov-stat-metric-row">
                    <span class="ov-stat-badge" style="--badge-color: #27c2b0">
                      <IconGlyph :path="mdiPlayBoxOutline" :size="20" />
                    </span>
                    <div class="ov-stat-nums">
                      <small>多媒体类型</small>
                      <strong>{{ ontology.stats.mediaTypes }}</strong>
                    </div>
                  </div>
                  <div class="ov-stat-metric-divider"></div>
                  <div class="ov-stat-nums">
                    <small>多媒体数量</small>
                    <strong>{{ ontology.stats.mediaCount }}</strong>
                  </div>
                </div>
              </div>
            </div>

            <!-- 右侧关系类型 -->
            <div class="ov-stat-box">
              <div class="ov-stat-box-head">
                <div class="ov-stat-box-title">
                  <IconGlyph :path="mdiSourceBranch" :size="18" style="color: #e8b339" />
                  <span>关系类型</span>
                </div>
                <button type="button" class="ov-stat-fraction" @click="emit('navigate', 'relation-types')">
                  <strong>{{ ontology.stats.relationTypesActive }}</strong>/{{ ontology.stats.relationTypesTotal }}
                </button>
              </div>
              <div class="ov-stat-rel-body">
                <span class="ov-stat-badge" style="--badge-color: #e8b339">
                  <IconGlyph :path="mdiSourceBranch" :size="20" />
                </span>
                <div class="ov-stat-nums">
                  <small>关系个数</small>
                  <strong>{{ ontology.stats.relationCount }}</strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Card 4 Row: 对象统计 + 关系统计 -->
        <div class="ov-charts-pair">
          <section class="ov-card">
            <div class="ov-card-head">
              <div class="ov-card-title">对象统计</div>
              <el-radio-group v-model="objChartTab" size="small">
                <el-radio-button value="实体">实体</el-radio-button>
                <el-radio-button value="事件">事件</el-radio-button>
                <el-radio-button value="文档">文档</el-radio-button>
                <el-radio-button value="多媒体">多媒体</el-radio-button>
              </el-radio-group>
            </div>
            <div ref="objChartRef" class="ov-chart-canvas"></div>
          </section>

          <section class="ov-card">
            <div class="ov-card-head">
              <div class="ov-card-title">关系统计</div>
            </div>
            <div ref="relChartRef" class="ov-chart-canvas"></div>
          </section>
        </div>

        <!-- Card 5: 标签统计 -->
        <section class="ov-card">
          <div class="ov-card-head">
            <div class="ov-card-title">
              <IconGlyph :path="mdiTagOutline" :size="18" style="color: #f0c259" />
              <span>标签统计</span>
            </div>
            <button type="button" class="quick-nav-link" @click="emit('navigate', 'intel-knowledge')">
              在情报知识库按标签检索 →
            </button>
          </div>
          <div class="ov-tag-cloud">
            <button type="button" class="ov-tag-word-primary" @click="selectedTag = tagCloudItems[0]">
              重点关注
            </button>
            <button type="button" class="ov-tag-word-secondary" @click="selectedTag = tagCloudItems[1]">
              极具威胁
            </button>
            <div class="ov-tag-subpills">
              <button
                v-for="tag in tagCloudItems"
                :key="tag.name"
                type="button"
                class="ov-tag-subpill"
                :class="{ active: selectedTag.name === tag.name }"
                @click="selectedTag = tag"
              >
                # {{ tag.name }}（{{ tag.count }}）
              </button>
            </div>
          </div>
          <div v-if="selectedTag" class="ov-tag-detail-bar">
            <div>
              <strong style="color: #f0c259">{{ selectedTag.name }}</strong>
              <span style="margin-left: 10px">{{ selectedTag.summary }}</span>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap">
              <el-tag v-for="s in selectedTag.samples" :key="s" size="small" effect="plain">{{ s }}</el-tag>
            </div>
          </div>
        </section>
      </div>

      <!-- 新建数据映射弹窗 -->
      <el-dialog v-model="mappingCreateDialog" title="新建数据映射" width="500px">
        <el-form label-width="92px">
          <el-form-item label="映射名称" required>
            <el-input v-model="newMappingForm.name" placeholder="例如：雷达信号实时物化映射" />
          </el-form-item>
          <el-form-item label="源数据表">
            <el-input v-model="newMappingForm.sourceTables" placeholder="逗号分隔源表名" />
          </el-form-item>
          <el-form-item label="目标对象">
            <el-input v-model="newMappingForm.targetTypes" placeholder="逗号分隔目标对象类型" />
          </el-form-item>
          <el-form-item label="调度状态">
            <el-radio-group v-model="newMappingForm.status">
              <el-radio value="调度中">调度中</el-radio>
              <el-radio value="待调度">待调度</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="mappingCreateDialog = false">取消</el-button>
          <el-button type="primary" @click="submitNewMapping">创建映射</el-button>
        </template>
      </el-dialog>

      <!-- 数据映射详情弹窗 -->
      <el-dialog v-model="mappingDetailDialog" :title="`数据映射详情 · ${activeMapping?.name || ''}`" width="520px">
        <template v-if="activeMapping">
          <div style="display: flex; flex-direction: column; gap: 12px; color: #c5d4e4">
            <div style="display: flex; align-items: center; justify-content: space-between">
              <span>当前调度状态</span>
              <span class="ov-status-pill" :class="activeMapping.status === '调度中' ? 'running' : 'idle'">
                {{ activeMapping.status }}
              </span>
            </div>
            <div><strong>所属本体：</strong>{{ activeMapping.ontologyName }}</div>
            <div>
              <strong>源数据表：</strong>
              <div style="margin-top: 6px; display: flex; gap: 6px; flex-wrap: wrap">
                <el-tag v-for="t in activeMapping.sourceTables" :key="t" size="small" effect="plain">{{ t }}</el-tag>
              </div>
            </div>
            <div>
              <strong>映射目标对象类型：</strong>
              <div style="margin-top: 6px; display: flex; gap: 6px; flex-wrap: wrap">
                <el-tag v-for="t in activeMapping.targetTypes" :key="t" size="small" type="success" effect="plain">{{ t }}</el-tag>
              </div>
            </div>
            <div style="color: var(--text-secondary)">创建人：{{ activeMapping.creator }} · 创建时间：{{ activeMapping.createdAt }}</div>
          </div>
        </template>
        <template #footer>
          <el-button @click="mappingDetailDialog = false">关闭</el-button>
          <el-button @click="mappingDetailDialog = false; emit('navigate', 'identity-mapping')">前往本体映射管理</el-button>
          <el-button v-if="activeMapping" type="primary" @click="toggleMappingSchedule(activeMapping)">
            {{ activeMapping.status === '调度中' ? '暂停调度' : '启动调度' }}
          </el-button>
        </template>
      </el-dialog>
    </template>

    <!-- ==================== 2. 对象类型 (44) ==================== -->
    <template v-else-if="section === 'object-types'">
      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-input v-model="objKeyword" placeholder="名称/描述" clearable style="width: 260px" />
          <el-select v-model="objCategory" placeholder="类型" style="width: 150px">
            <el-option label="全部类型" value="全部" />
            <el-option label="实体" value="实体" />
            <el-option label="事件" value="事件" />
            <el-option label="文档" value="文档" />
            <el-option label="多媒体" value="多媒体" />
          </el-select>
          <el-button type="primary" title="查询">
            <IconGlyph :path="mdiMagnify" :size="17" />
          </el-button>
          <el-button title="重置筛选" @click="resetObjectFilter">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <span style="color: var(--text-secondary)">共 {{ filteredObjectTypes.length }} 类对象</span>
        </div>
      </div>

      <el-table :data="filteredObjectTypes" stripe @row-click="openObjectDetail" style="cursor: pointer">
        <el-table-column label="名称" width="172">
          <template #default="{ row }">
            <div class="ont-entity-cell">
              <span
                class="ont-entity-glyph"
                :style="{ '--glyph-color': getEntityVisual(row.name, row.category).color }"
              >
                <IconGlyph :path="getEntityVisual(row.name, row.category).icon" :size="16" />
              </span>
              <span>{{ row.name }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="enName" label="英文名" width="168" show-overflow-tooltip />
        <el-table-column prop="category" label="类型" width="92">
          <template #default="{ row }">
            <el-tag size="small" :type="row.category === '实体' ? 'primary' : row.category === '事件' ? 'warning' : 'info'" effect="plain">
              {{ row.category }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="count" label="实例规模" width="110" sortable />
        <el-table-column prop="desc" label="描述" min-width="210" show-overflow-tooltip />
        <el-table-column label="操作" width="84" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click.stop="openObjectDetail(row)">详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-drawer v-model="detailDrawer" :title="`对象类型详情 · ${activeObjectType?.name || ''}`" size="560px">
        <template v-if="activeObjectType">
          <div class="info-card" style="margin-bottom: 14px">
            <div style="line-height: 1.85">
              <div><strong>英文标识：</strong><code>{{ activeObjectType.enName }}</code></div>
              <div><strong>分类 / 分组：</strong>{{ activeObjectType.category }} / {{ activeObjectType.group }}</div>
              <div><strong>已物化实例：</strong>{{ activeObjectType.count }} 条</div>
              <div><strong>语义说明：</strong>{{ activeObjectType.desc }}</div>
            </div>
            <div style="margin-top: 12px">
              <button
                type="button"
                class="quick-nav-link"
                @click="detailDrawer = false; emit('navigate', 'intel-knowledge', mapToKnowledgeTypeId(activeObjectType.enName))"
              >
                在情报知识库中探索实例 →
              </button>
            </div>
          </div>

          <h4 style="margin: 14px 0 8px; color: var(--primary)">
            关联关系三元组（{{ activeObjectRelations.length }}）
          </h4>
          <el-table :data="activeObjectRelations" size="small" border style="margin-bottom: 14px">
            <el-table-column prop="name" label="关系名" width="120" />
            <el-table-column label="三元组方向">
              <template #default="{ row }">{{ row.source }} → {{ row.target }}</template>
            </el-table-column>
            <el-table-column prop="count" label="边数" width="84" />
          </el-table>

          <h4 style="margin: 14px 0 8px; color: var(--primary)">
            属性结构定义（{{ activeObjectProps.length }}）
          </h4>
          <el-table :data="activeObjectProps" size="small" border>
            <el-table-column prop="name" label="属性" />
            <el-table-column prop="field" label="字段名" />
            <el-table-column prop="type" label="类型" width="112" />
            <el-table-column label="主键" width="84">
              <template #default="{ row }">{{ row.primary ? '是' : '-' }}</template>
            </el-table-column>
          </el-table>
        </template>
      </el-drawer>
    </template>

    <!-- ==================== 3. 关系类型 (49) ==================== -->
    <template v-else-if="section === 'relation-types'">
      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-input v-model="relKeyword" placeholder="关系名称/对象类型" clearable style="width: 300px" />
          <el-button type="primary" title="查询">
            <IconGlyph :path="mdiMagnify" :size="17" />
          </el-button>
          <el-button title="重置筛选" @click="relKeyword = ''">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <span style="color: var(--text-secondary)">共 {{ filteredRelations.length }} 类关系</span>
        </div>
      </div>

      <el-table :data="filteredRelations" stripe>
        <el-table-column label="关系名称" width="144">
          <template #default="{ row }">
            <div class="ont-entity-cell">
              <IconGlyph :path="mdiSourceBranch" :size="16" style="color: #64b8ff" />
              <span>{{ row.name }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="对象类型" min-width="276">
          <template #default="{ row }">
            <div class="ont-triple-cell">
              <span class="ont-entity-cell">
                <span class="ont-entity-glyph" :style="{ '--glyph-color': getEntityVisual(row.source).color }">
                  <IconGlyph :path="getEntityVisual(row.source).icon" :size="15" />
                </span>
                <span>{{ row.source }}</span>
              </span>
              <span class="ont-triple-arrow">--&gt;</span>
              <span class="ont-entity-cell">
                <span class="ont-entity-glyph" :style="{ '--glyph-color': getEntityVisual(row.target).color }">
                  <IconGlyph :path="getEntityVisual(row.target).icon" :size="15" />
                </span>
                <span>{{ row.target }}</span>
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="enName" label="英文标识" width="168" show-overflow-tooltip />
        <el-table-column prop="count" label="实例边数" width="108" sortable />
        <el-table-column prop="desc" label="语义描述" min-width="190" show-overflow-tooltip />
      </el-table>
    </template>

    <!-- ==================== 4. 属性树表 (473) ==================== -->
    <template v-else-if="section === 'properties'">
      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-input v-model="propKeyword" placeholder="名称" clearable style="width: 280px" />
          <el-button type="primary" title="查询">
            <IconGlyph :path="mdiMagnify" :size="17" />
          </el-button>
          <el-button title="重置筛选" @click="propKeyword = ''">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <el-button @click="toggleAllPropGroups">
            {{ expandedGroups.size >= filteredPropGroups.length ? '全部收起' : '全部展开' }}
          </el-button>
          <span style="color: var(--text-secondary)">属性总计 {{ ontology.stats.propertyCount }} 项</span>
        </div>
      </div>

      <div class="prop-tree-wrap">
        <div class="prop-tree-head">
          <span>属性</span>
          <span>字段名</span>
          <span>公共属性</span>
          <span>主键</span>
          <span>显示名</span>
        </div>

        <template v-for="grp in filteredPropGroups" :key="grp.objectType">
          <button type="button" class="prop-tree-group-row" @click="togglePropGroup(grp.objectType)">
            <span class="prop-tree-group-left">
              <IconGlyph
                :path="expandedGroups.has(grp.objectType) ? mdiChevronDown : mdiChevronRight"
                :size="18"
                style="color: #8fb4d8"
              />
              <span class="ont-entity-glyph" :style="{ '--glyph-color': getEntityVisual(grp.objectType).color }">
                <IconGlyph :path="getEntityVisual(grp.objectType).icon" :size="15" />
              </span>
              <span>{{ grp.objectType }}</span>
            </span>
            <span style="color: var(--text-secondary)">{{ grp.fields.length }} 项核心属性</span>
          </button>

          <template v-if="expandedGroups.has(grp.objectType)">
            <div v-for="field in grp.fields" :key="`${grp.objectType}-${field.field}`" class="prop-tree-field-row">
              <span class="ont-entity-cell">
                <span class="prop-type-badge" :title="field.type">{{ getDataTypeGlyph(field.type) }}</span>
                <span>{{ field.name }}</span>
                <IconGlyph
                  v-if="field.primary"
                  :path="mdiKeyVariant"
                  :size="15"
                  style="color: #f0be4a"
                  title="主键字段"
                />
              </span>
              <span style="font-family: Consolas, monospace; color: #adc4dc">{{ field.field }}</span>
              <span>
                <span v-if="field.common" style="color: #64b8ff">是</span>
                <span v-else style="color: var(--text-muted)">-</span>
              </span>
              <span>
                <span v-if="field.primary" style="color: #64b8ff">是</span>
                <span v-else style="color: var(--text-muted)">-</span>
              </span>
              <span>
                <span v-if="field.display" style="color: #64b8ff">是</span>
                <span v-else style="color: var(--text-muted)">-</span>
              </span>
            </div>
          </template>
        </template>
      </div>
    </template>

    <!-- ==================== 5. 公共属性 (13) ==================== -->
    <template v-else-if="section === 'common-properties'">
      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-input v-model="commonPropKeyword" placeholder="搜索公共属性名或字段名" clearable style="width: 280px" />
          <el-button type="primary" title="查询">
            <IconGlyph :path="mdiMagnify" :size="17" />
          </el-button>
          <el-button title="重置筛选" @click="commonPropKeyword = ''">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <span style="color: var(--text-secondary)">共 {{ filteredCommonProps.length }} 项公共属性</span>
        </div>
      </div>

      <el-table :data="filteredCommonProps" stripe>
        <el-table-column label="属性名" width="210">
          <template #default="{ row }">
            <span class="ont-entity-cell">
              <span class="prop-type-badge">{{ getDataTypeGlyph(row.type) }}</span>
              <span>{{ row.name }}</span>
              <IconGlyph v-if="row.isPrimary" :path="mdiKeyVariant" :size="15" style="color: #f0be4a" />
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="field" label="字段名" width="190" />
        <el-table-column prop="type" label="数据类型" width="130" />
        <el-table-column prop="refs" label="引用数量" width="124" sortable />
        <el-table-column prop="desc" label="说明" min-width="260" />
      </el-table>
    </template>

    <!-- ==================== 6. 函数 (10) ==================== -->
    <template v-else-if="section === 'functions'">
      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-input v-model="fnKeyword" placeholder="搜索函数名称 / 方法名" clearable style="width: 260px" />
          <el-button type="primary" title="查询">
            <IconGlyph :path="mdiMagnify" :size="17" />
          </el-button>
          <el-button title="重置筛选" @click="fnKeyword = ''">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <el-button type="primary" @click="fnDialog = true">
            <IconGlyph :path="mdiPlus" :size="16" style="margin-right: 4px" />
            新建
          </el-button>
        </div>
      </div>

      <el-table :data="filteredFunctions" stripe>
        <el-table-column prop="name" label="名称" width="210" />
        <el-table-column prop="method" label="方法名称" width="240" />
        <el-table-column prop="resultType" label="结果类型" width="110" />
        <el-table-column prop="status" label="状态" width="116">
          <template #default="{ row }">
            <span>
              <i class="status-dot" :class="row.status === '已发布' ? 'ok' : 'warn'"></i>
              {{ row.status }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="desc" label="描述" min-width="240" show-overflow-tooltip />
        <el-table-column prop="createdAt" label="创建时间" width="186" />
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="testFunctionRun(row)">试运行</el-button>
            <el-button link type="primary" @click="toggleFnStatus(row)">
              {{ row.status === '已发布' ? '下架' : '发布' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-dialog v-model="fnDialog" title="新建本体函数" width="480px">
        <el-form label-width="90px">
          <el-form-item label="函数名称" required><el-input v-model="fnForm.name" /></el-form-item>
          <el-form-item label="方法名称" required><el-input v-model="fnForm.method" placeholder="如 detect_em_anomaly" /></el-form-item>
          <el-form-item label="结果类型">
            <el-select v-model="fnForm.resultType" style="width: 100%">
              <el-option label="dict" value="dict" />
              <el-option label="list" value="list" />
              <el-option label="boolean" value="boolean" />
            </el-select>
          </el-form-item>
          <el-form-item label="功能描述"><el-input v-model="fnForm.desc" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="fnDialog = false">取消</el-button>
          <el-button type="primary" @click="createFunction">确定</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- ==================== 7. 动作类型 (10) ==================== -->
    <template v-else-if="section === 'action-types'">
      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-select v-model="actionTypeFilter" style="width: 150px">
            <el-option label="全部类型" value="全部" />
            <el-option label="执行函数" value="执行函数" />
            <el-option label="创建对象" value="创建对象" />
            <el-option label="修改对象" value="修改对象" />
          </el-select>
          <el-select v-model="actionStatusFilter" style="width: 140px">
            <el-option label="全部状态" value="全部" />
            <el-option label="已发布" value="已发布" />
            <el-option label="待发布" value="待发布" />
          </el-select>
          <el-button title="重置筛选" @click="actionTypeFilter = '全部'; actionStatusFilter = '全部'">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <el-button type="primary" @click="actionDialog = true">
            <IconGlyph :path="mdiPlus" :size="16" style="margin-right: 4px" />
            新建
          </el-button>
        </div>
      </div>

      <el-table :data="filteredActions" stripe>
        <el-table-column prop="name" label="名称" width="190" />
        <el-table-column prop="enName" label="英文名" width="220" />
        <el-table-column prop="type" label="类型" width="120">
          <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.type }}</el-tag></template>
        </el-table-column>
        <el-table-column label="对象类型" width="150">
          <template #default="{ row }">
            <div class="ont-entity-cell">
              <span class="ont-entity-glyph" :style="{ '--glyph-color': getEntityVisual(row.objectType).color }">
                <IconGlyph :path="getEntityVisual(row.objectType).icon" :size="14" />
              </span>
              <span>{{ row.objectType }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="desc" label="描述" min-width="230" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="112">
          <template #default="{ row }">
            <span>
              <i class="status-dot" :class="row.status === '已发布' ? 'ok' : 'warn'"></i>
              {{ row.status }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="186" />
        <el-table-column label="操作" width="104" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="toggleActionStatus(row)">
              {{ row.status === '已发布' ? '下架' : '发布' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-dialog v-model="actionDialog" title="新建动作类型" width="480px">
        <el-form label-width="90px">
          <el-form-item label="名称" required><el-input v-model="actionForm.name" /></el-form-item>
          <el-form-item label="英文名" required><el-input v-model="actionForm.enName" /></el-form-item>
          <el-form-item label="动作类型">
            <el-select v-model="actionForm.type" style="width: 100%">
              <el-option label="执行函数" value="执行函数" />
              <el-option label="创建对象" value="创建对象" />
              <el-option label="修改对象" value="修改对象" />
            </el-select>
          </el-form-item>
          <el-form-item label="关联对象">
            <el-select v-model="actionForm.objectType" style="width: 100%">
              <el-option v-for="o in ONTOLOGY_OBJECT_TYPES.slice(0, 16)" :key="o.id" :label="o.name" :value="o.name" />
            </el-select>
          </el-form-item>
          <el-form-item label="描述"><el-input v-model="actionForm.desc" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="actionDialog = false">取消</el-button>
          <el-button type="primary" @click="createAction">确定</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- ==================== 8. 状态模型 (5) ==================== -->
    <template v-else-if="section === 'state-models'">
      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-select v-model="smTypeFilter" style="width: 190px">
            <el-option label="全部类型" value="全部" />
            <el-option label="目标轨迹" value="目标轨迹" />
            <el-option label="雷达工作状态" value="雷达工作状态" />
            <el-option label="通信工作状态" value="通信工作状态" />
            <el-option label="时间相关的状态" value="时间相关的状态" />
          </el-select>
          <el-button title="重置筛选" @click="smTypeFilter = '全部'">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <el-button type="primary" @click="openSmDialog()">
            <IconGlyph :path="mdiPlus" :size="16" style="margin-right: 4px" />
            新建
          </el-button>
        </div>
      </div>

      <el-table :data="filteredStateModels" stripe>
        <el-table-column prop="name" label="名称" width="200" />
        <el-table-column prop="type" label="类型" width="180">
          <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.type }}</el-tag></template>
        </el-table-column>
        <el-table-column label="属性字段数" width="124">
          <template #default="{ row }">{{ row.attributes?.length || 0 }} 项</template>
        </el-table-column>
        <el-table-column prop="desc" label="描述" min-width="280" />
        <el-table-column label="操作" width="136" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openSmDialog(row)">编辑属性表</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-dialog v-model="smDialog" :title="smEditId ? '编辑状态模型' : '新建状态模型'" width="680px" append-to-body>
        <el-form label-width="85px">
          <el-form-item label="名称" required><el-input v-model="smForm.name" /></el-form-item>
          <el-form-item label="类型">
            <el-select v-model="smForm.type" style="width: 100%">
              <el-option label="目标轨迹" value="目标轨迹" />
              <el-option label="雷达工作状态" value="雷达工作状态" />
              <el-option label="通信工作状态" value="通信工作状态" />
              <el-option label="时间相关的状态" value="时间相关的状态" />
            </el-select>
          </el-form-item>
          <el-form-item label="描述"><el-input v-model="smForm.desc" type="textarea" :rows="2" /></el-form-item>
        </el-form>
        <div style="display: flex; justify-content: space-between; align-items: center; margin: 12px 0 8px">
          <strong>状态属性表（{{ smForm.attributes.length }} 项）</strong>
          <div style="display: flex; gap: 8px">
            <el-button size="small" @click="addSmAttrFromDatasource">从数据源添加</el-button>
            <el-button size="small" type="primary" plain @click="addSmAttrRow">+ 手动添加</el-button>
          </div>
        </div>
        <el-table :data="smForm.attributes" size="small" border max-height="240">
          <el-table-column label="属性名">
            <template #default="{ row }"><el-input v-model="row.name" size="small" /></template>
          </el-table-column>
          <el-table-column label="字段名">
            <template #default="{ row }"><el-input v-model="row.field" size="small" /></template>
          </el-table-column>
          <el-table-column label="类型" width="120">
            <template #default="{ row }"><el-input v-model="row.dataType" size="small" /></template>
          </el-table-column>
          <el-table-column label="单位" width="90">
            <template #default="{ row }"><el-input v-model="row.unit" size="small" /></template>
          </el-table-column>
          <el-table-column label="操作" width="76">
            <template #default="{ $index }">
              <el-button link type="danger" size="small" @click="smForm.attributes.splice($index, 1)">删</el-button>
            </template>
          </el-table-column>
        </el-table>
        <template #footer>
          <el-button @click="smDialog = false">取消</el-button>
          <el-button type="primary" @click="saveSm">保存状态模型</el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>
