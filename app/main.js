const {
  app,
  BrowserWindow,
  ipcMain,
  desktopCapturer,
  session,
} = require('electron')
const testing = process.argv.includes('--plume-test')
const testProfile = testing
  ? require('fs').mkdtempSync(
      require('path').join(require('os').tmpdir(), 'plume-profile-'),
    )
  : null
if (testing) app.setPath('userData', testProfile)
if (
  app.isPackaged &&
  !process.argv.includes('--plume-test') &&
  !app.requestSingleInstanceLock()
)
  app.exit(0)
app.whenReady().then(async () => {
  const test = process.argv.includes('--plume-test')
  const w = new BrowserWindow({
    width: 1250,
    height: 840,
    minWidth: 820,
    minHeight: 610,
    show: !test,
    autoHideMenuBar: true,
    webPreferences: {
      preload: __dirname + '/bridge.js',
      sandbox: true,
      backgroundThrottling: !test,
    },
  })
  require('./drafts').setup(w)
  require('./update-service')(w, test)
  app.on('second-instance', () => {
    if (!w.isDestroyed()) {
      if (w.isMinimized()) w.restore()
      w.show()
      w.focus()
    }
  })
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  session.defaultSession.setPermissionRequestHandler((wc, p, cb) =>
    cb(p === 'media'),
  )
  ipcMain.handle(
    'scanner',
    () =>
      new Promise((resolve) =>
        require('child_process').execFile(
          process.platform === 'darwin'
            ? '/usr/bin/open'
            : process.env.SystemRoot + '\\System32\\wiaacmgr.exe',
          process.platform === 'darwin' ? ['-a', 'Image Capture'] : [],
          (e) => resolve(!e),
        ),
      ),
  )
  ipcMain.handle('screen', async () => {
    w.hide()
    try {
      await new Promise((r) => setTimeout(r, 500))
      return (
        await desktopCapturer.getSources({
          types: ['screen'],
          thumbnailSize: { width: 4096, height: 4096 },
        })
      )[0].thumbnail.toPNG()
    } finally {
      w.show()
    }
  })
  if (test) w.webContents.on('console-message', (e, l, m) => console.log(m))
  await w.loadFile(__dirname + '/index.html')
  if (test) {
    try {
      if (process.env.PLUME_EXPECT_PACKAGED === '1' && !app.isPackaged)
        throw Error('Application reconnue comme développement')
      const fs = require('fs'),
        path = require('path'),
        wc = w.webContents
      fs.writeFileSync('testscreen.png', (await wc.capturePage()).toPNG())
      await wc.executeJavaScript(`(async()=>{
      document.getElementById('updates').click()
      const s=await nativePDF.update('state')
      if(!s.current||!document.querySelector('#update-panel[open]'))throw Error('Mises à jour indisponibles')
      document.getElementById('update-close').click()
      })()`)
      await wc.executeJavaScript('selftest()')
      const temp = fs.mkdtempSync(
        path.join(require('os').tmpdir(), 'plume-smoke-'),
      )
      try {
        const input = path.join(temp, 'démo.mp4')
        require('child_process').execFileSync(
          path.join(
            __dirname,
            process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
          ),
          [
            '-v',
            'error',
            '-f',
            'lavfi',
            '-i',
            'testsrc=size=320x240:rate=15',
            '-t',
            '1',
            '-pix_fmt',
            'yuv420p',
            input,
          ],
        )
        wc.debugger.attach()
        const { root } = await wc.debugger.sendCommand('DOM.getDocument')
        const { nodeId } = await wc.debugger.sendCommand('DOM.querySelector', {
          nodeId: root.nodeId,
          selector: '#pick',
        })
        await wc.debugger.sendCommand('DOM.setFileInputFiles', {
          nodeId,
          files: [input],
        })
        await wc.executeJavaScript('videoCheck()')
        fs.writeFileSync('media-screen.png', (await wc.capturePage()).toPNG())
        console.log('PASS Aperçu vidéo dans la fenêtre')
      } finally {
        fs.rmSync(temp, { recursive: true, force: true })
      }
      app.exit(0)
    } catch (e) {
      console.error(e)
      app.exit(1)
    }
  }
})
app.on('window-all-closed', () => app.quit())
ipcMain.handle('video', (e, files, ...args) =>
  require('./video')(e, files.map(require('./drafts').actual), ...args),
)
ipcMain.handle('word-print', async (_, html) => {
  const w = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  try {
    await w.loadFile(__dirname + '/print.html')
    await w.webContents.executeJavaScript(
      'document.body.innerHTML=' +
        JSON.stringify(html) +
        ';Promise.all([...document.images].map(i=>i.decode().catch(()=>null))).then(()=>true)',
    )
    return await w.webContents.printToPDF({
      preferCSSPageSize: true,
      printBackground: true,
    })
  } finally {
    w.destroy()
  }
})
ipcMain.handle('cancel-video', () => require('./video').cancel())
