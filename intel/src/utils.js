import { h } from 'vue'

export const renderIcon = (icon) => {
  return h('i', {
    class: `iconfont ${icon} icon-render`,
  })
}

export const hexToRgba = (hex, alpha = 1) => {
  if (!hex) return hex
  if (hex.startsWith('rgb')) return hex
  const color = hex.replace('#', '')
  const red = parseInt(color.substring(0, 2), 16)
  const green = parseInt(color.substring(2, 4), 16)
  const blue = parseInt(color.substring(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

export const varToRgba = (variable, alpha) => {
  const colorVar = variable.replace('var(', '').replace(')', '')
  const variableValue = getComputedStyle(document.documentElement).getPropertyValue(colorVar)
  return hexToRgba(variableValue.trim(), alpha)
}

export const publicAssetsToSrc = (src) => {
  const cleanSrc = src.replace(/^\/+/, '')
  const rawBase = window.config?.staticAssetBase || import.meta.env.BASE_URL
  const base = rawBase === './' ? '..' : rawBase
  const cleanBase = base.replace(/\/+$/, '')
  return cleanBase ? `${cleanBase}/${cleanSrc}` : `/${cleanSrc}`
}
