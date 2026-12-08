import { aircraftById, airportById, airportCodes, countBy, formatClock, routeLabel } from './model.js'

export const hourLabels = Array.from({ length: 24 }, (_, hour) => formatClock(hour * 60))
export const waveLabels = ['早间（00–11时）', '午间（12–17时）', '晚间（18–23时）']
export const aircraftModels = {
  A319: ['空中客车', '窄体客机'], A320: ['空中客车', '窄体客机'],
  A321: ['空中客车', '窄体客机'], A21N: ['空中客车', '窄体客机'],
  A332: ['空中客车', '宽体客机'], B738: ['波音', '窄体客机'],
  B38M: ['波音', '窄体客机'], E195: ['巴西航空工业', '支线客机'],
}

export const lodgingProfiles = {
  '0a0044': {
    airport: 'DAAG', example: '11205', share: '6 / 7 晚 · 86%',
    change: '样例窗口内未记录驻地变化',
    basis: '原型过夜样例显示有 6 晚在 DAAG、1 晚在 LFPO，统计跨夜停场超过 6 小时的记录。',
  },
}

export function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
}

export function groupBy(items, keyOf) {
  const groups = new Map()
  for (const item of items) {
    const key = keyOf(item)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  return [...groups].sort(([, a], [, b]) => b.length - a.length)
}

export function hourly(minutes) {
  const counts = Array(24).fill(0)
  for (const minute of minutes) counts[Number(formatClock(minute).slice(0, 2))]++
  return counts
}

export function wave(minute) {
  const hour = Number(formatClock(minute).slice(0, 2))
  return hour < 12 ? 0 : hour < 18 ? 1 : 2
}

export function waveCounts(list, offset = 0) {
  const counts = [0, 0, 0]
  for (const flight of list) counts[wave(flight.start + offset * 60)]++
  return counts
}

export function airportEvents(list, id) {
  return {
    departures: list.filter(flight => flight.origin === id),
    arrivals: list.filter(flight => !flight.alternate && flight.destination === id),
    alternates: list.filter(flight => flight.alternate === id),
    replaced: list.filter(flight => flight.alternate && flight.destination === id),
  }
}

export function effectiveRoute(flight) {
  return [flight.origin, flight.alternate || flight.destination]
}

export function aircraftSchedule(list) {
  const groups = groupBy(list, flight => JSON.stringify([routeLabel(flight), flight.callsign, wave(flight.start)]))
  return groups.map(([key, group]) => {
    const [route, callsign, period] = JSON.parse(key)
    const reverse = list.some(flight => routeLabel(flight) === route.split(' → ').reverse().join(' → '))
    return {
      key, route, callsign, period, reverse, count: group.length,
      days: [...new Set(group.flatMap(flight => flight.days))].sort(),
      start: Math.min(...group.map(flight => flight.start)),
      end: Math.max(...group.map(flight => flight.start)),
      duration: Math.round(average(group.map(flight => flight.end - flight.start))),
      example: group[0],
    }
  })
}

function observedDistance([lonA, latA], [lonB, latB]) {
  const radians = degrees => degrees * Math.PI / 180
  const a = Math.sin(radians(latB - latA) / 2) ** 2
    + Math.cos(radians(latA)) * Math.cos(radians(latB)) * Math.sin(radians(lonB - lonA) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)))
}

export function flightStats(flight) {
  const { points, start, end } = flight
  let distance = 0
  let speedMinutes = 0
  let turns = 0
  let maxClimb = 0
  let gap = { from: points[0], to: points[0], minutes: 0 }
  const phases = { 爬升: 0, 平飞: 0, 下降: 0 }
  const sections = []
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1]
    const to = points[index]
    const minutes = to.minute - from.minute
    if (minutes > gap.minutes) gap = { from, to, minutes }
    distance += observedDistance(from.coords, to.coords)
    speedMinutes += (from.speed + to.speed) * minutes / 2
    const delta = to.altitude - from.altitude
    if (minutes > 0) maxClimb = Math.max(maxClimb, delta / minutes)
    const phase = delta >= 1000 ? '爬升' : delta <= -1000 ? '下降' : '平飞'
    phases[phase]++
    sections.push({ point: from, phase })
    if (Math.abs(((to.heading - from.heading + 540) % 360) - 180) >= 30) turns++
  }
  const nodes = [{ point: points[0], type: '起点', label: '首次收到样本航迹' }]
  let previousPhase
  for (const { point, phase } of sections) {
    if (phase !== previousPhase) nodes.push({ point, type: phase, label: '按相邻观测点高度差划分' })
    previousPhase = phase
  }
  const peak = points.find(point => point.altitude === flight.maxAltitude)
  nodes.push({ point: peak, type: '高度峰值', label: '本架次最高观测高度' })
  nodes.push({ point: points.at(-1), type: '终点', label: '最后收到样本航迹' })
  return {
    duration: end - start, distance: Math.round(distance),
    speed: Math.round(end > start ? speedMinutes / (end - start) : points[0].speed),
    peakSpeed: Math.max(...points.map(point => point.speed)),
    gap, phases, turns, maxClimb: Math.round(maxClimb),
    straightness: distance > 0 ? observedDistance(points[0].coords, points.at(-1).coords) / distance : null,
    nodes: nodes.sort((a, b) => a.point.minute - b.point.minute),
  }
}

export const issueLabels = { alternate: '计划航线偏离', gap: '观测间隔偏长', heading: '航向变化', navigation: '导航质量演示' }

export function observations(list) {
  return list.flatMap(flight => {
    const { gap } = flightStats(flight)
    const issues = []
    if (flight.alternate) issues.push({
      type: 'alternate', flight, points: flight.points.slice(-3), region: airportById[flight.alternate].name,
      note: `计划到达 ${flight.destination}，样例记录备降至 ${flight.alternate}${flight.id === '51902' ? '，原型标记应答机代码 7600' : ''}`,
    })
    if (gap.minutes >= 30) issues.push({
      type: 'gap', flight, points: [gap.from, gap.to], region: '航迹采样间隔',
      note: `相邻观测间隔 ${gap.minutes} 分钟，样本中间无轨迹点`,
    })
    const turn = flight.points.findIndex((point, index, points) => index > 0
      && Math.abs(((point.heading - points[index - 1].heading + 540) % 360) - 180) >= 45)
    if (turn > 0) issues.push({
      type: 'heading', flight, points: flight.points.slice(turn - 1, turn + 1), region: '航向变化航段',
      note: '相邻采样点的航向差达到 45°，可复核转向过程',
    })
    if (flight.id === '11205') issues.push({
      type: 'navigation', flight, points: flight.points.slice(3, 6), region: '导航质量样例航段',
      note: '使用模拟定位质量标签演示证据联动，原样本未提供定位质量指标',
    })
    return issues
  }).map(issue => ({ ...issue, id: `${issue.flight.id}-${issue.type}` }))
}

export function aircraftDirectory(list) {
  return groupBy(list, flight => flight.aircraft).map(([id, entries]) => ({
    ...aircraftById[id], count: entries.length, callsigns: [...new Set(entries.map(flight => flight.callsign))],
    airports: [...new Set(entries.flatMap(airportCodes))], example: entries[0],
  }))
}

export function airportDirectory(list) {
  return countBy(list.flatMap(airportCodes), code => code).map(([id, count]) => {
    const entries = list.filter(flight => airportCodes(flight).includes(id))
    const { departures, arrivals, alternates, replaced } = airportEvents(entries, id)
    return {
      ...airportById[id], count, departures: departures.length, arrivals: arrivals.length,
      alternates: alternates.length, replaced: replaced.length,
      aircraftCount: new Set(entries.map(flight => flight.aircraft)).size, example: entries[0],
    }
  })
}
