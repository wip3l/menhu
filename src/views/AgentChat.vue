<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { ElDialog, ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus'
import {
  mdiAccount, mdiArrowLeft, mdiBinoculars, mdiChatProcessingOutline, mdiChevronDown, mdiChevronRight,
  mdiClockOutline, mdiEarth, mdiFileSearchOutline, mdiPaperclip, mdiPlus, mdiRobotOutline,
  mdiSend, mdiShapeOutline, mdiTargetVariant, mdiVectorCombine,
} from '@mdi/js'
import IconGlyph from '../components/IconGlyph.vue'
import { messages } from '../i18n'
import { portalAgents } from '../portal-data'

const props = defineProps({
  locale: { type: String, default: 'zh' },
  agentId: { type: String, default: 'osintAgent' },
})
const emit = defineEmits(['back', 'switch'])

const agentIcons = {
  osintAgent: mdiEarth,
  intelExtractionAgent: mdiFileSearchOutline,
  targetTrackAgent: mdiTargetVariant,
  intelFusionAgent: mdiVectorCombine,
  situationAssessmentAgent: mdiBinoculars,
}

const t = computed(() => messages[props.locale] ?? messages.zh)
const agent = computed(() => portalAgents.find(item => item.id === props.agentId) ?? portalAgents[0])
const messagesList = ref([])
const input = ref('')
const typing = ref(false)
const scrollRef = ref(null)
const inputRef = ref(null)
const notice = ref('')
const model = ref('follow')
const historyOpen = ref(true)
let noticeTimer

const histories = computed(() => {
  const script = t.value.agentScripts[agent.value.id]
  return (script?.suggestions ?? []).slice(0, 3).map((title, index) => ({ title, time: t.value.agentChatPage.historyTimes[index] ?? '' }))
})
const models = computed(() => [
  { key: 'follow', label: t.value.agentChatPage.modelFollow },
  { key: 'general', label: t.value.agentChatPage.modelGeneral },
  { key: 'domain', label: t.value.agentChatPage.modelDomain },
])
const activeModel = computed(() => models.value.find(item => item.key === model.value)?.label ?? '')

function resetConversation() {
  messagesList.value = []
  input.value = ''
  typing.value = false
  if (inputRef.value) inputRef.value.style.height = 'auto'
}
function switchAgent(id) {
  if (id === props.agentId) return
  // 直接改 hash，父级通过 agentId 变化重建会话
  window.location.hash = `#/tools/intelligent-center/${id}`
  emit('switch', id)
}
function newChat() {
  resetConversation()
  showNotice(t.value.agentChatPage.newChatTip)
  nextTick(() => inputRef.value?.focus())
}
function showNotice(text) {
  notice.value = text
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { notice.value = '' }, 2400)
}
async function scrollToBottom() {
  await nextTick()
  if (scrollRef.value) scrollRef.value.scrollTop = scrollRef.value.scrollHeight
}
function send(preset) {
  const text = (preset ?? input.value).trim()
  if (!text || typing.value) return
  messagesList.value.push({ role: 'user', text })
  input.value = ''
  if (inputRef.value) inputRef.value.style.height = 'auto'
  scrollToBottom()
  const script = t.value.agentScripts[agent.value.id]
  const matched = script?.suggestions.indexOf(text) ?? -1
  const reply = matched >= 0 ? script.replies[matched] : script?.fallback ?? t.value.agentChat.demoReply
  typing.value = true
  scrollToBottom()
  window.setTimeout(() => {
    typing.value = false
    messagesList.value.push({ role: 'agent', text: reply })
    scrollToBottom()
  }, Math.min(700 + reply.length * 11, 2100))
}
function autoGrow(event) {
  const el = event.target
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 132)}px`
}
function onEnter(event) {
  if (event.isComposing) return
  event.preventDefault()
  send()
}
watch(() => props.agentId, () => resetConversation(), { immediate: true })
</script>

<template>
  <div class="chat-shell">
    <aside class="chat-rail">
      <div class="rail-head">
        <button class="rail-back" type="button" @click="emit('back')">
          <IconGlyph :path="mdiArrowLeft" :size="15" /><span>{{ t.agentCenter.back }}</span>
        </button>
        <div class="rail-brand"><IconGlyph :path="mdiRobotOutline" :size="16" /><strong>{{ t.tools.intelligentCenter.name }}</strong></div>
      </div>

      <button class="rail-new" type="button" @click="newChat">
        <IconGlyph :path="mdiPlus" :size="16" /><span>{{ t.agentChatPage.newChat }}</span>
      </button>

      <div class="rail-group">
        <div class="rail-title">{{ t.agentChatPage.agents }}</div>
        <nav class="rail-agents">
          <button
            v-for="item in portalAgents"
            :key="item.id"
            type="button"
            :class="['rail-agent', { 'is-active': item.id === agentId }]"
            @click="switchAgent(item.id)"
          >
            <span class="rail-agent-icon"><IconGlyph :path="agentIcons[item.id]" :size="16" /></span>
            <span class="rail-agent-name">{{ t.agents[item.id].name }}</span>
            <span class="rail-agent-dot" aria-hidden="true"></span>
          </button>
        </nav>
      </div>

      <div class="rail-group rail-history">
        <button class="rail-title rail-title--toggle" type="button" @click="historyOpen = !historyOpen">
          <IconGlyph :path="mdiClockOutline" :size="14" /><span>{{ t.agentChatPage.history }}</span>
          <IconGlyph :path="mdiChevronDown" :size="14" :class="['rail-caret', { 'is-closed': !historyOpen }]" />
        </button>
        <div v-show="historyOpen" class="rail-history-list">
          <button v-for="item in histories" :key="item.title" type="button" class="rail-history-item" @click="send(item.title)">
            <IconGlyph :path="mdiChatProcessingOutline" :size="14" />
            <span>{{ item.title }}</span>
          </button>
          <button class="rail-more" type="button" @click="showNotice(t.agentChatPage.moreTip)">{{ t.agentChatPage.loadMore }}</button>
        </div>
      </div>
    </aside>

    <section class="chat-main">
      <header class="chat-topbar">
        <div class="topbar-agent">
          <span class="topbar-avatar"><IconGlyph :path="agentIcons[agent.id]" :size="19" /></span>
          <div class="topbar-copy">
            <strong>{{ t.agents[agent.id].name }}</strong>
            <small><i></i>{{ t.agentChatPage.online }} · {{ t.agentCenter.tags[agent.id] }}</small>
          </div>
        </div>
        <div class="topbar-actions">
          <span class="topbar-skill"><IconGlyph :path="mdiShapeOutline" :size="13" />{{ t.agentChatPage.skillMounted }}</span>
          <button class="topbar-ghost" type="button" @click="newChat">{{ t.agentChatPage.newChat }}</button>
        </div>
      </header>

      <div ref="scrollRef" :class="['chat-stream', { 'is-empty': !messagesList.length }]">
        <div v-if="!messagesList.length" class="chat-welcome">
          <span class="welcome-avatar"><IconGlyph :path="agentIcons[agent.id]" :size="30" /></span>
          <h1>{{ t.agentChatPage.welcome.replace('{name}', t.agents[agent.id].name) }}</h1>
          <p>{{ t.agents[agent.id].description }}{{ t.agentChatPage.welcomeTail }}</p>
          <div class="welcome-chips">
            <button v-for="item in t.agentScripts[agent.id].suggestions" :key="item" type="button" @click="send(item)">{{ item }}</button>
          </div>
        </div>

        <div class="chat-thread">
          <div v-for="(message, index) in messagesList" :key="index" :class="['msg', message.role]">
            <span class="msg-avatar"><IconGlyph :path="message.role === 'agent' ? agentIcons[agent.id] : mdiAccount" :size="15" /></span>
            <div class="msg-body">
              <span class="msg-meta">{{ message.role === 'agent' ? t.agents[agent.id].name : t.agentChatPage.you }}</span>
              <p class="msg-bubble">{{ message.text }}</p>
            </div>
          </div>
          <div v-if="typing" class="msg agent">
            <span class="msg-avatar"><IconGlyph :path="agentIcons[agent.id]" :size="15" /></span>
            <div class="msg-body"><p class="msg-bubble typing"><i></i><i></i><i></i></p></div>
          </div>
        </div>
      </div>

      <div class="chat-composer">
        <div class="composer-box">
          <textarea
            ref="inputRef"
            v-model="input"
            rows="1"
            :placeholder="t.agentChatPage.placeholder"
            @input="autoGrow"
            @keydown.enter="onEnter"
          ></textarea>
          <div class="composer-tools">
            <button class="composer-attach" type="button" :title="t.agentChatPage.attach" @click="showNotice(t.agentChatPage.attachTip)">
              <IconGlyph :path="mdiPaperclip" :size="17" />
            </button>
            <ElDropdown trigger="click" popper-class="portal-dropdown" @command="key => (model = key)">
              <button class="composer-model" type="button">
                <span>{{ activeModel }}</span><IconGlyph :path="mdiChevronDown" :size="13" />
              </button>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem v-for="item in models" :key="item.key" :command="item.key">{{ item.label }}</ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
            <button class="composer-send" type="button" :disabled="!input.trim() || typing" @click="send()">
              <IconGlyph :path="mdiSend" :size="16" />
            </button>
          </div>
        </div>
        <p class="composer-hint">{{ t.agentChatPage.hint }}</p>
      </div>
    </section>

    <transition name="chat-toast">
      <p v-if="notice" class="chat-notice" role="status">{{ notice }}</p>
    </transition>
  </div>
</template>

<style scoped>
.chat-shell {
  --ac-gold: 232, 183, 93;
  display: flex; height: 100dvh; min-height: 620px; overflow: hidden;
  color: #e2ecf5; background: #03070d;
}
.chat-rail {
  flex: 0 0 288px; display: flex; flex-direction: column; gap: 14px;
  padding: 16px 14px 14px; border-right: 1px solid rgba(73, 139, 222, .2);
  background: linear-gradient(180deg, rgba(6, 16, 28, .96), rgba(4, 11, 20, .99));
}
.rail-head { display: flex; flex-direction: column; gap: 12px; }
.rail-back {
  display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
  height: 28px; padding: 0 10px; border: 1px solid rgba(73, 139, 222, .3);
  background: rgba(7, 17, 30, .7); color: #9db1c9; font-size: 12px; cursor: pointer; transition: .2s ease;
}
.rail-back:hover { border-color: rgba(75, 158, 255, .62); color: #dcebff; }
.rail-brand {
  display: flex; align-items: center; gap: 9px; padding: 0 2px;
  color: rgb(var(--ac-gold)); font-size: 14px;
}
.rail-brand strong { color: #eaf2fb; font-size: 14.5px; font-weight: 600; letter-spacing: .03em; }
.rail-new {
  display: flex; align-items: center; justify-content: center; gap: 7px; height: 36px;
  border: 1px solid rgba(var(--ac-gold), .45); background: rgba(var(--ac-gold), .12);
  color: rgb(var(--ac-gold)); font-size: 13px; cursor: pointer; transition: .2s ease;
}
.rail-new:hover { background: rgba(var(--ac-gold), .2); box-shadow: 0 0 16px rgba(var(--ac-gold), .16); }
.rail-group { display: flex; flex-direction: column; gap: 6px; }
.rail-title {
  display: flex; align-items: center; gap: 7px; padding: 0 4px;
  color: #6d7f96; font-size: 11.5px; letter-spacing: .1em;
}
.rail-title--toggle { border: 0; background: none; cursor: pointer; text-align: left; }
.rail-title--toggle:hover { color: #a7bcd4; }
.rail-caret { margin-left: auto; transition: transform .2s ease; }
.rail-caret.is-closed { transform: rotate(-90deg); }
.rail-agents { display: flex; flex-direction: column; gap: 3px; }
.rail-agent {
  display: flex; align-items: center; gap: 9px; height: 38px; padding: 0 10px;
  border: 1px solid transparent; background: transparent; color: #a7b8cc;
  font-size: 13px; text-align: left; cursor: pointer; transition: .18s ease;
}
.rail-agent:hover { background: rgba(36, 124, 255, .09); color: #dbe9f8; }
.rail-agent.is-active {
  border-color: rgba(var(--ac-gold), .34); background: rgba(var(--ac-gold), .1);
  color: #f2e6c9; box-shadow: inset 2px 0 0 rgb(var(--ac-gold));
}
.rail-agent-icon { display: grid; place-items: center; width: 24px; height: 24px; color: #7fb4ef; }
.rail-agent.is-active .rail-agent-icon { color: rgb(var(--ac-gold)); }
.rail-agent-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rail-agent-dot { width: 5px; height: 5px; border-radius: 50%; background: #3ecf8e; box-shadow: 0 0 6px #3ecf8e; opacity: .8; }
.rail-history { margin-top: 4px; min-height: 0; overflow: hidden; }
.rail-history-list { display: flex; flex-direction: column; gap: 2px; overflow-y: auto; }
.rail-history-item {
  display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 0;
  background: none; color: #8fa2b8; font-size: 12.5px; text-align: left; cursor: pointer;
}
.rail-history-item span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rail-history-item:hover { background: rgba(36, 124, 255, .08); color: #d6e6f7; }
.rail-more { padding: 7px 10px; border: 0; background: none; color: #4f89c4; font-size: 12px; text-align: left; cursor: pointer; }
.rail-more:hover { color: #7fb4ef; }

.chat-main { flex: 1; min-width: 0; display: flex; flex-direction: column; position: relative; background: #03070d url('../static/image/bg.png') center top / cover no-repeat; }
.chat-main::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(180deg, rgba(3, 7, 13, .82), rgba(3, 7, 13, .93) 40%, rgba(3, 7, 13, .97));
}
.chat-topbar {
  position: relative; z-index: 2; flex: 0 0 62px; display: flex; align-items: center; justify-content: space-between;
  padding: 0 26px; border-bottom: 1px solid rgba(73, 139, 222, .18);
  background: rgba(3, 9, 16, .62); backdrop-filter: blur(8px);
}
.topbar-agent { display: flex; align-items: center; gap: 11px; }
.topbar-avatar {
  width: 34px; height: 34px; display: grid; place-items: center;
  color: rgb(var(--ac-gold)); border: 1px solid rgba(var(--ac-gold), .42); background: rgba(var(--ac-gold), .12);
}
.topbar-copy { display: flex; flex-direction: column; gap: 3px; }
.topbar-copy strong { font-size: 14px; font-weight: 600; }
.topbar-copy small { display: flex; align-items: center; gap: 6px; color: #6f8198; font-size: 11.5px; }
.topbar-copy small i { width: 6px; height: 6px; border-radius: 50%; background: #3ecf8e; box-shadow: 0 0 6px #3ecf8e; }
.topbar-actions { display: flex; align-items: center; gap: 12px; }
.topbar-skill { display: inline-flex; align-items: center; gap: 5px; color: #64768d; font-size: 12px; }
.topbar-ghost { height: 30px; padding: 0 12px; border: 1px solid rgba(73, 139, 222, .32); background: rgba(7, 17, 30, .7); color: #a9bdd6; font-size: 12.5px; cursor: pointer; transition: .2s ease; }
.topbar-ghost:hover { border-color: rgba(75, 158, 255, .62); color: #dcebff; }

.chat-stream { position: relative; z-index: 2; flex: 1; min-height: 0; overflow-y: auto; padding: 26px 0 10px; }
.chat-stream.is-empty { display: flex; align-items: center; justify-content: center; }
.chat-welcome {
  max-width: 820px; margin: 0 auto; padding: 34px 26px; text-align: center;
  background: radial-gradient(ellipse at center, rgba(3, 7, 13, .62), rgba(3, 7, 13, 0) 72%);
}
.welcome-avatar {
  width: 62px; height: 62px; margin: 0 auto 18px; display: grid; place-items: center;
  color: rgb(var(--ac-gold)); border: 1px solid rgba(var(--ac-gold), .42); background: rgba(var(--ac-gold), .1);
  box-shadow: inset 0 0 24px rgba(var(--ac-gold), .12), 0 0 26px rgba(var(--ac-gold), .08);
}
.chat-welcome h1 { margin: 0 0 10px; font-size: 22px; font-weight: 600; letter-spacing: .02em; }
.chat-welcome p { margin: 0 auto; max-width: 560px; color: #7f91a8; font-size: 13px; line-height: 1.85; }
.welcome-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin: 22px auto 0; }
.welcome-chips button {
  padding: 9px 16px; border: 1px solid rgba(73, 139, 222, .3); background: rgba(6, 16, 28, .8);
  color: #a9c6e6; font-size: 12.5px; cursor: pointer; transition: .2s ease;
}
.welcome-chips button:hover { border-color: rgba(var(--ac-gold), .5); color: #f2e6c9; background: rgba(var(--ac-gold), .1); transform: translateY(-1px); }

.chat-thread { max-width: 860px; margin: 0 auto; padding: 0 26px; display: flex; flex-direction: column; gap: 20px; }
.chat-welcome + .chat-thread { margin-top: 30px; }
.msg { display: flex; gap: 11px; align-items: flex-start; }
.msg.user { flex-direction: row-reverse; }
.msg-avatar {
  width: 30px; height: 30px; flex: 0 0 30px; display: grid; place-items: center;
  color: rgb(var(--ac-gold)); border: 1px solid rgba(var(--ac-gold), .32); background: rgba(var(--ac-gold), .09);
}
.msg.user .msg-avatar { color: #7db8ff; border-color: rgba(75, 158, 255, .32); background: rgba(36, 124, 255, .12); }
.msg-body { display: flex; flex-direction: column; gap: 6px; max-width: 76%; }
.msg.user .msg-body { align-items: flex-end; }
.msg-meta { color: #5f7288; font-size: 11.5px; }
.msg-bubble {
  margin: 0; padding: 12px 15px; border-radius: 10px; font-size: 13.5px; line-height: 1.78;
  white-space: pre-wrap; word-break: break-word;
}
.msg.agent .msg-bubble { background: rgba(9, 24, 42, .9); border: 1px solid rgba(55, 128, 226, .24); border-top-left-radius: 2px; color: #cfe0f5; }
.msg.user .msg-bubble { background: linear-gradient(135deg, #2b7dff, #1a5fd6); border-top-right-radius: 2px; color: #fff; box-shadow: 0 6px 18px rgba(36, 124, 255, .2); }
.msg-bubble.typing { display: flex; align-items: center; gap: 5px; padding: 15px 16px; }
.msg-bubble.typing i { width: 6px; height: 6px; border-radius: 50%; background: #7fa6d9; animation: typing 1.1s infinite ease-in-out; }
.msg-bubble.typing i:nth-child(2) { animation-delay: .18s; }
.msg-bubble.typing i:nth-child(3) { animation-delay: .36s; }
@keyframes typing { 0%, 60%, 100% { transform: translateY(0); opacity: .45; } 30% { transform: translateY(-4px); opacity: 1; } }

.chat-composer { position: relative; z-index: 2; flex: 0 0 auto; padding: 12px 26px 20px; }
.composer-box {
  max-width: 860px; margin: 0 auto; padding: 12px 14px 10px;
  border: 1px solid rgba(73, 139, 222, .3); border-radius: 12px;
  background: rgba(7, 18, 31, .92); box-shadow: 0 14px 34px rgba(0, 0, 0, .34);
  transition: border-color .2s ease, box-shadow .2s ease;
}
.composer-box:focus-within { border-color: rgba(75, 158, 255, .55); box-shadow: 0 14px 34px rgba(0, 0, 0, .38), 0 0 0 2px rgba(36, 124, 255, .09); }
.composer-box textarea {
  width: 100%; min-height: 24px; max-height: 132px; padding: 2px 2px 8px; border: 0; outline: 0; resize: none;
  background: none; color: #e8f1fb; font: inherit; font-size: 13.5px; line-height: 1.7;
}
.composer-box textarea::placeholder { color: #56687f; }
.composer-tools { display: flex; align-items: center; gap: 10px; }
.composer-attach {
  width: 28px; height: 28px; display: grid; place-items: center; border: 1px solid rgba(73, 139, 222, .28);
  background: rgba(11, 28, 48, .6); color: #7f97b4; cursor: pointer; transition: .2s ease;
}
.composer-attach:hover { border-color: rgba(75, 158, 255, .55); color: #bcd8f5; }
.composer-model {
  margin-left: auto; display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px;
  border: 1px solid rgba(73, 139, 222, .26); background: rgba(11, 28, 48, .5);
  color: #8fa6c0; font-size: 12px; cursor: pointer; transition: .2s ease;
}
.composer-model:hover { border-color: rgba(75, 158, 255, .5); color: #cfe2f7; }
.composer-send {
  width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 50%;
  color: #081525; background: linear-gradient(135deg, #e8b75d, #cf9a3c);
  box-shadow: 0 4px 14px rgba(var(--ac-gold), .3); cursor: pointer; transition: .18s ease;
}
.composer-send:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(var(--ac-gold), .45); }
.composer-send:disabled { opacity: .34; cursor: not-allowed; box-shadow: none; }
.composer-hint { max-width: 860px; margin: 9px auto 0; color: #4d5f76; font-size: 11.5px; text-align: center; }

.chat-notice {
  position: fixed; right: 26px; bottom: 26px; z-index: 40; margin: 0; padding: 10px 16px;
  border: 1px solid rgba(var(--ac-gold), .4); background: rgba(8, 21, 34, .96); color: #e8d9b0; font-size: 12.5px;
  box-shadow: 0 16px 34px rgba(0, 0, 0, .45);
}
.chat-toast-enter-active, .chat-toast-leave-active { transition: opacity .2s ease, transform .2s ease; }
.chat-toast-enter-from, .chat-toast-leave-to { opacity: 0; transform: translateY(8px); }

@media (max-width: 1100px) {
  .chat-rail { flex-basis: 244px; }
  .msg-body { max-width: 84%; }
}
@media (max-width: 820px) {
  .chat-shell { flex-direction: column; }
  .chat-rail { flex: 0 0 auto; max-height: 208px; border-right: 0; border-bottom: 1px solid rgba(73, 139, 222, .2); }
  .rail-history { display: none; }
  .chat-stream { padding-top: 14px; }
  .chat-welcome { margin-top: 10px; }
  .chat-composer { padding: 10px 14px 14px; }
  .chat-welcome h1 { font-size: 18px; }
}
</style>
