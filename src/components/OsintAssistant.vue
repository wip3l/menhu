<script setup>
// 开源情报智能助手面板 —— 右侧停靠分栏（对齐参考系统 .osint-assistant.is-open）
// 顶栏含 Agent 在线状态胶囊、新建对话、历史会话列表、重新生成与收起；支持工具调用药丸与结构化展示
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  mdiCheckCircleOutline, mdiClose, mdiHistory, mdiPlus, mdiRefresh, mdiRobotOutline, mdiSend,
} from '@mdi/js'
import IconGlyph from './IconGlyph.vue'
import { OSINT_ASSISTANT_SUGGESTIONS, answerOsintQuestion, buildGreeting } from '../osint/assistant'

const props = defineProps({
  open: { type: Boolean, default: false },
  context: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['close'])

const input = ref('')
const typing = ref(false)
const showHistory = ref(false)
const bodyRef = ref(null)
let messageId = 0
let timer = 0

const sessions = ref([])
const activeSessionId = ref('')

const currentSession = computed(() => sessions.value.find((s) => s.id === activeSessionId.value) || null)
const messages = computed(() => currentSession.value?.messages || [])
const suggestions = computed(() => OSINT_ASSISTANT_SUGGESTIONS.slice(0, 3))

const scrollToBottom = async () => {
  await nextTick()
  if (bodyRef.value) bodyRef.value.scrollTop = bodyRef.value.scrollHeight
}

function createSession(title = '当前会话') {
  const id = `S-${Date.now().toString(36)}`
  const now = new Date()
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const sess = {
    id,
    title,
    time,
    messages: [
      {
        id: (messageId += 1),
        role: 'assistant',
        tools: ['load_skill_through_path'],
        text: buildGreeting(props.context),
      },
    ],
  }
  sessions.value.unshift(sess)
  activeSessionId.value = id
  showHistory.value = false
  scrollToBottom()
}

function inferTools(question) {
  if (/DS-|数据集|台账|候选|入库|抽取|任务|管道/.test(question)) {
    return ['load_skill_through_path', 'inspect_osint_pipeline']
  }
  if (/摩洛哥|突尼斯|利比亚|尼日尔|马里|毛里塔尼亚|西撒哈拉|基地|机场|跑道/.test(question)) {
    return ['load_skill_through_path', 'query_region_airbase']
  }
  return ['load_skill_through_path', 'query_osint_catalog']
}

const ask = (text, isRegenerate = false) => {
  const question = String(text || '').trim()
  if (!question) return
  if (!currentSession.value) createSession()
  const sess = currentSession.value
  if (!isRegenerate) {
    sess.messages.push({ id: (messageId += 1), role: 'user', text: question })
    if (sess.title === '当前会话') sess.title = question.slice(0, 14)
    input.value = ''
  }
  typing.value = true
  showHistory.value = false
  scrollToBottom()
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    sess.messages.push({
      id: (messageId += 1),
      role: 'assistant',
      tools: inferTools(question),
      text: answerOsintQuestion(question, props.context),
    })
    typing.value = false
    scrollToBottom()
  }, 280)
}

function regenerateLast() {
  const sess = currentSession.value
  if (!sess || typing.value) return
  const lastUserIdx = [...sess.messages].map((m) => m.role).lastIndexOf('user')
  if (lastUserIdx < 0) return
  const lastQuestion = sess.messages[lastUserIdx].text
  sess.messages.splice(lastUserIdx + 1)
  ask(lastQuestion, true)
}

function selectSession(id) {
  activeSessionId.value = id
  showHistory.value = false
  scrollToBottom()
}

function formatLines(text) {
  return String(text || '').split('\n').map((line) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('【') && trimmed.includes('】')) return { kind: 'heading', text: trimmed }
    if (trimmed.startsWith('· ') || trimmed.startsWith('- ')) return { kind: 'bullet', text: trimmed.slice(2) }
    return { kind: 'para', text: line }
  })
}

watch(
  () => props.open,
  (open) => {
    if (open && !sessions.value.length) createSession('当前会话')
  },
  { immediate: true },
)

onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <aside class="osint-assistant" :class="{ 'is-open': open }" aria-label="智能助手" :aria-hidden="!open">
    <header class="as-head">
      <div class="as-title">
        <IconGlyph :path="mdiRobotOutline" :size="17" />
        <span>智能助手</span>
        <span class="agent-pill"><i></i>Agent 在线</span>
      </div>
      <div class="as-actions">
        <button class="as-icon" type="button" title="新建对话" @click="createSession('当前会话')">
          <IconGlyph :path="mdiPlus" :size="15" />
        </button>
        <button class="as-icon" :class="{ 'is-on': showHistory }" type="button" title="历史会话列表" @click="showHistory = !showHistory">
          <IconGlyph :path="mdiHistory" :size="15" />
        </button>
        <button class="as-icon" type="button" title="重新生成最后一条回答" @click="regenerateLast">
          <IconGlyph :path="mdiRefresh" :size="15" />
        </button>
        <button class="as-icon" type="button" title="收起智能助手" @click="emit('close')">
          <IconGlyph :path="mdiClose" :size="15" />
        </button>
      </div>
    </header>

    <!-- 历史会话抽拉列表 -->
    <div v-if="showHistory" class="as-history">
      <div class="hist-title">
        <span>历史会话（{{ sessions.length }}）</span>
        <button type="button" @click="createSession('当前会话')">+ 新建</button>
      </div>
      <button
        v-for="s in sessions"
        :key="s.id"
        type="button"
        class="hist-row"
        :class="{ 'is-active': s.id === activeSessionId }"
        @click="selectSession(s.id)"
      >
        <b>{{ s.title }}</b>
        <time>{{ s.time }}</time>
      </button>
    </div>

    <div ref="bodyRef" class="as-body">
      <div v-for="message in messages" :key="message.id" class="as-row" :class="message.role">
        <span v-if="message.role === 'assistant'" class="as-avatar">
          <IconGlyph :path="mdiRobotOutline" :size="13" />
        </span>
        <div class="as-bubble">
          <div v-if="message.role === 'assistant' && message.tools?.length" class="tool-pills">
            <span v-for="tool in message.tools" :key="tool" class="tool-pill">
              <IconGlyph :path="mdiCheckCircleOutline" :size="11" />{{ tool }}
            </span>
          </div>
          <div class="as-md">
            <template v-for="(line, idx) in formatLines(message.text)" :key="idx">
              <strong v-if="line.kind === 'heading'" class="md-head">{{ line.text }}</strong>
              <div v-else-if="line.kind === 'bullet'" class="md-bullet"><i></i><span>{{ line.text }}</span></div>
              <p v-else-if="line.text" class="md-p">{{ line.text }}</p>
            </template>
          </div>
        </div>
      </div>

      <div v-if="typing" class="as-row assistant">
        <span class="as-avatar"><IconGlyph :path="mdiRobotOutline" :size="13" /></span>
        <div class="as-bubble is-typing"><i></i><i></i><i></i></div>
      </div>
    </div>

    <div class="as-chips">
      <button v-for="item in suggestions" :key="item" type="button" class="as-chip" @click="ask(item)">
        {{ item }}
      </button>
    </div>

    <form class="as-input" @submit.prevent="ask(input)">
      <input
        v-model="input"
        class="as-field"
        type="text"
        placeholder="向情报分析智能体提问…"
        aria-label="输入问题"
      />
      <button class="as-send" type="submit" :disabled="!input.trim()" title="发送">
        <IconGlyph :path="mdiSend" :size="16" />
      </button>
    </form>
  </aside>
</template>

<style scoped>
.osint-assistant {
  display: flex;
  flex: 0 0 0;
  flex-direction: column;
  width: 0;
  height: 100%;
  overflow: hidden;
  border-left: 1px solid transparent;
  background: #08131f;
  transition: flex-basis 0.28s ease, width 0.28s ease, border-color 0.28s ease;
}
.osint-assistant.is-open {
  flex-basis: 372px;
  width: 372px;
  border-left-color: #1a2c44;
  box-shadow: -14px 0 32px rgba(0, 0, 0, 0.28);
}

.as-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  height: 46px;
  padding: 0 10px 0 14px;
  border-bottom: 1px solid #1a2c44;
  white-space: nowrap;
}
.as-title {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #e2ecf5;
  font-size: 13px;
  font-weight: 500;
}
.as-title :deep(.icon-glyph) { color: #64b8ff; }
.agent-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 7px;
  border-radius: 9px;
  background: rgba(46, 204, 113, 0.12);
  color: #4cd987;
  font-size: 10.5px;
  font-weight: 400;
}
.agent-pill i { width: 5px; height: 5px; border-radius: 50%; background: #4cd987; }

.as-actions { display: flex; align-items: center; gap: 2px; }
.as-icon {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  cursor: pointer;
}
.as-icon:hover, .as-icon.is-on { background: rgba(100, 184, 255, 0.12); color: #64b8ff; }

.as-history {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 12px;
  border-bottom: 1px solid #1a2c44;
  background: #0a1728;
  max-height: 168px;
  overflow-y: auto;
}
.hist-title { display: flex; justify-content: space-between; font-size: 11px; color: #7c90a6; }
.hist-title button { border: 0; background: none; color: #64b8ff; font-size: 11px; cursor: pointer; }
.hist-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid #1a2c44;
  border-radius: 4px;
  background: #0d1c2f;
  color: #c5d4e4;
  font-size: 11.5px;
  cursor: pointer;
}
.hist-row.is-active { border-color: #64b8ff; color: #eaf4ff; }
.hist-row b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; }
.hist-row time { font-family: Consolas, monospace; font-size: 10px; color: #5a6b80; }

.as-body {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding: 14px 12px;
}
.as-row { display: flex; align-items: flex-start; gap: 7px; }
.as-row.user { flex-direction: row-reverse; }
.as-avatar {
  display: grid;
  flex: 0 0 24px;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(100, 184, 255, 0.14);
  color: #64b8ff;
}
.as-bubble {
  max-width: 85%;
  padding: 8px 11px;
  border: 1px solid #1a2c44;
  border-radius: 8px;
  background: #0d1c2d;
  color: #c5d4e4;
  font-size: 12.5px;
  line-height: 1.68;
  word-break: break-word;
}
.as-row.user .as-bubble {
  border-color: transparent;
  background: rgba(100, 184, 255, 0.16);
  color: #e2ecf5;
}
.tool-pills { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 6px; }
.tool-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border: 1px solid rgba(23, 199, 187, 0.3);
  border-radius: 3px;
  background: rgba(23, 199, 187, 0.1);
  color: #5fe3a1;
  font-family: Consolas, monospace;
  font-size: 10px;
}
.as-md { display: flex; flex-direction: column; gap: 3px; }
.md-head { display: block; color: #eaf4ff; font-weight: 600; font-size: 12.5px; }
.md-bullet { display: flex; align-items: flex-start; gap: 6px; }
.md-bullet i { flex-shrink: 0; width: 4px; height: 4px; margin-top: 8px; border-radius: 50%; background: #64b8ff; }
.md-p { margin: 0; }

.as-bubble.is-typing { display: flex; gap: 4px; align-items: center; height: 32px; }
.as-bubble.is-typing i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #8b9cb0;
  animation: as-blink 1.1s infinite ease-in-out;
}
.as-bubble.is-typing i:nth-child(2) { animation-delay: 0.16s; }
.as-bubble.is-typing i:nth-child(3) { animation-delay: 0.32s; }
@keyframes as-blink {
  0%, 70%, 100% { opacity: 0.28; transform: translateY(0); }
  35% { opacity: 1; transform: translateY(-2px); }
}

.as-chips {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 12px 8px;
}
.as-chip {
  padding: 4px 9px;
  border: 1px solid #243b57;
  border-radius: 11px;
  background: transparent;
  color: #8b9cb0;
  font: inherit;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
}
.as-chip:hover { border-color: #64b8ff; color: #64b8ff; }

.as-input {
  display: flex;
  flex-shrink: 0;
  gap: 7px;
  padding: 10px 12px 12px;
  border-top: 1px solid #1a2c44;
}
.as-field {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #0b1725;
  color: #e2ecf5;
  font: inherit;
  font-size: 12.5px;
  outline: none;
}
.as-field::placeholder { color: #5a6b80; }
.as-field:focus { border-color: #64b8ff; }
.as-send {
  display: grid;
  flex: 0 0 32px;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid #64b8ff;
  border-radius: 4px;
  background: #64b8ff;
  color: #081525;
  cursor: pointer;
}
.as-send:disabled { border-color: #243b57; background: transparent; color: #5a6b80; cursor: not-allowed; }
</style>
