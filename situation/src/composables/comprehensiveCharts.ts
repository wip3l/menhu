import { filteredNetworkRecords, networkCurrentRecord } from '../stores/networkAnalysisStore'
import { communicationDetailRecords } from '../stores/communicationAnalysisStore'
import { communicationShortName, communicationSignalColors, communicationSignalNames } from '../mock/communicationAnalysisData'
import { radarDetailRecords } from '../stores/radarAnalysisStore'
import { filteredAirportRecords } from '../stores/airportAnalysisStore'
import { computed } from 'vue'
import { radarModeColors } from '../mock/comprehensiveAnalysisData'
import { graphic, type EChartsCoreOption } from 'echarts/core'
import type { CustomSeriesRenderItem } from 'echarts'
import { activityBaselines, activityHours, activityState, formatActivityTime } from '../stores/activityAnalysisStore'
import { analysisSourceAlert, analysisStartHour, analysisTargets, comprehensiveState, filteredActivityObservations, filteredCommunicationIntervals, filteredRadarIntervals } from '../stores/comprehensiveAnalysisStore'
import { filteredActivitySessions, timeRangeLabel } from '../stores/timeAnalysisStore'
import { regionSessions } from '../stores/regionAnalysisStore'
import { filteredTrajectorySessions } from '../stores/trajectoryAnalysisStore'

export type AnalysisSelection = { hour?: number; targetId?: string; sessionIds?: string[]; label?: string; trajectoryId?: string; routeId?: string; pointHour?: number }
const colors = ['#459efa', '#56cabb', '#bd79d7', '#ee647c', '#e8bb64']
const modeColors: Record<string, string> = { ...radarModeColors, 固定脉冲间隔: colors[0], 参差脉冲间隔: colors[1], 抖动脉冲间隔: colors[4] }
const tooltip = { confine: true, backgroundColor: '#102637', borderColor: '#3b6985', textStyle: { color: '#dcebf5', fontSize: 14 } }
const base = { animation: false, textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 14 }, tooltip }
const axisStyle = { axisLabel: { color: '#89a8bd', fontSize: 14 }, axisLine: { lineStyle: { color: '#2d4e66' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: 'rgba(85,135,169,.16)', type: 'dashed' } } }
const timeLabel = (value: number) => {
  const time = new Date(activityHours[0].time.getTime() + value * 3600000)
  return `${comprehensiveState.hours > 72 ? `${time.getMonth() + 1}月${time.getDate()}日 ` : ''}${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`
}
export const analysisTimeText = (hour: number) => {
  const time = new Date(activityHours[0].time.getTime() + hour * 3600000)
  return `${time.getMonth() + 1}月${time.getDate()}日 ${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`
}
const timeAxis = () => ({ ...axisStyle, type: 'value', min: analysisStartHour.value, max: 72, splitNumber: 5, axisLabel: { color: '#89a8bd', fontSize: 14, formatter: timeLabel } })
function renderInterval(color: string): CustomSeriesRenderItem {
  return (params, api) => {
    const row = Number(api.value(2))
    const start = api.coord([Number(api.value(0)), row])
    const end = api.coord([Number(api.value(1)), row])
    const height = Math.min(23, Math.abs((api.size!([0, 1]) as number[])[1]) * .58)
    const coord = params.coordSys as unknown as { x: number; y: number; width: number; height: number }
    const shape = graphic.clipRectByRect({ x: start[0], y: start[1] - height / 2, width: Math.max(2, end[0] - start[0]), height }, coord)
    return shape ? { type: 'rect', shape, style: { fill: color, opacity: .85 } } : null
  }
}
function intervalChart(rows: string[], records: { start: number; end: number; row: number; name: string; color: string; targetId: string; note?: string; id?: string }[]): EChartsCoreOption | null {
  if (!records.length) return null
  return {
    ...base, grid: { left: 86, right: 14, top: 15, bottom: 28 }, xAxis: timeAxis(),
    yAxis: { ...axisStyle, type: 'category', data: rows, axisLabel: { color: '#a3c4da', fontSize: 14, width: 75, overflow: 'truncate' }, splitLine: { show: false } },
    tooltip: { ...tooltip, formatter: (event: { data: { name: string; value: number[]; note?: string } }) => `${event.data.name}<br/>${analysisTimeText(event.data.value[0])} — ${analysisTimeText(event.data.value[1])}<br/>观测覆盖 ${((event.data.value[1] - event.data.value[0]) * 60).toFixed(0)} 分钟${event.data.note ? `<br/>${event.data.note}` : ''}` },
    series: [...new Set(records.map(record => record.color))].map(color => ({ type: 'custom', renderItem: renderInterval(color), encode: { x: [0, 1], y: 2 }, data: records.filter(record => record.color === color).map(record => ({ name: record.name, value: [record.start, record.end, record.row], hour: record.start, targetId: record.targetId, sessionIds: record.id ? [record.id] : undefined, note: record.note })) }))
  }
}

export const activityTimeOption = computed<EChartsCoreOption | null>(() => {
  const records = filteredActivityObservations.value
  if (!records.length || (comprehensiveState.metric === 'duration' && records.some((record) => record.durationMinutes === undefined))) return null
  const byHour = activityHours.slice(analysisStartHour.value).map((hour) => ({ hour: hour.index, time: hour.time, value: records.filter((record) => record.hour === hour.index).reduce((sum, record) => sum + (comprehensiveState.metric === 'duration' ? record.durationMinutes ?? 0 : record.count), 0) }))
  const unit = comprehensiveState.metric === 'duration' ? '分钟' : '次'
  if (comprehensiveState.timeView === 'heatmap') {
    const dates = [...new Set(byHour.map((record) => `${record.time.getMonth() + 1}月${record.time.getDate()}日`))]
    const data = byHour.map((record) => ({ hour: record.hour, value: [record.time.getHours(), dates.indexOf(`${record.time.getMonth() + 1}月${record.time.getDate()}日`), record.value] }))
    return { ...base, grid: { left: 66, right: 14, top: 12, bottom: 46 }, xAxis: { ...axisStyle, type: 'category', data: Array.from({ length: 24 }, (_, index) => `${index}时`), splitLine: { show: false } }, yAxis: { ...axisStyle, type: 'category', data: dates, splitLine: { show: false } }, visualMap: { min: 0, max: Math.max(1, ...byHour.map((record) => record.value)), orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 8, itemHeight: 65, text: ['高', '低'], textStyle: { color: '#89a8bd', fontSize: 14 }, inRange: { color: ['#122735', '#245b87', '#459efa', '#a9def8'] } }, tooltip: { ...tooltip, formatter: (event: { data: { hour: number; value: number[] } }) => `${analysisTimeText(event.data.hour)}<br/>${event.data.value[2]} ${unit}` }, series: [{ type: 'heatmap', data, itemStyle: { borderColor: '#091522', borderWidth: 1 }, emphasis: { itemStyle: { borderColor: '#b7e5ff', borderWidth: 1 } } }] }
  }
  if (comprehensiveState.timeView === 'classification') {
    return { ...base, grid: { left: 84, right: 26, top: 12, bottom: 25 }, xAxis: { ...axisStyle, type: 'value', minInterval: 1, name: unit, nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, yAxis: { ...axisStyle, type: 'category', data: analysisTargets.value.map((target) => target.name.match(/[A-Z]-\d+/)?.[0] ?? target.name), splitLine: { show: false } }, series: [{ type: 'bar', barMaxWidth: 18, itemStyle: { color: colors[0] }, data: analysisTargets.value.map((target) => ({ targetId: target.id, value: records.filter((record) => record.targetId === target.id).reduce((sum, record) => sum + (comprehensiveState.metric === 'duration' ? record.durationMinutes ?? 0 : record.count), 0) })) }] }
  }
  const useBaseline = activityState.comparison && comprehensiveState.metric === 'count' && analysisTargets.value.length === 2 && analysisStartHour.value === 0 && !(analysisSourceAlert.value && comprehensiveState.scope === 'context') && comprehensiveState.scope !== 'selection'
  return { ...base, grid: { left: 37, right: 16, top: 20, bottom: 26 }, xAxis: timeAxis(), yAxis: { ...axisStyle, type: 'value', minInterval: 1, name: unit, nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, tooltip: { ...tooltip, formatter: (event: { data: { hour: number; value: number[] } }) => `${analysisTimeText(event.data.hour)}<br/>${event.data.value[1]} ${unit}` }, series: [{ type: 'line', name: '目标检出', showSymbol: false, lineStyle: { color: colors[0], width: 2 }, areaStyle: { color: 'rgba(69,158,250,.12)' }, data: byHour.map((record) => ({ hour: record.hour, value: [record.hour, record.value] })), markLine: { symbol: 'none', label: { show: false }, data: [{ xAxis: activityState.selectedHour, lineStyle: { color: '#79badb', type: 'dashed' } }, ...(useBaseline ? [{ yAxis: activityBaselines.电子, lineStyle: { color: colors[4], type: 'dashed' } }] : [])] } }] }
})

export const activityTrackOption = computed<EChartsCoreOption | null>(() => {
  if (comprehensiveState.trackView !== 'positions') return null
  const records = filteredActivityObservations.value.filter((record) => record.position)
  if (!records.length) return null
  // 不跨目标、不跨未检出间隔连接观测点。
  const segments: typeof records[] = []
  records.forEach((record) => {
    const segment = segments[segments.length - 1]
    const previous = segment?.[segment.length - 1]
    if (previous && previous.targetId === record.targetId && record.hour === previous.hour + 1) segment.push(record)
    else segments.push([record])
  })
  return { ...base, grid: { left: 54, right: 16, top: 18, bottom: 30 }, xAxis: { ...axisStyle, type: 'value', scale: true, axisLabel: { color: '#89a8bd', fontSize: 14, formatter: (value: number) => `${Math.abs(value).toFixed(2)}°西` } }, yAxis: { ...axisStyle, type: 'value', scale: true, axisLabel: { color: '#89a8bd', fontSize: 14, formatter: (value: number) => `${value.toFixed(2)}°北` } }, tooltip: { ...tooltip, formatter: (event: { data: { hour: number; value: number[] } }) => `${analysisTimeText(event.data.hour)}<br/>经度 ${event.data.value[0].toFixed(3)}°<br/>纬度 ${event.data.value[1].toFixed(3)}°` }, series: segments.map((segment, index) => ({ type: 'line', symbolSize: 6, lineStyle: { color: colors[index % colors.length], width: 2 }, itemStyle: { color: colors[index % colors.length] }, data: segment.map((record) => ({ value: record.position, hour: record.hour, targetId: record.targetId })) })) }
})
export const radarModeOption = computed(() => {
  return intervalChart(['工作模式', '脉冲间隔'], radarDetailRecords.value.flatMap((record) => [{ ...record, row: 0, name: record.mode, color: modeColors[record.mode] }, { ...record, row: 1, name: record.pri, color: modeColors[record.pri] }]))
})
export const radarShareOption = computed<EChartsCoreOption | null>(() => {
  const records = radarDetailRecords.value
  if (!records.length) return null
  const totals = new Map<string, number>()
  records.forEach((record) => { const name = comprehensiveState.radarShare === 'mode' ? record.mode : record.pri; totals.set(name, (totals.get(name) ?? 0) + (record.end - record.start) * 60) })
  return { ...base, legend: { orient: 'vertical', right: 10, top: 'middle', textStyle: { color: '#9cbacf', fontSize: 14 }, itemWidth: 8, itemHeight: 8 }, tooltip: { ...tooltip, formatter: '{b}<br/>{c} 分钟 · {d}%' }, series: [{ type: 'pie', radius: ['43%', '72%'], center: ['32%', '50%'], label: { show: false, fontSize: 14 }, data: [...totals].map(([name, value]) => ({ name, value, itemStyle: { color: modeColors[name] } })) }] }
})
export const radarFrequencyOption = computed<EChartsCoreOption | null>(() => {
  const records = radarDetailRecords.value
  if (!records.length) return null
  return { ...base, grid: { left: 42, right: 16, top: 24, bottom: 26 }, xAxis: timeAxis(), yAxis: { ...axisStyle, type: 'value', scale: true, name: '频率（吉赫兹）', nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, tooltip: { ...tooltip, formatter: (event: { data: { value: number[]; name: string } }) => `${event.data.name}<br/>${analysisTimeText(event.data.value[0])}<br/>${event.data.value[1]} 吉赫兹` }, series: [{ type: 'line', connectNulls: false, symbolSize: 4, lineStyle: { width: 2, color: colors[0] }, itemStyle: { color: colors[0] }, data: records.flatMap(record => [{ value: [record.start, record.frequencyGHz], name: record.mode, hour: record.start, targetId: record.targetId }, { value: [record.end, record.frequencyGHz], name: record.mode, hour: record.end, targetId: record.targetId }, { value: [record.end, null], name: record.mode }]) }] }
})
export const communicationMetrics = computed(() => {
  const records = filteredCommunicationIntervals.value
  return { targets: new Set(records.map((record) => record.targetId)).size, signals: new Set(records.map((record) => record.signal)).size, devices: new Set(records.map((record) => record.deviceId)).size, fusion: new Set(records.flatMap((record) => record.fusionTargetId ? [record.fusionTargetId] : [])).size }
})
export const communicationOverviewOption = computed<EChartsCoreOption | null>(() => {
  const records = filteredCommunicationIntervals.value
  if (!records.length) return null
  const types = communicationSignalNames
  return { ...base, grid: { left: 92, right: 20, top: 8, bottom: 22 }, xAxis: { ...axisStyle, type: 'value', minInterval: 1 }, yAxis: { ...axisStyle, type: 'category', data: types, axisLabel: { color: '#89a8bd', fontSize: 14 }, splitLine: { show: false } }, tooltip: { ...tooltip, formatter: '{b}<br/>{c} 段观测' }, series: [{ type: 'bar', barMaxWidth: 11, itemStyle: { color: colors[1] }, data: types.map((name) => ({ name, value: records.filter((record) => record.signal === name).length, sessionIds: records.filter(record => record.signal === name).map(record => record.id), label: name, itemStyle: { color: communicationSignalColors[name] } })) }] }
})
export const communicationTuningOption = computed(() => {
  const records = communicationDetailRecords.value
  const rowName = (record: typeof records[number]) => record.tuning === '跳频' ? `${communicationShortName(record.targetId)} · 跳频集合` : `${record.frequenciesMHz[0]}兆赫 · 定频`
  const rows = [...new Set(records.map(rowName))]
  return intervalChart(rows, records.map(record => ({ ...record, row: rows.indexOf(rowName(record)), name: `${communicationShortName(record.targetId)} · ${record.tuning}`, color: record.tuning === '定频' ? colors[0] : colors[2], note: record.tuning === '跳频' ? `频率集合：${record.frequenciesMHz.join('、')}兆赫；跳速${record.hopRate ?? '未知'}次/秒，驻留${record.dwellMs ?? '未知'}毫秒。未记录频点顺序。` : `频率：${record.frequenciesMHz[0]}兆赫` })))
})
export const communicationChangeOption = computed(() => {
  const records = communicationDetailRecords.value
  const targetIds = [...new Set(records.map(record => record.targetId))]
  return intervalChart(targetIds.map(communicationShortName), records.map(record => ({ ...record, row: targetIds.indexOf(record.targetId), name: record.signal, color: communicationSignalColors[record.signal] ?? colors[0], note: `${record.stage} · ${record.points.length ? record.routeName : '位置未可靠关联'}` })))
})
export const analysisRecordSummary = computed(() => {
  if (comprehensiveState.dimension === 'network') return `${filteredNetworkRecords.value.length} 条组网观测`
  if (comprehensiveState.dimension === 'airport') return `${filteredAirportRecords.value.length} 个融合目标`
  if (comprehensiveState.dimension === 'activity') return `${filteredActivitySessions.value.length} 次活动`
  if (comprehensiveState.dimension === 'region') return `${regionSessions.value.length} 条区域活动`
  if (comprehensiveState.dimension === 'track') return `${filteredTrajectorySessions.value.length} 条观测轨迹`
  if (comprehensiveState.dimension === 'radar') return `${filteredRadarIntervals.value.length} 段连续观测`
  return `${filteredCommunicationIntervals.value.length} 段通信观测`
})
export const selectedAnalysisTime = computed(() => comprehensiveState.dimension === 'network' ? comprehensiveState.selectedTimeLabel || (networkCurrentRecord.value ? analysisTimeText(networkCurrentRecord.value.hour) : timeRangeLabel(comprehensiveState.hours)) : comprehensiveState.dimension === 'communication' ? comprehensiveState.selectedTimeLabel || (comprehensiveState.communicationSelectionActive && comprehensiveState.communicationSelectedHour >= 72 - comprehensiveState.hours ? analysisTimeText(comprehensiveState.communicationSelectedHour) : timeRangeLabel(comprehensiveState.hours)) : comprehensiveState.dimension === 'radar' ? comprehensiveState.selectedTimeLabel || (comprehensiveState.radarSelectionActive && comprehensiveState.radarSelectedHour >= 72 - comprehensiveState.hours ? analysisTimeText(comprehensiveState.radarSelectedHour) : timeRangeLabel(comprehensiveState.hours)) : ['activity', 'region', 'track', 'airport'].includes(comprehensiveState.dimension) ? comprehensiveState.selectedTimeLabel || timeRangeLabel(comprehensiveState.hours) : formatActivityTime(activityHours[activityState.selectedHour].time, true))
