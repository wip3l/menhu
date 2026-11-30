// Compile the retained archive structure with the local business/ECharts runtime.
import fs from 'node:fs'
import path from 'node:path'
const directory = path.resolve('public/knowledge')
let shell = fs.readFileSync('src/knowledge/archive-shell.html', 'utf8')
const media = new Map()
shell = shell.replace(/data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/g, (uri, encoded) => {
  if (!media.has(uri)) {
    const name = `archive-media-${media.size + 1}.svg`
    fs.writeFileSync(path.join(directory, name), Buffer.from(encoded, 'base64'))
    media.set(uri, name)
  }
  return media.get(uri)
})
const head = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>对象档案 · 领域知识库</title><script src="archive-host.js"></script><script src="vendor/echarts.min.js"></script><script src="archive-data.js"></script><script src="archive-geography.js"></script><script src="archive-charts.js"></script></head><body>'
const tail = '<link rel="stylesheet" href="archive-theme.css"><link rel="stylesheet" href="archive-business.css"><script src="archive-runtime.js"></script></body></html>'
fs.writeFileSync(path.join(directory, 'archive.html'), head + shell + tail)
console.log(`Prepared archive with ECharts, business views and ${media.size} local media assets.`)
