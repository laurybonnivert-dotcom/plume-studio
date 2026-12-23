const { contextBridge, ipcRenderer, webUtils } = require('electron')
contextBridge.exposeInMainWorld('nativePDF', {
  printWord: (html) => ipcRenderer.invoke('word-print', html),
  cancel: () => ipcRenderer.invoke('cancel-video'),
  progress: (fn) => ipcRenderer.on('video-status', (_, s) => fn(s)),
  video: (files, i, v, preview) =>
    ipcRenderer.invoke(
      'video',
      files.map((f) => webUtils.getPathForFile(f)),
      i,
      v,
      preview,
    ),
  screen: () => ipcRenderer.invoke('screen'),
  scanner: () => ipcRenderer.invoke('scanner'),
})
