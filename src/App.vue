<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import gsap from 'gsap'
import { ElButton, ElDialog, ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus'
import {
  mdiAccount, mdiAntenna, mdiBookOpenPageVariantOutline, mdiChevronRight,
  mdiCrosshairsGps, mdiDatabaseArrowDownOutline, mdiFileDocumentEditOutline,
  mdiGraphOutline, mdiLanConnect, mdiMapMarkerPath, mdiMessageQuestionOutline,
  mdiRadar, mdiRobotOutline, mdiSearchWeb, mdiTranslate,
} from '@mdi/js'
import IconGlyph from './components/IconGlyph.vue'
import RadarScene from './components/RadarScene.vue'
import DomainKnowledge from './views/KnowledgeWorkspace.vue'
import OsintWorkspace from './views/OsintWorkspace.vue'
import IntelligentQaWorkspace from './views/IntelligentQaWorkspace.vue'
import AgentCenter from './views/AgentCenter.vue'
import AgentChat from './views/AgentChat.vue'
import { messages } from './i18n'
import { portalSystems, portalTools, portalAgents } from './portal-data'

const locale = ref('zh')
const dialogVisible = ref(false)
const selectedModule = ref('')
const isHeaderScrolled = ref(false)
const app = ref(null)
let gsapContext
const t = computed(() => messages[locale.value])
const systemIcons = {
  trackAnalysis: mdiMapMarkerPath,
  intelligenceAnalysis: mdiFileDocumentEditOutline,
  osintAnalysis: mdiSearchWeb,
  battlefieldSituation: mdiCrosshairsGps,
}
const toolIcons = {
  domainKnowledge: mdiBookOpenPageVariantOutline,
  intelligentQa: mdiMessageQuestionOutline,
  intelligentCenter: mdiRobotOutline,
  knowledgeSystem: mdiGraphOutline,
}
const systemCount = portalSystems.length
const overviewFigures = computed(() => [
  [String(systemCount).padStart(2, '0'), t.value.systemKicker],
  [String(portalTools.length).padStart(2, '0'), t.value.toolKicker],
])

function setLocale(nextLocale) { locale.value = nextLocale; document.documentElement.lang = nextLocale === 'zh' ? 'zh-CN' : 'en' }
function handleUserCommand(command) { selectedModule.value = t.value.userMenu[command]; dialogVisible.value = true }
function normalizeRoute() { return window.location.hash.replace(/^#\/?/, '') }
const currentRoute = ref(normalizeRoute())
// 问答页路由：#/tools/intelligent-center/<agentId>
const agentChatId = computed(() => {
  const matched = currentRoute.value.match(/^tools\/intelligent-center\/([A-Za-z]+)$/)
  return matched && portalAgents.some(agent => agent.id === matched[1]) ? matched[1] : ''
})
// 门户内的独立视图：领域知识库(iframe)、开源情报分析系统(本地原型)、情报智能问答(3.4)、智能中心与问答页
const currentView = computed(() => {
  const route = currentRoute.value
  if (route === 'tools/domain-knowledge' || route.startsWith('tools/domain-knowledge/')) return 'knowledge'
  if (route === 'tools/intelligent-qa' || route.startsWith('tools/intelligent-qa?') || route.startsWith('tools/intelligent-qa/')) return 'intelligentQa'
  if (route === 'systems/osint' || route.startsWith('systems/osint?') || route.startsWith('systems/osint/')) return 'osint'
  if (route === 'tools/intelligent-center' || route.startsWith('tools/intelligent-center/')) return agentChatId.value ? 'agentChat' : 'agentCenter'
  return 'portal'
})
const isKnowledgeView = computed(() => currentView.value === 'knowledge')
function openAgentChatRoute(id) { window.location.hash = `#/tools/intelligent-center/${id}` }
function backToAgentCenter() { window.location.hash = '#/tools/intelligent-center' }
function onHashChange() { currentRoute.value = normalizeRoute(); window.scrollTo({ top: 0 }) }
function openTool(tool, event) {
  if (!tool.route) return
  event.preventDefault()
  window.location.hash = `#${tool.route}`
}
// 业务系统卡片：配置了 url 走外链，配置了 route 走门户内页面
function openSystem(system, event) {
  if (!system.route) return
  event.preventDefault()
  window.location.hash = `#${system.route}`
}
function backToPortal() {
  currentRoute.value = ''
  if (window.location.hash) window.location.hash = '#/'
  window.scrollTo({ top: 0 })
}
function onScroll() { isHeaderScrolled.value = window.scrollY > 36 }
function setupAnimations() {
  gsapContext?.revert()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  gsapContext = gsap.context(() => {
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.site-header', { y: -18, opacity: 0, duration: .55 })
      .from('.hero-copy > *', { y: 20, opacity: 0, duration: .52, stagger: .07 }, '-=.25')
      .from('.overview-panel', { x: 24, opacity: 0, duration: .55 }, '-=.36')
      .from('.system-card', { y: 22, opacity: 0, duration: .5, stagger: .055 }, '-=.22')
      .from('.tool-card', { y: 14, opacity: 0, duration: .42, stagger: .05 }, '-=.28')
    gsap.to('.signal-sweep', { rotate: 360, duration: 9, repeat: -1, ease: 'none' })
    gsap.to('.pulse-dot', { scale: 1.7, opacity: .18, duration: 1.6, repeat: -1, yoyo: true, ease: 'sine.inOut' })
  }, app.value)
}
watch(locale, async () => { await nextTick(); setupAnimations() })
watch(currentView, async (view) => {
  if (view !== 'portal') { gsapContext?.revert(); gsapContext = null; return }
  await nextTick(); setupAnimations()
})
onMounted(() => { setupAnimations(); window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('hashchange', onHashChange) })
onBeforeUnmount(() => { gsapContext?.revert(); window.removeEventListener('scroll', onScroll); window.removeEventListener('hashchange', onHashChange) })
</script>

<template>
  <div ref="app" class="app-shell">
    <DomainKnowledge v-if="isKnowledgeView" @back="backToPortal" />
    <OsintWorkspace v-else-if="currentView === 'osint'" @back="backToPortal" />
    <IntelligentQaWorkspace v-else-if="currentView === 'intelligentQa'" @back="backToPortal" />
    <AgentCenter v-else-if="currentView === 'agentCenter'" :locale="locale" @back="backToPortal" />
    <AgentChat
      v-else-if="currentView === 'agentChat'"
      :locale="locale"
      :agent-id="agentChatId"
      @back="backToAgentCenter"
      @switch="openAgentChatRoute"
    />
    <template v-else>
    <header :class="['site-header', { 'is-scrolled': isHeaderScrolled }]">
      <div class="header-actions">
        <ElDropdown trigger="click" popper-class="portal-dropdown" @command="setLocale">
          <button class="icon-button language-button" type="button" aria-label="切换语言"><IconGlyph :path="mdiTranslate" :size="18" /><span>{{ locale === 'zh' ? '中' : 'EN' }}</span></button>
          <template #dropdown><ElDropdownMenu><ElDropdownItem command="zh">简体中文</ElDropdownItem><ElDropdownItem command="en">English</ElDropdownItem></ElDropdownMenu></template>
        </ElDropdown>
        <ElDropdown trigger="click" popper-class="portal-dropdown" @command="handleUserCommand">
          <button class="icon-button account-button" type="button" aria-label="用户菜单"><IconGlyph :path="mdiAccount" :size="20" /></button>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="profile">{{ t.userMenu.profile }}</ElDropdownItem>
              <ElDropdownItem command="password">{{ t.userMenu.password }}</ElDropdownItem>
              <ElDropdownItem divided command="logout">{{ t.userMenu.logout }}</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </div>
    </header>

    <main id="home" class="portal-home">
      <RadarScene /><div class="portal-overlay"></div>
      <div class="page-container portal-content">
        <section class="compact-hero">
          <div class="hero-copy"><h1><span>{{ t.titleTop }}</span><strong>{{ t.titleAccent }}</strong></h1><p>{{ t.summary }}</p></div>
          <aside class="overview-panel"><div class="overview-radar" aria-hidden="true"><span class="radar-ring radar-ring--outer"></span><span class="radar-ring radar-ring--inner"></span><span class="signal-sweep"></span><i class="pulse-dot"></i></div><div class="overview-data"><span v-for="([value, label]) in overviewFigures" :key="label"><strong>{{ value }}</strong><small>{{ label }}</small></span></div></aside>
        </section>
        <section id="systems" class="entry-section systems-entry">
          <div class="entry-heading"><h2>{{ t.systemKicker }}</h2></div>
          <div class="system-groups">
            <div class="system-group">
              <div class="system-grid">
                <a v-for="system in portalSystems" :key="system.id" class="system-card" :class="{ 'is-disabled': !system.url && !system.route && !system.page }" :href="system.page || system.url || (system.route ? '#' + system.route : undefined)" :target="system.url ? '_blank' : undefined" :rel="system.url ? 'noopener noreferrer' : undefined" @click="openSystem(system, $event)"><span class="card-grid-pattern"></span><span class="card-icon"><IconGlyph :path="systemIcons[system.id]" :size="29" /></span><strong>{{ t.systems[system.id] }}</strong><span class="card-action">{{ t.enterSystem }}<IconGlyph :path="mdiChevronRight" :size="17" /></span></a>
              </div>
            </div>
          </div>
        </section>
        <section id="tools" class="entry-section tools-entry">
          <div class="entry-heading"><h2>{{ t.toolKicker }}</h2></div>
          <div class="tool-grid"><a v-for="tool in portalTools" :key="tool.id" class="tool-card" :class="{ 'is-disabled': !tool.url && !tool.route }" :href="tool.url || (tool.route ? '#' + tool.route : undefined)" :target="tool.url ? '_blank' : undefined" rel="noopener noreferrer" @click="openTool(tool, $event)"><span class="tool-icon"><IconGlyph :path="toolIcons[tool.id]" :size="23" /></span><span class="tool-content"><strong>{{ t.tools[tool.id].name }}</strong><small>{{ t.tools[tool.id].description }}</small></span><IconGlyph class="tool-arrow" :path="mdiChevronRight" :size="19" /></a></div>
        </section>
      </div>
    </main>
    <ElDialog v-model="dialogVisible" class="portal-dialog" :title="t.dialogTitle" width="430px" align-center><div class="dialog-module"><span class="dialog-icon"><IconGlyph :path="mdiLanConnect" :size="27" /></span><div><strong>{{ selectedModule }}</strong><p>{{ t.dialogText }}</p></div></div><template #footer><ElButton type="primary" @click="dialogVisible = false">{{ t.confirm }}</ElButton></template></ElDialog>
    </template>
  </div>
</template>
