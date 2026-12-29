const path = require('path'),
  fs = require('fs'),
  { execFileSync: run } = require('child_process'),
  tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'plume-test-'))
let id
const M = require('module'),
  load = M._load
M._load = function (x, ...args) {
  return x === 'electron'
    ? {
        dialog: {
          showSaveDialog: async ({ defaultPath }) => ({
            filePath: path.join(tmp, id + defaultPath),
          }),
        },
      }
    : load.call(this, x, ...args)
}
const video = require(path.resolve(process.env.PLUME_DIR || 'app', 'video.js')),
  f = path.join(tmp, 'démo.mp4')
const ffmpeg = path.resolve(
  process.env.PLUME_DIR || 'app',
  process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
)
run(ffmpeg, [
  '-v',
  'error',
  '-f',
  'lavfi',
  '-i',
  'testsrc=size=320x240:rate=15',
  '-f',
  'lavfi',
  '-i',
  'sine',
  '-t',
  '1',
  '-pix_fmt',
  'yuv420p',
  f,
])
const silent = path.join(tmp, 'portrait.mp4')
run(ffmpeg, [
  '-v',
  'error',
  '-f',
  'lavfi',
  '-i',
  'color=blue:size=180x320:rate=24',
  '-t',
  '1',
  silent,
])
;(async () => {
  for (const opts of [
    ['0', '1'],
    [],
    ['80', '80'],
    ['90'],
    ['2'],
    [],
    ['MP4'],
    ['Forte'],
    ['480'],
    ['MP3'],
    [],
    ['0'],
    ['0', '1'],
    [],
  ]) {
    id = (id ?? -1) + 1
    try {
      const out = await video(null, [f, silent], id, opts)
      const result = out.slice('Enregistré dans '.length)
      if (!fs.statSync(result).size) throw Error('Fichier vide')
      run(ffmpeg, ['-v', 'error', '-xerror', '-i', result, '-f', 'null', '-'])
      if (id === 1)
        run(ffmpeg, [
          '-v',
          'error',
          '-ss',
          '1.4',
          '-i',
          result,
          '-frames:v',
          '1',
          '-abort_on',
          'empty_output',
          '-f',
          'null',
          '-',
        ])
      const sample = await video(null, [f, silent], id, opts, true)
      if (!sample.data.length) throw Error('Aperçu vide')
      console.log(out)
    } catch (e) {
      console.error('FAIL', id, e)
      process.exitCode = 1
    }
  }
  try {
    const assert = require('node:assert/strict')
    id = 2
    for (const preview of [true, false]) {
      const output = await video(null, [silent], id, ['1', '1'], preview)
      const data = preview
        ? output.data
        : fs.readFileSync(output.slice('Enregistré dans '.length))
      const pixels = run(
        ffmpeg,
        [
          '-v',
          'error',
          '-i',
          'pipe:0',
          '-frames:v',
          '1',
          '-pix_fmt',
          'rgb24',
          '-f',
          'rawvideo',
          '-',
        ],
        { input: data },
      )
      assert.equal(pixels.length, 2 * 2 * 3)
    }
    console.log('PASS recadrage vidéo à 1 % en aperçu et export')
    id = 0
    const existing = path.join(tmp, '0Plume.mp4')
    const before = fs.readFileSync(existing)
    for (const preview of [true, false]) {
      await assert.rejects(
        video(null, [f], 0, ['9', '1'], preview),
        /position de départ/,
      )
      await assert.rejects(
        video(null, [silent], 9, ['MP3'], preview),
        /piste audio/,
      )
    }
    assert.deepEqual(fs.readFileSync(existing), before)
    assert.ok(
      (await video(null, [silent], 0, ['0,2', '0,4'], true)).data.length,
    )
    assert.equal(
      fs.readdirSync(tmp).some((s) => s.startsWith('.plume-')),
      false,
    )
    console.log(
      'PASS vidéo hors durée, fichier préservé, virgule décimale et absence de son',
    )
  } finally {
    fs.rmSync(tmp, { recursive: true })
  }
})()
