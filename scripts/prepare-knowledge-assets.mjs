import fs from 'node:fs'
import path from 'node:path'
import './prepare-archive.mjs'
const directory = path.resolve('public/knowledge/vendor')
fs.mkdirSync(directory, { recursive: true })
fs.copyFileSync('node_modules/echarts/dist/echarts.min.js', path.join(directory, 'echarts.min.js'))
fs.copyFileSync('node_modules/echarts/LICENSE', path.join(directory, 'ECHARTS-LICENSE.txt'))
console.log('Prepared local Apache ECharts runtime and license.')
