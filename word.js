import { convertToHtml } from 'mammoth/mammoth.browser'
import { Document, Paragraph, TextRun, Packer } from 'docx'

export async function wordToPdf(file) {
  const { value } = await convertToHtml(
    { arrayBuffer: await file.arrayBuffer() },
    { externalFileAccess: false },
  )
  const content = document.createElement('template')
  content.innerHTML = value
  for (const elem of content.content.querySelectorAll('*')) {
    const src = elem.getAttribute('src')
    if (
      !/^(H[1-6]|P|SPAN|B|STRONG|EM|I|SUP|SUB|U|S|UL|OL|LI|TABLE|THEAD|TBODY|TR|TD|TH|BR|IMG|BLOCKQUOTE|PRE|HR)$/.test(
        elem.tagName,
      )
    ) {
      elem.replaceWith(...elem.childNodes)
      continue
    }
    for (const attr of [...elem.attributes]) elem.removeAttribute(attr.name)
    if (elem.tagName === 'IMG') {
      if (/^data:image\/(png|jpeg|gif|webp);base64,/i.test(src)) elem.src = src
      else elem.remove()
    }
  }
  return nativePDF.printWord(content.innerHTML)
}
export async function wordPage(page) {
  const { items, styles } = await page.getTextContent()
  const lines = []
  let last = null
  for (const item of items) {
    if (!item.str) continue
    const [a, b, , , x, y] = item.transform
    const size = Math.max(6, Math.min(96, Math.hypot(a, b) || 11))
    if (
      !last ||
      last.end ||
      Math.abs(last.y - y) > size * 0.55 ||
      x < last.x - size
    ) {
      last = { x, y, runs: [], right: x }
      lines.push(last)
    }
    const family = styles[item.fontName]?.fontFamily || ''
    const gap = x - last.right
    const str =
      (gap > size * 2 ? '\t' : gap > size * 0.15 ? ' ' : '') + item.str
    last.runs.push(
      new TextRun({
        text: str,
        size: Math.round(size * 2),
        bold: size >= 16 || /bold/i.test(family),
        italics: /italic/i.test(family),
      }),
    )
    last.right = x + item.width
    last.end = item.hasEOL
  }
  return lines.map(
    (l) =>
      new Paragraph({
        children: l.runs,
        spacing: { after: 35, line: 245 },
        indent: {
          left: Math.min(5400, Math.max(0, Math.round((l.x - 54) * 20))),
        },
      }),
  )
}
export async function writeWord(pages) {
  if (!pages.some((lines) => lines.length))
    throw Error('Aucun texte détecté. Essayez l’outil OCR.')
  return Packer.toBlob(
    new Document({
      sections: pages.map((lines) => ({
        properties: {
          page: { margin: { top: 850, bottom: 850, left: 850, right: 850 } },
        },
        children: lines.length ? lines : [new Paragraph('')],
      })),
    }),
  )
}
