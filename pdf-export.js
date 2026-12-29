import { PDFDocument, rgb, degrees, LineCapStyle } from 'pdf-lib'
import { removeOriginals } from './pdf-text'
// Standard PDF fonts have no narrow no-break space. Measure and draw
// the same substitute in the workbench and the exported document.
export const standardText = (text) =>
  text.normalize('NFC').replace(/[\u2007\u2009\u200a\u202f\u00a0]/g, ' ')
const color = (hex) =>
  rgb(
    ...hex
      .slice(1)
      .match(/../g)
      .map((s) => parseInt(s, 16) / 255),
  )
function fontName(o) {
  const face =
    o.font === 'Times'
      ? 'Times'
      : o.font === 'Courier'
        ? 'Courier'
        : 'Helvetica'
  const style =
    (o.bold ? 'Bold' : '') +
    (o.italic ? (face === 'Times' ? 'Italic' : 'Oblique') : '')
  return style ? face + '-' + style : face === 'Times' ? 'Times-Roman' : face
}
async function flatten(file, redactions, read, render, tick) {
  const doc = await read(file)
  try {
    const clean = await PDFDocument.create()
    for (let n = 1; n <= doc.numPages; n++) {
      await tick(n - 1, doc.numPages, 'Masquage')
      const page = await doc.getPage(n),
        vp = page.getViewport({ scale: 1 })
      const scale = Math.min(2.5, 6000 / Math.max(vp.width, vp.height))
      const c = await render(doc, n, scale),
        ctx = c.getContext('2d')
      ctx.fillStyle = '#000'
      for (const o of redactions.filter((x) => x.page === n)) {
        ctx.fillRect(
          Math.floor(o.x * scale),
          Math.floor(o.y * scale),
          Math.ceil(o.w * scale) + 1,
          Math.ceil(o.h * scale) + 1,
        )
      }
      const bytes = await new Promise((ok, no) =>
        c.toBlob(
          (blob) => (blob ? ok(blob) : no(Error('Page trop grande.'))),
          'image/png',
        ),
      )
      const img = await clean.embedPng(await bytes.arrayBuffer())
      clean
        .addPage([vp.width, vp.height])
        .drawImage(img, { width: vp.width, height: vp.height })
      c.width = 0
      page.cleanup()
    }
    return [await clean.save(), 'Masqué.pdf']
  } finally {
    await doc.loadingTask?.destroy()
  }
}
export async function exportPDF(file, objects, { read, render, tick }) {
  const redactions = objects.filter((o) => o.kind === 'mask')
  const base = await removeOriginals(file, objects)
  const doc = await read(base)
  let out
  try {
    out = await PDFDocument.load(await base.arrayBuffer(), {
      updateMetadata: false,
    })
    const fonts = new Map()
    const numbers = [...new Set(objects.map((o) => o.page))]
    for (const [index, n] of numbers.entries()) {
      await tick(index, numbers.length)
      const vp = (await doc.getPage(n)).getViewport({ scale: 1 })
      const unit = vp.userUnit || 1,
        angle = degrees(vp.rotation),
        page = out.getPage(n - 1)
      const point = (x, y) => {
        const [a, b] = vp.convertToPdfPoint(x, y)
        return { x: a, y: b }
      }
      for (const o of objects.filter((o) => o.page === n)) {
        if (o.kind === 'mask') continue
        const ink = color(o.color || '#101725')
        const frame = {
          ...point(o.x, o.y + o.h),
          width: o.w / unit,
          height: o.h / unit,
          rotate: angle,
        }
        if (o.kind === 'text') {
          const name = fontName(o)
          if (!fonts.has(name)) fonts.set(name, await out.embedFont(name))
          const font = fonts.get(name)
          for (const [line, str] of standardText(o.text)
            .split('\n')
            .entries()) {
            try {
              font.encodeText(str)
            } catch {
              throw Error(
                'Caractère non pris en charge dans « ' +
                  str.slice(0, 40) +
                  ' ». Utilisez une police ou un texte latin.',
              )
            }
            page.drawText(str, {
              ...point(o.x, o.y + o.size * (0.8 + line * 1.22)),
              size: o.size / unit,
              font,
              rotate: angle,
              color: ink,
            })
          }
        } else if (o.kind === 'image' || o.kind === 'signature') {
          const img = await out.embedPng(o.src)
          page.drawImage(img, frame)
        } else if (o.kind === 'field' || o.kind === 'check') {
          const form = out.getForm(),
            name = o.text.trim()
          if (!name || form.getFieldMaybe(name))
            throw Error(
              'Chaque champ doit avoir un nom unique. Vérifiez « ' +
                name +
                ' ».',
            )
          const f =
            o.kind === 'field'
              ? form.createTextField(name)
              : form.createCheckBox(name)
          f.addToPage(page, { ...frame, borderColor: ink, borderWidth: 1 })
        } else if (o.kind === 'highlight')
          page.drawRectangle({ ...frame, color: ink, opacity: 0.38 })
        else if (o.kind === 'rect')
          page.drawRectangle({
            ...frame,
            borderColor: ink,
            borderWidth: o.weight / unit,
          })
        else if (o.kind === 'pen' || o.kind === 'arrow') {
          const line = (a, b) =>
            page.drawLine({
              start: point(...a),
              end: point(...b),
              thickness: o.weight / unit,
              color: ink,
              lineCap: LineCapStyle.Round,
            })
          const pts = strokePoints(o)
          for (let j = 1; j < pts.length; j++) line(pts[j - 1], pts[j])
        }
      }
    }
  } finally {
    await doc.loadingTask?.destroy()
  }
  const bytes = await out.save({ updateFieldAppearances: false })
  if (redactions.length)
    return flatten(new Blob([bytes]), redactions, read, render, tick)
  return [bytes, 'Édition.pdf']
}
export function strokePoints(o) {
  const pts = o.points.map(([x, y]) => [o.x + x * o.w, o.y + y * o.h])
  if (o.kind === 'arrow') {
    const [[x0, y0], [x, y]] = pts,
      a = Math.atan2(y - y0, x - x0)
    for (const r of [a - 0.45, a + 0.45])
      pts.push(
        [x - Math.cos(r) * o.weight * 5, y - Math.sin(r) * o.weight * 5],
        [x, y],
      )
  }
  return pts
}
