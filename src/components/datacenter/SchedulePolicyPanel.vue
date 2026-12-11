<script setup>
import { computed, ref } from 'vue'
import {
  mdiChevronLeft,
  mdiChevronRight,
  mdiClose,
  mdiContentCopy,
  mdiDeleteOutline,
  mdiFolderOutline,
  mdiLightbulbOutline,
  mdiMagnify,
  mdiPencilOutline,
  mdiPlus,
  mdiRefresh,
} from '@mdi/js'
import IconGlyph from '../IconGlyph.vue'
import { getSharedSchedules, saveSharedSchedules } from '../../shared/ew-ontology-store.js'

const emit = defineEmits(['notify', 'updated'])

const POLICY_TYPES = ['执行一次', '周期执行', '定时执行']

const schedules = ref(getSharedSchedules())
const customFolders = ref(['默认', '测试'])
const folderSearch = ref('')
const activeFolder = ref('全部')
const creatingFolder = ref(false)
const newFolderName = ref('')

const keyword = ref('')
const startDate = ref('')
const endDate = ref('')
const typeFilter = ref('')

const modalOpen = ref(false)
const editingId = ref('')
const form = ref({
  name: '',
  folder: '默认',
  desc: '',
  type: '执行一次',
  execTime: '2026-12-15 08:00:00',
  startTime: '2026-12-10 00:00',
  endTime: '2027-12-10 23:59',
  intervalSec: 1800,
  timedRule: '0 0 2 * * ?',
})

const folderList = computed(() => {
  const names = Array.from(new Set([...customFolders.value, ...schedules.value.map((s) => s.folder || '默认')]))
  const kw = folderSearch.value.trim().toLowerCase()
  const items = [
    { name: '全部', label: '全部目录', count: schedules.value.length },
    ...names.map((name) => ({
      name,
      label: name,
      count: schedules.value.filter((s) => (s.folder || '默认') === name).length,
    })),
  ]
  return kw ? items.filter((f) => f.label.toLowerCase().includes(kw)) : items
})

const filteredSchedules = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return schedules.value.filter((s) => {
    const matchFolder = activeFolder.value === '全部' || (s.folder || '默认') === activeFolder.value
    const matchType = !typeFilter.value || s.type === typeFilter.value
    const matchKw =
      !kw ||
      s.name.toLowerCase().includes(kw) ||
      (s.desc || '').toLowerCase().includes(kw) ||
      (s.creator || '').toLowerCase().includes(kw)
    const dateStr = (s.createdAt || '').slice(0, 10)
    const matchStart = !startDate.value || (dateStr && dateStr >= startDate.value)
    const matchEnd = !endDate.value || (dateStr && dateStr <= endDate.value)
    return matchFolder && matchType && matchKw && matchStart && matchEnd
  })
})

function resetFilters() {
  keyword.value = ''
  startDate.value = ''
  endDate.value = ''
  typeFilter.value = ''
}

function addFolder() {
  const name = newFolderName.value.trim()
  if (!name) return
  if (!customFolders.value.includes(name)) customFolders.value.push(name)
  activeFolder.value = name
  newFolderName.value = ''
  creatingFolder.value = false
  emit('notify', { text: `已新建策略目录「${name}」`, type: 'success' })
}

function persist() {
  saveSharedSchedules(schedules.value)
  emit('updated')
}

function openCreate() {
  editingId.value = ''
  form.value = {
    name: '',
    folder: activeFolder.value === '全部' ? '默认' : activeFolder.value,
    desc: '',
    type: '执行一次',
    execTime: '2026-12-15 08:00:00',
    startTime: '2026-12-10 00:00',
    endTime: '2027-12-10 23:59',
    intervalSec: 1800,
    timedRule: '0 0 2 * * ?',
  }
  modalOpen.value = true
}

function openEdit(row) {
  editingId.value = row.id
  form.value = {
    name: row.name,
    folder: row.folder || '默认',
    desc: row.desc || '',
    type: row.type || '周期执行',
    execTime: row.cron || '2026-12-15 08:00:00',
    startTime: '2026-12-10 00:00',
    endTime: '2027-12-10 23:59',
    intervalSec: 1800,
    timedRule: row.cron || '0 0 2 * * ?',
  }
  modalOpen.value = true
}

function savePolicy() {
  if (!form.value.name.trim()) {
    emit('notify', { text: '请填写策略名称', type: 'warning' })
    return
  }
  const cronText =
    form.value.type === '执行一次'
      ? form.value.execTime
      : form.value.type === '周期执行'
        ? `每隔 ${form.value.intervalSec} 秒`
        : form.value.timedRule
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  if (editingId.value) {
    schedules.value = schedules.value.map((s) =>
      s.id === editingId.value
        ? {
            ...s,
            name: form.value.name.trim(),
            folder: form.value.folder.trim() || '默认',
            type: form.value.type,
            cron: cronText,
            desc: form.value.desc.trim(),
          }
        : s
    )
    emit('notify', { text: `已更新调度策略「${form.value.name.trim()}」`, type: 'success' })
  } else {
    schedules.value = [
      {
        id: `sch-${Date.now()}`,
        folder: form.value.folder.trim() || '默认',
        name: form.value.name.trim(),
        type: form.value.type,
        cron: cronText,
        desc: form.value.desc.trim(),
        creator: '超级管理员',
        createdAt: now,
      },
      ...schedules.value,
    ]
    emit('notify', { text: `已新建调度策略「${form.value.name.trim()}」`, type: 'success' })
  }
  persist()
  modalOpen.value = false
}

function copyPolicy(row) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  schedules.value = [
    {
      ...JSON.parse(JSON.stringify(row)),
      id: `sch-${Date.now()}`,
      name: `${row.name}_副本`,
      createdAt: now,
    },
    ...schedules.value,
  ]
  persist()
  emit('notify', { text: `已复制调度策略「${row.name}」`, type: 'success' })
}

function deletePolicy(row) {
  schedules.value = schedules.value.filter((s) => s.id !== row.id)
  persist()
  emit('notify', { text: `已删除调度策略「${row.name}」`, type: 'info' })
}
</script>

<template>
  <div class="dc-body">
    <aside class="dc-tree-aside" aria-label="策略目录">
      <div class="dc-tree-search-row">
        <div class="dc-search-box">
          <input v-model="folderSearch" placeholder="搜索目录" />
          <IconGlyph class="dc-search-icon" :path="mdiMagnify" :size="16" />
        </div>
        <button
          type="button"
          class="dc-btn icon-only"
          title="新建目录"
          @click="creatingFolder = !creatingFolder"
        >
          <IconGlyph :path="mdiPlus" :size="17" />
        </button>
      </div>

      <div v-if="creatingFolder" class="dc-inline-folder-form">
        <input
          v-model="newFolderName"
          class="dc-input"
          style="flex: 1; min-width: 0; height: 32px"
          placeholder="输入目录名"
          @keyup.enter="addFolder"
        />
        <button type="button" class="dc-btn primary sm" @click="addFolder">确定</button>
      </div>

      <div class="dc-tree-list">
        <button
          v-for="f in folderList"
          :key="f.name"
          type="button"
          class="dc-tree-item"
          :class="{ active: activeFolder === f.name }"
          @click="activeFolder = f.name"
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
            <input v-model="keyword" class="dc-input" style="width: 210px" placeholder="名称/描述/创建人" />
            <div class="dc-date-range">
              <input v-model="startDate" type="date" aria-label="开始时间" />
              <span>-</span>
              <input v-model="endDate" type="date" aria-label="结束时间" />
            </div>
            <select v-model="typeFilter" class="dc-select" style="width: 126px">
              <option value="">全部类型</option>
              <option v-for="t in POLICY_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
            <button type="button" class="dc-btn primary icon-only" title="查询">
              <IconGlyph :path="mdiMagnify" :size="18" />
            </button>
            <button type="button" class="dc-btn icon-only" title="重置" @click="resetFilters">
              <IconGlyph :path="mdiRefresh" :size="18" />
            </button>
          </div>
          <div class="dc-toolbar-right">
            <button type="button" class="dc-btn primary" @click="openCreate">
              <IconGlyph :path="mdiPlus" :size="17" />
              <span>新建</span>
            </button>
          </div>
        </div>

        <div class="dc-table-wrap">
          <table v-if="filteredSchedules.length" class="dc-table">
            <thead>
              <tr>
                <th>名称</th>
                <th>类型</th>
                <th>定时 / 执行规则</th>
                <th>描述</th>
                <th>创建人</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in filteredSchedules" :key="row.id">
                <td>
                  <div class="dc-name-cell">
                    <span class="dc-entity-badge" style="--badge-accent: #e6b01d">
                      <IconGlyph :path="mdiLightbulbOutline" :size="15" />
                    </span>
                    <span style="font-weight: 600; color: #ebf4fe">{{ row.name }}</span>
                  </div>
                </td>
                <td>
                  <span class="dc-tag" :class="row.type === '周期执行' ? 'primary' : row.type === '定时执行' ? 'success' : 'info'">
                    {{ row.type }}
                  </span>
                </td>
                <td style="font-family: Consolas, monospace; color: #9cd0ff">{{ row.cron }}</td>
                <td class="dc-desc-ellipsis" style="max-width: 185px" :title="row.desc || ''">{{ row.desc || '—' }}</td>
                <td style="white-space: nowrap">{{ row.creator }}</td>
                <td style="white-space: nowrap; color: var(--dc-text-secondary)">{{ (row.createdAt || '').slice(0, 16) }}</td>
                <td>
                  <div class="dc-action-group">
                    <button type="button" class="dc-row-icon-btn" title="编辑" @click="openEdit(row)">
                      <IconGlyph :path="mdiPencilOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="复制" @click="copyPolicy(row)">
                      <IconGlyph :path="mdiContentCopy" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn danger" title="删除" @click="deletePolicy(row)">
                      <IconGlyph :path="mdiDeleteOutline" :size="17" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-else class="dc-empty">
            <IconGlyph :path="mdiLightbulbOutline" :size="36" />
            <span>暂无数据</span>
          </div>
        </div>

        <div class="dc-footer">
          <span>支持「执行一次 / 周期执行 / 定时执行」三类调度模板，可供数据管道直接复用</span>
          <div class="dc-pager">
            <span>共 {{ filteredSchedules.length }} 条</span>
            <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronLeft" :size="16" /></button>
            <button type="button" class="dc-page-btn active">1</button>
            <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronRight" :size="16" /></button>
          </div>
        </div>
      </div>
    </div>

    <!-- 新建 / 编辑策略弹窗 -->
    <div v-if="modalOpen" class="dc-modal-backdrop" @click.self="modalOpen = false">
      <div class="dc-modal">
        <div class="dc-modal-head">
          <h3>{{ editingId ? '编辑策略' : '新建策略' }}</h3>
          <button type="button" class="dc-row-icon-btn" @click="modalOpen = false">
            <IconGlyph :path="mdiClose" :size="18" />
          </button>
        </div>
        <div class="dc-modal-body">
          <div class="dc-form-grid">
            <div class="dc-form-field">
              <label><span class="req">*</span>名称</label>
              <input v-model="form.name" class="dc-input" placeholder="例如：每日凌晨增量清洗策略" />
            </div>
            <div class="dc-form-field">
              <label>目录</label>
              <input v-model="form.folder" class="dc-input" placeholder="默认" />
            </div>
          </div>
          <div class="dc-form-field">
            <label>描述</label>
            <textarea v-model="form.desc" class="dc-textarea" placeholder="描述该调度策略适用的管道场景" />
          </div>
          <div class="dc-form-field">
            <label>执行频率</label>
            <div style="display: flex; gap: 18px; padding-top: 4px">
              <label v-for="opt in POLICY_TYPES" :key="opt" style="display: inline-flex; align-items: center; gap: 6px; cursor: pointer">
                <input v-model="form.type" type="radio" :value="opt" />
                <span>{{ opt }}</span>
              </label>
            </div>
          </div>
          <div v-if="form.type === '执行一次'" class="dc-form-field">
            <label>执行时间</label>
            <input v-model="form.execTime" class="dc-input" placeholder="YYYY-MM-DD HH:mm:ss" />
          </div>
          <template v-else-if="form.type === '周期执行'">
            <div class="dc-form-grid">
              <div class="dc-form-field">
                <label>开始时间</label>
                <input v-model="form.startTime" class="dc-input" />
              </div>
              <div class="dc-form-field">
                <label>结束时间</label>
                <input v-model="form.endTime" class="dc-input" />
              </div>
            </div>
            <div class="dc-form-field">
              <label>定时（每隔 N 秒）</label>
              <input v-model.number="form.intervalSec" type="number" min="10" class="dc-input" />
            </div>
          </template>
          <template v-else>
            <div class="dc-form-grid">
              <div class="dc-form-field">
                <label>开始时间</label>
                <input v-model="form.startTime" class="dc-input" />
              </div>
              <div class="dc-form-field">
                <label>结束时间</label>
                <input v-model="form.endTime" class="dc-input" />
              </div>
            </div>
            <div class="dc-form-field">
              <label>定时（执行时间 / Cron 表达式）</label>
              <input v-model="form.timedRule" class="dc-input" placeholder="0 0 2 * * ?" />
            </div>
          </template>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn" @click="modalOpen = false">取消</button>
          <button type="button" class="dc-btn primary" @click="savePolicy">确定</button>
        </div>
      </div>
    </div>
  </div>
</template>
