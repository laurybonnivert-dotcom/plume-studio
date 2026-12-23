import { init } from '@embedpdf/pdfium'
let runtime
async function start() {
  const response = await fetch(new URL('pdfium.wasm', location.href))
  const api = await init({ wasmBinary: await response.arrayBuffer() })
  api.PDFiumExt_Init()
  return api
}
// All native handles and buffers used by one operation live in this scope.
async function useDocument(file, work) {
  const lib = await (runtime ??= start())
  const bytes = new Uint8Array(await file.arrayBuffer())
  const heap = lib.pdfium,
    { malloc, free } = heap.wasmExports
  const input = malloc(bytes.length)
  if (!input) throw Error('Mémoire insuffisante pour lire le PDF.')
  let doc
  try {
    heap.HEAPU8.set(bytes, input)
    doc = lib.FPDF_LoadMemDocument(input, bytes.length, '')
    if (!doc) throw Error('Impossible de lire les objets texte de ce PDF.')
    const withPage = (pageNo, fn) => {
      const p = lib.FPDF_LoadPage(doc, pageNo - 1)
      if (!p) throw Error('Page indisponible.')
      try {
        return fn(p)
      } finally {
        lib.FPDF_ClosePage(p)
      }
    }
    return work(lib, doc, withPage)
  } finally {
    if (doc) lib.FPDF_CloseDocument(doc)
    free(input)
  }
}
function getString(lib, obj, text) {
  const length = lib.FPDFTextObj_GetText(obj, text, 0, 0)
  if (!length || length > 131072) return ''
  const ptr = lib.pdfium.wasmExports.malloc(length)
  if (!ptr) return ''
  try {
    lib.FPDFTextObj_GetText(obj, text, ptr, length)
    return lib.pdfium.UTF16ToString(ptr, length)
  } finally {
    lib.pdfium.wasmExports.free(ptr)
  }
}
export async function blocks(file, num, vp) {
  return useDocument(file, (lib, doc, withPage) =>
    withPage(num, (page) => {
      const heap = lib.pdfium,
        text = lib.FPDFText_LoadPage(page)
      if (!text) return []
      const buffer = heap.wasmExports.malloc(1024)
      if (!buffer) {
        lib.FPDFText_ClosePage(text)
        throw Error('Mémoire insuffisante.')
      }
      const items = []
      try {
        for (
          let index = 0, count = lib.FPDFPage_CountObjects(page);
          index < count;
          index++
        ) {
          const obj = lib.FPDFPage_GetObject(page, index)
          if (
            lib.FPDFPageObj_GetType(obj) !== 1 ||
            lib.FPDFTextObj_GetTextRenderMode(obj) === 3
          )
            continue
          const value = getString(lib, obj, text)
          if (!value.trim() || /[\u0000-\u001f]/.test(value)) continue
          if (
            !lib.FPDFPageObj_GetBounds(
              obj,
              buffer,
              buffer + 4,
              buffer + 8,
              buffer + 12,
            )
          )
            continue
          const [l, b, r, t] = heap.HEAPF32.slice(buffer / 4, buffer / 4 + 4)
          const [ax, ay, bx, by] = vp.convertToViewportRectangle([l, b, r, t])
          if (!lib.FPDFPageObj_GetMatrix(obj, buffer)) continue
          const [a, c, , , tx, ty] = heap.HEAPF32.slice(
            buffer / 4,
            buffer / 4 + 6,
          )
          const [x, y] = vp.convertToViewportPoint(tx, ty)
          const [dx, dy] = vp.convertToViewportPoint(tx + a, ty + c)
          if (dx <= x || Math.abs(dy - y) > 0.025 * (dx - x)) continue
          if (!lib.FPDFTextObj_GetFontSize(obj, buffer)) continue
          const size = heap.HEAPF32[buffer / 4] * (dx - x)
          if (
            !Number.isFinite(size) ||
            size < 1 ||
            size > 400 ||
            !Math.abs(ax - bx)
          )
            continue
          const face = lib.FPDFTextObj_GetFont(obj)
          const nameLength =
            face && lib.FPDFFont_GetBaseFontName(face, buffer, 1024)
          const font =
            nameLength > 0 && nameLength <= 1024
              ? heap.UTF8ToString(buffer, 1024)
              : ''
          const color = lib.FPDFPageObj_GetFillColor(
            obj,
            buffer,
            buffer + 4,
            buffer + 8,
            buffer + 12,
          )
            ? '#' +
              Array.from(heap.HEAPU32.slice(buffer / 4, buffer / 4 + 3), (v) =>
                v.toString(16).padStart(2, '0'),
              ).join('')
            : '#202940'
          items.push({
            page: num,
            source: index,
            original: value,
            text: value,
            kind: 'text',
            x,
            y: y - size * 0.8,
            size,
            color,
            bold: /bold|black/i.test(font),
            italic: /italic|oblique/i.test(font),
            font: /courier|mono/i.test(font)
              ? 'Courier'
              : /times|serif/i.test(font)
                ? 'Times'
                : 'Helvetica',
            box: [
              Math.min(ax, bx),
              Math.min(ay, by),
              Math.abs(ax - bx),
              Math.abs(ay - by),
            ],
          })
        }
        return items
      } finally {
        heap.wasmExports.free(buffer)
        lib.FPDFText_ClosePage(text)
      }
    }),
  )
}
export async function removeOriginals(file, items) {
  const edits = items.filter((o) => Number.isInteger(o.source))
  if (!edits.length) return file
  return useDocument(file, (lib, doc, withPage) => {
    for (const num of new Set(edits.map((o) => o.page)))
      withPage(num, (page) => {
        const list = edits
          .filter((o) => o.page === num)
          .sort((a, b) => b.source - a.source)
        const text = lib.FPDFText_LoadPage(page)
        if (!text) throw Error('Texte inaccessible.')
        let objects
        try {
          objects = list.map((o) => {
            const obj = lib.FPDFPage_GetObject(page, o.source)
            if (
              !obj ||
              lib.FPDFPageObj_GetType(obj) !== 1 ||
              getString(lib, obj, text) !== o.original
            )
              throw Error('Le texte d’origine a changé. Rechargez le document.')
            return obj
          })
        } finally {
          lib.FPDFText_ClosePage(text)
        }
        for (const obj of objects) {
          if (!lib.FPDFPage_RemoveObject(page, obj))
            throw Error('Impossible de remplacer ce bloc.')
          lib.FPDFPageObj_Destroy(obj)
        }
        if (!lib.FPDFPage_GenerateContent(page))
          throw Error('Impossible de reconstruire cette page.')
      })
    const writer = lib.PDFiumExt_OpenFileWriter()
    if (!writer) throw Error('Écriture indisponible.')
    try {
      if (!lib.PDFiumExt_SaveAsCopy(doc, writer))
        throw Error('Échec de la copie.')
      const n = lib.PDFiumExt_GetFileWriterSize(writer),
        p = lib.pdfium.wasmExports.malloc(n)
      if (!p) throw Error('Mémoire insuffisante.')
      try {
        if (lib.PDFiumExt_GetFileWriterData(writer, p, n) !== n)
          throw Error('PDF incomplet.')
        return new Blob([lib.pdfium.HEAPU8.slice(p, p + n)], {
          type: 'application/pdf',
        })
      } finally {
        lib.pdfium.wasmExports.free(p)
      }
    } finally {
      lib.PDFiumExt_CloseFileWriter(writer)
    }
  })
}
