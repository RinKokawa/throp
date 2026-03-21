<template>
  <div class="village-wrap" ref="wrapRef">
    <canvas ref="canvasRef" class="village-canvas"></canvas>
    <div class="village-overlay" v-if="tooltip">
      <div class="village-tooltip">
        <div class="vt-name">{{ tooltip.name }}</div>
        <div class="vt-path">{{ tooltip.path }}</div>
        <div class="vt-hint">{{ tooltip.hint }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const props = defineProps({
  projects: { type: Array, default: () => [] },
  lang: { type: String, default: 'zh' },
  t: { type: Function, default: (k) => k },
})
const emit = defineEmits(['open', 'ctx'])

const wrapRef = ref(null)
const canvasRef = ref(null)
const tooltip = ref(null)

let renderer, scene, camera, controls, animId
let houses = []
let raycaster, mouse
const ACCENT = 0xF0A500
const ACCENT2 = 0xFFD93D
const DIRTY_COLOR = 0xFF6B35
const BG_COLOR = 0x0D1117
const ROAD_COLOR = 0x2a2a3a
const GROUND_COLOR = 0x1a1f2e
const WALL_COLOR = 0xF0A500
const ROOF_COLOR = 0xD4820A
const TREE_COLOR = 0x6BCB77

// ── Init Three.js ──
function init() {
  const canvas = canvasRef.value
  const wrap = wrapRef.value

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2

  scene = new THREE.Scene()
  scene.background = new THREE.Color(BG_COLOR)
  scene.fog = new THREE.FogExp2(BG_COLOR, 0.018)

  camera = new THREE.PerspectiveCamera(50, wrap.clientWidth / wrap.clientHeight, 0.1, 500)
  camera.position.set(0, 35, 40)

  controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.maxPolarAngle = Math.PI / 2.2
  controls.minDistance = 10
  controls.maxDistance = 120
  controls.target.set(0, 0, 0)

  raycaster = new THREE.Raycaster()
  mouse = new THREE.Vector2()

  setupLighting()
  setupGround()
  buildVillage()
  animate()
}

function setupLighting() {
  const ambient = new THREE.AmbientLight(0x334466, 0.8)
  scene.add(ambient)

  const sun = new THREE.DirectionalLight(0xfff5e0, 1.5)
  sun.position.set(30, 50, 20)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = 200
  sun.shadow.camera.left = -80
  sun.shadow.camera.right = 80
  sun.shadow.camera.top = 80
  sun.shadow.camera.bottom = -80
  sun.shadow.bias = -0.001
  scene.add(sun)

  const fill = new THREE.DirectionalLight(0x4488ff, 0.3)
  fill.position.set(-20, 20, -20)
  scene.add(fill)
}

function setupGround() {
  const geo = new THREE.PlaneGeometry(200, 200, 40, 40)
  const mat = new THREE.MeshStandardMaterial({
    color: GROUND_COLOR,
    roughness: 0.9,
    metalness: 0,
  })
  const ground = new THREE.Mesh(geo, mat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  ground.position.y = -0.1
  scene.add(ground)
}

// ── Low-poly House Builder ──
function createHouse(x, z, name, path, isDirty, width = 3, depth = 3, height = 2.5) {
  const group = new THREE.Group()
  group.userData = { name, path, isDirty }

  // Wall
  const wallColor = isDirty ? DIRTY_COLOR : WALL_COLOR
  const wallGeo = new THREE.BoxGeometry(width, height, depth)
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.8 })
  const wall = new THREE.Mesh(wallGeo, wallMat)
  wall.position.y = height / 2
  wall.castShadow = true
  wall.receiveShadow = true
  group.add(wall)

  // Roof (triangular prism)
  const roofH = height * 0.7
  const roofGeo = new THREE.ConeGeometry(width * 0.8, roofH, 4, 1)
  const roofMat = new THREE.MeshStandardMaterial({ color: ROOF_COLOR, roughness: 0.6, flatShading: true })
  const roof = new THREE.Mesh(roofGeo, roofMat)
  roof.position.y = height + roofH / 2
  roof.rotation.y = Math.PI / 4
  roof.castShadow = true
  group.add(roof)

  // Door
  const doorGeo = new THREE.PlaneGeometry(0.6, 1.0)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.9, side: THREE.DoubleSide })
  const door = new THREE.Mesh(doorGeo, doorMat)
  door.position.set(0, 0.5, depth / 2 + 0.01)
  group.add(door)

  // Windows (front)
  const winGeo = new THREE.PlaneGeometry(0.5, 0.5)
  const winMat = new THREE.MeshStandardMaterial({ color: 0xFFFDE7, roughness: 0.1, side: THREE.DoubleSide, emissive: ACCENT2, emissiveIntensity: 0.15 })
  ;[-1, 1].forEach(side => {
    const win = new THREE.Mesh(winGeo, winMat)
    win.position.set(side * width * 0.3, height * 0.65, depth / 2 + 0.01)
    group.add(win)
  })

  group.position.set(x, 0, z)
  return group
}

// ── Low-poly Tree ──
function createTree(x, z, scale = 1) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)

  // Trunk
  const trunkGeo = new THREE.CylinderGeometry(0.15 * scale, 0.2 * scale, 1.2 * scale, 6)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B6914, roughness: 0.9 })
  const trunk = new THREE.Mesh(trunkGeo, trunkMat)
  trunk.position.y = 0.6 * scale
  trunk.castShadow = true
  group.add(trunk)

  // Leaves (low-poly cone)
  const leafGeo = new THREE.ConeGeometry(1.2 * scale, 2.5 * scale, 7)
  const leafMat = new THREE.MeshStandardMaterial({ color: TREE_COLOR, roughness: 0.8, flatShading: true })
  const leaves = new THREE.Mesh(leafGeo, leafMat)
  leaves.position.y = 2.1 * scale
  leaves.castShadow = true
  group.add(leaves)

  return group
}

// ── Road segment ──
function createRoad(x1, z1, x2, z2, width = 1.2) {
  const group = new THREE.Group()
  const dx = x2 - x1
  const dz = z2 - z1
  const len = Math.sqrt(dx * dx + dz * dz)
  const angle = Math.atan2(dx, dz)

  const geo = new THREE.PlaneGeometry(width, len)
  const mat = new THREE.MeshStandardMaterial({ color: ROAD_COLOR, roughness: 0.95 })
  const road = new THREE.Mesh(geo, mat)
  road.rotation.x = -Math.PI / 2
  road.rotation.z = angle
  road.position.set((x1 + x2) / 2, 0.01, (z1 + z2) / 2)
  road.receiveShadow = true
  group.add(road)

  // Center line dashes
  for (let t = 0; t < 1; t += 0.15) {
    const dashGeo = new THREE.PlaneGeometry(0.1, len * 0.06)
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xFFD93D, roughness: 0.5 })
    const dash = new THREE.Mesh(dashGeo, dashMat)
    dash.rotation.x = -Math.PI / 2
    dash.rotation.z = angle
    dash.position.set(x1 + dx * t, 0.02, z1 + dz * t)
    group.add(dash)
  }

  return group
}

// ── Build village from tree ──
function buildVillage() {
  houses.forEach(h => scene.remove(h))
  houses = []
  const projects = props.projects
  if (projects.length === 0) return

  // Build tree from paths
  const root = {}
  for (const p of projects) {
    const parts = p.path.split(/[/\\]/)
    let node = root
    for (let i = 0; i < parts.length - 1; i++) {
      if (!node[parts[i]]) node[parts[i]] = {}
      node = node[parts[i]]
    }
    if (!node._projects) node._projects = []
    node._projects.push(p)
  }

  const placed = [] // [{x, z, proj}]

  // ── Central plaza ──
  const plazaGeo = new THREE.CylinderGeometry(3, 3, 0.1, 16)
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0x2a2a4a, roughness: 0.9 })
  const plaza = new THREE.Mesh(plazaGeo, plazaMat)
  plaza.position.y = 0.05
  plaza.receiveShadow = true
  scene.add(plaza)

  // Central tree (bigger)
  scene.add(createTree(0, 0, 1.8))

  // Layout via recursive function
  function layout(node, cx, cz, radius, depth) {
    if (depth > 5) return
    const keys = Object.keys(node).filter(k => k !== '_projects')
    const projs = node._projects || []
    let dirIdx = 0
    const total = keys.length + projs.length
    if (total === 0) return

    // Place projects
    for (const proj of projs) {
      const angle = (dirIdx / Math.max(total, 1)) * Math.PI * 2
      const dist = radius + 2 + Math.random() * 2
      const x = cx + Math.sin(angle) * dist
      const z = cz + Math.cos(angle) * dist

      const house = createHouse(x, z, proj.name, proj.path, proj.status?.isDirty)
      house.userData.project = proj
      scene.add(house)
      houses.push(house)
      placed.push({ x, z, proj })

      // Road from parent center
      scene.add(createRoad(cx, cz, x, z))

      // Trees
      for (let t = 0; t < 2; t++) {
        const tx = x + (Math.random() - 0.5) * 8
        const tz = z + (Math.random() - 0.5) * 8
        if (Math.hypot(tx - x, tz - z) > 3) scene.add(createTree(tx, tz, 0.4 + Math.random() * 0.8))
      }

      dirIdx++
    }

    // Place subdirectories
    for (const key of keys) {
      const angle = (dirIdx / Math.max(total, 1)) * Math.PI * 2
      const dist = radius + 10 + Math.random() * 4
      const nx = cx + Math.sin(angle) * dist
      const nz = cz + Math.cos(angle) * dist

      // Small sign post
      const signGeo = new THREE.BoxGeometry(1.5, 0.5, 0.1)
      const signMat = new THREE.MeshStandardMaterial({ color: 0x8B6914, roughness: 0.9 })
      const sign = new THREE.Mesh(signGeo, signMat)
      sign.position.set(nx, 1, nz)
      sign.rotation.y = angle
      sign.castShadow = true
      scene.add(sign)

      layout(node[key], nx, nz, 6, depth + 1)
      dirIdx++
    }
  }

  // Start layout from center (0,0) with root nodes
  layout(root, 0, 0, 10, 0)

  // Add ambient trees
  for (let i = 0; i < 40; i++) {
    const angle = Math.random() * Math.PI * 2
    const dist = 15 + Math.random() * 50
    scene.add(createTree(Math.sin(angle) * dist, Math.cos(angle) * dist, 0.3 + Math.random() * 1.2))
  }
}

// ── Animate loop ──
function animate() {
  animId = requestAnimationFrame(animate)
  controls.update()
  renderer.render(scene, camera)
}

// ── Resize ──
function onResize() {
  const wrap = wrapRef.value
  if (!wrap || !renderer) return
  camera.aspect = wrap.clientWidth / wrap.clientHeight
  camera.updateProjectionMatrix()
  renderer.setSize(wrap.clientWidth, wrap.clientHeight)
}

// ── Mouse interaction ──
function onMouseMove(e) {
  const rect = canvasRef.value.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)
  const intersects = raycaster.intersectObjects(houses, true)

  if (intersects.length > 0) {
    let obj = intersects[0].object
    while (obj.parent && !obj.userData.path) obj = obj.parent
    const data = obj.userData
    if (data.path) {
      tooltip.value = {
        name: data.name,
        path: data.path,
        hint: props.lang === 'zh' ? '点击打开项目' : 'Click to open',
      }
      canvasRef.value.style.cursor = 'pointer'
      return
    }
  }
  tooltip.value = null
  canvasRef.value.style.cursor = 'default'
}

function onClick(e) {
  const rect = canvasRef.value.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)
  const intersects = raycaster.intersectObjects(houses, true)

  if (intersects.length > 0) {
    let obj = intersects[0].object
    while (obj.parent && !obj.userData.path) obj = obj.parent
    if (obj.userData.path) {
      emit('open', obj.userData.project)
    }
  }
}

function onContextMenu(e) {
  const rect = canvasRef.value.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)
  const intersects = raycaster.intersectObjects(houses, true)

  if (intersects.length > 0) {
    let obj = intersects[0].object
    while (obj.parent && !obj.userData.path) obj = obj.parent
    if (obj.userData.path) {
      e.preventDefault()
      emit('ctx', obj.userData.project, e)
    }
  }
}

// ── Lifecycle ──
onMounted(() => {
  init()
  window.addEventListener('resize', onResize)
  canvasRef.value.addEventListener('mousemove', onMouseMove)
  canvasRef.value.addEventListener('click', onClick)
  canvasRef.value.addEventListener('contextmenu', onContextMenu)
})

onUnmounted(() => {
  cancelAnimationFrame(animId)
  window.removeEventListener('resize', onResize)
  renderer?.dispose()
})

watch(() => props.projects, () => {
  buildVillage()
}, { deep: true })
</script>

<style scoped>
.village-wrap {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  border-radius: 12px;
}

.village-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.village-overlay {
  position: absolute;
  bottom: 16px;
  left: 16px;
  pointer-events: none;
}

.village-tooltip {
  background: rgba(26, 26, 28, 0.92);
  border: 1px solid rgba(240, 165, 0, 0.3);
  border-radius: 10px;
  padding: 10px 14px;
  backdrop-filter: blur(12px);
}

.vt-name {
  font-size: 13px;
  font-weight: 600;
  color: #FFD93D;
  margin-bottom: 4px;
}

.vt-path {
  font-size: 11px;
  color: rgba(255,255,255,0.4);
  font-family: 'SF Mono', monospace;
  word-break: break-all;
  max-width: 280px;
}

.vt-hint {
  font-size: 10px;
  color: rgba(240,165,0,0.6);
  margin-top: 4px;
}
</style>
