export const formatNumber = (value, digits = 1) => {
  if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)))
    return '—'
  return Number(value)
    .toFixed(digits)
    .replace(/\.0+$|(?<=\.[0-9]*)0+$/g, '')
}

export const formatPosition = (record = {}) => {
  const { lng, lat, altitude } = record
  if (
    lng === null ||
    lng === undefined ||
    lat === null ||
    lat === undefined ||
    !Number.isFinite(Number(lng)) ||
    !Number.isFinite(Number(lat))
  )
    return '—'
  const position = `${Math.abs(lng).toFixed(4)}°${lng < 0 ? 'W' : 'E'} / ${Math.abs(lat).toFixed(4)}°${lat < 0 ? 'S' : 'N'}`
  return altitude === null || altitude === undefined
    ? position
    : `${position} / ${formatNumber(altitude, 0)} m`
}

export const formatMotion = (record) =>
  `${formatNumber(record.speed)} km/h / ${formatNumber(record.heading)}°`
const translate = (key, params) =>
  typeof window !== 'undefined' && window.$t ? window.$t(key, params) : key

export const optionLabel = (options, value) => {
  const label = options.find((option) => option.value === value)?.label
  return label ? translateValue(label) : value || '—'
}

export const translateValue = (value) => {
  if (value === 'X band') return translate('multiSourceFusion.values.xBand')
  if (typeof value === 'string' && value.startsWith('multiSourceFusion.')) return translate(value)
  return value
}

export const targetNameLabel = (name) => {
  const sampleName = /^Fusion Target (\d+)$/.exec(name || '')
  return sampleName
    ? translate('multiSourceFusion.values.targetName', { index: sampleName[1] })
    : name
}

export const deviceLabel = (record) => {
  if (!record?.deviceType) return record?.device || '—'
  if (record.deviceType === 'adsb') return translate('multiSourceFusion.values.adsbStation')
  return `${optionLabel([{ value: record.deviceType, label: `multiSourceFusion.types.${record.deviceType}` }], record.deviceType)} · ${translate('multiSourceFusion.values.radarStation', { index: record.deviceIndex })}`
}

export const memberCount = (record = {}) => record.memberTotal ?? record.members?.length ?? 0
export const memberTypes = (record = {}) => [
  ...new Set(record.sourceTypes || (record.members || []).map((member) => member.type)),
]
export const formatConfidence = (value) =>
  value === null || value === undefined ? '—' : `${formatNumber(value * 100)}%`
