import {
  AIRCRAFT_DB,
  AIRPORTS_LIST,
  AIRPORTS_MAP,
  QUERY_FLIGHTS,
  QUERY_FLIGHT_BY_ID,
  WEEK_SHORT,
  WEEK_ZH,
} from './queryEngine.js'

export const adsbHome = '#/systems/osint/adsb'
export const weekdays = WEEK_ZH
export const shortWeekdays = WEEK_SHORT

export const airports = AIRPORTS_LIST
export const airportById = AIRPORTS_MAP
export const aircraftList = Object.values(AIRCRAFT_DB)
export const aircraftById = AIRCRAFT_DB
export const flights = QUERY_FLIGHTS
export const flightById = QUERY_FLIGHT_BY_ID
export const clusterById = {}

export function parseClockMinutes(clock) {
  const [h, m] = String(clock).split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function formatClock(minute, offsetHours = 0) {
  const normalized = ((Math.round(minute + offsetHours * 60) % 1440) + 1440) % 1440
  const hh = String(Math.floor(normalized / 60)).padStart(2, '0')
  const mm = String(normalized % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

const archiveRecords = {
  flight: flightById,
  airport: airportById,
  aircraft: aircraftById,
}

export function archiveUrl(kind, id) {
  if (!Object.hasOwn(archiveRecords, kind) || !id) return adsbHome
  const normalized = kind === 'aircraft' ? String(id).toUpperCase() : String(id)
  return `${adsbHome}/${kind}/${encodeURIComponent(normalized)}`
}

export function readAdsbRoute(hash) {
  const path = String(hash || adsbHome).split('?')[0]
  if (path === adsbHome || path === `${adsbHome}/`) return { kind: 'overview', item: null }
  const segments = path.slice(adsbHome.length + 1).split('/')
  const [kind, rawId, extra] = segments
  const decoded = rawId ? decodeURIComponent(rawId) : ''
  const id = kind === 'aircraft' ? decoded.toUpperCase() : decoded
  if (extra !== undefined || !Object.hasOwn(archiveRecords, kind) || !Object.hasOwn(archiveRecords[kind], id)) {
    return { kind: 'missing', item: null }
  }
  return { kind, item: archiveRecords[kind][id] }
}

export function airportCodesOf(flight) {
  return [...new Set([flight.origin, flight.destination].filter(code => code && airportById[code]))]
}

export function inferGeoRegion(lat, lon) {
  if (lon >= 11 && lat >= 36.2 && lat < 39.2) return '西西里海峡—西戈内拉周边空域'
  if (lon >= 8.2 && lon < 12.2 && lat >= 35.5 && lat < 39.5) return '突尼斯湾—撒丁岛南侧空域'
  if (lon >= 1.5 && lon < 8.2 && lat >= 36.6 && lat < 39.2) return '阿尔及尔北部外海—西地中海中段'
  if (lon >= 1.0 && lon < 7.0 && lat >= 39.2 && lat < 44.5) return '巴利阿里群岛—法南马赛跨海走廊'
  if (lon >= -2.4 && lon < 1.5 && lat >= 36.6 && lat < 39.5) return '西班牙圣哈维尔外海—阿尔沃兰海东口'
  if (lon < -2.4 && lat >= 35.2 && lat < 37.8) return '直布罗陀海峡—罗塔海军航空站进近区'
  if (lon < -2.4 && lat < 35.2) return '摩洛哥卡萨布兰卡—大西洋东岸空域'
  return '西地中海—北非海空走廊'
}

export function interpolateFlight(flight, targetUtcMin) {
  if (!flight || !flight.points.length) return null
  if (targetUtcMin < flight.start || targetUtcMin > flight.end) return null
  const pts = flight.points
  const passedCoords = []
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i]
    if (cur.minute <= targetUtcMin) passedCoords.push(cur.coords)
    if (i < pts.length - 1) {
      const next = pts[i + 1]
      if (targetUtcMin >= cur.minute && targetUtcMin <= next.minute) {
        const ratio = next.minute === cur.minute ? 0 : (targetUtcMin - cur.minute) / (next.minute - cur.minute)
        const lon = cur.coords[0] + (next.coords[0] - cur.coords[0]) * ratio
        const lat = cur.coords[1] + (next.coords[1] - cur.coords[1]) * ratio
        const altitude = Math.round(cur.altitude + (next.altitude - cur.altitude) * ratio)
        const speed = Math.round(cur.speed + (next.speed - cur.speed) * ratio)
        const deltaHdg = ((next.heading - cur.heading + 540) % 360) - 180
        const heading = Math.round((cur.heading + deltaHdg * ratio + 360) % 360)
        passedCoords.push([lon, lat])
        return {
          minute: targetUtcMin,
          coords: [lon, lat],
          altitude,
          speed,
          heading,
          region: inferGeoRegion(lat, lon),
          passedCoords,
        }
      }
    }
  }
  const last = pts.at(-1)
  return {
    minute: flight.end,
    coords: last.coords,
    altitude: last.altitude,
    speed: last.speed,
    heading: last.heading,
    region: inferGeoRegion(last.coords[1], last.coords[0]),
    passedCoords,
  }
}
