<script setup>
import { computed, ref } from 'vue'
import { mdiPlay } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import InlineEChart from '../../InlineEChart.vue'
import { HELP_TIPS, TZ_OPTIONS } from '../../../osint/adsb/data.js'
import { airportById, archiveUrl, formatClock } from '../../../osint/adsb/model.js'
import { ewHourlyChart } from '../../../osint/adsb/charts.js'

const props = defineProps({
  focusType: { type: String, default: 'corridor' }, // 'corridor' | 'zone' | 'ew'
  cluster: { type: Object, default: null },
  ewZone: { type: Object, default: null },
  selectedFlightId: { type: String, default: '' },
  offset: { type: Number, default: 1 },
})

const emit = defineEmits(['playCluster', 'playFlight', 'playEwFlight'])

const poolTab = ref('fleet') // 'fleet' | 'sessions'
const tzShort = computed(() => TZ_OPTIONS.find(t => t.offset === props.offset)?.short || `UTC+${props.offset}`)
const isZone = computed(() => props.focusType === 'zone' && props.cluster?.mode === 'ZONE')

const wavePcts = computed(() => {
  if (!props.cluster) return { am: 0, pm: 0, nt: 0 }
  const { morning, afternoon, night } = props.cluster.waveCounts
  const sum = Math.max(1, morning + afternoon + night)
  const am = Math.round((morning / sum) * 100)
  const pm = Math.round((afternoon / sum) * 100)
  return { am, pm, nt: Math.max(0, 100 - am - pm) }
})

const ganttRows = computed(() => {
  if (!props.cluster) return []
  return props.cluster.flights.map(f => {
    const startLoc = ((f.start + props.offset * 60) % 1440 + 1440) % 1440
    const dur = Math.max(25, Math.min(1440 - startLoc, f.duration))
    return {
      flight: f,
      leftPct: (startLoc / 1440) * 100,
      widthPct: Math.max(3, (dur / 1440) * 100),
      timeSpan: `${formatClock(f.start, props.offset)}–${formatClock(f.end, props.offset)}`,
    }
  })
})

const relaySlots = computed(() => {
  if (!isZone.value || !props.cluster?.relayProfile) return []
  return props.cluster.relayProfile.slots.map((cnt, idx) => {
    const h0 = `${String(Math.floor((idx * 30) / 60)).padStart(2, '0')}:${String((idx * 30) % 60).padStart(2, '0')}`
    const h1 = idx === 47
      ? '24:00'
      : `${String(Math.floor(((idx + 1) * 30) / 60)).padStart(2, '0')}:${String(((idx + 1) * 30) % 60).padStart(2, '0')}`
    const cls = cnt === 0 ? 'empty' : cnt >= 2 ? 'multi' : 'single'
    const label = cnt === 0 ? '零观测执勤空窗' : cnt >= 2 ? `${cnt} 架次重叠接力` : '单机在场执勤'
    return { cls, title: `${h0}–${h1} (${tzShort.value}) · ${label}` }
  })
})

const ewChartOption = computed(() => {
  if (!props.ewZone) return null
  return ewHourlyChart(props.ewZone.activeHours, props.ewZone.ewType === 'JAMMING')
})

function isMilAp(code) {
  return airportById[code]?.nature === 'MILITARY'
}
</script>

<template>
  <!-- 情形 A：电磁干扰区 / 低空盲区诊断 -->
  <div v-if="focusType === 'ew' && ewZone" class="adsb-grid-12">
    <section class="adsb-col-5 adsb-panel">
      <div class="adsb-panel-head">
        <div class="adsb-panel-head-title">
          <h2>{{ ewZone.ewType === 'JAMMING' ? '导航干扰区空域诊断' : '低空覆盖盲区特征核验' }}</h2>
          <span class="adsb-help-wrap">
            <span class="adsb-help-q" tabindex="0">?</span>
            <span class="adsb-help-pop">
              <strong class="pop-title">{{ HELP_TIPS.ew.title }}</strong>
              {{ HELP_TIPS.ew.summary }}
              <ul>
                <li v-for="rule in HELP_TIPS.ew.rules" :key="rule.label">
                  <strong>{{ rule.label }}：</strong>{{ rule.text }}
                </li>
              </ul>
            </span>
          </span>
        </div>
        <span class="adsb-badge" :class="`adsb-badge--${ewZone.tone}`">{{ ewZone.badge }}</span>
      </div>

      <div class="adsb-panel-body detail-stack">
        <div class="detail-headline">{{ ewZone.title }}</div>
        <div class="adsb-rule-box">
          <div><strong class="txt-bright">现象判读：</strong>{{ ewZone.plainSummary }}</div>
          <div class="rule-second"><strong class="txt-teal">防误判提示：</strong>{{ ewZone.preventMisjudge }}</div>
        </div>
        <dl class="adsb-stat-row">
          <div>
            <dt>过境受影响比例</dt>
            <dd class="adsb-mono">{{ ewZone.affectedCount }} / {{ ewZone.passCount }} 架 ({{ ewZone.affectedPct }}%)</dd>
          </div>
          <div>
            <dt>气压 / 卫星高度差峰值</dt>
            <dd class="adsb-mono">{{ ewZone.maxAltDiffFt }}</dd>
          </div>
        </dl>
        <div>
          <div class="mini-chart-head">
            <span>观测时段分布 (UTC 00–23h)</span>
            <span>{{ ewZone.peakNote }}</span>
          </div>
          <InlineEChart v-if="ewChartOption" :option="ewChartOption" :height="128" />
        </div>
      </div>
    </section>

    <section class="adsb-col-7 adsb-panel">
      <div class="adsb-panel-head">
        <h2>过境代表航班证据清单</h2>
        <span class="adsb-panel-sub">共 {{ ewZone.affectedFlights.length }} 组核验记录 · 点击行联动地图回放</span>
      </div>
      <div class="adsb-table-scroll">
        <table class="adsb-table compact-table">
          <thead>
            <tr>
              <th>回放</th>
              <th>呼号 / 机码</th>
              <th>机型 / 运营方</th>
              <th>起讫场站</th>
              <th>观测表现与时刻</th>
              <th>档案</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="af in ewZone.affectedFlights"
              :key="af.flightId"
              class="is-clickable"
              :class="{ 'is-current': selectedFlightId === af.flightId }"
              @click="emit('playEwFlight', ewZone.id, af.flightId)"
            >
              <td class="play-cell" :class="{ 'is-on': selectedFlightId === af.flightId }">
                {{ selectedFlightId === af.flightId ? '● 回放' : '▶ 定位' }}
              </td>
              <td class="adsb-mono">
                <strong class="txt-bright">{{ af.cs }}</strong>
                <small class="adsb-cell-sub">{{ af.hex }}</small>
              </td>
              <td class="adsb-wrap">
                <span class="adsb-mono">{{ af.acType }}</span>
                <small class="adsb-cell-sub">{{ af.op }}</small>
              </td>
              <td>
                <a v-if="airportById[af.originAp]" class="adsb-ap-chip" :class="{ 'is-mil': isMilAp(af.originAp) }" :href="archiveUrl('airport', af.originAp)" @click.stop>
                  {{ af.originAp }}
                </a>
                <span v-else class="adsb-ap-muted">空域</span>
                <span class="ap-arrow">→</span>
                <a v-if="airportById[af.destAp]" class="adsb-ap-chip" :class="{ 'is-mil': isMilAp(af.destAp) }" :href="archiveUrl('airport', af.destAp)" @click.stop>
                  {{ af.destAp }}
                </a>
                <span v-else class="adsb-ap-muted">空域</span>
              </td>
              <td class="adsb-wrap ew-symptom">
                <span>{{ af.symptom }}</span>
                <small class="adsb-cell-sub adsb-mono">{{ af.timeUtc }}</small>
              </td>
              <td>
                <a class="adsb-button is-primary" :href="archiveUrl('flight', af.flightId)" @click.stop>架次 →</a>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>

  <!-- 情形 B：航线走廊 / 战术盘旋区深度剖析 -->
  <div v-else-if="cluster" class="adsb-grid-12">
    <section class="adsb-col-5 adsb-panel">
      <div class="adsb-panel-head">
        <div class="adsb-panel-head-title">
          <h2>{{ isZone ? '战术盘旋区 · 24h 多机接力与执勤空窗' : '航线走廊 · 排班诊断与 24h 波次拆解' }}</h2>
          <span class="adsb-help-wrap">
            <span class="adsb-help-q" tabindex="0">?</span>
            <span class="adsb-help-pop">
              <strong class="pop-title">{{ isZone ? HELP_TIPS.zones.title : HELP_TIPS.corridors.title }}</strong>
              {{ isZone ? HELP_TIPS.zones.summary : HELP_TIPS.corridors.summary }}
              <ul>
                <li v-for="rule in (isZone ? HELP_TIPS.zones.rules : HELP_TIPS.corridors.rules)" :key="rule.label">
                  <strong>{{ rule.label }}：</strong>{{ rule.text }}
                </li>
              </ul>
            </span>
          </span>
        </div>
        <span class="adsb-badge" :class="`adsb-badge--${isZone ? 'amber' : cluster.scheduleMode.tone}`">
          {{ isZone ? cluster.inferredTag : cluster.scheduleMode.tag }}
        </span>
      </div>

      <div class="adsb-panel-body detail-stack">
        <div>
          <div class="detail-headline">{{ cluster.title }}</div>
          <p class="detail-note">{{ cluster.note }}</p>
        </div>

        <div class="adsb-rule-box">
          <template v-if="isZone">
            <div class="zone-kv-line">
              <span>
                <strong class="txt-bright">日内接力覆盖：</strong>
                <strong class="adsb-mono txt-teal">{{ cluster.relayProfile.coveredHours }}h</strong>
                ({{ cluster.relayProfile.coveragePct }}%) · 双机重叠
                <strong class="adsb-mono txt-sky">{{ cluster.relayProfile.overlapHours }}h</strong>
              </span>
              <span class="adsb-mono txt-amber">{{ cluster.hexCount }} 机 / {{ cluster.csCount }} 呼号</span>
            </div>
            <div class="rule-second">
              <strong class="txt-danger">日内执勤空窗 ({{ tzShort }})：</strong>
              主空窗 <strong class="adsb-mono txt-danger-soft">{{ cluster.relayProfile.mainGapText }}</strong>
              <template v-if="cluster.relayProfile.subGapText">
                · 换班间隙 <strong class="adsb-mono txt-amber">{{ cluster.relayProfile.subGapText }}</strong>
              </template>
            </div>
            <div class="rule-second">
              <strong class="txt-bright">周内静默规律：</strong>
              <span class="txt-amber">{{ cluster.relayProfile.silentDaysText }}</span>
            </div>
          </template>
          <template v-else>
            <div><strong class="txt-bright">机-号排班特征：</strong>{{ cluster.scheduleMode.desc }}</div>
            <div class="wave-bar-wrap">
              <div class="wave-bar-labels adsb-mono">
                <span class="txt-sky">早波次 {{ cluster.waveCounts.morning }}趟 ({{ wavePcts.am }}%)</span>
                <span class="txt-teal">午波次 {{ cluster.waveCounts.afternoon }}趟 ({{ wavePcts.pm }}%)</span>
                <span class="txt-amber">晚波次 {{ cluster.waveCounts.night }}趟 ({{ wavePcts.nt }}%)</span>
              </div>
              <div class="adsb-bar-track wave-stacked">
                <div :style="{ width: `${wavePcts.am}%`, background: '#55abf8' }" />
                <div :style="{ width: `${wavePcts.pm}%`, background: '#17c7bb' }" />
                <div :style="{ width: `${wavePcts.nt}%`, background: '#f59e0b' }" />
              </div>
            </div>
          </template>

          <div v-if="cluster.airports.length" class="ap-chip-row">
            <strong class="txt-bright">关联机场/基地：</strong>
            <a
              v-for="code in cluster.airports"
              :key="code"
              class="adsb-ap-chip"
              :class="{ 'is-mil': isMilAp(code) }"
              :href="archiveUrl('airport', code)"
            >
              ↗ {{ code }}
            </a>
          </div>
        </div>

        <!-- 24h 波次甘特图（战术盘旋区顶部叠加 48 槽位接力空窗带） -->
        <div class="adsb-gantt-box">
          <div class="gantt-head adsb-mono">
            <span>{{ isZone ? '合成覆盖 / 单机波次' : '呼号 / 机码' }}</span>
            <div class="gantt-hours"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
            <span class="txt-right">时段 ({{ tzShort }})</span>
          </div>

          <div v-if="isZone" class="relay-row">
            <span class="relay-lbl">∑ 接力与空窗带</span>
            <div class="adsb-relay-grid">
              <div v-for="(slot, idx) in relaySlots" :key="idx" class="adsb-relay-cell" :class="slot.cls" :title="slot.title" />
            </div>
            <span class="adsb-mono relay-legend">绿:重叠 灰:空窗</span>
          </div>

          <div
            v-for="row in ganttRows"
            :key="row.flight.id"
            class="adsb-gantt-row"
            @click="emit('playFlight', cluster.id, row.flight.id)"
          >
            <span class="adsb-mono gantt-name" :class="{ 'is-active': selectedFlightId === row.flight.id }">
              {{ row.flight.callsign }} <small>{{ row.flight.hex }}</small>
            </span>
            <div class="adsb-gantt-track">
              <div
                class="adsb-gantt-bar"
                :style="{
                  left: `${row.leftPct.toFixed(1)}%`,
                  width: `${row.widthPct.toFixed(1)}%`,
                  background: row.flight.mil ? '#f59e0b' : cluster.color,
                  opacity: selectedFlightId === row.flight.id ? 1 : 0.78,
                }"
              />
            </div>
            <span class="adsb-mono gantt-time">{{ row.timeSpan }}</span>
          </div>
        </div>

        <div class="adsb-controls">
          <button type="button" class="adsb-button is-primary" @click="emit('playCluster', cluster.id)">
            <IconGlyph :path="mdiPlay" :size="15" />聚焦地图并播放本{{ isZone ? '区域' : '走廊' }}
          </button>
          <a v-if="cluster.flights[0]" class="adsb-button" :href="archiveUrl('flight', selectedFlightId || cluster.flights[0].id)">
            查看代表架次档案 →
          </a>
        </div>
      </div>
    </section>

    <!-- 右侧：运力轮飞池 ⇄ 历史架次表（不跳航空器个体档案，点击可回放或进入单架次档案） -->
    <section class="adsb-col-7 adsb-panel">
      <div class="adsb-panel-head">
        <div class="adsb-panel-head-title">
          <h2>{{ isZone ? '区域值守运力池与盘旋架次' : '走廊运力轮飞池与历史架次' }}</h2>
          <div class="adsb-controls">
            <button type="button" class="adsb-button" :aria-pressed="poolTab === 'fleet'" @click="poolTab = 'fleet'">
              {{ isZone ? '多机接力值守池' : '一班多机轮飞池' }} ({{ cluster.fleetPool.length }}架)
            </button>
            <button type="button" class="adsb-button" :aria-pressed="poolTab === 'sessions'" @click="poolTab = 'sessions'">
              历史架次明细 ({{ cluster.flights.length }}组)
            </button>
          </div>
        </div>
        <span class="adsb-panel-sub">点击任一行定位回放 · 支持进入单架次与机场档案</span>
      </div>

      <div v-if="poolTab === 'fleet'" class="adsb-table-scroll">
        <table class="adsb-table compact-table">
          <thead>
            <tr>
              <th>机码 / 注册号</th>
              <th>机型 / 运营单位</th>
              <th>执飞呼号</th>
              <th>波次 (早/午/晚)</th>
              <th>趟次与占比</th>
              <th>档案</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="fp in cluster.fleetPool"
              :key="fp.hex"
              class="is-clickable"
              @click="emit('playFlight', cluster.id, fp.sampleFlightId)"
            >
              <td class="adsb-mono">
                <strong class="txt-bright">{{ fp.hex }}</strong>
                <small class="adsb-cell-sub">{{ fp.reg }}</small>
              </td>
              <td class="adsb-wrap">
                <strong class="adsb-mono txt-bright">{{ fp.acType }}</strong>
                <span v-if="fp.isWetLease" class="adsb-badge adsb-badge--amber" style="margin-left:5px;">湿租</span>
                <small class="adsb-cell-sub">{{ fp.operator }}</small>
              </td>
              <td class="adsb-mono adsb-wrap">{{ fp.callsigns.join(' / ') }}</td>
              <td>
                <span class="adsb-wave-mini">
                  <span class="adsb-wave-seg" :class="{ 'on-am': fp.waves.morning > 0 }">早{{ fp.waves.morning }}</span>
                  <span class="adsb-wave-seg" :class="{ 'on-pm': fp.waves.afternoon > 0 }">午{{ fp.waves.afternoon }}</span>
                  <span class="adsb-wave-seg" :class="{ 'on-nt': fp.waves.night > 0 }">晚{{ fp.waves.night }}</span>
                </span>
              </td>
              <td style="min-width:96px;">
                <div class="share-top adsb-mono">
                  <strong class="txt-bright">{{ fp.trips }} 趟</strong>
                  <span>{{ fp.pct }}%</span>
                </div>
                <div class="adsb-bar-track" style="margin-top:3px;">
                  <div class="adsb-bar-fill" :style="{ width: `${fp.pct}%`, background: fp.isWetLease ? '#f59e0b' : '#17c7bb' }" />
                </div>
              </td>
              <td>
                <a class="adsb-button is-primary" :href="archiveUrl('flight', fp.sampleFlightId)" @click.stop>架次 →</a>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="adsb-table-scroll">
        <table class="adsb-table">
          <thead>
            <tr>
              <th>地图回放</th>
              <th>呼号 / 机码</th>
              <th>起降场站</th>
              <th>时段 ({{ tzShort }})</th>
              <th>周期趟次</th>
              <th>档案</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="f in cluster.flights"
              :key="f.id"
              class="is-clickable"
              :class="{ 'is-current': selectedFlightId === f.id }"
              @click="emit('playFlight', cluster.id, f.id)"
            >
              <td class="play-cell" :class="{ 'is-on': selectedFlightId === f.id }">
                {{ selectedFlightId === f.id ? '● 回放中' : '▶ 播放此趟' }}
              </td>
              <td class="adsb-mono">
                <strong class="txt-bright">{{ f.callsign }}</strong>
                <small class="adsb-cell-sub">{{ f.hex }} · {{ f.acType }}</small>
              </td>
              <td>
                <a v-if="f.origin && airportById[f.origin]" class="adsb-ap-chip" :class="{ 'is-mil': isMilAp(f.origin) }" :href="archiveUrl('airport', f.origin)" @click.stop>
                  {{ f.origin }}
                </a>
                <span v-else class="adsb-ap-muted">空域</span>
                <span class="ap-arrow">→</span>
                <a v-if="f.destination && airportById[f.destination]" class="adsb-ap-chip" :class="{ 'is-mil': isMilAp(f.destination) }" :href="archiveUrl('airport', f.destination)" @click.stop>
                  {{ f.destination }}
                </a>
                <span v-else class="adsb-ap-muted">空域</span>
              </td>
              <td class="adsb-mono">{{ formatClock(f.start, offset) }}–{{ formatClock(f.end, offset) }}</td>
              <td class="adsb-mono txt-sky">{{ f.scaledCnt }} 趟</td>
              <td>
                <a class="adsb-button" :href="archiveUrl('flight', f.id)" @click.stop>架次档案</a>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.detail-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-headline {
  font-size: 14px;
  font-weight: 700;
  color: #f2f7ff;
}

.detail-note {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--o-muted);
  line-height: 1.55;
}

.txt-bright { color: #f2f7ff; }
.txt-sky { color: #7ac4ff; }
.txt-teal { color: #5fe3cb; }
.txt-amber { color: #fcd34d; }
.txt-danger { color: #fca5a5; }
.txt-danger-soft { color: #fecaca; }
.txt-right { text-align: right; }

.rule-second {
  margin-top: 5px;
}

.zone-kv-line {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}

.wave-bar-wrap {
  margin-top: 7px;
}

.wave-bar-labels {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  margin-bottom: 4px;
}

.wave-stacked {
  display: flex;
  height: 7px;
}

.ap-chip-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 7px;
  padding-top: 7px;
  border-top: 1px dashed rgba(73, 139, 222, 0.22);
}

.ap-arrow {
  margin: 0 4px;
  color: var(--o-dim);
}

.gantt-head {
  display: grid;
  grid-template-columns: 118px minmax(0, 1fr) 82px;
  gap: 9px;
  font-size: 10.5px;
  color: var(--o-dim);
  margin-bottom: 5px;
}

.gantt-hours {
  display: flex;
  justify-content: space-between;
}

.relay-row {
  display: grid;
  grid-template-columns: 118px minmax(0, 1fr) 82px;
  align-items: center;
  gap: 9px;
  padding: 5px 0 7px;
  margin-bottom: 4px;
  border-bottom: 1px solid rgba(245, 158, 11, 0.3);
}

.relay-lbl {
  font-size: 11px;
  font-weight: 700;
  color: #fde68a;
}

.relay-legend {
  font-size: 10px;
  color: #5fe3cb;
  text-align: right;
}

.gantt-name {
  font-size: 11.5px;
  color: #c5d4e4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gantt-name.is-active {
  color: #ffffff;
  font-weight: 700;
}

.gantt-name small {
  color: var(--o-dim);
  margin-left: 3px;
}

.gantt-time {
  font-size: 10.5px;
  color: #7ac4ff;
  text-align: right;
}

.share-top {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
}

.play-cell {
  color: var(--o-accent);
  font-weight: 600;
}

.play-cell.is-on {
  color: #5fe3cb;
}

.mini-chart-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: var(--o-muted);
  margin-bottom: 4px;
}

.ew-symptom {
  color: #fca5a5;
  font-size: 12px;
}
</style>
