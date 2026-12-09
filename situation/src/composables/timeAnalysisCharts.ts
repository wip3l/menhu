import { computed } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { activityDate, filteredActivitySessions, timeComparison, timeIntervals, type VisibleActivitySession } from '../stores/timeAnalysisStore'

const tooltip = { confine: true, backgroundColor: '#102637', borderColor: '#3b6985', textStyle: { color: '#dcebf5', fontSize: 14 } }
const axis = { axisLabel: { color: '#89a8bd', fontSize: 14 }, axisLine: { lineStyle: { color: '#2d4e66' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: 'rgba(85,135,169,.16)', type: 'dashed' } } }
const base = { animation: false, textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 14 }, tooltip }
type Bucket = { label: string; sessions: VisibleActivitySession[] }
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const monthKey = (date: Date) => `${date.getFullYear()}年${date.getMonth() + 1}月`
const weekKey = (date: Date) => {
  const first = new Date(date.getFullYear(), 0, 1)
  return `${date.getFullYear()}年第${Math.ceil(((date.getTime() - first.getTime()) / 86400000 + first.getDay() + 1) / 7)}周`
}
const periodKey = (session: VisibleActivitySession, mode: string) => {
  const date = activityDate(session.visibleStart)
  if (mode === 'hour') return `${String(date.getHours()).padStart(2, '0')}时`
  if (mode === 'day') return `${date.getMonth() + 1}/${date.getDate()}`
  if (mode === 'week') return weekKey(date)
  if (mode === 'month') return monthKey(date)
  return date.getDay() === 0 || date.getDay() === 6 ? '周末' : '周一至周五'
}
function periodBuckets(mode: string): Bucket[] {
  const sessions = filteredActivitySessions.value
  let labels: string[]
  if (mode === 'hour') labels = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}时`)
  else if (mode === 'weekday') labels = ['周一至周五', '周末']
  else if (mode === 'day' && sessions.length) {
    const first = activityDate(sessions[0].visibleStart)
    const last = activityDate(sessions[sessions.length - 1].visibleStart)
    const cursor = new Date(first.getFullYear(), first.getMonth(), first.getDate())
    labels = []
    while (cursor <= last) { labels.push(`${cursor.getMonth() + 1}/${cursor.getDate()}`); cursor.setDate(cursor.getDate() + 1) }
  } else labels = [...new Set(sessions.map((item) => periodKey(item, mode)))]
  return labels.map((label) => ({ label, sessions: sessions.filter((item) => periodKey(item, mode) === label) }))
}
export const timeDistributionOption = computed<EChartsCoreOption | null>(() => {
  if (!filteredActivitySessions.value.length) return null
  const buckets = periodBuckets(comprehensiveState.distribution)
  return { ...base, grid: { left: 39, right: 13, top: 22, bottom: comprehensiveState.distribution === 'hour' ? 43 : 48 }, xAxis: { ...axis, type: 'category', data: buckets.map((item) => item.label), axisLabel: { color: '#89a8bd', fontSize: 14, interval: comprehensiveState.distribution === 'hour' ? 3 : 'auto', rotate: buckets.length > 9 ? 35 : 0 } }, yAxis: { ...axis, type: 'value', minInterval: 1 }, tooltip: { ...tooltip, formatter: (event: { data: { label: string; value: number } }) => `${event.data.label}<br/>${event.data.value}次活动` }, series: [{ type: 'bar', barMaxWidth: 20, itemStyle: { color: '#459efa', borderRadius: [3, 3, 0, 0] }, emphasis: { itemStyle: { color: '#8fd3ff' } }, data: buckets.map(({label,sessions}) => ({ label, value: sessions.length, sessionIds: sessions.map((item) => item.id) })) }] }
})

export const durationDistributionOption = computed<EChartsCoreOption | null>(() => {
  const sessions = filteredActivitySessions.value
  if (!sessions.length) return null
  const isGap = comprehensiveState.durationView === 'interval'
  const ranges = isGap ? [0, 2, 6, 12, 24, 48, Infinity] : [0, 1, 2, 3, 4, 6, Infinity]
  const items = isGap ? timeIntervals.value.map((item) => ({ hours: item.hours, id: item.sessionId })) : sessions.map((item) => ({ hours: item.visibleEnd - item.visibleStart, id: item.id }))
  const buckets = ranges.slice(0, -1).map((from, index) => {
    const to = ranges[index + 1]
    const included = items.filter((item) => item.hours >= from && item.hours < to)
    return { label: Number.isFinite(to) ? `${from}–${to}小时` : `${from}小时以上`, value: included.length, sessionIds: included.map((item) => item.id) }
  })
  return { ...base, grid: { left: 36, right: 12, top: 18, bottom: 53 }, xAxis: { ...axis, type: 'category', data: buckets.map((item) => item.label), axisLabel: { color: '#89a8bd', fontSize: 14, interval: 0, rotate: 24 } }, yAxis: { ...axis, type: 'value', minInterval: 1 }, tooltip: { ...tooltip, formatter: (event: { data: { label: string; value: number } }) => `${event.data.label}<br/>${event.data.value}次` }, series: [{ type: 'bar', barMaxWidth: 28, itemStyle: { color: isGap ? '#56cabb' : '#459efa', borderRadius: [3, 3, 0, 0] }, data: buckets }] }
})

export const timeTrendOption = computed<EChartsCoreOption | null>(() => {
  const sessions = filteredActivitySessions.value
  if (!sessions.length) return null
  const mode = comprehensiveState.trendView
  const buckets = periodBuckets(mode)
  const isDuration = comprehensiveState.metric === 'duration'
  return { ...base, grid: { left: 36, right: 13, top: 19, bottom: 48 }, xAxis: { ...axis, type: 'category', boundaryGap: false, data: buckets.map((item) => item.label), axisLabel: { color: '#89a8bd', fontSize: 14, rotate: buckets.length > 12 ? 35 : 0, hideOverlap: true } }, yAxis: { ...axis, type: 'value', minInterval: isDuration ? undefined : 1 }, tooltip: { ...tooltip, formatter: (event: { data: { label: string; value: number } }) => `${event.data.label}<br/>${event.data.value}${isDuration ? '小时' : '次活动'}` }, series: [{ type: 'line', smooth: .2, symbol: 'circle', symbolSize: buckets.length > 45 ? 2 : 5, lineStyle: { color: '#56cabb', width: 2 }, itemStyle: { color: '#56cabb' }, areaStyle: { color: 'rgba(86,202,187,.12)' }, data: buckets.map(({label,sessions:items}) => ({ label, value: isDuration ? Number(items.reduce((sum, item) => sum + item.visibleEnd - item.visibleStart, 0).toFixed(1)) : items.length, sessionIds: items.map((item) => item.id) })) }] }
})

export const timeSpaceOption = computed<EChartsCoreOption | null>(() => {
  const sessions = filteredActivitySessions.value
  if (!sessions.length) return null
  const regions = [...new Set(sessions.map((item) => item.region))]
  const parts = ['凌晨', '上午', '下午', '夜间']
  const part = (hour: number) => hour < 6 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : 3
  const cells = regions.flatMap((region, row) => parts.map((label, column) => {
    const items = sessions.filter((item) => item.region === region && part(activityDate(item.visibleStart).getHours()) === column)
    return { name: `${region} · ${label}`, value: [column, row, items.length], label: `${region} · ${label}`, sessionIds: items.map((item) => item.id) }
  }))
  return { ...base, grid: { left: 95, right: 14, top: 16, bottom: 30 }, xAxis: { ...axis, type: 'category', data: parts, splitLine: { show: false } }, yAxis: { ...axis, type: 'category', data: regions, axisLabel: { color: '#a3c4da', fontSize: 14, width: 82, overflow: 'truncate' }, splitLine: { show: false } }, visualMap: { show: false, min: 0, max: Math.max(1, ...cells.map((item) => item.value[2])), inRange: { color: ['#183144', '#285c83', '#459efa', '#a4e3fb'] } }, tooltip: { ...tooltip, formatter: (event: { data: { name: string; value: number[] } }) => `${event.data.name}<br/>${event.data.value[2]}次活动` }, series: [{ type: 'heatmap', data: cells, itemStyle: { borderColor: '#0c1c29', borderWidth: 2 }, label: { show: true, color: '#d9edf9', fontSize: 14, formatter: (event: { data: { value: number[] } }) => String(event.data.value[2]) } }] }
})

export const timeComparisonOption = computed<EChartsCoreOption | null>(() => {
  const groups = timeComparison.value.slice(0, 8)
  if (!groups.length) return null
  return { ...base, grid: { left: 108, right: 28, top: 14, bottom: 23 }, xAxis: { ...axis, type: 'value', minInterval: 1 }, yAxis: { ...axis, type: 'category', data: groups.map((item) => item.name), axisLabel: { color: '#a3c4da', fontSize: 14, width: 96, overflow: 'truncate' }, splitLine: { show: false } }, tooltip: { ...tooltip, formatter: (event: { data: { name: string; value: number; average: number; region: string } }) => `${event.data.name}<br/>${event.data.value}次活动<br/>平均${event.data.average.toFixed(1)}小时<br/>${event.data.region}` }, series: [{ type: 'bar', barMaxWidth: 19, itemStyle: { color: '#bd79d7', borderRadius: [0, 3, 3, 0] }, data: groups.map((item) => ({ name: item.name, value: item.count, average: item.average, region: item.region, sessionIds: item.sessionIds, label: item.name })) }] }
})

export const timePeakDescription = computed(() => {
  const buckets = periodBuckets('hour').sort((a, b) => b.sessions.length - a.sessions.length)
  return buckets[0]?.sessions.length ? `${buckets[0].label}活动${buckets[0].sessions.length}次，${buckets[1]?.label ?? ''}活动${buckets[1]?.sessions.length ?? 0}次` : '当前条件下没有活动记录'
})
export const timeMonthCount = computed(() => new Set(filteredActivitySessions.value.map((item) => monthKey(activityDate(item.visibleStart)))).size)
export const timeDayCount = computed(() => new Set(filteredActivitySessions.value.map((item) => dayKey(activityDate(item.visibleStart)))).size)
