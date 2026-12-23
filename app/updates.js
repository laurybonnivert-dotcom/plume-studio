const fs = require('node:fs'),
  path = require('node:path')
const { createHash, verify } = require('node:crypto')
const { pipeline } = require('node:stream/promises')
const { Transform } = require('node:stream')
const { spawn, execFile } = require('node:child_process')
const run = require('node:util').promisify(execFile)
const base = 'https://github.com/laurybonnivert-dotcom/plume-studio/releases'
const names = {
  'darwin-arm64': 'Plume-Studio-Mac-arm64.pkg',
  'win32-x64': 'Plume-Studio-Windows-x64.exe',
}
const publicKey = fs.readFileSync(path.join(__dirname, 'release-key.pem'))
const platform = process.platform + '-' + process.arch
const invalid = () =>
  new Error('Mise à jour non authentifiée. Aucune installation.')
function versionParts(v) {
  if (
    typeof v !== 'string' ||
    !/^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/.test(v)
  )
    throw invalid()
  return v.split('.').map(Number)
}
function newer(target, current) {
  const a = versionParts(target),
    b = versionParts(current)
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]
  return false
}
function parseManifest(raw, current, arch = platform, key = publicKey) {
  if (raw.length > 16384) throw invalid()
  const { payload, signature } = JSON.parse(raw)
  const bytes = Buffer.from(payload, 'base64')
  if (!verify(null, bytes, key, Buffer.from(signature, 'base64')))
    throw invalid()
  const { version, product, assets } = JSON.parse(bytes)
  if (product !== 'studio.plume.desktop') throw invalid()
  if (!newer(version, current)) return null
  const name = names[arch],
    item = assets?.[name]
  if (
    !name ||
    !Number.isSafeInteger(item?.size) ||
    item.size <= 0 ||
    item.size > 1024 ** 3 ||
    !/^[a-f0-9]{64}$/.test(item.sha256)
  )
    throw invalid()
  return {
    version,
    name,
    size: item.size,
    sha256: item.sha256,
    url: base + '/download/v' + version + '/' + name,
  }
}
async function request(url, signal) {
  for (let i = 0; i < 6; i++) {
    const u = new URL(url)
    if (
      u.protocol !== 'https:' ||
      u.port ||
      u.username ||
      u.password ||
      ![
        'github.com',
        'release-assets.githubusercontent.com',
        'objects.githubusercontent.com',
      ].includes(u.hostname)
    )
      throw invalid()
    const res = await fetch(u, {
      redirect: 'manual',
      signal,
      cache: 'no-store',
      headers: {
        'User-Agent': 'Plume-Studio-Updater',
        'Accept-Encoding': 'identity',
      },
    })
    if (res.status === 200) return res.body
    await res.body?.cancel()
    if (
      ![301, 302, 303, 307, 308].includes(res.status) ||
      !res.headers.get('location')
    )
      throw Error('GitHub indisponible (' + res.status + ').')
    url = new URL(res.headers.get('location'), u)
  }
  throw invalid()
}
async function manifest(signal) {
  const chunks = []
  let n = 0
  for await (const buf of await request(
    base + '/latest/download/plume-update.json',
    signal,
  )) {
    n += buf.length
    if (n > 16384) throw invalid()
    chunks.push(buf)
  }
  return Buffer.concat(chunks).toString('utf8')
}
async function verifyFile(file, item) {
  const st = await fs.promises.lstat(file)
  if (!st.isFile() || st.size !== item.size) throw invalid()
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
  if (hash.digest('hex') !== item.sha256) throw invalid()
}
async function stage(dir, raw, item, body, report, signal) {
  const tmp = await fs.promises.mkdtemp(path.join(dir, 'stage-'))
  const file = path.join(tmp, item.name)
  try {
    let n = 0,
      last = -1
    const monitor = new Transform({
      transform(chunk, _, cb) {
        n += chunk.length
        if (n > item.size) return cb(invalid())
        const percent = Math.floor((n * 100) / item.size)
        if (percent !== last) {
          last = percent
          report(percent)
        }
        cb(null, chunk)
      },
    })
    await pipeline(
      body,
      monitor,
      fs.createWriteStream(file, { flags: 'wx', mode: 0o600 }),
      { signal },
    )
    await verifyFile(file, item)
    await fs.promises.writeFile(path.join(tmp, 'manifest.json'), raw, {
      mode: 0o600,
    })
    const dest = path.join(dir, item.version)
    await fs.promises.rm(dest, { recursive: true, force: true })
    await fs.promises.rename(tmp, dest)
    return path.join(dest, item.name)
  } catch (e) {
    await fs.promises.rm(tmp, { recursive: true, force: true })
    throw e
  }
}
async function applyMac(file, item, bundle, helper) {
  if (
    path.basename(bundle) !== 'Plume Studio.app' ||
    (await fs.promises.lstat(bundle)).isSymbolicLink()
  )
    throw invalid()
  const folder = await fs.promises.mkdtemp(
    path.join(path.dirname(file), 'extract-'),
  )
  const dest = path.join(folder, 'expanded')
  const candidate = path.join(dest, 'Payload', 'Plume Studio.app')
  const plist = path.join(candidate, 'Contents', 'Info.plist')
  try {
    await run('/usr/sbin/pkgutil', ['--expand-full', file, dest])
    await run('/usr/bin/codesign', [
      '--verify',
      '--deep',
      '--strict',
      candidate,
    ])
    for (const [field, value] of [
      ['CFBundleIdentifier', 'studio.plume.desktop'],
      ['CFBundleShortVersionString', item.version],
    ]) {
      const { stdout } = await run('/usr/bin/plutil', [
        '-extract',
        field,
        'raw',
        '-o',
        '-',
        plist,
      ])
      if (stdout.trim() !== value) throw invalid()
    }
    await run(helper, [candidate, bundle])
  } catch (e) {
    await fs.promises
      .rm(folder, { recursive: true, force: true })
      .catch(() => {})
    throw e
  }
  // Keep the previous bundle until the updated app successfully starts.
}
async function launchWindows(file, restart) {
  const child = spawn(
    file,
    ['/S', '/PLUMEWAIT=' + process.pid, ...(restart ? ['/PLUMERESTART'] : [])],
    { detached: true, stdio: 'ignore', windowsHide: true },
  )
  await new Promise((ok, no) => {
    child.once('spawn', ok)
    child.once('error', no)
  })
  child.unref()
}
module.exports = {
  names,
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
}
