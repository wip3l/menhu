import { aircraft, airports, corridors, sampleFlights } from './data.js'

export const adsbHome = '#/systems/osint/adsb'
export const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
export const altitudeBands = {
  low: '低于 25,000 英尺',
  middle: '25,000–39,999 英尺',
  high: '40,000 英尺及以上',
}

export const aircraftById = Object.fromEntries(aircraft.map(item => [item.id, item]))
export const airportById = Object.fromEntries(airports.map(item => [item.id, item]))
export const corridorById = Object.fromEntries(corridors.map(item => [item.id, item]))

function clockMinutes(clock) {
  const [hour, minute] = clock.split(':').map(Number)
  return hour * 60 + minute
}

export function formatClock(minute) {
  const normalized = ((Math.floor(minute) % 1440) + 1440) % 1440
  return [Math.floor(normalized / 60), normalized % 60].map(value => String(value).padStart(2, '0')).join(':')
}

export const flights = sampleFlights.map(flight => {
  let previous = 0
  const points = flight.points.map(([clock, lat, lon, altitude, speed, heading]) => {
    let minute = clockMinutes(clock)
    while (minute < previous) minute += 1440
    previous = minute
    return { minute, coords: [lon, lat], altitude, speed, heading }
  })
  const maxAltitude = Math.max(...points.map(point => point.altitude))
  const band = maxAltitude < 25000 ? 'low' : maxAltitude < 40000 ? 'middle' : 'high'
  return { ...flight, points, maxAltitude, band, start: points[0].minute, end: points.at(-1).minute }
})

const flightById = Object.fromEntries(flights.map(item => [item.id, item]))
const records = { aircraft: aircraftById, flight: flightById, airport: airportById }

const sampleDates = Array.from({ length: 8 }, (_, index) => new Date(Date.UTC(2026, 10, 30 + index)).toISOString().slice(0, 10))
const assignedDates = Object.fromEntries(flights.map((flight, index) => {
  const eligible = sampleDates.filter((_, day) => flight.days.includes(day % 7 + 1))
  return [flight.id, eligible[index % eligible.length]]
}))

export function sampleDate(flight) {
  return assignedDates[flight.id]
}

export function archiveUrl(kind, id) {
  return `${adsbHome}/${kind}/${encodeURIComponent(id)}`
}

export function readAdsbRoute(hash) {
  const path = hash.split('?')[0]
  if (path === adsbHome || path === `${adsbHome}/`) return { kind: 'overview', item: null }
  const [kind, id, extra] = path.slice(adsbHome.length + 1).split('/')
  if (extra !== undefined || !Object.hasOwn(records, kind) || !Object.hasOwn(records[kind], id)) {
    return { kind: 'missing', item: null }
  }
  return { kind, item: records[kind][id] }
}

export function airportCodes(flight) {
  return [...new Set([flight.origin, flight.destination, flight.alternate].filter(code => airportById[code]))]
}

export function routeLabel(flight) {
  return `${flight.origin || '未知'} → ${flight.destination || '未知'}`
}

export function filterFlights({ keyword, days, country, model, band, operation, start, end, offset }) {
  const words = keyword.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return flights.filter(flight => {
    const aircraft = aircraftById[flight.aircraft]
    const text = [flight.callsign, flight.id, aircraft.id, aircraft.registry, aircraft.model, aircraft.operator,
      ...airportCodes(flight).map(code => `${code} ${airportById[code].name}`)].join(' ').toLowerCase()
    return words.every(word => text.includes(word)) && (!country || aircraft.country === country)
      && (!model || aircraft.model === model) && (!band || flight.band === band)
      && (operation !== 'alternate' || Boolean(flight.alternate))
      && (operation !== 'complete' || (flight.origin && flight.destination && !flight.alternate))
      && days.some(day => matchesTime(flight, day, start * 60, end * 60, offset * 60))
  })
}

function matchesTime(flight, day, start, end, offset) {
  return flight.days.some(weekday => {
    const from = flight.start + offset
    const through = flight.end + offset
    for (let shift = Math.floor(from / 1440); shift <= Math.floor(through / 1440); shift += 1) {
      const localDay = ((weekday - 1 + shift + 7) % 7) + 1
      if ((!day || day === localDay) && from < end + shift * 1440 && through >= start + shift * 1440) return true
    }
    return false
  })
}

export function weeklyCounts(list, offset = 0, start = 0, end = 24) {
  return weekdays.map((_, index) => list.filter(flight => matchesTime(flight, index + 1, start * 60, end * 60, offset * 60)).length)
}

export function countBy(items, getKey) {
  const counts = new Map()
  for (const item of items) {
    const key = getKey(item)
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])
}

export function trackPoint(flight, minute) {
  const { points } = flight
  const nextIndex = points.findIndex(point => point.minute >= minute)
  if (nextIndex < 0) return points.at(-1)
  const next = points[nextIndex]
  if (!nextIndex || next.minute === minute) return next
  const previous = points[nextIndex - 1]
  const fraction = (minute - previous.minute) / (next.minute - previous.minute)
  const mix = (from, to) => from + (to - from) * fraction
  const headingDelta = ((next.heading - previous.heading + 540) % 360) - 180
  return {
    minute,
    coords: previous.coords.map((value, index) => mix(value, next.coords[index])),
    altitude: mix(previous.altitude, next.altitude),
    speed: mix(previous.speed, next.speed),
    heading: (previous.heading + headingDelta * fraction + 360) % 360,
  }
}
