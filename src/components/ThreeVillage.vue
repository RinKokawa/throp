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
const textureCache = new Map()
const svgCache = {}  // name -> SVG string
const ACCENT = 0xF0A500
const ACCENT2 = 0xFFD93D
const DIRTY_COLOR = 0xFF6B35
const BG_COLOR = 0x0D1117
const ROAD_COLOR = 0x2a2a3a
const GROUND_COLOR = 0x1a1f2e
const WALL_COLOR = 0xF0A500
const ROOF_COLOR = 0xD4820A
const TREE_COLOR = 0x6BCB77

async function loadSvgIcons() {
  const names = ['unity', 'godot', 'vscode', 'visualstudio', 'folder']
  await Promise.all(names.map(async (name) => {
    try {
      const res = await fetch(`/ide/${name}.svg`)
      svgCache[name] = await res.text()
    } catch (e) {
      svgCache[name] = ''
    }
  }))
}

// ── Init Three.js ──
function init() {
  const canvas = canvasRef.value
  const wrap = wrapRef.value

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(wrap.clientWidth, wrap.clientHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2

  scene = new THREE.Scene()
  scene.background = new THREE.Color(BG_COLOR)

  camera = new THREE.PerspectiveCamera(50, wrap.clientWidth / wrap.clientHeight, 0.1, 500)
  camera.position.set(0, 40, 50)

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

// ── Project type detection (same logic as App.vue) ──
function detectIde(project) {
  const p = project.path || ''
  if (p.includes('Unity')) return 'Unity'
  if (p.includes('Godot')) return 'Godot'
  if (p.includes('.godot')) return 'Godot'
  if (p.includes('.uproject')) return 'Unreal'
  if (p.includes('.vscode')) return 'VSCode'
  if (p.includes('.idea')) return 'JetBrains'
  return null
}

function getIdeSvg(name) {
  if (!name) return null
  const n = name.toLowerCase()
  let key = 'folder'
  if (n.includes('unity')) key = 'unity'
  else if (n.includes('godot')) key = 'godot'
  else if (n.includes('vscode')) key = 'vscode'
  else if (n.includes('visual studio') || n.includes('visualstudio')) key = 'visualstudio'
  const svgStr = svgCache[key]
  if (!svgStr) return null
  // Encode SVG string as data URI
  return 'data:image/svg+xml;base64,' + btoa(svgStr)
}

// ── Label/Sign Texture Builder ──
function createLabelTexture(text, iconSvgDataUri = null) {
  const cacheKey = `${text}|${iconSvgDataUri || 'none'}`
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)

  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 80
  const ctx = canvas.getContext('2d')

  // Background
  ctx.fillStyle = 'rgba(22, 27, 34, 0.92)'
  ctx.roundRect(0, 0, 256, 80, 8)
  ctx.fill()

  // Border
  ctx.strokeStyle = 'rgba(240, 165, 0, 0.4)'
  ctx.lineWidth = 1.5
  ctx.roundRect(1, 1, 254, 78, 8)
  ctx.stroke()

  let offsetX = 12

  // Icon (SVG as data URI)
  if (iconSvgDataUri) {
    const img = new Image()
    img.src = iconSvgDataUri
    try {
      ctx.drawImage(img, 8, 14, 52, 52)
      offsetX = 68
    } catch (e) {
      offsetX = 12
    }
  }

  // Text
  ctx.fillStyle = '#FFD93D'
  ctx.font = 'bold 18px -apple-system, sans-serif'
  ctx.textBaseline = 'middle'

  // Truncate text if too long
  let displayText = text
  const maxW = 256 - offsetX - 16
  while (ctx.measureText(displayText).width > maxW && displayText.length > 3) {
    displayText = displayText.slice(0, -4) + '...'
  }
  ctx.fillText(displayText, offsetX, 40)

  const tex = new THREE.CanvasTexture(canvas)
  textureCache.set(cacheKey, tex)
  return tex
}
function createHouse(x, z, name, path, isDirty, iconSvgDataUri = null, width = 3, depth = 3, height = 2.5) {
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

  // ── Sign / Label in front of door ──
  const labelTex = createLabelTexture(name, iconSvgDataUri)
  const signGeo = new THREE.PlaneGeometry(2.2, 0.7)
  const signMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, side: THREE.DoubleSide })
  const sign = new THREE.Mesh(signGeo, signMat)
  // Place sign on a small post to the right of the door
  sign.position.set(width * 0.35, 0.6, depth / 2 + 0.15)
  sign.userData.isSign = true
  group.add(sign)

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
function createRoad(x1, z1, x2, z2, width = 2.0) {
  const group = new THREE.Group()
  const dx = x2 - x1
  const dz = z2 - z1
  const len = Math.sqrt(dx * dx + dz * dz)
  const angle = Math.atan2(dx, dz)
  const cx = (x1 + x2) / 2
  const cz = (z1 + z2) / 2

  // 路基（稍宽，土色）
  const baseGeo = new THREE.BoxGeometry(width + 0.6, 0.06, len)
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x3a3528, roughness: 1.0 })
  const base = new THREE.Mesh(baseGeo, baseMat)
  base.rotation.y = angle
  base.position.set(cx, -0.03, cz)
  base.receiveShadow = true
  group.add(base)

  // 路面（灰色，有厚度）
  const surfGeo = new THREE.BoxGeometry(width, 0.14, len)
  const surfMat = new THREE.MeshStandardMaterial({ color: 0x3d3d50, roughness: 0.95 })
  const surf = new THREE.Mesh(surfGeo, surfMat)
  surf.rotation.y = angle
  surf.position.set(cx, 0.0, cz)
  surf.receiveShadow = true
  group.add(surf)

  // 中线虚线（沿道路方向排列）
  const dashLen = len * 0.08
  const dashGap = len * 0.2
  for (let t = dashGap / 2; t < len - dashGap / 2; t += dashGap) {
    const dashGeo = new THREE.BoxGeometry(width * 0.1, 0.03, dashLen)
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xFFD93D, roughness: 0.4, emissive: 0xFFD93D, emissiveIntensity: 0.15 })
    const dash = new THREE.Mesh(dashGeo, dashMat)
    dash.rotation.y = angle
    const alongX = Math.sin(angle) * (t - len / 2)
    const alongZ = Math.cos(angle) * (t - len / 2)
    dash.position.set(cx + alongX, 0.075, cz + alongZ)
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

  // ── Central plaza ──
  const plazaGeo = new THREE.CylinderGeometry(4, 4, 0.12, 16)
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0x2a2a4a, roughness: 0.9 })
  const plaza = new THREE.Mesh(plazaGeo, plazaMat)
  plaza.position.y = 0.06
  plaza.receiveShadow = true
  scene.add(plaza)

  // Collect all positions we need to avoid (roads, plaza, etc.)
  const occupied = [] // {x, z, r}

  // Central plaza
  occupied.push({ x: 0, z: 0, r: 5 })

  // ── 1. Assign each project a target ring (by depth in path) ──
  const depths = {}
  let maxDepth = 0
  for (const p of projects) {
    const depth = p.path.split(/[/\\]/).length
    if (!depths[depth]) depths[depth] = []
    depths[depth].push(p)
    if (depth > maxDepth) maxDepth = depth
  }

  // ── 2. Place projects in concentric rings ──
  // Ring spacing: 12 units between ring centers
  // Min angular spacing: 0.25 radians between house centers
  const RING_SPACING = 14
  const HOUSE_SPACING = 8
  const MIN_ANGLE = 0.22 // radians minimum between houses
  const placed = [] // {x, z, p}

  // For each depth, place projects evenly around their ring
  for (const depth of Object.keys(depths).map(Number).sort((a, b) => a - b)) {
    const ringR = depth * RING_SPACING + 10
    const projs = depths[depth]
    const n = projs.length

    if (n === 1) {
      // Single project: place at a fixed angle
      const angle = 0
      const x = Math.sin(angle) * ringR
      const z = Math.cos(angle) * ringR
      placed.push({ x, z, p: projs[0] })
    } else {
      // Spread evenly around ring, with minimum spacing check
      for (let i = 0; i < n; i++) {
        const baseAngle = (i / n) * Math.PI * 2
        // Add slight offset per depth so rings interleave nicely
        const angle = baseAngle + (depth * 0.3)

        // Check minimum angle distance from existing placements
        let finalAngle = angle
        for (const existing of placed) {
          const existingAngle = Math.atan2(existing.x, existing.z)
          let diff = Math.abs(finalAngle - existingAngle)
          if (diff > Math.PI) diff = Math.PI * 2 - diff
          const existingR = Math.hypot(existing.x, existing.z)
          // If same ring and too close angle-wise
          if (Math.abs(existingR - ringR) < HOUSE_SPACING && diff < MIN_ANGLE) {
            finalAngle += Math.sign(baseAngle - existingAngle) * (MIN_ANGLE - diff + 0.05)
          }
        }

        const x = Math.sin(finalAngle) * ringR
        const z = Math.cos(finalAngle) * ringR
        placed.push({ x, z, p: projs[i] })
      }
    }
  }

  // ── 3. Force-directed relaxation ──
  for (let iter = 0; iter < 80; iter++) {
    const REPEL = 3.0   // repulsion strength
    const ATTRACT = 0.02 // attraction to ring
    const DAMPING = 0.85
    const MIN_DIST = 7.0 // minimum distance between houses

    const forces = placed.map(() => ({ fx: 0, fy: 0 }))

    // Repulsion between all houses
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const pi = placed[i], pj = placed[j]
        const dx = pi.x - pj.x
        const dz = pi.z - pj.z
        const dist = Math.hypot(dx, dz)
        if (dist < MIN_DIST && dist > 0.01) {
          const force = (MIN_DIST - dist) / dist * REPEL
          const fx = dx * force
          const fz = dz * force
          forces[i].fx += fx; forces[i].fy += fz
          forces[j].fx -= fx; forces[j].fy -= fz
        }
      }
    }

    // Attraction toward target ring (keep on their assigned ring)
    for (let i = 0; i < placed.length; i++) {
      const depth = placed[i].p.path.split(/[/\\]/).length
      const targetRingR = depth * RING_SPACING + 10
      const currentR = Math.hypot(placed[i].x, placed[i].z)
      const diff = currentR - targetRingR
      const angle = Math.atan2(placed[i].x, placed[i].z)
      forces[i].fx -= Math.sin(angle) * diff * ATTRACT
      forces[i].fy -= Math.cos(angle) * diff * ATTRACT
    }

    // Apply forces
    for (let i = 0; i < placed.length; i++) {
      placed[i].x += forces[i].fx * DAMPING
      placed[i].z += forces[i].fy * DAMPING
    }
  }

  // ── 4. Build scene objects ──
  for (const { x, z, p } of placed) {
    const iconSvgDataUri = getIdeSvg(detectIde(p))
    const house = createHouse(x, z, p.name, p.path, p.status?.isDirty, iconSvgDataUri)
    house.userData.project = p
    scene.add(house)
    houses.push(house)
  }

  // ── 5.阡陌交通：主路网格 + 房子接小路 ──
  if (placed.length > 0) {
    const xs = placed.map(p => p.x)
    const zs = placed.map(p => p.z)
    const minX = Math.min(...xs), maxX = Math.max(...xs)
    const minZ = Math.min(...zs), maxZ = Math.max(...zs)
    const pad = 8
    const spanX = maxX - minX + pad * 2
    const spanZ = maxZ - minZ + pad * 2

    const ROAD_GAP_X = 25
    const ROAD_GAP_Z = 25
    const numH = Math.max(2, Math.round(spanX / ROAD_GAP_X))
    const numV = Math.max(2, Math.round(spanZ / ROAD_GAP_Z))

    // 主路（宽，双向，有步道分隔）
    for (let i = 0; i < numH; i++) {
      const rx = minX - pad + (spanX + pad * 2) * (i / Math.max(numH - 1, 1))
      scene.add(createRoad(rx, minZ - pad, rx, maxZ + pad, 2.8))
    }
    for (let i = 0; i < numV; i++) {
      const rz = minZ - pad + (spanZ + pad * 2) * (i / Math.max(numV - 1, 1))
      scene.add(createRoad(minX - pad, rz, maxX + pad, rz, 2.8))
    }

    // 每间房子 L 形小路接到最近交叉口
    for (const { x, z } of placed) {
      let bestH = null, bestV = null, bestDistH = Infinity, bestDistV = Infinity
      for (let i = 0; i < numH; i++) {
        const rx = minX - pad + (spanX + pad * 2) * (i / Math.max(numH - 1, 1))
        const d = Math.abs(rx - x)
        if (d < bestDistH) { bestDistH = d; bestH = rx }
      }
      for (let i = 0; i < numV; i++) {
        const rz = minZ - pad + (spanZ + pad * 2) * (i / Math.max(numV - 1, 1))
        const d = Math.abs(rz - z)
        if (d < bestDistV) { bestDistV = d; bestV = rz }
      }
      if (Math.abs(x - bestH) > 0.5) scene.add(createRoad(x, z, bestH, z, 1.4))
      if (Math.abs(z - bestV) > 0.5) scene.add(createRoad(bestH, z, bestH, bestV, 1.4))
    }
  }

  // ── 6. Ambient decorations ──
  scene.add(createTree(0, 0, 1.8))

  // Add scattered trees in gaps
  for (let i = 0; i < 50; i++) {
    const angle = Math.random() * Math.PI * 2
    const dist = 6 + Math.random() * 70
    let x = Math.sin(angle) * dist
    let z = Math.cos(angle) * dist

    // Push away if too close to a house or plaza
    let pushed = true
    let attempts = 0
    while (pushed && attempts < 10) {
      pushed = false
      for (const { x: hx, z: hz } of placed) {
        if (Math.hypot(x - hx, z - hz) < 5) {
          x += (Math.random() - 0.5) * 5
          z += (Math.random() - 0.5) * 5
          pushed = true
          attempts++
          break
        }
      }
      if (!pushed && Math.hypot(x, z) < 5) {
        x += (Math.random() - 0.5) * 4
        z += (Math.random() - 0.5) * 4
        pushed = true
        attempts++
      }
    }
    scene.add(createTree(x, z, 0.3 + Math.random() * 1.2))
  }

  // ── 7. Adjust camera based on village size ──
  const maxR = Math.max(...placed.map(p => Math.hypot(p.x, p.z)), 20)
  camera.position.set(0, maxR * 0.9 + 20, maxR + 30)
  controls.target.set(0, 0, 0)
  camera.updateProjectionMatrix()
}

// ── Animate loop ──
function animate() {
  animId = requestAnimationFrame(animate)
  controls.update()
  // Always face signs toward camera
  for (const house of houses) {
    house.traverse(obj => {
      if (obj.userData.isSign) obj.lookAt(camera.position)
    })
  }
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

function onWheel(e) {
  e.preventDefault()
}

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
onMounted(async () => {
  await loadSvgIcons()
  init()
  window.addEventListener('resize', onResize)
  canvasRef.value.addEventListener('mousemove', onMouseMove)
  canvasRef.value.addEventListener('click', onClick)
  canvasRef.value.addEventListener('contextmenu', onContextMenu)
  canvasRef.value.addEventListener('wheel', onWheel, { passive: false })
})

onUnmounted(() => {
  cancelAnimationFrame(animId)
  window.removeEventListener('resize', onResize)
  if (canvasRef.value) {
    canvasRef.value.removeEventListener('wheel', onWheel)
  }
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
