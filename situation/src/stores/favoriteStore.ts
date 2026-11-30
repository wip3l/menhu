import { reactive } from 'vue'
import { favoriteGroups } from '../mock/mapToolData'
import type { FavoriteTarget } from '../mock/mapToolData'

const state = reactive({
  groups: favoriteGroups.map((group) => ({ ...group, items: [...group.items] }))
})

export function toggleFavoriteGroup(id: string) {
  const group = state.groups.find((item) => item.id === id)
  if (group) group.expanded = !group.expanded
}

export function addFavoriteGroup(title: string) {
  if (state.groups.some((group) => group.title === title)) return false
  state.groups.push({ id: `group-${Date.now()}`, title, expanded: true, items: [] })
  return true
}

export function addFavoriteTarget(groupId: string, target: FavoriteTarget) {
  const group = state.groups.find((item) => item.id === groupId)
  if (!group || group.items.some((item) => item.id === target.id && item.type === target.type)) return false
  group.items.push(target)
  group.expanded = true
  return true
}

export function isFavoriteTarget(id: string, type?: FavoriteTarget['type']) {
  return state.groups.some((group) => group.items.some((item) => item.id === id && (!type || item.type === type)))
}

export function removeFavoriteTargets(ids: string[]) {
  const targetIds = new Set(ids)
  state.groups.forEach((group) => {
    group.items.splice(0, group.items.length, ...group.items.filter((item) => !targetIds.has(item.id)))
  })
}

export { state as favoriteState }
