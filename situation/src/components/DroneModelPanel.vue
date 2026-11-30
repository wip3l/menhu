<template>
  <section class="drone-model-panel" aria-label="无人机三维模型">
    <header class="model-panel-header">
      <div class="model-title">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path :d="mdiRotate3dVariant" />
        </svg>
        <span>{{ currentModel.name }}</span>
      </div>
      <div class="model-header-actions">
        <button class="model-icon-button" type="button" aria-label="上一个模型" title="上一个模型" @click="changeModel(-1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiChevronLeft" /></svg>
        </button>
        <button class="model-icon-button" type="button" aria-label="下一个模型" title="下一个模型" @click="changeModel(1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiChevronRight" /></svg>
        </button>
        <button class="model-icon-button" type="button" aria-label="复位模型视角" title="复位视角" @click="resetView">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiRestore" /></svg>
        </button>
      </div>
    </header>

    <div ref="viewportRef" class="model-viewport">
      <canvas ref="canvasRef" aria-label="可旋转的无人机三维模型"></canvas>
      <div v-if="loadState === 'loading'" class="model-state">模型加载中</div>
      <div v-else-if="loadState === 'error'" class="model-state error">模型加载失败</div>
      <div v-else class="model-status" aria-hidden="true">
        <span></span>
        {{ currentModel.code }} · {{ currentIndex + 1 }}/{{ models.length }}
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { mdiChevronLeft, mdiChevronRight, mdiRestore, mdiRotate3dVariant } from '@mdi/js'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const canvasRef = ref<HTMLCanvasElement | null>(null)
const viewportRef = ref<HTMLDivElement | null>(null)
const loadState = ref<'loading' | 'ready' | 'error'>('loading')
const currentIndex = ref(7)

const models = [
  { name: '折叠四旋翼', code: 'UAV-01', url: new URL('../static/models/folding-quadcopter.glb', import.meta.url).href },
  { name: '双发固定翼', code: 'UAV-02', url: new URL('../static/models/twin-engine-fixed-wing-uav.glb', import.meta.url).href },
  { name: '长航时固定翼', code: 'UAV-03', url: new URL('../static/models/armed-fixed-wing-uav.glb', import.meta.url).href },
  { name: '四涵道旋翼', code: 'UAV-04', url: new URL('../static/models/ducted-quadcopter.glb', import.meta.url).href },
  { name: '工业四旋翼', code: 'UAV-05', url: new URL('../static/models/industrial-quadcopter.glb', import.meta.url).href },
  { name: '履带无人战车', code: 'UGV-01', url: new URL('../static/models/tracked-ugv.glb', import.meta.url).href },
  { name: '履带作业机器人', code: 'UGV-02', url: new URL('../static/models/manipulator-ugv.glb', import.meta.url).href },
  { name: '履带防空平台', code: 'UGV-03', url: new URL('../static/models/air-defense-ugv.glb', import.meta.url).href }
]
const currentModel = computed(() => models[currentIndex.value])

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let controls: OrbitControls | null = null
let mixer: THREE.AnimationMixer | null = null
let resizeObserver: ResizeObserver | null = null
let resumeTimer: number | null = null
let modelRoot: THREE.Object3D | null = null
let environmentTexture: THREE.Texture | null = null
let modelRadius = 0.5
let loadRequestId = 0

const clock = new THREE.Clock()

function positionCamera() {
  if (!camera || !controls) return
  camera.position.set(modelRadius * 1.65, modelRadius * 1.15, modelRadius * 2.15)
  camera.near = Math.max(modelRadius / 100, 0.001)
  camera.far = modelRadius * 50
  camera.updateProjectionMatrix()
  controls.target.set(0, 0, 0)
  controls.minDistance = modelRadius * 1.05
  controls.maxDistance = modelRadius * 5
  controls.update()
  controls.saveState()
}

function resetView() {
  if (!controls) return
  controls.reset()
  controls.autoRotate = true
}

function resizeRenderer() {
  if (!renderer || !camera || !viewportRef.value) return
  const { width, height } = viewportRef.value.getBoundingClientRect()
  if (width <= 0 || height <= 0) return
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
}

function disposeMaterial(material: THREE.Material) {
  for (const value of Object.values(material)) {
    if (value instanceof THREE.Texture) value.dispose()
  }
  material.dispose()
}

function disposeModel(root: THREE.Object3D | null) {
  if (!root) return
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.geometry.dispose()
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach(disposeMaterial)
  })
}

async function loadModel(index: number) {
  if (!scene) return
  const requestId = ++loadRequestId
  loadState.value = 'loading'

  mixer?.stopAllAction()
  mixer = null
  if (modelRoot) {
    scene.remove(modelRoot)
    disposeModel(modelRoot)
    modelRoot = null
  }

  try {
    const gltf = await new GLTFLoader().loadAsync(models[index].url)
    if (requestId !== loadRequestId) {
      disposeModel(gltf.scene)
      return
    }
    modelRoot = gltf.scene
    modelRoot.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue
        const luminance = material.color.getHSL({ h: 0, s: 0, l: 0 }).l
        if (luminance < 0.12) material.color.offsetHSL(0, -0.02, 0.035)
        material.roughness = Math.min(material.roughness, 0.42)
        material.envMapIntensity = 0.75
        material.needsUpdate = true
      }
    })
    const bounds = new THREE.Box3().setFromObject(modelRoot)
    const center = bounds.getCenter(new THREE.Vector3())
    modelRadius = bounds.getBoundingSphere(new THREE.Sphere()).radius
    modelRoot.position.sub(center)
    scene.add(modelRoot)
    positionCamera()
    if (gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(modelRoot)
      mixer.clipAction(gltf.animations[0]).play()
    }
    loadState.value = 'ready'
  } catch (error) {
    if (requestId !== loadRequestId) return
    console.error('Failed to load drone model', error)
    loadState.value = 'error'
  }
}

function changeModel(direction: number) {
  currentIndex.value = (currentIndex.value + direction + models.length) % models.length
  void loadModel(currentIndex.value)
}

onMounted(async () => {
  await nextTick()
  if (!canvasRef.value || !viewportRef.value) return

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x18202b)

  camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100)
  renderer = new THREE.WebGLRenderer({ canvas: canvasRef.value, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08

  const environmentGenerator = new THREE.PMREMGenerator(renderer)
  environmentTexture = environmentGenerator.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = environmentTexture
  environmentGenerator.dispose()

  controls = new OrbitControls(camera, canvasRef.value)
  controls.enableDamping = true
  controls.dampingFactor = 0.065
  controls.enablePan = false
  controls.autoRotate = true
  controls.autoRotateSpeed = -0.65

  controls.addEventListener('start', () => {
    if (resumeTimer !== null) window.clearTimeout(resumeTimer)
    if (controls) controls.autoRotate = false
  })
  controls.addEventListener('end', () => {
    resumeTimer = window.setTimeout(() => {
      if (controls) controls.autoRotate = true
    }, 700)
  })

  scene.add(new THREE.HemisphereLight(0xe8f3ff, 0x26334a, 1.65))
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.2)
  keyLight.position.set(2.5, 4, 3)
  scene.add(keyLight)
  const rimLight = new THREE.DirectionalLight(0x268cff, 1.45)
  rimLight.position.set(-3, 1.5, -2)
  scene.add(rimLight)
  const warmLight = new THREE.DirectionalLight(0xffc56b, 0.5)
  warmLight.position.set(2, 0.5, -3)
  scene.add(warmLight)
  const cameraFill = new THREE.PointLight(0xd9edff, 1.6, 0, 2)
  camera.add(cameraFill)
  scene.add(camera)

  resizeObserver = new ResizeObserver(resizeRenderer)
  resizeObserver.observe(viewportRef.value)
  resizeRenderer()

  await loadModel(currentIndex.value)

  renderer.setAnimationLoop(() => {
    const delta = clock.getDelta()
    mixer?.update(delta)
    controls?.update(delta)
    if (renderer && scene && camera) renderer.render(scene, camera)
  })
})

onBeforeUnmount(() => {
  if (resumeTimer !== null) window.clearTimeout(resumeTimer)
  resizeObserver?.disconnect()
  controls?.dispose()
  mixer?.stopAllAction()
  renderer?.setAnimationLoop(null)
  disposeModel(modelRoot)
  renderer?.dispose()
  renderer?.forceContextLoss()
  environmentTexture?.dispose()
})
</script>

<style scoped>
.drone-model-panel {
  position: absolute;
  top: 22px;
  right: 22px;
  width: 340px;
  height: 300px;
  overflow: hidden;
  color: var(--color-text);
  background: #151821;
  border: 1px solid var(--color-primary-line);
  border-radius: 6px;
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.38);
  z-index: 5;
}

.model-panel-header {
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px 0 12px;
  background: rgba(28, 31, 42, 0.98);
  border-bottom: 1px solid var(--color-border);
}

.model-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
}

.model-title svg,
.model-icon-button svg {
  width: 17px;
  height: 17px;
  fill: currentColor;
}

.model-title svg {
  color: var(--color-primary-bright);
}

.model-header-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.model-icon-button {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  padding: 0;
  color: #b7dfff;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  cursor: pointer;
}

.model-icon-button:hover {
  color: #ffffff;
  background: var(--color-primary-soft);
  border-color: var(--color-primary-line);
}

.model-viewport {
  position: relative;
  width: 100%;
  height: calc(100% - 42px);
  overflow: hidden;
  background:
    linear-gradient(rgba(7, 139, 255, 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(7, 139, 255, 0.07) 1px, transparent 1px),
    #18202b;
  background-size: 36px 36px;
}

.model-viewport::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 1px solid rgba(22, 183, 255, 0.08);
  pointer-events: none;
}

.model-viewport canvas {
  width: 100%;
  height: 100%;
  display: block;
  cursor: grab;
  touch-action: none;
}

.model-viewport canvas:active {
  cursor: grabbing;
}

.model-state {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--color-text-soft);
  font-size: 12px;
  pointer-events: none;
}

.model-state.error {
  color: var(--color-danger);
}

.model-status {
  position: absolute;
  left: 12px;
  bottom: 10px;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #9aa8bd;
  font-size: 12px;
  pointer-events: none;
}

.model-status span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #20c997;
  box-shadow: 0 0 8px rgba(32, 201, 151, 0.7);
}

@media (max-width: 980px) {
  .drone-model-panel {
    right: 12px;
    width: 300px;
    height: 270px;
  }
}

@media (max-width: 760px) {
  .drone-model-panel {
    top: calc(34vh + 12px);
    right: 10px;
    width: min(300px, calc(100vw - 66px));
    height: min(250px, calc(66vh - 100px));
  }
}

@media (prefers-reduced-motion: reduce) {
  .model-status span {
    box-shadow: none;
  }
}
</style>
