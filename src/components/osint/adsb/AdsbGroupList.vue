<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { mdiChevronDown, mdiPlay } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import { SHAPE_META, WEEK_ZH } from '../../../osint/adsb/queryEngine.js'
import { archiveUrl } from '../../../osint/adsb/model.js'

const props = defineProps({
  activeView: { type: String, required: true }, // 'callroute' | 'icao'
  matching: { type: Array, required: true },
  groups: { type: Array, required: true },
  activeZone: { type: Object, default: null },
  focusedGroupKey: { type: String, default: '' },
  selectedFlight: { type: Object, default: null },
})

const emit = defineEmits(['focusGroup', 'playFlight', 'openDossier'])

const listRef = ref(null)
const expandedKeys = ref(new Set())

watch(
  () => [props.activeView, props.groups],
  () => {
    const next = new Set()
    if (props.groups[0]) next.add(props.groups[0].key)
    if (props.focusedGroupKey) next.add(props.focusedGroupKey)
    expandedKeys.value = next
  },
  { immediate: true },
)

watch(() => props.focusedGroupKey, async (key) => {
  if (!key) return
  const next = new Set(expandedKeys.value)
  next.add(key)
  expandedKeys.value = next
  await nextTick()
  const el = listRef.value?.querySelector(`[data-gkey="${CSS.escape(key)}"]`)
  el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
})

const milCount = computed(() => props.matching.filter(f => f.isMil).length)
const listTitle = computed(() => (props.activeView === 'callroute' ? '呼号 + 航线' : '物理机体 (ICAO)'))
const resultCountText = computed(() => (props.activeView === 'callroute'
  ? `${props.groups.length} 组 · ${props.matching.length} 次`
  : `${props.groups.length} 架 · ${props.matching.length} 次（军特 ${milCount.value}）`))

function onHeaderClick(key) {
  const next = new Set(expandedKeys.value)
  const isCurrentlyFocused = props.focusedGroupKey === key
  if (isCurrentlyFocused && next.has(key)) next.delete(key)
  else next.add(key)
  expandedKeys.value = next
  emit('focusGroup', key)
}

function toggleExpandOnly(key) {
  const next = new Set(expandedKeys.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedKeys.value = next
}

function callModeMeta(callList) {
  if (callList.length > 1) return { cls: 'is-amber', text: `动态换号 ${callList.length}` }
  if (callList[0]?.[0] === '[无呼号]') return { cls: 'is-slate', text: '无呼号' }
  return { cls: 'is-teal', text: '固定呼号' }
}

function shortDate(dateStr) {
  return String(dateStr || '').slice(5)
}
</script>

<template>
  <section class="adsb-panel group-drawer">
    <div class="adsb-panel-head gd-head">
      <h2>{{ listTitle }}</h2>
      <span class="adsb-panel-sub adsb-mono" role="status">{{ resultCountText }}</span>
    </div>

    <div ref="listRef" class="gd-scroll">
      <p v-if="!groups.length" class="adsb-empty">当前筛选条件下暂无匹配的观测记录</p>

      <div
        v-for="g in groups"
        :key="g.key"
        :data-gkey="g.key"
        class="gd-item"
        :class="{
          'is-mil': g.isMil,
          'is-focused': focusedGroupKey === g.key,
          'is-open': expandedKeys.has(g.key),
        }"
      >
        <!-- 简洁双行组头（无嵌套盒边框，清爽高扫读性） -->
        <div class="gd-row" @click="onHeaderClick(g.key)">
          <div class="gd-line1">
            <div class="gd-title">
              <i
                class="gd-dot"
                :style="{ background: activeView === 'icao' ? g.color : (g.isMil ? '#f59e0b' : '#38bdf8') }"
              />
              <template v-if="activeView === 'callroute'">
                <strong class="gd-name adsb-truncate">
                  {{ g.first.call || '[无呼号]' }} · {{ g.first.routeLabel }}
                </strong>
              </template>
              <template v-else>
                <button
                  type="button"
                  class="icao-link"
                  :title="`查看 ${g.first.icao} 航空器档案快查`"
                  @click.stop="emit('openDossier', g.first.icao)"
                >{{ g.first.icao }}</button>
                <strong class="gd-name adsb-truncate">{{ g.first.ac.typeDesc }}</strong>
              </template>
            </div>

            <div class="gd-right">
              <span class="gd-cnt adsb-mono" :class="g.isMil ? 'is-amber' : 'is-sky'">{{ g.count }} 次</span>
              <button
                type="button"
                class="gd-chev-btn"
                :aria-expanded="expandedKeys.has(g.key)"
                aria-label="展开或收起明细"
                @click.stop="toggleExpandOnly(g.key)"
              >
                <IconGlyph :path="mdiChevronDown" :size="15" class="gd-chev" />
              </button>
            </div>
          </div>

          <div class="gd-line2">
            <template v-if="activeView === 'callroute'">
              <span class="gd-sub-left">
                主力
                <template v-for="(code, ci) in g.topIcaos" :key="code">
                  <span v-if="ci > 0">、</span>
                  <button
                    type="button"
                    class="icao-link-sm"
                    :title="`查看 ${code} 飞机档案快查`"
                    @click.stop="emit('openDossier', code)"
                  >{{ code }}</button>
                </template>
                <span class="adsb-mono">({{ Math.round((g.topIcaoCnt / g.count) * 100) }}%)</span>
                · {{ g.uniqueIcaoCount }}架
              </span>
              <span class="gd-sub-right adsb-mono">{{ g.timeWindowStr }} · {{ g.obsDays }}天</span>
            </template>

            <template v-else>
              <span class="gd-sub-left adsb-truncate">
                {{ g.first.ac.country }} · {{ g.first.ac.reg }}
                <span class="mini-tag" :class="callModeMeta(g.callList).cls">{{ callModeMeta(g.callList).text }}</span>
              </span>
              <span class="gd-sub-right adsb-mono">{{ g.avgAlt.toLocaleString() }} ft · {{ g.obsDays }}天</span>
            </template>
          </div>
        </div>

        <!-- 展开区：ICAO 呼号/航线摘要 + 紧凑两行单趟明细 -->
        <div v-if="expandedKeys.has(g.key)" class="gd-expand">
          <!-- Callroute 展开补充一行星期与均高 -->
          <div v-if="activeView === 'callroute'" class="gd-expand-meta">
            <span>{{ g.daysStr }}</span>
            <span class="adsb-mono">均高 {{ g.avgAlt.toLocaleString() }} ft · 均留 {{ g.avgDwell }}m</span>
          </div>

          <!-- ICAO 展开结构化信息块：呼号使用 + 航线分布 -->
          <div v-else class="icao-detail-box">
            <div class="id-org">{{ g.first.ac.op }} · {{ g.daysStr }} · 时段 <span class="adsb-mono">{{ g.timeWindowStr }}</span></div>
            <div class="id-row">
              <span class="id-lbl">呼号</span>
              <div class="id-vals">
                <span v-for="[cs, n] in g.callList" :key="cs" class="cs-chip adsb-mono">{{ cs }} ×{{ n }}</span>
              </div>
            </div>
            <div class="id-row">
              <span class="id-lbl">航线</span>
              <div class="id-routes">
                <div v-for="[rtName, n] in g.routeList" :key="rtName" class="id-rt">
                  <span class="adsb-truncate">{{ rtName }}</span>
                  <strong class="adsb-mono">{{ n }}次 ({{ Math.round((n / g.count) * 100) }}%)</strong>
                </div>
              </div>
            </div>
          </div>

          <!-- 单次飞行明细（紧凑 2 行排布，清爽不换行堆叠） -->
          <ul class="sortie-list">
            <li
              v-for="f in g.recs"
              :key="f.id"
              class="sortie-item"
              :class="{ 'is-playing': selectedFlight?.id === f.id }"
            >
              <div class="si-main">
                <div class="si-top">
                  <span class="adsb-mono si-date">{{ shortDate(f.hitDateStr) }} {{ WEEK_ZH[f.hitDays[0]] }}</span>
                  <template v-if="activeView === 'callroute'">
                    <button
                      type="button"
                      class="icao-link-sm"
                      :title="`查看 ${f.icao} 飞机档案快查`"
                      @click.stop="emit('openDossier', f.icao)"
                    >{{ f.icao }}</button>
                    <span class="si-dim adsb-mono">{{ f.ac.reg }}</span>
                  </template>
                  <template v-else>
                    <strong class="adsb-mono si-cs">{{ f.call || '[无呼号]' }}</strong>
                    <span class="si-dim adsb-truncate">{{ f.routeLabel }}</span>
                  </template>
                </div>
                <div class="si-sub adsb-mono">
                  {{ f.id }} · {{ activeZone ? '框内' : '' }}{{ f.hitStartClock }}–{{ f.hitEndClock }} ({{ f.dwellMin }}m) · {{ f.zoneAvgAlt.toLocaleString() }}ft · {{ SHAPE_META[f.shape]?.label }}
                </div>
              </div>

              <div class="si-ops">
                <button
                  type="button"
                  class="si-play-btn"
                  :class="{ 'is-active': selectedFlight?.id === f.id }"
                  @click.stop="emit('playFlight', f)"
                >
                  <IconGlyph :path="mdiPlay" :size="12" />
                  <span>{{ selectedFlight?.id === f.id ? '回放中' : '回放' }}</span>
                </button>
                <a class="si-doc-link" :href="archiveUrl('flight', f.id)" @click.stop>档案</a>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.group-drawer {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.gd-head {
  height: 38px;
  min-height: 38px;
  padding: 0 13px;
  box-sizing: border-box;
}

.gd-scroll {
  height: calc(clamp(500px, 70vh, 690px) + 36px);
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #2f4660 transparent;
}

@media (max-width: 980px) {
  .gd-scroll {
    height: auto;
    max-height: 520px;
  }
}

.gd-item {
  border-bottom: 1px solid rgba(73, 139, 222, 0.14);
  border-left: 2px solid transparent;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.gd-item:last-child {
  border-bottom: 0;
}

.gd-item:hover {
  background: rgba(56, 152, 245, 0.05);
}

.gd-item.is-focused {
  border-left-color: #66b7ff;
  background: rgba(36, 124, 255, 0.09);
}

.gd-item.is-mil.is-focused {
  border-left-color: #f59e0b;
}

.gd-row {
  padding: 10px 12px;
  cursor: pointer;
}

.gd-line1 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.gd-title {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.gd-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.gd-name {
  font-size: 13px;
  font-weight: 600;
  color: #edf5ff;
}

.gd-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.gd-cnt {
  font-size: 12px;
  font-weight: 700;
}

.gd-cnt.is-sky { color: #7ac4ff; }
.gd-cnt.is-amber { color: #fcd34d; }

.gd-chev-btn {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--o-dim);
  cursor: pointer;
}

.gd-chev-btn:hover {
  color: #fff;
  background: rgba(102, 183, 255, 0.14);
}

.gd-chev {
  transition: transform 0.16s ease;
}

.gd-item.is-open .gd-chev {
  transform: rotate(180deg);
  color: #8cc4f8;
}

.gd-line2 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
  padding-left: 14px;
  font-size: 11.5px;
  color: var(--o-muted);
}

.gd-sub-left {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.gd-sub-right {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--o-dim);
}

.icao-link,
.icao-link-sm {
  padding: 0;
  border: 0;
  background: none;
  color: #66b7ff;
  font-family: Consolas, 'JetBrains Mono', monospace;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}

.icao-link {
  font-size: 13px;
}

.icao-link-sm {
  font-size: 11.5px;
}

.icao-link:hover,
.icao-link-sm:hover {
  color: #bae6fd;
  text-decoration: underline;
}

.mini-tag {
  padding: 0 5px;
  border-radius: 2px;
  font-size: 10.5px;
  line-height: 1.6;
  font-weight: 600;
  flex-shrink: 0;
}

.mini-tag.is-amber {
  background: rgba(245, 158, 11, 0.15);
  color: #fcd34d;
}

.mini-tag.is-teal {
  background: rgba(23, 199, 187, 0.14);
  color: #5fe3cb;
}

.mini-tag.is-slate {
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
}

/* 展开区域 */
.gd-expand {
  background: rgba(6, 15, 27, 0.72);
  border-top: 1px solid rgba(73, 139, 222, 0.12);
}

.gd-expand-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 12px 6px 26px;
  border-bottom: 1px dashed rgba(73, 139, 222, 0.14);
  font-size: 11px;
  color: var(--o-dim);
}

.icao-detail-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 12px 8px 26px;
  border-bottom: 1px solid rgba(73, 139, 222, 0.14);
}

.id-org {
  font-size: 11px;
  color: var(--o-muted);
}

.id-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 11px;
}

.id-lbl {
  width: 30px;
  flex-shrink: 0;
  color: var(--o-dim);
  padding-top: 2px;
}

.id-vals {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.cs-chip {
  padding: 1px 6px;
  border: 1px solid rgba(73, 139, 222, 0.24);
  border-radius: 2px;
  background: #0b1829;
  color: #cfe4fa;
  font-size: 10.5px;
}

.id-routes {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.id-rt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--o-text-sub);
}

.id-rt strong {
  color: #7ac4ff;
  flex-shrink: 0;
}

/* 单趟明细 */
.sortie-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.sortie-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 12px 7px 26px;
  border-bottom: 1px solid rgba(73, 139, 222, 0.1);
  transition: background 0.12s ease;
}

.sortie-item:last-child {
  border-bottom: 0;
}

.sortie-item:hover {
  background: rgba(56, 152, 245, 0.07);
}

.sortie-item.is-playing {
  background: rgba(56, 152, 245, 0.16);
  box-shadow: inset 2px 0 0 #66b7ff;
}

.si-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.si-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
}

.si-date {
  color: #dce9f7;
  flex-shrink: 0;
}

.si-cs {
  color: #edf5ff;
  flex-shrink: 0;
}

.si-dim {
  color: var(--o-dim);
  font-size: 11px;
}

.si-sub {
  font-size: 11px;
  color: var(--o-dim);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.si-ops {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}

.si-play-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 8px;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: #0f2036;
  color: var(--o-text-sub);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.si-play-btn:hover {
  border-color: var(--o-accent);
  color: #fff;
  background: #173052;
}

.si-play-btn.is-active {
  border-color: #66b7ff;
  background: rgba(36, 124, 255, 0.28);
  color: #fff;
  font-weight: 600;
}

.si-doc-link {
  font-size: 11px;
  color: var(--o-muted);
}

.si-doc-link:hover {
  color: #66b7ff;
  text-decoration: underline;
}
</style>
