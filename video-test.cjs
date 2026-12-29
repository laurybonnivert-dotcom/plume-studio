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
    const wide = path.join(tmp, 'anamorphique.mkv')
    run(ffmpeg, [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'color=white:size=720x576:rate=24:duration=1',
      '-vf',
      'setsar=64/45',
      '-c:v',
      'libx264',
      wide,
    ])
    id = 1
    for (const preview of [true, false]) {
      const output = await video(null, [wide, silent], id, ['Paysage'], preview)
      const filename = preview
        ? path.join(tmp, 'test-preview.mp4')
        : output.slice('Enregistré dans '.length)
      if (preview) fs.writeFileSync(filename, output.data)
      const row = run(ffmpeg, [
        '-v',
        'error',
        '-i',
        filename,
        '-vf',
        'crop=1280:2:0:360',
        '-frames:v',
        '1',
        '-pix_fmt',
        'gray',
        '-f',
        'rawvideo',
        '-',
      ])
      assert.equal(row.length, 2560)
      assert.ok(
        row.every((value) => value > 240),
        'bandes inattendues sur une vidéo 16:9',
      )
    }
    console.log('PASS assemblage 16:9 à pixels non carrés, aperçu et export')
    id = 11
    const clip = path.join(tmp, 'fin.mkv')
    run(ffmpeg, [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=320x180:rate=24:duration=1',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      clip,
    ])
    const expected = (await video(null, [clip], id, ['0,95'], true)).data
    for (const preview of [true, false]) {
      for (const at of ['0,96', '0.99']) {
        const output = await video(null, [clip], id, [at], preview)
        const bytes = preview
          ? output.data
          : fs.readFileSync(output.slice('Enregistré dans '.length))
        assert.deepEqual(bytes, expected)
      }
      await assert.rejects(
        video(null, [clip], id, ['1'], preview),
        /position de départ/,
      )
    }
    console.log(
      'PASS dernière image à 0,96 et 0,99 s et refus de la fin exclue',
    )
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
