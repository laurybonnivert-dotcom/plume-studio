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
      for (const mode of ['light', 'dark']) {
        await wc.executeJavaScript(
          `(async()=>{await document.fonts.ready;const select=document.querySelector('#theme');select.value='${mode}';select.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,240))})()`,
        )
        fs.writeFileSync(
          mode === 'light' ? 'testscreen.png' : 'dark-screen.png',
          (await wc.capturePage()).toPNG(),
        )
      }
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
        const waitInPage = async (expr) =>
          wc.executeJavaScript(`(async()=>{
          for(let i=0;i<130;i++){if(${expr})return true;await new Promise(r=>setTimeout(r,90))}
          throw Error('Restauration : '+document.body.innerText.slice(-450))
        })()`)
        const run = (js) => wc.executeJavaScript(js)
        await run(
          "document.querySelector('#back').click();document.querySelector('nav button').click()",
        )
        await run(`document.querySelector('[data-tool="1-2"] + .star').click()
        document.querySelector('#theme').value='dark';document.querySelector('#theme').dispatchEvent(new Event('change'))
        document.querySelector('#q').value='redimensionner';document.querySelector('#q').dispatchEvent(new Event('input'))
        if(document.querySelectorAll('.card').length!==2)throw Error('Recherche globale')
        document.querySelector('[data-tool="1-2"]').click()`)
        const png = path.join(temp, 'image été.png')
        fs.copyFileSync('testscreen.png', png)
        const choose = async (input) => {
          const { root } = await wc.debugger.sendCommand('DOM.getDocument')
          const { nodeId } = await wc.debugger.sendCommand(
            'DOM.querySelector',
            { nodeId: root.nodeId, selector: '#pick' },
          )
          await wc.debugger.sendCommand('DOM.setFileInputFiles', {
            nodeId,
            files: [input],
          })
        }
        await choose(png)
        await run(`document.querySelector('#options input').value='444';document.querySelector('#options input').dispatchEvent(new Event('input',{bubbles:true}))
        document.querySelector('#back').click()`)
        await run(
          `document.querySelector('nav button').click();document.querySelector('[data-tool="0-0"]').click()`,
        )
        const pdfFile = path.join(temp, 'mon fichier.pdf')
        fs.writeFileSync(
          pdfFile,
          await wc.printToPDF({ pageSize: { width: 3, height: 3 } }),
        )
        await choose(pdfFile)
        await waitInPage("document.querySelector('.sheets img[src]')")
        await run(`document.querySelector('.sheets button[title^="Dupliquer"]').click()
        document.querySelector('#back').click()`)
        await wc.loadFile(__dirname + '/index.html')
        await waitInPage(
          "document.querySelector('.card .star[aria-pressed=true]')&&document.documentElement.dataset.mode==='dark'",
        )
        await run(`document.querySelector('[data-tool="1-2"]').click()`)
        await waitInPage(
          "document.querySelector('#options input')?.value==='444'&&document.querySelector('.proof img')?.naturalWidth>0",
        )
        await run("document.querySelector('#run').click()")
        await waitInPage(
          "document.querySelector('#out a')&&document.querySelectorAll('.proof img')[1]?.naturalWidth===444",
        )
        await run(
          `document.querySelector('#back').click();document.querySelector('[data-tool="0-0"]').click()`,
        )
        await waitInPage(
          "document.querySelector('#options input')?.value.startsWith('1, 1')&&document.querySelector('.sheets img[src]')",
        )
        await run(
          `document.querySelector('#back').click();document.querySelector('[data-tool="2-13"]').click()`,
        )
        await waitInPage("document.querySelector('video')?.readyState>=2")
        await run("document.querySelector('.actions button').click()")
        await waitInPage("document.querySelectorAll('video')[1]?.readyState>=2")
        fs.unlinkSync(png)
        await run(
          `document.querySelector('#back').click();document.querySelector('[data-tool="1-2"]').click()`,
        )
        await waitInPage(
          "document.querySelector('#draft-status')?.textContent.includes('indisponible')",
        )
        console.log(
          'PASS thème, favoris, recherche et restauration PDF, image, vidéo, original déplacé',
        )
        const sample = path.join(temp, 'Jardin des Dunes.pdf')
        fs.writeFileSync(sample, await run('workbenchSample()'))
        await run(`document.querySelector('#back').click()
        document.querySelector('#theme').value='light';document.querySelector('#theme').dispatchEvent(new Event('change'))
        document.querySelector('[data-tool="0-30"]').click()`)
        await choose(sample)
        await run('workbenchCheck()')
        fs.writeFileSync('pdf-screen.png', (await wc.capturePage()).toPNG())
        await run("document.querySelector('.wb [data-act=next]').onclick()")
        await waitInPage(
          "document.querySelector('.wb-page').value==='2'&&document.querySelector('#out a')",
        )
        await run("document.querySelector('#back').click()")
        await wc.loadFile(__dirname + '/index.html')
        await run(`document.querySelector('[data-tool="0-30"]').click()`)
        await waitInPage(
          "document.querySelector('.wb-paper canvas')?.style.visibility==='visible' && document.querySelector('.wb-page').value==='2'",
        )
        console.log('PASS reprise de la page 2 après rechargement du brouillon')
        await run("document.querySelector('.wb [data-act=prev]').onclick()")
        await waitInPage(
          "document.querySelector('.wb-paper canvas')?.style.visibility==='visible' && document.querySelectorAll('.wb-list button').length===5 && document.querySelector('.wb-list').textContent.includes('13 700 euros')",
        )
        await run("document.querySelector('#run').onclick()")
        await waitInPage(
          "document.querySelector('#out a')&&document.querySelector('#out canvas')",
        )
        console.log(
          'PASS reprise et export du brouillon PDF avancé après rechargement',
        )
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
        ';Promise.all([...document.images].map(i=>i.decode().catch(()=>null))).then(()=>{document.body.offsetHeight;return document.fonts.ready}).then(()=>true)',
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
