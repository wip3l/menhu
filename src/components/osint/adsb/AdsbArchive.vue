<script setup>
import { computed, ref } from 'vue'
import {
  mdiAirport,
  mdiArrowLeft,
  mdiChartTimelineVariant,
  mdiChevronRight,
  mdiCrosshairsGps,
} from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import InlineEChart from '../../InlineEChart.vue'
import AdsbTrackMap from './AdsbTrackMap.vue'
import AdsbAirportAnalysis from './AdsbAirportAnalysis.vue'
import { COUNTRY_NAME_MAP, OBSERVATION_WINDOW } from '../../../osint/adsb/data.js'
import { buildAirportDossier, flightStats } from '../../../osint/adsb/analysis.js'
import { flightProfileChart } from '../../../osint/adsb/charts.js'
import {
  adsbHome,
  airportById,
  airportCodesOf,
  archiveUrl,
  formatClock,
} from '../../../osint/adsb/model.js'

const props = defineProps({
  kind: { type: String, required: true }, // 'flight' | 'airport'
  item: { type: Object, required: true },
  previousUrl: { type: String, default: adsbHome },
})

const emit = defineEmits(['back'])

const isFlight = computed(() => props.kind === 'flight')
const mapRef = ref(null)
const mapSectionRef = ref(null)
const chartMinute = ref(null)
const showRawPoints = ref(false)

// 单架次数据
const stats = computed(() => (isFlight.value ? flightStats(props.item) : null))
const profileOption = computed(() => (isFlight.value ? flightProfileChart(props.item, chartMinute.value ?? props.item.start, 0) : null))
const flightAirports = computed(() => (isFlight.value ? airportCodesOf(props.item).map(code => airportById[code]).filter(Boolean) : []))

// 机场与基地档案数据
const airportDossier = computed(() => (!isFlight.value ? buildAirportDossier(props.item.id) : null))

const flightKvItems = computed(() => {
  if (!isFlight.value) return []
  const f = props.item
  return [
    { k: '架次编号', v: `flight_id: ${f.id}`, mono: true },
    { k: '执飞航空器', v: `${f.hex} · ${f.acType} (${f.reg})`, mono: true },
    { k: '所属单位 / 航司', v: `${f.operator} · ${f.countryName}` },
    {
      k: '起飞场站',
      v: f.origin && airportById[f.origin] ? `${f.origin} · ${airportById[f.origin].name}` : '空域首现 / 未公开',
      href: f.origin && airportById[f.origin] ? archiveUrl('airport', f.origin) : '',
    },
    {
      k: '目的场站',
      v: f.destination && airportById[f.destination] ? `${f.destination} · ${airportById[f.destination].name}` : '任务空域 / 未公开',
      href: f.destination && airportById[f.destination] ? archiveUrl('airport', f.destination) : '',
    },
    { k: '观测时段 (UTC)', v: `${f.sampleDate} ${formatClock(f.start)}–${formatClock(f.end)}`, mono: true },
  ]
})

function formatCoordPair(lon, lat, digits = 2) {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lon >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(digits)}°${ns}, ${Math.abs(lon).toFixed(digits)}°${ew}`
}

const airportKvItems = computed(() => {
  if (isFlight.value || !airportDossier.value) return []
  const ap = airportDossier.value.airport
  return [
    { k: '机场 / 基地代码', v: `${ap.id} / ${ap.iata}`, mono: true },
    { k: '场站全称', v: ap.name },
    { k: '所属国家 / 地区', v: COUNTRY_NAME_MAP[ap.country] || ap.country },
    { k: '基准经纬度', v: formatCoordPair(ap.coords[0], ap.coords[1], 4), mono: true },
    { k: '战略 / 业务定位', v: ap.role },
  ]
})

function focusNode(minute) {
  chartMinute.value = minute
  mapRef.value?.seek(minute)
  mapSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <article class="adsb-archive">
    <!-- 面包屑导航 -->
    <nav class="archive-crumb" aria-label="档案路径">
      <a class="adsb-button" :href="previousUrl" @click="emit('back', $event)">
        <IconGlyph :path="mdiArrowLeft" :size="15" />返回上一视图
      </a>
      <span>开源航迹</span>
      <IconGlyph :path="mdiChevronRight" :size="14" />
      <span aria-current="page">{{ isFlight ? '单架次航迹档案' : '机场与基地档案' }}</span>
    </nav>

    <!-- ==================== 视图 A：单架次航迹档案 ==================== -->
    <template v-if="isFlight && stats">
      <header class="adsb-hero">
        <div class="adsb-heading">
          <span class="adsb-emblem"><IconGlyph :path="mdiChartTimelineVariant" :size="24" /></span>
          <div>
            <div class="hero-badges">
              <span class="adsb-badge" :class="`adsb-badge--${stats.badge.tone}`">{{ stats.badge.text }}</span>
              <span class="adsb-badge" :class="item.mil ? 'adsb-badge--amber' : 'adsb-badge--sky'">
                {{ item.mil ? '军用及特种航空器' : '民航商业航班' }}
              </span>
              <span class="adsb-mono hero-win">{{ OBSERVATION_WINDOW.label }}</span>
            </div>
            <h1>架次 #{{ item.id }} · {{ item.callsign }}（{{ item.route }}）</h1>
          </div>
        </div>
        <div class="adsb-controls">
          <a v-if="item.origin && airportById[item.origin]" class="adsb-button" :href="archiveUrl('airport', item.origin)">
            <IconGlyph :path="mdiAirport" :size="15" />起飞场站 {{ item.origin }}
          </a>
          <a
            v-if="item.destination && item.destination !== item.origin && airportById[item.destination]"
            class="adsb-button"
            :href="archiveUrl('airport', item.destination)"
          >
            <IconGlyph :path="mdiAirport" :size="15" />目的场站 {{ item.destination }}
          </a>
        </div>

        <div class="adsb-kv-strip">
          <div v-for="kv in flightKvItems" :key="kv.k" class="adsb-kv-item">
            <span class="adsb-kv-k">{{ kv.k }}</span>
            <a v-if="kv.href" class="adsb-link adsb-kv-v" :href="kv.href">↗ {{ kv.v }}</a>
            <span v-else class="adsb-kv-v" :class="{ 'adsb-mono': kv.mono }">{{ kv.v }}</span>
          </div>
        </div>
      </header>

      <!-- 4 格核心飞行指标 -->
      <div class="adsb-metrics">
        <div class="adsb-metric">
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">观测飞行时长</span>
            <strong class="is-sky">{{ stats.durationText }}</strong>
            <span class="adsb-metric-sub">有效采样点 {{ item.points.length }} 组</span>
          </div>
        </div>
        <div class="adsb-metric">
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">估算航迹里程</span>
            <strong class="is-teal">{{ stats.distance.toLocaleString('zh-CN') }} km</strong>
            <span class="adsb-metric-sub">首末直线度 {{ stats.straightness }}</span>
          </div>
        </div>
        <div class="adsb-metric">
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">最高观测高度</span>
            <strong>{{ item.maxAltitude.toLocaleString('zh-CN') }} ft</strong>
            <span class="adsb-metric-sub">峰值爬升率 +{{ stats.maxClimb.toLocaleString('zh-CN') }} ft/m</span>
          </div>
        </div>
        <div class="adsb-metric">
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">平均 / 峰值地速</span>
            <strong class="is-amber">{{ stats.avgSpeed }} kt</strong>
            <span class="adsb-metric-sub">峰值地速 {{ stats.peakSpeed }} kt</span>
          </div>
        </div>
      </div>

      <!-- 双栏：航迹空间回放 + 高度-地速联合剖面 -->
      <div ref="mapSectionRef" class="adsb-grid-12">
        <section class="adsb-col-7 adsb-panel">
          <div class="adsb-panel-head">
            <h2>航迹空间态势回放</h2>
            <span class="adsb-panel-sub">青绿点: 观测起点 · 琥珀点: 观测终点 · 协调世界时</span>
          </div>
          <AdsbTrackMap
            ref="mapRef"
            class="archive-map"
            :flights="[item]"
            :airports="flightAirports"
            :selected="item"
            viewport-key="auto"
            :offset="0"
            show-endpoints
            @seek="chartMinute = $event"
          />
        </section>

        <section class="adsb-col-5 adsb-panel profile-card">
          <div class="adsb-panel-head">
            <h2>高度-地速联合剖面</h2>
            <span class="adsb-panel-sub">随地图回放同步移动黄色竖线游标</span>
          </div>
          <div class="adsb-panel-body profile-body">
            <InlineEChart v-if="profileOption" :option="profileOption" :height="390" />
          </div>
        </section>
      </div>

      <!-- 航程关键阶段节点 -->
      <section class="adsb-panel">
        <div class="adsb-panel-head">
          <h2>航程关键阶段节点</h2>
          <span class="adsb-panel-sub">点击「定位节点」同步跳转地图与高度剖面时刻</span>
        </div>
        <div class="adsb-table-scroll">
          <table class="adsb-table">
            <thead>
              <tr>
                <th>节点类别</th>
                <th>航程阶段</th>
                <th>观测时刻 (UTC)</th>
                <th>空间坐标</th>
                <th>阶段特征说明</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(node, idx) in stats.nodes" :key="`${node.minute}-${idx}`" class="is-clickable" @click="focusNode(node.minute)">
                <td><span class="adsb-badge" :class="`adsb-badge--${node.tone}`">{{ node.cat }}</span></td>
                <td style="font-weight:600;color:#7ac4ff;">{{ node.step }}</td>
                <td class="adsb-mono">{{ formatClock(node.minute) }} UTC</td>
                <td class="adsb-mono">{{ formatCoordPair(node.coords[0], node.coords[1], 2) }}</td>
                <td class="adsb-wrap">{{ node.desc }}</td>
                <td>
                  <button type="button" class="adsb-button" @click.stop="focusNode(node.minute)">
                    <IconGlyph :path="mdiCrosshairsGps" :size="14" />定位节点
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 全量采样轨迹点明细（可折叠，保持层级干净） -->
      <section class="adsb-panel">
        <div class="adsb-panel-head">
          <div class="adsb-panel-head-title">
            <h2>原始采样轨迹点记录</h2>
            <span class="adsb-badge adsb-badge--slate adsb-mono">{{ item.points.length }} 个观测点</span>
          </div>
          <button type="button" class="adsb-button" @click="showRawPoints = !showRawPoints">
            {{ showRawPoints ? '收起明细表' : '展开全部轨迹点' }}
          </button>
        </div>
        <div v-if="showRawPoints" class="adsb-table-scroll">
          <table class="adsb-table">
            <thead>
              <tr>
                <th>序号</th>
                <th>观测时刻 (UTC)</th>
                <th>经度</th>
                <th>纬度</th>
                <th>气压高度 (ft)</th>
                <th>地速 (kt)</th>
                <th>航向 (°)</th>
                <th>定位</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(pt, idx) in item.points" :key="idx" class="adsb-mono">
                <td>#{{ idx + 1 }}</td>
                <td>{{ formatClock(pt.minute) }}</td>
                <td>{{ pt.coords[0].toFixed(4) }}°</td>
                <td>{{ pt.coords[1].toFixed(4) }}°</td>
                <td>{{ pt.altitude.toLocaleString('zh-CN') }}</td>
                <td>{{ pt.speed }}</td>
                <td>{{ pt.heading }}°</td>
                <td><button type="button" class="adsb-link" @click="focusNode(pt.minute)">定位</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- ==================== 视图 B：机场与基地档案 ==================== -->
    <template v-else-if="airportDossier">
      <header class="adsb-hero">
        <div class="adsb-heading">
          <span class="adsb-emblem" :class="airportDossier.airport.nature === 'MILITARY' ? 'adsb-emblem--amber' : ''">
            <IconGlyph :path="mdiAirport" :size="24" />
          </span>
          <div>
            <div class="hero-badges">
              <span class="adsb-badge" :class="`adsb-badge--${airportDossier.natureInfo.tone}`">
                {{ airportDossier.natureInfo.label }}
              </span>
              <span class="adsb-mono hero-win">{{ OBSERVATION_WINDOW.label }}</span>
            </div>
            <h1>{{ airportDossier.airport.id }} · {{ airportDossier.airport.name }}</h1>
          </div>
        </div>

        <div class="adsb-kv-strip">
          <div v-for="kv in airportKvItems" :key="kv.k" class="adsb-kv-item">
            <span class="adsb-kv-k">{{ kv.k }}</span>
            <span class="adsb-kv-v" :class="{ 'adsb-mono': kv.mono }">{{ kv.v }}</span>
          </div>
        </div>
      </header>

      <AdsbAirportAnalysis :dossier="airportDossier" />
    </template>
  </article>
</template>

<style scoped>
.adsb-archive {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 20px;
}

.archive-crumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  color: var(--o-muted);
  font-size: 12.5px;
}

.hero-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-bottom: 5px;
}

.hero-win {
  font-size: 11.5px;
  color: var(--o-muted);
}

.archive-map {
  --adsb-map-height: 360px;
}

.profile-card {
  display: flex;
  flex-direction: column;
}

.profile-body {
  flex: 1;
  display: flex;
  align-items: center;
}
</style>
