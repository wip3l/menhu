<template>
  <div class="app-actions vertical-center">
    <!-- 智能助手入口收在顶栏里,不再做右下角悬浮球:
         悬浮球会压住表格最后几行和分页器(尤其是 1000px 高的小屏),
         而顶栏右侧本来就是参考系统的动作区,放这里不遮挡任何内容。 -->
    <button
      class="assistant-entry vertical-center"
      :class="{ 'is-open': appStore.assistantOpen }"
      type="button"
      :title="$t('assistant.title')"
      :aria-label="$t('assistant.title')"
      :aria-pressed="appStore.assistantOpen"
      @click="appStore.toggleAssistant()"
    >
      <i class="iconfont icon-intelligent-analysis"></i>
      <span>{{ $t('assistant.title') }}</span>
      <i class="iconfont" :class="appStore.assistantOpen ? 'icon-dock-to-right' : 'icon-indent'"></i>
    </button>

    <el-dropdown>
      <i class="iconfont icon-settings" :title="$t('userCenter.systemConfig.title')"></i>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item @click="$message.info('原型环境暂未接入')">
            <i class="iconfont icon-user"></i>
            <span>{{ $t('userCenter.name') }}</span>
          </el-dropdown-item>
          <el-dropdown-item @click="$message.info('原型环境暂未接入')">
            <i class="iconfont icon-languages"></i>
            <span>{{ $t('userCenter.systemConfig.language') }}</span>
          </el-dropdown-item>
          <el-dropdown-item @click="$message.info('原型环境暂未接入')">
            <i class="iconfont icon-password"></i>
            <span>{{ $t('userCenter.changePassword.title') }}</span>
          </el-dropdown-item>
          <el-dropdown-item divided @click="userStore.logout()">
            <i class="iconfont icon-logout"></i>
            <span>{{ $t('userCenter.logout') }}</span>
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
  </div>
</template>

<script setup>
import { appStore, userStore } from '@/store'
</script>

<style scoped lang="scss">
.app-actions {
  flex-shrink: 0;
  gap: 16px;
  i {
    font-size: 20px;
    cursor: pointer;
  }
}
.assistant-entry {
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  // 与参考系统的"工具条按钮"同一体例:描边按钮而非实心色块
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  background: transparent;
  color: var(--custom-text-color-secondary);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  transition:
    color 0.2s,
    border-color 0.2s,
    background 0.2s;
  i {
    font-size: 16px;
  }
  i:last-child {
    font-size: 14px;
    opacity: 0.75;
  }
  &:hover {
    color: var(--custom-color-primary);
    border-color: var(--custom-color-primary);
  }
  &.is-open {
    color: var(--custom-color-primary);
    border-color: var(--custom-color-primary);
    background: var(--custom-color-primary-light-9);
  }
}
</style>
