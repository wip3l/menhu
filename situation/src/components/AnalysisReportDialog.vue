<template>
  <Teleport to="body">
    <div class="report-backdrop" @click.self="close">
      <section ref="dialog" class="report-dialog" :class="{ 'report-fullscreen': fullscreen }" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title" tabindex="-1" @keydown="handleKey">
        <header class="report-dialog-toolbar">
          <div class="report-dialog-title"><svg viewBox="0 0 24 24"><path :d="mdiFileChartOutline" /></svg><div><strong id="report-dialog-title">分析报告</strong><span>{{ report.scope }} · 共{{ totalPages }}页</span></div></div>
          <div class="report-dialog-actions">
            <span v-if="exporting" role="status" aria-live="polite">正在导出 {{ exportDone }}/{{ totalPages }}页</span>
            <button type="button" :aria-label="fullscreen ? '退出全屏' : '全屏预览'" :title="fullscreen ? '退出全屏' : '全屏预览'" @click="fullscreen = !fullscreen"><svg viewBox="0 0 24 24"><path :d="fullscreen ? mdiFullscreenExit : mdiFullscreen" /></svg></button>
            <button class="report-export" type="button" :disabled="exporting || !ready" @click="exportPdf"><svg viewBox="0 0 24 24"><path :d="mdiDownload" /></svg>{{ exporting ? '正在导出' : '导出PDF' }}</button>
            <button type="button" :disabled="exporting" aria-label="关闭报告" title="关闭报告" @click="close"><svg viewBox="0 0 24 24"><path :d="mdiClose" /></svg></button>
          </div>
        </header>
        <div v-if="error" class="report-error" role="alert">{{ error }}<button type="button" @click="error = ''">关闭</button></div>
        <div class="report-dialog-body">
          <aside class="report-directory">
            <div class="report-directory-label">报告目录</div>
            <button type="button" :class="{ active: activePage === 0 }" @click="goPage(0)"><span>概览</span><strong>基本情况</strong></button>
            <button v-for="(chapter, i) in report.chapters" :key="chapter.id" type="button" :class="{ active: Math.floor((activePage - 1) / 2) === i && activePage > 0 }" @click="goPage(i * 2 + 1)"><span>{{ String(i + 1).padStart(2, '0') }}</span><strong>{{ chapter.title }}</strong><i v-if="!chapter.count">无记录</i></button>
            <div class="report-directory-bottom"><svg viewBox="0 0 24 24"><path :d="mdiFileChartOutline" /></svg><span>统一分析口径<br />图表与结论同步导出</span></div>
          </aside>
          <div ref="viewport" class="report-preview" @scroll="trackPage">
            <div class="report-paper-wrapper" :style="paperStyle">
              <article class="report-paper report-cover" data-report-page>
                <header class="report-paper-header"><span>综合情报分析</span><span>{{ report.id }}</span></header>
                <div class="report-cover-heading"><span class="report-kicker">多维观测 · 综合研判</span><h1>{{ report.title }}</h1><p>{{ report.range }}</p><div class="report-cover-rule" /></div>
                <section class="report-basic"><h2><span>一</span>基本情况</h2><dl><div><dt>分析范围</dt><dd>{{ report.scope }}</dd></div><div><dt>生成时间</dt><dd>{{ report.createdAt }}</dd></div><div class="wide"><dt>分析条件</dt><dd>{{ report.filters }}</dd></div><div class="wide"><dt>关联告警</dt><dd>{{ report.alert }}</dd></div><div class="wide"><dt>空间边界</dt><dd>{{ report.bounds }}</dd></div></dl></section>
                <section class="report-cover-summary"><h2><span>二</span>分析覆盖</h2><table><thead><tr><th>分析维度</th><th>有效记录规模</th><th>主要分析内容</th></tr></thead><tbody><tr v-for="chapter in report.chapters" :key="chapter.id"><td>{{ chapter.title }}</td><td>{{ chapter.count.toLocaleString('zh-CN') }}</td><td>{{ chapter.subtitle }}</td></tr></tbody></table></section>
                <section class="report-cover-findings"><h2><span>三</span>重点结论摘要</h2><p v-for="chapter in report.chapters.filter(c => c.count).slice(0, 2)" :key="chapter.id"><b>{{ chapter.title }}</b>{{ chapter.summary }}</p><p v-if="!report.conclusions.length">当前条件下暂无有效记录，建议补充观测资料后重新分析。</p></section>
                <div class="report-method"><strong>数据依据与统计口径</strong><p>{{ report.sources.slice(0, 5).join('、') || '当前条件下暂无数据来源' }}{{ report.sources.length > 5 ? `等${report.sources.length}类来源` : '' }}。</p><p>各维度统计单位不同，不能直接相加。沿用生成时的时间、空间与筛选条件；过程图使用参考样本，跨维度无对应编号时保留无记录结果。</p></div>
                <footer class="report-paper-footer"><span>综合分析报告 · {{ report.scope }}</span><span>第 1 / {{ totalPages }} 页</span></footer>
              </article>
            </div>
            <div v-for="(page, index) in chapterPages" :key="`${page.chapter.id}-${page.part}`" class="report-paper-wrapper" :style="paperStyle">
              <article class="report-paper report-chapter" data-report-page>
                <header class="report-paper-header"><span>{{ report.scope }} · 综合分析</span><span>{{ report.id }}</span></header>
                <div class="report-chapter-heading"><span>{{ String(page.chapterIndex + 1).padStart(2, '0') }}</span><div><h1>{{ page.chapter.title }}</h1><p>{{ page.part === 0 ? page.chapter.subtitle : '图表解读 · 数据依据 · 记录摘录' }}</p></div></div>
                <div v-if="page.part === 0" class="report-conclusion"><strong>分析结论</strong><p>{{ page.chapter.summary }}</p><p>{{ page.chapter.finding }}</p></div>
                <div v-if="page.part === 0" class="report-metrics"><div v-for="item in page.chapter.metrics" :key="item.label"><span>{{ item.label }}</span><strong>{{ item.value }}<small>{{ item.unit }}</small></strong></div></div>
                <div class="report-chart-grid"><AnalysisReportChart v-for="chart in page.chapter.charts.slice(page.part * 2, page.part * 2 + 2)" :key="chart.title" :chart="chart" /></div>
                <section v-if="page.part === 1" class="report-records"><h2>{{ page.chapter.table.title }}</h2><table><thead><tr><th v-for="column in page.chapter.table.columns" :key="column">{{ column }}</th></tr></thead><tbody><tr v-for="(row, rowIndex) in page.chapter.table.rows" :key="rowIndex"><td v-for="(cell, cellIndex) in row" :key="cellIndex">{{ cell }}</td></tr><tr v-if="!page.chapter.table.rows.length"><td :colspan="page.chapter.table.columns.length" class="report-empty-row">当前条件下暂无可展示记录</td></tr></tbody></table></section>
                <div v-if="page.part === 1" class="report-chapter-note"><strong>分析依据</strong><p>{{ page.chapter.note }}</p></div>
                <footer class="report-paper-footer"><span>{{ page.chapter.title }} · {{ report.scope }}</span><span>第 {{ index + 2 }} / {{ totalPages }} 页</span></footer>
              </article>
            </div>
          </div>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { mdiClose, mdiDownload, mdiFileChartOutline, mdiFullscreen, mdiFullscreenExit } from '@mdi/js'
import AnalysisReportChart from './AnalysisReportChart.vue'
import type { AnalysisReport } from '../composables/analysisReportModel'
import { exportAnalysisReport, REPORT_PAGE_HEIGHT, REPORT_PAGE_WIDTH } from '../composables/analysisReportExport'
const props = defineProps<{ report: AnalysisReport }>()
const emit = defineEmits<{ close: [] }>()
const totalPages = computed(() => 1 + props.report.chapters.length * 2)
const chapterPages = computed(() => props.report.chapters.flatMap((chapter, chapterIndex) => [0, 1].map(part => ({ chapter, chapterIndex, part }))))
const dialog = ref<HTMLElement | null>(null), viewport = ref<HTMLElement | null>(null)
const fullscreen = ref(false), activePage = ref(0), scale = ref(1), exporting = ref(false), exportDone = ref(0), error = ref(''), ready = ref(false)
const paperStyle = computed(() => ({ width: `${REPORT_PAGE_WIDTH * scale.value}px`, height: `${REPORT_PAGE_HEIGHT * scale.value}px`, '--report-scale': scale.value }))
let observer: ResizeObserver | null = null
let previousFocus: HTMLElement | null = null, previousOverflow = ''
const pages = () => [...(viewport.value?.querySelectorAll<HTMLElement>('[data-report-page]') ?? [])]
function close() { if (!exporting.value) emit('close') }
function goPage(index: number) { const wrapper = pages()[index]?.parentElement; if (wrapper && viewport.value) { viewport.value.scrollTo({ top: wrapper.offsetTop - 22, behavior: 'smooth' }); activePage.value = index } }
function trackPage() { if (!viewport.value) return; let index = 0; pages().forEach((p, i) => { if (p.parentElement!.offsetTop - viewport.value!.scrollTop < viewport.value!.clientHeight * .4) index = i }); activePage.value = index }
function handleKey(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (fullscreen.value) fullscreen.value = false; else close() }
  if (event.key !== 'Tab') return
  const elements = [...(dialog.value?.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]') ?? [])]
  const first = elements[0], last = elements[elements.length - 1]
  if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.value)) { event.preventDefault(); last?.focus() }
  else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.value)) { event.preventDefault(); first?.focus() }
}
async function exportPdf() {
  if (exporting.value || !ready.value) return
  exporting.value = true; exportDone.value = 0; error.value = ''
  try { await nextTick(); await exportAnalysisReport(pages(), props.report.id, done => { exportDone.value = done }) }
  catch (cause) { console.error('分析报告导出失败', cause); error.value = 'PDF导出失败，请稍后重试。报告内容仍可继续预览。' }
  finally { exporting.value = false }
}
onMounted(async () => {
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; dialog.value?.focus()
  observer = new ResizeObserver(() => { if (viewport.value) scale.value = Math.min(1, Math.max(.2, (viewport.value.clientWidth - 44) / REPORT_PAGE_WIDTH)) })
  if (viewport.value) observer.observe(viewport.value)
  await document.fonts.ready; await nextTick(); await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  ready.value = true
})
onBeforeUnmount(() => { observer?.disconnect(); document.body.style.overflow = previousOverflow; previousFocus?.focus() })
</script>

<style scoped>
.report-backdrop { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 24px; background: rgba(2, 9, 18, .74); backdrop-filter: blur(5px); }
.report-dialog { display: flex; flex-direction: column; width: min(1280px, 96vw); height: min(94vh, 1080px); overflow: hidden; color: #c9dcec; background: #101f2e; border: 1px solid #3c6080; box-shadow: 0 28px 90px #0008; border-radius: 6px; outline: none; font-size: 14px; }
.report-dialog.report-fullscreen { position: fixed; inset: 0; width: 100vw; height: 100dvh; border-radius: 0; }
.report-dialog-toolbar { min-height: 64px; flex: none; padding: 12px 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; background: linear-gradient(110deg, #16324b, #0f2031); border-bottom: 1px solid #34516c; }
.report-dialog-title, .report-dialog-actions { display: flex; align-items: center; gap: 12px; }.report-dialog-title > svg { width: 26px; height: 26px; color: #73b8ef; }.report-dialog-title strong { display: block; font-size: 16px; letter-spacing: 1px; }.report-dialog-title span { display: block; color: #8eabc3; margin-top: 4px; }
.report-dialog svg { fill: currentColor; flex: none; }.report-dialog-actions button { display: flex; align-items: center; justify-content: center; gap: 7px; padding: 7px; color: #bdd8ed; background: #172e43; border: 1px solid #3a5f7d; border-radius: 3px; cursor: pointer; font-size: 14px; }.report-dialog-actions svg { width: 19px; height: 19px; }.report-dialog-actions .report-export { background: #205987; border-color: #477fa9; padding: 8px 13px; color: #f2f8ff; }.report-dialog-actions button:hover { background: #284d6c; }.report-dialog-actions button:disabled { opacity: .5; cursor: wait; }
.report-dialog-body { display: flex; flex: 1; min-height: 0; min-width: 0; }.report-directory { width: 206px; flex: none; display: flex; flex-direction: column; padding: 24px 12px; border-right: 1px solid #30465a; background: #102232; }.report-directory-label { color: #789bb6; padding: 0 12px 17px; letter-spacing: 2px; }.report-directory button { display: flex; gap: 12px; align-items: center; padding: 13px 12px; margin-bottom: 5px; text-align: left; font-size: 14px; color: #a6bfd2; border: 1px solid transparent; background: transparent; border-radius: 3px; cursor: pointer; }.report-directory button span { width: 28px; color: #668daa; }.report-directory button strong { font-weight: 500; }.report-directory button.active { background: #1a3c56; border-color: #376482; color: #d7ecff; }.report-directory button.active span { color: #83bce7; }.report-directory button i { margin-left: auto; font-style: normal; color: #7592a7; font-size: 14px; }.report-directory-bottom { display: flex; align-items: center; gap: 10px; margin-top: auto; padding: 20px 10px 0; color: #7193af; line-height: 1.8; }.report-directory-bottom svg { width: 26px; height: 26px; }
.report-preview { position: relative; flex: 1; min-width: 0; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; align-items: center; gap: 22px; padding: 22px; background: #ccd5df; scrollbar-width: thin; scrollbar-color: #889eb4 #ccd5df; }
.report-paper-wrapper { position: relative; flex: none; }.report-paper { position: relative; width: 794px; height: 1123px; padding: 38px 42px 52px; color: #31465f; background: #fff; box-shadow: 0 5px 22px #19304825; transform: scale(var(--report-scale)); transform-origin: top left; font-family: 'Microsoft YaHei', sans-serif; font-size: 14px; overflow: hidden; }
.report-paper-header { display: flex; justify-content: space-between; gap: 12px; padding-bottom: 12px; margin-bottom: 23px; border-bottom: 1px solid #d9e3ed; color: #708298; font-size: 14px; }.report-paper-header span:first-child { color: #2a5887; font-weight: 700; letter-spacing: 1px; }.report-paper-footer { position: absolute; left: 42px; right: 42px; bottom: 23px; display: flex; justify-content: space-between; border-top: 1px solid #d9e3ed; padding-top: 12px; color: #73869b; font-size: 14px; }
.report-cover-heading { padding: 10px 0 20px; }.report-kicker { color: #3a729f; font-size: 14px; letter-spacing: 3px; }.report-cover h1 { margin: 18px 0 14px; font-size: 32px; line-height: 1.45; font-weight: 700; color: #16395d; max-width: 640px; }.report-cover-heading > p { margin: 0; color: #6a7e93; font-size: 14px; }.report-cover-rule { height: 4px; width: 72px; background: #2467aa; margin-top: 24px; }
.report-paper h2 { display: flex; align-items: center; gap: 9px; margin: 0 0 12px; color: #234b73; font-size: 15px; }.report-paper h2 > span { font-size: 14px; display: grid; place-items: center; width: 23px; height: 23px; background: #e7f0f9; border-radius: 3px; }
.report-basic { margin-bottom: 22px; }.report-basic dl { margin: 0; display: grid; grid-template-columns: 1fr 1fr; background: #f3f7fb; border: 1px solid #dce6f0; padding: 15px 18px; gap: 10px 14px; }.report-basic dl div { display: flex; gap: 14px; min-width: 0; }.report-basic .wide { grid-column: 1/-1; }.report-basic dt { color: #75889b; flex: none; }.report-basic dd { margin: 0; color: #334e69; line-height: 1.5; }
.report-paper table { border-collapse: collapse; width: 100%; table-layout: fixed; font-size: 14px; }.report-paper th { text-align: left; color: #365a7c; background: #edf3f9; font-weight: 600; }.report-paper td, .report-paper th { padding: 9px 10px; border-bottom: 1px solid #e2e9f1; line-height: 1.5; overflow-wrap: anywhere; }.report-paper tbody tr:nth-child(even) { background: #f8fafc; }.report-cover-summary { margin-bottom: 22px; }.report-cover-summary th:nth-child(1) { width: 22%; }.report-cover-summary th:nth-child(2) { width: 23%; }
.report-cover-findings p { display: flex; gap: 12px; font-size: 14px; margin: 10px 0; line-height: 1.8; }.report-cover-findings b { flex: none; color: #285a89; }.report-method { background: #f3f7fb; border-left: 3px solid #4b7fa9; padding: 12px 15px; margin-top: 20px; }.report-method p { margin: 6px 0 0; font-size: 14px; line-height: 1.7; color: #6a7d92; }
.report-chapter-heading { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; }.report-chapter-heading > span { font-size: 38px; color: #b6cce1; font-weight: 700; line-height: 1; }.report-chapter-heading h1 { color: #173e65; font-size: 26px; margin: 0 0 6px; }.report-chapter-heading p { margin: 0; color: #768a9e; font-size: 14px; letter-spacing: 1px; }
.report-conclusion { padding: 13px 16px; background: #eef4fa; border-left: 3px solid #2d6ba3; margin-bottom: 16px; }.report-conclusion > strong { font-size: 14px; color: #285c87; }.report-conclusion p { margin: 6px 0 0; line-height: 1.7; font-size: 14px; }
.report-metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }.report-metrics > div { border: 1px solid #dce6f0; padding: 10px 12px; background: #f9fbfd; }.report-metrics span { display: block; color: #758a9e; font-size: 14px; margin-bottom: 8px; }.report-metrics strong { color: #224f79; font-size: 25px; font-weight: 600; }.report-metrics small { font-size: 14px; color: #768a9e; margin-left: 5px; font-weight: 400; }
.report-chart-grid { display: grid; grid-template-columns: 1fr; gap: 14px; margin-bottom: 20px; }.report-records h2 { font-size: 14px; margin-bottom: 10px; }.report-records td, .report-records th { padding: 7px 9px; }.report-records td { font-size: 14px; }.report-empty-row { text-align: center; color: #7c8d9e; height: 50px; }.report-chapter-note { display: flex; gap: 10px; margin-top: 15px; color: #73859a; font-size: 14px; line-height: 1.6; }.report-chapter-note strong { flex: none; color: #4b6a86; }.report-chapter-note p { margin: 0; }
.report-error { color: #ffd6d8; background: #57303a; padding: 10px 18px; display: flex; justify-content: space-between; }.report-error button { font-size: 14px; color: #ffd6d8; background: transparent; border: 0; cursor: pointer; }
@media (max-width: 900px) { .report-backdrop { padding: 10px; }.report-dialog { width: 98vw; }.report-directory { width: 154px; padding: 18px 6px; }.report-directory button { gap: 6px; padding: 11px 8px; }.report-directory button i { display: none; }.report-dialog-actions > span { display: none; } }
@media (max-width: 600px) { .report-directory { display: none; }.report-dialog-toolbar { padding: 10px; }.report-dialog-title span { display: none; }.report-dialog-actions { gap: 5px; }.report-dialog-actions .report-export { padding: 7px; }.report-dialog-title { gap: 7px; }.report-dialog-title > svg { width: 20px; } }
.report-cover-heading { padding: 0 0 14px; }
.report-cover h1 { font-size: 28px; margin: 12px 0; }
.report-cover-rule { margin-top: 18px; }
.report-cover-findings p { margin: 8px 0; }
.report-cover .report-method { margin-top: 16px; }
.report-cover-summary td, .report-cover-summary th { padding: 4px 10px; }
.report-cover .report-basic, .report-cover-summary { margin-bottom: 14px; }
</style>
