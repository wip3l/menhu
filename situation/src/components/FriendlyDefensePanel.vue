<template>
  <div class="defense-panel-content">
    <div class="defense-scroll">
      <!-- 1. 三层警戒圈设置 -->
      <section class="def-section">
        <header>
          <strong>我方边境警戒圈设置</strong>
          <label class="ring-toggle">
            <input v-model="battleAssessmentState.defense.showRingsOnMap" type="checkbox" @change="persistDefenseConfig" />
            <span>地图显示圈层</span>
          </label>
        </header>
        <div class="ring-sliders">
          <div class="slider-row">
            <div><span class="dot critical"></span>高危禁入圈半径</div>
            <b>{{ battleAssessmentState.defense.rings.criticalKm }} km</b>
            <input
              v-model.number="battleAssessmentState.defense.rings.criticalKm"
              type="range"
              min="20"
              max="80"
              step="5"
              @input="onRingChange"
            />
          </div>
          <div class="slider-row">
            <div><span class="dot alert"></span>警戒圈半径</div>
            <b>{{ battleAssessmentState.defense.rings.alertKm }} km</b>
            <input
              v-model.number="battleAssessmentState.defense.rings.alertKm"
              type="range"
              min="60"
              max="160"
              step="5"
              @input="onRingChange"
            />
          </div>
          <div class="slider-row">
            <div><span class="dot warning"></span>远距预警圈半径</div>
            <b>{{ battleAssessmentState.defense.rings.warningKm }} km</b>
            <input
              v-model.number="battleAssessmentState.defense.rings.warningKm"
              type="range"
              min="120"
              max="300"
              step="10"
              @input="onRingChange"
            />
          </div>
        </div>
      </section>

      <!-- 2. 四维威胁评估权重 -->
      <section class="def-section">
        <header>
          <strong>威胁评估因子权重</strong>
          <button type="button" class="reset-btn" @click="resetDefenseConfig">恢复默认</button>
        </header>
        <div class="weight-grid">
          <label>
            <span>接近我方态势</span>
            <input
              v-model.number="battleAssessmentState.defense.weights.proximity"
              type="number"
              min="0"
              max="100"
              @change="persistDefenseConfig"
            />
          </label>
          <label>
            <span>电磁与静默特征</span>
            <input
              v-model.number="battleAssessmentState.defense.weights.electromagnetic"
              type="number"
              min="0"
              max="100"
              @change="persistDefenseConfig"
            />
          </label>
          <label>
            <span>历史规律偏离度</span>
            <input
              v-model.number="battleAssessmentState.defense.weights.baselineDeviation"
              type="number"
              min="0"
              max="100"
              @change="persistDefenseConfig"
            />
          </label>
          <label>
            <span>开源装备能力</span>
            <input
              v-model.number="battleAssessmentState.defense.weights.platformCapability"
              type="number"
              min="0"
              max="100"
              @change="persistDefenseConfig"
            />
          </label>
        </div>
        <p class="def-note">调整警戒圈半径或权重后，地图圈层与所有目标威胁等级/评分即时重算。</p>
      </section>

      <!-- 3. 我方要地与防空防线列表 -->
      <section class="def-section">
        <header>
          <strong>我方防务要地（{{ battleAssessmentState.defense.assets.length }}）</strong>
          <button type="button" class="add-btn" @click="adding = !adding">
            {{ adding ? '取消' : '+ 新增要地' }}
          </button>
        </header>

        <form v-if="adding" class="add-asset-form" @submit.prevent="submitAsset">
          <input v-model.trim="draft.name" type="text" placeholder="要地名称，如：艾因塞夫拉前沿雷达站" required />
          <div class="add-row">
            <select v-model="draft.type">
              <option value="防空雷达阵地">防空雷达阵地</option>
              <option value="空军基地">空军基地</option>
              <option value="指挥中心">指挥中心</option>
              <option value="战略要地">战略要地</option>
            </select>
            <select v-model="draft.priority">
              <option value="高">高重要度</option>
              <option value="中">中重要度</option>
              <option value="低">低重要度</option>
            </select>
          </div>
          <div class="add-row">
            <input v-model.number="draft.lng" type="number" step="0.01" placeholder="经度 (如 -0.58)" required />
            <input v-model.number="draft.lat" type="number" step="0.01" placeholder="纬度 (如 32.75)" required />
          </div>
          <button type="submit" class="submit-asset-btn">保存并布防到地图</button>
        </form>

        <div class="asset-list">
          <article
            v-for="asset in battleAssessmentState.defense.assets"
            :key="asset.id"
            class="asset-card"
            :class="{ disabled: !asset.enabled }"
          >
            <div class="asset-top">
              <label class="asset-check">
                <input v-model="asset.enabled" type="checkbox" @change="persistDefenseConfig" />
                <strong>{{ asset.name }}</strong>
              </label>
              <span class="priority-tag">{{ asset.type }}</span>
            </div>
            <p>{{ asset.note }}</p>
            <div class="asset-foot">
              <small>{{ asset.lng.toFixed(2) }}°E, {{ asset.lat.toFixed(2) }}°N · 权重 {{ asset.weight }}</small>
              <div class="asset-ops">
                <button type="button" @click="focusCoordinateOnMap(asset.lng, asset.lat)">定位</button>
                <button
                  v-if="battleAssessmentState.defense.assets.length > 1"
                  type="button"
                  class="danger"
                  @click="removeFriendlyAsset(asset.id)"
                >删除</button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import {
  addFriendlyAsset,
  battleAssessmentState,
  focusCoordinateOnMap,
  persistDefenseConfig,
  removeFriendlyAsset,
  resetDefenseConfig,
} from '../stores/battleAssessmentStore'

const adding = ref(false)
const draft = reactive({
  name: '',
  type: '防空雷达阵地',
  priority: '高' as '高' | '中' | '低',
  lng: -0.58,
  lat: 32.75,
})

function onRingChange() {
  const rings = battleAssessmentState.defense.rings
  if (rings.alertKm <= rings.criticalKm + 10) rings.alertKm = rings.criticalKm + 15
  if (rings.warningKm <= rings.alertKm + 15) rings.warningKm = rings.alertKm + 25
  persistDefenseConfig()
}

function submitAsset() {
  if (!draft.name) return
  addFriendlyAsset({
    name: draft.name,
    type: draft.type,
    priority: draft.priority,
    lng: Number(draft.lng),
    lat: Number(draft.lat),
    weight: draft.priority === '高' ? 1.15 : draft.priority === '中' ? 1.0 : 0.9,
    note: '用户自定义我方边境防务重点保卫节点',
  })
  draft.name = ''
  adding.value = false
}
</script>

<style scoped>
.defense-panel-content {
  height: calc(100% - 38px);
  display: flex;
  flex-direction: column;
  min-height: 0;
  font-size: 14px;
}
.defense-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
  scrollbar-width: thin;
  scrollbar-color: #355e79 #0c1924;
}
.def-section {
  margin-bottom: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(71, 140, 190, 0.18);
}
.def-section:last-child {
  border-bottom: 0;
}
.def-section > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.def-section > header strong {
  color: #e0f1fc;
  font-size: 14px;
}
.ring-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #8cb7d1;
  cursor: pointer;
}
.ring-sliders {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.slider-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 4px 8px;
  align-items: center;
}
.slider-row input[type='range'] {
  grid-column: 1 / -1;
  width: 100%;
  accent-color: #54b2eb;
}
.slider-row b {
  color: #8ad3f8;
  font-variant-numeric: tabular-nums;
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 6px;
}
.dot.critical { background: #ff5f73; }
.dot.alert { background: #f3a63b; }
.dot.warning { background: #52b4f2; }

.reset-btn,
.add-btn {
  padding: 3px 8px;
  border-radius: 3px;
  border: 1px solid #355e7a;
  background: #11293b;
  color: #8cd0f4;
  font-size: 14px;
  cursor: pointer;
}
.weight-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.weight-grid label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #9ab7cb;
  font-size: 14px;
}
.weight-grid input {
  height: 28px;
  padding: 0 8px;
  border-radius: 3px;
  border: 1px solid #2e536d;
  background: #0c1b27;
  color: #e4f2fb;
}
.def-note {
  margin: 8px 0 0;
  color: #7c9bb0;
  font-size: 14px;
  line-height: 1.5;
}
.add-asset-form {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px;
  margin-bottom: 10px;
  border-radius: 4px;
  background: #0d202e;
  border: 1px solid #315a75;
}
.add-asset-form input,
.add-asset-form select {
  height: 28px;
  padding: 0 8px;
  border-radius: 3px;
  border: 1px solid #2d516b;
  background: #0a1722;
  color: #e2f1fa;
  font-size: 14px;
}
.add-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.submit-asset-btn {
  height: 30px;
  border-radius: 3px;
  border: 1px solid #4ca4d8;
  background: #1b6594;
  color: #fff;
  cursor: pointer;
}
.asset-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.asset-card {
  padding: 9px 10px;
  border-radius: 4px;
  background: rgba(13, 27, 39, 0.9);
  border: 1px solid rgba(56, 178, 128, 0.35);
}
.asset-card.disabled {
  opacity: 0.55;
  border-color: rgba(70, 124, 165, 0.25);
}
.asset-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.asset-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.asset-check strong {
  color: #e4f3fc;
  font-size: 14px;
}
.priority-tag {
  font-size: 14px;
  padding: 1px 6px;
  border-radius: 2px;
  background: rgba(46, 204, 138, 0.16);
  color: #63e5ae;
}
.asset-card p {
  margin: 5px 0 7px;
  color: #8faac0;
  font-size: 14px;
  line-height: 1.5;
}
.asset-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.asset-foot small {
  color: #799ab2;
  font-size: 14px;
}
.asset-ops {
  display: flex;
  gap: 6px;
}
.asset-ops button {
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid #355d78;
  background: #122b3e;
  color: #8ed1f5;
  font-size: 14px;
  cursor: pointer;
}
.asset-ops button.danger {
  border-color: rgba(255, 104, 121, 0.45);
  color: #ff8e9b;
}
</style>
