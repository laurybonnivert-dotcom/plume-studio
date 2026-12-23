const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const { Readable } = require('node:stream')
const { createHash, generateKeyPairSync, sign } = require('node:crypto')
const {
  newer,
  names,
  parseManifest,
  stage,
  verifyFile,
  request,
  applyMac,
  manifest,
} = require('./app/updates')
async function test() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plume-release-'))
  try {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')
    const data = Buffer.from('test sans exécution')
    const props = {
      size: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
    }
    const create = (version) => {
      const buf = Buffer.from(
        JSON.stringify({
          version,
          product: 'studio.plume.desktop',
          assets: Object.fromEntries(
            Object.values(names).map((k) => [k, props]),
          ),
        }),
      )
      return JSON.stringify({
        payload: buf.toString('base64'),
        signature: sign(null, buf, privateKey).toString('base64'),
      })
    }
    assert(newer('1.10.0', '1.9.9'))
    assert(!newer('1.2.0', '1.2.0'))
    assert(!newer('1.1.0', '1.2.0'))
    for (const arch of Object.keys(names)) {
      const raw = create('1.3.0'),
        parse = (x) => parseManifest(x, '1.2.0', arch, publicKey)
      assert.equal(parse(create('1.2.0')), null)
      assert.equal(parse(create('1.1.0')), null)
      assert.throws(() => parse(create('1.3.0-beta.1')))
      assert.throws(() => parseManifest(raw, '1.2.0', arch))
      assert.throws(() =>
        parse(
          JSON.stringify({
            ...JSON.parse(raw),
            payload: JSON.parse(create('2.0.0')).payload,
          }),
        ),
      )
      const item = parse(raw)
      assert.equal(item.name, names[arch])
      const write = (bytes) =>
        stage(
          dir,
          raw,
          item,
          Readable.from([bytes]),
          () => {},
          new AbortController().signal,
        )
      await assert.rejects(write(Buffer.alloc(data.length)))
      await assert.rejects(write(data.subarray(1)))
      await assert.rejects(write(Buffer.concat([data, data])))
      const file = await write(data)
      await verifyFile(file, item)
      fs.writeFileSync(file, Buffer.alloc(data.length))
      await assert.rejects(verifyFile(file, item))
    }
    await assert.rejects(request('http://github.com/x'))
    await assert.rejects(request('https://example.com/'))
    console.log(
      'PASS signatures, plate-forme, versions, intégrité, téléchargements incomplets',
    )
    if (process.argv.includes('--release')) {
      const raw = fs.readFileSync('dist/plume-update.json', 'utf8')
      for (const arch of Object.keys(names)) {
        const item = parseManifest(raw, '1.1.0', arch)
        assert.equal(item.version, require('./app/package.json').version)
        await verifyFile(path.resolve('dist', item.name), item)
        if (arch === 'darwin-arm64' && process.platform === 'darwin') {
          const target = path.join(dir, 'Plume Studio.app')
          const old = process.env.PLUME_PREVIOUS_MAC
          if (old)
            fs.cpSync(old, target, { recursive: true, verbatimSymlinks: true })
          else fs.mkdirSync(target)
          const temp = path.join(dir, item.name)
          fs.copyFileSync(path.resolve('dist', item.name), temp)
          await applyMac(temp, item, target, path.resolve('swap'))
          assert.equal(
            JSON.parse(
              fs.readFileSync(
                path.join(target, 'Contents/Resources/app/package.json'),
              ),
            ).version,
            item.version,
          )
          const exec = require('node:child_process').execFileSync
          exec('/usr/bin/codesign', ['--verify', '--deep', '--strict', target])
          exec(
            path.join(target, 'Contents/MacOS/Plume Studio'),
            ['--plume-test'],
            {
              timeout: 120000,
              stdio: 'inherit',
              cwd: dir,
              env: { ...process.env, PLUME_EXPECT_PACKAGED: '1' },
            },
          )
          console.log(
            'PASS échange atomique sur copie et démarrage du nouveau paquet Mac',
          )
        }
      }
    }
    if (process.argv.includes('--online')) {
      const raw = await manifest(AbortSignal.timeout(30000))
      assert.equal(
        parseManifest(raw, require('./app/package.json').version),
        null,
      )
      for (const arch of Object.keys(names)) {
        const item = parseManifest(raw, '1.1.0', arch)
        const timeout = AbortSignal.timeout(300000)
        const file = await stage(
          dir,
          raw,
          item,
          await request(item.url, timeout),
          () => {},
          timeout,
        )
        await verifyFile(file, item)
        console.log('PASS GitHub ' + item.name + ' ' + item.version)
      }
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
