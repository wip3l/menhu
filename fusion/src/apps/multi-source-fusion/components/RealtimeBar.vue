<template>
  <div class="realtime-bar">
    <div class="bar-left">
      <span class="live-dot" :class="{ active: engine.running }"></span>
      <strong>{{ $t('multiSourceFusion.tracking.realtime.title') }}</strong>
      <el-tag size="small" :type="engine.running ? 'success' : 'info'" effect="dark">
        {{
          engine.running
            ? $t('multiSourceFusion.tracking.realtime.running')
            : $t('multiSourceFusion.tracking.realtime.paused')
        }}
      </el-tag>
      <span class="bar-meta"
        >{{ $t('multiSourceFusion.tracking.realtime.businessTime') }}: {{ engine.businessTime }}</span
      >
      <span class="bar-meta"
        >{{ $t('multiSourceFusion.tracking.realtime.tick') }}: {{ engine.tick }}</span
      >
    </div>
    <div class="bar-right">
      <el-button
        size="small"
        :type="engine.running ? 'warning' : 'primary'"
        @click="engine.toggle()"
      >
        <i class="iconfont" :class="engine.running ? 'icon-pause' : 'icon-start'"></i>
        {{
          engine.running
            ? $t('multiSourceFusion.tracking.realtime.pause')
            : $t('multiSourceFusion.tracking.realtime.start')
        }}
      </el-button>
      <el-button size="small" @click="engine.advance(1)">
        <i class="iconfont icon-enter"></i>
        {{ $t('multiSourceFusion.tracking.realtime.step') }}
      </el-button>
      <el-select
        :model-value="engine.speed"
        size="small"
        style="width: 108px"
        @change="engine.setSpeed($event)"
      >
        <el-option
          v-for="item in speedOptions"
          :key="item"
          :value="item"
          :label="`${item}x ${$t('multiSourceFusion.tracking.realtime.speed')}`"
        />
      </el-select>
      <el-button size="small" @click="reset">
        <i class="iconfont icon-reset"></i>
        {{ $t('multiSourceFusion.tracking.realtime.reset') }}
      </el-button>
    </div>
  </div>
</template>

<script setup>
import { realtimeEngine } from '../services/realtime.js'

// 各页面共享的实时控制条:操作的是全局单例引擎,因此切页后时间线连续
const engine = realtimeEngine
const speedOptions = [1, 2, 4]
const reset = () => {
  engine.reset()
}
</script>

<style scoped>
.realtime-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 14px;
  margin-bottom: 12px;
  border-radius: 4px;
  background: var(--custom-fill-color-light, rgba(100, 184, 255, 0.08));
  border: 1px solid var(--custom-border-color-light, rgba(100, 184, 255, 0.18));
}
.bar-left,
.bar-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.bar-meta {
  font-size: 12px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}
.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #9ba8b8;
}
.live-dot.active {
  background: #17c7bb;
  box-shadow: 0 0 0 0 rgba(23, 199, 187, 0.7);
  animation: live-pulse 1.6s infinite;
}
@keyframes live-pulse {
  70% {
    box-shadow: 0 0 0 8px rgba(23, 199, 187, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(23, 199, 187, 0);
  }
}
</style>
