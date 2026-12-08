<template>
  <div class="layout">
    <side-bar />
    <div class="app-main">
      <div class="stage">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup>
import SideBar from '@/layout/SideBar.vue'
</script>

<style scoped lang="scss">
.layout {
  display: flex;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #07111f;
}

.app-main {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.stage {
  flex: 1;
  min-height: 0;
  background-color: #07111f;
  overflow: hidden;
}

@media (max-width: 760px) {
  .layout {
    flex-direction: column;
  }
}
</style>
