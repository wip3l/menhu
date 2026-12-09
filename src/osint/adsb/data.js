// 开源航迹（ADS-B）辅助视图字典与地理视野配置（对齐 queryEngine.js 统一口径）
import { AIRPORTS_LIST, TZ_OPTIONS as ENGINE_TZ_OPTIONS } from './queryEngine.js'
import { OBSERVATION_WINDOW } from './analysis.js'

export { OBSERVATION_WINDOW }

export const TZ_OPTIONS = ENGINE_TZ_OPTIONS.map(t => ({
  offset: t.value,
  label: t.label,
  short: t.compact,
}))

export const GIS_VIEWPORTS = {
  theater: { key: 'theater', label: '西地中海—北非空域', center: [4.4, 39.1], span: [24.0, 11.4] },
  west_med: { key: 'west_med', label: '西地中海', center: [2.5, 39.2], span: [16.0, 10.5] },
}

export const COUNTRY_NAME_MAP = {
  阿尔及利亚: '阿尔及利亚',
  法国: '法国',
  西班牙: '西班牙',
  突尼斯: '突尼斯',
  摩洛哥: '摩洛哥',
  意大利: '意大利',
  美国: '美国',
  荷兰: '荷兰',
  马耳他: '马耳他',
}

export const airports = AIRPORTS_LIST
