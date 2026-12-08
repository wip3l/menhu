<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { mdiArrowLeft } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import AdsbOverview from './AdsbOverview.vue'
import AdsbArchive from './AdsbArchive.vue'
import { adsbHome, archiveUrl, readAdsbRoute } from '../../../osint/adsb/model.js'
import './adsb.css'

function readRoute() {
  const hash = window.location.hash
  return readAdsbRoute(hash.startsWith(adsbHome) ? hash : adsbHome)
}

const route = ref(readRoute())
const overview = ref(null)
const detail = ref(null)
const visitedOverview = ref(route.value.kind === 'overview')
const previousUrl = ref(history.state?.adsbPrevious || adsbHome)
let pendingUrl = ''

function trackArchiveLink(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const href = event.target.closest('a')?.getAttribute('href')
  if (href?.startsWith(`${adsbHome}/`) && href !== window.location.hash) pendingUrl = href
}

function goBack(event) {
  if (!history.state?.adsbPrevious || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  history.back()
}

async function syncRoute() {
  if (!window.location.hash.startsWith(adsbHome)) return
  const previous = route.value
  const next = readAdsbRoute(window.location.hash)
  if (previous.kind === next.kind && previous.item?.id === next.item?.id) return
  if (pendingUrl === window.location.hash && next.item) {
    const from = previous.item ? archiveUrl(previous.kind, previous.item.id) : adsbHome
    history.replaceState({ ...history.state, adsbPrevious: from }, '')
  }
  pendingUrl = ''
  previousUrl.value = history.state?.adsbPrevious || adsbHome
  route.value = next
  if (next.kind === 'overview') visitedOverview.value = true
  await nextTick()
  const container = next.kind === 'overview' ? overview.value : detail.value
  container?.focus({ preventScroll: true })
}

onMounted(() => window.addEventListener('hashchange', syncRoute))
onBeforeUnmount(() => window.removeEventListener('hashchange', syncRoute))
</script>

<template>
  <div class="adsb-workspace" @click="trackArchiveLink">
    <div v-if="visitedOverview" v-show="route.kind === 'overview'" ref="overview" class="adsb-scroll" tabindex="-1">
      <AdsbOverview />
    </div>
    <div v-if="route.kind !== 'overview'" :key="`${route.kind}/${route.item?.id || ''}`" ref="detail" class="adsb-scroll" tabindex="-1">
      <AdsbArchive v-if="route.item" :kind="route.kind" :item="route.item" :previous-url="previousUrl" @back="goBack" />
      <section v-else class="adsb-panel adsb-missing">
        <h1>未找到该档案</h1>
        <a class="adsb-button" :href="adsbHome"><IconGlyph :path="mdiArrowLeft" :size="17" />返回开源航迹</a>
      </section>
    </div>
  </div>
</template>
