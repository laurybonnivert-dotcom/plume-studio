const { contextBridge, ipcRenderer, webUtils } = require('electron')
contextBridge.exposeInMainWorld('nativePDF', {
  draftList: () => ipcRenderer.sendSync('draft:list'),
  readDraft: (key) => ipcRenderer.invoke('draft:read', key),
  writeDraft: (key, data, items) =>
    ipcRenderer.sendSync(
      'draft:write',
      key,
      data,
      items.map((x) => ({
        ...x,
        file: x.file?.ref
          ? { ref: x.file.ref }
          : webUtils.getPathForFile(x.file),
      })),
    ),
  update: (command) => ipcRenderer.invoke('updates:command', command),
  updateStatus: (fn) => {
    ipcRenderer.on('updates:changed', (_, s) => fn(s))
  },
  printWord: (html) => ipcRenderer.invoke('word-print', html),
  cancel: () => ipcRenderer.invoke('cancel-video'),
  progress: (fn) => ipcRenderer.on('video-status', (_, s) => fn(s)),
  video: (files, i, v, preview) =>
    ipcRenderer.invoke(
      'video',
      files.map((f) =>
        f.videoRef ? { ref: f.videoRef.ref } : webUtils.getPathForFile(f),
      ),
      i,
      v,
      preview,
    ),
  screen: () => ipcRenderer.invoke('screen'),
  scanner: () => ipcRenderer.invoke('scanner'),
})
