import { analysisBounds, analysisScopeName, analysisSourceAlert, comprehensiveState, analysisCandidatesFor, communicationIntervalsFor, radarIntervalsFor, trajectoryRecordsFor, type AnalysisDimension } from '../stores/comprehensiveAnalysisStore'
import { activitySessionsFor, timeStatsFor, timeCandidateFor, activityDate, activityDateText } from '../stores/timeAnalysisStore'
import { regionSessionsFor, regionStatsFor, regionTransitionsFor, regionShapesFor } from '../stores/regionAnalysisStore'
import { clusterTrajectories } from './trajectoryAnalysisModel'
import { airportStats, airportTimeBuckets, airportGroups, airportRoutes, filteredAirportRecords, scopedAirports } from '../stores/airportAnalysisStore'
import { radarStatsFor, radarTransitionsFor } from '../stores/radarAnalysisStore'
import { communicationStatsFor, communicationFixedFor, communicationTransitionsFor } from '../stores/communicationAnalysisStore'
import { networkRecordsFor, networkStatsFor, networkSummariesFor, networkOverlapsFor } from '../stores/networkAnalysisStore'
import { memberFrequency, memberCooccurrences, parseNetworkMembers } from './networkAnalysisModel'
import { entityTargets } from '../mock/entityData'
import { airportReference } from '../mock/airportFlightData'
import { reportBars, reportDonut, reportGraph, reportLines, reportScatter, reportRegionHeat, type ReportChart } from './analysisReportCharts'
import { buildRegionHeatCells, buildRegionHotspots, heatMetricName, heatMetricUnit, type HeatMetric } from './regionHotspotModel'

export type ReportMetric = { label: string; value: string; unit?: string }
export type ReportChapter = {
  id: AnalysisDimension; title: string; subtitle: string; count: number; summary: string; finding: string;
  metrics: ReportMetric[]; charts: ReportChart[]; table: { title: string; columns: string[]; rows: string[][] }; note: string
}
export type AnalysisReport = {
  id: string; title: string; createdAt: string; scope: string; range: string; filters: string; alert: string;
  bounds: string; chapters: ReportChapter[]; sources: string[]; conclusions: string[]
}
const num = (value: number, digits = 0) => value.toLocaleString('zh-CN', { maximumFractionDigits: digits })
const metric = (label: string, value: number, unit = '个', digits = 0): ReportMetric => ({ label, value: num(value, digits), unit })
const date = (hour: number | null | undefined) => hour === null || hour === undefined ? '未观测' : activityDateText(hour)
const shortDate = (hour: number) => { const d = activityDate(hour); return `${d.getMonth() + 1}/${d.getDate()}` }
const peak = (hours: number[]) => hours.length ? hours.map(h => `${String(h).padStart(2, '0')}时`).slice(0, 3).join('、') : '未形成高频时段'
const group = <T>(rows: T[], name: (row: T) => string) => {
  const groups = new Map<string, T[]>()
  rows.forEach(row => { const key = name(row); groups.set(key, [...(groups.get(key) ?? []), row]) })
  return [...groups].map(([name, rows]) => ({ name, rows, value: rows.length })).sort((a, b) => b.value - a.value)
}
const distribution = (title: string, caption: string, rows: { name: string; value: number }[], unit = '次') => reportBars(title, caption, rows.slice(0, 7).map(r => r.name), rows.slice(0, 7).map(r => r.value), unit, true)
const hours = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}时`)
function hourly<T>(rows: T[], start: (row: T) => number) { return Array.from({ length: 24 }, (_, h) => rows.filter(r => activityDate(start(r)).getHours() === h).length) }
const nameOf = (id: string) => entityTargets.find(t => t.id === id)?.name ?? (id || '未选定目标')
const targetsFor = (dimension: AnalysisDimension) => analysisCandidatesFor(dimension).filter(t => (!comprehensiveState.targetId || t.id === comprehensiveState.targetId) && (!comprehensiveState.model || t.model === comprehensiveState.model) && (!comprehensiveState.country || t.country === comprehensiveState.country))

function timeChapter(): ReportChapter {
  const targets = targetsFor('activity'), rows = activitySessionsFor(targets), s = timeStatsFor(rows, targets.length), candidate = timeCandidateFor(rows)
  const daily = group(rows, r => shortDate(r.visibleStart)).sort((a, b) => a.rows[0].visibleStart - b.rows[0].visibleStart)
  const bands = [{ name: '不足30分钟', min: 0, max: .5 }, { name: '30～60分钟', min: .5, max: 1 }, { name: '1～2小时', min: 1, max: 2 }, { name: '2～4小时', min: 2, max: 4 }, { name: '4小时以上', min: 4, max: Infinity }]
  return { id: 'activity', title: '时间规律', subtitle: '活动时段 · 频度趋势 · 持续特征', count: rows.length,
    summary: `范围内观测到${s.activeTargets}个有效活动目标、${num(s.count)}次活动，累计活动${num(s.duration, 1)}小时，平均每次${num(s.average * 60, 1)}分钟。高频时段为${peak(s.peakHours)}。`,
    finding: candidate ? `${nameOf(candidate.targetId)}在${candidate.hour}时附近重复出现${candidate.repeats}次，覆盖${num(candidate.coverageDays, 1)}天，形成候选重复规律。` : '当前观测尚未形成足够覆盖时间的周期候选，建议结合更长时间窗复核重复规律。',
    metrics: [metric('有效活动目标', s.activeTargets), metric('活动记录', s.count, '次'), metric('累计活动时长', s.duration, '小时', 1), metric('平均活动时长', s.average * 60, '分钟', 1)],
    charts: [reportBars('24小时活动分布', '按活动开始时刻归入对应小时，统计活动记录数量。', hours, hourly(rows, r => r.visibleStart)), reportLines('每日活动趋势', '展示观测到的每日活动记录，不推算未覆盖时段。', daily.map(r => r.name), [{ name: '活动数量', values: daily.map(r => r.value) }], '次'), reportBars('活动持续时间分布', '按分析时间窗内的有效活动区间统计。', bands.map(b => b.name), bands.map(b => rows.filter(r => r.visibleEnd - r.visibleStart >= b.min && r.visibleEnd - r.visibleStart < b.max).length)), distribution('目标型号活动对比', '同一范围内各型号的活动记录数量，展示前七组。', group(rows, r => entityTargets.find(t => t.id === r.targetId)?.model ?? '未知型号'))],
    table: { title: '近期活动记录摘录', columns: ['关联目标', '活动开始', '持续时间', '活动区域'], rows: rows.slice(-4).reverse().map(r => [nameOf(r.targetId), date(r.visibleStart), `${num((r.visibleEnd - r.visibleStart) * 60, 1)}分钟`, r.region]) },
    note: `数据覆盖：${date(s.earliest)}—${date(s.latest)}。重复现象为候选规律，不直接认定为固定活动周期。` }
}

function regionChapter(): ReportChapter {
  const rows = regionSessionsFor(targetsFor('region')), s = regionStatsFor(rows), shapes = group(regionShapesFor(rows), r => r.shape)
  const cells = buildRegionHeatCells(rows, comprehensiveState.regionHeatSize, comprehensiveState.regionHeatMetric as HeatMetric, analysisBounds.value)
  const hotspots = buildRegionHotspots(cells, comprehensiveState.regionHeatSize, comprehensiveState.regionHeatThreshold, analysisBounds.value)
  return { id: 'region', title: '区域分析', subtitle: '边界进出 · 区域停留 · 空间分布', count: rows.length,
    summary: `区域内共有${s.targets}个目标、${num(s.sessions)}条活动记录，观测到进入${s.entries}次、离开${s.exits}次。累计停留${num(s.totalStay, 1)}小时，区域内活动距离${num(s.totalDistance, 1)}千米。`,
    finding: `主要活动区域为${s.regions.slice(0, 3).join('、') || '尚无有效记录'}；高频开始时段为${peak(s.peakHours)}。以${heatMetricName(comprehensiveState.regionHeatMetric)}峰值${Math.round(comprehensiveState.regionHeatThreshold * 100)}%为阈值，提取${hotspots.length}个高频活动热点。${comprehensiveState.regionHotspotName ? `本章已限定${comprehensiveState.regionHotspotName}。` : ''}`,
    metrics: [metric('区域内目标', s.targets), metric('进入 / 离开', s.entries + s.exits, '次'), metric('累计停留', s.totalStay, '小时', 1), metric('平均停留', s.averageStay * 60, '分钟', 1)],
    charts: [reportBars('区域活动时间分布', '按区域内可见活动开始时刻统计。', hours, hourly(rows, r => r.visibleStart)), reportBars('区域边界进出统计', '仅统计真实边界交点，时间窗截断不计为进出。', ['进入区域', '离开区域'], [s.entries, s.exits]), reportRegionHeat(cells, heatMetricName(comprehensiveState.regionHeatMetric), heatMetricUnit(comprehensiveState.regionHeatMetric), comprehensiveState.regionHeatSize), distribution('轨迹形态候选分布', '形态候选仅描述路径，不直接推断任务类型。', shapes)],
    table: { title: '区域活动过程摘录', columns: ['目标', '观测区间开始', '区域内停留', '区域内距离'], rows: regionTransitionsFor(rows).slice(-4).reverse().map(r => [r.targetName, date(r.enter.time), `${num(r.stayHours * 60, 1)}分钟`, `${num(r.distanceKm, 1)}千米`]) },
    note: '高频范围不自动认定为任务区域；共同出现不直接认定为编队、协同或通信关系。' }
}

function trackChapter(): ReportChapter {
  const rows = trajectoryRecordsFor(targetsFor('track')), routes = clusterTrajectories(rows)
  const selected = rows.find(r => r.id === comprehensiveState.trackSessionId) ?? routes.find(r => r.id === comprehensiveState.trackRouteId)?.representative ?? rows.filter(r => r.altitude.average !== null).slice(-1)[0] ?? rows.slice(-1)[0]
  const distance = rows.reduce((sum, r) => sum + r.distance, 0), duration = rows.reduce((sum, r) => sum + r.observedHours, 0)
  // 显式插入空值，图表不跨中断区间连接。
  const points = selected?.points.flatMap(p => p.breakBefore ? [null, p] : [p]) ?? []
  const labels = points.map(p => p ? `${num((p.hour - selected!.start) * 60, 1)}` : '')
  const sample = selected ? `${nameOf(selected.targetId)} · ${date(selected.start)}` : '当前条件无轨迹样本'
  return { id: 'track', title: '轨迹分析', subtitle: '航迹过程 · 运动状态 · 航线候选', count: rows.length,
    summary: `当前范围内共有${num(rows.length)}条轨迹，涉及${new Set(rows.map(r => r.targetId)).size}个目标，累计观测航程${num(distance, 1)}千米、有效持续${num(duration, 1)}小时，形成${routes.length}条典型航线候选。`,
    finding: `高度和速度过程图采用单条参考轨迹：${sample}。总体统计与单条轨迹过程分别呈现，机动特征以实际观测为依据。`,
    metrics: [metric('轨迹样本', rows.length, '条'), metric('关联目标', new Set(rows.map(r => r.targetId)).size), metric('累计航程', distance, '千米', 1), metric('航线候选', routes.length, '条')],
    charts: [distribution('典型航线样本分布', '各航线候选的支撑轨迹数量，展示前七条。', routes.map(r => ({ name: r.name, value: r.records.length })), '条'), reportLines('参考轨迹高度过程', '横轴为距观测起点的分钟数；地面目标不补造高度。', labels, [{ name: '高度', values: points.map(p => p?.altitude ?? null) }], '米'), reportLines('参考轨迹速度过程', '观测空窗以断线表示；横轴为相对分钟数。', labels, [{ name: '速度', values: points.map(p => p?.speed ?? null) }], '千米/时'), distribution('运动状态段分布', '统计全体轨迹的运动状态段数量。', group(rows.flatMap(r => r.segments), r => r.state), '段')],
    table: { title: '典型航线候选摘录', columns: ['航线名称', '样本数量', '关联目标', '代表样本航程'], rows: routes.slice(0, 4).map(r => [r.name, `${r.records.length}条`, `${new Set(r.records.map(t => t.targetId)).size}个`, `${num(r.representative.distance, 1)}千米`]) },
    note: '机动点不代表姿态或操纵指令；样本最大观测值不作为型号理论性能上限。' }
}

function airportChapter(): ReportChapter {
  const rows = filteredAirportRecords.value, s = airportStats.value, buckets = airportTimeBuckets.value, groups = airportGroups.value, routes = airportRoutes.value
  const airportName = (id?: string) => id ? airportReference(id)?.name ?? id : '未关联'
  return { id: 'airport', title: '起降机场', subtitle: '融合目标起降 · 机场关联 · 进离场航线', count: rows.length,
    summary: `范围内关联${scopedAirports.value.length}处机场，包含${s.departure}个起飞目标、${s.arrival}个降落目标，其中可靠起飞时间${s.reliableDeparture}个、可靠降落时间${s.reliableArrival}个。`,
    finding: `起飞高峰为${s.departurePeak}，降落高峰为${s.arrivalPeak}；常用离场方向为${s.departureDirection}，常用进场方向为${s.arrivalDirection}。当前关联${routes.length}条进离场航线。`,
    metrics: [metric('关联起飞目标', s.departure), metric('关联降落目标', s.arrival), metric('具备航空广播轨迹', s.adsb), metric('人工标注数据', s.manual, '条')],
    charts: [reportLines('可靠起降时间分布', '沿用当前机场统计粒度；仅使用可靠起降时间。', buckets.map(b => b.label), [{ name: '起飞目标', values: buckets.map(b => b.departure.length) }, { name: '降落目标', values: buckets.map(b => b.arrival.length) }], '个'), distribution('起飞目标分类分布', '沿用当前机场分类维度，展示前七组。', groups.map(g => ({ name: g.name, value: g.departure.length })), '个'), distribution('进离场航线支撑样本', '复用轨迹分析航线成果，展示前七条。', routes.map(r => ({ name: r.name, value: r.records.length })), '条'), reportBars('起降信息覆盖情况', '指标存在交集，不做合计。', ['可靠起飞', '可靠降落', '完整轨迹', '航空广播轨迹'], [s.reliableDeparture, s.reliableArrival, s.complete, s.adsb], '个')],
    table: { title: '融合目标起降信息摘录', columns: ['融合目标', '起飞机场', '降落机场', '信息来源'], rows: rows.slice(-4).reverse().map(r => [r.fusionId, airportName(r.departure?.airportId), airportName(r.arrival?.airportId), r.source]) },
    note: '统计单位为融合目标，不建立起降事件。进离场航线为实际观测路径，历史关联不直接认定为长期驻场。' }
}

function radarChapter(): ReportChapter {
  const rows = radarIntervalsFor(targetsFor('radar')), s = radarStatsFor(rows)
  const focus = comprehensiveState.targetId || (rows.some(r => r.targetId === comprehensiveState.radarEmitterId) ? comprehensiveState.radarEmitterId : rows[0]?.targetId ?? '')
  const rf = group(rows, r => `${(Math.round(r.frequencyGHz * 10) / 10).toFixed(1)}`)
  const mode = s.modes[0]
  return { id: 'radar', title: '雷达规律', subtitle: '辐射源活动 · 工作模式 · 参数分布', count: rows.length,
    summary: `关联${s.fusion}个融合目标、${s.sources}个雷达辐射源，观测到${num(s.records)}条有效状态记录、${s.modes.length}种工作模式，累计观测时长${num(s.minutes / 60, 1)}小时。`,
    finding: mode ? `${mode.name}累计观测${num(mode.minutes, 1)}分钟，占已观测状态时长的${num(mode.minutes / s.minutes * 100, 1)}%。具备位置关联的状态记录${s.located}条。` : '当前条件下暂无雷达状态记录，未扩大时间或空间范围补入其他记录。',
    metrics: [metric('雷达辐射源', s.sources), metric('有效状态记录', s.records, '条'), metric('工作模式', s.modes.length, '种'), metric('观测累计时长', s.minutes / 60, '小时', 1)],
    charts: [reportBars('雷达活动开始时段', '按状态区间的开始时刻归入小时，非真实全部开机次数。', hours, hourly(rows, r => r.start), '条'), reportDonut('工作模式时长占比', '分母为有效观测状态区间累计时长。', s.modes.map(m => ({ name: m.name, value: m.minutes }))), distribution('射频参数分布', '射频按0.1吉赫兹分箱，展示记录最多的前七组。', rf, '条'), reportScatter('脉冲参数关联分布', '同时具有脉冲重复间隔和脉宽的观测状态。', rows.flatMap(r => r.priUs === null || r.pwUs === null ? [] : [[r.priUs, r.pwUs]]), '间隔（微秒）', '脉宽（微秒）')],
    table: { title: `工作模式转换摘录 · ${nameOf(focus)}`, columns: ['转换时间', '转换前模式', '转换后模式', '轨迹关联'], rows: radarTransitionsFor(rows.filter(r => r.targetId === focus)).slice(-4).reverse().map(t => [date(t.hour), t.before.mode, t.after.mode, t.stage]) },
    note: `覆盖：${date(s.first)}—${date(s.last)}。模式变化不直接等同于任务或意图变化；不可定位状态只保留时间关联。` }
}

function communicationChapter(): ReportChapter {
  const rows = communicationIntervalsFor(targetsFor('communication')), s = communicationStatsFor(rows), fixed = communicationFixedFor(rows)
  const focus = comprehensiveState.targetId || (rows.some(r => r.targetId === comprehensiveState.communicationTargetId) ? comprehensiveState.communicationTargetId : rows[0]?.targetId ?? '')
  const types = group(rows, r => r.signal)
  return { id: 'communication', title: '通信规律', subtitle: '信号类型 · 定频跳频 · 状态变化', count: rows.length,
    summary: `关联${s.fusion}个融合目标、${s.targets}个通信目标，观测到${s.signals}个通信信号、${s.devices}台发射设备，共${num(s.records)}条通信状态记录。`,
    finding: `累计观测${num(s.minutes / 60, 1)}小时；定频${num(s.fixed / 60, 1)}小时、跳频${num(s.hopping / 60, 1)}小时。主要信号为${types.slice(0, 3).map(t => t.name).join('、') || '未观测'}。`,
    metrics: [metric('通信目标', s.targets), metric('通信信号', s.signals), metric('发射设备', s.devices, '台'), metric('有效状态记录', s.records, '条')],
    charts: [reportDonut('通信信号类型分布', '按有效状态记录数量统计信号类型。', types), reportDonut('定频与跳频时长占比', '统计有效观测时长，非实际通信使用的全部时间。', [{ name: '定频', value: s.fixed }, { name: '跳频', value: s.hopping }]), distribution('主要定频活动时长', '按观测时长排序，频率单位为兆赫兹，展示前七项。', fixed.map(f => ({ name: `${f.frequency}兆赫兹`, value: f.minutes })), '分钟'), reportBars('通信活动开始时段', '按各通信状态区间开始时刻统计。', hours, hourly(rows, r => r.start), '条')],
    table: { title: `同一通信目标信号转换 · ${nameOf(focus)}`, columns: ['变化时间', '变化前信号', '变化后信号', '关联阶段'], rows: communicationTransitionsFor(rows.filter(r => r.targetId === focus)).slice(-4).reverse().map(t => [date(t.hour), t.before.signal, t.after.signal, t.after.stage]) },
    note: '跳频集合不代表跳频顺序，缺少完整序列时不还原跳频过程；信号转换不跨目标或观测空窗拼接。' }
}

function networkChapter(): ReportChapter {
  const rows = networkRecordsFor(targetsFor('network')), s = networkStatsFor(rows), networks = networkSummariesFor(rows)
  const members = memberFrequency(rows), pairs = memberCooccurrences(rows), overlaps = networkOverlapsFor(networks)
  return { id: 'network', title: '组网分析', subtitle: '源记录观测 · 成员频次 · 同网共现', count: rows.length,
    summary: `当前查询范围内观测到${s.networks}个通信网、${num(s.records)}条组网源记录，涉及${s.members}个通信成员。单条记录最多${s.maximum}个成员，平均${num(s.average, 1)}个成员。`,
    finding: `高频观测成员为${members.slice(0, 3).map(m => m.no).join('、') || '未观测'}；${pairs.length}组目标对在同条记录中共现。首次与最后观测仅表示数据覆盖范围。`,
    metrics: [metric('通信网', s.networks), metric('组网源记录', s.records, '条'), metric('观测通信成员', s.members), metric('平均记录成员', s.average, '个', 1)],
    charts: [distribution('各通信网观测次数', '一条源记录对应一次组网观测。', networks.map(n => ({ name: n.name, value: n.count }))), distribution('通信成员出现频次', '按源记录中的成员列表统计，高频不等于核心成员。', members.map(m => ({ name: m.no, value: m.count }))), reportGraph(members.map(m => m.no), pairs), reportBars('不同通信网成员重合', '交集成员数量；重合不代表网络互联或上下级关系。', overlaps.map(o => `${o.a.networkNo} / ${o.b.networkNo}`), overlaps.map(o => o.members.length), '个', true)],
    table: { title: '近期组网源记录摘录', columns: ['源记录编号', '通信网', '观测时间', '本次出现成员'], rows: rows.slice(-4).reverse().map(r => [r.sourceId, r.networkNo, date(r.hour), parseNetworkMembers(r.targetNo).join('、')]) },
    note: '成员变化仅表示相邻观测记录的差异；未确认完整快照时，不解释为加入、退出或关系终止。' }
}

const builders: [AnalysisDimension, () => ReportChapter][] = [['activity', timeChapter], ['region', regionChapter], ['track', trackChapter], ['airport', airportChapter], ['radar', radarChapter], ['communication', communicationChapter], ['network', networkChapter]]

export function createAnalysisReport(): AnalysisReport {
  const now = new Date(), bounds = analysisBounds.value
  const report: AnalysisReport = {
    id: `研判报告-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`,
    title: `${analysisScopeName.value}综合分析报告`, createdAt: now.toLocaleString('zh-CN', { hour12: false }), scope: analysisScopeName.value,
    range: `${date(72 - comprehensiveState.hours)} — ${date(72)}`,
    filters: [comprehensiveState.targetId ? `目标：${nameOf(comprehensiveState.targetId)}` : '全部目标', comprehensiveState.model || '全部型号', comprehensiveState.country || '全部国别'].join(' · '),
    alert: analysisSourceAlert.value?.title ?? '自主综合分析',
    bounds: bounds ? `经度 ${bounds.west.toFixed(3)}°～${bounds.east.toFixed(3)}° · 纬度 ${bounds.south.toFixed(3)}°～${bounds.north.toFixed(3)}°` : '尚未设置空间范围',
    chapters: [], sources: [], conclusions: []
  }
  // 使用与面板共用的查询函数生成独立快照，不切换当前维度，不触发地图联动。
  // 所有图表均由本次查询生成的独立数组构成，后续筛选变化不会修改已生成报告。
  for (const [, build] of builders) {
    const chapter = build()
    const filters = chapter.id === 'airport' ? [comprehensiveState.airportId ? airportReference(comprehensiveState.airportId)?.name ?? comprehensiveState.airportId : '全部关联机场'] : chapter.id === 'radar' ? [comprehensiveState.radarMode || '全部工作模式'] : chapter.id === 'communication' ? [comprehensiveState.communicationSignal || '全部信号类型', comprehensiveState.communicationTuning || '全部调谐方式'] : chapter.id === 'network' ? [comprehensiveState.networkNo || '全部通信网'] : []
    if (filters.length) chapter.note = `本章筛选：${filters.join('、')}。${chapter.note}`
    if (!chapter.count) { chapter.summary = '当前时间、空间及目标筛选条件下未检索到有效记录。'; chapter.finding = '本章保留原分析条件，不自动扩大范围；补充观测或调整条件后可重新生成报告。'; chapter.charts.forEach(chart => { chart.empty = true }) }
    report.chapters.push(chapter)
  }
  report.sources.push(...activitySessionsFor(targetsFor('activity')).map(r => r.source), ...regionSessionsFor(targetsFor('region')).map(r => r.source), ...radarIntervalsFor(targetsFor('radar')).map(r => r.source), ...communicationIntervalsFor(targetsFor('communication')).map(r => r.source), ...filteredAirportRecords.value.map(r => r.source), ...networkRecordsFor(targetsFor('network')).map(r => r.source))
  report.sources = [...new Set(report.sources)]
  report.conclusions = report.chapters.filter(c => c.count).map(c => `${c.title}：${c.summary}`)
  return report
}
