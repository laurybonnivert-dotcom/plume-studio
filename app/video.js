const { spawn } = require('child_process'),
  path = require('path'),
  fs = require('fs'),
  { dialog } = require('electron')
const binary = path.join(
  __dirname,
  process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
)
let active = null
function execute(args, send, label, probe = false) {
  return new Promise((ok, fail) => {
    const child = spawn(
      binary,
      [
        '-nostdin',
        '-hide_banner',
        '-y',
        ...(probe
          ? []
          : [
              '-v',
              'error',
              '-abort_on',
              'empty_output_stream',
              '-progress',
              'pipe:1',
              '-nostats',
            ]),
        ...args,
      ],
      { windowsHide: true },
    )
    active = child
    let err = ''
    child.stderr.on('data', (d) => (err = (err + d).slice(-16000)))
    child.stdout.on('data', (data) => {
      const time = data.toString().match(/out_time=(\d+:\d+:\d+)/)
      if (time) send(label + ' · ' + time[1])
    })
    child.on('error', fail)
    child.on('close', (code) => {
      active = null
      if (child.killed) return fail(Error('Traitement annulé.'))
      if (probe && /Stream .*Video:/.test(err)) return ok(err)
      if (
        (probe && /Stream .*Audio:/.test(err)) ||
        (/matches no streams/i.test(err) && args.includes('0:V:0'))
      )
        return fail(Error('Aucune piste vidéo disponible dans ce fichier.'))
      if (code === 0) return ok()
      if (/empty output|nothing was written/i.test(err)) {
        const error = Error(
          'Aucun résultat. Vérifiez la position de départ et la durée du clip.',
        )
        return fail(error)
      }
      if (/matches no streams/i.test(err) && args.includes('0:a:0'))
        return fail(Error('Aucune piste audio disponible dans cette vidéo.'))
      fail(Error(err.slice(-500) || 'Impossible de lire ce média.'))
    })
  })
}
module.exports = async (event, paths, id, [a, b], preview = false) => {
  const send = (message) => {
    if (event?.sender && !event.sender.isDestroyed())
      event.sender.send('video-status', message)
  }
  if (active) throw Error('Un export est déjà en cours.')
  const ext = ({ 6: a, 9: a, 11: 'png', 12: 'gif' }[id] || 'mp4').toLowerCase()
  if (
    !/^(mp4|webm|mov|mkv|mp3|wav|png|gif)$/.test(ext) ||
    !paths.length ||
    paths.some((p) => !path.isAbsolute(p))
  )
    throw Error('Fichier invalide')
  if (id === 1 && paths.length < 2)
    throw Error('Choisissez au moins deux clips.')
  const { filePath } = preview
    ? { filePath: 'preview.' + ext }
    : await dialog.showSaveDialog({
        defaultPath: 'Plume.' + ext,
        filters: [{ name: ext, extensions: [ext] }],
      })
  if (!filePath) return 'Annulé'
  if (paths.some((p) => p.toLowerCase() === filePath.toLowerCase()))
    throw Error('Choisissez un nouveau nom.')
  const num = (s, min = 0, max = 86400) => {
    s = String(s).trim().replace(',', '.')
    if (!s || !Number.isFinite(+s) || +s < min || +s > max)
      throw Error('Valeur invalide')
    return +s
  }
  const args = []
  let tmp
  try {
    if (id === 1) {
      tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'plume-'))
      const list = path.join(tmp, 'clips.txt')
      const order = []
      const shape =
        a === 'Portrait' ? '720:1280' : a === 'Carré' ? '1080:1080' : '1280:720'
      const [width, height] = shape.split(':')
      // Fit the display aspect ratio, including non-square source pixels.
      const fit = `scale='max(2,round(min(${width},${height}*dar)/2)*2)':'max(2,round(min(${height},${width}/dar)/2)*2)'`
      for (const [index, clip] of (preview
        ? paths.slice(0, 3)
        : paths
      ).entries()) {
        const label =
          'Préparation du clip ' + (index + 1) + ' / ' + paths.length
        send(label)
        const input = ['-protocol_whitelist', 'file', '-i', clip]
        const info = await execute(input, send, label, true)
        const audio = /Stream .*Audio:/.test(info)
        const name = 'part-' + index + '.mp4'
        await execute(
          [
            ...input,
            ...(audio
              ? []
              : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']),
            '-map',
            '0:V:0',
            '-map',
            audio ? '0:a:0' : '1:a:0',
            '-vf',
            fit +
              ',setsar=1,pad=' +
              shape +
              ':(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p',
            '-af',
            'aresample=48000,apad',
            '-ac',
            '2',
            '-shortest',
            ...(preview ? ['-t', '2'] : []),
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-crf',
            '19',
            '-c:a',
            'aac',
            '-video_track_timescale',
            '90000',
            path.join(tmp, name),
          ],
          send,
          label,
        )
        order.push('file ' + name)
      }
      fs.writeFileSync(list, order.join('\n'))
      args.push(
        '-f',
        'concat',
        '-safe',
        '1',
        '-protocol_whitelist',
        'file',
        '-i',
        list,
        '-c',
        'copy',
        '-movflags',
        '+faststart',
      )
    } else {
      // Keep the frame already on screen when the requested start falls
      // between two frames. The filters below discard the negative time.
      if ([0, 11, 12].includes(id))
        args.push('-noaccurate_seek', '-ss', String(num(a)))
      args.push('-protocol_whitelist', 'file', '-i', paths[0])
      if (id !== 9) args.push('-map', '0:V:0')
      if (![9, 10, 11, 12].includes(id)) args.push('-map', '0:a:0?')
      if ([0, 12].includes(id))
        args.push('-t', String(Math.min(num(b, 0.01), preview ? 6 : 86400)))
    }
    const vf = []
    if (id === 0) {
      // A finer time step lets even a very short cut retain the last frame.
      vf.push(
        "fps='if(lt(source_fps,20),30,source_fps)':start_time=0:round=up:eof_action=pass",
      )
      args.push('-af', 'atrim=start=0')
    }
    if (id === 2) {
      // Chroma subsampling needs even dimensions. Avoid rounding a small crop down to zero.
      const edge = (axis, value) =>
        'max(2,trunc(' + axis + '*' + num(value, 1, 100) + '/200)*2)'
      vf.push("crop='" + edge('iw', a) + "':'" + edge('ih', b) + "'")
    }
    if (id === 3)
      vf.push(
        a === '90'
          ? 'transpose=1'
          : a === '180'
            ? 'hflip,vflip'
            : 'transpose=2',
      )
    if (id === 4) {
      const rate = num(a, 0.5, 2)
      // Scale the output frame rate too, including the last frame's duration.
      vf.push('settb=AVTB,setpts=PTS/' + rate + ',fps=source_fps*' + rate)
      args.push('-af', 'atempo=' + rate)
    }
    if (id === 5) {
      if (preview) args.splice(args.indexOf('-i'), 0, '-t', '6')
      vf.push('reverse')
      args.push('-af', 'areverse')
    }
    if (id === 8)
      vf.push('scale=' + 2 * Math.round(num(a, 2, 8192) / 2) + ':-2')
    if (id === 9) args.push('-vn', '-map', '0:a:0')
    if (id === 10) args.push('-an')
    if (id === 11) {
      args.push('-frames:v', '1')
      vf.push(
        "fps=1:start_time=0:round=up:eof_action=pass,scale='max(1,round(ih*dar))':ih,setsar=1",
      )
    }
    if (id === 12)
      vf.push(
        "fps=12:start_time=0:round=up:eof_action=pass,scale=480:'max(1,round(480/dar))',setsar=1",
      )
    if (id === 13) vf.push('hue=s=0')
    if (![1, 9, 11, 12].includes(id)) {
      vf.push('pad=ceil(iw/2)*2:ceil(ih/2)*2')
      args.push(
        '-pix_fmt',
        'yuv420p',
        ...(ext === 'webm'
          ? ['-c:v', 'libvpx-vp9', '-c:a', 'libopus']
          : [
              '-c:v',
              'libx264',
              '-preset',
              'veryfast',
              '-crf',
              id === 7
                ? a === 'Forte'
                  ? '34'
                  : a === 'Légère'
                    ? '24'
                    : '28'
                : '20',
              '-c:a',
              'aac',
            ]),
      )
    }
    if (vf.length) args.push('-vf', vf.join(','))
    if (preview && ![0, 1, 11, 12].includes(id)) args.push('-t', '6')
    if (preview)
      tmp ??= fs.mkdtempSync(path.join(require('os').tmpdir(), 'plume-'))
    const temp = path.join(
      preview ? tmp : path.dirname(filePath),
      '.plume-' + require('crypto').randomUUID() + '.' + ext,
    )
    try {
      await execute(args.concat(temp), send, 'Export')
      if (!fs.existsSync(temp) || fs.statSync(temp).size === 0)
        throw Error('Aucun résultat. Vérifiez la position de départ.')
      if (preview) {
        if (fs.statSync(temp).size > 64000000)
          throw Error('Extrait trop volumineux.')
        return { data: fs.readFileSync(temp), ext }
      }
      fs.renameSync(temp, filePath)
    } finally {
      fs.rmSync(temp, { force: true })
    }
    return 'Enregistré dans ' + filePath
  } finally {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true })
  }
}

module.exports.cancel = () => active?.kill() || false
