const i18n = {
  zh: {
    title: 'Thorp',
    addDirectory: '添加目录',
    addProject: '项目',
    refreshAll: '刷新全部',
    noProjects: '暂无项目',
    noProjectsHint: '点击右上角「添加目录」开始扫描你的 Git 仓库',
    scanning: '正在扫描目录...',
    added: '已添加 {count} 个项目',
    openIDE: '用编辑器打开',
    openExplorer: '在文件夹显示',
    openTerminal: '在终端打开',
    editCommands: '编辑命令',
    remove: '移除',
    cmdName: '名称',
    cmdValue: '命令',
    addCmd: '添加',
    cancel: '取消',
    save: '保存',
    dirty: '未提交',
    langLabel: '中',
  },
  en: {
    title: 'Thorp',
    addDirectory: 'Add Directory',
    addProject: 'Project',
    refreshAll: 'Refresh All',
    noProjects: 'No projects',
    noProjectsHint: 'Click "Add Directory" to scan for Git repos',
    scanning: 'Scanning directory...',
    added: 'Added {count} projects',
    openIDE: 'Open in Editor',
    openExplorer: 'Show in Folder',
    openTerminal: 'Open in Terminal',
    editCommands: 'Edit Commands',
    remove: 'Remove',
    cmdName: 'Name',
    cmdValue: 'Command',
    addCmd: 'Add',
    cancel: 'Cancel',
    save: 'Save',
    dirty: 'Uncommitted',
    langLabel: 'EN',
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

function getProjectName(projectPath) {
  return projectPath.split(/[/\\]/).pop();
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function loadProjects() {
  projects = await window.electronAPI.getAllProjects();
  await refreshAllStatus();
  renderProjects();
}

async function saveProjects() {
  await window.electronAPI.saveProjects(projects);
}

async function refreshAllStatus() {
  projects = await window.electronAPI.refreshAllStatus(projects);
  await saveProjects();
}

async function refreshAllProjects() {
  const btn = document.getElementById('refreshBtn');
  btn.disabled = true;
  showToast(t('scanning'));
  await refreshAllStatus();
  renderProjects();
  btn.disabled = false;
}

async function addDirectory() {
  const dirPath = await window.electronAPI.selectDirectory();
  if (!dirPath) return;

  showToast(t('scanning'));
  const discoveredRepos = await window.electronAPI.scanDirectory(dirPath);
  let addedCount = 0;

  for (const repoPath of discoveredRepos) {
    if (!projects.some((p) => p.path === repoPath)) {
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
  if (addedCount > 0) showToast(t('added', { count: addedCount }));
}

async function addSingleProject() {
  const dirPath = await window.electronAPI.selectDirectory();
  if (!dirPath) return;
  if (projects.some((p) => p.path === dirPath)) return;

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
    <div class="ctx-item" data-action="open-ide"><span class="ctx-icon">&#8599;</span>${t('openIDE')}</div>
    <div class="ctx-item" data-action="open-explorer"><span class="ctx-icon">&#128193;</span>${t('openExplorer')}</div>
    <div class="ctx-item" data-action="open-terminal"><span class="ctx-icon">&#9654;</span>${t('openTerminal')}</div>
    <div class="ctx-divider"></div>
    <div class="ctx-item" data-action="edit-commands"><span class="ctx-icon">&#9881;</span>${t('editCommands')}</div>
    <div class="ctx-divider"></div>
    <div class="ctx-item danger" data-action="remove"><span class="ctx-icon">&#10005;</span>${t('remove')}</div>
  `;

  menu.querySelectorAll('.ctx-item').forEach((item) => {
    item.addEventListener('click', () => {
      const action = item.dataset.action;
      closeContextMenu();
      switch (action) {
        case 'open-ide': window.electronAPI.openProject(project.path); break;
        case 'open-explorer': window.electronAPI.openInExplorer(project.path); break;
        case 'open-terminal': window.electronAPI.openInTerminal(project.path); break;
        case 'edit-commands': showCommandEditor(project); break;
        case 'remove': removeProject(project.id); break;
      }
    });
  });

  document.body.appendChild(menu);
  const rect = menu.getBoundingClientRect();
  if (rect.right > window.innerWidth) menu.style.left = `${window.innerWidth - rect.width - 8}px`;
  if (rect.bottom > window.innerHeight) menu.style.top = `${window.innerHeight - rect.height - 8}px`;
}

function closeContextMenu() {
  document.querySelector('.context-menu')?.remove();
}

function removeProject(id) {
  projects = projects.filter((p) => p.id !== id);
  renderProjects();
  saveProjects();
}

let currentEditorProject = null;
let _handleDelete = null;
let _handleAdd = null;
let _handleSave = null;

function showCommandEditor(project) {
  currentEditorProject = project;
  const modal = document.getElementById('commandModal');
  const list = document.getElementById('commandList');

  list.innerHTML = '';
  (project.commands || []).forEach((cmd) => {
    appendCmdRow(list, cmd.name, cmd.value);
  });

  if (_handleDelete) {
    list.removeEventListener('click', _handleDelete);
    document.getElementById('addCommandBtn').removeEventListener('click', _handleAdd);
    document.getElementById('cancelCommandBtn').removeEventListener('click', _handleSave);
    document.getElementById('saveCommandBtn').removeEventListener('click', _handleSave);
  }

  _handleDelete = (e) => {
    if (e.target.classList.contains('cmd-remove')) {
      e.target.closest('.cmd-row').remove();
    }
  };

  _handleAdd = () => appendCmdRow(list, '', '');

  _handleSave = () => {
    const newCmds = [];
    list.querySelectorAll('.cmd-row').forEach((row) => {
      const name = row.querySelector('.cmd-name').value.trim();
      const value = row.querySelector('.cmd-value').value.trim();
      if (name && value) newCmds.push({ name, value });
    });
    currentEditorProject.commands = newCmds;
    saveProjects();
    renderProjects();
    closeModal();
  };

  list.addEventListener('click', _handleDelete);
  document.getElementById('addCommandBtn').addEventListener('click', _handleAdd);
  document.getElementById('cancelCommandBtn').addEventListener('click', closeModal);
  document.getElementById('saveCommandBtn').addEventListener('click', _handleSave);

  modal.classList.add('active');
}

function appendCmdRow(container, name, value) {
  const row = document.createElement('div');
  row.className = 'cmd-row';
  row.innerHTML = `
    <input type="text" class="cmd-name" value="${escapeHtml(name)}" placeholder="${t('cmdName')}">
    <input type="text" class="cmd-value" value="${escapeHtml(value)}" placeholder="${t('cmdValue')}">
    <button class="cmd-remove">×</button>
  `;
  container.appendChild(row);
}

function closeModal() {
  document.getElementById('commandModal').classList.remove('active');
}

function renderProjects() {
  const container = document.getElementById('projectsContainer');

  if (projects.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📂</div>
        <p>${t('noProjects')}</p>
        <p class="empty-hint">${t('noProjectsHint')}</p>
      </div>
    `;
    return;
  }

  container.innerHTML = projects.map((p) => {
    const s = p.status || {};
    const isDirty = s.isDirty;
    const branch = s.branch || '—';
    const hash = s.commitHash || '—';
    const msg = s.commitMessage || '';
    const shortMsg = msg.length > 30 ? msg.substring(0, 30) + '…' : msg;

    const cmds = (p.commands || []).slice(0, 3).map((c) =>
      `<button class="cmd-chip" data-path="${escapeHtml(p.path)}" data-cmd="${escapeHtml(c.value)}">${escapeHtml(c.name)}</button>`
    ).join('');
    const moreCount = Math.max(0, (p.commands || []).length - 3);

    return `
    <div class="project-card ${isDirty ? 'dirty' : ''}" data-id="${p.id}" tabindex="0">
      <div class="card-header">
        <div class="card-name">${escapeHtml(p.name)}</div>
        <div class="card-status-dot"></div>
      </div>
      <div class="card-path" title="${escapeHtml(p.path)}">${escapeHtml(p.path)}</div>
      <div class="card-git">
        <span class="card-branch">${escapeHtml(branch)}</span>
        <span class="card-commit">${hash}</span>
        ${shortMsg ? `<span class="card-msg">${escapeHtml(shortMsg)}</span>` : ''}
      </div>
      ${cmds ? `<div class="card-commands">${cmds}${moreCount > 0 ? `<span class="cmd-chip" style="opacity:0.4;cursor:default">+${moreCount}</span>` : ''}</div>` : ''}
    </div>`;
  }).join('');

  container.querySelectorAll('.project-card').forEach((card) => {
    const id = parseFloat(card.dataset.id);
    const project = projects.find((p) => p.id === id);

    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showContextMenu(project, e.clientX, e.clientY);
    });

    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('cmd-chip')) {
        e.stopPropagation();
        window.electronAPI.runCustomCommand(e.target.dataset.path, e.target.dataset.cmd);
        return;
      }
      window.electronAPI.openProject(project.path);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') window.electronAPI.openProject(project.path);
      if (e.key === 'Delete') removeProject(project.id);
    });
  });
}

let _toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('active');
  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => toast.classList.remove('active'), 2200);
}

function switchLang() {
  currentLang = currentLang === 'zh' ? 'en' : 'zh';
  window.electronAPI.saveSettings({ lang: currentLang });
  updateUI();
  renderProjects();
}

function updateUI() {
  document.getElementById('addDirBtn').innerHTML = `
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
    ${t('addDirectory')}`;
  document.getElementById('addProjectBtn').textContent = '+ ' + t('addProject');
  document.getElementById('langToggle').textContent = t('langLabel');
  document.getElementById('langToggle').title = currentLang === 'zh' ? 'Switch to English' : '切换到中文';
}

async function init() {
  const settings = await window.electronAPI.getSettings();
  currentLang = settings.lang || 'zh';
  updateUI();
  await loadProjects();

  document.addEventListener('click', closeContextMenu);
  document.getElementById('commandModal').addEventListener('click', (e) => {
    if (e.target.id === 'commandModal') closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeContextMenu(); closeModal(); }
  });
  document.getElementById('addDirBtn').addEventListener('click', addDirectory);
  document.getElementById('addProjectBtn').addEventListener('click', addSingleProject);
  document.getElementById('refreshBtn').addEventListener('click', refreshAllProjects);
  document.getElementById('langToggle').addEventListener('click', switchLang);
}

document.addEventListener('DOMContentLoaded', init);
