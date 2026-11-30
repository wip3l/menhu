<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const canvas = ref(null)
let frame = 0
let resizeObserver
let pointer = { x: 0.5, y: 0.5 }

const nodes = [
  [0.18, 0.42, 2], [0.29, 0.27, 1], [0.36, 0.58, 1], [0.48, 0.35, 2],
  [0.58, 0.53, 1], [0.68, 0.22, 1], [0.75, 0.47, 2], [0.84, 0.33, 1],
  [0.87, 0.66, 1], [0.63, 0.73, 1], [0.43, 0.77, 1], [0.24, 0.7, 1],
]

const links = [[0,1],[0,2],[1,3],[2,3],[2,10],[3,4],[3,5],[4,6],[4,9],[5,6],[5,7],[6,7],[6,8],[6,9],[8,9],[9,10],[10,11],[2,11]]

function resize() {
  const el = canvas.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  el.width = rect.width * dpr
  el.height = rect.height * dpr
  const ctx = el.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function draw(time = 0) {
  const el = canvas.value
  if (!el) return
  const ctx = el.getContext('2d')
  const width = el.clientWidth
  const height = el.clientHeight
  ctx.clearRect(0, 0, width, height)

  const cx = width * (0.69 + (pointer.x - 0.5) * 0.018)
  const cy = height * (0.53 + (pointer.y - 0.5) * 0.018)
  const radius = Math.min(width * 0.29, height * 0.55)

  ctx.save()
  ctx.strokeStyle = 'rgba(36, 126, 255, .075)'
  ctx.lineWidth = 1
  const grid = Math.max(42, width / 30)
  for (let x = width % grid; x < width; x += grid) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke()
  }
  for (let y = height % grid; y < height; y += grid) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke()
  }

  ctx.setLineDash([3, 8])
  for (let i = 1; i <= 4; i += 1) {
    ctx.beginPath()
    ctx.arc(cx, cy, radius * i / 4, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(32, 128, 255, ${0.08 + i * 0.025})`
    ctx.stroke()
  }
  ctx.setLineDash([])

  const angle = (time * 0.00022) % (Math.PI * 2)
  const sweep = ctx.createConicGradient(angle, cx, cy)
  sweep.addColorStop(0, 'rgba(40, 140, 255, 0)')
  sweep.addColorStop(0.07, 'rgba(40, 140, 255, .2)')
  sweep.addColorStop(0.17, 'rgba(40, 140, 255, 0)')
  ctx.fillStyle = sweep
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
  ctx.strokeStyle = 'rgba(84, 173, 255, .68)'; ctx.stroke()

  const point = (node) => ({
    x: cx + (node[0] - 0.52) * radius * 2.45,
    y: cy + (node[1] - 0.5) * radius * 1.65,
  })

  links.forEach(([a, b], index) => {
    const p1 = point(nodes[a]); const p2 = point(nodes[b])
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y)
    ctx.strokeStyle = 'rgba(48, 135, 255, .2)'; ctx.stroke()
    const progress = ((time * 0.00013) + index * 0.13) % 1
    const px = p1.x + (p2.x - p1.x) * progress
    const py = p1.y + (p2.y - p1.y) * progress
    ctx.fillStyle = 'rgba(116, 196, 255, .85)'
    ctx.beginPath(); ctx.arc(px, py, 1.4, 0, Math.PI * 2); ctx.fill()
  })

  nodes.forEach((node, index) => {
    const p = point(node)
    const pulse = 1 + Math.sin(time * 0.002 + index) * 0.2
    ctx.fillStyle = index === 6 ? '#5eb5ff' : '#1a6bd8'
    ctx.shadowColor = '#2288ff'; ctx.shadowBlur = node[2] === 2 ? 15 : 7
    ctx.beginPath(); ctx.arc(p.x, p.y, (node[2] + 1.4) * pulse, 0, Math.PI * 2); ctx.fill()
    ctx.shadowBlur = 0
  })

  ctx.restore()
  frame = requestAnimationFrame(draw)
}

function onPointerMove(event) {
  pointer = { x: event.clientX / window.innerWidth, y: event.clientY / window.innerHeight }
}

onMounted(() => {
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.value)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  resize()
  frame = requestAnimationFrame(draw)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  window.removeEventListener('pointermove', onPointerMove)
})
</script>

<template>
  <canvas ref="canvas" class="radar-scene" aria-hidden="true"></canvas>
</template>
