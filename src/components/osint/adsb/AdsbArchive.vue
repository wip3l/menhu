<script setup>
import { computed, ref } from 'vue'
import {
  mdiAirplane,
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
import { buildAirportDossier, flightStats, formatDuration } from '../../../osint/adsb/analysis.js'
import { buildAircraftDossier, SHAPE_META, WEEK_ZH } from '../../../osint/adsb/queryEngine.js'
import { flightProfileChart } from '../../../osint/adsb/charts.js'
import {
  adsbHome,
  airportById,
  airportCodesOf,
  archiveUrl,
  formatClock,
} from '../../../osint/adsb/model.js'

const props = defineProps({
  kind: { type: String, required: true }, // 'flight' | 'airport' | 'aircraft'
  item: { type: Object, required: true },
  previousUrl: { type: String, default: adsbHome },
  globalTz: { type: Number, default: 1 },
})

const emit = defineEmits(['back'])

const isFlight = computed(() => props.kind === 'flight')
const isAirport = computed(() => props.kind === 'airport')
const isAircraft = computed(() => props.kind === 'aircraft')

const mapRef = ref(null)
const mapSectionRef = ref(null)
const chartMinute = ref(null)
const showRawPoints = ref(false)
const acSelectedFlightId = ref('')

// 单架次数据
const stats = computed(() => (isFlight.value ? flightStats(props.item) : null))
const profileOption = computed(() => (isFlight.value ? flightProfileChart(props.item, chartMinute.value ?? props.item.start, props.globalTz) : null))
const flightAirports = computed(() => (isFlight.value ? airportCodesOf(props.item).map(code => airportById[code]).filter(Boolean) : []))

// 机场与基地档案数据
const airportDossier = computed(() => (isAirport.value ? buildAirportDossier(props.item.id) : null))

// 航空器本体档案数据
const aircraftDossier = computed(() => (isAircraft.value ? buildAircraftDossier(props.item.icao, props.globalTz) : null))
const aircraftMapAirports = computed(() => {
  if (!aircraftDossier.value) return []
  return aircraftDossier.value.airports.map(a => airportById[a.code]).filter(Boolean)
})
const aircraftSelectedFlight = computed(() => {
  if (!aircraftDossier.value) return null
  return aircraftDossier.value.sorties.find(s => s.id === acSelectedFlightId.value) || aircraftDossier.value.sorties[0] || null
})
const aircraftWeekdayMax = computed(() => Math.max(1, ...(aircraftDossier.value?.weekdayCounts || [1])))

function formatCoordPair(lon, lat, digits = 2) {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lon >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(digits)}°${ns}, ${Math.abs(lon).toFixed(digits)}°${ew}`
}

const flightKvItems = computed(() => {
  if (!isFlight.value) return []
  const f = props.item
  return [
    { k: '架次编号', v: f.id, mono: true },
    {
      k: '执飞航空器 (ICAO)',
      v: `${f.hex} · ${f.acType} (${f.reg})`,
      href: archiveUrl('aircraft', f.hex),
      mono: true,
    },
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
    { k: '观测日期与时段 (UTC)', v: `${f.sampleDate} ${formatClock(f.start)}–${formatClock(f.end)}`, mono: true },
  ]
})

const airportKvItems = computed(() => {
  if (!isAirport.value || !airportDossier.value) return []
  const ap = airportDossier.value.airport
  return [
    { k: '机场 / 基地代码', v: `${ap.id} / ${ap.iata}`, mono: true },
    { k: '场站全称', v: ap.name },
    { k: '所属国家 / 地区', v: COUNTRY_NAME_MAP[ap.country] || ap.country },
    { k: '基准经纬度', v: formatCoordPair(ap.coords[0], ap.coords[1], 4), mono: true },
    { k: '战略 / 业务定位', v: ap.role },
  ]
})

const aircraftKvItems = computed(() => {
  if (!isAircraft.value || !aircraftDossier.value) return []
  const { ac, topBase, callList, routeList } = aircraftDossier.value
  return [
    { k: 'ICAO 24位地址', v: ac.icao, mono: true },
    { k: '登记注册号', v: ac.reg, mono: true },
    { k: '机型规格', v: `${ac.type} · ${ac.typeDesc}` },
    { k: '登记归属国', v: ac.country },
    { k: '所属部队 / 承运人', v: ac.op },
    {
      k: '高频关联起降基地',
      v: topBase ? `${topBase.code} · ${topBase.name} (${topBase.count}次)` : '无固定公开起降场',
      href: topBase ? archiveUrl('airport', topBase.code) : '',
    },
    { k: '历史使用呼号数', v: `${callList.length} 个`, mono: true },
    { k: '覆盖航线通道数', v: `${routeList.length} 条`, mono: true },
  ]
})

const crumbLabel = computed(() => {
  if (isFlight.value) return '单架次航迹档案'
  if (isAircraft.value) return '物理机体 (ICAO) 本体档案'
  return '机场与基地档案'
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
      <span>开源航迹 · 区域历史飞行检索</span>
      <IconGlyph :path="mdiChevronRight" :size="14" />
      <span aria-current="page">{{ crumbLabel }}</span>
    </nav>

    <!-- ==================== 视图 A：物理机体 (ICAO) 本体档案 ==================== -->
    <template v-if="isAircraft && aircraftDossier">
      <header class="adsb-hero">
        <div class="adsb-heading">
          <span
            class="adsb-emblem"
            :style="{
              borderColor: `${aircraftDossier.color}66`,
              background: `${aircraftDossier.color}1c`,
              color: aircraftDossier.color,
            }"
          >
            <IconGlyph :path="mdiAirplane" :size="24" />
          </span>
          <div>
            <div class="hero-badges">
              <span class="adsb-badge" :class="aircraftDossier.ac.isMil ? 'adsb-badge--amber' : 'adsb-badge--sky'">
                {{ aircraftDossier.ac.isMil ? '军用 / 政府特种航空器' : '民航商业航空器' }}
              </span>
              <span class="adsb-badge" :class="`adsb-badge--${aircraftDossier.callMode.tone}`">
                {{ aircraftDossier.callMode.label }}
              </span>
              <span class="adsb-mono hero-win">{{ OBSERVATION_WINDOW.label }}</span>
            </div>
            <h1>
              <span class="adsb-mono">{{ aircraftDossier.ac.icao }}</span> · {{ aircraftDossier.ac.typeDesc }} ({{ aircraftDossier.ac.reg }})
            </h1>
            <p v-if="aircraftDossier.ac.note">{{ aircraftDossier.ac.note }}</p>
          </div>
        </div>

        <div class="adsb-kv-strip">
          <div v-for="kv in aircraftKvItems" :key="kv.k" class="adsb-kv-item">
            <span class="adsb-kv-k">{{ kv.k }}</span>
            <a v-if="kv.href" class="adsb-link adsb-kv-v" :href="kv.href">↗ {{ kv.v }}</a>
            <span v-else class="adsb-kv-v" :class="{ 'adsb-mono': kv.mono }">{{ kv.v }}</span>
          </div>
        </div>
      </header>

      <!-- 4 格核心航空器指标 -->
      <div class="adsb-metrics">
        <div class="adsb-metric">
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">样本期观测总架次</span>
            <strong class="is-sky">{{ aircraftDossier.totalCount }} 次</strong>
            <span class="adsb-metric-sub">活跃 {{ aircraftDossier.activeDays }} 个观测日</span>
          </div>
        </div>
        <div class="adsb-metric">
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">呼号使用特征</span>
            <strong :class="aircraftDossier.callList.length > 1 ? 'is-amber' : 'is-teal'">
              {{ aircraftDossier.callList.length }} 个呼号
            </strong>
            <span class="adsb-metric-sub">{{ aircraftDossier.callMode.label }}</span>
          </div>
        </div>
        <div class="adsb-metric">
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">平均任务时长</span>
            <strong class="is-teal">{{ formatDuration(aircraftDossier.avgDur) }}</strong>
            <span class="adsb-metric-sub">涉及 {{ aircraftDossier.routeList.length }} 条航线/空域</span>
          </div>
        </div>
        <div class="adsb-metric">
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">常规巡航 / 峰值高度</span>
            <strong class="is-amber">{{ aircraftDossier.avgAlt.toLocaleString() }} ft</strong>
            <span class="adsb-metric-sub">峰值 {{ aircraftDossier.maxAlt.toLocaleString() }} ft</span>
          </div>
        </div>
      </div>

      <!-- 双栏：该机全部历史航迹足迹图 + 呼号/航线/星期画像 -->
      <div class="adsb-grid-12">
        <section class="adsb-col-7 adsb-panel">
          <div class="adsb-panel-head">
            <h2>物理机体历史航迹足迹与回放</h2>
            <span class="adsb-panel-sub">共 {{ aircraftDossier.sorties.length }} 趟历史实测航迹 · 点击航迹或下方列表切换单趟回放</span>
          </div>
          <AdsbTrackMap
            class="archive-map"
            :flights="aircraftDossier.sorties"
            :airports="aircraftMapAirports"
            :selected="aircraftSelectedFlight"
            viewport-key="auto"
            :offset="globalTz"
            allow-multi
            @select="acSelectedFlightId = $event"
          />
        </section>

        <section class="adsb-col-5 adsb-panel">
          <div class="adsb-panel-head">
            <h2>呼号分布、航线结构与活跃节律</h2>
          </div>
          <div class="adsb-panel-body ac-side-stack">
            <div>
              <div class="ac-sec-lbl">呼号使用分布（识别动态换号与静默呼号）</div>
              <div class="ac-bar-list">
                <div v-for="c in aircraftDossier.callList" :key="c.name" class="ac-bar-item">
                  <div class="ac-bar-top">
                    <span class="adsb-mono" style="color:#edf5ff;font-weight:600;">{{ c.name }}</span>
                    <span class="adsb-mono" style="color:#7ac4ff;">{{ c.count }} 次 ({{ c.pct }}%)</span>
                  </div>
                  <div class="adsb-bar-track">
                    <div class="adsb-bar-fill" :style="{ width: `${c.pct}%`, background: aircraftDossier.color }" />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div class="ac-sec-lbl">历史航线与作业空域分布</div>
              <div class="ac-bar-list">
                <div v-for="r in aircraftDossier.routeList" :key="r.name" class="ac-bar-item">
                  <div class="ac-bar-top">
                    <span style="color:#dbeafe;">{{ r.name }}</span>
                    <span class="adsb-mono" style="color:#5fe3cb;">{{ r.count }} 次 ({{ r.pct }}%)</span>
                  </div>
                  <div class="adsb-bar-track">
                    <div class="adsb-bar-fill" :style="{ width: `${r.pct}%`, background: '#17c7bb' }" />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div class="ac-sec-lbl">周内活跃架次分布</div>
              <div class="ac-wk-bars">
                <div v-for="(cnt, wi) in aircraftDossier.weekdayCounts" :key="wi" class="ac-wk-col">
                  <span class="adsb-mono ac-wk-num">{{ cnt || '' }}</span>
                  <div
                    class="ac-wk-rect"
                    :style="{
                      height: `${cnt ? Math.max(8, Math.round((cnt / aircraftWeekdayMax) * 46)) : 3}px`,
                      background: wi >= 5 ? '#f59e0b' : aircraftDossier.color,
                      opacity: cnt ? 1 : 0.2,
                    }"
                  />
                  <span class="ac-wk-lbl">{{ WEEK_ZH[wi].slice(1) }}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- 该机全量历史架次清单 -->
      <section class="adsb-panel">
        <div class="adsb-panel-head">
          <h2>历史执飞架次明细 ({{ aircraftDossier.sorties.length }} 趟)</h2>
          <span class="adsb-panel-sub">点击任一行定位回放，或点击右侧进入单架次深度档案</span>
        </div>
        <div class="adsb-table-scroll">
          <table class="adsb-table">
            <thead>
              <tr>
                <th>架次编号</th>
                <th>日期与星期</th>
                <th>执飞呼号</th>
                <th>航线 / 起降场站</th>
                <th>观测时段</th>
                <th>航迹形态</th>
                <th>均高 / 时长</th>
                <th>档案</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="s in aircraftDossier.sorties"
                :key="s.id"
                class="is-clickable"
                :class="{ 'is-current': aircraftSelectedFlight?.id === s.id }"
                @click="acSelectedFlightId = s.id"
              >
                <td class="adsb-mono" style="font-weight:700;color:#7ac4ff;">{{ s.id }}</td>
                <td class="adsb-mono">{{ s.localDate }} {{ s.localDay }}</td>
                <td class="adsb-mono" style="color:#f2f7ff;font-weight:600;">{{ s.call || '[无呼号]' }}</td>
                <td>{{ s.routeLabel }}</td>
                <td class="adsb-mono">{{ s.localClock }}</td>
                <td>
                  <span class="adsb-badge" :class="`adsb-badge--${SHAPE_META[s.shape]?.tone || 'sky'}`">
                    {{ SHAPE_META[s.shape]?.label }}
                  </span>
                </td>
                <td class="adsb-mono">{{ s.avgAlt.toLocaleString() }} ft · {{ s.dur }}m</td>
                <td>
                  <a class="adsb-button is-primary" :href="archiveUrl('flight', s.id)" @click.stop>
                    架次档案 →
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- ==================== 视图 B：单架次航迹档案 ==================== -->
    <template v-else-if="isFlight && stats">
      <header class="adsb-hero">
        <div class="adsb-heading">
          <span class="adsb-emblem"><IconGlyph :path="mdiChartTimelineVariant" :size="24" /></span>
          <div>
            <div class="hero-badges">
              <span class="adsb-badge" :class="`adsb-badge--${stats.badge.tone}`">{{ stats.badge.text }}</span>
              <span class="adsb-badge" :class="item.mil ? 'adsb-badge--amber' : 'adsb-badge--sky'">
                {{ item.mil ? '军用及特种航空器' : '民航商业航班' }}
              </span>
              <span class="adsb-mono hero-win">{{ item.sampleDate }}</span>
            </div>
            <h1>架次 {{ item.id }} · {{ item.call || '[无呼号]' }}（{{ item.routeLabel }}）</h1>
          </div>
        </div>
        <div class="adsb-controls">
          <a class="adsb-button is-primary" :href="archiveUrl('aircraft', item.hex)">
            <IconGlyph :path="mdiAirplane" :size="15" />机体档案 {{ item.hex }}
          </a>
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
            <a v-if="kv.href" class="adsb-link adsb-kv-v" :class="{ 'adsb-mono': kv.mono }" :href="kv.href">↗ {{ kv.v }}</a>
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
            <span class="adsb-panel-sub">青绿点: 观测起点 · 琥珀点: 观测终点</span>
          </div>
          <AdsbTrackMap
            ref="mapRef"
            class="archive-map"
            :flights="[item]"
            :airports="flightAirports"
            :selected="item"
            viewport-key="auto"
            :offset="globalTz"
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

      <!-- 原始采样轨迹点 -->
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

    <!-- ==================== 视图 C：机场与基地档案 ==================== -->
    <template v-else-if="isAirport && airportDossier">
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

.ac-side-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ac-sec-lbl {
  font-size: 12px;
  font-weight: 600;
  color: #cfe4fa;
  margin-bottom: 7px;
}

.ac-bar-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.ac-bar-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 3px;
}

.ac-wk-bars {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 80px;
  padding: 10px 6px 4px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: #081322;
}

.ac-wk-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
}

.ac-wk-num {
  font-size: 10.5px;
  color: #cfe4fa;
  margin-bottom: 3px;
}

.ac-wk-rect {
  width: 100%;
  max-width: 24px;
  border-radius: 2px 2px 0 0;
}

.ac-wk-lbl {
  margin-top: 4px;
  font-size: 11px;
  color: var(--o-muted);
}
</style>
