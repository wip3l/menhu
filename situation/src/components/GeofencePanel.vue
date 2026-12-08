<template>
  <div class="geofence-panel">
    <div class="gf-toolbar">
      <input v-model.trim="keyword" class="gf-search" type="text" placeholder="搜索电子围栏名称或意图..." />
      <button type="button" class="gf-add-btn" @click="openCreate">+ 新建围栏</button>
    </div>

    <div class="gf-stats">
      <span>共 <strong>{{ decisionLoopState.geofences.length }}</strong> 个围栏</span>
      <span>已开启 <strong>{{ decisionLoopState.geofences.filter((g) => g.visible).length }}</strong> 个</span>
    </div>

    <div class="gf-list">
      <article v-for="gf in filteredGeofences" :key="gf.id" class="gf-card" :class="{ muted: !gf.visible }">
        <header class="gf-card-head">
          <div class="gf-name-wrap" @click="focusGeofence(gf)">
            <span class="gf-swatch" :style="{ background: gf.color }"></span>
            <strong>{{ gf.name }}</strong>
          </div>
          <span class="gf-badge" :class="gf.riskLevel === '高风险' ? 'high' : 'mid'">{{ gf.riskLevel }} · {{ gf.riskScore }}</span>
        </header>
        <p class="gf-intent">{{ gf.intent }}</p>
        <div class="gf-meta">
          <span>类型：{{ gf.type }}</span>
          <span>关联目标：{{ gf.linkedTargetIds.length }} 个</span>
        </div>
        <footer class="gf-actions">
          <button type="button" @click="focusGeofence(gf)">定位</button>
          <button type="button" @click="openLinkModal(gf)">关联电子目标</button>
          <button type="button" @click="toggleGeofenceVisibility(gf.id)">{{ gf.visible ? '隐藏' : '显示' }}</button>
          <button type="button" @click="openEdit(gf)">编辑</button>
          <button type="button" class="danger" @click="removeFence(gf)">删除</button>
        </footer>
      </article>
    </div>

    <!-- 保存区域（新建/编辑）弹窗 -->
    <div v-if="editModalOpen" class="gf-modal-mask" @click.self="editModalOpen = false">
      <div class="gf-modal">
        <header>
          <strong>{{ editingId ? '编辑电子围栏' : '保存区域 · 新建电子围栏' }}</strong>
          <button type="button" @click="editModalOpen = false">×</button>
        </header>
        <div class="gf-form">
          <label>
            <span>名称 *</span>
            <input v-model.trim="form.name" type="text" placeholder="如：东部前沿电子压制监测区" />
          </label>
          <label>
            <span>类型</span>
            <select v-model="form.type">
              <option value="电子围栏">电子围栏</option>
              <option value="任务区域">任务区域</option>
              <option value="防空警戒区">防空警戒区</option>
            </select>
          </label>
          <label>
            <span>风险等级</span>
            <select v-model="form.riskLevel">
              <option value="高风险">高风险</option>
              <option value="中风险">中风险</option>
            </select>
          </label>
          <label>
            <span>监测意图</span>
            <textarea v-model.trim="form.intent" rows="3" placeholder="描述该围栏监测的作战或电磁意图..."></textarea>
          </label>
        </div>
        <footer>
          <button type="button" @click="editModalOpen = false">取消</button>
          <button type="button" class="primary" @click="submitForm">保存区域</button>
        </footer>
      </div>
    </div>

    <!-- 关联电子目标弹窗 -->
    <div v-if="linkModalOpen && linkingFence" class="gf-modal-mask" @click.self="linkModalOpen = false">
      <div class="gf-modal">
        <header>
          <strong>关联电子目标 · {{ linkingFence.name }}</strong>
          <button type="button" @click="linkModalOpen = false">×</button>
        </header>
        <div class="gf-target-checks">
          <label v-for="item in assessedTargets" :key="item.target.id" class="gf-check-row">
            <input type="checkbox" :value="item.target.id" v-model="selectedTargetIds" />
            <span>
              <strong>{{ item.target.id }}</strong> · {{ item.target.model }}
              <small>（{{ item.assessment.threatScore }}分 · {{ item.target.region }}）</small>
            </span>
          </label>
        </div>
        <footer>
          <button type="button" @click="linkModalOpen = false">取消</button>
          <button type="button" class="primary" @click="saveLinkedTargets">保存关联 ({{ selectedTargetIds.length }})</button>
        </footer>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { SharedGeofence } from '../../../src/shared/ew-ontology-store.js'
import { assessedTargets } from '../stores/battleAssessmentStore'
import {
  addGeofence,
  decisionLoopState,
  deleteGeofence,
  focusGeofence,
  toggleGeofenceVisibility,
  updateGeofence,
} from '../stores/decisionLoopStore'

const keyword = ref('')
const editModalOpen = ref(false)
const editingId = ref('')
const form = ref({ name: '', type: '电子围栏', riskLevel: '高风险', intent: '' })

const linkModalOpen = ref(false)
const linkingFence = ref<SharedGeofence | null>(null)
const selectedTargetIds = ref<string[]>([])

const filteredGeofences = computed(() => {
  const kw = keyword.value.toLowerCase()
  if (!kw) return decisionLoopState.geofences
  return decisionLoopState.geofences.filter(
    (g) => g.name.toLowerCase().includes(kw) || g.intent.toLowerCase().includes(kw)
  )
})

function openCreate() {
  editingId.value = ''
  form.value = { name: '', type: '电子围栏', riskLevel: '高风险', intent: '' }
  editModalOpen.value = true
}

function openEdit(gf: SharedGeofence) {
  editingId.value = gf.id
  form.value = { name: gf.name, type: gf.type, riskLevel: gf.riskLevel, intent: gf.intent }
  editModalOpen.value = true
}

function submitForm() {
  if (!form.value.name) {
    ElMessage.warning('请输入电子围栏名称')
    return
  }
  if (editingId.value) {
    updateGeofence(editingId.value, {
      name: form.value.name,
      type: form.value.type,
      riskLevel: form.value.riskLevel,
      intent: form.value.intent,
    })
    ElMessage.success('电子围栏已更新')
  } else {
    addGeofence(form.value)
    ElMessage.success('新电子围栏已绘制至态势地图并持久化')
  }
  editModalOpen.value = false
}

function openLinkModal(gf: SharedGeofence) {
  linkingFence.value = gf
  selectedTargetIds.value = [...gf.linkedTargetIds]
  linkModalOpen.value = true
}

function saveLinkedTargets() {
  if (!linkingFence.value) return
  updateGeofence(linkingFence.value.id, { linkedTargetIds: [...selectedTargetIds.value] })
  linkModalOpen.value = false
  ElMessage.success(`已为「${linkingFence.value.name}」关联 ${selectedTargetIds.value.length} 个电子目标`)
}

function removeFence(gf: SharedGeofence) {
  deleteGeofence(gf.id)
  ElMessage.success(`已删除围栏「${gf.name}」`)
}
</script>

<style scoped>
.geofence-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px 14px;
  height: calc(100% - 44px);
  overflow: hidden;
  color: #e4eef8;
}
.gf-toolbar {
  display: flex;
  gap: 8px;
}
.gf-search {
  flex: 1;
  min-width: 0;
  padding: 6px 10px;
  border-radius: 5px;
  border: 1px solid #2b4563;
  background: #122133;
  color: #e8f3ff;
  font-size: 12px;
}
.gf-add-btn {
  padding: 6px 10px;
  border-radius: 5px;
  border: none;
  background: #4faeff;
  color: #071726;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.gf-stats {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #8fa9c4;
}
.gf-stats strong {
  color: #64b8ff;
}
.gf-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.gf-card {
  padding: 10px 11px;
  border-radius: 6px;
  background: rgba(16, 30, 48, 0.92);
  border: 1px solid #243b57;
}
.gf-card.muted {
  opacity: 0.55;
}
.gf-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.gf-name-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  font-size: 13px;
}
.gf-name-wrap:hover strong {
  color: #64b8ff;
}
.gf-swatch {
  width: 9px;
  height: 9px;
  border-radius: 2px;
  flex-shrink: 0;
}
.gf-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 600;
}
.gf-badge.high {
  background: rgba(255, 79, 97, 0.18);
  color: #ff7c8a;
  border: 1px solid rgba(255, 79, 97, 0.35);
}
.gf-badge.mid {
  background: rgba(255, 200, 61, 0.16);
  color: #ffd56b;
  border: 1px solid rgba(255, 200, 61, 0.35);
}
.gf-intent {
  margin: 6px 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: #a9c0d8;
}
.gf-meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #7c97b3;
  margin-bottom: 8px;
}
.gf-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  border-top: 1px solid #1b314a;
  padding-top: 7px;
}
.gf-actions button {
  padding: 3px 7px;
  border-radius: 4px;
  border: 1px solid #2b4563;
  background: #0d1c2e;
  color: #b7d3ee;
  font-size: 11px;
  cursor: pointer;
}
.gf-actions button:hover {
  border-color: #64b8ff;
  color: #64b8ff;
}
.gf-actions button.danger:hover {
  border-color: #ff5c72;
  color: #ff7c8a;
}

.gf-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(2, 8, 18, 0.68);
  display: flex;
  align-items: center;
  justify-content: center;
}
.gf-modal {
  width: 400px;
  max-width: 92vw;
  background: #0e1e33;
  border: 1px solid #2c4a6e;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.6);
}
.gf-modal header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  border-bottom: 1px solid #1e3550;
  font-size: 14px;
}
.gf-modal header button {
  background: none;
  border: none;
  color: #9bb4cc;
  font-size: 18px;
  cursor: pointer;
}
.gf-form {
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.gf-form label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #b8cde2;
}
.gf-form input,
.gf-form select,
.gf-form textarea {
  padding: 7px 9px;
  border-radius: 5px;
  border: 1px solid #294563;
  background: #091525;
  color: #edf6ff;
  font-size: 12px;
}
.gf-target-checks {
  padding: 12px 14px;
  max-height: 280px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.gf-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 5px;
  background: #0a1728;
  border: 1px solid #1c324c;
  font-size: 12px;
  cursor: pointer;
}
.gf-check-row small {
  color: #8ba5c0;
}
.gf-modal footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid #1e3550;
}
.gf-modal footer button {
  padding: 6px 12px;
  border-radius: 5px;
  border: 1px solid #2c4a6e;
  background: #10233a;
  color: #dceafb;
  font-size: 12px;
  cursor: pointer;
}
.gf-modal footer button.primary {
  background: #64b8ff;
  border-color: #64b8ff;
  color: #061424;
  font-weight: 700;
}
</style>
