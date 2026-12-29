import {
  PDFName,
  PDFNumber,
  PDFArray,
  PDFDict,
  pushGraphicsState,
  popGraphicsState,
  concatTransformationMatrix,
  rectangle,
  clip,
  endPath,
} from 'pdf-lib'

const key = PDFName.of

// Keep the original page references, AcroForm tree, widget appearances and values.
// Transforms on page streams do not apply to annotations, which use page coordinates.
export function resizePage(page, view, format) {
  const [width, height] =
    format === 'A3'
      ? [842, 1191]
      : format === 'Lettre'
        ? [612, 792]
        : [595, 842]
  const rotated = view.angle % 180 !== 0
  const [w, h] = rotated ? [height, width] : [width, height]
  const [cw, ch] = rotated
    ? [view.height, view.width]
    : [view.width, view.height]
  const s = Math.min(w / cw, h / ch)
  const dx = (w - cw * s) / 2 - view.left * s,
    dy = (h - ch * s) / 2 - view.bottom * s
  const node = page.node,
    ctx = page.doc.context
  const contents = node.Contents()
  if (contents) {
    const streams =
      contents instanceof PDFArray
        ? contents.asArray()
        : [node.get(key('Contents'))]
    const start = ctx.contentStream([
      pushGraphicsState(),
      concatTransformationMatrix(s, 0, 0, s, dx, dy),
      rectangle(view.left, view.bottom, cw, ch),
      clip(),
      endPath(),
    ])
    const end = ctx.contentStream([popGraphicsState()])
    node.set(
      key('Contents'),
      ctx.obj([ctx.register(start), ...streams, ctx.register(end)]),
    )
  }
  const transform = (coords, relative = false) =>
    ctx.obj(
      coords.asArray().map((entry, i) => {
        const number = ctx.lookup(entry)
        if (!(number instanceof PDFNumber)) return entry
        return number.asNumber() * s + (relative ? 0 : i % 2 ? dy : dx)
      }),
    )
  const annots = node.Annots()
  for (const ref of annots?.asArray() || []) {
    const annotation = ctx.lookup(ref)
    if (!(annotation instanceof PDFDict)) continue
    for (const name of ['Rect', 'QuadPoints', 'Vertices', 'CL', 'L', 'RD']) {
      const list = annotation.lookup(key(name))
      if (list instanceof PDFArray)
        annotation.set(key(name), transform(list, name === 'RD'))
    }
    const ink = annotation.lookup(key('InkList'))
    if (ink instanceof PDFArray)
      annotation.set(
        key('InkList'),
        ctx.obj(
          ink.asArray().map((ref) => {
            const points = ctx.lookup(ref)
            return points instanceof PDFArray ? transform(points) : ref
          }),
        ),
      )
  }
  page.setMediaBox(0, 0, w, h)
  page.setCropBox(0, 0, w, h)
  node.delete(key('UserUnit'))
  for (const name of ['TrimBox', 'BleedBox', 'ArtBox']) {
    const box = node.lookup(key(name))
    if (box instanceof PDFArray) node.set(key(name), transform(box))
  }
}
