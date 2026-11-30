// 经纬度展示格式化:经度负值显示为 °W,纬度负值显示为 °S
export const fmtLon = (lon, digits = 2) => {
  const v = +lon
  return `${Math.abs(v).toFixed(digits)}°${v < 0 ? 'W' : 'E'}`
}
export const fmtLat = (lat, digits = 2) => {
  const v = +lat
  return `${Math.abs(v).toFixed(digits)}°${v < 0 ? 'S' : 'N'}`
}
export const fmtCoord = (lon, lat, digits = 2) => `${fmtLon(lon, digits)},${fmtLat(lat, digits)}`
