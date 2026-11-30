import { onActivated, onBeforeUnmount, reactive, ref } from 'vue'

export const useFusionList = (query, defaults = {}) => {
  const filters = reactive({ ...defaults })
  const rows = ref([])
  const total = ref(0)
  const page = ref(1)
  const pageSize = 20
  const loading = ref(false)
  const error = ref('')
  const options = ref({})
  let submitted = { ...defaults }
  let requestId = 0

  const load = async () => {
    const currentRequest = ++requestId
    loading.value = true
    error.value = ''
    try {
      const result = await query({ ...submitted, page: page.value, pageSize })
      if (currentRequest !== requestId) return
      rows.value = result.list
      total.value = result.total
      options.value = result.options || {}
    } catch (cause) {
      if (currentRequest === requestId)
        error.value =
          typeof window !== 'undefined' && window.$t
            ? window.$t(cause.message || 'multiSourceFusion.loadFailed')
            : cause.message
    } finally {
      if (currentRequest === requestId) loading.value = false
    }
  }
  const search = () => {
    submitted = { ...filters, timeRange: filters.timeRange ? [...filters.timeRange] : [] }
    page.value = 1
    return load()
  }
  const reset = () => {
    const mode = filters.mode
    Object.keys(filters).forEach((key) => delete filters[key])
    Object.assign(filters, defaults, { mode })
    return search()
  }
  const changeMode = () => {
    filters.timeRange = []
    return reset()
  }
  const changePage = (value) => {
    page.value = value
    return load()
  }

  onActivated(load)
  onBeforeUnmount(() => {
    requestId++
  })
  return {
    filters,
    rows,
    total,
    page,
    pageSize,
    loading,
    error,
    options,
    load,
    search,
    reset,
    changeMode,
    changePage,
  }
}
