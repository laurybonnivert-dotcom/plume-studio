const { app, ipcMain, shell, dialog } = require('electron')
const fs = require('node:fs'),
  path = require('node:path')
const {
  base,
  newer,
  parseManifest,
  verifyFile,
  manifest,
  request,
  stage,
  applyMac,
  launchWindows,
  platform,
} = require('./updates')

module.exports = function setup(w, test) {
  const current = require('./package.json').version
  const dir = path.join(app.getPath('userData'), 'plume-releases')
  const optOut = path.join(dir, 'manual')
  const enabled = app.isPackaged && !test
  let auto = !fs.existsSync(optOut),
    pending = null,
    checking = false,
    aborted = null,
    restart = false,
    quitting = false
  let state = {
    current,
    auto,
    phase: 'idle',
    text: auto
      ? 'Vérification au démarrage puis toutes les 6 heures.'
      : 'Vérification automatique désactivée.',
  }
  function report(phase, text) {
    state = { current, auto, phase, text }
    if (!w.isDestroyed()) w.webContents.send('updates:changed', state)
  }
  function ready() {
    report(
      'ready',
      'Version ' +
        pending.item.version +
        ' prête. ' +
        (auto
          ? 'Installation à la fermeture.'
          : 'Choisissez quand l’installer.'),
    )
  }
  function cached(version) {
    const folder = path.join(dir, version)
    const raw = fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8')
    const item = parseManifest(raw, current)
    if (!item || item.version !== version) throw Error()
    return { item, file: path.join(folder, item.name) }
  }
  async function check() {
    if (!enabled || checking || quitting) return
    checking = true
    const controller = new AbortController()
    aborted = controller
    const signal = controller.signal
    try {
      await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 })
      report('checking', 'Recherche d’une version stable sur GitHub…')
      const raw = await manifest(
        AbortSignal.any([signal, AbortSignal.timeout(25000)]),
      )
      const item = parseManifest(raw, current)
      if (!item) {
        pending = null
        report('current', 'La version ' + current + ' est à jour.')
        return
      }
      if (signal.aborted) return
      try {
        const prev = cached(item.version)
        if (prev.item.sha256 === item.sha256) {
          await verifyFile(prev.file, item)
          pending = prev
          ready()
          return
        }
      } catch {}
      pending = null
      const deadline = AbortSignal.any([
        signal,
        AbortSignal.timeout(30 * 60 * 1000),
      ])
      const body = await request(item.url, deadline)
      const file = await stage(
        dir,
        raw,
        item,
        body,
        (percent) =>
          report(
            'download',
            'Version ' + item.version + ' · ' + percent + ' %',
          ),
        deadline,
      )
      pending = { file, item }
      ready()
    } catch (e) {
      if (pending) {
        ready()
        return
      }
      if (signal.aborted) {
        report('idle', 'Recherche interrompue.')
        return
      }
      report(
        'error',
        e.message.includes('authentifiée')
          ? e.message
          : 'Mise à jour indisponible. Réessayez plus tard. Vos outils restent utilisables hors ligne.',
      )
    } finally {
      checking = false
      aborted = null
    }
  }
  ipcMain.handle('updates:command', async (event, command) => {
    if (
      event.sender !== w.webContents ||
      event.senderFrame !== w.webContents.mainFrame
    )
      throw Error('Fenêtre inconnue')
    if (command === 'state' || !enabled || quitting) return state
    if (command === 'manual' || command === 'auto') {
      try {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
        if (command === 'manual') {
          fs.writeFileSync(optOut, 'manual')
          auto = false
          aborted?.abort()
        } else {
          fs.rmSync(optOut, { force: true })
          auto = true
        }
        if (pending) ready()
        else if (auto) {
          report('checking', 'Vérification en cours…')
          void check()
        } else report('idle', 'Recherche automatique désactivée.')
      } catch {
        report('error', 'Impossible de conserver ce réglage.')
      }
    }
    if (command === 'check') void check()
    if (command === 'releases') await shell.openExternal(base + '/latest')
    if (command === 'restart' && pending && !checking) {
      const { response } = await dialog.showMessageBox(w, {
        type: 'question',
        title: 'Mise à jour de Plume Studio',
        message:
          'Installer la version ' + pending.item.version + ' et redémarrer ?',
        detail: 'Enregistrez vos résultats avant de continuer.',
        buttons: ['Annuler', 'Installer et redémarrer'],
        defaultId: 0,
        cancelId: 0,
      })
      if (response === 1) {
        restart = true
        app.quit()
      }
    }
    return state
  })
  if (!enabled) return
  try {
    for (const name of fs.readdirSync(dir)) {
      if (!/^\d+\.\d+\.\d+$/.test(name)) continue
      if (!newer(name, current)) {
        fs.promises
          .rm(path.join(dir, name), { recursive: true, force: true })
          .catch(() => {})
      }
    }
  } catch {}
  const start = () => {
    if (auto && !checking && !quitting) void check()
  }
  setTimeout(start, 5000).unref()
  setInterval(start, 21600000).unref()
  app.on('will-quit', (e) => {
    if (quitting) return
    aborted?.abort()
    if (!pending || (!auto && !restart)) return
    e.preventDefault()
    quitting = true
    const install = async () => {
      const { file, item } = cached(pending.item.version)
      await verifyFile(file, item)
      if (platform === 'win32-x64') await launchWindows(file, restart)
      else if (platform === 'darwin-arm64') {
        try {
          await applyMac(
            file,
            item,
            path.resolve(process.execPath, '../../..'),
            path.join(path.dirname(process.execPath), 'PlumeUpdate'),
          )
          if (restart) app.relaunch()
        } catch {
          const { response } = await dialog.showMessageBox({
            type: 'info',
            message: 'macOS nécessite une installation manuelle.',
            detail:
              'Ouvrir le paquet vérifié de Plume Studio ' +
              item.version +
              ' dans le programme d’installation de macOS ?',
            buttons: ['Plus tard', 'Ouvrir le paquet'],
            cancelId: 0,
          })
          if (response === 1) {
            await verifyFile(file, item)
            const error = await shell.openPath(file)
            if (error) throw Error(error)
          }
        }
      }
    }
    install()
      .catch(() =>
        dialog.showErrorBox(
          'Plume Studio',
          'Mise à jour interrompue. Relancez la vérification depuis Plume Studio.',
        ),
      )
      .finally(() => app.quit())
  })
}
