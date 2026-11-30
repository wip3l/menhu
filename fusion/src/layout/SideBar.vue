<template>
  <aside class="side-bar" :aria-label="appStore.systemName">
    <a
      class="side-bar-brand"
      href="#/"
      :aria-label="appStore.systemName"
      @click.prevent="handleNavTo(appStore.navigationList[0])"
    >
      <img src="@/assets/images/logo.png" alt="" />
    </a>
    <div class="side-bar-rule" aria-hidden="true"></div>

    <nav class="side-bar-nav" :aria-label="appStore.systemName">
      <button
        v-for="item in appStore.navigationList"
        :key="item.key"
        type="button"
        class="nav-item"
        :class="{ 'is-active': activeKey === item.key }"
        :aria-current="activeKey === item.key ? 'page' : undefined"
        :title="$t(item.label)"
        @click="handleNavTo(item)"
      >
        <i class="iconfont" :class="item.icon"></i>
        <span>{{ $t(item.label) }}</span>
      </button>
    </nav>
    <div class="side-bar-foot">
      <a class="side-back" href="../" title="返回门户首页" aria-label="返回门户首页">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path fill="currentColor" d="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z" />
        </svg>
      </a>
    </div>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { appStore } from '@/store'

const route = useRoute()
const router = useRouter()

const activeKey = computed(() => appStore.curModule?.key || route.name)

const handleNavTo = (item) => {
  if (!item?.key) return
  router.push({ name: item.key })
}
</script>

<style scoped lang="scss">
.side-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex: 0 0 78px;
  flex-direction: column;
  align-items: center;
  /* 全局只给 body/div/p 设了 border-box,<aside> 仍是 content-box:
     不显式声明的话 78px 只是内容宽,加上左右 padding 与描边会变成 93px,
     与 layout 里 calc(100% - 78px) 差了 15px,右侧内容会被裁掉。 */
  box-sizing: border-box;
  width: 78px;
  height: 100vh;
  padding: 19px 7px 16px;
  border-right: 1px solid rgba(240, 247, 254, 0.08);
  background: #03070d;
  box-shadow: 12px 0 35px rgba(0, 0, 0, 0.18);
}

.side-bar-brand {
  display: grid;
  width: 48px;
  height: 46px;
  place-items: center;
  border-radius: 8px;
  img {
    display: block;
    width: 35px;
    height: 35px;
    object-fit: contain;
    filter: drop-shadow(0 0 8px rgba(49, 138, 255, 0.32));
  }
}

.side-bar-rule {
  width: 42px;
  height: 1px;
  margin: 17px 0 12px;
  background: var(--custom-border-color-light);
}

.side-bar-nav {
  display: flex;
  width: 100%;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
}

.nav-item {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 72px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 8px 2px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: #8a9bb0;
  cursor: pointer;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    transform 0.2s ease;
  i {
    font-size: 22px;
    line-height: 1;
  }
  span {
    /* 侧栏内容宽约 58px。原来 overflow-wrap:anywhere 会让 6 字标签
       ("多源对象查看")按 5+1 断成「多源对象查/看」,读起来像错字。
       收窄到 50px 后,6 字稳定折成 4+2(「多源对象/查看」),4 字仍单行。 */
    max-width: 50px;
    padding: 0;
    font-size: 12px;
    line-height: 1.18;
    text-align: center;
    overflow-wrap: break-word;
    letter-spacing: 0.015em;
  }
  &:hover {
    color: #e6eef7;
    background: rgba(255, 255, 255, 0.07);
  }
  &.is-active {
    color: #ebf4fe;
    border-color: rgba(95, 171, 255, 0.35);
    background: linear-gradient(135deg, rgba(30, 91, 164, 0.38), rgba(11, 35, 71, 0.4));
    box-shadow: inset 0 1px rgba(255, 255, 255, 0.08);
    &::before {
      position: absolute;
      left: -8px;
      top: 18px;
      bottom: 18px;
      width: 2px;
      background: var(--custom-color-primary);
      content: '';
      box-shadow: 0 0 9px var(--custom-color-primary);
    }
  }
}

.side-bar-foot {
  margin-top: auto;
  padding-top: 10px;
  display: flex;
  justify-content: center;
  width: 100%;
}

.side-back {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 7px;
  border: 1px solid rgba(240, 247, 254, 0.12);
  background: rgba(255, 255, 255, 0.03);
  color: #8a9bb0;
  transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
  &:hover {
    color: #ebf4fe;
    border-color: rgba(95, 171, 255, 0.45);
    background: rgba(30, 91, 164, 0.28);
  }
}

@media (max-width: 760px) {
  .side-bar-foot {
    margin-top: 0;
    margin-left: auto;
    padding-top: 0;
  }
  .side-bar {
    position: relative;
    width: 100%;
    height: 88px;
    flex: none;
    flex-direction: row;
    padding: 6px 12px;
    border-right: 0;
    border-bottom: 1px solid var(--custom-border-color-light);
  }
  .side-bar-rule {
    display: none;
  }
  .side-bar-nav {
    width: auto;
    min-width: 0;
    flex-direction: row;
    gap: 4px;
    overflow-x: auto;
    overflow-y: hidden;
  }
  .nav-item {
    width: 82px;
    min-width: 82px;
    min-height: 74px;
    gap: 3px;
    &.is-active::before {
      top: auto;
      right: 17px;
      bottom: -7px;
      left: 17px;
      width: auto;
      height: 2px;
    }
  }
}
</style>
