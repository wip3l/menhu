<script setup>
// 开源情报智能助手面板 —— 右侧抽屉式（与目标跟踪与分析系统的智能助手同一交互）
// 只读工作台里的数据，问答逻辑在 osint/assistant.js，纯前端、无网络请求。
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { mdiClose, mdiRobotOutline, mdiSend } from '@mdi/js'
import IconGlyph from './IconGlyph.vue'
import { OSINT_ASSISTANT_SUGGESTIONS, answerOsintQuestion, buildGreeting } from '../osint/assistant'

const props = defineProps({
  open: { type: Boolean, default: false },
  context: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['close'])

const input = ref('')
const typing = ref(false)
const messages = ref([])
const bodyRef = ref(null)
let messageId = 0
let timer = 0

const suggestions = computed(() => OSINT_ASSISTANT_SUGGESTIONS)

const scrollToBottom = async () => {
  await nextTick()
  if (bodyRef.value) bodyRef.value.scrollTop = bodyRef.value.scrollHeight
}

// 轻微延迟模拟思考，让交互有反馈感（纯前端，没有真实请求）
const ask = (text) => {
  const question = String(text || '').trim()
  if (!question) return
  messages.value.push({ id: (messageId += 1), role: 'user', text: question })
  input.value = ''
  typing.value = true
  scrollToBottom()
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    messages.value.push({
      id: (messageId += 1),
      role: 'assistant',
      text: answerOsintQuestion(question, props.context),
    })
    typing.value = false
    scrollToBottom()
  }, 320)
}

// 首次展开给欢迎语，避免打开就是空白
watch(
  () => props.open,
  (open) => {
    if (open && !messages.value.length) {
      messages.value.push({ id: (messageId += 1), role: 'assistant', text: buildGreeting(props.context) })
      scrollToBottom()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <aside class="osint-assistant" :class="{ 'is-open': open }" aria-label="智能助手" :aria-hidden="!open">
    <header class="as-head">
      <span class="as-title">
        <IconGlyph :path="mdiRobotOutline" :size="17" />
        智能助手
      </span>
      <button class="as-close" type="button" title="收起智能助手" @click="emit('close')">
        <IconGlyph :path="mdiClose" :size="15" />
      </button>
    </header>

    <div ref="bodyRef" class="as-body">
      <div v-for="message in messages" :key="message.id" class="as-row" :class="message.role">
        <span v-if="message.role === 'assistant'" class="as-avatar">
          <IconGlyph :path="mdiRobotOutline" :size="13" />
        </span>
        <p class="as-bubble">{{ message.text }}</p>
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
        placeholder="问我开源情报数据…"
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
  border-left-color: var(--o-line);
  box-shadow: -14px 0 32px rgba(0, 0, 0, 0.28);
}

.as-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  height: 46px;
  padding: 0 12px 0 14px;
  border-bottom: 1px solid var(--o-line);
  white-space: nowrap;
}
.as-title {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--o-text);
  font-size: 13.5px;
  font-weight: 500;
}
.as-title :deep(.icon-glyph) { color: var(--o-accent); }
.as-close {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--o-muted);
  cursor: pointer;
}
.as-close:hover { background: rgba(100, 184, 255, 0.1); color: var(--o-accent); }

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
  color: var(--o-accent);
}
.as-bubble {
  max-width: 84%;
  margin: 0;
  padding: 8px 11px;
  border: 1px solid var(--o-line);
  border-radius: 8px;
  background: #0d1c2d;
  color: var(--o-text-sub);
  font-size: 12.5px;
  line-height: 1.72;
  white-space: pre-wrap;
  word-break: break-word;
}
.as-row.user .as-bubble {
  border-color: transparent;
  background: rgba(100, 184, 255, 0.16);
  color: var(--o-text);
}
.as-bubble.is-typing { display: flex; gap: 4px; align-items: center; height: 32px; }
.as-bubble.is-typing i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--o-muted);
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
  border: 1px solid var(--o-line-strong);
  border-radius: 11px;
  background: transparent;
  color: var(--o-muted);
  font: inherit;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
}
.as-chip:hover { border-color: var(--o-accent); color: var(--o-accent); }

.as-input {
  display: flex;
  flex-shrink: 0;
  gap: 7px;
  padding: 10px 12px 12px;
  border-top: 1px solid var(--o-line);
}
.as-field {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--o-line-strong);
  border-radius: 4px;
  background: #0b1725;
  color: var(--o-text);
  font: inherit;
  font-size: 12.5px;
  outline: none;
}
.as-field::placeholder { color: var(--o-dim); }
.as-field:focus { border-color: var(--o-accent); }
.as-send {
  display: grid;
  flex: 0 0 32px;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--o-accent);
  border-radius: 4px;
  background: var(--o-accent);
  color: #081525;
  cursor: pointer;
}
.as-send:disabled { border-color: var(--o-line-strong); background: transparent; color: var(--o-dim); cursor: not-allowed; }
</style>
