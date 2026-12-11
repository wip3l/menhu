<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getSharedMappings,
  ONTOLOGY_LINEAGE_DATA,
  saveSharedMappings,
  saveSharedOntologies,
} from '../../../src/shared/ew-ontology-store.js'

const props = defineProps({
  section: { type: String, required: true },
  ontologies: { type: Array, required: true },
  activeOntologyId: { type: String, required: true },
})
const emit = defineEmits(['updated', 'open-ontology'])

// 1. 本体建模
const statusFilter = ref('全部')
const createVisible = ref(false)
const fuseVisible = ref(false)
const createForm = ref({ name: '', description: '' })
const fuseForm = ref({ name: '', primaryId: '', secondaryId: '', description: '' })

const filteredOntologies = computed(() =>
  props.ontologies.filter(
    (o) =>
      statusFilter.value === '全部' ||
      (statusFilter.value === '已物化' && o.status === 'materialized') ||
      (statusFilter.value === '待物化' && o.status !== 'materialized')
  )
)

function createOntology() {
  if (!createForm.value.name.trim()) {
    ElMessage.warning('请输入本体名称')
    return
  }
  const next = [
    {
      id: `ont-${Date.now()}`,
      name: createForm.value.name.trim(),
      status: 'pending',
      statusLabel: '待物化',
      creator: 'superadmin',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      description: createForm.value.description.trim() || '新建领域知识本体。',
      stats: JSON.parse(JSON.stringify(props.ontologies[0].stats)),
    },
    ...props.ontologies,
  ]
  saveSharedOntologies(next)
  emit('updated')
  createVisible.value = false
  createForm.value = { name: '', description: '' }
  ElMessage.success('新建本体成功')
}

function fuseOntology() {
  if (!fuseForm.value.name.trim() || !fuseForm.value.primaryId || !fuseForm.value.secondaryId) {
    ElMessage.warning('请填写融合名称并选择主本体与副本体')
    return
  }
  const p = props.ontologies.find((o) => o.id === fuseForm.value.primaryId)
  const s = props.ontologies.find((o) => o.id === fuseForm.value.secondaryId)
  const next = [
    {
      id: `ont-fused-${Date.now()}`,
      name: fuseForm.value.name.trim(),
      status: 'materialized',
      statusLabel: '已物化',
      creator: 'superadmin',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      description: fuseForm.value.description.trim() || `融合主本体「${p?.name}」与副本体「${s?.name}」。`,
      stats: {
        ...JSON.parse(JSON.stringify(p?.stats || props.ontologies[0].stats)),
        entityCount: (p?.stats?.entityCount || 0) + Math.round((s?.stats?.entityCount || 0) * 0.4),
      },
    },
    ...props.ontologies,
  ]
  saveSharedOntologies(next)
  emit('updated')
  fuseVisible.value = false
  fuseForm.value = { name: '', primaryId: '', secondaryId: '', description: '' }
  ElMessage.success('本体融合完成并已生成新本体')
}

function toggleMaterialize(ont) {
  const next = props.ontologies.map((o) =>
    o.id === ont.id
      ? {
          ...o,
          status: o.status === 'materialized' ? 'pending' : 'materialized',
          statusLabel: o.status === 'materialized' ? '待物化' : '已物化',
        }
      : o
  )
  saveSharedOntologies(next)
  emit('updated')
  ElMessage.success(`本体「${ont.name}」物化状态已更新`)
}

function exportOntology(ont) {
  const blob = new Blob([JSON.stringify(ont, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${ont.name}.json`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success(`已导出本体定义 JSON：${ont.name}.json`)
}

function copyOntology(ont) {
  const next = [
    {
      ...JSON.parse(JSON.stringify(ont)),
      id: `ont-copy-${Date.now()}`,
      name: `${ont.name} - 副本`,
      status: 'pending',
      statusLabel: '待物化',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    },
    ...props.ontologies,
  ]
  saveSharedOntologies(next)
  emit('updated')
  ElMessage.success('已复制本体')
}

function deleteOntology(ont) {
  if (props.ontologies.length <= 1) {
    ElMessage.warning('至少保留一个核心本体')
    return
  }
  const next = props.ontologies.filter((o) => o.id !== ont.id)
  saveSharedOntologies(next)
  emit('updated')
  ElMessage.success('已删除本体')
}

// 2. 本体映射
const mappings = ref(getSharedMappings())
const mapKeyword = ref('')
const mapOntFilter = ref('全部')
const mapStatusFilter = ref('全部')
const mapDialog = ref(false)
const mapForm = ref({ name: '', ontologyId: props.activeOntologyId, sourceTables: 'obj_elec_target', targetTypes: '电子目标' })

const filteredMappings = computed(() =>
  mappings.value.filter((m) => {
    const kw = mapKeyword.value.trim().toLowerCase()
    const matchKw = !kw || m.name.toLowerCase().includes(kw) || m.creator.toLowerCase().includes(kw)
    const matchOnt = mapOntFilter.value === '全部' || m.ontologyId === mapOntFilter.value
    const matchStatus = mapStatusFilter.value === '全部' || m.status === mapStatusFilter.value
    return matchKw && matchOnt && matchStatus
  })
)

function createMapping() {
  if (!mapForm.value.name.trim()) {
    ElMessage.warning('请输入映射任务名称')
    return
  }
  const ont = props.ontologies.find((o) => o.id === mapForm.value.ontologyId) || props.ontologies[0]
  mappings.value = [
    {
      id: `map-${Date.now()}`,
      name: mapForm.value.name.trim(),
      ontologyId: ont.id,
      ontologyName: ont.name,
      status: '待调度',
      sourceTables: mapForm.value.sourceTables.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      targetTypes: mapForm.value.targetTypes.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      creator: 'superadmin',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    },
    ...mappings.value,
  ]
  saveSharedMappings(mappings.value)
  emit('updated')
  mapDialog.value = false
  mapForm.value = { name: '', ontologyId: props.activeOntologyId, sourceTables: 'obj_elec_target', targetTypes: '电子目标' }
  ElMessage.success('本体映射任务创建成功')
}

function toggleMappingStatus(m) {
  m.status = m.status === '调度中' ? '待调度' : '调度中'
  saveSharedMappings(mappings.value)
  ElMessage.success(`映射「${m.name}」已切换为 ${m.status}`)
}

function removeMapping(m) {
  mappings.value = mappings.value.filter((x) => x.id !== m.id)
  saveSharedMappings(mappings.value)
  emit('updated')
  ElMessage.success('已删除映射任务')
}

// 3. 本体血缘（动态有向流向血缘画布）
const lineageSearch = ref('')
const selectedLineageOntId = ref(props.activeOntologyId || props.ontologies[0]?.id)
const lineageAnimate = ref(true)
const lineageShowFields = ref(true)
const lineageFullscreen = ref(false)
const hoveredNodeId = ref('')

const lineageList = computed(() => {
  const kw = lineageSearch.value.trim().toLowerCase()
  return props.ontologies.filter((o) => !kw || o.name.toLowerCase().includes(kw))
})

const lineageGraph = computed(() => {
  return ONTOLOGY_LINEAGE_DATA[selectedLineageOntId.value] || ONTOLOGY_LINEAGE_DATA['ont-ew-v31']
})

const nodeHeight = computed(() => (lineageShowFields.value ? 124 : 48))
const rowGap = computed(() => (lineageShowFields.value ? 16 : 18))

const sourcePositions = computed(() =>
  lineageGraph.value.sources.map((s, idx) => ({
    ...s,
    x: 34,
    y: 28 + idx * (nodeHeight.value + rowGap.value),
    w: 255,
    h: nodeHeight.value,
  }))
)

const targetPositions = computed(() =>
  lineageGraph.value.targets.map((t, idx) => ({
    ...t,
    x: 590,
    y: 44 + idx * (nodeHeight.value + rowGap.value + 16),
    w: 270,
    h: nodeHeight.value,
  }))
)

const svgHeight = computed(() => {
  const leftH = sourcePositions.value.length * (nodeHeight.value + rowGap.value) + 60
  const rightH = targetPositions.value.length * (nodeHeight.value + rowGap.value + 16) + 80
  return Math.max(540, leftH, rightH)
})

const lineagePaths = computed(() =>
  lineageGraph.value.edges
    .map((e, idx) => {
      const s = sourcePositions.value.find((n) => n.id === e.from)
      const t = targetPositions.value.find((n) => n.id === e.to)
      if (!s || !t) return null
      const x1 = s.x + s.w
      const y1 = s.y + s.h / 2
      const x2 = t.x
      const y2 = t.y + t.h / 2
      const cx = (x1 + x2) / 2
      const highlighted = !hoveredNodeId.value || hoveredNodeId.value === s.id || hoveredNodeId.value === t.id
      return {
        id: `edge-${idx}`,
        d: `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`,
        midX: cx,
        midY: (y1 + y2) / 2 - 6,
        mapping: e.mapping,
        highlighted,
      }
    })
    .filter(Boolean)
)
</script>

<template>
  <div>
    <!-- 1. 本体建模 -->
    <template v-if="section === 'identity-management'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>本体建模（{{ ontologies.length }}）</h2>
          <p>支持新建领域本体、多本体融合、导入导出与图谱物化/去物化全生命周期管理。</p>
        </div>
        <div style="display: flex; gap: 8px">
          <el-button @click="fuseVisible = true">本体融合</el-button>
          <el-button @click="ElMessage.success('已触发本地本体 JSON/TTL 导入校验')">导入</el-button>
          <el-button type="primary" @click="createVisible = true">+ 新建本体</el-button>
        </div>
      </div>

      <div class="filter-bar">
        <el-select v-model="statusFilter" style="width: 150px">
          <el-option label="全部物化状态" value="全部" />
          <el-option label="已物化" value="已物化" />
          <el-option label="待物化" value="待物化" />
        </el-select>
      </div>

      <div class="card-grid">
        <div
          v-for="ont in filteredOntologies"
          :key="ont.id"
          class="info-card"
          :style="ont.id === activeOntologyId ? 'border-color: rgba(100, 184, 255, 0.55); box-shadow: inset 0 0 0 1px rgba(100, 184, 255, 0.16);' : ''"
        >
          <div class="card-top">
            <div class="card-title">{{ ont.name }}</div>
            <div style="display: flex; gap: 6px; flex-shrink: 0">
              <el-tag v-if="ont.id === activeOntologyId" size="small" type="primary" effect="plain" disable-transitions>当前激活</el-tag>
              <el-tag size="small" :type="ont.status === 'materialized' ? 'success' : 'warning'" effect="plain" disable-transitions>
                {{ ont.statusLabel }}
              </el-tag>
            </div>
          </div>
          <p class="card-desc">{{ ont.description }}</p>
          <div style="display: flex; gap: 16px; font-size: 14px; color: var(--primary); margin-bottom: 10px">
            <span>对象类型：<strong>{{ ont.stats.objectTypesTotal }}</strong></span>
            <span>关系类型：<strong>{{ ont.stats.relationTypesTotal }}</strong></span>
            <span>实体数：<strong>{{ ont.stats.entityCount }}</strong></span>
          </div>
          <div class="card-meta" style="justify-content: space-between; align-items: center">
            <span>{{ ont.creator }} · {{ ont.createdAt.slice(0, 10) }}</span>
            <div style="display: flex; gap: 6px; flex-wrap: wrap">
              <el-button link type="primary" size="small" @click="emit('open-ontology', ont.id)">本体管理</el-button>
              <el-button link type="warning" size="small" @click="toggleMaterialize(ont)">
                {{ ont.status === 'materialized' ? '去物化' : '物化' }}
              </el-button>
              <el-button link type="info" size="small" @click="exportOntology(ont)">导出</el-button>
              <el-button link type="info" size="small" @click="copyOntology(ont)">复制</el-button>
              <el-button link type="danger" size="small" @click="deleteOntology(ont)">删除</el-button>
            </div>
          </div>
        </div>
      </div>

      <el-dialog v-model="createVisible" title="新建本体" width="460px">
        <el-form label-width="80px">
          <el-form-item label="名称" required><el-input v-model="createForm.name" /></el-form-item>
          <el-form-item label="描述"><el-input v-model="createForm.description" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="createVisible = false">取消</el-button>
          <el-button type="primary" @click="createOntology">确定</el-button>
        </template>
      </el-dialog>

      <el-dialog v-model="fuseVisible" title="本体融合" width="480px">
        <el-form label-width="80px">
          <el-form-item label="名称" required><el-input v-model="fuseForm.name" placeholder="融合后新本体名称" /></el-form-item>
          <el-form-item label="主本体" required>
            <el-select v-model="fuseForm.primaryId" style="width: 100%">
              <el-option v-for="o in ontologies" :key="o.id" :label="o.name" :value="o.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="副本体" required>
            <el-select v-model="fuseForm.secondaryId" style="width: 100%">
              <el-option v-for="o in ontologies" :key="o.id" :label="o.name" :value="o.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="描述"><el-input v-model="fuseForm.description" type="textarea" :rows="2" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="fuseVisible = false">取消</el-button>
          <el-button type="primary" @click="fuseOntology">开始融合</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- 2. 本体映射 -->
    <template v-else-if="section === 'identity-mapping'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>本体映射（{{ mappings.length }}）</h2>
          <p>配置源数据库表字段到本体对象类型与三元组关系的映射调度任务。</p>
        </div>
        <el-button type="primary" @click="mapDialog = true">+ 新建映射</el-button>
      </div>

      <div class="filter-bar">
        <el-input v-model="mapKeyword" placeholder="搜索映射名称或创建人" clearable style="width: 240px" />
        <el-select v-model="mapOntFilter" style="width: 240px">
          <el-option label="全部本体" value="全部" />
          <el-option v-for="o in ontologies" :key="o.id" :label="o.name" :value="o.id" />
        </el-select>
        <el-select v-model="mapStatusFilter" style="width: 130px">
          <el-option label="全部状态" value="全部" />
          <el-option label="调度中" value="调度中" />
          <el-option label="待调度" value="待调度" />
        </el-select>
      </div>

      <div class="card-grid">
        <div v-for="m in filteredMappings" :key="m.id" class="info-card">
          <div class="card-top">
            <div class="card-title">{{ m.name }}</div>
            <el-tag size="small" :type="m.status === '调度中' ? 'success' : 'info'">{{ m.status }}</el-tag>
          </div>
          <div style="font-size: 14px; color: var(--text-secondary); margin-bottom: 6px">所属本体：{{ m.ontologyName }}</div>
          <div style="font-size: 14px; margin-bottom: 4px">
            <span style="color: var(--text-muted)">源数据表：</span>
            <el-tag v-for="tb in m.sourceTables" :key="tb" size="small" effect="plain" style="margin: 2px 4px 2px 0">{{ tb }}</el-tag>
          </div>
          <div style="font-size: 14px; margin-bottom: 10px">
            <span style="color: var(--text-muted)">目标对象：</span>
            <el-tag v-for="tp in m.targetTypes" :key="tp" size="small" type="success" effect="plain" style="margin: 2px 4px 2px 0">{{ tp }}</el-tag>
          </div>
          <div class="card-meta" style="justify-content: space-between; align-items: center">
            <span>{{ m.creator }} · {{ m.createdAt.slice(0, 10) }}</span>
            <div>
              <el-button link type="primary" size="small" @click="toggleMappingStatus(m)">
                {{ m.status === '调度中' ? '暂停调度' : '启动调度' }}
              </el-button>
              <el-button link type="danger" size="small" @click="removeMapping(m)">删除</el-button>
            </div>
          </div>
        </div>
      </div>

      <el-dialog v-model="mapDialog" title="新建本体映射" width="480px">
        <el-form label-width="90px">
          <el-form-item label="任务名称" required><el-input v-model="mapForm.name" /></el-form-item>
          <el-form-item label="目标本体">
            <el-select v-model="mapForm.ontologyId" style="width: 100%">
              <el-option v-for="o in ontologies" :key="o.id" :label="o.name" :value="o.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="源数据表"><el-input v-model="mapForm.sourceTables" placeholder="逗号分隔，如 comm_net, obj_comm" /></el-form-item>
          <el-form-item label="目标对象"><el-input v-model="mapForm.targetTypes" placeholder="逗号分隔，如 通信网, 电子目标" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="mapDialog = false">取消</el-button>
          <el-button type="primary" @click="createMapping">创建</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- 3. 本体血缘 -->
    <template v-else-if="section === 'identity-lineage'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>本体血缘</h2>
          <p>动态可视化展示从底层数据库表到目标本体对象类型的全链路流向与字段血缘关系。</p>
        </div>
        <div style="display: flex; gap: 14px; align-items: center">
          <el-switch v-model="lineageAnimate" active-text="动画" />
          <el-switch v-model="lineageShowFields" active-text="字段" />
          <el-button size="small" @click="lineageFullscreen = !lineageFullscreen">
            {{ lineageFullscreen ? '退出全屏' : '全屏画布' }}
          </el-button>
        </div>
      </div>

      <div class="split-layout" :style="lineageFullscreen ? 'position:fixed;inset:0;z-index:1200;background:#030912;padding:18px;' : ''">
        <div v-if="!lineageFullscreen" class="tree-pane" style="width: 245px">
          <el-input v-model="lineageSearch" size="small" placeholder="搜索本体..." clearable style="margin-bottom: 10px" />
          <div
            v-for="ont in lineageList"
            :key="ont.id"
            class="tree-node"
            :class="{ active: selectedLineageOntId === ont.id }"
            @click="selectedLineageOntId = ont.id"
          >
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ ont.name }}</span>
          </div>
        </div>

        <div
          class="content-pane"
          style="background: #071222; border: 1px solid var(--border-default); border-radius: 8px; overflow: auto; position: relative"
        >
          <div v-if="lineageFullscreen" style="position: sticky; top: 10px; right: 12px; display: flex; justify-content: flex-end; gap: 12px; padding: 10px 14px; z-index: 2">
            <el-switch v-model="lineageAnimate" active-text="动画" />
            <el-switch v-model="lineageShowFields" active-text="字段" />
            <el-button size="small" type="primary" @click="lineageFullscreen = false">退出全屏</el-button>
          </div>
          <svg :width="900" :height="svgHeight" style="display: block; margin: 0 auto">
            <defs>
              <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64b8ff" />
              </marker>
            </defs>

            <!-- Edges -->
            <g v-for="edge in lineagePaths" :key="edge.id">
              <path
                :d="edge.d"
                fill="none"
                :stroke="edge.highlighted ? '#64b8ff' : '#253c59'"
                :stroke-width="edge.highlighted ? 2.1 : 1.2"
                :class="{ 'lineage-edge-animated': lineageAnimate && edge.highlighted }"
                marker-end="url(#arrow-blue)"
              />
            </g>

            <!-- Source DB Nodes -->
            <g
              v-for="s in sourcePositions"
              :key="s.id"
              style="cursor: pointer"
              @mouseenter="hoveredNodeId = s.id"
              @mouseleave="hoveredNodeId = ''"
            >
              <rect :x="s.x" :y="s.y" :width="s.w" :height="s.h" rx="7" fill="#102136" :stroke="hoveredNodeId === s.id ? '#64b8ff' : '#28476b'" stroke-width="1.4" />
              <rect :x="s.x" :y="s.y" :width="s.w" height="32" rx="7" fill="#16304f" />
              <text :x="s.x + 12" :y="s.y + 21" fill="#eaf4ff" font-size="14" font-weight="700">{{ s.name }}</text>
              <template v-if="lineageShowFields">
                <text
                  v-for="(f, fi) in s.fields"
                  :key="f"
                  :x="s.x + 14"
                  :y="s.y + 50 + fi * 19"
                  fill="#94b3d1"
                  font-size="14"
                >
                  • {{ f }}
                </text>
              </template>
            </g>

            <!-- Target Ontology Object Nodes -->
            <g
              v-for="t in targetPositions"
              :key="t.id"
              style="cursor: pointer"
              @mouseenter="hoveredNodeId = t.id"
              @mouseleave="hoveredNodeId = ''"
            >
              <rect :x="t.x" :y="t.y" :width="t.w" :height="t.h" rx="7" fill="#0f2536" :stroke="hoveredNodeId === t.id ? '#2bd4a7' : '#20635a'" stroke-width="1.5" />
              <rect :x="t.x" :y="t.y" :width="t.w" height="32" rx="7" fill="#123845" />
              <text :x="t.x + 12" :y="t.y + 21" fill="#b8f7e6" font-size="14" font-weight="700">{{ t.name }}</text>
              <template v-if="lineageShowFields">
                <text
                  v-for="(f, fi) in t.fields"
                  :key="f"
                  :x="t.x + 14"
                  :y="t.y + 50 + fi * 19"
                  fill="#9fd6cf"
                  font-size="14"
                >
                  → {{ f }}
                </text>
              </template>
            </g>
          </svg>
        </div>
      </div>
    </template>
  </div>
</template>
