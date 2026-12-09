<script setup>
import { computed } from 'vue'
import { mdiClose } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import {
  TYPECAT_META,
  WEEK_ZH,
  fmtBoxText,
  pad2,
  tzShortLabel,
} from '../../../osint/adsb/queryEngine.js'

const props = defineProps({
  activeZone: { type: Object, default: null },
  activeView: { type: String, required: true }, // 'callroute' | 'icao'
  globalTz: { type: Number, default: 1 },
  matching: { type: Array, required: true },
  groups: { type: Array, required: true },
  focusedGroupKey: { type: String, default: '' },
})

const emit = defineEmits(['focusGroup', 'clearActiveZone'])

const tzText = computed(() => tzShortLabel(props.globalTz))
const boxText = computed(() => (props.activeZone ? fmtBoxText(props.activeZone.box) : ''))

const summary = computed(() => {
  const rows = props.matching
  const totalHits = rows.length
  const milHits = rows.filter(f => f.isMil).length
  const civHits = totalHits - milHits
  const avgDwell = totalHits ? Math.round(rows.reduce((s, f) => s + f.dwellMin, 0) / totalHits) : 0
  const avgAlt = totalHits ? Math.round(rows.reduce((s, f) => s + f.zoneAvgAlt, 0) / totalHits) : 0

  // Callroute 维度：星期分布 + 入区高峰小时
  const weekCounts = [0, 0, 0, 0, 0, 0, 0]
  const hourCounts = new Array(24).fill(0)
  for (const f of rows) {
    f.hitDays.forEach(d => { weekCounts[d] += 1 })
    hourCounts[f.hitStartHour] += 1
  }
  const peakHour = totalHits ? hourCounts.indexOf(Math.max(...hourCounts)) : 0
  const maxWk = Math.max(1, ...weekCounts)
  const weekBars = weekCounts.map((cnt, idx) => ({
    idx,
    label: WEEK_ZH[idx].slice(1),
    count: cnt,
    isWknd: idx >= 5,
    heightPx: cnt ? Math.max(8, Math.round((cnt / maxWk) * 56)) : 3,
  }))

  // ICAO 维度：独立飞机、换号机、归属国与机型构成
  const uniqMil = props.groups.filter(g => g.isMil).length
  const uniqCiv = props.groups.length - uniqMil
  const dynCallAc = props.groups.filter(g => g.callList.length > 1 || g.callList[0]?.[0] === '[无呼号]').length
  const countryMap = new Map()
  const typeMap = new Map()
  for (const g of props.groups) {
    countryMap.set(g.first.ac.country, (countryMap.get(g.first.ac.country) || 0) + g.count)
    const tl = TYPECAT_META[g.first.ac.typeCat]?.short || g.first.ac.typeCat
    typeMap.set(tl, (typeMap.get(tl) || 0) + g.count)
  }
  const countries = [...countryMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({
      name,
      count,
      pct: totalHits ? Math.round((count / totalHits) * 100) : 0,
    }))
  const types = [...typeMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }))

  const topGroups = props.groups.slice(0, 6).map(g => ({
    ...g,
    pct: totalHits ? Math.round((g.count / totalHits) * 100) : 0,
  }))

  return {
    totalHits,
    milHits,
    civHits,
    avgDwell,
    avgAlt,
    peakHourText: `${pad2(peakHour)}:00`,
    weekBars,
    uniqMil,
    uniqCiv,
    dynCallAc,
    topAcCount: props.groups[0]?.count || 0,
    countryCount: countryMap.size,
    countries,
    types,
    topGroups,
  }
})
</script>

<template>
  <section v-if="activeZone" class="zone-stats-panel" :class="activeView === 'icao' ? 'is-icao' : 'is-callroute'">
    <div class="zs-head">
      <div class="zs-title-wrap">
        <div class="zs-title-row">
          <h3>
            {{ activeView === 'callroute' ? '区域航线统计分析' : '区域活跃机体统计分析' }} · {{ activeZone.name }}
          </h3>
          <span class="adsb-badge" :class="activeView === 'callroute' ? 'adsb-badge--sky' : 'adsb-badge--amber'">
            {{ activeView === 'callroute' ? '呼号 + 航线维度' : '物理机体 ICAO 维度' }}
          </span>
        </div>
        <span class="adsb-mono zs-sub">经纬度：{{ boxText }} · 统计时区：{{ tzText }}</span>
      </div>
      <button type="button" class="adsb-button zs-clear-btn" @click="emit('clearActiveZone')">
        <IconGlyph :path="mdiClose" :size="13" />清除区域
      </button>
    </div>

    <p v-if="!summary.totalHits" class="zs-empty">
      当前时间与筛选条件下，该选定区域内暂无命中飞行轨迹。
    </p>

    <template v-else-if="activeView === 'callroute'">
      <!-- Callroute 4 KPI -->
      <div class="zs-kpis">
        <div class="zs-kpi">
          <span class="zs-kpi-k">区域命中总架次</span>
          <strong class="adsb-mono zs-kpi-v is-sky">{{ summary.totalHits }} 次</strong>
          <span class="zs-kpi-s">军/特 {{ summary.milHits }} 次 · 民航 {{ summary.civHits }} 次</span>
        </div>
        <div class="zs-kpi">
          <span class="zs-kpi-k">涉及呼号 + 航线数</span>
          <strong class="adsb-mono zs-kpi-v">{{ groups.length }} 条</strong>
          <span class="zs-kpi-s">按实际框内轨迹归并</span>
        </div>
        <div class="zs-kpi">
          <span class="zs-kpi-k">框内均留 / 均高</span>
          <strong class="adsb-mono zs-kpi-v is-teal">{{ summary.avgDwell }} min</strong>
          <span class="zs-kpi-s">平均高度 {{ summary.avgAlt.toLocaleString() }} ft</span>
        </div>
        <div class="zs-kpi">
          <span class="zs-kpi-k">入区高峰时段</span>
          <strong class="adsb-mono zs-kpi-v is-amber">{{ summary.peakHourText }}</strong>
          <span class="zs-kpi-s">{{ tzText }} 口径</span>
        </div>
      </div>

      <!-- Callroute 双卡主体 -->
      <div class="zs-body">
        <div class="zs-card">
          <div class="zs-card-title">
            <span>区域内高频航线 / 呼号排行</span>
            <span class="zs-hint">点击联动地图高亮</span>
          </div>
          <div class="rank-list">
            <div
              v-for="g in summary.topGroups"
              :key="g.key"
              class="rank-row"
              :class="{ 'is-focused': focusedGroupKey === g.key }"
              @click="emit('focusGroup', g.key)"
            >
              <div class="rank-top">
                <span class="rank-name">
                  <span class="adsb-badge" :class="g.isMil ? 'adsb-badge--amber' : 'adsb-badge--sky'">
                    {{ g.isMil ? '军/特' : '民航' }}
                  </span>
                  <strong>{{ g.first.call || '[无呼号]' }}</strong>
                  <span class="rank-rt">· {{ g.first.routeLabel }}</span>
                </span>
                <strong class="adsb-mono rank-val">{{ g.count }} 次 ({{ g.pct }}%)</strong>
              </div>
              <div class="rank-sub">
                主力执飞 <span class="adsb-mono">{{ g.topIcaos.join('、') }}</span>
                ({{ g.topIcaoCnt }}/{{ g.count }}) · 框内均留 {{ g.avgDwell }}m · 均高 {{ g.avgAlt.toLocaleString() }} ft
              </div>
              <div class="adsb-bar-track">
                <div
                  class="adsb-bar-fill"
                  :style="{ width: `${g.pct}%`, background: g.isMil ? '#f59e0b' : '#38bdf8' }"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="zs-card">
          <div class="zs-card-title">
            <span>区域过境星期分布</span>
            <span class="zs-hint">按 {{ tzText }}</span>
          </div>
          <div class="mini-bars">
            <div v-for="b in summary.weekBars" :key="b.idx" class="mini-bar-col">
              <span class="adsb-mono mini-bar-num">{{ b.count || '' }}</span>
              <div
                class="mini-bar-rect"
                :style="{
                  height: `${b.heightPx}px`,
                  background: b.isWknd ? '#f59e0b' : '#38bdf8',
                  opacity: b.count ? 1 : 0.2,
                }"
              />
              <span class="mini-bar-lbl" :class="{ 'is-wknd': b.isWknd }">{{ b.label }}</span>
            </div>
          </div>
          <p class="zs-footnote">
            统计口径：仅计入实际轨迹穿入所选矩形框且命中查询时间段的观测架次。
          </p>
        </div>
      </div>
    </template>

    <template v-else>
      <!-- ICAO 4 KPI -->
      <div class="zs-kpis">
        <div class="zs-kpi">
          <span class="zs-kpi-k">入区独立飞机数</span>
          <strong class="adsb-mono zs-kpi-v is-amber">{{ groups.length }} 架</strong>
          <span class="zs-kpi-s">军/特 {{ summary.uniqMil }} 架 · 民航 {{ summary.uniqCiv }} 架</span>
        </div>
        <div class="zs-kpi">
          <span class="zs-kpi-k">区域命中总架次</span>
          <strong class="adsb-mono zs-kpi-v is-sky">{{ summary.totalHits }} 次</strong>
          <span class="zs-kpi-s">单机最高 {{ summary.topAcCount }} 次</span>
        </div>
        <div class="zs-kpi">
          <span class="zs-kpi-k">换号 / 无呼号飞机</span>
          <strong class="adsb-mono zs-kpi-v is-teal">{{ summary.dynCallAc }} 架</strong>
          <span class="zs-kpi-s">按物理 ICAO 自动归并</span>
        </div>
        <div class="zs-kpi">
          <span class="zs-kpi-k">涉及飞机归属国</span>
          <strong class="adsb-mono zs-kpi-v">{{ summary.countryCount }} 国</strong>
          <span class="zs-kpi-s">框内均留 {{ summary.avgDwell }}m</span>
        </div>
      </div>

      <!-- ICAO 双卡主体 -->
      <div class="zs-body">
        <div class="zs-card">
          <div class="zs-card-title">
            <span>区域高频到访机体 (ICAO) 排行</span>
            <span class="zs-hint">点击联动地图高亮</span>
          </div>
          <div class="rank-list">
            <div
              v-for="g in summary.topGroups"
              :key="g.key"
              class="rank-row"
              :class="{ 'is-focused': focusedGroupKey === g.key }"
              @click="emit('focusGroup', g.key)"
            >
              <div class="rank-top">
                <span class="rank-name">
                  <span class="ac-dot" :style="{ background: g.color }" />
                  <strong class="adsb-mono">{{ g.first.icao }}</strong>
                  <span class="rank-rt">· {{ g.first.ac.type }} · {{ g.first.ac.country }}</span>
                  <span v-if="g.callList.length > 1" class="adsb-badge adsb-badge--amber">换号</span>
                </span>
                <strong class="adsb-mono rank-val">{{ g.count }} 次 ({{ g.pct }}%)</strong>
              </div>
              <div class="rank-sub">
                {{ g.callList.length }} 个呼号 · {{ g.routeList.length }} 条航线 · 框内均留 {{ g.avgDwell }}m / 均高 {{ g.avgAlt.toLocaleString() }} ft
              </div>
              <div class="adsb-bar-track">
                <div class="adsb-bar-fill" :style="{ width: `${g.pct}%`, background: g.color }" />
              </div>
            </div>
          </div>
        </div>

        <div class="zs-card">
          <div class="zs-card-title">
            <span>入区飞机归属国与机型构成</span>
          </div>
          <div class="country-bars">
            <div v-for="c in summary.countries" :key="c.name" class="country-bar-item">
              <div class="cb-top">
                <span>{{ c.name }}</span>
                <span class="adsb-mono">{{ c.count }} 次 ({{ c.pct }}%)</span>
              </div>
              <div class="adsb-bar-track">
                <div class="adsb-bar-fill" :style="{ width: `${c.pct}%` }" />
              </div>
            </div>
          </div>
          <div class="type-chips">
            <span v-for="t in summary.types" :key="t.name" class="type-chip adsb-mono">
              {{ t.name }} · {{ t.count }}次
            </span>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.zone-stats-panel {
  padding: 12px 14px;
  border: 1px solid var(--o-line);
  border-top: 2px solid #66b7ff;
  border-radius: 4px;
  background: var(--o-fill);
  animation: zsFade 180ms ease;
}

.zone-stats-panel.is-icao {
  border-top-color: #f59e0b;
}

@keyframes zsFade {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.zs-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 10px;
}

.zs-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.zs-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.zs-title-row h3 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: #f2f7ff;
}

.zs-sub {
  font-size: 11.5px;
  color: var(--o-muted);
}

.zs-clear-btn {
  border-color: rgba(248, 113, 113, 0.42) !important;
  background: rgba(239, 68, 68, 0.12) !important;
  color: #fca5a5 !important;
}

.zs-clear-btn:hover {
  border-color: #f87171 !important;
  background: rgba(239, 68, 68, 0.24) !important;
  color: #fff !important;
}

.zs-empty {
  margin: 4px 0 0;
  padding: 12px 0;
  color: var(--o-muted);
  font-size: 12.5px;
}

.zs-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 11px;
}

.zs-kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: #081322;
}

.zs-kpi-k {
  font-size: 11px;
  color: var(--o-muted);
}

.zs-kpi-v {
  font-size: 17px;
  font-weight: 700;
  color: #f2f7ff;
  line-height: 1.25;
}

.zs-kpi-v.is-sky { color: #7ac4ff; }
.zs-kpi-v.is-teal { color: #5fe3cb; }
.zs-kpi-v.is-amber { color: #fcd34d; }

.zs-kpi-s {
  font-size: 11px;
  color: var(--o-dim);
}

.zs-body {
  display: grid;
  grid-template-columns: minmax(0, 1.38fr) minmax(0, 1fr);
  gap: 10px;
}

.zs-card {
  padding: 10px 12px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: #081322;
}

.zs-card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #cfe4fa;
}

.zs-hint {
  font-size: 11px;
  font-weight: 400;
  color: var(--o-dim);
}

.rank-list {
  display: flex;
  flex-direction: column;
}

.rank-row {
  padding: 6px 7px;
  border-radius: 3px;
  border-bottom: 1px dashed rgba(73, 139, 222, 0.16);
  cursor: pointer;
  transition: background 0.14s ease;
}

.rank-row:last-child {
  border-bottom: 0;
}

.rank-row:hover {
  background: rgba(56, 152, 245, 0.12);
}

.rank-row.is-focused {
  background: rgba(56, 152, 245, 0.2);
}

.rank-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}

.rank-name {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  color: #e6f0fc;
}

.rank-rt {
  color: var(--o-text-sub);
}

.rank-val {
  color: #82d3ff;
  white-space: nowrap;
}

.rank-sub {
  margin: 3px 0 5px;
  font-size: 11px;
  color: var(--o-dim);
}

.ac-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.mini-bars {
  display: flex;
  align-items: flex-end;
  gap: 7px;
  height: 92px;
  padding: 12px 4px 2px;
}

.mini-bar-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
}

.mini-bar-num {
  font-size: 10.5px;
  color: #cfe4fa;
  margin-bottom: 3px;
}

.mini-bar-rect {
  width: 100%;
  max-width: 24px;
  border-radius: 2px 2px 0 0;
  min-height: 3px;
}

.mini-bar-lbl {
  font-size: 11px;
  color: var(--o-muted);
  margin-top: 5px;
}

.mini-bar-lbl.is-wknd {
  color: #fcd34d;
}

.zs-footnote {
  margin: 10px 0 0;
  padding-top: 8px;
  border-top: 1px dashed rgba(73, 139, 222, 0.18);
  font-size: 11px;
  line-height: 1.5;
  color: var(--o-dim);
}

.country-bars {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.cb-top {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--o-text-sub);
  margin-bottom: 4px;
}

.type-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed rgba(73, 139, 222, 0.2);
}

.type-chip {
  padding: 2px 7px;
  border: 1px solid rgba(73, 139, 222, 0.28);
  border-radius: 3px;
  background: rgba(56, 152, 245, 0.09);
  color: #b7d7f4;
  font-size: 11px;
}

@media (max-width: 780px) {
  .zs-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .zs-body {
    grid-template-columns: 1fr;
  }
}
</style>
