const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  scanDirectory: (dirPath) => ipcRenderer.invoke('scan-directory', dirPath),
  getProjectStatus: (projectPath) => ipcRenderer.invoke('get-project-status', projectPath),
  getAllProjects: () => ipcRenderer.invoke('get-all-projects'),
  saveProjects: (projects) => ipcRenderer.invoke('save-projects', projects),
  openProject: (projectPath) => ipcRenderer.invoke('open-project', projectPath),
  openInExplorer: (projectPath) => ipcRenderer.invoke('open-in-explorer', projectPath),
  openInTerminal: (projectPath) => ipcRenderer.invoke('open-in-terminal', projectPath),
  runCustomCommand: (projectPath, command) => ipcRenderer.invoke('run-custom-command', projectPath, command),
  refreshAllStatus: (projects) => ipcRenderer.invoke('refresh-all-status', projects),
});
