<template>
  <section class="network-target-profile">
    <header><strong>近90天组网观测</strong><span>{{ profile.records.length }}条 · {{ profile.networks.length }}个通信网</span></header>
    <p>以下为该通信目标的同网成员观测，首次和末次时间表示记录覆盖。</p>
    <button v-for="network in profile.networks" :key="network.networkNo" type="button" class="profile-record" @click="openAnalysis(network.networkNo)"><strong>{{ network.networkNo }}<small>{{ network.count }}次</small></strong><span>{{ activityDateText(network.first) }} ～ {{ activityDateText(network.last) }}</span><span>高频同网观测成员：{{ network.peers.slice(0, 3).map(peer => `${peer.no}（${peer.count}次）`).join('、') || '暂无' }}</span></button>
    <h4>最近20条同网观测</h4>
    <button v-for="record in profile.records.slice(-20).reverse()" :key="record.id" type="button" class="profile-record" @click="openAnalysis(record.networkNo, record.id)"><strong>{{ record.networkNo }}<small>{{ activityDateText(record.hour) }}</small></strong><span>{{ parseNetworkMembers(record.targetNo).join('、') }}</span><span>{{ record.sourceId }} · {{ record.source }}</span></button>
    <button v-if="profile.records.length" type="button" class="profile-all" @click="openAnalysis()">在组网分析中查看全部记录</button><p v-else>当前目标暂无组网观测记录。</p>
  </section>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { networkObservations } from '../mock/networkAnalysisData'
import { targetNetworkProfile, parseNetworkMembers } from '../composables/networkAnalysisModel'
import { activityDateText } from '../mock/timeAnalysisData'
import { openActivityTab } from '../stores/bottomPanelStore'
import { comprehensiveState, switchAnalysisDimension } from '../stores/comprehensiveAnalysisStore'
import { selectNetworkRecord } from '../stores/networkAnalysisStore'
import { clearEntitySelection } from '../stores/entityStore'
const props = defineProps<{ targetId: string }>()
const profile = computed(() => targetNetworkProfile(props.targetId, networkObservations))
function openAnalysis(networkNo = '', recordId = '') {
  const targetId = props.targetId
  openActivityTab('', `组网分析 · ${profile.value.no}`); switchAnalysisDimension('network')
  Object.assign(comprehensiveState, { scope: 'border', hours: 2160, targetId, networkNo })
  if (recordId) selectNetworkRecord(recordId)
  clearEntitySelection()
}
</script>
<style scoped>
.network-target-profile { font-size: 14px; color: #93b6cd; min-width: 0; }.network-target-profile header { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }.network-target-profile header strong, h4 { font-size: 14px; color: #b7d8ec; }.network-target-profile header span { margin-left: auto; font-size: 14px; }p { font-size: 14px; line-height: 1.6; }.profile-record { display: grid; gap: 6px; width: 100%; margin-bottom: 8px; padding: 10px; border: 1px solid rgba(70,124,165,.34); border-radius: 4px; background: rgba(13,27,39,.88); color: #93b6cd; text-align: left; cursor: pointer; font-size: 14px; }.profile-record:hover { background: #122f43; border-color: #4c9ace; }.profile-record strong { display: flex; flex-wrap: wrap; gap: 5px; font-size: 14px; color: #c7e5f4; }.profile-record small { margin-left: auto; font-size: 14px; color: #79bfe8; font-weight: 400; }.profile-record span { line-height: 1.6; overflow-wrap: anywhere; }.profile-all { width: 100%; padding: 9px; background: #102332; border: 1px solid #35556d; font-size: 14px; color: #79c5f5; cursor: pointer; }
</style>
