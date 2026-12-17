<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import gsap from 'gsap'
import { ElButton, ElDialog, ElDropdown, ElDropdownItem, ElDropdownMenu, ElInput, ElMessage } from 'element-plus'
import {
  mdiAccount, mdiCheckboxMultipleBlankOutline, mdiChevronRight,
  mdiDatabaseOutline, mdiFileDocumentEditOutline, mdiGraphOutline, mdiLanConnect,
  mdiMessageQuestionOutline, mdiRobotOutline, mdiSearchWeb, mdiTranslate,
} from '@mdi/js'
import systemLogo from './static/image/system-logo.png'
import IconGlyph from './components/IconGlyph.vue'
import RadarScene from './components/RadarScene.vue'
import DataCenterWorkspace from './views/DataCenterWorkspace.vue'
import DomainKnowledge from './views/KnowledgeWorkspace.vue'
import OsintWorkspace from './views/OsintWorkspace.vue'
import IntelligentQaWorkspace from './views/IntelligentQaWorkspace.vue'
import AgentCenter from './views/AgentCenter.vue'
import AgentChat from './views/AgentChat.vue'
import ShiftDailyReport from './views/ShiftDailyReport.vue'
import { messages } from './i18n'
import { portalSystems, portalTools, portalAgents } from './portal-data'
import { getSharedUserProfile, saveSharedUserProfile } from './shared/ew-knowledge-bridge'

const locale = ref('zh')
const profileDialogVisible = ref(false)
const passwordDialogVisible = ref(false)
const infoDialogVisible = ref(false)
const userProfile = ref(getSharedUserProfile())
const passwordForm = ref({ oldPwd: '', newPwd: '', confirmPwd: '' })
const isHeaderScrolled = ref(false)
const app = ref(null)
let gsapContext
const t = computed(() => messages[locale.value] || messages.zh)
const systemIcons = {
  trackAnalysis: mdiCheckboxMultipleBlankOutline,
  intelligenceAnalysis: mdiFileDocumentEditOutline,
  osintAnalysis: mdiSearchWeb,
  knowledgeSystem: mdiGraphOutline,
}
const toolIcons = {
  dataCenter: mdiDatabaseOutline,
  intelligentCenter: mdiRobotOutline,
  intelligentQa: mdiMessageQuestionOutline,
  shiftDailyReport: mdiFileDocumentEditOutline,
}
const systemCount = portalSystems.length
const overviewFigures = computed(() => [
  [String(systemCount).padStart(2, '0'), t.value.systemKicker],
  [String(portalTools.length).padStart(2, '0'), t.value.toolKicker],
])

function setLocale(nextLocale) {
  locale.value = nextLocale
  document.documentElement.lang = nextLocale === 'zh' ? 'zh-CN' : nextLocale === 'fr' ? 'fr-FR' : 'en'
}
function handleUserCommand(command) {
  if (command === 'profile') profileDialogVisible.value = true
  else if (command === 'info') infoDialogVisible.value = true
  else if (command === 'password') {
    passwordForm.value = { oldPwd: '', newPwd: '', confirmPwd: '' }
    passwordDialogVisible.value = true
  } else if (command === 'logout') {
    ElMessage.info('当前为本地免登录演示模式，已重置会话状态')
  }
}
function saveProfile() {
  saveSharedUserProfile(userProfile.value)
  profileDialogVisible.value = false
  ElMessage.success('个人信息与语言偏好已保存')
}
function submitPasswordChange() {
  if (!passwordForm.value.oldPwd || !passwordForm.value.newPwd) {
    ElMessage.warning('请填写原密码与新密码')
    return
  }
  if (passwordForm.value.newPwd !== passwordForm.value.confirmPwd) {
    ElMessage.warning('两次输入的新密码不一致')
    return
  }
  passwordDialogVisible.value = false
  ElMessage.success('密码已更新（本地原型校验通过）')
}
function normalizeRoute() { return window.location.hash.replace(/^#\/?/, '') }
const currentRoute = ref(normalizeRoute())
// 问答页路由：#/tools/intelligent-center/<agentId>
const agentChatId = computed(() => {
  const matched = currentRoute.value.match(/^tools\/intelligent-center\/([A-Za-z]+)$/)
  return matched && portalAgents.some(agent => agent.id === matched[1]) ? matched[1] : ''
})
// 门户内的独立视图：数据中心(数据源管理/数据集成)、对象档案兼容视图、情报数据服务(本地原型)、情报智能问答(3.4)、智能中心与问答页、值班日报生成
const currentView = computed(() => {
  const route = currentRoute.value
  if (route === 'tools/data-center' || route.startsWith('tools/data-center/')) return 'dataCenter'
  if (route === 'tools/domain-knowledge' || route.startsWith('tools/domain-knowledge?') || route.startsWith('tools/domain-knowledge/')) return 'knowledge'
  if (route === 'tools/intelligent-qa' || route.startsWith('tools/intelligent-qa?') || route.startsWith('tools/intelligent-qa/')) return 'intelligentQa'
  if (route === 'tools/daily-report' || route.startsWith('tools/daily-report/')) return 'dailyReport'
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
    <DataCenterWorkspace v-if="currentView === 'dataCenter'" @back="backToPortal" />
    <DomainKnowledge v-else-if="isKnowledgeView" @back="backToPortal" />
    <OsintWorkspace v-else-if="currentView === 'osint'" @back="backToPortal" />
    <IntelligentQaWorkspace v-else-if="currentView === 'intelligentQa'" @back="backToPortal" />
    <ShiftDailyReport v-else-if="currentView === 'dailyReport'" @back="backToPortal" />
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
      <div class="page-container site-header-inner">
        <a class="portal-brand" href="#/" aria-label="情报分析与智能辅助系统首页" @click.prevent="backToPortal">
          <img :src="systemLogo" alt="" width="42" height="42" />
        </a>
        <div class="header-actions">
          <ElDropdown trigger="click" popper-class="portal-dropdown" @command="setLocale">
            <button class="icon-button language-button" type="button" aria-label="切换语言"><IconGlyph :path="mdiTranslate" :size="18" /><span>{{ locale === 'zh' ? '中' : locale === 'fr' ? 'FR' : 'EN' }}</span></button>
            <template #dropdown><ElDropdownMenu><ElDropdownItem command="zh">简体中文</ElDropdownItem><ElDropdownItem command="en">英语</ElDropdownItem><ElDropdownItem command="fr">法语</ElDropdownItem></ElDropdownMenu></template>
          </ElDropdown>
          <ElDropdown trigger="click" popper-class="portal-dropdown" @command="handleUserCommand">
            <button class="icon-button account-button" type="button" aria-label="用户菜单"><IconGlyph :path="mdiAccount" :size="20" /></button>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem command="profile">{{ t.userMenu.profile }}</ElDropdownItem>
                <ElDropdownItem command="password">{{ t.userMenu.password }}</ElDropdownItem>
                <ElDropdownItem command="info">{{ t.userMenu.info }}</ElDropdownItem>
                <ElDropdownItem divided command="logout">{{ t.userMenu.logout }}</ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>
        </div>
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
          <div class="tool-grid"><a v-for="tool in portalTools" :key="tool.id" class="tool-card" :class="{ 'is-disabled': !tool.url && !tool.route && !tool.page }" :href="tool.page || tool.url || (tool.route ? '#' + tool.route : undefined)" :target="tool.url ? '_blank' : undefined" :rel="tool.url ? 'noopener noreferrer' : undefined" @click="openTool(tool, $event)"><span class="tool-icon"><IconGlyph :path="toolIcons[tool.id]" :size="23" /></span><span class="tool-content"><strong>{{ t.tools[tool.id].name }}</strong></span><IconGlyph class="tool-arrow" :path="mdiChevronRight" :size="19" /></a></div>
        </section>
      </div>
    </main>

    <!-- 个人中心弹窗 -->
    <ElDialog v-model="profileDialogVisible" class="portal-dialog" title="个人中心 · 用户档案与系统配置" width="500px" align-center>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 14px; color: #d6e6f7; margin-bottom: 14px">
        <div><strong>账号：</strong>{{ userProfile.username }}</div>
        <div><strong>姓名：</strong>{{ userProfile.fullName }}</div>
        <div><strong>角色：</strong>{{ userProfile.role }}</div>
        <div><strong>是否为管理员：</strong>{{ userProfile.isAdmin ? '是' : '否' }}</div>
        <div style="grid-column: 1 / -1"><strong>所属单位：</strong><ElInput v-model="userProfile.department" size="small" style="margin-top: 4px" /></div>
        <div style="grid-column: 1 / -1"><strong>到期时间：</strong>{{ userProfile.expiresAt }}</div>
      </div>
      <div style="display: flex; align-items: center; gap: 10px; font-size: 14px; color: #b7d0e8; border-top: 1px solid #1e3550; padding-top: 12px">
        <span>系统语言：</span>
        <ElButton size="small" :type="locale === 'zh' ? 'primary' : 'default'" @click="setLocale('zh')">中文</ElButton>
        <ElButton size="small" :type="locale === 'en' ? 'primary' : 'default'" @click="setLocale('en')">英语</ElButton>
        <ElButton size="small" :type="locale === 'fr' ? 'primary' : 'default'" @click="setLocale('fr')">法语</ElButton>
      </div>
      <template #footer>
        <ElButton @click="profileDialogVisible = false">关闭</ElButton>
        <ElButton type="primary" @click="saveProfile">保存配置</ElButton>
      </template>
    </ElDialog>

    <!-- 修改密码弹窗 -->
    <ElDialog v-model="passwordDialogVisible" class="portal-dialog" title="修改密码" width="430px" align-center>
      <div style="display: flex; flex-direction: column; gap: 10px">
        <ElInput v-model="passwordForm.oldPwd" type="password" show-password placeholder="请输入原密码" />
        <ElInput v-model="passwordForm.newPwd" type="password" show-password placeholder="请输入新密码" />
        <ElInput v-model="passwordForm.confirmPwd" type="password" show-password placeholder="请再次确认新密码" />
      </div>
      <template #footer>
        <ElButton @click="passwordDialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="submitPasswordChange">确认修改</ElButton>
      </template>
    </ElDialog>

    <!-- 系统版本与融合说明弹窗 -->
    <ElDialog v-model="infoDialogVisible" class="portal-dialog" title="系统版本与功能融合说明" width="520px" align-center>
      <div class="dialog-module" style="align-items: flex-start">
        <span class="dialog-icon"><IconGlyph :path="mdiLanConnect" :size="27" /></span>
        <div style="font-size: 14px; line-height: 1.7; color: #cde0f3">
          <strong>情报分析与智能辅助系统 · 统一融合版 (v2.0.0.1)</strong>
          <p style="margin: 6px 0 0">全面融合「电子对抗情报分析系统」与「情报分析与智能辅助系统」全部功能：涵盖情报数据服务（开源数据服务与管理）、情报分析挖掘（活动规律、载荷规律、组网规律及目标融合）、电子对抗知识体系（本体建模、情报知识库、代码仓库及 MCP/工作流/Skills）、数据中心（数据源管理与数据集成）、情报智能问答及值班日报生成。</p>
        </div>
      </div>
      <template #footer><ElButton type="primary" @click="infoDialogVisible = false">{{ t.confirm }}</ElButton></template>
    </ElDialog>
    </template>
  </div>
</template>
