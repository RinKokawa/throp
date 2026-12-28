<template>
  <div class="app">
    <!-- Sidebar -->
    <nav class="sidebar">
      <div class="sidebar-brand">
        <img src="/thorp_icon_transparent.png" style="width:30px;height:30px;border-radius:8px;flex-shrink:0" alt="">
        <span class="sidebar-title">Thorp</span>
      </div>

      <div class="sidebar-section">{{ t('nav') }}</div>

      <div class="nav-item" :class="{ active: view === 'village' }" @click="view = 'village'">
        <span class="nav-icon">&#127970;</span>
        <span class="nav-label">{{ t('village') }}</span>
      </div>

      <div class="nav-item" :class="{ active: view === 'road' }" @click="view = 'road'">
        <span class="nav-icon">&#128692;</span>
        <span class="nav-label">{{ t('road') }}</span>
        <span class="nav-badge accent">{{ projects.length }}</span>
      </div>

      <div class="nav-item" :class="{ active: view === 'dirty' }" @click="view = 'dirty'">
        <span class="nav-icon">&#128679;</span>
        <span class="nav-label">{{ t('pending') }}</span>
        <span class="nav-badge" v-if="dirtyCount > 0">{{ dirtyCount }}</span>
      </div>

      <div class="sidebar-spacer"></div>
      <div class="sidebar-section">{{ t('stats') }}</div>

      <div class="nav-item" style="cursor:default;pointer-events:none">
        <span class="nav-icon">&#9679;</span>
        <span class="nav-label">{{ projects.length }} {{ t('projects') }}</span>
      </div>

      <div class="sidebar-section">{{ t('ideSettings') }}</div>

      <div class="nav-item" @click="showIdeModal = true">
        <span class="nav-icon">&#128421;</span>
        <span class="nav-label">{{ t('manageIde') }}</span>
        <span class="nav-badge accent" v-if="ides.length > 0">{{ ides.length }}</span>
      </div>

      <div class="sidebar-footer">
        <div class="nav-footer-item" @click="toggleLang">
          <span class="nav-icon">&#127760;</span>
          <span class="nav-label">{{ lang === 'zh' ? 'English' : '中文' }}</span>
        </div>
      </div>
    </nav>

    <!-- Main -->
    <div class="main-wrapper">
      <header class="topbar">
        <div class="topbar-drag">
          <span class="topbar-title">{{ viewTitle }}</span>
        </div>
        <div class="topbar-right">
          <template v-if="view === 'road'">
            <div class="view-mode-group">
              <button class="view-mode-btn" :class="{ active: roadViewMode === 'tree' }" @click="roadViewMode = 'tree'" title="Tree">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
              </button>
              <button class="view-mode-btn" :class="{ active: roadViewMode === 'list' }" @click="roadViewMode = 'list'" title="List">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
              </button>
            </div>
          </template>
          <div class="search-wrap">
            <span class="search-icon">&#128269;</span>
            <input type="text" v-model="search" :placeholder="t('search')" class="search-input">
          </div>
          <button class="btn btn-icon btn-ghost" @click="refreshAll" :disabled="refreshing" title="Refresh">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
          </button>
          <button class="btn btn-primary" @click="addDirectory">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            {{ t('addDir') }}
          </button>
          <div class="drive-wrap" ref="driveWrap">
            <button class="btn btn-ghost" @click="toggleDriveMenu" :disabled="scanningDrive">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>
              {{ scanningDrive ? '...' : t('scanDrive') }}
            </button>
            <div class="drive-menu" v-if="driveMenuShow">
              <div v-if="drives.length === 0 && !drivesLoaded" class="drive-loading">{{ t('loading') }}</div>
              <div v-else-if="drives.length === 0" class="drive-empty">{{ t('noDrives') }}</div>
              <div v-else>
                <div class="drive-item" v-for="d in drives" :key="d" @click="scanDrive(d)">
                  {{ d }}
                </div>
              </div>
            </div>
          </div>
          <div class="win-controls">
            <button class="win-btn win-minimize" @click="winMinimize" title="Minimize">
              <svg width="10" height="10" viewBox="0 0 10 10"><line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
            </button>
            <button class="win-btn win-maximize" @click="winMaximize" :title="isMaximized ? 'Restore' : 'Maximize'">
              <svg v-if="!isMaximized" width="10" height="10" viewBox="0 0 10 10"><rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.2" rx="1"/></svg>
              <svg v-else width="10" height="10" viewBox="0 0 10 10"><rect x="2.5" y="0.5" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.1" rx="0.5"/><path d="M0.5 3.5v6h6" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>
            </button>
            <button class="win-btn win-close" @click="winClose" title="Close">
              <svg width="10" height="10" viewBox="0 0 10 10"><line x1="1.5" y1="1.5" x2="8.5" y2="8.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><line x1="8.5" y1="1.5" x2="1.5" y2="8.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
            </button>
          </div>
        </div>
      </header>

      <div class="content" :class="{ 'content-village': view === 'village' }">

        <!-- 3D 村庄 -->
        <div class="village-container" v-if="view === 'village'">
          <ThreeVillage
            :projects="filteredVillageProjects"
            :lang="lang"
            :t="t"
            @open="(p) => openProject(p)"
            @ctx="(p, e) => showCtx(p, e)"
          />
        </div>

        <!-- 小村庄: 树状图 -->
        <div class="tree-view" v-if="view === 'road' && roadViewMode === 'tree'">
          <div v-if="treeNodes.length === 0" class="empty-state">
            <div class="empty-icon">&#127969;</div>
            <p>{{ t('noProjects') }}</p>
            <p class="empty-hint">{{ t('noProjectsHint') }}</p>
          </div>
          <TreeNode
            v-for="node in treeNodes"
            :key="node.path"
            :node="node"
            :search="search"
            :lang="lang"
            :t="t"
            @open="openProject"
            @ctx="showCtx"
          />
        </div>

        <!-- 道路: 列表 -->
        <div class="list-view" v-if="view === 'road' && roadViewMode === 'list'">
          <div v-if="projects.length === 0" class="empty-state">
            <div class="empty-icon">&#128692;</div>
            <p>{{ t('noProjects') }}</p>
            <p class="empty-hint">{{ t('noProjectsHint') }}</p>
          </div>
          <div v-else>
            <div class="list-header">
              <span class="col-name">{{ t('project') }}</span>
              <span class="col-branch">{{ t('branch') }}</span>
              <span class="col-commit">{{ t('commit') }}</span>
              <span class="col-msg">{{ t('message') }}</span>
            </div>
            <div
              v-for="p in filteredRoadProjects"
              :key="p.id"
              class="list-row"
              :class="{ dirty: p.status?.isDirty }"
              tabindex="0"
              @click="openProject(p)"
              @contextmenu.prevent="showCtx(p, $event)"
              @keydown.enter="openProject(p)"
            >
              <span class="col-name">
                <span class="row-dot" v-if="p.status?.isDirty"></span>
                {{ p.name }}
                <span class="row-priority" v-if="p.priority > 0">
                  <span v-for="i in p.priority" :key="i" class="priority-dot-sm">&#9733;</span>
                </span>
                <span class="row-path">{{ p.path }}</span>
              </span>
              <span class="col-branch">
                <span class="branch-chip">{{ p.status?.branch || '—' }}</span>
              </span>
              <span class="col-commit">{{ p.status?.commitHash || '—' }}</span>
              <span class="col-msg">{{ p.status?.commitMessage || '—' }}</span>
            </div>
          </div>
        </div>

        <!-- 待处理: 卡片 -->
        <div class="projects-grid" v-else>
          <div v-if="filteredProjects.length === 0" class="empty-state">
            <div class="empty-icon">&#127942;</div>
            <p>{{ projects.length === 0 ? t('noProjects') : t('noProjectsDirty') }}</p>
            <p class="empty-hint">{{ projects.length === 0 ? t('noProjectsHint') : t('noProjectsDirtyHint') }}</p>
          </div>
          <div
            v-for="p in filteredProjects"
            :key="p.id"
            class="project-card dirty"
            tabindex="0"
            @click="openProject(p)"
            @contextmenu.prevent="showCtx(p, $event)"
            @keydown.enter="openProject(p)"
          >
            <div class="card-header">
              <div class="card-name">{{ p.name }}</div>
              <div class="card-priority" v-if="p.priority > 0">
                <span v-for="i in p.priority" :key="i" class="priority-dot">&#9733;</span>
              </div>
              <div class="card-dot"></div>
            </div>
            <div class="card-path" :title="p.path">{{ p.path }}</div>
            <div class="card-git">
              <span class="card-branch">{{ p.status?.branch || '—' }}</span>
              <span class="card-commit">{{ p.status?.commitHash || '—' }}</span>
              <span class="card-msg" v-if="p.status?.commitMessage">{{ p.status.commitMessage.length > 28 ? p.status.commitMessage.slice(0, 28) + '…' : p.status.commitMessage }}</span>
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- Context Menu -->
    <div
      v-if="ctxMenu.show"
      class="context-menu"
      :style="{ left: ctxMenu.x + 'px', top: ctxMenu.y + 'px' }"
    >
      <div class="ctx-item" @click="ctxAction('priority')"><span class="ctx-icon">&#9733;</span>{{ t('setPriority') }}</div>
      <div class="ctx-divider"></div>
      <div class="ctx-item" @click="ctxAction('ide')"><span class="ctx-icon">&#8599;</span>{{ t('openIDE') }}</div>
      <div class="ctx-item" @click="ctxAction('explorer')"><span class="ctx-icon">&#128193;</span>{{ t('openExplorer') }}</div>
      <div class="ctx-item" @click="ctxAction('terminal')"><span class="ctx-icon">&#9654;</span>{{ t('openTerminal') }}</div>
      <div class="ctx-divider"></div>
      <div class="ctx-item" @click="ctxAction('cmds')"><span class="ctx-icon">&#9881;</span>{{ t('editCommands') }}</div>
      <div class="ctx-divider"></div>
      <div class="ctx-item danger" @click="ctxAction('remove')"><span class="ctx-icon">&#10005;</span>{{ t('remove') }}</div>
    </div>

    <!-- Command Modal -->
    <div class="modal-backdrop" :class="{ active: modal.show }" @click.self="closeModal">
      <div class="modal">
        <h3 class="modal-title">{{ t('customCmds') }}</h3>
        <p class="modal-sub">{{ t('cmdTip') }}</p>
        <div class="cmd-rows">
          <div class="cmd-row" v-for="(cmd, i) in modal.commands" :key="i">
            <input type="text" v-model="cmd.name" :placeholder="t('cmdName')">
            <input type="text" v-model="cmd.value" :placeholder="t('cmdValue')">
            <button class="cmd-remove" @click="modal.commands.splice(i, 1)">×</button>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost btn-sm" @click="modal.commands.push({ name: '', value: '' })">+ {{ t('add') }}</button>
          <div class="modal-footer-right">
            <button class="btn btn-ghost btn-sm" @click="closeModal">{{ t('cancel') }}</button>
            <button class="btn btn-primary btn-sm" @click="saveModal">{{ t('save') }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- IDE Settings Modal -->
    <div class="modal-backdrop" :class="{ active: showIdeModal }" @click.self="showIdeModal = false">
      <div class="modal">
        <h3 class="modal-title">{{ t('manageIde') }}</h3>
        <p class="modal-sub">{{ t('ideTip') }}</p>
        <div class="ide-list">
          <div class="ide-row" v-for="(ide, i) in ides" :key="i">
            <img v-if="ide.name" :src="getIdeSvg(ide.name)" class="ide-svg">
            <span v-else class="ide-emoji">🛠️</span>
            <input type="text" v-model="ide.name" class="ide-name-input" :placeholder="t('ideName')">
            <input type="text" v-model="ide.path" class="ide-path-input" :placeholder="t('idePath')">
            <button class="ide-browse-btn" @click="browseIde(i)">&#128194;</button>
            <button class="ide-remove-btn" @click="removeIde(i)">×</button>
          </div>
          <div class="ide-row add-ide-row" @click="addIde">
            <span class="ide-emoji">➕</span>
            <span class="add-ide-label">{{ t('addIde') }}</span>
          </div>
        </div>
        <div class="modal-footer">
          <div></div>
          <div class="modal-footer-right">
            <button class="btn btn-ghost btn-sm" @click="showIdeModal = false">{{ t('close') }}</button>
            <button class="btn btn-primary btn-sm" @click="saveIdes">{{ t('save') }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Priority Modal -->
    <div class="modal-backdrop" :class="{ active: priorityModal.show }" @click.self="priorityModal.show = false">
      <div class="modal">
        <h3 class="modal-title">{{ t('priorityTitle') }}</h3>
        <p class="modal-sub">{{ t('priorityTip') }}</p>
        <div class="priority-stars">
          <span
            v-for="star in 5"
            :key="star"
            class="priority-star"
            :class="{ active: star <= priorityModal.value }"
            @click="priorityModal.value = star"
          >&#9733;</span>
        </div>
        <div class="priority-value">{{ priorityModal.value }} / 5</div>
        <div class="modal-footer">
          <div></div>
          <div class="modal-footer-right">
            <button class="btn btn-ghost btn-sm" @click="priorityModal.show = false">{{ t('cancel') }}</button>
            <button class="btn btn-primary btn-sm" @click="savePriority">{{ t('save') }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Toast -->
    <div class="toast" :class="{ active: toast.show }">{{ toast.msg }}</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, h } from 'vue'
import ThreeVillage from './components/ThreeVillage.vue'

// ── i18n ──
const i18n = {
  zh: {
    nav: '导航', allProjects: '小村庄', road: '道路', pending: '待处理', stats: '统计', village: '远景',
    projects: '个项目', project: '项目', branch: '分支', commit: '提交', message: '备注', search: '搜索项目...', addDir: '添加目录', scanDrive: '扫描磁盘', loading: '加载中...', noDrives: '未找到磁盘',
    openIDE: '用编辑器打开', openExplorer: '在文件夹显示', openTerminal: '在终端打开', setPriority: '设置重要程度',
    editCommands: '编辑命令', remove: '移除', customCmds: '自定义命令',
    ideSettings: 'IDE 设置', manageIde: '管理 IDE', ideTip: '添加 IDE 路径，支持自动识别项目类型并打开',
    ideName: 'IDE 名称', idePath: '可执行文件路径', addIde: '添加 IDE', close: '关闭',
    priorityTitle: '重要程度', priorityTip: '设置项目的重要程度 (0 = 无, 5 = 最高)',
    cmdTip: '点击卡片即可快速运行', cmdName: '名称', cmdValue: '命令',
    add: '添加', cancel: '取消', save: '保存', scanning: '正在扫描目录...',
    added: '已添加 {n} 个项目',
    noProjects: '暂无项目', noProjectsHint: '点击右上角「添加目录」开始扫描',
    noProjectsDirty: '没有待处理的项目', noProjectsDirtyHint: '所有项目都已同步',
  },
  en: {
    nav: 'NAV', allProjects: 'Thorp', road: 'Road', pending: 'Pending', stats: 'STATS', village: 'Overview',
    projects: 'projects', project: 'Project', branch: 'Branch', commit: 'Commit', message: 'Message', search: 'Search projects...', addDir: 'Add Directory', scanDrive: 'Scan Drive', loading: 'Loading...', noDrives: 'No drives found',
    openIDE: 'Open in Editor', openExplorer: 'Show in Folder', openTerminal: 'Open in Terminal', setPriority: 'Set Priority',
    editCommands: 'Edit Commands', remove: 'Remove', customCmds: 'Custom Commands',
    ideSettings: 'IDE SETTINGS', manageIde: 'Manage IDE', ideTip: 'Add IDE paths for auto-detection',
    ideName: 'IDE Name', idePath: 'Executable path', addIde: 'Add IDE', close: 'Close',
    priorityTitle: 'Priority', priorityTip: 'Set project priority (0 = none, 5 = highest)',
    cmdTip: 'Click to run quickly', cmdName: 'Name', cmdValue: 'Command',
    add: 'Add', cancel: 'Cancel', save: 'Save', scanning: 'Scanning directory...',
    added: 'Added {n} projects',
    noProjects: 'No projects', noProjectsHint: 'Click "Add Directory" to start',
    noProjectsDirty: 'No pending projects', noProjectsDirtyHint: 'All projects are up to date',
  },
}
const lang = ref('zh')
const t = (k) => i18n[lang.value][k] || k

// ── State ──
const projects = ref([])
const view = ref('all')
const search = ref('')
const refreshing = ref(false)
const ctxProject = ref(null)
const ctxMenu = ref({ show: false, x: 0, y: 0 })
const modal = ref({ show: false, project: null, commands: [] })
const priorityModal = ref({ show: false, project: null, value: 0 })
const toast = ref({ show: false, msg: '' })
const drives = ref([])
const drivesLoaded = ref(false)
const driveMenuShow = ref(false)
const scanningDrive = ref(false)
const driveWrap = ref(null)
const ides = ref([])
const showIdeModal = ref(false)
const isMaximized = ref(false)
const roadViewMode = ref('tree') // 'tree' | 'list'

// ── Window Controls ──
async function winMinimize() { window.electronAPI.windowMinimize() }
async function winMaximize() {
  window.electronAPI.windowMaximize()
  isMaximized.value = await window.electronAPI.windowIsMaximized()
}
async function winClose() { window.electronAPI.windowClose() }
async function loadMaximizedState() {
  isMaximized.value = await window.electronAPI.windowIsMaximized()
}

// ── Computed ──
const dirtyCount = computed(() => projects.value.filter(p => p.status?.isDirty).length)

const filteredProjects = computed(() => {
  let list = projects.value.filter(p => p.status?.isDirty)
  if (search.value) {
    const q = search.value.toLowerCase()
    list = list.filter(p => p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q))
  }
  return list
})

const viewTitle = computed(() => {
  const map = { road: t('road'), dirty: t('pending'), village: t('village') }
  return map[view.value] || t('road')
})

const filteredVillageProjects = computed(() => {
  let list = projects.value
  if (search.value) {
    const q = search.value.toLowerCase()
    list = list.filter(p => p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q))
  }
  return list
})

// ── 道路: 按父目录分组 ──
const filteredRoadProjects = computed(() => {
  let list = projects.value
  if (search.value) {
    const q = search.value.toLowerCase()
    list = list.filter(p => p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q))
  }
  // 按优先级排序（从高到低）
  return [...list].sort((a, b) => (b.priority || 0) - (a.priority || 0))
})

const roadGroups = computed(() => {
  let list = filteredRoadProjects.value
  if (search.value) {
    const q = search.value.toLowerCase()
    list = list.filter(p => p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q))
  }
  const map = {}
  for (const p of list) {
    const parent = p.path.split(/[/\\]/).slice(0, -1).join('/')
    if (!map[parent]) map[parent] = { path: parent, children: [] }
    map[parent].children.push(p)
  }
  return Object.values(map).sort((a, b) => b.children.length - a.children.length)
})

// ── 小村庄: 树状结构 ──
const treeNodes = computed(() => {
  let list = projects.value
  if (search.value) {
    const q = search.value.toLowerCase()
    list = list.filter(p => p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q))
  }
  return buildTree(list)
})

function buildTree(projects) {
  const root = {}
  for (const p of projects) {
    const parts = p.path.split(/[/\\]/)
    let current = root
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i]
      if (!current[part]) current[part] = { _children: {} }
      current = current[part]._children
    }
    const name = parts[parts.length - 1]
    if (!current[name]) current[name] = { _projects: [] }
    current[name]._projects.push(p)
  }
  return Object.entries(root).map(([name, node]) => parseNode(name, node))
}

function parseNode(name, node) {
  const n = { name, children: [], projects: node._projects || [] }
  for (const [k, v] of Object.entries(node._children || {})) {
    n.children.push(parseNode(k, v))
  }
  n.children.sort((a, b) => b.children.length + b.projects.length - a.children.length - a.projects.length)
  return n
}

// ── Toast ──
let toastTimer = null
function showToast(msg) {
  toast.value.msg = msg
  toast.value.show = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toast.value.show = false, 2200)
}

// ── IDE Management ──
function getIdeSvg(name) {
  const n = (name || '').toLowerCase()
  if (n.includes('unity')) return '/ide/unity.svg'
  if (n.includes('godot')) return '/ide/godot.svg'
  if (n.includes('vscode')) return '/ide/vscode.svg'
  if (n.includes('visual studio') || n.includes('visualstudio')) return '/ide/visualstudio.svg'
  return '/ide/folder.svg'
}

function getIdePath(name) {
  const ide = ides.value.find(i => (i.name || '').toLowerCase().includes(name.toLowerCase()))
  return ide?.path || null
}

// Auto-detect project type from path
const PROJECT_SIGNATURES = [
  { name: 'Unity', key: 'Assets', patterns: ['project.config', 'Packages/manifest.json', 'Assembly-CSharp.csproj'] },
  { name: 'Godot', key: '.godot' },
  { name: 'Unreal', key: '.uproject' },
  { name: 'VSCode', key: '.vscode' },
  { name: 'JetBrains', key: '.idea' },
]

function detectIde(project) {
  const p = project.path
  for (const sig of PROJECT_SIGNATURES) {
    if (p.includes(sig.name)) return sig.name
  }
  return null
}

async function addIde() {
  ides.value.push({ name: '', path: '' })
}

function removeIde(i) {
  ides.value.splice(i, 1)
}

async function browseIde(i) {
  const exe = await window.electronAPI.selectExe()
  if (!exe) return
  ides.value[i].path = exe
  // Auto-fill name from filename
  const name = exe.split(/[/\\]/).pop().replace(/\.[^.]+$/, '')
  if (!ides.value[i].name) ides.value[i].name = name
}

async function saveIdes() {
  await window.electronAPI.saveIdeSettings(JSON.parse(JSON.stringify(ides.value)))
  showIdeModal.value = false
}

async function openWithIde(p, ideName) {
  const path = getIdePath(ideName)
  if (path) window.electronAPI.openWithIde(p.path, path)
}

// ── API ──
async function loadProjects() {
  projects.value = await window.electronAPI.getAllProjects()
  await refreshStatus()
}

async function refreshStatus() {
  projects.value = await window.electronAPI.refreshAllStatus(JSON.parse(JSON.stringify(projects.value)))
  await window.electronAPI.saveProjects(JSON.parse(JSON.stringify(projects.value)))
}

async function refreshAll() {
  if (refreshing.value) return
  refreshing.value = true
  showToast(t('scanning'))
  await refreshStatus()
  refreshing.value = false
}

async function addDirectory() {
  const dirPath = await window.electronAPI.selectDirectory()
  if (!dirPath) return
  showToast(t('scanning'))
  const repos = await window.electronAPI.scanDirectory(dirPath)
  let n = 0
  for (const rp of repos) {
    if (!projects.value.some(p => p.path === rp)) {
      const st = await window.electronAPI.getProjectStatus(rp)
      const name = rp.split(/[/\\]/).pop()
      projects.value.push({ id: Date.now() + Math.random(), path: rp, name, commands: [], addedAt: new Date().toISOString(), priority: 0, status: st })
      n++
    }
  }
  await window.electronAPI.saveProjects(JSON.parse(JSON.stringify(projects.value)))
  if (n > 0) showToast(t('added').replace('{n}', n))
}

async function toggleDriveMenu() {
  if (driveMenuShow.value) { driveMenuShow.value = false; return }
  driveMenuShow.value = true
  if (!drivesLoaded.value) {
    drives.value = await window.electronAPI.getDrives()
    drivesLoaded.value = true
  }
}

async function scanDrive(drivePath) {
  driveMenuShow.value = false
  scanningDrive.value = true
  showToast(t('scanning'))
  const repos = await window.electronAPI.scanDrive(drivePath)
  let n = 0
  for (const rp of repos) {
    if (!projects.value.some(p => p.path === rp)) {
      const st = await window.electronAPI.getProjectStatus(rp)
      const name = rp.split(/[/\\]/).pop()
      projects.value.push({ id: Date.now() + Math.random(), path: rp, name, commands: [], addedAt: new Date().toISOString(), priority: 0, status: st })
      n++
    }
  }
  await window.electronAPI.saveProjects(JSON.parse(JSON.stringify(projects.value)))
  scanningDrive.value = false
  if (n > 0) showToast(t('added').replace('{n}', n))
  else showToast(t('noProjects'))
}

function openProject(p) { window.electronAPI.openProject(p.path) }
function runCmd(path, cmd) { window.electronAPI.runCustomCommand(path, cmd) }

function removeProject(id) {
  projects.value = projects.value.filter(p => p.id !== id)
  window.electronAPI.saveProjects(JSON.parse(JSON.stringify(projects.value)))
}

function showCtx(p, e) {
  ctxProject.value = p
  ctxMenu.value = { show: true, x: e.clientX, y: e.clientY }
  setTimeout(() => {
    const menu = document.querySelector('.context-menu')
    if (menu) {
      const r = menu.getBoundingClientRect()
      if (r.right > innerWidth) ctxMenu.value.x = innerWidth - r.width - 8
      if (r.bottom > innerHeight) ctxMenu.value.y = innerHeight - r.height - 8
    }
  }, 0)
}

function ctxAction(type) {
  const p = ctxProject.value
  ctxMenu.value.show = false
  if (!p) return
  switch (type) {
    case 'ide': window.electronAPI.openProject(p.path); break
    case 'explorer': window.electronAPI.openInExplorer(p.path); break
    case 'terminal': window.electronAPI.openInTerminal(p.path); break
    case 'cmds': showModal(p); break
    case 'priority': showPriorityModal(p); break
    case 'remove': removeProject(p.id); break
  }
}

function showModal(p) {
  modal.value.project = p
  modal.value.commands = JSON.parse(JSON.stringify(p.commands || []))
  modal.value.show = true
}

async function saveModal() {
  if (modal.value.project) {
    modal.value.project.commands = modal.value.commands.filter(c => c.name.trim() && c.value.trim())
    await window.electronAPI.saveProjects(JSON.parse(JSON.stringify(projects.value)))
  }
  closeModal()
}

function closeModal() { modal.value.show = false }

function showPriorityModal(p) {
  priorityModal.value.project = p
  priorityModal.value.value = p.priority || 0
  priorityModal.value.show = true
}

async function savePriority() {
  if (priorityModal.value.project) {
    priorityModal.value.project.priority = priorityModal.value.value
    await window.electronAPI.saveProjects(JSON.parse(JSON.stringify(projects.value)))
  }
  priorityModal.value.show = false
}

async function toggleLang() {
  lang.value = lang.value === 'zh' ? 'en' : 'zh'
  await window.electronAPI.saveSettings({ lang: lang.value })
}

// ── Tree Node Component ──
const TreeNode = {
  props: ['node', 'search', 'lang', 't'],
  setup(props, { emit }) {
    const expanded = ref(true)

    const visibleChildren = computed(() => {
      if (!props.search) return props.node.children
      return props.node.children.filter(c => matchesSearch(c, props.search))
    })

    const visibleProjects = computed(() => {
      if (!props.search) return props.node.projects
      const q = props.search.toLowerCase()
      return props.node.projects.filter(p => p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q))
    })

    function matchesSearch(node, q) {
      const qq = q.toLowerCase()
      if (node.name.toLowerCase().includes(qq)) return true
      if (node.projects.some(p => p.name.toLowerCase().includes(qq) || p.path.toLowerCase().includes(qq))) return true
      return node.children.some(c => matchesSearch(c, q))
    }

    return () => {
      const node = props.node
      const children = visibleChildren.value
      const projs = visibleProjects.value
      const hasContent = children.length > 0 || projs.length > 0
      if (!hasContent) return null

      return h('div', { class: 'tree-node' }, [
        h('div', { class: 'tree-item', onClick: () => expanded.value = !expanded.value }, [
          h('span', { class: 'tree-arrow', style: { transform: expanded.value ? 'rotate(90deg)' : '' } }, '▶'),
          h('span', { class: 'tree-icon' }, '📁'),
          h('span', { class: 'tree-name' }, node.name),
          h('span', { class: 'tree-count' }, `(${children.length + projs.length})`),
        ]),
        expanded.value ? [
          ...children.map(c => h(TreeNode, { key: c.name, node: c, search: props.search, lang: props.lang, t: props.t, onOpen: (p) => emit('open', p), onCtx: (p, e) => emit('ctx', p, e) })),
          ...projs.map(p => h('div', {
            key: p.id,
            class: `tree-project ${p.status?.isDirty ? 'dirty' : ''}`,
            onClick: () => emit('open', p),
            onContextmenu: (e) => { e.preventDefault(); emit('ctx', p, e) },
          }, [
            h('span', { class: 'tree-dot', style: { background: p.status?.isDirty ? 'var(--dirty)' : 'transparent' } }, ''),
            h('span', { class: 'tree-pname' }, p.name),
            h('span', { class: 'tree-branch' }, p.status?.branch || '—'),
          ])),
        ] : null,
      ])
    }
  }
}

// ── Lifecycle ──
onMounted(async () => {
  const s = await window.electronAPI.getSettings()
  lang.value = s.lang || 'zh'
  ides.value = await window.electronAPI.getIdeSettings()
  await loadProjects()
  await loadMaximizedState()
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.context-menu')) ctxMenu.value.show = false
    if (!e.target.closest('.drive-wrap')) driveMenuShow.value = false
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { ctxMenu.value.show = false; closeModal() }
  })
})
</script>

<style>
* { margin: 0; padding: 0; box-sizing: border-box; }

:root {
  --bg: #0D1117; --bg2: #161B22;
  --surface: rgba(255,255,255,0.04); --surface-hover: rgba(255,255,255,0.07); --surface-active: rgba(255,255,255,0.09);
  --border: rgba(255,255,255,0.08); --border-hover: rgba(255,255,255,0.15);
  --text: #FFF8DC; --text-secondary: rgba(255,255,255,0.45); --text-tertiary: rgba(255,255,255,0.25);
  --accent: #F0A500; --accent-2: #FFD93D; --accent-bg: rgba(240,165,0,0.12);
  --dirty: #FF6B35; --dirty-bg: rgba(255,107,53,0.1);
  --sidebar-w: 220px; --header-h: 64px; --radius: 12px; --radius-sm: 8px;
}

.app {
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, sans-serif;
  background: var(--bg); color: var(--text); min-height: 100vh; height: 100vh;
  -webkit-font-smoothing: antialiased; display: flex; overflow: hidden;
}

/* ── Sidebar ── */
.sidebar { width: var(--sidebar-w); min-height: 100vh; background: rgba(255,255,255,0.015); border-right: 1px solid var(--border); display: flex; flex-direction: column; flex-shrink: 0; position: sticky; top: 0; height: 100vh; overflow-y: auto; }
.sidebar-brand { padding: 20px 16px 16px; display: flex; align-items: center; gap: 10px; border-bottom: 1px solid var(--border); margin-bottom: 8px; }
.sidebar-title { font-size: 15px; font-weight: 600; }
.sidebar-section { padding: 8px 16px 4px; font-size: 10.5px; font-weight: 600; color: var(--text-tertiary); text-transform: uppercase; letter-spacing: 0.6px; }
.nav-item { display: flex; align-items: center; gap: 10px; padding: 9px 12px; margin: 2px 8px; border-radius: var(--radius-sm); font-size: 13.5px; color: var(--text-secondary); cursor: pointer; transition: all 0.15s ease; position: relative; user-select: none; }
.nav-item:hover { background: var(--surface-hover); color: var(--text); }
.nav-item.active { background: var(--surface-active); color: var(--text); }
.nav-item.active::before { content: ''; position: absolute; left: -8px; top: 50%; transform: translateY(-50%); width: 3px; height: 20px; background: var(--accent); border-radius: 0 3px 3px 0; }
.nav-icon { font-size: 16px; width: 18px; text-align: center; flex-shrink: 0; }
.nav-label { flex: 1; }
.nav-badge { background: var(--dirty); color: #fff; font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 10px; min-width: 18px; text-align: center; }
.nav-badge.accent { background: var(--accent); }
.sidebar-spacer { flex: 1; }
.sidebar-footer { padding: 12px 8px; border-top: 1px solid var(--border); }
.nav-footer-item { display: flex; align-items: center; gap: 10px; padding: 9px 12px; margin: 2px 0; border-radius: var(--radius-sm); font-size: 13px; color: var(--text-secondary); cursor: pointer; transition: all 0.15s; }
.nav-footer-item:hover { background: var(--surface-hover); color: var(--text); }

/* ── Main ── */
.main-wrapper { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.topbar {
  height: var(--header-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px 0 0;
  border-bottom: 1px solid var(--border);
  background: rgba(10,10,11,0.6);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  position: sticky;
  top: 0;
  z-index: 50;
  flex-shrink: 0;
}
.topbar-drag {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 0 4px 0 20px;
  height: 100%;
  -webkit-app-region: drag;
  user-select: none;
}
.topbar-brand { display: flex; align-items: center; gap: 7px; }
.topbar-brand-text { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
.topbar-title { font-size: 14px; font-weight: 600; }
.topbar-right { display: flex; align-items: center; gap: 6px; -webkit-app-region: no-drag; }
.view-mode-group { display: flex; align-items: center; gap: 2px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 3px; }
.view-mode-btn { width: 28px; height: 26px; display: flex; align-items: center; justify-content: center; background: none; border: none; border-radius: 5px; cursor: pointer; color: var(--text-secondary); transition: all 0.12s; }
.view-mode-btn:hover { background: var(--surface-hover); color: var(--text); }
.view-mode-btn.active { background: rgba(240,165,0,0.15); color: var(--accent); }
.search-wrap { position: relative; display: flex; align-items: center; }
.search-icon { position: absolute; left: 10px; color: var(--text-tertiary); font-size: 13px; pointer-events: none; }
.search-input { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 6px 12px 6px 32px; color: var(--text); font-size: 13px; width: 200px; transition: all 0.2s; }
.search-input::placeholder { color: var(--text-tertiary); }
.search-input:focus { outline: none; border-color: var(--border-hover); width: 260px; }

/* ── Buttons ── */
.btn { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border: none; border-radius: var(--radius-sm); font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.15s; white-space: nowrap; background: none; font-family: inherit; }
.btn-primary { background: var(--accent); color: #0D1117; }
.btn-primary:hover { background: var(--accent-2); }
.btn-ghost { background: var(--surface); color: var(--text-secondary); border: 1px solid var(--border); }
.btn-ghost:hover { background: var(--surface-hover); color: var(--text); border-color: var(--border-hover); }
.btn-icon { width: 34px; height: 34px; padding: 0; justify-content: center; }
.btn-sm { padding: 6px 12px; font-size: 12px; }

/* ── Content ── */
.content { flex: 1; display: flex; flex-direction: column; min-height: 0; overflow-y: auto; }
.content.content-village { overflow-y: hidden; }
.content > *:not(.village-container) { padding: 28px; }

/* ── 3D 村庄 ── */
.village-container { flex-shrink: 0; display: flex; flex-direction: column; min-height: 0; padding: 0 !important; height: 100%; }
.village-container .village-wrap { flex: 1; min-height: 0; display: flex; }
.village-container canvas { flex: 1; min-height: 0; width: 100% !important; }

/* ── 树状图 ── */
.tree-view { font-size: 13.5px; }
.tree-node { padding-left: 16px; }
.tree-item { display: flex; align-items: center; gap: 6px; padding: 6px 8px; border-radius: 6px; cursor: pointer; color: var(--text-secondary); transition: all 0.15s; user-select: none; }
.tree-item:hover { background: var(--surface-hover); color: var(--text); }
.tree-arrow { font-size: 10px; color: var(--text-tertiary); transition: transform 0.15s; display: inline-block; width: 12px; flex-shrink: 0; }
.tree-icon { font-size: 14px; }
.tree-name { flex: 1; font-weight: 500; color: var(--text); }
.tree-count { font-size: 11px; color: var(--text-tertiary); }
.tree-project { display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 48px; border-radius: 6px; cursor: pointer; transition: all 0.15s; }
.tree-project:hover { background: var(--surface-hover); }
.tree-project.dirty .tree-pname { color: var(--accent); }
.tree-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.tree-project.dirty .tree-dot { background: var(--dirty); box-shadow: 0 0 4px var(--dirty); }
.tree-pname { color: var(--text); font-weight: 500; }
.tree-branch { font-size: 11px; color: var(--accent-2); font-family: 'SF Mono', monospace; margin-left: auto; }

/* ── 道路: 列表 ── */
.list-view { display: flex; flex-direction: column; }
.list-header { display: grid; grid-template-columns: 2fr 1fr 80px 1fr; gap: 12px; padding: 8px 20px; font-size: 11px; font-weight: 600; color: var(--text-tertiary); text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid var(--border); position: sticky; top: 0; background: var(--bg); }
.list-row { display: grid; grid-template-columns: 2fr 1fr 80px 1fr; gap: 12px; padding: 10px 20px; font-size: 13px; align-items: center; cursor: pointer; transition: background 0.12s; border-bottom: 1px solid rgba(255,255,255,0.03); }
.list-row:hover { background: var(--surface-hover); }
.list-row:focus-visible { outline: none; background: var(--surface-active); }
.list-row.dirty { background: var(--dirty-bg); }
.list-row.dirty:hover { background: rgba(255,107,53,0.16); }
.col-name { display: flex; align-items: center; gap: 8px; font-weight: 500; color: var(--text); }
.row-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--dirty); flex-shrink: 0; box-shadow: 0 0 4px var(--dirty); }
.row-path { font-size: 11px; color: var(--text-tertiary); font-weight: 400; font-family: 'SF Mono', monospace; margin-left: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row-priority { display: inline-flex; gap: 1px; margin-left: 6px; }
.priority-dot-sm { font-size: 9px; color: var(--accent); }
.col-branch { }
.branch-chip { display: inline-flex; align-items: center; background: var(--accent-bg); color: var(--accent-2); padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 500; }
.col-commit { color: var(--text-tertiary); font-family: 'SF Mono', monospace; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.col-msg { color: var(--text-secondary); font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* ── 道路: 分组 ── */

/* ── 卡片 ── */
.projects-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px; }
.project-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px; cursor: pointer; transition: all 0.2s ease; position: relative; outline: none; }
.project-card:hover { background: var(--surface-hover); border-color: var(--border-hover); transform: translateY(-1px); }
.project-card:focus-visible { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(240,165,0,0.2); }
.project-card.dirty { background: var(--dirty-bg); border-color: rgba(255,107,53,0.2); }
.project-card.dirty:hover { border-color: rgba(255,107,53,0.38); }
.card-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 10px; }
.card-priority { display: flex; gap: 1px; flex-shrink: 0; }
.priority-dot { font-size: 10px; color: var(--accent); }
.card-name { font-size: 14px; font-weight: 600; color: var(--text); line-height: 1.4; word-break: break-word; flex: 1; padding-right: 8px; }
.card-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dirty); flex-shrink: 0; margin-top: 6px; box-shadow: 0 0 6px var(--dirty); }
.card-path { font-size: 11px; color: var(--text-tertiary); font-family: 'SF Mono', monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 12px; }
.card-git { display: flex; align-items: center; gap: 8px; font-size: 12px; min-width: 0; }
.card-branch { display: inline-flex; align-items: center; gap: 4px; background: var(--accent-bg); color: var(--accent-2); padding: 3px 8px; border-radius: 6px; font-weight: 500; font-size: 11px; max-width: 110px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; }
.card-commit { color: var(--text-tertiary); font-family: 'SF Mono', monospace; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card-msg { color: var(--text-secondary); font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; min-width: 0; }
.card-commands { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
.cmd-chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; background: rgba(255,255,255,0.04); border: 1px solid var(--border); border-radius: 6px; font-size: 11px; color: var(--text-secondary); cursor: pointer; transition: all 0.15s; }
.cmd-chip:hover { background: rgba(240,165,0,0.12); border-color: rgba(240,165,0,0.25); color: var(--accent-2); }

/* ── Empty ── */
.empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 100px 20px; gap: 10px; }
.empty-icon { font-size: 44px; opacity: 0.25; }
.empty-state p { font-size: 14px; color: var(--text-tertiary); }
.empty-hint { font-size: 12px !important; opacity: 0.6; }

/* ── Context Menu ── */
.context-menu { position: fixed; background: rgba(28,28,30,0.97); backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px); border: 1px solid rgba(255,255,255,0.09); border-radius: 12px; padding: 6px; min-width: 180px; box-shadow: 0 16px 48px rgba(0,0,0,0.55); z-index: 200; }
.ctx-item { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; font-size: 13px; color: var(--text); cursor: pointer; transition: background 0.1s; }
.ctx-item:hover { background: rgba(255,255,255,0.06); }
.ctx-item.danger { color: #ff5f5f; }
.ctx-divider { height: 1px; background: rgba(255,255,255,0.06); margin: 4px 8px; }
.ctx-icon { font-size: 14px; opacity: 0.6; width: 16px; text-align: center; }

/* ── Modal ── */
.modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.6); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); display: none; justify-content: center; align-items: center; z-index: 300; padding: 20px; }
.modal-backdrop.active { display: flex; }
.modal { background: rgba(26,26,28,0.98); border: 1px solid rgba(255,255,255,0.09); border-radius: 16px; padding: 24px; width: 100%; max-width: 440px; box-shadow: 0 24px 64px rgba(0,0,0,0.55); }
.modal-title { font-size: 15px; font-weight: 600; margin-bottom: 4px; }
.modal-sub { font-size: 12px; color: var(--text-tertiary); margin-bottom: 20px; }
.cmd-rows { display: flex; flex-direction: column; gap: 8px; }
.cmd-row { display: flex; gap: 8px; align-items: center; }
.cmd-row input { flex: 1; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 8px 12px; color: var(--text); font-size: 13px; font-family: inherit; transition: border-color 0.15s; }
.cmd-row input:focus { outline: none; border-color: var(--accent); }
.cmd-row input::placeholder { color: var(--text-tertiary); }
.cmd-remove { width: 32px; height: 32px; flex-shrink: 0; background: rgba(255,95,95,0.1); border: none; border-radius: 8px; color: #ff5f5f; cursor: pointer; font-size: 16px; display: flex; align-items: center; justify-content: center; transition: background 0.15s; }
.cmd-remove:hover { background: rgba(255,95,95,0.2); }
.modal-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 20px; padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.06); }
.modal-footer-right { display: flex; gap: 8px; }

/* ── Toast ── */
.toast { position: fixed; bottom: 28px; left: 50%; transform: translateX(-50%) translateY(20px); background: rgba(38,38,42,0.97); border: 1px solid rgba(255,255,255,0.09); color: var(--text); padding: 10px 20px; border-radius: 10px; font-size: 13px; font-weight: 500; opacity: 0; transition: all 0.25s ease; pointer-events: none; z-index: 1000; white-space: nowrap; }
.toast.active { opacity: 1; transform: translateX(-50%) translateY(0); }

/* ── Drive menu ── */
.drive-wrap { position: relative; }
.drive-menu {
  position: absolute; right: 0; top: calc(100% + 6px);
  background: rgba(26,26,28,0.97); backdrop-filter: blur(16px);
  border: 1px solid rgba(255,255,255,0.09); border-radius: 10px;
  padding: 6px; min-width: 120px;
  box-shadow: 0 16px 40px rgba(0,0,0,0.5); z-index: 200;
}
.drive-item { padding: 8px 12px; border-radius: 6px; font-size: 13px; color: var(--text); cursor: pointer; transition: background 0.1s; }
.drive-item:hover { background: rgba(255,255,255,0.07); }
.drive-loading, .drive-empty { padding: 8px 12px; font-size: 12px; color: var(--text-tertiary); }

/* ── IDE Modal ── */
.ide-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
.ide-row { display: flex; align-items: center; gap: 6px; }
.ide-row input { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; padding: 6px 10px; color: var(--text); font-size: 12px; font-family: inherit; transition: border-color 0.15s; }
.ide-row input:focus { outline: none; border-color: var(--accent); }
.ide-row input::placeholder { color: var(--text-tertiary); }
.ide-emoji { font-size: 16px; width: 22px; text-align: center; flex-shrink: 0; line-height: 22px; }
.ide-name-input { width: 100px; flex-shrink: 0; }
.ide-path-input { flex: 1; }
.ide-browse-btn { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; color: var(--text-secondary); cursor: pointer; width: 30px; height: 30px; font-size: 13px; flex-shrink: 0; transition: all 0.15s; }
.ide-browse-btn:hover { background: rgba(255,255,255,0.1); }
.ide-remove-btn { background: rgba(255,95,95,0.1); border: none; border-radius: 6px; color: #ff5f5f; cursor: pointer; width: 30px; height: 30px; font-size: 16px; flex-shrink: 0; transition: all 0.15s; }
.ide-remove-btn:hover { background: rgba(255,95,95,0.2); }
.add-ide-row { padding: 8px 10px; border-radius: 8px; cursor: pointer; border: 1px dashed rgba(255,255,255,0.1); transition: all 0.15s; }
.add-ide-row:hover { background: rgba(255,255,255,0.04); border-color: rgba(255,255,255,0.2); }
.add-ide-label { font-size: 13px; color: var(--text-secondary); }

/* ── Priority Modal ── */
.priority-stars { display: flex; gap: 8px; justify-content: center; margin: 16px 0; }
.priority-star { font-size: 32px; color: var(--text-tertiary); cursor: pointer; transition: all 0.15s; }
.priority-star:hover { color: var(--accent-2); transform: scale(1.1); }
.priority-star.active { color: var(--accent); text-shadow: 0 0 12px var(--accent); }
.priority-value { text-align: center; font-size: 14px; color: var(--text-secondary); margin-bottom: 8px; }

/* ── Window Controls ── */
.win-controls { display: flex; align-items: center; gap: 2px; margin-left: 6px; padding-left: 8px; border-left: 1px solid var(--border); }
.win-btn {
  width: 36px; height: 32px; display: flex; align-items: center; justify-content: center;
  background: none; border: none; border-radius: 6px; cursor: pointer; color: var(--text-secondary);
  transition: background 0.12s, color 0.12s;
}
.win-btn:hover { background: rgba(255,255,255,0.08); color: var(--text); }
.win-btn.win-close:hover { background: #e81123; color: #fff; }

/* ── Card IDE Button ── */
.card-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.ide-btn { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08); border-radius: 6px; cursor: pointer; padding: 4px 6px; display: flex; align-items: center; justify-content: center; transition: all 0.15s; }
.ide-btn:hover { background: rgba(240,165,0,0.15); border-color: rgba(240,165,0,0.3); }
.ide-svg { width: 22px; height: 22px; object-fit: contain; flex-shrink: 0; }

</style>
