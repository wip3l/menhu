<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ensureEChartsMinFontTheme } from '../../../src/shared/echarts-min-font.js'

const ECHARTS_THEME = ensureEChartsMinFontTheme(echarts)
import { ElMessage } from 'element-plus'
import {
  DEFAULT_ACTION_TYPES,
  DEFAULT_FUNCTIONS,
  getSharedMappings,
  getSharedStateModels,
  ONTOLOGY_COMMON_PROPERTIES,
  ONTOLOGY_OBJECT_TYPES,
  ONTOLOGY_PROPERTIES_GROUPED,
  ONTOLOGY_RELATION_TYPES,
  saveSharedStateModels,
} from '../../../src/shared/ew-ontology-store.js'

const props = defineProps({
  section: { type: String, required: true },
  ontology: { type: Object, required: true },
})
const emit = defineEmits(['updated'])

// Overview ECharts refs
const objChartRef = ref(null)
const relChartRef = ref(null)
const tagChartRef = ref(null)
const objChartTab = ref('实体')
let charts = []

const mappings = computed(() => getSharedMappings())

// Object types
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

function openObjectDetail(row) {
  activeObjectType.value = row
  detailDrawer.value = true
}

// Relation types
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

// Properties accordion
const activePropGroups = ref([ONTOLOGY_PROPERTIES_GROUPED[0].objectType, ONTOLOGY_PROPERTIES_GROUPED[1].objectType])
const propKeyword = ref('')
const filteredPropGroups = computed(() => {
  const kw = propKeyword.value.trim().toLowerCase()
  if (!kw) return ONTOLOGY_PROPERTIES_GROUPED
  return ONTOLOGY_PROPERTIES_GROUPED.map((g) => ({
    ...g,
    fields: g.fields.filter((f) => f.name.toLowerCase().includes(kw) || f.field.toLowerCase().includes(kw)),
  })).filter((g) => g.fields.length > 0 || g.objectType.toLowerCase().includes(kw))
})

const clonePlain = (v) => JSON.parse(JSON.stringify(v))

// Functions
const functions = ref(clonePlain(DEFAULT_FUNCTIONS))
const fnDialog = ref(false)
const fnForm = ref({ name: '', method: '', resultType: 'dict', desc: '' })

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

// Action types
const actions = ref(clonePlain(DEFAULT_ACTION_TYPES))
const actionTypeFilter = ref('全部')
const actionStatusFilter = ref('全部')
const actionDialog = ref(false)
const actionForm = ref({ name: '', enName: '', type: '执行函数', desc: '' })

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
  actionForm.value = { name: '', enName: '', type: '执行函数', desc: '' }
  actionDialog.value = false
  ElMessage.success('动作类型已新增')
}

// State models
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

// Overview charts
function disposeCharts() {
  charts.forEach((c) => c.dispose())
  charts = []
}

function renderOverviewCharts() {
  if (props.section !== 'identity-overview') return
  disposeCharts()

  const baseAxis = {
    axisLabel: { color: '#9bb4cc', fontSize: 14 },
    axisLine: { lineStyle: { color: '#243b57' } },
    splitLine: { lineStyle: { color: '#172940' } },
  }

  if (objChartRef.value) {
    const c = echarts.init(objChartRef.value, ECHARTS_THEME)
    const items = ONTOLOGY_OBJECT_TYPES.filter((o) => o.category === objChartTab.value)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .reverse()
    c.setOption({
      grid: { left: 90, right: 26, top: 14, bottom: 22 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', ...baseAxis },
      yAxis: { type: 'category', data: items.map((i) => i.name), ...baseAxis },
      series: [
        {
          type: 'bar',
          data: items.map((i) => i.count),
          barWidth: 14,
          itemStyle: { color: '#64b8ff', borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: '#cfe4f9', fontSize: 14 },
        },
      ],
    })
    charts.push(c)
  }

  if (relChartRef.value) {
    const c = echarts.init(relChartRef.value, ECHARTS_THEME)
    const topRel = [...ONTOLOGY_RELATION_TYPES].sort((a, b) => b.count - a.count).slice(0, 7).reverse()
    c.setOption({
      grid: { left: 132, right: 26, top: 14, bottom: 22 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', ...baseAxis },
      yAxis: { type: 'category', data: topRel.map((r) => `${r.source}→${r.target}`), ...baseAxis },
      series: [
        {
          type: 'bar',
          data: topRel.map((r) => r.count),
          barWidth: 14,
          itemStyle: { color: '#2bd4a7', borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: '#cfe4f9', fontSize: 14 },
        },
      ],
    })
    charts.push(c)
  }

  if (tagChartRef.value) {
    const c = echarts.init(tagChartRef.value, ECHARTS_THEME)
    c.setOption({
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, textStyle: { color: '#9bb4cc', fontSize: 14 } },
      series: [
        {
          type: 'pie',
          radius: ['42%', '68%'],
          center: ['50%', '44%'],
          label: { color: '#d8e9fa', fontSize: 14 },
          data: [
            { name: '信号与目标', value: 1147 },
            { name: '空间与轨迹', value: 937 },
            { name: '事件与组织', value: 945 },
            { name: '装备与设施', value: 245 },
            { name: '文档与媒体', value: 24 },
            { name: '软件与服务', value: 48 },
          ],
          color: ['#64b8ff', '#2bd4a7', '#f5b841', '#f35b7a', '#9c88ff', '#38bdf8'],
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
</script>

<template>
  <div>
    <!-- 1. 总览 -->
    <template v-if="section === 'identity-overview'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>{{ ontology.name }}</h2>
          <p>{{ ontology.description }}</p>
        </div>
        <div style="display: flex; gap: 8px; align-items: center">
          <el-tag :type="ontology.status === 'materialized' ? 'success' : 'warning'" effect="dark">
            {{ ontology.statusLabel }}
          </el-tag>
          <span style="font-size: 14px; color: var(--text-secondary)">
            创建人：{{ ontology.creator }} · 创建时间：{{ ontology.createdAt }}
          </span>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">对象类型 (已物化/总数)</div>
          <div class="kpi-val">{{ ontology.stats.objectTypesActive }} / {{ ontology.stats.objectTypesTotal }}</div>
          <div class="kpi-sub">实体 {{ ontology.stats.entityTypes }} · 事件 {{ ontology.stats.eventTypes }}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">实体个数</div>
          <div class="kpi-val">{{ ontology.stats.entityCount }}</div>
          <div class="kpi-sub">覆盖北非空情与装备对象</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">事件个数</div>
          <div class="kpi-val">{{ ontology.stats.eventCount }}</div>
          <div class="kpi-sub">飞行任务 / 越界告警事件</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">关系类型 (已物化/总数)</div>
          <div class="kpi-val">{{ ontology.stats.relationTypesActive }} / {{ ontology.stats.relationTypesTotal }}</div>
          <div class="kpi-sub">关系三元组共 {{ ontology.stats.relationCount }} 条</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">本体属性 / 公共属性</div>
          <div class="kpi-val">{{ ontology.stats.propertyCount }} / {{ ontology.stats.commonPropertyCount }}</div>
          <div class="kpi-sub">标准化字段与主键约束</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">文档 / 多媒体数量</div>
          <div class="kpi-val">{{ ontology.stats.docCount }} / {{ ontology.stats.mediaCount }}</div>
          <div class="kpi-sub">白皮书、卫片与频谱资源</div>
        </div>
      </div>

      <!-- 数据映射状态摘要卡（8081 总览页特色） -->
      <div class="info-card" style="margin-bottom: 14px">
        <div class="card-top">
          <div class="card-title">数据映射运行状态（共 {{ mappings.length }} 个映射任务）</div>
          <span style="font-size: 14px; color: var(--text-secondary)">
            调度中 {{ mappings.filter((m) => m.status === '调度中').length }} · 待调度
            {{ mappings.filter((m) => m.status !== '调度中').length }}
          </span>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px">
          <div
            v-for="m in mappings"
            :key="m.id"
            style="padding: 10px 12px; border-radius: 6px; background: #0c1829; border: 1px solid var(--border-light)"
          >
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px">
              <strong style="font-size: 14px">{{ m.name }}</strong>
              <el-tag size="small" :type="m.status === '调度中' ? 'success' : 'info'">{{ m.status }}</el-tag>
            </div>
            <div style="font-size: 14px; color: var(--text-secondary)">
              源表：{{ m.sourceTables.join(', ') }}
            </div>
            <div style="font-size: 14px; color: var(--primary); margin-top: 3px">
              → {{ m.targetTypes.join(' / ') }}
            </div>
          </div>
        </div>
      </div>

      <div class="chart-row">
        <div class="chart-box">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px">
            <strong style="font-size: 14px">对象统计</strong>
            <el-radio-group v-model="objChartTab" size="small">
              <el-radio-button label="实体" />
              <el-radio-button label="事件" />
              <el-radio-button label="文档" />
              <el-radio-button label="多媒体" />
            </el-radio-group>
          </div>
          <div ref="objChartRef" class="chart-canvas"></div>
        </div>
        <div class="chart-box">
          <div style="margin-bottom: 8px"><strong style="font-size: 14px">关系统计（Top 7 三元组）</strong></div>
          <div ref="relChartRef" class="chart-canvas"></div>
        </div>
        <div class="chart-box">
          <div style="margin-bottom: 8px"><strong style="font-size: 14px">标签与业务域分布统计</strong></div>
          <div ref="tagChartRef" class="chart-canvas"></div>
        </div>
      </div>
    </template>

    <!-- 2. 对象类型 (44) -->
    <template v-else-if="section === 'object-types'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>对象类型（{{ ONTOLOGY_OBJECT_TYPES.length }}）</h2>
          <p>点击任意对象类型行可下钻查看属性定义、关联三元组拓扑，或直达情报知识库检索实例。</p>
        </div>
      </div>
      <div class="filter-bar">
        <el-input v-model="objKeyword" placeholder="搜索对象名称、英文名或描述" clearable style="width: 280px" />
        <el-select v-model="objCategory" style="width: 140px">
          <el-option label="全部类型" value="全部" />
          <el-option label="实体" value="实体" />
          <el-option label="事件" value="事件" />
          <el-option label="文档" value="文档" />
          <el-option label="多媒体" value="多媒体" />
        </el-select>
        <span style="font-size: 14px; color: var(--text-secondary)">当前匹配 {{ filteredObjectTypes.length }} 类</span>
      </div>
      <el-table :data="filteredObjectTypes" border stripe @row-click="openObjectDetail" style="cursor: pointer">
        <el-table-column prop="name" label="名称" width="150" />
        <el-table-column prop="enName" label="英文名" width="180" />
        <el-table-column prop="category" label="类型" width="108">
          <template #default="{ row }">
            <el-tag size="small" :type="row.category === '实体' ? 'primary' : row.category === '事件' ? 'warning' : 'info'">
              {{ row.category }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="group" label="业务分组" width="128" />
        <el-table-column prop="count" label="实例规模" width="124" sortable />
        <el-table-column prop="desc" label="描述" min-width="260" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click.stop="openObjectDetail(row)">关系详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-drawer v-model="detailDrawer" :title="`对象类型详情 · ${activeObjectType?.name || ''}`" size="560px">
        <template v-if="activeObjectType">
          <div class="info-card" style="margin-bottom: 14px">
            <div style="font-size: 14px; line-height: 1.8">
              <div><strong>英文标识：</strong><code>{{ activeObjectType.enName }}</code></div>
              <div><strong>分类 / 分组：</strong>{{ activeObjectType.category }} / {{ activeObjectType.group }}</div>
              <div><strong>已物化实例：</strong>{{ activeObjectType.count }} 条</div>
              <div><strong>语义说明：</strong>{{ activeObjectType.desc }}</div>
            </div>
            <div style="margin-top: 10px">
              <a class="quick-nav-link" href="../#/tools/domain-knowledge">在情报知识库中探索实例 →</a>
            </div>
          </div>

          <h4 style="margin: 12px 0 8px; font-size: 14px; color: var(--primary)">
            关联关系三元组（{{ activeObjectRelations.length }}）
          </h4>
          <el-table :data="activeObjectRelations" size="small" border style="margin-bottom: 14px">
            <el-table-column prop="name" label="关系名" width="110" />
            <el-table-column label="三元组方向">
              <template #default="{ row }">{{ row.source }} → {{ row.target }}</template>
            </el-table-column>
            <el-table-column prop="count" label="边数" width="84" />
          </el-table>

          <h4 style="margin: 12px 0 8px; font-size: 14px; color: var(--primary)">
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

    <!-- 3. 关系类型 (49) -->
    <template v-else-if="section === 'relation-types'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>关系类型（{{ ONTOLOGY_RELATION_TYPES.length }}）</h2>
          <p>本体有向三元组语义关系定义，支撑跨对象图谱检索、分析挖掘关系过滤与智能问答多跳推理。</p>
        </div>
      </div>
      <div class="filter-bar">
        <el-input v-model="relKeyword" placeholder="搜索关系名称或对象类型（如：辐射源、电子目标）" clearable style="width: 340px" />
        <el-button @click="relKeyword = ''">重置</el-button>
      </div>
      <el-table :data="filteredRelations" border stripe>
        <el-table-column prop="name" label="关系名称" width="140" />
        <el-table-column label="对象类型三元组" min-width="260">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.source }}</el-tag>
            <span style="margin: 0 8px; color: var(--primary)">--({{ row.name }})--&gt;</span>
            <el-tag size="small" type="success" effect="plain">{{ row.target }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="enName" label="英文标识" width="190" />
        <el-table-column prop="count" label="实例边数" width="124" sortable />
        <el-table-column prop="desc" label="语义描述" min-width="240" />
      </el-table>
    </template>

    <!-- 4. 属性 (473) -->
    <template v-else-if="section === 'properties'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>属性定义（总计 {{ ontology.stats.propertyCount }} 项）</h2>
          <p>按对象类型分组折叠展示核心字段映射、公共属性继承、主键与默认显示名标识。</p>
        </div>
      </div>
      <div class="filter-bar">
        <el-input v-model="propKeyword" placeholder="筛选属性名或英文字段名" clearable style="width: 300px" />
      </div>
      <el-collapse v-model="activePropGroups">
        <el-collapse-item v-for="grp in filteredPropGroups" :key="grp.objectType" :title="`${grp.objectType} · ${grp.fields.length} 项核心字段`" :name="grp.objectType">
          <el-table :data="grp.fields" size="small" border>
            <el-table-column prop="name" label="属性" width="190" />
            <el-table-column prop="field" label="字段名(英文)" width="210" />
            <el-table-column prop="type" label="数据类型" width="120" />
            <el-table-column label="公共属性" width="112">
              <template #default="{ row }">
                <el-tag size="small" :type="row.common ? 'primary' : 'info'">{{ row.common ? '是' : '否' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="主键" width="90">
              <template #default="{ row }">
                <el-tag v-if="row.primary" size="small" type="warning">主键</el-tag>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="显示名" width="90">
              <template #default="{ row }">{{ row.display ? '是' : '-' }}</template>
            </el-table-column>
          </el-table>
        </el-collapse-item>
      </el-collapse>
    </template>

    <!-- 5. 公共属性 (13) -->
    <template v-else-if="section === 'common-properties'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>公共属性（{{ ONTOLOGY_COMMON_PROPERTIES.length }}）</h2>
          <p>跨 44 类本体对象统一复用的全局时空、身份、来源与置信度标准属性。</p>
        </div>
      </div>
      <el-table :data="ONTOLOGY_COMMON_PROPERTIES" border stripe>
        <el-table-column prop="name" label="属性名称" width="160" />
        <el-table-column prop="field" label="字段名(英文)" width="180" />
        <el-table-column prop="type" label="数据类型" width="120" />
        <el-table-column prop="refs" label="引用数量" width="124" sortable />
        <el-table-column prop="desc" label="说明" min-width="260" />
      </el-table>
    </template>

    <!-- 6. 函数 (10) -->
    <template v-else-if="section === 'functions'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>本体函数（{{ functions.length }}）</h2>
          <p>挂载于当前本体的实时推理、时空计算与研判函数，可被动作类型与 MCP 接口直接调用。</p>
        </div>
        <el-button type="primary" @click="fnDialog = true">+ 新建函数</el-button>
      </div>
      <el-table :data="functions" border stripe>
        <el-table-column prop="name" label="名称" width="200" />
        <el-table-column prop="method" label="方法名称" width="230" />
        <el-table-column prop="resultType" label="结果类型" width="110" />
        <el-table-column prop="status" label="状态" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === '已发布' ? 'success' : 'warning'">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="desc" label="描述" min-width="240" />
        <el-table-column prop="createdAt" label="创建时间" width="186" />
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="toggleFnStatus(row)">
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

    <!-- 7. 动作类型 (10) -->
    <template v-else-if="section === 'action-types'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>动作类型（{{ actions.length }}）</h2>
          <p>定义面向业务闭环的对象创建、属性变更与函数执行动作，为指挥决策与智能体提供写回能力。</p>
        </div>
        <el-button type="primary" @click="actionDialog = true">+ 新建动作</el-button>
      </div>
      <div class="filter-bar">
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
      </div>
      <el-table :data="filteredActions" border stripe>
        <el-table-column prop="name" label="名称" width="180" />
        <el-table-column prop="enName" label="英文名" width="220" />
        <el-table-column prop="type" label="类型" width="124">
          <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.type }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === '已发布' ? 'success' : 'warning'">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="desc" label="描述" min-width="240" />
        <el-table-column prop="createdAt" label="创建时间" width="186" />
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
          <el-form-item label="描述"><el-input v-model="actionForm.desc" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="actionDialog = false">取消</el-button>
          <el-button type="primary" @click="createAction">确定</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- 8. 状态模型 (5) -->
    <template v-else-if="section === 'state-models'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>状态模型（{{ stateModels.length }}）</h2>
          <p>建模目标轨迹、雷达/通信工作模式、飞机起降与网络活动等随时间演化的动态时序状态。</p>
        </div>
        <el-button type="primary" @click="openSmDialog()">+ 新建状态模型</el-button>
      </div>
      <div class="filter-bar">
        <el-select v-model="smTypeFilter" style="width: 190px">
          <el-option label="全部类型" value="全部" />
          <el-option label="目标轨迹" value="目标轨迹" />
          <el-option label="雷达工作状态" value="雷达工作状态" />
          <el-option label="通信工作状态" value="通信工作状态" />
          <el-option label="时间相关的状态" value="时间相关的状态" />
        </el-select>
      </div>
      <el-table :data="filteredStateModels" border stripe>
        <el-table-column prop="name" label="名称" width="180" />
        <el-table-column prop="type" label="类型" width="172">
          <template #default="{ row }"><el-tag size="small">{{ row.type }}</el-tag></template>
        </el-table-column>
        <el-table-column label="属性字段数" width="124">
          <template #default="{ row }">{{ row.attributes?.length || 0 }} 项</template>
        </el-table-column>
        <el-table-column prop="desc" label="描述" min-width="280" />
        <el-table-column label="操作" width="132" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openSmDialog(row)">编辑属性表</el-button>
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
          <strong style="font-size: 14px">状态属性表（{{ smForm.attributes.length }} 项）</strong>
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
