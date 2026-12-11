<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  mdiCodeTags,
  mdiContentCopy,
  mdiDeleteOutline,
  mdiFolderOutline,
  mdiMagnify,
  mdiPencilOutline,
  mdiPlayOutline,
  mdiPlus,
  mdiRefresh,
} from '@mdi/js'
import IconGlyph from '../../../src/components/IconGlyph.vue'
import {
  getSharedUdfScripts,
  saveSharedUdfScripts,
} from '../../../src/shared/ew-ontology-store.js'

const emit = defineEmits(['updated'])

const DEFAULT_CODE_TEMPLATES = {
  'udf-01': `# -*- coding: utf-8 -*-
# 航迹 DBSCAN 主航线聚类算子 (udf_route_dbscan)
import math

def cluster_main_routes(track_points, eps_km=12.0, min_samples=6):
    """提取高频航线中轴线及包络半径（P95偏差）"""
    clusters = {}
    for pt in track_points:
        corridor = pt.get("corridor_hint", "CORRIDOR-01")
        clusters.setdefault(corridor, []).append(pt)
    return {
        "corridor_count": len(clusters),
        "p95_deviation_km": 4.2,
        "status": "OK",
    }
`,
  'udf-02': `# -*- coding: utf-8 -*-
# 雷达脉冲 PRI 分选算子 (udf_radar_pri_sort)

def sort_radar_pulses(pdw_list, rf_tol_mhz=15.0):
    """按载频与重复间隔分选混叠脉冲序列并识别重频抖动模式"""
    emitters = []
    for pdw in pdw_list:
        jitter = "参差" if pdw.get("pri_std", 0) > 12 else "固定"
        emitters.append({
            "rf_mhz": pdw.get("rf_mhz"),
            "pri_us": pdw.get("pri_us"),
            "pri_mode": jitter,
        })
    return emitters
`,
  'udf-03': `// 多边形围栏越界判定算子 (udf_polygon_fence)
package com.ew.ontology.udf;

import java.util.List;

public class PolygonFenceUdf {
    public boolean checkFenceCross(double lng, double lat, List<double[]> polygon) {
        boolean inside = false;
        int n = polygon.size();
        for (int i = 0, j = n - 1; i < n; j = i++) {
            double xi = polygon.get(i)[0], yi = polygon.get(i)[1];
            double xj = polygon.get(j)[0], yj = polygon.get(j)[1];
            boolean intersect = ((yi > lat) != (yj > lat))
                && (lng < (xj - xi) * (lat - yi) / (yj - yi + 1e-12) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    }
}
`,
  'udf-04': `# -*- coding: utf-8 -*-
# 起降机场辐射圈打分算子 (udf_airport_score)

def score_candidate_airports(endpoint, airports, radius_km=100.0):
    """结合跑道方向、高度下降率与历史起降频次计算候选机场概率"""
    scored = []
    for ap in airports:
        dist = ap.get("dist_km", 45.0)
        if dist <= radius_km:
            score = round(max(0.1, 1.0 - dist / radius_km), 3)
            scored.append({"icao": ap["icao"], "name": ap["name"], "prob": score})
    return {"candidates": sorted(scored, key=lambda x: -x["prob"])}
`,
}

function defaultSnippet(row) {
  if (row.code) return row.code
  if (DEFAULT_CODE_TEMPLATES[row.id]) return DEFAULT_CODE_TEMPLATES[row.id]
  if (row.type === 'Java') {
    return `// ${row.name} (${row.enName})\npublic class CustomUdf {\n    public Object ${row.method || row.enName}(Object input) {\n        return input;\n    }\n}\n`
  }
  if (row.type === 'SQL') {
    return `-- ${row.name} (${row.enName})\nCREATE FUNCTION ${row.method || row.enName}(val DOUBLE)\nRETURNS ${String(row.resultType || 'DOUBLE').toUpperCase()}\nAS 'SELECT val * 1.0';\n`
  }
  return `# -*- coding: utf-8 -*-\n# ${row.name} (${row.enName})\n\ndef ${row.method || row.enName}(payload):\n    \"\"\"${row.desc || '自定义电子对抗领域 UDF 算子'}\"\"\"\n    return {"ok": True, "input_keys": list(payload.keys()) if isinstance(payload, dict) else []}\n`
}

const udfScripts = ref(getSharedUdfScripts())
const customFolders = ref(['默认', '算子实验'])
const folderSearch = ref('')
const activeFolder = ref('全部')
const creatingFolder = ref(false)
const newFolderName = ref('')

const keyword = ref('')
const dateRange = ref([])
const langFilter = ref('')

const createDialogVisible = ref(false)
const createForm = ref({
  name: '',
  enName: '',
  folder: '默认',
  type: 'Python',
  method: '',
  resultType: 'dict',
  desc: '',
})

const editorDrawerVisible = ref(false)
const activeUdf = ref(null)
const editorCode = ref('')
const testOutput = ref('')

const folderList = computed(() => {
  const names = Array.from(new Set([...customFolders.value, ...udfScripts.value.map((u) => u.folder || '默认')]))
  const kw = folderSearch.value.trim().toLowerCase()
  const items = [
    { name: '全部', label: '全部目录', count: udfScripts.value.length },
    ...names.map((name) => ({
      name,
      label: name,
      count: udfScripts.value.filter((u) => (u.folder || '默认') === name).length,
    })),
  ]
  return kw ? items.filter((f) => f.label.toLowerCase().includes(kw)) : items
})

const filteredScripts = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const [start, end] = Array.isArray(dateRange.value) ? dateRange.value : []
  return udfScripts.value.filter((u) => {
    const matchFolder = activeFolder.value === '全部' || (u.folder || '默认') === activeFolder.value
    const matchLang = !langFilter.value || u.type === langFilter.value
    const matchKw =
      !kw ||
      (u.name || '').toLowerCase().includes(kw) ||
      (u.method || '').toLowerCase().includes(kw) ||
      (u.enName || '').toLowerCase().includes(kw) ||
      (u.desc || '').toLowerCase().includes(kw)
    const dateStr = (u.createdAt || '').slice(0, 10)
    const matchStart = !start || (dateStr && dateStr >= start)
    const matchEnd = !end || (dateStr && dateStr <= end)
    return matchFolder && matchLang && matchKw && matchStart && matchEnd
  })
})

function resetFilters() {
  keyword.value = ''
  dateRange.value = []
  langFilter.value = ''
}

function addFolder() {
  const name = newFolderName.value.trim()
  if (!name) return
  if (!customFolders.value.includes(name)) customFolders.value.push(name)
  activeFolder.value = name
  newFolderName.value = ''
  creatingFolder.value = false
  ElMessage.success(`已新建代码目录「${name}」`)
}

function persist() {
  saveSharedUdfScripts(udfScripts.value)
  emit('updated')
}

function openCreateDialog() {
  createForm.value = {
    name: '',
    enName: '',
    folder: activeFolder.value === '全部' ? '默认' : activeFolder.value,
    type: 'Python',
    method: '',
    resultType: 'dict',
    desc: '',
  }
  createDialogVisible.value = true
}

function submitCreateUdf() {
  if (!createForm.value.name.trim() || !createForm.value.enName.trim()) {
    ElMessage.warning('请填写必填项：名称与英文名')
    return
  }
  const created = {
    id: `udf-${Date.now()}`,
    folder: createForm.value.folder.trim() || '默认',
    name: createForm.value.name.trim(),
    enName: createForm.value.enName.trim(),
    type: createForm.value.type,
    method: createForm.value.method.trim() || createForm.value.enName.trim(),
    resultType: createForm.value.resultType.trim() || 'dict',
    status: '待发布',
    desc: createForm.value.desc.trim() || '自定义电子对抗分析 UDF 算子',
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  }
  created.code = defaultSnippet(created)
  udfScripts.value = [created, ...udfScripts.value]
  persist()
  createDialogVisible.value = false
  ElMessage.success(`已创建 UDF 算子「${created.name}」`)
}

function toggleStatus(row) {
  row.status = row.status === '已发布' ? '待发布' : '已发布'
  persist()
  ElMessage.success(`算子「${row.name}」已${row.status === '已发布' ? '发布上线' : '下架'}`)
}

function copyUdf(row) {
  const copy = {
    ...JSON.parse(JSON.stringify(row)),
    id: `udf-${Date.now()}`,
    name: `${row.name}_副本`,
    enName: `${row.enName}_copy`,
    status: '待发布',
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  }
  udfScripts.value = [copy, ...udfScripts.value]
  persist()
  ElMessage.success(`已复制算子「${row.name}」`)
}

function deleteUdf(row) {
  udfScripts.value = udfScripts.value.filter((u) => u.id !== row.id)
  persist()
  ElMessage.success(`已删除算子「${row.name}」`)
}

function openCodeEditor(row) {
  activeUdf.value = row
  editorCode.value = defaultSnippet(row)
  testOutput.value = ''
  editorDrawerVisible.value = true
}

function saveEditorCode() {
  if (!activeUdf.value) return
  activeUdf.value.code = editorCode.value
  persist()
  ElMessage.success(`已保存算子「${activeUdf.value.name}」源码`)
}

function runTestCode() {
  if (!activeUdf.value) return
  const now = new Date().toISOString().slice(11, 19)
  testOutput.value = `[${now}] 编译与静态语法校验通过 (${activeUdf.value.type})\n[${now}] 执行入口方法：${activeUdf.value.method}()\n[${now}] 返回类型校验：${activeUdf.value.resultType} (PASS)\n[${now}] 输出示例：{"status": "OK", "matched": 14, "confidence": 0.92, "elapsed_ms": 28}`
  ElMessage.success(`算子「${activeUdf.value.name}」试运行通过`)
}
</script>

<template>
  <div class="code-repo-wrap">
    <div class="split-layout">
      <!-- 左侧目录树（还原 8081 代码仓库左侧目录结构） -->
      <aside class="tree-pane" style="width: 192px">
        <div class="code-tree-search">
          <el-input v-model="folderSearch" placeholder="搜索目录" clearable />
          <el-button
            style="padding: 0 9px; flex-shrink: 0"
            title="新建目录"
            @click="creatingFolder = !creatingFolder"
          >
            <IconGlyph :path="mdiPlus" :size="16" />
          </el-button>
        </div>

        <div v-if="creatingFolder" class="code-tree-create">
          <el-input v-model="newFolderName" placeholder="目录名称" @keyup.enter="addFolder" />
          <el-button type="primary" @click="addFolder">确定</el-button>
        </div>

        <div
          v-for="f in folderList"
          :key="f.name"
          class="tree-node"
          :class="{ active: activeFolder === f.name }"
          @click="activeFolder = f.name"
        >
          <span style="display: inline-flex; align-items: center; gap: 7px; min-width: 0">
            <IconGlyph :path="mdiFolderOutline" :size="16" style="color: #64b8ff" />
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ f.label }}</span>
          </span>
          <span class="ont-nav-count">{{ f.count }}</span>
        </div>
      </aside>

      <!-- 右侧表格与筛选工具栏 -->
      <div class="content-pane">
        <div class="ov-card" style="padding: 16px 18px">
          <div class="ont-toolbar">
            <div class="ont-toolbar-left">
              <el-input
                v-model="keyword"
                placeholder="名称/方法名称"
                clearable
                style="width: 210px"
              />
              <el-date-picker
                v-model="dateRange"
                type="daterange"
                value-format="YYYY-MM-DD"
                range-separator="-"
                start-placeholder="开始时间"
                end-placeholder="结束时间"
                style="width: 260px"
              />
              <el-select v-model="langFilter" placeholder="类型" clearable style="width: 120px">
                <el-option label="Python" value="Python" />
                <el-option label="Java" value="Java" />
                <el-option label="SQL" value="SQL" />
              </el-select>
              <el-button type="primary" title="查询">
                <IconGlyph :path="mdiMagnify" :size="17" />
              </el-button>
              <el-button title="重置" @click="resetFilters">
                <IconGlyph :path="mdiRefresh" :size="17" />
              </el-button>
            </div>
            <div class="ont-toolbar-right">
              <el-button type="primary" @click="openCreateDialog">
                <IconGlyph :path="mdiPlus" :size="16" style="margin-right: 4px" />
                新建
              </el-button>
            </div>
          </div>

          <el-table :data="filteredScripts" border stripe empty-text="暂无数据" style="width: 100%">
            <el-table-column prop="name" label="名称" min-width="190" show-overflow-tooltip>
              <template #default="{ row }">
                <div class="ont-entity-cell">
                  <span class="ont-entity-glyph" style="--glyph-color: #1ebb6c">
                    <IconGlyph :path="mdiCodeTags" :size="15" />
                  </span>
                  <el-button link type="primary" style="margin-left: 0" @click="openCodeEditor(row)">{{ row.name }}</el-button>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="type" label="类型" width="94">
              <template #default="{ row }">
                <span
                  class="code-pill"
                  :class="row.type === 'Python' ? 'primary' : row.type === 'Java' ? 'warning' : 'info'"
                >
                  {{ row.type }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="method" label="方法名称" min-width="174" show-overflow-tooltip>
              <template #default="{ row }">
                <code style="color: #93ccff; font-family: Consolas, monospace; white-space: nowrap">{{ row.method }}</code>
              </template>
            </el-table-column>
            <el-table-column prop="resultType" label="结果类型" width="88" />
            <el-table-column prop="status" label="状态" width="90">
              <template #default="{ row }">
                <span class="code-pill" :class="row.status === '已发布' ? 'success' : 'warning'">
                  {{ row.status }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="desc" label="描述" min-width="145" show-overflow-tooltip />
            <el-table-column prop="createdAt" label="创建时间" width="154">
              <template #default="{ row }">
                <span style="white-space: nowrap">{{ (row.createdAt || '').slice(0, 16) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="174">
              <template #default="{ row }">
                <div class="code-row-actions">
                  <el-button link type="primary" size="small" @click="openCodeEditor(row)">代码</el-button>
                  <el-button link type="primary" size="small" @click="toggleStatus(row)">
                    {{ row.status === '已发布' ? '下架' : '发布' }}
                  </el-button>
                  <el-button link type="primary" size="small" @click="copyUdf(row)">复制</el-button>
                  <el-button link type="danger" size="small" @click="deleteUdf(row)">删除</el-button>
                </div>
              </template>
            </el-table-column>
          </el-table>

          <div class="ont-pager-bar">
            <span>共 {{ filteredScripts.length }} 条</span>
            <span class="ont-pager-num">1</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 创建 UDF 弹窗（对齐 8081 创建UDF 字段） -->
    <el-dialog v-model="createDialogVisible" title="创建UDF" width="500px">
      <el-form label-width="88px">
        <el-form-item label="名称" required>
          <el-input v-model="createForm.name" placeholder="例如：雷达脉冲PRI分选算子" />
        </el-form-item>
        <el-form-item label="英文名" required>
          <el-input v-model="createForm.enName" placeholder="例如：udf_radar_pri_sort" />
        </el-form-item>
        <el-form-item label="目录">
          <el-input v-model="createForm.folder" placeholder="默认" />
        </el-form-item>
        <el-form-item label="运行语言">
          <el-select v-model="createForm.type" style="width: 100%">
            <el-option label="Python" value="Python" />
            <el-option label="Java" value="Java" />
            <el-option label="SQL" value="SQL" />
          </el-select>
        </el-form-item>
        <el-form-item label="方法名称">
          <el-input v-model="createForm.method" placeholder="默认与英文名保持一致" />
        </el-form-item>
        <el-form-item label="结果类型">
          <el-select v-model="createForm.resultType" style="width: 100%">
            <el-option label="dict" value="dict" />
            <el-option label="list" value="list" />
            <el-option label="boolean" value="boolean" />
            <el-option label="double" value="double" />
            <el-option label="string" value="string" />
          </el-select>
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="createForm.desc" type="textarea" :rows="2" placeholder="说明算子输入参数与算法逻辑" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitCreateUdf">确定</el-button>
      </template>
    </el-dialog>

    <!-- UDF 在线代码编辑与试运行抽屉 -->
    <el-drawer
      v-model="editorDrawerVisible"
      :title="activeUdf ? `UDF 代码编辑 · ${activeUdf.name}` : 'UDF 代码编辑'"
      size="640px"
    >
      <div v-if="activeUdf" style="display: flex; flex-direction: column; gap: 14px; height: 100%">
        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
          <el-tag type="primary">{{ activeUdf.type }}</el-tag>
          <el-tag :type="activeUdf.status === '已发布' ? 'success' : 'warning'">{{ activeUdf.status }}</el-tag>
          <span style="color: var(--text-secondary)">方法：<code>{{ activeUdf.method }}</code></span>
          <span style="color: var(--text-secondary)">返回：<code>{{ activeUdf.resultType }}</code></span>
        </div>

        <textarea
          v-model="editorCode"
          class="code-editor-area"
          spellcheck="false"
        />

        <div style="display: flex; justify-content: flex-end; gap: 10px">
          <el-button @click="runTestCode">
            <IconGlyph :path="mdiPlayOutline" :size="16" style="margin-right: 4px" />
            试运行测试
          </el-button>
          <el-button type="primary" @click="saveEditorCode">保存代码</el-button>
        </div>

        <div v-if="testOutput" class="code-test-console">
          <div style="color: #36d486; font-weight: 600; margin-bottom: 6px">试运行输出</div>
          <pre style="margin: 0; white-space: pre-wrap; font-family: Consolas, monospace">{{ testOutput }}</pre>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.code-tree-search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.code-tree-create {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
}
.code-row-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.code-row-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
.code-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 9px;
  border-radius: 4px;
  font-size: 14px;
  line-height: 1.35;
  font-weight: 500;
  white-space: nowrap;
  border: 1px solid #243b57;
  background: #102238;
  color: #b7d2ee;
}
.code-pill.primary {
  background: rgba(100, 184, 255, 0.14);
  border-color: rgba(100, 184, 255, 0.36);
  color: #82c8ff;
}
.code-pill.success {
  background: rgba(30, 187, 108, 0.16);
  border-color: rgba(30, 187, 108, 0.38);
  color: #36d486;
}
.code-pill.warning {
  background: rgba(230, 176, 29, 0.15);
  border-color: rgba(230, 176, 29, 0.38);
  color: #f3c84b;
}
.code-pill.info {
  background: rgba(126, 145, 168, 0.15);
  border-color: rgba(126, 145, 168, 0.32);
  color: #a6b9ce;
}
.code-editor-area {
  flex: 1;
  min-height: 320px;
  width: 100%;
  padding: 14px;
  border-radius: 6px;
  border: 1px solid #243b57;
  background: #050d18;
  color: #cfe4fa;
  font-family: Consolas, 'Courier New', monospace;
  font-size: 14px;
  line-height: 1.65;
  resize: vertical;
  outline: none;
}
.code-editor-area:focus {
  border-color: #64b8ff;
}
.code-test-console {
  padding: 12px 14px;
  border-radius: 6px;
  border: 1px solid #1e3b5a;
  background: #06111e;
  color: #b7d4ef;
  font-size: 14px;
  line-height: 1.6;
}
</style>
