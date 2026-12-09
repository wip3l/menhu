<template>
  <div class="sit-shell">
    <SituationSidebar />
    <SituationLeftPanel />
    <main class="sit-stage">
      <SituationGisMap />
      <TargetInterpretationDrawer />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import SituationSidebar from './components/SituationSidebar.vue'
import SituationLeftPanel from './components/SituationLeftPanel.vue'
import SituationGisMap from './components/SituationGisMap.vue'
import TargetInterpretationDrawer from './components/TargetInterpretationDrawer.vue'
import { initSituationFromUrl, situationState, toggleLiveSimulation } from './stores/situationStore'

onMounted(() => {
  initSituationFromUrl()
  window.addEventListener('hashchange', initSituationFromUrl)
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', initSituationFromUrl)
  if (situationState.simRunning) {
    toggleLiveSimulation()
  }
})
</script>

<style scoped>
.sit-shell {
  display: flex;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: var(--sit-bg-canvas);
}

.sit-stage {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 100vh;
  overflow: hidden;
}
</style>
