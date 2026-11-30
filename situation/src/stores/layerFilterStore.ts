import { reactive } from 'vue'
import type { LayerFilterCondition, LayerFilterGroup } from '../types/layerFilter'

export const layerFilters = reactive<Record<string, LayerFilterGroup>>({})

function activeConditions(group: LayerFilterGroup): LayerFilterCondition[] {
  return group.conditions.filter((condition) => condition.field && condition.operator && (condition.operator === '为空' || condition.operator === '不为空' || condition.value.trim() !== ''))
}

function cloneGroup(group: LayerFilterGroup): LayerFilterGroup {
  return {
    id: group.id,
    logic: group.logic,
    conditions: group.conditions.map((condition) => ({ ...condition })),
    groups: group.groups.map(cloneGroup)
  }
}

export function countLayerFilterConditions(group: LayerFilterGroup): number {
  return activeConditions(group).length + group.groups.reduce((count, child) => count + countLayerFilterConditions(child), 0)
}

export function setLayerFilter(type: string, group: LayerFilterGroup) {
  if (countLayerFilterConditions(group)) layerFilters[type] = cloneGroup(group)
  else delete layerFilters[type]
}

export function getLayerFilter(type: string): LayerFilterGroup | null {
  return layerFilters[type] ? cloneGroup(layerFilters[type]) : null
}

function matchesCondition(value: unknown, condition: LayerFilterCondition): boolean {
  const text = value == null ? '' : String(value).trim()
  const expected = condition.value.trim()
  if (condition.operator === '为空') return text === ''
  if (condition.operator === '不为空') return text !== ''
  if (condition.operator === '包含') return text.toLocaleLowerCase('zh-CN').includes(expected.toLocaleLowerCase('zh-CN'))
  if (condition.operator === '不包含') return !text.toLocaleLowerCase('zh-CN').includes(expected.toLocaleLowerCase('zh-CN'))
  const actualNumber = Number(text)
  const expectedNumber = Number(expected)
  const numeric = text !== '' && expected !== '' && Number.isFinite(actualNumber) && Number.isFinite(expectedNumber)
  if (condition.operator === '等于') return numeric ? actualNumber === expectedNumber : text.toLocaleLowerCase('zh-CN') === expected.toLocaleLowerCase('zh-CN')
  if (condition.operator === '不等于') return numeric ? actualNumber !== expectedNumber : text.toLocaleLowerCase('zh-CN') !== expected.toLocaleLowerCase('zh-CN')
  if (!numeric) return false
  if (condition.operator === '大于') return actualNumber > expectedNumber
  if (condition.operator === '大于等于') return actualNumber >= expectedNumber
  if (condition.operator === '小于') return actualNumber < expectedNumber
  if (condition.operator === '小于等于') return actualNumber <= expectedNumber
  return false
}

function matchesGroup(group: LayerFilterGroup, item: Record<string, unknown>): boolean {
  const results = [
    ...activeConditions(group).map((condition) => matchesCondition(item[condition.field], condition)),
    ...group.groups.filter((child) => countLayerFilterConditions(child) > 0).map((child) => matchesGroup(child, item))
  ]
  if (!results.length) return true
  return group.logic === '或' ? results.some(Boolean) : results.every(Boolean)
}

export function matchesLayerFilter(type: string, item: object): boolean {
  const filter = layerFilters[type]
  return !filter || matchesGroup(filter, item as Record<string, unknown>)
}
