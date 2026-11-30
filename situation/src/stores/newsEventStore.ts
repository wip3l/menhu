import { computed, reactive } from 'vue'
import { newsEventTargets } from '../mock/newsEventData'

const state = reactive({
  selectedEventId: '',
  visible: true,
  locateToken: 0,
  filterCountry: '全部国家',
  keyword: ''
})

export const selectedNewsEvent = computed(() => newsEventTargets.find((item) => item.id === state.selectedEventId) ?? null)
export const newsEventCountries = computed(() => ['全部国家', ...Array.from(new Set(newsEventTargets.flatMap((item) => item.country.split(' / ')))).sort((a, b) => a.localeCompare(b, 'zh-CN'))])
export const filteredNewsEvents = computed(() => newsEventTargets.filter((item) => {
  const keyword = state.keyword.trim().toLocaleLowerCase('zh-CN')
  const matchesKeyword = !keyword || [item.name, item.summary, item.country, item.region, item.category].some((value) => value.toLocaleLowerCase('zh-CN').includes(keyword))
  const matchesCountry = state.filterCountry === '全部国家' || item.country.includes(state.filterCountry)
  return matchesKeyword && matchesCountry
}))

export function selectNewsEvent(id: string) {
  state.selectedEventId = id
}

export function locateSelectedNewsEvent() {
  state.locateToken += 1
}

export function clearNewsEventSelection() {
  state.selectedEventId = ''
}

export { state as newsEventState }
