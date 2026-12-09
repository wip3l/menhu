<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getSharedMcpList,
  getSharedSkills,
  getSharedWorkflows,
  saveSharedMcpList,
  saveSharedSkills,
  saveSharedWorkflows,
} from '../../../src/shared/ew-ontology-store.js'

defineProps({
  section: { type: String, required: true },
})
const emit = defineEmits(['updated'])

// 1. MCP 接口
const mcpList = ref(getSharedMcpList())
const mcpScopeTab = ref('MCP管理')
const mcpKeyword = ref('')
const mcpTypeFilter = ref('全部')
const mcpDialog = ref(false)
const mcpForm = ref({ name: '', scope: 'MCP管理', type: 'MCP', endpoint: '', desc: '' })

const filteredMcp = computed(() =>
  mcpList.value.filter((m) => {
    const matchScope = m.scope === mcpScopeTab.value
    const matchType = mcpTypeFilter.value === '全部' || m.type === mcpTypeFilter.value
    const kw = mcpKeyword.value.trim().toLowerCase()
    const matchKw = !kw || m.name.toLowerCase().includes(kw) || m.desc.toLowerCase().includes(kw) || m.creator.toLowerCase().includes(kw)
    return matchScope && matchType && matchKw
  })
)

function createMcp() {
  if (!mcpForm.value.name.trim()) {
    ElMessage.warning('请填写 MCP 接口名称')
    return
  }
  mcpList.value = [
    {
      id: `mcp-${Date.now()}`,
      ...mcpForm.value,
      endpoint: mcpForm.value.endpoint || `mcp://ew-ontology/${Date.now()}`,
      status: '已发布',
      health: '在线',
      creator: 'superadmin',
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    },
    ...mcpList.value,
  ]
  saveSharedMcpList(mcpList.value)
  emit('updated')
  mcpForm.value = { name: '', scope: mcpScopeTab.value, type: 'MCP', endpoint: '', desc: '' }
  mcpDialog.value = false
  ElMessage.success('MCP 接口已创建并注册')
}

function testMcpHealth(item) {
  item.health = '在线'
  saveSharedMcpList(mcpList.value)
  ElMessage.success(`接口「${item.name}」连通性检测通过（延迟 24ms）`)
}

// 2. 工作流编排
const workflows = ref(getSharedWorkflows())
const wfKeyword = ref('')
const wfStatus = ref('全部')
const wfDialog = ref(false)
const wfForm = ref({ name: '', desc: '', stepsText: '围栏越界触发, 电磁指纹识别, 综合威胁评分, 生成处置方案' })

const filteredWorkflows = computed(() =>
  workflows.value.filter((w) => {
    const matchStatus = wfStatus.value === '全部' || w.status === wfStatus.value
    const kw = wfKeyword.value.trim().toLowerCase()
    return matchStatus && (!kw || w.name.toLowerCase().includes(kw) || w.desc.toLowerCase().includes(kw))
  })
)

function createWorkflow() {
  if (!wfForm.value.name.trim()) {
    ElMessage.warning('请输入工作流名称')
    return
  }
  const steps = wfForm.value.stepsText
    .split(/[,，\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
  workflows.value = [
    {
      id: `wf-${Date.now()}`,
      name: wfForm.value.name.trim(),
      status: '已发布',
      nodes: steps.length || 4,
      runs: 0,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      desc: wfForm.value.desc.trim() || '自定义本体智能体编排工作流。',
      steps: steps.length ? steps : ['输入解析', '本体检索', '模型推理', '结果输出'],
    },
    ...workflows.value,
  ]
  saveSharedWorkflows(workflows.value)
  emit('updated')
  wfDialog.value = false
  wfForm.value = { name: '', desc: '', stepsText: '围栏越界触发, 电磁指纹识别, 综合威胁评分, 生成处置方案' }
  ElMessage.success('工作流已发布')
}

function simulateRunWorkflow(wf) {
  wf.runs += 1
  wf.updatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
  saveSharedWorkflows(workflows.value)
  ElMessage.success(`工作流「${wf.name}」试运行成功（共执行 ${wf.steps.length} 个节点，耗时 1.4s）`)
}

// 3. Skills 技能库
const skills = ref(getSharedSkills())
const skillKeyword = ref('')
const skillDialog = ref(false)
const skillForm = ref({ name: '', category: '目标识别', version: 'v1.0', desc: '', promptSummary: '' })

const filteredSkills = computed(() => {
  const kw = skillKeyword.value.trim().toLowerCase()
  if (!kw) return skills.value
  return skills.value.filter(
    (s) => s.name.toLowerCase().includes(kw) || s.desc.toLowerCase().includes(kw) || s.category.toLowerCase().includes(kw)
  )
})

function downloadSkillTemplate() {
  const content = `---
name: ew-custom-skill
description: 电子对抗情报分析自定义技能模板
version: v1.0
---

# 技能执行规范
1. 绑定本体：先确认当前激活的电子对抗领域本体；
2. 工具调用：优先通过 MCP 接口拉取目标航迹与电磁参数；
3. 输出格式：包含结论摘要、量化指标表与可溯源证据。
`
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'SKILL-template.md'
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('已下载 Skills 标准模板（SKILL-template.md）')
}

function createSkill() {
  if (!skillForm.value.name.trim()) {
    ElMessage.warning('请输入技能名称')
    return
  }
  skills.value = [
    {
      id: `sk-${Date.now()}`,
      ...skillForm.value,
      author: 'superadmin',
      updatedAt: new Date().toISOString().slice(0, 10),
    },
    ...skills.value,
  ]
  saveSharedSkills(skills.value)
  emit('updated')
  skillDialog.value = false
  skillForm.value = { name: '', category: '目标识别', version: 'v1.0', desc: '', promptSummary: '' }
  ElMessage.success('新 Skill 已入库并可挂载至领域智能体')
}
</script>

<template>
  <div>
    <!-- MCP 接口管理 -->
    <template v-if="section === 'mcp-interfaces'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>MCP 接口管理（{{ mcpList.length }}）</h2>
          <p>将本体查询、电磁识别、起降分析、主航线匹配与威胁评估封装为标准 Model Context Protocol 工具。</p>
        </div>
        <el-button type="primary" @click="mcpDialog = true">+ 新建 MCP 接口</el-button>
      </div>

      <el-tabs v-model="mcpScopeTab" style="margin-bottom: 10px">
        <el-tab-pane :label="`MCP管理 (${mcpList.filter((m) => m.scope === 'MCP管理').length})`" name="MCP管理" />
        <el-tab-pane :label="`内部MCP (${mcpList.filter((m) => m.scope === '内部MCP').length})`" name="内部MCP" />
      </el-tabs>

      <div class="filter-bar">
        <el-input v-model="mcpKeyword" placeholder="搜索名称 / 描述 / 创建人" clearable style="width: 280px" />
        <el-select v-model="mcpTypeFilter" style="width: 140px">
          <el-option label="全部类型" value="全部" />
          <el-option label="MCP" value="MCP" />
          <el-option label="动作" value="动作" />
          <el-option label="函数" value="函数" />
        </el-select>
      </div>

      <div class="card-grid">
        <div v-for="item in filteredMcp" :key="item.id" class="info-card">
          <div class="card-top">
            <div class="card-title">{{ item.name }}</div>
            <div style="display: flex; gap: 6px">
              <el-tag size="small" effect="plain">{{ item.type }}</el-tag>
              <el-tag size="small" :type="item.health === '在线' ? 'success' : 'danger'">{{ item.health }}</el-tag>
            </div>
          </div>
          <p class="card-desc">{{ item.desc }}</p>
          <div style="font-size: 14px; color: var(--primary); margin-bottom: 8px; word-break: break-all">
            {{ item.endpoint }}
          </div>
          <div class="card-meta" style="justify-content: space-between; align-items: center">
            <span>{{ item.creator }} · {{ item.updatedAt }} · {{ item.status }}</span>
            <el-button link type="primary" size="small" @click="testMcpHealth(item)">连通测试</el-button>
          </div>
        </div>
      </div>

      <el-dialog v-model="mcpDialog" title="新建 MCP 接口" width="500px">
        <el-form label-width="90px">
          <el-form-item label="接口名称" required><el-input v-model="mcpForm.name" /></el-form-item>
          <el-form-item label="分组">
            <el-radio-group v-model="mcpForm.scope">
              <el-radio label="MCP管理">MCP管理</el-radio>
              <el-radio label="内部MCP">内部MCP</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="接口类型">
            <el-select v-model="mcpForm.type" style="width: 100%">
              <el-option label="MCP" value="MCP" />
              <el-option label="动作" value="动作" />
              <el-option label="函数" value="函数" />
            </el-select>
          </el-form-item>
          <el-form-item label="端点地址"><el-input v-model="mcpForm.endpoint" placeholder="mcp://ew-ontology/..." /></el-form-item>
          <el-form-item label="描述"><el-input v-model="mcpForm.desc" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="mcpDialog = false">取消</el-button>
          <el-button type="primary" @click="createMcp">创建</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- 工作流编排 -->
    <template v-else-if="section === 'workflows'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>工作流编排（{{ workflows.length }}）</h2>
          <p>串联本体查询、算法算子、电子围栏触发与 AI 决策助手的自动化多步业务流。</p>
        </div>
        <el-button type="primary" @click="wfDialog = true">+ 新建工作流</el-button>
      </div>

      <div class="filter-bar">
        <el-input v-model="wfKeyword" placeholder="请输入名称 / 描述关键词" clearable style="width: 280px" />
        <el-select v-model="wfStatus" style="width: 140px">
          <el-option label="全部状态" value="全部" />
          <el-option label="已发布" value="已发布" />
          <el-option label="待发布" value="待发布" />
        </el-select>
      </div>

      <div class="card-grid">
        <div v-for="wf in filteredWorkflows" :key="wf.id" class="info-card">
          <div class="card-top">
            <div class="card-title">{{ wf.name }}</div>
            <el-tag size="small" :type="wf.status === '已发布' ? 'success' : 'warning'">{{ wf.status }}</el-tag>
          </div>
          <p class="card-desc">{{ wf.desc }}</p>
          <div class="step-pills">
            <span v-for="(step, idx) in wf.steps" :key="step" class="step-pill">
              {{ idx + 1 }}. {{ step }}
            </span>
          </div>
          <div class="card-meta" style="justify-content: space-between; align-items: center">
            <span>{{ wf.nodes }} 节点 · 累计执行 {{ wf.runs }} 次 · {{ wf.updatedAt }}</span>
            <el-button link type="primary" size="small" @click="simulateRunWorkflow(wf)">试运行</el-button>
          </div>
        </div>
      </div>

      <el-dialog v-model="wfDialog" title="新建工作流编排" width="520px">
        <el-form label-width="90px">
          <el-form-item label="工作流名称" required><el-input v-model="wfForm.name" /></el-form-item>
          <el-form-item label="业务描述"><el-input v-model="wfForm.desc" type="textarea" :rows="2" /></el-form-item>
          <el-form-item label="节点步骤">
            <el-input v-model="wfForm.stepsText" type="textarea" :rows="3" placeholder="用逗号分隔节点名称" />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="wfDialog = false">取消</el-button>
          <el-button type="primary" @click="createWorkflow">保存并发布</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- Skills 技能库 -->
    <template v-else-if="section === 'skills'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>Skills 技能库（{{ skills.length }}）</h2>
          <p>面向电子对抗与情报研判的专业技能包，供智能问答与分析决策智能体动态装配调用。</p>
        </div>
        <div style="display: flex; gap: 8px">
          <el-button @click="downloadSkillTemplate">下载模板</el-button>
          <el-button type="primary" @click="skillDialog = true">+ 新建 Skill</el-button>
        </div>
      </div>

      <div class="filter-bar">
        <el-input v-model="skillKeyword" placeholder="搜索名称、描述或业务分类关键词" clearable style="width: 320px" />
      </div>

      <div class="card-grid">
        <div v-for="sk in filteredSkills" :key="sk.id" class="info-card">
          <div class="card-top">
            <div class="card-title">{{ sk.name }}</div>
            <div style="display: flex; gap: 6px">
              <el-tag size="small">{{ sk.category }}</el-tag>
              <el-tag size="small" type="success">{{ sk.version }}</el-tag>
            </div>
          </div>
          <p class="card-desc">{{ sk.desc }}</p>
          <div style="padding: 8px 10px; border-radius: 6px; background: #0b1626; border: 1px solid var(--border-light); font-size: 14px; color: #a7c5e3; margin-bottom: 10px">
            <strong>执行策略摘要：</strong>{{ sk.promptSummary }}
          </div>
          <div class="card-meta">
            <span>维护人：{{ sk.author }}</span>
            <span>更新：{{ sk.updatedAt }}</span>
          </div>
        </div>
      </div>

      <el-dialog v-model="skillDialog" title="新建 Skill 技能" width="520px">
        <el-form label-width="90px">
          <el-form-item label="技能名称" required><el-input v-model="skillForm.name" /></el-form-item>
          <el-form-item label="业务分类">
            <el-select v-model="skillForm.category" style="width: 100%">
              <el-option label="目标识别" value="目标识别" />
              <el-option label="轨迹挖掘" value="轨迹挖掘" />
              <el-option label="指挥决策" value="指挥决策" />
              <el-option label="图谱问答" value="图谱问答" />
            </el-select>
          </el-form-item>
          <el-form-item label="版本号"><el-input v-model="skillForm.version" /></el-form-item>
          <el-form-item label="技能说明"><el-input v-model="skillForm.desc" type="textarea" :rows="2" /></el-form-item>
          <el-form-item label="执行规则"><el-input v-model="skillForm.promptSummary" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="skillDialog = false">取消</el-button>
          <el-button type="primary" @click="createSkill">保存入库</el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>
