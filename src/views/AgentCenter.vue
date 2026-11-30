<script setup>
import { computed, ref } from 'vue'
import {
  mdiArrowLeft, mdiBinoculars, mdiChevronRight, mdiEarth, mdiFileSearchOutline,
  mdiMagnify, mdiPlus, mdiShapeOutline, mdiTrayArrowDown,
  mdiTargetVariant, mdiVectorCombine,
} from '@mdi/js'
import IconGlyph from '../components/IconGlyph.vue'
import { messages } from '../i18n'
import { portalAgents } from '../portal-data'

const props = defineProps({ locale: { type: String, default: 'zh' } })
const emit = defineEmits(['back'])

const agentIcons = {
  osintAgent: mdiEarth,
  intelExtractionAgent: mdiFileSearchOutline,
  targetTrackAgent: mdiTargetVariant,
  intelFusionAgent: mdiVectorCombine,
  situationAssessmentAgent: mdiBinoculars,
}
// 技能/工具标签：仅用于卡片元信息展示，与首页智能体一一对应
const agentMeta = {
  osintAgent: { skills: 6, status: 'online' },
  intelExtractionAgent: { skills: 8, status: 'online' },
  targetTrackAgent: { skills: 7, status: 'online' },
  intelFusionAgent: { skills: 9, status: 'online' },
  situationAssessmentAgent: { skills: 5, status: 'online' },
}

const t = computed(() => messages[props.locale] ?? messages.zh)
const keyword = ref('')
const activeFilter = ref('all')
const notice = ref('')
let noticeTimer

const agents = computed(() => portalAgents.map(agent => ({ ...agent, ...agentMeta[agent.id] })))
const filters = computed(() => [
  { key: 'all', label: t.value.agentCenter.filters.all },
  { key: 'online', label: t.value.agentCenter.filters.online },
  { key: 'builtin', label: t.value.agentCenter.filters.builtin },
])
const filteredAgents = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return agents.value.filter(agent => {
    const copy = t.value.agents[agent.id]
    const tag = t.value.agentCenter.tags[agent.id] ?? ''
    const hit = !kw || copy.name.toLowerCase().includes(kw) || copy.description.toLowerCase().includes(kw) || tag.includes(kw)
    const state = activeFilter.value === 'all' || (activeFilter.value === 'online' && agent.status === 'online') || activeFilter.value === 'builtin'
    return hit && state
  })
})
const stats = computed(() => [
  [String(agents.value.length).padStart(2, '0'), t.value.agentCenter.stats.builtin],
  [String(agents.value.reduce((sum, agent) => sum + agent.skills, 0)), t.value.agentCenter.stats.skills],
  [String(agents.value.filter(agent => agent.status === 'online').length).padStart(2, '0'), t.value.agentCenter.stats.online],
])

function showNotice(text) {
  notice.value = text
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { notice.value = '' }, 2600)
}
function openAgentChat(agent) {
  window.location.hash = `#/tools/intelligent-center/${agent.id}`
}
</script>

<template>
  <div class="agent-center">
    <div class="agent-bg-grid" aria-hidden="true"></div>

    <header class="ac-topbar">
      <button class="ac-back" type="button" @click="emit('back')">
        <IconGlyph :path="mdiArrowLeft" :size="16" /><span>{{ t.agentCenter.back }}</span>
      </button>
      <div class="ac-crumb">
        <span>{{ t.toolKicker }}</span><i>/</i><strong>{{ t.tools.intelligentCenter.name }}</strong>
      </div>
    </header>

    <main class="ac-main">
      <section class="ac-hero">
        <div class="ac-hero-copy">
          <span class="ac-kicker">{{ t.agentCenter.kicker }}</span>
          <h1>{{ t.agentCenter.title }}</h1>
          <p>{{ t.agentCenter.subtitle }}</p>
        </div>
        <div class="ac-hero-stats">
          <div v-for="([value, label]) in stats" :key="label"><strong>{{ value }}</strong><small>{{ label }}</small></div>
        </div>
      </section>

      <section class="ac-toolbar">
        <label class="ac-search">
          <IconGlyph :path="mdiMagnify" :size="17" />
          <input v-model="keyword" type="text" :placeholder="t.agentCenter.searchPlaceholder" />
          <button v-if="keyword" type="button" class="ac-search-clear" @click="keyword = ''">×</button>
        </label>
        <div class="ac-filters">
          <button
            v-for="filter in filters"
            :key="filter.key"
            type="button"
            :class="['ac-filter', { 'is-active': activeFilter === filter.key }]"
            @click="activeFilter = filter.key"
          >{{ filter.label }}</button>
        </div>
        <span class="ac-count">{{ t.agentCenter.total }} <b>{{ filteredAgents.length }}</b></span>
        <div class="ac-actions">
          <button class="ac-ghost" type="button" @click="showNotice(t.agentCenter.importTip)">
            <IconGlyph :path="mdiTrayArrowDown" :size="15" /><span>{{ t.agentCenter.importAgent }}</span>
          </button>
          <button class="ac-primary" type="button" @click="showNotice(t.agentCenter.createTip)">
            <IconGlyph :path="mdiPlus" :size="15" /><span>{{ t.agentCenter.createAgent }}</span>
          </button>
        </div>
      </section>

      <section v-if="filteredAgents.length" class="ac-grid">
        <article
          v-for="agent in filteredAgents"
          :key="agent.id"
          class="ac-card"
          tabindex="0"
          role="button"
          @click="openAgentChat(agent)"
          @keydown.enter.prevent="openAgentChat(agent)"
          @keydown.space.prevent="openAgentChat(agent)"
        >
          <span class="ac-card-grid" aria-hidden="true"></span>
          <header class="ac-card-head">
            <span class="ac-avatar"><IconGlyph :path="agentIcons[agent.id]" :size="24" /></span>
            <span class="ac-tag">{{ t.agentCenter.tags[agent.id] ?? agent.tag }}</span>
            <span class="ac-status"><i></i>{{ t.agentCenter.online }}</span>
          </header>
          <h2>{{ t.agents[agent.id].name }}</h2>
          <p>{{ t.agents[agent.id].description }}</p>
          <footer class="ac-card-foot">
            <span class="ac-skill"><IconGlyph :path="mdiShapeOutline" :size="14" />{{ agent.skills }} {{ t.agentCenter.skillUnit }}</span>
            <span class="ac-enter">{{ t.agentCenter.enter }}<IconGlyph :path="mdiChevronRight" :size="15" /></span>
          </footer>
        </article>
        <button v-if="!keyword.trim() && activeFilter === 'all'" class="ac-card ac-card--create" type="button" @click="showNotice(t.agentCenter.createTip)">
          <span class="ac-create-icon"><IconGlyph :path="mdiPlus" :size="22" /></span>
          <strong>{{ t.agentCenter.createAgent }}</strong>
          <small>{{ t.agentCenter.createHint }}</small>
        </button>
      </section>
      <p v-else class="ac-empty">{{ t.agentCenter.empty }}</p>
    </main>


    <transition name="ac-toast">
      <p v-if="notice" class="ac-notice" role="status">{{ notice }}</p>
    </transition>
  </div>
</template>

<style scoped>
.agent-center {
  --ac-gold: 232, 183, 93;
  position: relative;
  min-height: 100vh;
  padding: 0 0 56px;
  background: #03070d url('../static/image/bg.png') center top / cover no-repeat;
  overflow: hidden;
}
.agent-center::after {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(180deg, rgba(3, 7, 13, .82) 0%, rgba(3, 7, 13, .9) 32%, rgba(3, 7, 13, .96) 100%);
}
.agent-bg-grid {
  position: absolute; inset: 0; pointer-events: none; z-index: 1;
  background-image: linear-gradient(rgba(36, 106, 190, .05) 1px, transparent 1px), linear-gradient(90deg, rgba(36, 106, 190, .05) 1px, transparent 1px);
  background-size: 54px 54px;
  mask-image: radial-gradient(ellipse at 50% 0%, black 10%, transparent 72%);
}
.ac-topbar {
  position: relative; z-index: 3; height: 62px; display: flex; align-items: center; gap: 18px;
  padding: 0 max(32px, calc((100vw - 1360px) / 2));
  border-bottom: 1px solid rgba(80, 135, 205, .22);
  background: rgba(2, 7, 13, .72); backdrop-filter: blur(10px);
}
.ac-back {
  display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px;
  border: 1px solid rgba(73, 139, 222, .35); background: rgba(7, 17, 30, .7);
  color: #a9bdd6; font-size: 12.5px; cursor: pointer; transition: .2s ease;
}
.ac-back:hover { border-color: rgba(75, 158, 255, .7); color: #d9ecff; background: rgba(13, 49, 96, .6); }
.ac-crumb { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #64768d; }
.ac-crumb i { font-style: normal; color: #3b4d63; }
.ac-crumb strong { color: #cfe0f5; font-weight: 600; }

.ac-main { position: relative; z-index: 3; width: min(1360px, calc(100% - 64px)); margin: 0 auto; }

.ac-hero {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 40px;
  padding: 46px 0 30px; border-bottom: 1px solid rgba(73, 139, 222, .16);
}
.ac-kicker {
  display: inline-flex; align-items: center; gap: 8px;
  color: rgb(var(--ac-gold)); font-size: 12px; letter-spacing: .22em; text-transform: uppercase;
}
.ac-kicker::before { content: ""; width: 22px; height: 1px; background: currentColor; box-shadow: 0 0 8px currentColor; }
.ac-hero-copy h1 { margin: 14px 0 12px; font-size: 34px; font-weight: 600; letter-spacing: .02em; }
.ac-hero-copy p { margin: 0; max-width: 720px; color: #8b9bb0; font-size: 14px; line-height: 1.8; }
.ac-hero-stats { display: flex; align-items: stretch; gap: 0; flex: 0 0 auto; }
.ac-hero-stats div {
  min-width: 108px; padding: 4px 22px; display: flex; flex-direction: column; gap: 6px;
  border-left: 1px solid rgba(73, 139, 222, .2);
}
.ac-hero-stats strong { font: 26px/1 Consolas, monospace; color: #dcebff; }
.ac-hero-stats small { color: #6f8098; font-size: 12px; }

.ac-toolbar {
  display: flex; align-items: center; gap: 14px; flex-wrap: wrap;
  padding: 22px 0 18px;
}
.ac-search {
  display: flex; align-items: center; gap: 9px; height: 38px; width: 268px; padding: 0 12px;
  border: 1px solid rgba(73, 139, 222, .26); background: rgba(6, 16, 28, .88); color: #61748c;
}
.ac-search:focus-within { border-color: rgba(75, 158, 255, .62); box-shadow: 0 0 0 2px rgba(36, 124, 255, .1); }
.ac-search input {
  flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: none; color: #e2ecf5; font-size: 13px;
}
.ac-search input::placeholder { color: #56687f; }
.ac-search-clear { border: 0; background: none; color: #5d7089; font-size: 16px; line-height: 1; cursor: pointer; }
.ac-search-clear:hover { color: #9fc4ec; }
.ac-filters { display: flex; align-items: center; gap: 8px; }
.ac-filter {
  height: 32px; padding: 0 14px; border: 1px solid rgba(73, 139, 222, .24);
  background: rgba(5, 14, 25, .7); color: #8b9bb0; font-size: 12.5px; cursor: pointer; transition: .2s ease;
}
.ac-filter:hover { color: #cfe0f5; border-color: rgba(75, 158, 255, .45); }
.ac-filter.is-active {
  color: rgb(var(--ac-gold)); border-color: rgba(var(--ac-gold), .5);
  background: rgba(var(--ac-gold), .1); box-shadow: inset 0 0 14px rgba(var(--ac-gold), .08);
}
.ac-count { margin-left: 2px; color: #64768d; font-size: 12.5px; }
.ac-count b { color: #cfe0f5; font-weight: 600; }
.ac-actions { display: flex; align-items: center; gap: 10px; margin-left: auto; }
.ac-ghost, .ac-primary {
  display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 14px;
  font-size: 12.5px; cursor: pointer; transition: .2s ease;
}
.ac-ghost { border: 1px solid rgba(73, 139, 222, .32); background: rgba(7, 17, 30, .7); color: #a9bdd6; }
.ac-ghost:hover { border-color: rgba(75, 158, 255, .6); color: #dcebff; }
.ac-primary {
  border: 1px solid rgba(var(--ac-gold), .55); background: rgba(var(--ac-gold), .14); color: rgb(var(--ac-gold));
  box-shadow: inset 0 0 16px rgba(var(--ac-gold), .1);
}
.ac-primary:hover { background: rgba(var(--ac-gold), .22); box-shadow: 0 0 18px rgba(var(--ac-gold), .18); }

.ac-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-top: 6px; }
.ac-card {
  position: relative; overflow: hidden; padding: 22px 22px 18px;
  border: 1px solid rgba(73, 139, 222, .24); background: rgba(6, 16, 28, .9);
  cursor: pointer; transition: transform .22s ease, border-color .22s ease, background .22s ease;
}
.ac-card:hover, .ac-card:focus-visible {
  transform: translateY(-4px); border-color: rgba(var(--ac-gold), .48);
  background: rgba(9, 24, 42, .94); outline: 0;
  box-shadow: 0 16px 34px rgba(0, 0, 0, .34), inset 0 0 34px rgba(var(--ac-gold), .05);
}
.ac-card::after {
  content: ""; position: absolute; inset: 46% -40% -70% 26%;
  background: radial-gradient(circle, rgba(22, 106, 226, .2), transparent 64%); pointer-events: none;
}
.ac-card-grid {
  position: absolute; inset: 0 0 0 52%; opacity: .18;
  background-image: linear-gradient(rgba(63, 137, 231, .2) 1px, transparent 1px), linear-gradient(90deg, rgba(63, 137, 231, .2) 1px, transparent 1px);
  background-size: 26px 26px; mask-image: linear-gradient(90deg, transparent, black);
}
.ac-card-head { position: relative; display: flex; align-items: center; gap: 12px; }
.ac-avatar {
  width: 50px; height: 50px; display: grid; place-items: center;
  color: rgb(var(--ac-gold)); border: 1px solid rgba(var(--ac-gold), .42);
  background: rgba(var(--ac-gold), .12); box-shadow: inset 0 0 16px rgba(var(--ac-gold), .12);
  transition: .22s ease;
}
.ac-card:hover .ac-avatar { background: rgba(var(--ac-gold), .2); box-shadow: 0 0 18px rgba(var(--ac-gold), .16), inset 0 0 16px rgba(var(--ac-gold), .16); }
.ac-tag {
  padding: 3px 9px; border: 1px solid rgba(73, 139, 222, .3); background: rgba(13, 49, 96, .32);
  color: #7fa9d8; font-size: 11.5px;
}
.ac-status { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; color: #6f8098; font-size: 11.5px; }
.ac-status i { width: 6px; height: 6px; border-radius: 50%; background: #3ecf8e; box-shadow: 0 0 7px #3ecf8e; }
.ac-card h2 { position: relative; margin: 16px 0 0; font-size: 18px; font-weight: 600; letter-spacing: .01em; }
.ac-card p {
  position: relative; margin: 9px 0 0; min-height: 42px;
  display: -webkit-box; overflow: hidden; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  color: #7b8ca3; font-size: 12.5px; line-height: 1.7;
}
.ac-card-foot {
  position: relative; display: flex; align-items: center; justify-content: space-between;
  margin-top: 18px; padding-top: 13px; border-top: 1px solid rgba(73, 139, 222, .16);
}
.ac-skill { display: inline-flex; align-items: center; gap: 6px; color: #64768d; font-size: 12px; }
.ac-enter { display: inline-flex; align-items: center; gap: 3px; color: #6f8098; font-size: 12px; transition: color .2s ease; }
.ac-card:hover .ac-enter { color: rgb(var(--ac-gold)); }

.ac-card--create {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
  border-style: dashed; border-color: rgba(73, 139, 222, .32); background: rgba(5, 14, 25, .6);
  color: #7c8ea6; min-height: 208px; text-align: center;
}
.ac-card--create:hover {
  border-color: rgba(var(--ac-gold), .5); background: rgba(10, 25, 45, .72); transform: translateY(-4px);
  box-shadow: 0 16px 34px rgba(0, 0, 0, .3);
}
.ac-card--create::after { display: none; }
.ac-create-icon {
  width: 46px; height: 46px; display: grid; place-items: center; border-radius: 50%;
  color: rgb(var(--ac-gold)); border: 1px dashed rgba(var(--ac-gold), .48); background: rgba(var(--ac-gold), .08);
}
.ac-card--create strong { font-size: 15px; font-weight: 600; color: #cfdcea; }
.ac-card--create small { color: #61748c; font-size: 12px; }

.ac-empty {
  margin: 40px 0 0; padding: 54px 0; border: 1px dashed rgba(73, 139, 222, .26);
  color: #64768d; font-size: 13px; text-align: center;
}
.ac-notice {
  position: fixed; right: 28px; bottom: 28px; z-index: 40; margin: 0; padding: 11px 18px;
  border: 1px solid rgba(var(--ac-gold), .4); background: rgba(8, 21, 34, .96); color: #e8d9b0;
  font-size: 12.5px; box-shadow: 0 16px 34px rgba(0, 0, 0, .45);
}
.ac-toast-enter-active, .ac-toast-leave-active { transition: opacity .2s ease, transform .2s ease; }
.ac-toast-enter-from, .ac-toast-leave-to { opacity: 0; transform: translateY(8px); }

@media (max-width: 1100px) {
  .ac-main { width: min(100% - 40px, 920px); }
  .ac-topbar { padding: 0 20px; }
  .ac-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ac-hero { flex-direction: column; align-items: flex-start; gap: 22px; }
  .ac-hero-stats div:first-child { border-left: 0; padding-left: 0; }
  .ac-actions { margin-left: 0; }
}
@media (max-width: 720px) {
  .ac-main { width: calc(100% - 28px); }
  .ac-hero-copy h1 { font-size: 26px; }
  .ac-search { width: 100%; }
  .ac-grid { grid-template-columns: 1fr; }
  .ac-hero-stats { width: 100%; justify-content: space-between; }
  .ac-hero-stats div { min-width: 0; padding: 4px 14px; }
}
</style>
