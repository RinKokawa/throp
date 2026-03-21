const i18n = {
  zh: {
    title: 'Thorp',
    subtitle: '每个项目是一座小 thorp，聚成你的领地',
    addDirectory: '添加目录',
    addProject: '添加项目',
    refreshAll: '刷新全部',
    noProjects: '暂无项目，点击「添加目录」开始扫描',
    scanDirTip: '正在扫描目录...',
    lastCommit: '最后提交',
    dirty: '有未提交更改',
    openInIDE: '用 IDE 打开',
    openInExplorer: '在文件管理器显示',
    openInTerminal: '在终端打开',
    runCommand: '运行命令',
    editCommands: '编辑命令',
    remove: '移除',
    addCommand: '添加命令',
    commandPlaceholder: '输入命令，如 npm run dev',
    cancel: '取消',
    save: '保存',
    commandName: '命令名称',
    commandValue: '命令',
    discovered: '发现 {count} 个项目',
    added: '已添加 {count} 个项目',
    settings: '设置',
    language: '语言',
  },
  en: {
    title: 'Thorp',
    subtitle: 'Every project is a small thorp, together they form your domain',
    addDirectory: 'Add Directory',
    addProject: 'Add Project',
    refreshAll: 'Refresh All',
    noProjects: 'No projects yet. Click "Add Directory" to start scanning.',
    scanDirTip: 'Scanning directory...',
    lastCommit: 'Last commit',
    dirty: 'Uncommitted changes',
    openInIDE: 'Open in IDE',
    openInExplorer: 'Show in Explorer',
    openInTerminal: 'Open in Terminal',
    runCommand: 'Run Command',
    editCommands: 'Edit Commands',
    remove: 'Remove',
    addCommand: 'Add Command',
    commandPlaceholder: 'Enter command, e.g. npm run dev',
    cancel: 'Cancel',
    save: 'Save',
    commandName: 'Command Name',
    commandValue: 'Command',
    discovered: 'Discovered {count} projects',
    added: 'Added {count} projects',
    settings: 'Settings',
    language: 'Language',
  },
};

let currentLang = 'zh';
let projects = [];

function t(key, params = {}) {
  let text = i18n[currentLang][key] || key;
  for (const [k, v] of Object.entries(params)) {
    text = text.replace(`{${k}}`, v);
  }
  return text;
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now - date;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 30) return date.toLocaleDateString();
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'just now';
}

function getProjectName(projectPath) {
  return projectPath.split(/[/\\]/).pop();
}

async function loadProjects() {
  projects = await window.electronAPI.getAllProjects();
  renderProjects();
}

async function saveProjects() {
  await window.electronAPI.saveProjects(projects);
}

async function refreshProjectStatus(project) {
  const status = await window.electronAPI.getProjectStatus(project.path);
  project.status = status;
  return project;
}

async function refreshAllProjects() {
  document.getElementById('refreshBtn').disabled = true;
  document.getElementById('refreshBtn').textContent = '...';

  projects = await window.electronAPI.refreshAllStatus(projects);
  renderProjects();
  await saveProjects();

  document.getElementById('refreshBtn').disabled = false;
  document.getElementById('refreshBtn').textContent = t('refreshAll');
}

async function addDirectory() {
  const dirPath = await window.electronAPI.selectDirectory();
  if (!dirPath) return;

  showToast(t('scanDirTip'));

  const discoveredRepos = await window.electronAPI.scanDirectory(dirPath);
  let addedCount = 0;

  for (const repoPath of discoveredRepos) {
    const exists = projects.some((p) => p.path === repoPath);
    if (!exists) {
      const status = await window.electronAPI.getProjectStatus(repoPath);
      projects.push({
        id: Date.now() + Math.random(),
        path: repoPath,
        name: getProjectName(repoPath),
        commands: [],
        addedAt: new Date().toISOString(),
        status,
      });
      addedCount++;
    }
  }

  renderProjects();
  await saveProjects();
  showToast(t('added', { count: addedCount }));
}

async function addSingleProject() {
  const dirPath = await window.electronAPI.selectDirectory();
  if (!dirPath) return;

  const exists = projects.some((p) => p.path === dirPath);
  if (exists) return;

  const status = await window.electronAPI.getProjectStatus(dirPath);
  projects.push({
    id: Date.now() + Math.random(),
    path: dirPath,
    name: getProjectName(dirPath),
    commands: [],
    addedAt: new Date().toISOString(),
    status,
  });

  renderProjects();
  await saveProjects();
}

function showContextMenu(project, x, y) {
  closeContextMenu();

  const menu = document.createElement('div');
  menu.className = 'context-menu';
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
  menu.innerHTML = `
    <div class="context-item" data-action="open-ide">${t('openInIDE')}</div>
    <div class="context-item" data-action="open-explorer">${t('openInExplorer')}</div>
    <div class="context-item" data-action="open-terminal">${t('openInTerminal')}</div>
    <div class="context-divider"></div>
    <div class="context-item" data-action="edit-commands">${t('editCommands')}</div>
    <div class="context-divider"></div>
    <div class="context-item danger" data-action="remove">${t('remove')}</div>
  `;

  menu.querySelectorAll('.context-item').forEach((item) => {
    item.addEventListener('click', () => {
      const action = item.dataset.action;
      closeContextMenu();

      switch (action) {
        case 'open-ide':
          window.electronAPI.openProject(project.path);
          break;
        case 'open-explorer':
          window.electronAPI.openInExplorer(project.path);
          break;
        case 'open-terminal':
          window.electronAPI.openInTerminal(project.path);
          break;
        case 'edit-commands':
          showCommandEditor(project);
          break;
        case 'remove':
          removeProject(project.id);
          break;
      }
    });
  });

  document.body.appendChild(menu);

  // Adjust position if menu goes off screen
  const rect = menu.getBoundingClientRect();
  if (rect.right > window.innerWidth) {
    menu.style.left = `${window.innerWidth - rect.width - 10}px`;
  }
  if (rect.bottom > window.innerHeight) {
    menu.style.top = `${window.innerHeight - rect.height - 10}px`;
  }
}

function closeContextMenu() {
  const existing = document.querySelector('.context-menu');
  if (existing) existing.remove();
}

function removeProject(id) {
  projects = projects.filter((p) => p.id !== id);
  renderProjects();
  saveProjects();
}

function showCommandEditor(project) {
  const modal = document.getElementById('commandModal');
  const list = document.getElementById('commandList');
  const addBtn = document.getElementById('addCommandBtn');
  const cancelBtn = document.getElementById('cancelCommandBtn');
  const saveBtn = document.getElementById('saveCommandBtn');

  list.innerHTML = '';
  (project.commands || []).forEach((cmd, index) => {
    const item = document.createElement('div');
    item.className = 'command-item';
    item.innerHTML = `
      <input type="text" class="cmd-name" value="${escapeHtml(cmd.name)}" placeholder="${t('commandName')}">
      <input type="text" class="cmd-value" value="${escapeHtml(cmd.value)}" placeholder="${t('commandValue')}">
      <button class="cmd-delete" data-index="${index}">×</button>
    `;
    list.appendChild(item);
  });

  const handleDelete = (e) => {
    if (e.target.classList.contains('cmd-delete')) {
      const idx = parseInt(e.target.dataset.index);
      list.children[idx]?.remove();
    }
  };

  const handleSave = () => {
    const newCommands = [];
    list.querySelectorAll('.command-item').forEach((item) => {
      const name = item.querySelector('.cmd-name').value.trim();
      const value = item.querySelector('.cmd-value').value.trim();
      if (name && value) {
        newCommands.push({ name, value });
      }
    });
    project.commands = newCommands;
    saveProjects();
    renderProjects();
    cleanup();
    closeModal();
  };

  const handleAdd = () => {
    const item = document.createElement('div');
    item.className = 'command-item';
    item.innerHTML = `
      <input type="text" class="cmd-name" placeholder="${t('commandName')}">
      <input type="text" class="cmd-value" placeholder="${t('commandValue')}">
      <button class="cmd-delete" data-index="${list.children.length}">×</button>
    `;
    list.appendChild(item);
  };

  function cleanup() {
    list.removeEventListener('click', handleDelete);
    addBtn.removeEventListener('click', handleAdd);
    cancelBtn.removeEventListener('click', handleSave);
    saveBtn.removeEventListener('click', handleSave);
  }

  list.addEventListener('click', handleDelete);
  addBtn.addEventListener('click', handleAdd);
  cancelBtn.addEventListener('click', handleSave);
  saveBtn.addEventListener('click', handleSave);

  modal.classList.add('active');
  modal.dataset.projectId = project.id;
}

function closeModal() {
  const modal = document.getElementById('commandModal');
  modal.classList.remove('active');
  delete modal.dataset.projectId;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderProjects() {
  const container = document.getElementById('projectsContainer');

  if (projects.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📁</div>
        <p>${t('noProjects')}</p>
      </div>
    `;
    return;
  }

  container.innerHTML = projects
    .map((project) => {
      const status = project.status || {};
      const isDirty = status.isDirty;
      const branch = status.branch || '-';
      const commitHash = status.commitHash || '-';
      const commitMessage = status.commitMessage || '-';

      const commandsHtml =
        project.commands && project.commands.length > 0
          ? `<div class="card-commands">
        ${project.commands
          .slice(0, 2)
          .map(
            (cmd) => `<button class="cmd-btn" data-path="${escapeHtml(project.path)}" data-cmd="${escapeHtml(cmd.value)}">${escapeHtml(cmd.name)}</button>`
          )
          .join('')}
        ${project.commands.length > 2 ? `<span class="cmd-more">+${project.commands.length - 2}</span>` : ''}
      </div>`
          : '';

      return `
      <div class="project-card ${isDirty ? 'dirty' : ''}" data-id="${project.id}">
        <div class="card-header">
          <h3 class="card-title">${escapeHtml(project.name)}</h3>
          ${isDirty ? `<span class="dirty-badge">${t('dirty')}</span>` : ''}
        </div>
        <div class="card-path" title="${escapeHtml(project.path)}">${escapeHtml(project.path)}</div>
        <div class="card-git">
          <span class="branch">🌿 ${escapeHtml(branch)}</span>
          <span class="commit" title="${escapeHtml(commitMessage)}">${commitHash}</span>
        </div>
        ${commandsHtml}
      </div>
    `;
    })
    .join('');

  // Add event listeners
  container.querySelectorAll('.project-card').forEach((card) => {
    const id = parseFloat(card.dataset.id);
    const project = projects.find((p) => p.id === id);

    // Right-click context menu
    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showContextMenu(project, e.clientX, e.clientY);
    });

    // Left-click open in IDE
    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('cmd-btn')) return;
      window.electronAPI.openProject(project.path);
    });

    // Command buttons
    card.querySelectorAll('.cmd-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cmd = btn.dataset.cmd;
        const projectPath = btn.dataset.path;
        window.electronAPI.runCustomCommand(projectPath, cmd);
      });
    });
  });
}

let toastTimeout = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('active');

  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('active');
  }, 2000);
}

function switchLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  window.electronAPI.saveSettings({ lang });
  updateUIText();
  renderProjects();
}

function updateUIText() {
  document.getElementById('addDirBtn').textContent = t('addDirectory');
  document.getElementById('addProjectBtn').textContent = t('addProject');
  document.getElementById('refreshBtn').textContent = t('refreshAll');
  document.getElementById('langToggle').textContent = currentLang === 'zh' ? 'EN' : '中文';
  document.getElementById('title').textContent = t('title');
  document.getElementById('subtitle').textContent = t('subtitle');
}

async function init() {
  const settings = await window.electronAPI.getSettings();
  currentLang = settings.lang || 'zh';
  updateUIText();
  await loadProjects();

  // Close context menu on click elsewhere
  document.addEventListener('click', closeContextMenu);

  // Close modal on backdrop click
  document.getElementById('commandModal').addEventListener('click', (e) => {
    if (e.target.id === 'commandModal') closeModal();
  });

  // Escape to close modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeContextMenu();
      closeModal();
    }
  });

  // Language toggle
  document.getElementById('langToggle').addEventListener('click', () => {
    switchLanguage(currentLang === 'zh' ? 'en' : 'zh');
  });
}

document.addEventListener('DOMContentLoaded', init);
