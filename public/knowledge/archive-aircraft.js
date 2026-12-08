(function (global) {
  'use strict'
  const day = 86_400_000, minute = 60_000
  const asOf = '2026-12-02'
  const windowDays = 91
  const airport = (code, name, lon, lat) => ({ code, name, coordinates: [lon, lat] })
  const algiers = airport('DAAG', '阿尔及尔胡阿里·布迈丁机场', 3.2154, 36.691)
  const paris = airport('LFPO', '巴黎奥利机场', 2.3794, 48.7233)
  const marseille = airport('LFML', '马赛普罗旺斯机场', 5.2214, 43.4367)
  const rome = airport('LIRF', '罗马菲乌米奇诺机场', 12.2389, 41.8003)
  const fleets = [
    { operator: '地中海示例航空', country: '阿尔及利亚', manufacturer: '空中客车', model: 'A330-200', code: 'A332', category: '大型宽体客机', base: algiers, destinations: [paris, marseille, rome], times: [135, 92, 125], speed: 468, altitude: 37000 },
    { operator: '蓝岸示例航空', country: '法国', manufacturer: '空中客车', model: 'A320-200', code: 'A320', category: '窄体客机', base: marseille, destinations: [algiers, rome, paris], times: [92, 84, 96], speed: 438, altitude: 35000 },
    { operator: '环海示例航空', country: '意大利', manufacturer: '空中客车', model: 'A320neo', code: 'A20N', category: '窄体客机', base: rome, destinations: [marseille, paris, algiers], times: [84, 122, 125], speed: 446, altitude: 36000 },
  ]
  const targets = Array.from({ length: 15 }, (_, index) => {
    const serial = String(index + 1).padStart(3, '0')
    const fleet = fleets[index % fleets.length]
    return { ...fleet, index, id: `aircraft_object-0${serial}`, type: 'aircraft_object', name: `${fleet.operator} ${fleet.model} · ${serial}`, address: (0xf00001 + index).toString(16).toUpperCase(), registration: `演示-${serial}`, source: `演示数据集 ${index % 3 === 1 ? 'B' : 'A'}` }
  })
  const flightId = (target, year, index) => `AC-${target.registration.slice(-3)}-${year}-${String(index + 1).padStart(3, '0')}`
  const shapeNames = ['标准直飞', '进近等待', '航线绕行', '轨迹不完整']
  const clock = (year, hours = 0) => Date.UTC(year, 11, 2, hours)
  const windowStart = new Date(clock(2026) - (windowDays - 1) * day).toISOString().slice(0, 10)
  const shortRoute = (a, b) => `${a.code} → ${b.code}`
  const round = (a, b) => `${a.code} ↔ ${b.code}`
  const fmtMinutes = value => `${Math.floor(value / 60) ? `${Math.floor(value / 60)} 小时 ` : ''}${value % 60} 分钟`
  function buildFlight(target, year, index, start, outbound, routeIndex, cycle) {
    const { base, destinations, times, speed, altitude } = target
    const destination = destinations[routeIndex]
    const [from, to] = outbound ? [base, destination] : [destination, base]
    const shape = index % 12 === 11 ? 3 : index % 7 === 5 ? 1 : index % 19 === 12 ? 2 : 0
    const hold = shape === 1 ? 7 + index % 8 : 0
    const duration = times[routeIndex] + (cycle % 5 - 2) * 4 + hold
    const peak = altitude + (cycle % 3 - 1) * 1000
    const levels = [0.05, 0.25, 0.52, 0.76, 0.94, ...Array(10).fill(1), 0.9, 0.69, 0.46, 0.2, 0.06]
    const altitudeSamples = levels.map(level => Math.round(level * peak))
    const climb = Math.round(Math.max(...altitudeSamples.slice(1).map((value, i) => (value - altitudeSamples[i]) * (levels.length - 1) / duration)) / 10) * 10
    const callsign = `DEMO${1010 + target.index * 20 + routeIndex * 2 + Number(!outbound)}`
    return { id: flightId(target, year, index), start, end: start + duration * minute, date: new Date(start).toISOString().slice(0, 10), duration, from, to, routeIndex, callsign, altitude: peak, altitudeSamples, speed: speed + cycle % 11 - 5, climb, shape, hold, straightness: [.986, .956, .925, null][shape], confirmed: shape !== 3 }
  }
  const cachedFlights = new Map()
  function flights(target, year = 2026) {
    const key = `${target.id}:${year}`
    if (cachedFlights.has(key)) return cachedFlights.get(key)
    const rows = []
    for (let offset = windowDays - 1; offset >= 0; offset--) {
      const cycle = windowDays - 1 - offset + target.index * 11 + year
      if (cycle % 12 >= 7 && offset > 0) continue
      const visiting = target.index >= 13
      const visitRoute = visiting ? target.destinations.indexOf(algiers) : -1
      let routeIndex = cycle % 10 < 5 ? 0 : cycle % 10 < 8 ? 1 : 2
      if (visiting && offset === 0) routeIndex = visitRoute
      else if (routeIndex === visitRoute) routeIndex = (visitRoute + 1) % target.destinations.length
      const morning = clock(year, 8) - offset * day + (cycle % 7) * 24 * minute
      rows.push(buildFlight(target, year, rows.length, morning, true, routeIndex, cycle))
      if (visiting && offset === 0) rows.at(-1).charter = true
      if (visiting && offset === 0) continue
      const returnTime = cycle % 9 === 0 && offset > 0 ? clock(year, 4) - (offset - 1) * day : morning + (5 * 60 + cycle % 4 * 37) * minute
      rows.push(buildFlight(target, year, rows.length, returnTime, false, routeIndex, cycle))
    }
    cachedFlights.set(key, rows)
    return rows
  }
  function routeHistory(target, { dateFrom, dateTo, timeFrom, timeTo, weekday }) {
    const firstDate = dateFrom || dateTo
    const lastDate = dateTo || dateFrom
    return flights(target).filter(row => {
      if (!row.confirmed || (firstDate && (row.date < firstDate || row.date > lastDate))) return false
      const start = new Date(row.start)
      if (weekday && start.getUTCDay() !== Number(weekday)) return false
      const time = start.toISOString().slice(11, 16)
      if (timeFrom && timeTo && timeFrom > timeTo) return time >= timeFrom || time <= timeTo
      return (!timeFrom || time >= timeFrom) && (!timeTo || time <= timeTo)
    }).sort((a, b) => b.start - a.start)
  }
  function flightTrack(flight) {
    const [lon, lat] = flight.from.coordinates
    const [toLon, toLat] = flight.to.coordinates
    const dx = toLon - lon, dy = toLat - lat
    const bend = .035 + ((Math.floor(flight.start / minute) % 13) - 6) * .011 + (flight.shape === 2 ? .09 : 0)
    return Array.from({ length: 25 }, (_, index) => {
      const progress = index / 24
      const offset = Math.sin(Math.PI * progress) * bend
      return [lon + dx * progress - dy * offset, lat + dy * progress + dx * offset]
    })
  }
  function buildCalendar(rows, year) {
    const groups = new Map()
    for (const row of rows) {
      if (!groups.has(row.date)) groups.set(row.date, [])
      groups.get(row.date).push(row)
    }
    const start = Date.UTC(year, 0, 1), count = (Date.UTC(year + 1, 0, 1) - start) / day
    return {
      groups,
      cells: Array.from({ length: count }, (_, i) => {
        const date = new Date(start + i * day).toISOString().slice(0, 10)
        return { date, level: groups.has(date) ? 'full' : 'none' }
      }),
    }
  }
  function analyze(target) {
    const rows = flights(target), confirmed = rows.filter(row => row.confirmed)
    const avg = (items, read) => items.reduce((sum, item) => sum + read(item), 0) / (items.length || 1)
    const routes = target.destinations.map((destination, index) => {
      const matches = confirmed.filter(row => row.routeIndex === index)
      return { airport: destination, name: round(target.base, destination), count: matches.length, average: Math.round(avg(matches, row => row.duration)), share: Math.round(matches.length * 100 / confirmed.length) }
    }).sort((a, b) => b.count - a.count)
    let nightAirport = target.base
    const nights = new Map()
    for (let offset = windowDays - 1; offset >= 0; offset--) {
      const from = clock(2026) - offset * day
      rows.filter(row => row.end >= from && row.end < from + day).forEach(row => { nightAirport = row.to })
      nights.set(nightAirport.code, (nights.get(nightAirport.code) || 0) + 1)
    }
    const airports = [target.base, ...routes.map(route => route.airport)].map(item => ({ ...item, count: confirmed.filter(row => row.from === item || row.to === item).length, overnight: Math.round((nights.get(item.code) || 0) / windowDays * 100) }))
    const hourly = Array.from({ length: 24 }, (_, h) => ({ name: String(h).padStart(2, '0'), value: rows.filter(row => new Date(row.start).getUTCHours() === h).length }))
    const weekly = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((name, i) => ({ name, value: rows.filter(row => new Date(row.start).getUTCDay() === (i + 1) % 7).length }))
    const timeBands = [['<1', 0, 60], ['1–2', 60, 120], ['2–3', 120, 180], ['≥3', 180, Infinity]]
    const durations = timeBands.map(([name, lo, hi]) => ({ name, value: rows.filter(row => row.duration >= lo && row.duration < hi).length }))
    const points = rows.flatMap(row => row.altitudeSamples)
    const heights = [['<1 万', 0, 10000], ['1–2 万', 10000, 20000], ['2–3 万', 20000, 30000], ['3–4 万', 30000, 40000], ['≥4 万', 40000, Infinity]].map(([name, lo, hi]) => ({ name, value: +(points.filter(altitude => altitude >= lo && altitude < hi).length * 100 / points.length).toFixed(1) }))
    const shapes = shapeNames.map((name, index) => ({ name, count: rows.filter(row => row.shape === index).length }))
    const callsigns = routes.map(route => ({ route: route.name, codes: [...new Set(rows.filter(row => target.destinations[row.routeIndex] === route.airport).map(row => row.callsign))].sort() }))
    return { rows, confirmed, routes, airports, hourly, weekly, durations, heights, shapes, callsigns, days: new Set(rows.map(row => row.date)).size, averageMinutes: Math.round(avg(rows, row => row.duration)), averageSpeed: Math.round(avg(rows, row => row.speed)), averageAltitude: Math.round(avg(rows, row => row.altitude)), straightness: avg(confirmed, row => row.straightness).toFixed(2), holding: Math.round(avg(rows.filter(row => row.hold), row => row.hold)), climb: Math.max(...rows.map(row => row.climb)) }
  }
  const countryByAirport = { DAAG: '阿尔及利亚', LFPO: '法国', LFML: '法国', LIRF: '意大利' }
  const cachedAirportReports = new Map()
  function airportReport(code, year = 2026) {
    const key = `${code}:${year}`
    if (cachedAirportReports.has(key)) return cachedAirportReports.get(key)
    const end = clock(year) + day, start = end - windowDays * day
    const rows = targets.flatMap(target => flights(target, year).flatMap(flight => {
      const departure = flight.from.code === code
      if (!departure && flight.to.code !== code) return []
      const time = departure ? flight.start : flight.end
      if (time < start || time >= end) return []
      return [{ flight, target, departure, time, airport: departure ? flight.to : flight.from }]
    })).sort((first, second) => second.time - first.time)
    const group = (items, key) => {
      const groups = new Map()
      for (const row of items) {
        const value = key(row)
        if (!groups.has(value)) groups.set(value, [])
        groups.get(value).push(row)
      }
      return groups
    }
    const counts = key => [...group(rows, key)].map(([name, records]) => ({ name, value: records.length })).sort((a, b) => b.value - a.value)
    const routes = [...group(rows, row => row.airport.code)].map(([destination, records]) => ({
      airport: records[0].airport, country: countryByAirport[destination], name: `${code} ↔ ${destination}`,
      count: records.length, share: records.length * 100 / rows.length,
      average: Math.round(records.reduce((sum, row) => sum + row.flight.duration, 0) / records.length),
    })).sort((a, b) => b.count - a.count)
    const aircraft = [...group(rows, row => row.target.address).values()].map(records => ({
      target: records[0].target, count: records.length,
    })).sort((a, b) => b.count - a.count)
    const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, arrivals: 0, departures: 0 }))
    for (const row of rows) hourly[new Date(row.time).getUTCHours()][row.departure ? 'departures' : 'arrivals']++
    const departures = rows.filter(row => row.departure).length
    const report = {
      rows, routes, aircraft, hourly, departures, arrivals: rows.length - departures,
      start: new Date(start).toISOString().slice(0, 10), end: new Date(end - 1).toISOString().slice(0, 10), days: windowDays,
      countries: counts(row => countryByAirport[row.airport.code]), operators: counts(row => row.target.operator),
      models: counts(row => row.target.model), sources: counts(row => row.target.source),
      purposes: counts(row => row.flight.charter ? '非定期客运' : '定期客运'),
      foreign: aircraft.filter(({ target }) => target.country !== countryByAirport[code]).length,
      based: aircraft.filter(({ target, count }) => target.base.code === code && count > 1),
      visitors: aircraft.filter(({ target, count }) => target.base.code !== code && count === 1),
    }
    cachedAirportReports.set(key, report)
    return report
  }
  function airportCalendar(code, year) {
    const rows = [...airportReport(code, year).rows].reverse().map(({ time, flight }) => ({
      date: new Date(time).toISOString().slice(0, 10), start: time, callsign: flight.callsign,
    }))
    return buildCalendar(rows, year)
  }
  global.KnowledgeAircraft = { asOf, windowStart, windowDays, targets, entity: id => targets.find(target => target.id === id), analyze, airportReport, airportCalendar, flights, routeHistory, flightTrack, shortRoute, fmtMinutes, shapeNames }
})(globalThis)
