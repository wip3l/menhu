export const REPORT_PAGE_WIDTH = 794
export const REPORT_PAGE_HEIGHT = 1123

export async function generateReportPdf(pageCount: number, rasterize: (index: number) => Promise<string>, progress: (done: number, total: number) => void) {
  if (!pageCount) throw new Error('报告尚未生成')
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  pdf.setProperties({ title: '综合分析报告', subject: '综合分析统计与研判结论', creator: '综合分析系统' })
  for (let index = 0; index < pageCount; index++) {
    const image = await rasterize(index)
    if (index) pdf.addPage('a4', 'portrait')
    pdf.addImage(image, 'JPEG', 0, 0, 210, 297, undefined, 'FAST')
    progress(index + 1, pageCount)
  }
  return pdf.output('blob')
}

export async function exportAnalysisReport(pages: HTMLElement[], filename: string, progress: (done: number, total: number) => void) {
  await document.fonts.ready
  const { default: html2canvas } = await import('html2canvas')
  const blob = await generateReportPdf(pages.length, async index => {
    // 逐页绘制，避免长画布上限和自动分页切断图表；中文随页面绘制，不依赖额外字体包。
    const canvas = await html2canvas(pages[index], {
      scale: 2, backgroundColor: '#ffffff', width: REPORT_PAGE_WIDTH, height: REPORT_PAGE_HEIGHT,
      windowWidth: 1400, windowHeight: REPORT_PAGE_HEIGHT, scrollX: 0, scrollY: 0, logging: false,
      onclone: (_document, page) => {
        Object.assign(page.style, { transform: 'none', position: 'fixed', left: '0', top: '0', margin: '0', width: `${REPORT_PAGE_WIDTH}px`, height: `${REPORT_PAGE_HEIGHT}px` })
        let parent = page.parentElement
        while (parent && parent !== _document.body) { parent.style.overflow = 'visible'; parent.style.transform = 'none'; parent = parent.parentElement }
      }
    })
    const image = canvas.toDataURL('image/jpeg', .95)
    canvas.width = 0; canvas.height = 0
    return image
  }, progress)
  const url = URL.createObjectURL(blob), anchor = document.createElement('a')
  anchor.href = url; anchor.download = `${filename}.pdf`; document.body.appendChild(anchor); anchor.click(); anchor.remove()
  // 给浏览器完成下载读取的时间，再释放对象地址。
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
