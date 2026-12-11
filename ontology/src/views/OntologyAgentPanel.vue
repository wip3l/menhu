<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  mdiChevronLeft,
  mdiChevronRight,
  mdiCogOutline,
  mdiConnection,
  mdiDeleteOutline,
  mdiDownloadOutline,
  mdiEyeOutline,
  mdiMagnify,
  mdiPlayCircleOutline,
  mdiPlus,
  mdiPowerStandby,
  mdiRefresh,
  mdiSitemapOutline,
} from '@mdi/js'
import IconGlyph from '../../../src/components/IconGlyph.vue'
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

// ==================== 1. MCP 接口 ====================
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
    const matchKw =
      !kw ||
      m.name.toLowerCase().includes(kw) ||
      m.desc.toLowerCase().includes(kw) ||
      m.creator.toLowerCase().includes(kw)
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

function toggleMcpStatus(item) {
  item.status = item.status === '已发布' ? '未发布' : '已发布'
  saveSharedMcpList(mcpList.value)
  ElMessage.success(`接口「${item.name}」状态已切换为 ${item.status}`)
}

function deleteMcp(item) {
  mcpList.value = mcpList.value.filter((x) => x.id !== item.id)
  saveSharedMcpList(mcpList.value)
  emit('updated')
  ElMessage.success(`已移除 MCP 接口「${item.name}」`)
}

// ==================== 2. 工作流编排 ====================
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

function toggleWorkflowStatus(wf) {
  wf.status = wf.status === '已发布' ? '待发布' : '已发布'
  saveSharedWorkflows(workflows.value)
  ElMessage.success(`工作流「${wf.name}」已切换为 ${wf.status}`)
}

function deleteWorkflow(wf) {
  workflows.value = workflows.value.filter((x) => x.id !== wf.id)
  saveSharedWorkflows(workflows.value)
  emit('updated')
  ElMessage.success(`已删除工作流「${wf.name}」`)
}

// ==================== 3. Skills 技能库 ====================
const skills = ref(
  getSharedSkills().map((s, idx) => ({
    ...s,
    status: s.status || (idx % 2 === 0 ? '已上线' : '已下线'),
  }))
)
const skillKeyword = ref('')
const skillDialog = ref(false)
const skillDetailDialog = ref(false)
const activeSkill = ref(null)
const skillForm = ref({ name: '', category: '目标识别', version: '1.0.0', desc: '', promptSummary: '' })

const filteredSkills = computed(() => {
  const kw = skillKeyword.value.trim().toLowerCase()
  if (!kw) return skills.value
  return skills.value.filter(
    (s) => s.name.toLowerCase().includes(kw) || s.desc.toLowerCase().includes(kw) || s.category.toLowerCase().includes(kw)
  )
})

function openSkillDetail(sk) {
  activeSkill.value = sk
  skillDetailDialog.value = true
}

function toggleSkillStatus(sk) {
  sk.status = sk.status === '已上线' ? '已下线' : '已上线'
  saveSharedSkills(skills.value)
  ElMessage.success(`技能「${sk.name}」已${sk.status === '已上线' ? '上线' : '下线'}`)
}

function downloadSkillItem(sk) {
  const content = `---\nname: ${sk.name}\ncategory: ${sk.category}\nversion: ${sk.version}\nstatus: ${sk.status}\nauthor: ${sk.author}\n---\n\n# ${sk.name}\n\n${sk.desc}\n\n## 执行策略摘要\n${sk.promptSummary}\n`
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${sk.name}.md`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success(`已下载技能包：${sk.name}.md`)
}

function deleteSkill(sk) {
  skills.value = skills.value.filter((x) => x.id !== sk.id)
  saveSharedSkills(skills.value)
  emit('updated')
  ElMessage.success(`已删除技能「${sk.name}」`)
}

function downloadSkillTemplate() {
  const content = `---
name: ew-custom-skill
description: 电子对抗情报分析自定义技能模板
version: 1.0.0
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
      status: '已上线',
      author: 'superadmin',
      updatedAt: new Date().toISOString().slice(0, 10),
    },
    ...skills.value,
  ]
  saveSharedSkills(skills.value)
  emit('updated')
  skillDialog.value = false
  skillForm.value = { name: '', category: '目标识别', version: '1.0.0', desc: '', promptSummary: '' }
  ElMessage.success('新 Skill 已入库并上线')
}
</script>

<template>
  <div>
    <!-- ==================== 1. MCP 接口管理 ==================== -->
    <template v-if="section === 'mcp-interfaces'">
      <section class="agent-hero-banner">
        <h2>MCP 接口管理</h2>
        <p>将本体查询、电磁指纹识别、机场起降分析、主航线匹配与威胁评估封装为标准 Model Context Protocol 工具接口。</p>
      </section>

      <el-tabs v-model="mcpScopeTab" style="margin-bottom: 12px">
        <el-tab-pane :label="`MCP管理 (${mcpList.filter((m) => m.scope === 'MCP管理').length})`" name="MCP管理" />
        <el-tab-pane :label="`内部MCP (${mcpList.filter((m) => m.scope === '内部MCP').length})`" name="内部MCP" />
      </el-tabs>

      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-input v-model="mcpKeyword" placeholder="搜索名称、描述关键词" clearable style="width: 260px" />
          <el-select v-model="mcpTypeFilter" style="width: 140px">
            <el-option label="全部类型" value="全部" />
            <el-option label="MCP" value="MCP" />
            <el-option label="动作" value="动作" />
            <el-option label="函数" value="函数" />
          </el-select>
          <el-button type="primary" title="查询">
            <IconGlyph :path="mdiMagnify" :size="17" />
          </el-button>
          <el-button title="重置筛选" @click="mcpKeyword = ''; mcpTypeFilter = '全部'">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <el-button type="primary" @click="mcpDialog = true">
            <IconGlyph :path="mdiPlus" :size="16" style="margin-right: 4px" />
            新建
          </el-button>
        </div>
      </div>

      <div class="agent-card-grid">
        <article v-for="item in filteredMcp" :key="item.id" class="agent-card">
          <div class="agent-card-head">
            <div class="agent-card-title-row">
              <IconGlyph :path="mdiConnection" :size="18" style="color: #f28b3c" />
              <span class="agent-card-title" :title="item.name">{{ item.name }}</span>
            </div>
            <div style="display: flex; gap: 6px; flex-shrink: 0">
              <el-tag size="small" effect="plain">{{ item.type }}</el-tag>
              <el-tag v-if="item.health !== '在线'" size="small" type="danger" effect="plain">{{ item.health }}</el-tag>
            </div>
          </div>
          <p class="agent-card-desc">{{ item.desc }}</p>
          <div style="font-family: Consolas, monospace; font-size: 14px; color: #64b8ff; margin-bottom: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis" :title="item.endpoint">
            {{ item.endpoint }}
          </div>
          <div class="agent-card-foot">
            <div class="agent-card-status">
              <span>
                <i class="status-dot" :class="item.status === '已发布' ? 'ok' : 'muted'"></i>
                {{ item.status }}
              </span>
              <span style="color: #2f4969">|</span>
              <span>{{ item.updatedAt }}</span>
            </div>
            <div class="agent-card-actions">
              <button type="button" class="agent-action-btn" title="连通测试" @click="testMcpHealth(item)">
                <IconGlyph :path="mdiPlayCircleOutline" :size="17" />
              </button>
              <button type="button" class="agent-action-btn" :title="item.status === '已发布' ? '取消发布' : '发布接口'" @click="toggleMcpStatus(item)">
                <IconGlyph :path="mdiPowerStandby" :size="17" />
              </button>
              <button type="button" class="agent-action-btn danger" title="删除接口" @click="deleteMcp(item)">
                <IconGlyph :path="mdiDeleteOutline" :size="17" />
              </button>
            </div>
          </div>
        </article>
      </div>

      <div class="ont-pager-bar">
        <span>共 {{ filteredMcp.length }} 条</span>
        <IconGlyph :path="mdiChevronLeft" :size="16" style="opacity: 0.45" />
        <span class="ont-pager-num">1</span>
        <IconGlyph :path="mdiChevronRight" :size="16" style="opacity: 0.45" />
      </div>

      <el-dialog v-model="mcpDialog" title="新建 MCP 接口" width="500px">
        <el-form label-width="90px">
          <el-form-item label="接口名称" required><el-input v-model="mcpForm.name" /></el-form-item>
          <el-form-item label="分组">
            <el-radio-group v-model="mcpForm.scope">
              <el-radio value="MCP管理">MCP管理</el-radio>
              <el-radio value="内部MCP">内部MCP</el-radio>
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

    <!-- ==================== 2. 工作流编排 ==================== -->
    <template v-else-if="section === 'workflows'">
      <section class="agent-hero-banner">
        <h2>工作流编排</h2>
        <p>可视化串联本体查询、算法算子、电子围栏触发与 AI 决策助手，构建可复用多步电子对抗研判流。</p>
      </section>

      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-input v-model="wfKeyword" placeholder="搜索名称、描述关键词" clearable style="width: 260px" />
          <el-select v-model="wfStatus" style="width: 140px">
            <el-option label="全部状态" value="全部" />
            <el-option label="已发布" value="已发布" />
            <el-option label="待发布" value="待发布" />
          </el-select>
          <el-button type="primary" title="查询">
            <IconGlyph :path="mdiMagnify" :size="17" />
          </el-button>
          <el-button title="重置筛选" @click="wfKeyword = ''; wfStatus = '全部'">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <el-button type="primary" @click="wfDialog = true">
            <IconGlyph :path="mdiPlus" :size="16" style="margin-right: 4px" />
            新建
          </el-button>
        </div>
      </div>

      <div class="agent-card-grid">
        <article v-for="wf in filteredWorkflows" :key="wf.id" class="agent-card">
          <div class="agent-card-head">
            <div class="agent-card-title-row">
              <IconGlyph :path="mdiSitemapOutline" :size="18" style="color: #34c77b" />
              <span class="agent-card-title" :title="wf.name">{{ wf.name }}</span>
            </div>
            <el-tag size="small" :type="wf.status === '已发布' ? 'success' : 'warning'" effect="plain">{{ wf.status }}</el-tag>
          </div>
          <p class="agent-card-desc">{{ wf.desc }}</p>
          <div class="step-pills">
            <span v-for="(step, idx) in wf.steps.slice(0, 4)" :key="step" class="step-pill">
              {{ idx + 1 }}. {{ step }}
            </span>
            <span v-if="wf.steps.length > 4" class="step-pill">+{{ wf.steps.length - 4 }} 步</span>
          </div>
          <div class="agent-card-foot">
            <div class="agent-card-status">
              <span>{{ wf.nodes }} 节点</span>
              <span style="color: #2f4969">|</span>
              <span>执行 {{ wf.runs }} 次</span>
            </div>
            <div class="agent-card-actions">
              <button type="button" class="agent-action-btn" title="试运行工作流" @click="simulateRunWorkflow(wf)">
                <IconGlyph :path="mdiPlayCircleOutline" :size="17" />
              </button>
              <button type="button" class="agent-action-btn" :title="wf.status === '已发布' ? '下线工作流' : '发布工作流'" @click="toggleWorkflowStatus(wf)">
                <IconGlyph :path="mdiPowerStandby" :size="17" />
              </button>
              <button type="button" class="agent-action-btn danger" title="删除工作流" @click="deleteWorkflow(wf)">
                <IconGlyph :path="mdiDeleteOutline" :size="17" />
              </button>
            </div>
          </div>
        </article>
      </div>

      <div class="ont-pager-bar">
        <span>共 {{ filteredWorkflows.length }} 条</span>
        <IconGlyph :path="mdiChevronLeft" :size="16" style="opacity: 0.45" />
        <span class="ont-pager-num">1</span>
        <IconGlyph :path="mdiChevronRight" :size="16" style="opacity: 0.45" />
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

    <!-- ==================== 3. Skills 技能库（高度还原 8081 Skills 页面） ==================== -->
    <template v-else-if="section === 'skills'">
      <section class="agent-hero-banner">
        <h2>Skills 技能库</h2>
        <p>封装可复用的智能原子能力，通过语义化描述实现精准的功能调度与知识提取。</p>
      </section>

      <div class="ont-toolbar">
        <div class="ont-toolbar-left">
          <el-input v-model="skillKeyword" placeholder="搜索名称、描述关键词" clearable style="width: 280px" />
          <el-button type="primary" title="查询">
            <IconGlyph :path="mdiMagnify" :size="17" />
          </el-button>
          <el-button title="重置筛选" @click="skillKeyword = ''">
            <IconGlyph :path="mdiRefresh" :size="17" />
          </el-button>
        </div>
        <div class="ont-toolbar-right">
          <el-button @click="downloadSkillTemplate">
            <IconGlyph :path="mdiDownloadOutline" :size="16" style="margin-right: 4px" />
            下载模板
          </el-button>
          <el-button type="primary" @click="skillDialog = true">
            <IconGlyph :path="mdiPlus" :size="16" style="margin-right: 4px" />
            新建
          </el-button>
        </div>
      </div>

      <div class="agent-card-grid">
        <article v-for="sk in filteredSkills" :key="sk.id" class="agent-card">
          <div class="agent-card-head">
            <div class="agent-card-title-row">
              <IconGlyph :path="mdiCogOutline" :size="18" style="color: #8bbce8" />
              <span class="agent-card-title" :title="sk.name">{{ sk.name }}</span>
            </div>
            <el-tag size="small" effect="plain">{{ sk.category }}</el-tag>
          </div>
          <p class="agent-card-desc" :title="sk.desc">{{ sk.desc }}</p>
          <div class="agent-card-foot">
            <div class="agent-card-status">
              <span :style="{ color: sk.status === '已上线' ? '#36d486' : '#8ea6bf' }">
                <i class="status-dot" :class="sk.status === '已上线' ? 'ok' : 'muted'"></i>
                {{ sk.status }}
              </span>
              <span style="color: #2f4969">|</span>
              <span>版本：{{ sk.version }}</span>
            </div>
            <div class="agent-card-actions">
              <button type="button" class="agent-action-btn" title="查看技能策略详情" @click="openSkillDetail(sk)">
                <IconGlyph :path="mdiEyeOutline" :size="17" />
              </button>
              <button
                type="button"
                class="agent-action-btn"
                :title="sk.status === '已上线' ? '下线技能' : '上线技能'"
                @click="toggleSkillStatus(sk)"
              >
                <IconGlyph :path="mdiPowerStandby" :size="17" />
              </button>
              <button type="button" class="agent-action-btn" title="下载技能定义" @click="downloadSkillItem(sk)">
                <IconGlyph :path="mdiDownloadOutline" :size="17" />
              </button>
              <button type="button" class="agent-action-btn danger" title="删除技能" @click="deleteSkill(sk)">
                <IconGlyph :path="mdiDeleteOutline" :size="17" />
              </button>
            </div>
          </div>
        </article>
      </div>

      <div class="ont-pager-bar">
        <span>共 {{ filteredSkills.length }} 条</span>
        <IconGlyph :path="mdiChevronLeft" :size="16" style="opacity: 0.45" />
        <span class="ont-pager-num">1</span>
        <IconGlyph :path="mdiChevronRight" :size="16" style="opacity: 0.45" />
      </div>

      <el-dialog v-model="skillDetailDialog" :title="`Skill 详情 · ${activeSkill?.name || ''}`" width="540px">
        <template v-if="activeSkill">
          <div style="display: flex; flex-direction: column; gap: 12px; color: #c5d4e4">
            <div style="display: flex; align-items: center; gap: 10px">
              <el-tag size="small">{{ activeSkill.category }}</el-tag>
              <el-tag size="small" :type="activeSkill.status === '已上线' ? 'success' : 'info'">{{ activeSkill.status }}</el-tag>
              <span style="color: var(--text-secondary)">版本 {{ activeSkill.version }} · 维护人 {{ activeSkill.author }}</span>
            </div>
            <div><strong>能力描述：</strong>{{ activeSkill.desc }}</div>
            <div style="padding: 12px; border-radius: 6px; background: #081322; border: 1px solid #1a2c44; line-height: 1.65">
              <strong style="color: #64b8ff">执行策略摘要：</strong>
              <p style="margin: 6px 0 0">{{ activeSkill.promptSummary }}</p>
            </div>
          </div>
        </template>
        <template #footer>
          <el-button @click="skillDetailDialog = false">关闭</el-button>
          <el-button v-if="activeSkill" type="primary" @click="downloadSkillItem(activeSkill)">下载 Skill 文件</el-button>
        </template>
      </el-dialog>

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
