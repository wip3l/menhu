<template>
  <el-tabs
    ref="tabRef"
    v-model="curTab"
    class="history-tab"
    :closable="appStore.historyList.length > 1"
    v-bind="$attrs"
    @tab-change="handleTabChange"
    @tab-remove="handleTabRemove"
  >
    <el-tab-pane v-for="(item, index) in appStore.historyList" :key="item.key" :name="item.key">
      <template #label>
        <div
          class="tab-item vertical-center transition"
          :class="{
            'is-active': curTab === item.key,
            'is-active-before':
              index === appStore.historyList.findIndex((history) => history.key === curTab) - 1,
            'is-hover-before':
              index ===
              appStore.historyList.findIndex((history) => history.key === curHoverTab) - 1,
            'is-closable': appStore.historyList.length > 1,
          }"
          :title="$t(item.title)"
          :style="{ '--tab-corner': tabCorner }"
          @mouseenter="handleTabHover(item)"
          @mouseleave="handleTabHover"
          @mouseup="handleMouseClick($event, item)"
          @contextmenu.prevent="showContextMenu($event, item)"
        >
          <i
            v-if="item.icon"
            :class="['iconfont', item.icon]"
            :style="{ color: item.color || 'var(--custom-color-primary)' }"
          ></i>
          <div class="tab-content space-between vertical-center">
            <div class="tab-text text-ellipsis">{{ $t(item.title) }}</div>
          </div>
        </div>
      </template>
    </el-tab-pane>
  </el-tabs>

  <!-- 右键菜单 -->
  <div
    v-if="contextMenu.visible"
    class="tab-context-menu"
    :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }"
    @mouseleave="closeContextMenu"
  >
    <div class="context-menu-item" :class="{ disabled: isOnlyOneTab }" @click="!isOnlyOneTab && handleCloseCurrent()">
      {{ $t('intelProduction.closeTab') }}
    </div>
    <div class="context-menu-item" :class="{ disabled: isOnlyOneTab }" @click="!isOnlyOneTab && handleCloseOthers()">
      {{ $t('intelProduction.closeOtherTabs') }}
    </div>
    <div
      class="context-menu-item"
      :class="{ disabled: isOnlyOneTab || !hasRightTabs }"
      @click="!isOnlyOneTab && hasRightTabs && handleCloseRight()"
    >
      {{ $t('intelProduction.closeRightTabs') }}
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import Sortable from 'sortablejs'
import { appStore } from '@/store'
import TabCornerDark from '@/assets/images/tab-corner_dark.png'

const router = useRouter()
const route = useRoute()

const tabCorner = ref(`url(${TabCornerDark})`)

const curTab = ref('')
const tabRef = ref()
const refreshCurTab = async () => {
  await router.isReady()
  curTab.value = appStore.curModule?.key || ''
}
const scrollActive = () => {
  try { tabRef.value?.tabNavRef?.scrollToActiveTab?.() } catch (e) { /* noop */ }
}
watch(curTab, () => setTimeout(scrollActive, 500))

const curHoverTab = ref('')
const handleTabHover = (item) => {
  curHoverTab.value = item?.key || ''
}
const handleMouseClick = (e, item) => {
  if (e.button === 1) {
    e.preventDefault()
    handleTabRemove(item.key)
  }
}

const handleTabChange = (key) => {
  const target = appStore.historyList.find((item) => item.key === key)
  if (target) {
    appStore.curModule = appStore.navigationList.find((m) => m.key === key) || null
    router.push(target.fullPath)
  }
  refreshCurTab()
}
const handleTabRemove = (key) => {
  const curKey = appStore.curModule?.key
  if (key !== curKey) return appStore.removeHistory(key)

  const curIndex = appStore.historyList.findIndex((item) => item.key === key)
  const nextIndex = curIndex === 0 ? 1 : curIndex - 1
  const nextTab = appStore.historyList[nextIndex]
  appStore.removeHistory(key)
  appStore.navTo(nextTab.fullPath)
}

// 右键菜单
const contextMenu = reactive({
  visible: false,
  x: 0,
  y: 0,
  targetItem: null,
})
const isOnlyOneTab = computed(() => appStore.historyList.length <= 1)
const hasRightTabs = computed(() => {
  if (!contextMenu.targetItem) return false
  const targetIndex = appStore.historyList.findIndex(
    (item) => item.key === contextMenu.targetItem.key
  )
  return targetIndex < appStore.historyList.length - 1
})
const showContextMenu = (e, item) => {
  contextMenu.x = e.clientX
  contextMenu.y = e.clientY
  contextMenu.targetItem = item
  contextMenu.visible = true
}
const closeContextMenu = () => {
  contextMenu.visible = false
  contextMenu.targetItem = null
}
const handleCloseCurrent = () => {
  const { key } = contextMenu.targetItem
  if (appStore.historyList.length > 1) handleTabRemove(key)
  closeContextMenu()
}
const handleCloseOthers = () => {
  const { key } = contextMenu.targetItem
  const curKey = appStore.curModule?.key
  if (key !== curKey) {
    const target = appStore.historyList.find((item) => item.key === key)
    if (target) {
      appStore.curModule = appStore.navigationList.find((m) => m.key === key) || null
      router.push(target.fullPath)
    }
  }
  appStore.historyList = appStore.historyList.filter((item) => item.key === key)
  closeContextMenu()
}
const handleCloseRight = () => {
  const { key } = contextMenu.targetItem
  const targetIndex = appStore.historyList.findIndex((item) => item.key === key)
  const curKey = appStore.curModule?.key
  const curIndex = appStore.historyList.findIndex((item) => item.key === curKey)
  if (curIndex > targetIndex) {
    const target = appStore.historyList[targetIndex]
    appStore.curModule = appStore.navigationList.find((m) => m.key === key) || null
    router.push(target.fullPath)
  }
  appStore.historyList = appStore.historyList.filter((_, index) => index <= targetIndex)
  closeContextMenu()
}

watch(route, () => refreshCurTab(), { immediate: true })
let sortableInstance
onMounted(() => {
  refreshCurTab()
  setTimeout(() => {
    const nav = document.querySelector('.history-tab .el-tabs__nav')
    if (!nav) return
    sortableInstance = Sortable.create(nav, {
      animation: 150,
      onEnd: ({ newIndex, oldIndex }) => {
        if (newIndex <= 0 || oldIndex <= 0) return
        const curRow = appStore.historyList.splice(oldIndex - 1, 1)[0]
        appStore.historyList.splice(newIndex - 1, 0, curRow)
      },
    })
  }, 200)
})
onBeforeUnmount(() => sortableInstance?.destroy())
</script>

<style scoped lang="scss">
.history-tab {
  width: calc(100% - 440px);
  padding-bottom: 1px;
  .tab-item {
    width: 200px;
    height: 100%;
    padding: 0 12px;
    border-radius: 6px 6px 0 0;
    position: relative;
    &:not(.is-active)::after {
      content: '';
      width: 2px;
      height: 26px;
      background-color: var(--custom-border-color);
      position: absolute;
      top: 8px;
      right: -1px;
      border-radius: 2px;
    }
    &.is-closable {
      padding-right: 30px;
    }
    &:hover,
    &.is-active,
    &.is-active-before,
    &.is-hover-before {
      &::after {
        background-color: transparent;
      }
    }
    &.is-active {
      background-color: var(--custom-bg-color);
      &::before {
        content: var(--tab-corner);
        position: absolute;
        bottom: -6px;
        left: -12px;
      }
      &::after {
        content: var(--tab-corner);
        position: absolute;
        bottom: -6px;
        right: -12px;
        transform: scaleX(-1);
        z-index: 99;
      }
    }
    i {
      margin-right: 6px;
      font-size: 16px;
    }
  }
  .tab-content {
    .tab-text {
      max-width: 120px;
    }
  }
}

.tab-context-menu {
  position: fixed;
  z-index: 9999;
  min-width: 120px;
  padding: 4px;
  background-color: var(--custom-bg-color-overlay);
  border-radius: 6px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  .context-menu-item {
    padding: 8px 12px;
    font-size: 14px;
    border-radius: 4px;
    cursor: pointer;
    &:hover {
      background-color: var(--custom-fill-color-dark);
    }
    &.disabled {
      color: var(--custom-text-color-disabled);
      cursor: not-allowed;
      &:hover {
        background-color: transparent;
      }
    }
  }
}
</style>

<style lang="scss">
.history-tab.el-tabs {
  .el-tabs__header {
    margin: 0;
    border: none;
  }
  .el-tabs__nav-wrap {
    &::after {
      display: none;
    }
    .el-tabs__item {
      height: 48px;
      padding: 0;
      &.is-active {
        color: var(--custom-color-primary);
      }
      &.is-closable {
        .is-icon-close {
          width: 14px;
          height: 14px;
          color: var(--custom-text-color-placeholder);
          &:hover {
            color: var(--custom-color-primary);
          }
        }
      }
    }
  }
}
</style>
