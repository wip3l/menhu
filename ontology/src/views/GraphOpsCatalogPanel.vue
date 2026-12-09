<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ensureEChartsMinFontTheme } from '../../../src/shared/echarts-min-font.js'

const ECHARTS_THEME = ensureEChartsMinFontTheme(echarts)
import { ElMessage } from 'element-plus'
import {
  getSharedCatalogs,
  getSharedGraphProjects,
  getSharedUdfScripts,
  saveSharedCatalogs,
  saveSharedGraphProjects,
  saveSharedUdfScripts,
} from '../../../src/shared/ew-ontology-store.js'

const props = defineProps({
  section: { type: String, required: true },
})
const emit = defineEmits(['updated'])

// ==================== 1. 图谱分析 ====================
const graphProjects = ref(getSharedGraphProjects())
const gpFolder = ref('全部')
const gpKeyword = ref('')
const gpDialog = ref(false)
const gpForm = ref({ name: '', folder: '默认', desc: '' })
const activeGraphProject = ref(graphProjects.value[0] || null)
const graphChartRef = ref(null)
let graphChart = null

const gpFolders = computed(() => ['全部', ...new Set(graphProjects.value.map((g) => g.folder))])
const filteredGraphs = computed(() =>
  graphProjects.value.filter((g) => {
    const matchF = gpFolder.value === '全部' || g.folder === gpFolder.value
    const kw = gpKeyword.value.trim().toLowerCase()
    return matchF && (!kw || g.name.toLowerCase().includes(kw) || g.desc.toLowerCase().includes(kw))
  })
)

function createGraphProject() {
  if (!gpForm.value.name.trim()) {
    ElMessage.warning('请输入图谱分析名称')
    return
  }
  const item = {
    id: `gp-${Date.now()}`,
    ...gpForm.value,
    creator: 'superadmin',
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    nodes: 18,
    edges: 26,
  }
  graphProjects.value = [item, ...graphProjects.value]
  saveSharedGraphProjects(graphProjects.value)
  activeGraphProject.value = item
  emit('updated')
  gpDialog.value = false
  gpForm.value = { name: '', folder: '默认', desc: '' }
  ElMessage.success('已新建图谱分析项目')
}

function renderGraphPreview() {
  if (props.section !== 'graph-analysis-list' || !graphChartRef.value) return
  graphChart?.dispose()
  graphChart = echarts.init(graphChartRef.value, ECHARTS_THEME)
  graphChart.setOption({
    tooltip: {},
    legend: { top: 6, textStyle: { color: '#9ec5ea', fontSize: 14 } },
    series: [
      {
        type: 'graph',
        layout: 'force',
        roam: true,
        draggable: true,
        label: { show: true, position: 'right', color: '#e6f2ff', fontSize: 14 },
        edgeLabel: { show: true, formatter: '{c}', color: '#7fa8cf', fontSize: 14 },
        force: { repulsion: 260, edgeLength: 105 },
        categories: [{ name: '电子目标' }, { name: '装备与雷达' }, { name: '机场与区域' }, { name: '通信网' }],
        data: [
          { name: 'F-16V #001', category: 0, symbolSize: 38, itemStyle: { color: '#ff5c72' } },
          { name: '20F-ECM #003', category: 0, symbolSize: 34, itemStyle: { color: '#ff8a3d' } },
          { name: 'G550 预警机', category: 0, symbolSize: 34, itemStyle: { color: '#f5b841' } },
          { name: 'AN/APG-83 雷达', category: 1, symbolSize: 28, itemStyle: { color: '#64b8ff' } },
          { name: 'MIDS-JTRS 数据链', category: 1, symbolSize: 26, itemStyle: { color: '#64b8ff' } },
          { name: '本格里尔空军基地', category: 2, symbolSize: 32, itemStyle: { color: '#2bd4a7' } },
          { name: '联合演练区域1', category: 2, symbolSize: 32, itemStyle: { color: '#2bd4a7' } },
          { name: '摩洛哥Link-16主网', category: 3, symbolSize: 30, itemStyle: { color: '#a78bfa' } },
        ],
        links: [
          { source: 'F-16V #001', target: 'AN/APG-83 雷达', value: '搭载' },
          { source: 'F-16V #001', target: 'MIDS-JTRS 数据链', value: '搭载' },
          { source: 'F-16V #001', target: '本格里尔空军基地', value: '起降于' },
          { source: 'F-16V #001', target: '联合演练区域1', value: '触发围栏' },
          { source: '20F-ECM #003', target: '联合演练区域1', value: '电子干扰' },
          { source: 'G550 预警机', target: '摩洛哥Link-16主网', value: '主控组网' },
          { source: 'MIDS-JTRS 数据链', target: '摩洛哥Link-16主网', value: '通联' },
          { source: 'G550 预警机', target: 'F-16V #001', value: '协同引导' },
        ],
        lineStyle: { color: '#4576a8', width: 1.6, curveness: 0.14 },
      },
    ],
  })
}

watch(
  () => [props.section, activeGraphProject.value?.id],
  async () => {
    await nextTick()
    renderGraphPreview()
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  graphChart?.dispose()
})

// ==================== 2. 代码仓库 (UDF) ====================
const udfScripts = ref(getSharedUdfScripts())
const udfFolder = ref('全部')
const udfDialog = ref(false)
const udfForm = ref({ name: '', enName: '', folder: '默认', type: 'Python', method: '', resultType: 'dict', desc: '' })

const udfFolders = computed(() => ['全部', ...new Set(udfScripts.value.map((u) => u.folder))])
const filteredUdfs = computed(() => udfScripts.value.filter((u) => udfFolder.value === '全部' || u.folder === udfFolder.value))

function createUdf() {
  if (!udfForm.value.name.trim() || !udfForm.value.enName.trim()) {
    ElMessage.warning('请填写 UDF 名称与英文名')
    return
  }
  udfScripts.value = [
    {
      ...udfForm.value,
      id: `udf-${Date.now()}`,
      method: udfForm.value.method || udfForm.value.enName,
      status: '待发布',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    },
    ...udfScripts.value,
  ]
  saveSharedUdfScripts(udfScripts.value)
  emit('updated')
  udfDialog.value = false
  udfForm.value = { name: '', enName: '', folder: '默认', type: 'Python', method: '', resultType: 'dict', desc: '' }
  ElMessage.success('已创建 UDF 算子')
}

function toggleUdfStatus(row) {
  row.status = row.status === '已发布' ? '待发布' : '已发布'
  saveSharedUdfScripts(udfScripts.value)
  ElMessage.success(`算子「${row.name}」状态已更新为 ${row.status}`)
}

// ==================== 3. 编目管理（三栏布局） ====================
const catalogs = ref(getSharedCatalogs())
const systemModules = Object.keys(catalogs.value)
const activeSystemModule = ref(systemModules[0])
const catDialog = ref(false)
const catForm = ref({ name: '', desc: '', sort: 10 })

const currentCatalogRows = computed(() => catalogs.value[activeSystemModule.value] || [])

function addCatalogItem() {
  if (!catForm.value.name.trim()) {
    ElMessage.warning('请输入编目目录名称')
    return
  }
  const next = JSON.parse(JSON.stringify(catalogs.value))
  next[activeSystemModule.value] = [
    ...(next[activeSystemModule.value] || []),
    {
      id: `cat-${Date.now()}`,
      name: catForm.value.name.trim(),
      desc: catForm.value.desc.trim() || '自定义业务目录',
      sort: Number(catForm.value.sort) || 10,
      creator: 'superadmin',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      count: 0,
    },
  ]
  catalogs.value = next
  saveSharedCatalogs(next)
  catDialog.value = false
  catForm.value = { name: '', desc: '', sort: 10 }
  ElMessage.success('编目目录已添加')
}

function removeCatalogItem(row) {
  const next = JSON.parse(JSON.stringify(catalogs.value))
  next[activeSystemModule.value] = (next[activeSystemModule.value] || []).filter((c) => c.id !== row.id)
  catalogs.value = next
  saveSharedCatalogs(next)
  ElMessage.success('已删除编目目录')
}
</script>

<template>
  <div>
    <!-- 1. 图谱分析 -->
    <template v-if="section === 'graph-analysis-list'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>知识构建 · 图谱分析（{{ graphProjects.length }}）</h2>
          <p>按专题目录组织多实体关系探索画布，支持拖拽缩放与实体溯源。</p>
        </div>
        <el-button type="primary" @click="gpDialog = true">+ 新建图谱分析</el-button>
      </div>
      <div class="split-layout">
        <div class="tree-pane">
          <div style="font-size: 14px; color: var(--text-muted); margin-bottom: 8px">图谱文件夹</div>
          <div v-for="f in gpFolders" :key="f" class="tree-node" :class="{ active: gpFolder === f }" @click="gpFolder = f">
            <span>📁 {{ f }}</span>
          </div>
          <div style="border-top: 1px solid var(--border-light); margin: 12px 0; padding-top: 10px; font-size: 14px; color: var(--text-muted)">
            图谱项目列表
          </div>
          <div
            v-for="g in filteredGraphs"
            :key="g.id"
            class="tree-node"
            :class="{ active: activeGraphProject?.id === g.id }"
            @click="activeGraphProject = g"
          >
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ g.name }}</span>
          </div>
        </div>
        <div class="content-pane">
          <div class="info-card" style="margin-bottom: 12px">
            <div class="card-top">
              <div class="card-title">{{ activeGraphProject?.name || '电子对抗知识图谱预览' }}</div>
              <span style="font-size: 14px; color: var(--primary)">
                节点 {{ activeGraphProject?.nodes || 0 }} · 关系边 {{ activeGraphProject?.edges || 0 }}
              </span>
            </div>
            <p class="card-desc" style="margin-bottom: 0">{{ activeGraphProject?.desc }}</p>
          </div>
          <div style="background: #071222; border: 1px solid var(--border-default); border-radius: 8px; padding: 10px">
            <div ref="graphChartRef" style="width: 100%; height: 430px"></div>
          </div>
        </div>
      </div>

      <el-dialog v-model="gpDialog" title="新建图谱分析" width="460px">
        <el-form label-width="80px">
          <el-form-item label="名称" required><el-input v-model="gpForm.name" /></el-form-item>
          <el-form-item label="目录"><el-input v-model="gpForm.folder" /></el-form-item>
          <el-form-item label="描述"><el-input v-model="gpForm.desc" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="gpDialog = false">取消</el-button>
          <el-button type="primary" @click="createGraphProject">确定</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- 2. 代码仓库 (UDF) -->
    <template v-else-if="section === 'script-list'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>智能算子 · 代码仓库（{{ udfScripts.length }}）</h2>
          <p>管理轨迹聚类、脉冲分选、围栏判定与机场打分等自定义 UDF 算子脚本。</p>
        </div>
        <el-button type="primary" @click="udfDialog = true">+ 创建 UDF</el-button>
      </div>
      <div class="split-layout">
        <div class="tree-pane">
          <div v-for="f in udfFolders" :key="f" class="tree-node" :class="{ active: udfFolder === f }" @click="udfFolder = f">
            <span>📁 {{ f }}</span>
          </div>
        </div>
        <div class="content-pane">
          <el-table :data="filteredUdfs" border stripe>
            <el-table-column prop="name" label="名称" width="190" />
            <el-table-column prop="type" label="类型" width="108">
              <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.type }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="method" label="方法名称" width="196" />
            <el-table-column prop="resultType" label="结果类型" width="110" />
            <el-table-column prop="status" label="状态" width="110">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === '已发布' ? 'success' : 'warning'">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="desc" label="描述" min-width="200" />
            <el-table-column label="操作" width="110" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="toggleUdfStatus(row)">
                  {{ row.status === '已发布' ? '下架' : '发布' }}
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <el-dialog v-model="udfDialog" title="创建 UDF 算子" width="480px">
        <el-form label-width="85px">
          <el-form-item label="名称" required><el-input v-model="udfForm.name" /></el-form-item>
          <el-form-item label="英文名" required><el-input v-model="udfForm.enName" placeholder="如 udf_radar_match" /></el-form-item>
          <el-form-item label="运行语言">
            <el-select v-model="udfForm.type" style="width: 100%">
              <el-option label="Python" value="Python" />
              <el-option label="Java" value="Java" />
              <el-option label="SQL" value="SQL" />
            </el-select>
          </el-form-item>
          <el-form-item label="返回类型"><el-input v-model="udfForm.resultType" /></el-form-item>
          <el-form-item label="描述"><el-input v-model="udfForm.desc" type="textarea" :rows="2" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="udfDialog = false">取消</el-button>
          <el-button type="primary" @click="createUdf">创建</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- 3. 编目管理（三栏布局） -->
    <template v-else-if="section === 'catalog-management'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>设置 · 编目管理</h2>
          <p>三栏式统一管理数据库、数据管道、调度策略、文件管理、图谱分析与代码仓库的目录结构与排序。</p>
        </div>
        <el-button type="primary" @click="catDialog = true">+ 添加目录</el-button>
      </div>
      <div class="split-layout">
        <div class="tree-pane" style="width: 185px">
          <div style="font-size: 14px; color: var(--text-muted); margin-bottom: 8px">系统目录（6）</div>
          <div
            v-for="mod in systemModules"
            :key="mod"
            class="tree-node"
            :class="{ active: activeSystemModule === mod }"
            @click="activeSystemModule = mod"
          >
            <span>{{ mod }}</span>
            <span class="ont-nav-count">{{ (catalogs[mod] || []).length }}</span>
          </div>
        </div>
        <div class="tree-pane" style="width: 195px">
          <div style="font-size: 14px; color: var(--text-muted); margin-bottom: 8px">{{ activeSystemModule }} · 目录树</div>
          <div v-for="c in currentCatalogRows" :key="c.id" class="tree-node active">
            <span>📁 {{ c.name }}</span>
            <span class="ont-nav-count">{{ c.count }}</span>
          </div>
        </div>
        <div class="content-pane">
          <el-table :data="currentCatalogRows" border stripe>
            <el-table-column prop="name" label="名称" width="140" />
            <el-table-column prop="desc" label="描述" min-width="200" />
            <el-table-column prop="sort" label="排序" width="84" />
            <el-table-column prop="creator" label="创建人" width="106" />
            <el-table-column prop="createdAt" label="创建时间" width="186" />
            <el-table-column label="操作" width="96" fixed="right">
              <template #default="{ row }">
                <el-button link type="danger" size="small" @click="removeCatalogItem(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <el-dialog v-model="catDialog" :title="`添加目录 · ${activeSystemModule}`" width="440px">
        <el-form label-width="80px">
          <el-form-item label="名称" required><el-input v-model="catForm.name" /></el-form-item>
          <el-form-item label="排序"><el-input-number v-model="catForm.sort" :min="1" :max="999" /></el-form-item>
          <el-form-item label="描述"><el-input v-model="catForm.desc" type="textarea" :rows="2" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="catDialog = false">取消</el-button>
          <el-button type="primary" @click="addCatalogItem">添加</el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>
