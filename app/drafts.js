const fs = require('node:fs'),
  path = require('node:path')
const { pathToFileURL } = require('node:url')
const { randomUUID } = require('node:crypto')
const { ipcMain, app } = require('electron')
const refs = new Map()
function actual(item) {
  if (typeof item === 'string') return item
  const file = refs.get(item?.ref)
  if (!file) throw Error('Fichier à rouvrir')
  return file
}
function setup(w) {
  const root = path.join(app.getPath('userData'), 'drafts-v1')
  const valid = (k) => /^[012]-\d{1,2}$/.test(k)
  const target = (k) => path.join(root, k + '.json')
  const trusted = (e) =>
    e.sender === w.webContents && e.senderFrame === w.webContents.mainFrame
  ipcMain.on('draft:write', (e, key, data, sources) => {
    if (!trusted(e) || !valid(key)) {
      e.returnValue = false
      return
    }
    try {
      if (data === null) {
        fs.rmSync(target(key), { force: true })
        e.returnValue = true
        return
      }
      const items = sources.map((s) => ({
        path: actual(s.file),
        name: s.name,
        size: s.size,
        time: s.time,
      }))
      if (items.some((i) => !i.path || !path.isAbsolute(i.path))) {
        e.returnValue = false
        return
      }
      const text = JSON.stringify({ ...data, items })
      if (text.length > 4000000) {
        e.returnValue = false
        return
      }
      fs.mkdirSync(root, { recursive: true, mode: 0o700 })
      const tmp = target(key) + '.tmp'
      fs.writeFileSync(tmp, text, { mode: 0o600 })
      fs.renameSync(tmp, target(key))
      e.returnValue = true
    } catch {
      e.returnValue = false
    }
  })
  ipcMain.on('draft:list', (e) => {
    const list = []
    if (trusted(e) && fs.existsSync(root))
      for (const f of fs.readdirSync(root)) {
        const key = f.replace(/\.json$/, '')
        if (!valid(key)) continue
        try {
          const data = JSON.parse(fs.readFileSync(target(key), 'utf8'))
          list.push({ key, time: data.time, count: data.items.length })
        } catch {}
      }
    e.returnValue = list
  })
  ipcMain.handle('draft:read', async (e, key) => {
    if (!trusted(e) || !valid(key)) throw Error('Brouillon invalide')
    const d = JSON.parse(await fs.promises.readFile(target(key), 'utf8'))
    const items = []
    for (const item of d.items) {
      const st = await fs.promises.stat(item.path).catch(() => null)
      if (
        !st?.isFile() ||
        st.size !== item.size ||
        Math.abs(st.mtimeMs - item.time) > 2
      )
        return null
      const ref = randomUUID()
      refs.set(ref, item.path)
      items.push({
        name: item.name,
        size: item.size,
        time: item.time,
        ref,
        url: pathToFileURL(item.path).href,
      })
    }
    return { ...d, items }
  })
}
module.exports = { setup, actual }
