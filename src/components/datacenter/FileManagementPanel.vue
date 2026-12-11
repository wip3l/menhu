<script setup>
import { computed, ref } from 'vue'
import {
  mdiChevronDown,
  mdiChevronLeft,
  mdiChevronRight,
  mdiClose,
  mdiCogOutline,
  mdiDatabaseSyncOutline,
  mdiDeleteOutline,
  mdiDownloadOutline,
  mdiFileCodeOutline,
  mdiFileDocumentOutline,
  mdiFileImageOutline,
  mdiFileMusicOutline,
  mdiFileOutline,
  mdiFileVideoOutline,
  mdiFolderMoveOutline,
  mdiFolderOutline,
  mdiMagnify,
  mdiPencilOutline,
  mdiPlus,
  mdiRefresh,
  mdiSwapHorizontal,
  mdiUploadOutline,
  mdiViewGridOutline,
  mdiViewListOutline,
} from '@mdi/js'
import IconGlyph from '../IconGlyph.vue'
import { getSharedFiles, saveSharedFiles } from '../../shared/ew-ontology-store.js'

const emit = defineEmits(['notify', 'updated'])

const FILE_CATEGORIES = ['文档', '图片', '视频', '音频', '压缩包', '其他']

function normalizeFiles(list) {
  return list.map((f) => ({
    ...f,
    folder: f.folder || '默认',
    tags: Array.isArray(f.tags) ? f.tags : [],
    syncedEs: Boolean(f.syncedEs),
  }))
}

const files = ref(normalizeFiles(getSharedFiles()))
const customFolders = ref(['默认'])
const folderSearch = ref('')
const activeFolder = ref('全部')
const creatingFolder = ref(false)
const newFolderName = ref('')

const keyword = ref('')
const startDate = ref('')
const endDate = ref('')
const categoryFilter = ref('')
const viewMode = ref('list') // 'list' | 'grid'
const selectedIds = ref([])
const batchMenuOpen = ref(false)
const fileInputRef = ref(null)

// 传输任务弹窗
const transferModalOpen = ref(false)
const transferTab = ref('done') // 'downloading' | 'uploading' | 'done'
const transferRecords = ref([
  { id: 'tr-1', name: '电子对抗本体V3.1.ttl', size: '482 KB', folder: '默认', status: '已完成', progress: 100, type: 'done' },
  { id: 'tr-2', name: '摩洛哥皇家空军装备谱系白皮书.docx', size: '3.4 MB', folder: '默认', status: '已完成', progress: 100, type: 'done' },
  { id: 'tr-3', name: '本格里尔空军基地高清卫片.webp', size: '2.1 MB', folder: '默认', status: '已完成', progress: 100, type: 'done' },
])

// 重命名 / 标签 / 移动弹窗
const renameTarget = ref(null)
const renameInput = ref('')
const tagTarget = ref(null)
const tagInput = ref('')
const moveTargets = ref([])
const moveDestFolder = ref('默认')

const folderList = computed(() => {
  const names = Array.from(new Set([...customFolders.value, ...files.value.map((f) => f.folder || '默认')]))
  const kw = folderSearch.value.trim().toLowerCase()
  const items = [
    { name: '全部', label: '全部目录', count: files.value.length },
    ...names.map((name) => ({
      name,
      label: name,
      count: files.value.filter((f) => (f.folder || '默认') === name).length,
    })),
  ]
  return kw ? items.filter((f) => f.label.toLowerCase().includes(kw)) : items
})

const filteredFiles = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return files.value.filter((f) => {
    const matchFolder = activeFolder.value === '全部' || (f.folder || '默认') === activeFolder.value
    const matchCat = !categoryFilter.value || f.category === categoryFilter.value
    const matchKw = !kw || f.name.toLowerCase().includes(kw) || (f.tags || []).some((t) => t.toLowerCase().includes(kw))
    const dateStr = (f.updatedAt || '').slice(0, 10)
    const matchStart = !startDate.value || (dateStr && dateStr >= startDate.value)
    const matchEnd = !endDate.value || (dateStr && dateStr <= endDate.value)
    return matchFolder && matchCat && matchKw && matchStart && matchEnd
  })
})

const allSelected = computed(
  () => filteredFiles.value.length > 0 && filteredFiles.value.every((f) => selectedIds.value.includes(f.id))
)

function toggleSelectAll(e) {
  if (e.target.checked) selectedIds.value = filteredFiles.value.map((f) => f.id)
  else selectedIds.value = []
}

function toggleSelectOne(id) {
  if (selectedIds.value.includes(id)) selectedIds.value = selectedIds.value.filter((x) => x !== id)
  else selectedIds.value = [...selectedIds.value, id]
}

function resetFilters() {
  keyword.value = ''
  startDate.value = ''
  endDate.value = ''
  categoryFilter.value = ''
}

function addFolder() {
  const name = newFolderName.value.trim()
  if (!name) return
  if (!customFolders.value.includes(name)) customFolders.value.push(name)
  activeFolder.value = name
  newFolderName.value = ''
  creatingFolder.value = false
  emit('notify', { text: `已新建文件夹「${name}」`, type: 'success' })
}

function fileIconMeta(f) {
  if (f.category === '图片') return { icon: mdiFileImageOutline, color: '#f5b841' }
  if (f.category === '视频') return { icon: mdiFileVideoOutline, color: '#c084fc' }
  if (f.category === '音频') return { icon: mdiFileMusicOutline, color: '#38bdf8' }
  if (f.ext === 'json' || f.ext === 'ttl') return { icon: mdiFileCodeOutline, color: '#34d399' }
  if (f.category === '文档') return { icon: mdiFileDocumentOutline, color: '#64b8ff' }
  return { icon: mdiFileOutline, color: '#9bb4ce' }
}

function canSyncEs(f) {
  return ['docx', 'doc', 'pdf', 'json', 'ttl', 'txt', 'md'].includes((f.ext || '').toLowerCase())
}

function persistFiles() {
  saveSharedFiles(files.value)
  emit('updated')
}

function triggerUpload() {
  fileInputRef.value?.click()
}

function onFilesPicked(e) {
  const picked = Array.from(e.target.files || [])
  if (!picked.length) return
  const targetFolder = activeFolder.value === '全部' ? '默认' : activeFolder.value
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  picked.forEach((f) => {
    const ext = f.name.split('.').pop()?.toLowerCase() || 'bin'
    const category = /jpg|jpeg|png|webp|jfif|svg|gif/.test(ext)
      ? '图片'
      : /mp4|mov|webm|avi/.test(ext)
        ? '视频'
        : /wav|mp3|ogg|flac/.test(ext)
          ? '音频'
          : /zip|rar|7z|tar|gz/.test(ext)
            ? '压缩包'
            : /doc|docx|pdf|md|ttl|txt/.test(ext)
              ? '文档'
              : '其他'
    const size =
      f.size >= 1024 * 1024
        ? `${(f.size / 1024 / 1024).toFixed(1)} MB`
        : `${Math.max(1, (f.size / 1024).toFixed(1))} KB`
    files.value.unshift({
      id: `file-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      folder: targetFolder,
      name: f.name,
      ext,
      category,
      size,
      tags: [],
      syncedEs: false,
      updatedAt: now,
      uploader: '超级管理员',
    })
    transferRecords.value.unshift({
      id: `tr-${Date.now()}-${Math.random().toString(16).slice(2, 5)}`,
      name: f.name,
      size,
      folder: targetFolder,
      status: '上传完成',
      progress: 100,
      type: 'done',
    })
  })
  persistFiles()
  e.target.value = ''
  emit('notify', { text: `成功上传 ${picked.length} 个文件至「${targetFolder}」`, type: 'success' })
}

function downloadFile(f) {
  transferRecords.value.unshift({
    id: `tr-dl-${Date.now()}`,
    name: f.name,
    size: f.size,
    folder: f.folder,
    status: '下载完成',
    progress: 100,
    type: 'done',
  })
  emit('notify', { text: `已开始下载「${f.name}」并记录至传输任务`, type: 'success' })
}

function syncToEs(f) {
  if (!canSyncEs(f)) return
  f.syncedEs = true
  persistFiles()
  emit('notify', { text: `已将「${f.name}」全文索引同步至 ES`, type: 'success' })
}

function openRename(f) {
  renameTarget.value = f
  renameInput.value = f.name
}
function confirmRename() {
  if (!renameTarget.value || !renameInput.value.trim()) return
  renameTarget.value.name = renameInput.value.trim()
  persistFiles()
  emit('notify', { text: `文件已重命名为「${renameTarget.value.name}」`, type: 'success' })
  renameTarget.value = null
}

function openTagEdit(f) {
  tagTarget.value = f
  tagInput.value = (f.tags || []).join('，')
}
function confirmTagEdit() {
  if (!tagTarget.value) return
  tagTarget.value.tags = tagInput.value
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  persistFiles()
  emit('notify', { text: `已更新「${tagTarget.value.name}」标签`, type: 'success' })
  tagTarget.value = null
}

function openMove(list) {
  moveTargets.value = list
  moveDestFolder.value = customFolders.value[0] || '默认'
  batchMenuOpen.value = false
}
function confirmMove() {
  const ids = new Set(moveTargets.value.map((x) => x.id))
  files.value.forEach((f) => {
    if (ids.has(f.id)) f.folder = moveDestFolder.value
  })
  persistFiles()
  emit('notify', { text: `已移动 ${ids.size} 个文件至「${moveDestFolder.value}」`, type: 'success' })
  moveTargets.value = []
  selectedIds.value = []
}

function deleteFile(f) {
  files.value = files.value.filter((x) => x.id !== f.id)
  selectedIds.value = selectedIds.value.filter((id) => id !== f.id)
  persistFiles()
  emit('notify', { text: `已删除文件「${f.name}」`, type: 'info' })
}

function batchDownload() {
  const list = files.value.filter((f) => selectedIds.value.includes(f.id))
  list.forEach((f) => {
    transferRecords.value.unshift({
      id: `tr-bdl-${Date.now()}-${f.id}`,
      name: f.name,
      size: f.size,
      folder: f.folder,
      status: '下载完成',
      progress: 100,
      type: 'done',
    })
  })
  batchMenuOpen.value = false
  emit('notify', { text: `已将 ${list.length} 个文件加入下载任务`, type: 'success' })
}

function batchDelete() {
  const count = selectedIds.value.length
  const idSet = new Set(selectedIds.value)
  files.value = files.value.filter((f) => !idSet.has(f.id))
  selectedIds.value = []
  batchMenuOpen.value = false
  persistFiles()
  emit('notify', { text: `已批量删除 ${count} 个文件`, type: 'info' })
}

const currentTransfers = computed(() =>
  transferRecords.value.filter((r) => r.type === transferTab.value)
)
</script>

<template>
  <div class="dc-body">
    <input ref="fileInputRef" type="file" multiple style="display: none" @change="onFilesPicked" />

    <!-- 左侧目录树 -->
    <aside class="dc-tree-aside" aria-label="文件目录">
      <div class="dc-tree-search-row">
        <div class="dc-search-box">
          <input v-model="folderSearch" placeholder="搜索目录" />
          <IconGlyph class="dc-search-icon" :path="mdiMagnify" :size="16" />
        </div>
        <button
          type="button"
          class="dc-btn icon-only"
          title="新建文件夹"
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
          placeholder="输入文件夹名"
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
          @click="activeFolder = f.name; selectedIds = []"
        >
          <span class="dc-tree-item-left">
            <IconGlyph :path="mdiFolderOutline" :size="17" />
            <span class="dc-tree-item-name">{{ f.label }}</span>
          </span>
          <span class="dc-tree-item-count">{{ f.count }}</span>
        </button>
      </div>
    </aside>

    <!-- 右侧内容区 -->
    <div class="dc-main">
      <div class="dc-card-surface">
        <div class="dc-toolbar">
          <div class="dc-toolbar-left">
            <input v-model="keyword" class="dc-input" style="width: 195px" placeholder="文件名 / 标签" />
            <div class="dc-date-range">
              <input v-model="startDate" type="date" aria-label="开始时间" />
              <span>-</span>
              <input v-model="endDate" type="date" aria-label="结束时间" />
            </div>
            <select v-model="categoryFilter" class="dc-select" style="width: 136px">
              <option value="">文件类型</option>
              <option v-for="c in FILE_CATEGORIES" :key="c" :value="c">{{ c }}</option>
            </select>
            <button type="button" class="dc-btn primary icon-only" title="查询">
              <IconGlyph :path="mdiMagnify" :size="18" />
            </button>
            <button type="button" class="dc-btn icon-only" title="重置" @click="resetFilters">
              <IconGlyph :path="mdiRefresh" :size="18" />
            </button>
          </div>

          <div class="dc-toolbar-right">
            <div class="dc-segmented" role="group" aria-label="视图切换">
              <button
                type="button"
                :class="{ active: viewMode === 'list' }"
                title="列表视图"
                @click="viewMode = 'list'"
              >
                <IconGlyph :path="mdiViewListOutline" :size="17" />
              </button>
              <button
                type="button"
                :class="{ active: viewMode === 'grid' }"
                title="网格视图"
                @click="viewMode = 'grid'"
              >
                <IconGlyph :path="mdiViewGridOutline" :size="17" />
              </button>
            </div>

            <div class="dc-dropdown">
              <button
                type="button"
                class="dc-btn"
                :disabled="selectedIds.length === 0"
                @click="batchMenuOpen = !batchMenuOpen"
              >
                <span>批量操作</span>
                <IconGlyph :path="mdiChevronDown" :size="16" />
              </button>
              <div v-if="batchMenuOpen && selectedIds.length > 0" class="dc-dropdown-menu">
                <button type="button" class="dc-dropdown-item" @click="batchDownload">
                  <IconGlyph :path="mdiDownloadOutline" :size="16" />
                  <span>下载</span>
                </button>
                <button
                  type="button"
                  class="dc-dropdown-item"
                  @click="openMove(files.filter((f) => selectedIds.includes(f.id)))"
                >
                  <IconGlyph :path="mdiFolderMoveOutline" :size="16" />
                  <span>移动</span>
                </button>
                <button type="button" class="dc-dropdown-item danger" @click="batchDelete">
                  <IconGlyph :path="mdiDeleteOutline" :size="16" />
                  <span>删除</span>
                </button>
              </div>
            </div>

            <button type="button" class="dc-btn success" @click="transferModalOpen = true">
              <IconGlyph :path="mdiSwapHorizontal" :size="17" />
              <span>传输任务</span>
            </button>

            <button type="button" class="dc-btn primary" @click="triggerUpload">
              <IconGlyph :path="mdiUploadOutline" :size="17" />
              <span>上传</span>
            </button>
          </div>
        </div>

        <!-- 列表视图 -->
        <div v-if="viewMode === 'list'" class="dc-table-wrap">
          <table v-if="filteredFiles.length" class="dc-table">
            <thead>
              <tr>
                <th style="width: 44px">
                  <input type="checkbox" class="dc-checkbox" :checked="allSelected" @change="toggleSelectAll" />
                </th>
                <th>名称</th>
                <th>大小</th>
                <th>标签</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in filteredFiles" :key="row.id">
                <td>
                  <input
                    type="checkbox"
                    class="dc-checkbox"
                    :checked="selectedIds.includes(row.id)"
                    @change="toggleSelectOne(row.id)"
                  />
                </td>
                <td>
                  <div class="dc-name-cell" style="max-width: 460px">
                    <span class="dc-entity-badge" :style="{ '--badge-accent': fileIconMeta(row).color }">
                      <IconGlyph :path="fileIconMeta(row).icon" :size="15" />
                    </span>
                    <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap" :title="row.name">
                      {{ row.name }}
                    </span>
                    <button type="button" class="dc-row-icon-btn" title="重命名" @click="openRename(row)">
                      <IconGlyph :path="mdiPencilOutline" :size="15" />
                    </button>
                  </div>
                </td>
                <td style="white-space: nowrap; color: var(--dc-text-secondary)">{{ row.size }}</td>
                <td>
                  <div style="display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap">
                    <span v-for="tag in row.tags" :key="tag" class="dc-tag info">{{ tag }}</span>
                    <span v-if="row.syncedEs" class="dc-tag success">已入ES</span>
                    <button type="button" class="dc-row-icon-btn" title="编辑标签" @click="openTagEdit(row)">
                      <IconGlyph :path="mdiCogOutline" :size="15" />
                    </button>
                  </div>
                </td>
                <td style="white-space: nowrap; color: var(--dc-text-secondary)">{{ row.updatedAt }}</td>
                <td>
                  <div class="dc-action-group">
                    <button type="button" class="dc-row-icon-btn" title="下载" @click="downloadFile(row)">
                      <IconGlyph :path="mdiDownloadOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="移动" @click="openMove([row])">
                      <IconGlyph :path="mdiFolderMoveOutline" :size="17" />
                    </button>
                    <button
                      type="button"
                      class="dc-row-icon-btn success"
                      :disabled="!canSyncEs(row)"
                      :title="canSyncEs(row) ? '同步到ES' : '仅文档/JSON/TTL支持同步到ES'"
                      @click="syncToEs(row)"
                    >
                      <IconGlyph :path="mdiDatabaseSyncOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn danger" title="删除" @click="deleteFile(row)">
                      <IconGlyph :path="mdiDeleteOutline" :size="17" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-else class="dc-empty">
            <IconGlyph :path="mdiFileOutline" :size="36" />
            <span>当前目录下暂无匹配文件</span>
          </div>
        </div>

        <!-- 网格卡片视图 -->
        <div v-else class="dc-file-grid">
          <div
            v-for="row in filteredFiles"
            :key="row.id"
            class="dc-file-card"
            :class="{ selected: selectedIds.includes(row.id) }"
          >
            <input
              type="checkbox"
              class="dc-checkbox dc-file-card-check"
              :checked="selectedIds.includes(row.id)"
              @change="toggleSelectOne(row.id)"
            />
            <div class="dc-file-thumb">
              <IconGlyph
                :path="fileIconMeta(row).icon"
                :size="38"
                :style="{ color: fileIconMeta(row).color }"
              />
            </div>
            <div class="dc-file-card-name" :title="row.name">{{ row.name }}</div>
            <div class="dc-file-card-meta">
              <span>{{ row.size }}</span>
              <span>{{ row.category }}</span>
            </div>
            <div style="font-size: 14px; color: var(--dc-text-muted); margin-top: 4px">{{ row.updatedAt }}</div>
          </div>
        </div>

        <div class="dc-footer">
          <label style="display: inline-flex; align-items: center; gap: 8px; cursor: pointer">
            <input type="checkbox" class="dc-checkbox" :checked="allSelected" @change="toggleSelectAll" />
            <span>已选择 {{ selectedIds.length }} 个文件</span>
          </label>
          <div class="dc-pager">
            <span>共 {{ filteredFiles.length }} 条</span>
            <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronLeft" :size="16" /></button>
            <button type="button" class="dc-page-btn active">1</button>
            <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronRight" :size="16" /></button>
          </div>
        </div>
      </div>
    </div>

    <!-- 传输任务弹窗 -->
    <div v-if="transferModalOpen" class="dc-modal-backdrop" @click.self="transferModalOpen = false">
      <div class="dc-modal wide">
        <div class="dc-modal-head">
          <h3>传输任务</h3>
          <button type="button" class="dc-row-icon-btn" @click="transferModalOpen = false">
            <IconGlyph :path="mdiClose" :size="18" />
          </button>
        </div>
        <div class="dc-modal-body">
          <div class="dc-toolbar" style="margin-bottom: 4px">
            <div class="dc-subbar-tabs">
              <button
                type="button"
                class="dc-subbar-tab"
                :class="{ active: transferTab === 'downloading' }"
                @click="transferTab = 'downloading'"
              >
                正在下载 <span class="dc-subbar-badge">0</span>
              </button>
              <button
                type="button"
                class="dc-subbar-tab"
                :class="{ active: transferTab === 'uploading' }"
                @click="transferTab = 'uploading'"
              >
                正在上传 <span class="dc-subbar-badge">0</span>
              </button>
              <button
                type="button"
                class="dc-subbar-tab"
                :class="{ active: transferTab === 'done' }"
                @click="transferTab = 'done'"
              >
                传输记录 <span class="dc-subbar-badge">{{ transferRecords.length }}</span>
              </button>
            </div>
            <button
              type="button"
              class="dc-btn danger-ghost sm"
              :disabled="!transferRecords.length"
              @click="transferRecords = []"
            >
              全部删除
            </button>
          </div>

          <div class="dc-table-wrap" style="max-height: 360px">
            <table v-if="currentTransfers.length" class="dc-table">
              <thead>
                <tr>
                  <th>文件名称</th>
                  <th>大小</th>
                  <th>目录</th>
                  <th>状态</th>
                  <th>进度</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="tr in currentTransfers" :key="tr.id">
                  <td>{{ tr.name }}</td>
                  <td>{{ tr.size }}</td>
                  <td>{{ tr.folder }}</td>
                  <td><span class="dc-tag success">{{ tr.status }}</span></td>
                  <td>{{ tr.progress }}%</td>
                  <td>
                    <button
                      type="button"
                      class="dc-row-icon-btn danger"
                      title="移除记录"
                      @click="transferRecords = transferRecords.filter((x) => x.id !== tr.id)"
                    >
                      <IconGlyph :path="mdiDeleteOutline" :size="16" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
            <div v-else class="dc-empty" style="min-height: 180px">暂无传输任务记录</div>
          </div>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn primary" @click="transferModalOpen = false">关闭</button>
        </div>
      </div>
    </div>

    <!-- 重命名弹窗 -->
    <div v-if="renameTarget" class="dc-modal-backdrop" @click.self="renameTarget = null">
      <div class="dc-modal">
        <div class="dc-modal-head">
          <h3>重命名文件</h3>
          <button type="button" class="dc-row-icon-btn" @click="renameTarget = null"><IconGlyph :path="mdiClose" :size="18" /></button>
        </div>
        <div class="dc-modal-body">
          <div class="dc-form-field">
            <label><span class="req">*</span>新文件名</label>
            <input v-model="renameInput" class="dc-input" @keyup.enter="confirmRename" />
          </div>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn" @click="renameTarget = null">取消</button>
          <button type="button" class="dc-btn primary" @click="confirmRename">确定</button>
        </div>
      </div>
    </div>

    <!-- 编辑标签弹窗 -->
    <div v-if="tagTarget" class="dc-modal-backdrop" @click.self="tagTarget = null">
      <div class="dc-modal">
        <div class="dc-modal-head">
          <h3>编辑文件标签 · {{ tagTarget.name }}</h3>
          <button type="button" class="dc-row-icon-btn" @click="tagTarget = null"><IconGlyph :path="mdiClose" :size="18" /></button>
        </div>
        <div class="dc-modal-body">
          <div class="dc-form-field">
            <label>标签（使用逗号分隔）</label>
            <input v-model="tagInput" class="dc-input" placeholder="例如：电子对抗, 开源白皮书, 重点档案" @keyup.enter="confirmTagEdit" />
          </div>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn" @click="tagTarget = null">取消</button>
          <button type="button" class="dc-btn primary" @click="confirmTagEdit">保存</button>
        </div>
      </div>
    </div>

    <!-- 移动文件弹窗 -->
    <div v-if="moveTargets.length" class="dc-modal-backdrop" @click.self="moveTargets = []">
      <div class="dc-modal">
        <div class="dc-modal-head">
          <h3>移动文件（已选 {{ moveTargets.length }} 项）</h3>
          <button type="button" class="dc-row-icon-btn" @click="moveTargets = []"><IconGlyph :path="mdiClose" :size="18" /></button>
        </div>
        <div class="dc-modal-body">
          <div class="dc-form-field">
            <label>目标文件夹</label>
            <select v-model="moveDestFolder" class="dc-select">
              <option v-for="f in folderList.filter((x) => x.name !== '全部')" :key="f.name" :value="f.name">
                {{ f.label }}
              </option>
            </select>
          </div>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn" @click="moveTargets = []">取消</button>
          <button type="button" class="dc-btn primary" @click="confirmMove">确定移动</button>
        </div>
      </div>
    </div>
  </div>
</template>
