const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec, spawn } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

let mainWindow;

const DATA_DIR = path.join(app.getPath('userData'), 'data');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readProjects() {
  ensureDataDir();
  if (!fs.existsSync(PROJECTS_FILE)) {
    return [];
  }
  try {
    return JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf-8'));
  } catch {
    return [];
  }
}

function saveProjects(projects) {
  ensureDataDir();
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2), 'utf-8');
}

function readSettings() {
  ensureDataDir();
  if (!fs.existsSync(SETTINGS_FILE)) {
    return { lang: 'zh' };
  }
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
  } catch {
    return { lang: 'zh' };
  }
}

function saveSettings(settings) {
  ensureDataDir();
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
}

async function getGitStatus(projectPath) {
  try {
    const isGitRepo = fs.existsSync(path.join(projectPath, '.git'));
    if (!isGitRepo) return null;

    const cwd = projectPath;
    let branch = '';
    let commitHash = '';
    let commitMessage = '';
    let isDirty = false;

    // Get current branch
    try {
      const { stdout: branchStdout } = await execPromise('git rev-parse --abbrev-ref HEAD', { cwd, timeout: 5000 });
      branch = branchStdout.trim();
    } catch {
      branch = '(detached)';
    }

    // Get last commit
    try {
      const { stdout: logStdout } = await execPromise('git log -1 --format="%H|%s"', { cwd, timeout: 5000 });
      const parts = logStdout.trim().split('|');
      commitHash = parts[0] ? parts[0].substring(0, 7) : '';
      commitMessage = parts[1] || '';
    } catch {
      commitHash = '';
      commitMessage = '';
    }

    // Check dirty status
    try {
      const { stdout: statusStdout } = await execPromise('git status --porcelain', { cwd, timeout: 5000 });
      isDirty = statusStdout.trim().length > 0;
    } catch {
      isDirty = false;
    }

    return { branch, commitHash, commitMessage, isDirty };
  } catch (e) {
    return null;
  }
}

async function scanForGitRepos(dirPath, depth = 3, currentDepth = 0) {
  const repos = [];
  if (currentDepth > depth) return repos;

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;

      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        // Check if it's a git repo
        if (fs.existsSync(path.join(fullPath, '.git'))) {
          repos.push(fullPath);
        } else {
          // Recurse
          const subRepos = await scanForGitRepos(fullPath, depth, currentDepth + 1);
          repos.push(...subRepos);
        }
      }
    }
  } catch (e) {
    // Ignore permission errors
  }
  return repos;
}

const isDev = process.env.NODE_ENV !== 'production' && !app.isPackaged;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: false,
    icon: path.join(__dirname, 'thorp_icon_transparent.png'),
    webPreferences: {
      preload: path.join(__dirname, 'src', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers

// Window Controls
ipcMain.on('window-minimize', () => mainWindow.minimize());
ipcMain.on('window-maximize', () => {
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});
ipcMain.on('window-close', () => mainWindow.close());
ipcMain.handle('window-is-maximized', () => mainWindow.isMaximized());

ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

ipcMain.handle('get-settings', () => {
  return readSettings();
});

ipcMain.handle('save-settings', (_, settings) => {
  saveSettings(settings);
  return true;
});

ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
  });
  if (result.canceled) return null;
  return result.filePaths[0];
});

ipcMain.handle('scan-directory', async (_, dirPath) => {
  const repos = await scanForGitRepos(dirPath);
  return repos;
});

ipcMain.handle('scan-drive', async (_, drivePath) => {
  const repos = await scanForGitRepos(drivePath, 8);
  return repos;
});

ipcMain.handle('get-drives', async () => {
  if (process.platform !== 'win32') return [];
  try {
    const { stdout } = await execPromise('wmic logicaldisk get name', { timeout: 10000 });
    const drives = [];
    const lines = stdout.trim().split('\n').slice(1);
    for (const line of lines) {
      const match = line.trim().match(/^([A-Z]):$/i);
      if (match) drives.push(match[1] + ':\\');
    }
    return drives;
  } catch {
    return [];
  }
});

ipcMain.handle('get-ide-settings', () => {
  const settings = readSettings();
  return settings.ides || [];
});

ipcMain.handle('save-ide-settings', (_, ides) => {
  const settings = readSettings();
  settings.ides = ides;
  saveSettings(settings);
  return true;
});

ipcMain.handle('open-with-ide', (_, projectPath, idePath) => {
  spawn(idePath, [projectPath], { detached: true, shell: true });
});

ipcMain.handle('select-exe', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'Executables', extensions: ['exe', 'app', 'sh'] }],
  });
  if (result.canceled) return null;
  return result.filePaths[0];
});

ipcMain.handle('get-project-status', async (_, projectPath) => {
  return await getGitStatus(projectPath);
});

ipcMain.handle('get-all-projects', () => {
  return readProjects();
});

ipcMain.handle('save-projects', (_, projects) => {
  saveProjects(projects);
  return true;
});

ipcMain.handle('open-project', (_, projectPath) => {
  shell.openPath(projectPath);
});

ipcMain.handle('open-in-explorer', (_, projectPath) => {
  shell.showItemInFolder(projectPath);
});

ipcMain.handle('open-in-terminal', async (_, projectPath) => {
  if (process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', 'cmd', '/k', `cd /d "${projectPath}"`], {
      detached: true,
      shell: true,
    });
  } else if (process.platform === 'darwin') {
    spawn('open', ['-a', 'Terminal', projectPath], { detached: true });
  }
});

ipcMain.handle('run-custom-command', async (_, projectPath, command) => {
  return new Promise((resolve) => {
    const child = spawn(command, [], {
      cwd: projectPath,
      shell: true,
      detached: true,
    });
    child.unref();
    resolve(true);
  });
});

ipcMain.handle('refresh-all-status', async (_, projects) => {
  const results = await Promise.all(
    projects.map(async (p) => {
      const status = await getGitStatus(p.path);
      return { ...p, status };
    })
  );
  return results;
});
