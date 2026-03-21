const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  scanDirectory: (dirPath) => ipcRenderer.invoke('scan-directory', dirPath),
  scanDrive: (drivePath) => ipcRenderer.invoke('scan-drive', drivePath),
  getDrives: () => ipcRenderer.invoke('get-drives'),
  getIdeSettings: () => ipcRenderer.invoke('get-ide-settings'),
  saveIdeSettings: (ides) => ipcRenderer.invoke('save-ide-settings', ides),
  openWithIde: (projectPath, idePath) => ipcRenderer.invoke('open-with-ide', projectPath, idePath),
  selectExe: () => ipcRenderer.invoke('select-exe'),
  getProjectStatus: (projectPath) => ipcRenderer.invoke('get-project-status', projectPath),
  getAllProjects: () => ipcRenderer.invoke('get-all-projects'),
  saveProjects: (projects) => ipcRenderer.invoke('save-projects', projects),
  openProject: (projectPath) => ipcRenderer.invoke('open-project', projectPath),
  openInExplorer: (projectPath) => ipcRenderer.invoke('open-in-explorer', projectPath),
  openInTerminal: (projectPath) => ipcRenderer.invoke('open-in-terminal', projectPath),
  runCustomCommand: (projectPath, command) => ipcRenderer.invoke('run-custom-command', projectPath, command),
  refreshAllStatus: (projects) => ipcRenderer.invoke('refresh-all-status', projects),
});
