// Run only on a trusted publishing machine. The private key never enters the repository.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const {
  sign,
  generateKeyPairSync,
  createPublicKey,
  createHash,
} = require('node:crypto')
const folder = path.join(
  os.homedir(),
  'Library',
  'Application Support',
  'Plume Studio Publisher',
)
const file =
  process.env.PLUME_SIGNING_KEY_FILE || path.join(folder, 'release-key.pem')
const pub = 'app/release-key.pem'
if (process.argv.includes('--init')) {
  if (fs.existsSync(pub) || fs.existsSync(file))
    throw Error('Clé existante. Aucune modification.')
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  fs.writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'pem' }), {
    mode: 0o600,
    flag: 'wx',
  })
  fs.writeFileSync(pub, publicKey.export({ type: 'spki', format: 'pem' }), {
    flag: 'wx',
  })
  console.log('Paire de clés créée. Conservez une sauvegarde privée de ' + file)
} else {
  const pem = fs.readFileSync(file)
  if (!createPublicKey(pem).equals(createPublicKey(fs.readFileSync(pub))))
    throw Error('La clé ne correspond pas à Plume Studio.')
  const { version } = require('./app/package.json')
  if (require('./package.json').version !== version)
    throw Error('Versions incohérentes.')
  const assets = {}
  for (const name of Object.values(require('./app/updates').names)) {
    const data = fs.readFileSync(path.join('dist', name))
    assets[name] = {
      size: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
    }
  }
  const payload = Buffer.from(
    JSON.stringify({ product: 'studio.plume.desktop', version, assets }),
  )
  const envelope = {
    payload: payload.toString('base64'),
    signature: sign(null, payload, pem).toString('base64'),
  }
  fs.writeFileSync('dist/plume-update.json', JSON.stringify(envelope) + '\n')
}
