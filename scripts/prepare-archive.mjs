// Compile the retained archive structure with the local business/ECharts runtime.
import fs from 'node:fs'
import path from 'node:path'
import { loadEnv, transformWithEsbuild } from 'vite'
import {
  mdiAccessPoint, mdiAirplane, mdiAirport, mdiBookOpenVariant, mdiCalendarClockOutline,
  mdiChartDonut, mdiChartLine, mdiChartTimeline, mdiClose, mdiCrosshairsGps, mdiDatabaseOutline, mdiDeleteOutline, mdiFileDocumentOutline, mdiFilterOutline, mdiFolderOutline,
  mdiGraphOutline, mdiImageMultipleOutline, mdiLightningBoltOutline, mdiMapMarkerOutline,
  mdiPauseCircleOutline, mdiPlayCircleOutline, mdiPlus, mdiRadar, mdiRoutes, mdiShipWheel, mdiSineWave, mdiSourceBranch,
} from '@mdi/js'

const typeIcons = {
  airport: mdiAirport,
  book: mdiBookOpenVariant,
  bolt: mdiLightningBoltOutline,
  clock: mdiCalendarClockOutline,
  close: mdiClose,
  delete: mdiDeleteOutline,
  filter: mdiFilterOutline,
  branch: mdiSourceBranch,
  plus: mdiPlus,
  donut: mdiChartDonut,
  timeline: mdiChartTimeline,
  trend: mdiChartLine,
  database: mdiDatabaseOutline,
  document: mdiFileDocumentOutline,
  folder: mdiFolderOutline,
  graph: mdiGraphOutline,
  media: mdiImageMultipleOutline,
  pin: mdiMapMarkerOutline,
  pause: mdiPauseCircleOutline,
  play: mdiPlayCircleOutline,
  plane: mdiAirplane,
  radar: mdiRadar,
  route: mdiRoutes,
  ship: mdiShipWheel,
  signal: mdiAccessPoint,
  wave: mdiSineWave,
  target: mdiCrosshairsGps,
}
const typeSymbols = Object.entries(typeIcons).map(([name, icon]) => `<symbol id="archive-type-${name}" viewBox="0 0 24 24"><path d="${icon}" fill="currentColor"/></symbol>`).join('')
const typeSprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${typeSymbols}</svg>`

const directory = path.resolve('public/knowledge')
const gisSource = 'src/shared/arcgis-basemap.js'
const { VITE_ARCGIS_IMAGERY_TOKEN = '' } = loadEnv(process.env.NODE_ENV || 'development', process.cwd(), 'VITE_ARCGIS_')
const gis = await transformWithEsbuild(fs.readFileSync(gisSource, 'utf8'), gisSource, {
  format: 'iife',
  globalName: 'ArchiveArcgisBasemap',
  define: { 'import.meta.env.VITE_ARCGIS_IMAGERY_TOKEN': JSON.stringify(VITE_ARCGIS_IMAGERY_TOKEN) },
})
fs.mkdirSync(path.join(directory, 'vendor'), { recursive: true })
fs.writeFileSync(path.join(directory, 'vendor/arcgis-basemap.js'), gis.code)
let shell = fs.readFileSync('src/knowledge/archive-shell.html', 'utf8')
const media = new Map()
shell = shell.replace(/data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/g, (uri, encoded) => {
  if (!media.has(uri)) {
    const name = `archive-media-${media.size + 1}.svg`
    fs.writeFileSync(path.join(directory, name), Buffer.from(encoded, 'base64'))
    media.set(uri, name)
  }
  return media.get(uri)
})
const head = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>情报分析与智能辅助系统</title><script src="archive-host.js"></script><script src="vendor/echarts.min.js"></script><script src="vendor/arcgis-basemap.js"></script><script src="archive-task-areas.js"></script><script src="archive-data.js"></script><script src="archive-aircraft.js"></script><script src="archive-geography.js"></script><script src="archive-charts.js"></script></head><body>'
const tail = '<link rel="stylesheet" href="archive-theme.css"><link rel="stylesheet" href="filter-bar.css"><link rel="stylesheet" href="archive-business.css"><link rel="stylesheet" href="condition-filter.css"><script src="filter-bar.js"></script><script src="condition-filter.js"></script><script src="archive-runtime.js"></script></body></html>'
fs.writeFileSync(path.join(directory, 'archive.html'), head + typeSprite + shell + tail)
console.log(`Prepared archive with ECharts, business views and ${media.size} local media assets.`)
