<script setup>
import { computed, ref } from 'vue'
import InlineEChart from '../../InlineEChart.vue'
import AdsbTrackMap from './AdsbTrackMap.vue'
import AdsbFlightTable from './AdsbFlightTable.vue'
import { airportHourlyChart } from '../../../osint/adsb/charts.js'
import { airportById, archiveUrl } from '../../../osint/adsb/model.js'

const props = defineProps({
  dossier: { type: Object, required: true },
})

const fleetTab = ref('frequent') // 'frequent' | 'rare'
const selectedFlightId = ref('')
const mapPanelRef = ref(null)

const mc = computed(() => props.dossier.milCivilProfile)
const milOpsEst = computed(() => Math.max(0, Math.round(props.dossier.totalOps * (mc.value.milPct / 100))))
const civOpsEst = computed(() => Math.max(0, props.dossier.totalOps - milOpsEst.value))

const hourlyOption = computed(() => airportHourlyChart(props.dossier.hourlyDep, props.dossier.hourlyArr))

const mapNetwork = computed(() => ({
  hub: props.dossier.airport,
  links: props.dossier.spokes,
}))

const mapAirports = computed(() => {
  const map = new Map([[props.dossier.airport.id, props.dossier.airport]])
  for (const sp of props.dossier.spokes) {
    if (sp.code && airportById[sp.code]) map.set(sp.code, airportById[sp.code])
  }
  return [...map.values()]
})

const fleetRows = computed(() => (fleetTab.value === 'frequent' ? props.dossier.frequentFleet : props.dossier.rareVisitors))

function selectFlight(id) {
  selectedFlightId.value = id
  mapPanelRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <!-- 4 格核心场站指标 -->
  <div class="adsb-metrics">
    <div class="adsb-metric">
      <div class="adsb-metric-body">
        <span class="adsb-metric-lbl">累计保障起降规模</span>
        <strong class="is-sky">{{ dossier.totalOps }} 架次</strong>
        <span class="adsb-metric-sub">离场 {{ dossier.depCnt }} · 进场 {{ dossier.arrCnt }} · 日均 {{ dossier.dailyAvg }}</span>
      </div>
    </div>
    <div class="adsb-metric">
      <div class="adsb-metric-body">
        <span class="adsb-metric-lbl">关联航空器规模</span>
        <strong class="is-teal">{{ dossier.uniqueAc }} 架</strong>
        <span class="adsb-metric-sub">按 ICAO 机码去重统计</span>
      </div>
    </div>
    <div class="adsb-metric">
      <div class="adsb-metric-body">
        <span class="adsb-metric-lbl">主力通航流向</span>
        <strong class="is-sky">{{ dossier.topDirText }}</strong>
        <span class="adsb-metric-sub">{{ dossier.topDirSub }}</span>
      </div>
    </div>
    <div class="adsb-metric">
      <div class="adsb-metric-body">
        <span class="adsb-metric-lbl">典型起降波次窗</span>
        <strong class="is-amber">{{ dossier.peakText }}</strong>
        <span class="adsb-metric-sub">{{ dossier.peakSub }}</span>
      </div>
    </div>
  </div>

  <!-- 第 1 层：军民属性定性 & 常驻空中力量编成 -->
  <div class="adsb-grid-12">
    <section class="adsb-col-5 adsb-panel">
      <div class="adsb-panel-head">
        <h2>军民属性定性与数据归因</h2>
        <span class="adsb-badge" :class="`adsb-badge--${mc.tone}`">{{ mc.classification }}</span>
      </div>
      <div class="adsb-panel-body stack-col">
        <div>
          <div class="ratio-head">
            <span style="color:#fca5a5;font-weight:600;">军用航空器 {{ mc.milPct }}% (约 {{ milOpsEst }} 架次)</span>
            <span style="color:#7ac4ff;font-weight:600;">民航商业 {{ mc.civPct }}% (约 {{ civOpsEst }} 架次)</span>
          </div>
          <div class="adsb-bar-track ratio-bar">
            <div :style="{ width: `${mc.milPct}%`, background: '#ef4444' }" />
            <div :style="{ width: `${mc.civPct}%`, background: '#55abf8' }" />
          </div>
        </div>

        <div>
          <div class="ratio-head">
            <span style="color:#5fe3cb;">航线表直接命中 {{ mc.routeMatchedPct }}%</span>
            <span style="color:#fcd34d;">低空点迹反演归属 {{ mc.lowAltInferredPct }}%</span>
          </div>
          <div class="adsb-bar-track ratio-bar">
            <div :style="{ width: `${mc.routeMatchedPct}%`, background: '#17c7bb' }" />
            <div :style="{ width: `${mc.lowAltInferredPct}%`, background: '#f59e0b' }" />
          </div>
        </div>

        <div class="adsb-rule-box">
          <strong style="color:#f2f7ff;">定性依据：</strong>{{ mc.basis }}
        </div>
      </div>
    </section>

    <section class="adsb-col-7 adsb-panel">
      <div class="adsb-panel-head">
        <h2>常驻与保障空中力量编成画像</h2>
        <span class="adsb-panel-sub">核心机型编成与所属国家 / 部队来源</span>
      </div>
      <div class="adsb-table-scroll">
        <table class="adsb-table">
          <thead>
            <tr>
              <th>单位 / 承运编成</th>
              <th>主力机型</th>
              <th>国家 / 来源</th>
              <th>起降占比</th>
              <th>任务属性说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in mc.forces" :key="f.unit">
              <td class="adsb-wrap" style="font-weight:600;color:#f2f7ff;">{{ f.unit }}</td>
              <td class="adsb-mono adsb-wrap" style="color:#7ac4ff;">{{ f.type }}</td>
              <td class="adsb-wrap">{{ f.country }}</td>
              <td class="adsb-mono" :style="{ color: f.sharePct >= 50 ? '#5fe3cb' : '#fcd34d', fontWeight: 700 }">
                {{ f.sharePct }}%
              </td>
              <td class="adsb-wrap">{{ f.role }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>

  <!-- 第 2 层：对外通航辐射网络 + 高频航线与国别结构 -->
  <div ref="mapPanelRef" class="adsb-grid-12" style="align-items:start;">
    <section class="adsb-col-6 adsb-panel">
      <div class="adsb-panel-head">
        <h2>机场对外通航辐射网络</h2>
        <span class="adsb-panel-sub">青绿点: 本场 · 蓝实线: 民航直连 · 橙虚线: 军机连通</span>
      </div>
      <AdsbTrackMap
        class="airport-net-map"
        :flights="dossier.relatedFlights"
        :airports="mapAirports"
        :selected="dossier.relatedFlights.find(f => f.id === selectedFlightId) || dossier.relatedFlights[0] || null"
        :network="mapNetwork"
        viewport-key="auto"
        :offset="0"
        @select="selectedFlightId = $event"
      />
    </section>

    <section class="adsb-col-6 adsb-panel">
      <div class="adsb-panel-head">
        <h2>高频通航航线与国别结构</h2>
        <span class="adsb-panel-sub">按执飞频次降序 · 点击对端机场可跳转档案</span>
      </div>
      <div class="adsb-panel-body stack-col">
        <div class="route-rank-list">
          <div v-for="r in dossier.routes" :key="r.name" class="route-rank-item">
            <div class="route-rank-top">
              <div class="route-name-grp">
                <span v-if="r.isPrimary" class="adsb-badge adsb-badge--emerald">首要航线</span>
                <span class="adsb-badge" :class="r.kind === '民航直连' ? 'adsb-badge--slate' : 'adsb-badge--amber'">{{ r.kind }}</span>
                <a v-if="r.peer && r.peer !== dossier.airport.id && airportById[r.peer]" class="adsb-link" :href="archiveUrl('airport', r.peer)">
                  {{ r.name }}
                </a>
                <span v-else style="color:#e6f0fc;">{{ r.name }}</span>
              </div>
              <span class="adsb-mono" style="color:#7ac4ff;font-size:11.5px;">{{ r.cnt }} 架次 ({{ r.pct }}%) · 均 {{ r.avgDur }}</span>
            </div>
            <div class="adsb-bar-track">
              <div
                class="adsb-bar-fill"
                :style="{ width: `${r.pct}%`, background: r.kind !== '民航直连' ? '#f59e0b' : r.isPrimary ? '#17c7bb' : '#55abf8' }"
              />
            </div>
          </div>
        </div>

        <div class="country-section">
          <div class="sub-section-title">通航国别占比</div>
          <div class="country-mini-grid">
            <div v-for="c in dossier.countries" :key="c.name" class="country-mini-cell">
              <span>{{ c.name }}</span>
              <strong class="adsb-mono" style="color:#7ac4ff;">{{ c.pct }}%</strong>
            </div>
          </div>
        </div>

        <div v-if="dossier.spokes.length" class="country-section">
          <div class="sub-section-title">对端直连机场 / 基地快览</div>
          <div class="adsb-controls">
            <template v-for="sp in dossier.spokes" :key="sp.label">
              <a
                v-if="sp.code && airportById[sp.code]"
                class="adsb-ap-chip"
                :class="{ 'is-mil': sp.mil }"
                :href="archiveUrl('airport', sp.code)"
              >
                ↗ {{ sp.label }} ({{ sp.cnt }})
              </a>
              <span v-else class="adsb-ap-muted">{{ sp.label }} ({{ sp.cnt }})</span>
            </template>
          </div>
        </div>
      </div>
    </section>
  </div>

  <!-- 第 3 层：日内波次、运营方集中度、机型谱系 -->
  <div class="adsb-three-col">
    <section class="adsb-panel">
      <div class="adsb-panel-head">
        <h2>日内起降波次分布 (UTC 00–23h)</h2>
        <span class="adsb-panel-sub">蓝: 离场 · 绿: 进场</span>
      </div>
      <div class="adsb-panel-body">
        <InlineEChart :option="hourlyOption" :height="176" />
      </div>
    </section>

    <section class="adsb-panel">
      <div class="adsb-panel-head">
        <h2>执飞运营方集中度</h2>
      </div>
      <div class="adsb-panel-body rank-bars">
        <div v-for="o in dossier.operators" :key="o.name">
          <div class="ratio-head">
            <span class="adsb-truncate">{{ o.name }}</span>
            <strong class="adsb-mono" style="color:#7ac4ff;">{{ o.pct }}%</strong>
          </div>
          <div class="adsb-bar-track"><div class="adsb-bar-fill" :style="{ width: `${o.pct}%` }" /></div>
        </div>
      </div>
    </section>

    <section class="adsb-panel">
      <div class="adsb-panel-head">
        <h2>起降航空器机型谱系</h2>
      </div>
      <div class="adsb-panel-body rank-bars">
        <div v-for="t in dossier.aircraftTypes" :key="t.name">
          <div class="ratio-head">
            <span class="adsb-truncate">{{ t.name }}</span>
            <strong class="adsb-mono" style="color:#5fe3cb;">{{ t.pct }}%</strong>
          </div>
          <div class="adsb-bar-track">
            <div class="adsb-bar-fill" :style="{ width: `${t.pct}%`, background: '#17c7bb' }" />
          </div>
        </div>
      </div>
    </section>
  </div>

  <!-- 第 4 层：关联航空器进出频次榜（跳代表架次，不跳航空器个体档案） & 关联架次明细 -->
  <section class="adsb-panel">
    <div class="adsb-panel-head">
      <div class="adsb-panel-head-title">
        <h2>关联航空器进出频次榜</h2>
        <div class="adsb-controls">
          <button type="button" class="adsb-button" :aria-pressed="fleetTab === 'frequent'" @click="fleetTab = 'frequent'">
            高频驻场 ({{ dossier.frequentFleet.length }})
          </button>
          <button type="button" class="adsb-button" :aria-pressed="fleetTab === 'rare'" @click="fleetTab = 'rare'">
            低频访客 ({{ dossier.rareVisitors.length }})
          </button>
        </div>
      </div>
      <span class="adsb-panel-sub">点击右侧按钮查看该机在本场的代表架次航迹档案</span>
    </div>
    <div v-if="fleetRows.length" class="adsb-table-scroll">
      <table class="adsb-table">
        <thead>
          <tr>
            <th>ICAO 机码</th>
            <th>注册号</th>
            <th>机型</th>
            <th>所属单位 / 航司</th>
            <th>周期起降次数</th>
            <th>活动特征备注</th>
            <th>代表架次</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in fleetRows" :key="f.hex">
            <td class="adsb-mono" style="font-weight:700;">
              <a class="adsb-link" :href="archiveUrl('aircraft', f.hex)">{{ f.hex }}</a>
            </td>
            <td class="adsb-mono">{{ f.reg }}</td>
            <td class="adsb-mono" style="color:#7ac4ff;">{{ f.type }}</td>
            <td>{{ f.op }}</td>
            <td class="adsb-mono" style="color:#5fe3cb;font-weight:600;">{{ f.cnt }} 次</td>
            <td class="adsb-wrap">{{ f.note }}</td>
            <td>
              <a v-if="f.sampleFlightId" class="adsb-button is-primary" :href="archiveUrl('flight', f.sampleFlightId)">
                架次 #{{ f.sampleFlightId }} →
              </a>
              <span v-else class="adsb-ap-muted">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="adsb-empty">当前分类下暂无记录</p>
  </section>

  <section v-if="dossier.relatedFlights.length" class="adsb-panel">
    <div class="adsb-panel-head">
      <h2>本场关联历史架次明细</h2>
      <span class="adsb-panel-sub">{{ dossier.relatedFlights.length }} 条记录</span>
    </div>
    <AdsbFlightTable
      :flights="dossier.relatedFlights"
      :selected="selectedFlightId"
      :offset="0"
      allow-focus
      @select="selectFlight"
    />
  </section>
</template>

<style scoped>
.stack-col {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.ratio-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 5px;
  color: #cfe0f2;
}

.ratio-bar {
  display: flex;
  height: 8px;
}

.airport-net-map {
  --adsb-map-height: 310px;
}

.route-rank-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.route-rank-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.route-rank-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.route-name-grp {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 12.5px;
}

.country-section {
  padding-top: 9px;
  border-top: 1px solid var(--o-line);
}

.sub-section-title {
  font-size: 11.5px;
  color: var(--o-muted);
  margin-bottom: 6px;
  font-weight: 600;
}

.country-mini-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 6px;
}

.country-mini-cell {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 9px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: #081322;
  font-size: 11.5px;
}

.rank-bars {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
