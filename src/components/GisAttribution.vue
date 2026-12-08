<script setup>
import { imageryAttribution, imageryCredits } from '../shared/arcgis-basemap.js'
</script>

<template>
  <small class="gis-attribution" :title="imageryCredits">{{ imageryAttribution }}</small>
</template>

<style scoped>
.gis-attribution {
  position: absolute;
  right: 6px;
  bottom: 5px;
  z-index: 2;
  padding: 2px 5px;
  border-radius: 3px;
  background: #081424d9;
  color: #d5e4f3;
  font-size: 12px;
  line-height: 1.35;
}
</style>
