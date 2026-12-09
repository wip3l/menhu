<script setup>
import { computed } from 'vue'
import { ElDialog } from 'element-plus'
import { mdiAirplane, mdiFilterOutline, mdiOpenInNew } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import { buildAircraftDossier } from '../../../osint/adsb/queryEngine.js'
import { archiveUrl } from '../../../osint/adsb/model.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  icao: { type: String, default: '' },
  globalTz: { type: Number, default: 1 },
})

const emit = defineEmits(['update:modelValue', 'filterOnly', 'openFullArchive'])

const dossier = computed(() => (props.icao ? buildAircraftDossier(props.icao, props.globalTz) : null))

function close() {
  emit('update:modelValue', false)
}

function handleFilterOnly() {
  if (!dossier.value) return
  emit('filterOnly', dossier.value.ac.icao)
  close()
}

function handleOpenFull() {
  if (!dossier.value) return
  emit('openFullArchive', archiveUrl('aircraft', dossier.value.ac.icao))
  close()
}
</script>

<template>
  <ElDialog
    :model-value="modelValue"
    width="min(600px, calc(100vw - 36px))"
    class="portal-dialog adsb-aircraft-modal"
    align-center
    append-to-body
    :show-close="true"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #header>
      <div v-if="dossier" class="am-header">
        <span class="am-emblem" :style="{ borderColor: `${dossier.color}66`, color: dossier.color, background: `${dossier.color}18` }">
          <IconGlyph :path="mdiAirplane" :size="20" />
        </span>
        <div class="am-title-wrap">
          <div class="am-title-row">
            <strong class="adsb-mono">{{ dossier.ac.icao }}</strong>
            <span> · {{ dossier.ac.typeDesc }} ({{ dossier.ac.reg }})</span>
          </div>
          <div class="am-sub-row">
            <span class="adsb-badge" :class="dossier.ac.isMil ? 'adsb-badge--amber' : 'adsb-badge--sky'">
              {{ dossier.ac.isMil ? '军用 / 政府特种' : '民航商业' }}
            </span>
            <span class="adsb-badge" :class="`adsb-badge--${dossier.callMode.tone}`">{{ dossier.callMode.label }}</span>
            <span class="am-sub-txt">{{ dossier.ac.country }} · {{ dossier.ac.op }}</span>
          </div>
        </div>
      </div>
    </template>

    <div v-if="dossier" class="am-body">
      <div class="am-kv-grid">
        <div class="am-kv">
          <span>ICAO 24位地址</span>
          <strong class="adsb-mono">{{ dossier.ac.icao }}</strong>
        </div>
        <div class="am-kv">
          <span>注册号 / 机型代码</span>
          <strong class="adsb-mono">{{ dossier.ac.reg }} · {{ dossier.ac.type }}</strong>
        </div>
        <div class="am-kv">
          <span>飞机归属国 / 运营单位</span>
          <strong>{{ dossier.ac.country }} · {{ dossier.ac.op }}</strong>
        </div>
        <div class="am-kv">
          <span>历史样本飞行统计</span>
          <strong class="adsb-mono">{{ dossier.totalCount }} 次 · 活跃 {{ dossier.activeDays }} 天 · 均高 {{ dossier.avgAlt.toLocaleString() }} ft</strong>
        </div>
      </div>

      <div class="am-block">
        <div class="am-block-lbl">曾用呼号分布 ({{ dossier.callList.length }} 个)</div>
        <div class="am-tags">
          <span v-for="c in dossier.callList" :key="c.name" class="am-tag adsb-mono">
            {{ c.name }} ×{{ c.count }} ({{ c.pct }}%)
          </span>
        </div>
      </div>

      <div class="am-block">
        <div class="am-block-lbl">涉及航线与活动空域 ({{ dossier.routeList.length }} 条)</div>
        <div class="am-routes">
          <div v-for="r in dossier.routeList" :key="r.name" class="am-route-row">
            <span>{{ r.name }}</span>
            <strong class="adsb-mono">{{ r.count }} 次 ({{ r.pct }}%)</strong>
          </div>
        </div>
      </div>

      <div v-if="dossier.ac.note" class="am-note">
        <strong>行为画像研判：</strong>{{ dossier.ac.note }}
      </div>
    </div>

    <template #footer>
      <div class="am-footer">
        <span class="am-foot-tip">支持保留当前筛选状态快速回查，或进入完整本体档案</span>
        <div class="am-foot-ops">
          <button type="button" class="am-btn" @click="handleFilterOnly">
            <IconGlyph :path="mdiFilterOutline" :size="14" />
            <span>仅看该飞机记录</span>
          </button>
          <button type="button" class="am-btn is-primary" @click="handleOpenFull">
            <IconGlyph :path="mdiOpenInNew" :size="14" />
            <span>打开完整飞机档案</span>
          </button>
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.am-header {
  display: flex;
  align-items: center;
  gap: 11px;
  padding-right: 18px;
}

.am-emblem {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border: 1px solid;
  border-radius: 4px;
}

.am-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.am-title-row {
  font-size: 14.5px;
  font-weight: 600;
  color: #f2f7ff;
}

.am-sub-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.am-sub-txt {
  font-size: 12px;
  color: #9bb1ca;
}

.am-body {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.am-kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid rgba(73, 139, 222, 0.24);
  border-radius: 4px;
  background: #0a1626;
}

.am-kv {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.am-kv span {
  font-size: 11px;
  color: #8a9eb6;
}

.am-kv strong {
  font-size: 12.5px;
  color: #edf5ff;
}

.am-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.am-block-lbl {
  font-size: 11.5px;
  font-weight: 600;
  color: #9bb1ca;
}

.am-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.am-tag {
  padding: 2px 8px;
  border: 1px solid rgba(102, 183, 255, 0.3);
  border-radius: 3px;
  background: rgba(56, 152, 245, 0.12);
  color: #cfe8ff;
  font-size: 11.5px;
}

.am-routes {
  display: grid;
  gap: 5px;
}

.am-route-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 9px;
  border: 1px solid rgba(73, 139, 222, 0.2);
  border-radius: 3px;
  background: #091525;
  font-size: 12px;
  color: #dce9f7;
}

.am-route-row strong {
  color: #7ac4ff;
}

.am-note {
  padding: 8px 11px;
  border: 1px solid rgba(73, 139, 222, 0.22);
  border-left: 3px solid #66b7ff;
  border-radius: 3px;
  background: #081322;
  font-size: 12px;
  line-height: 1.6;
  color: #b7cde4;
}

.am-note strong {
  color: #edf5ff;
}

.am-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.am-foot-tip {
  font-size: 11.5px;
  color: #8a9eb6;
}

.am-foot-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.am-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid #2a4764;
  border-radius: 3px;
  background: #102138;
  color: #cfe0f2;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.am-btn:hover {
  border-color: #66b7ff;
  background: #173050;
  color: #ffffff;
}

.am-btn.is-primary {
  border-color: #3b82f6;
  background: #1f78eb;
  color: #ffffff;
  font-weight: 600;
}

.am-btn.is-primary:hover {
  border-color: #60a5fa;
  background: #2b85fa;
}

@media (max-width: 560px) {
  .am-kv-grid {
    grid-template-columns: 1fr;
  }
}
</style>
