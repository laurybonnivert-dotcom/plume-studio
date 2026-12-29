import {
  PDFName,
  PDFObjectCopier,
  PDFPage,
  PDFDict,
  PDFHexString,
} from 'pdf-lib'
const key = PDFName.of

// A page copy omits document-level information. Keep the original file
// specifications and streams, including their descriptions and Unicode names.
export function preserveDocument(src, target) {
  const { copy } = PDFObjectCopier.for(src.context, target.context)
  const info = src.context.trailerInfo.Info
  if (info) target.context.trailerInfo.Info = copy(info)
  for (const name of ['Metadata', 'AF', 'Lang']) {
    const value = src.catalog.get(key(name))
    if (value) target.catalog.set(key(name), copy(value))
  }
  const files = src.catalog.lookup(key('Names'))?.get(key('EmbeddedFiles'))
  if (files)
    target.catalog.set(
      key('Names'),
      target.context.obj({ EmbeddedFiles: copy(files) }),
    )
}

// A widget is part of both a page and a document-wide field tree. Copy only
// branches used by selected pages. A second occurrence gets independent fields.
export function pageTransfer(src, target) {
  const ctx = target.context
  const { copy } = PDFObjectCopier.for(src.context, ctx)
  const sourceForm = src.catalog.AcroForm()
  const roots = new Set()
  const visitedPages = new Set()
  const shared = new Map()
  let form
  function prepareForm() {
    if (form) return
    form = target.catalog.getOrCreateAcroForm()
    for (const entry of form.Fields()?.asArray() || []) {
      const title = ctx.lookup(entry).lookup(key('T'))
      if (title?.decodeText) roots.add(title.decodeText())
    }
    if (!sourceForm) return
    for (const name of ['DA', 'Q', 'NeedAppearances']) {
      const value = sourceForm.get(key(name))
      if (value && !form.dict.has(key(name)))
        form.dict.set(key(name), copy(value))
    }
    // Merge default resources without replacing fonts already in use.
    const resources = sourceForm.lookup(key('DR'))
    if (resources instanceof PDFDict) {
      const dest = form.dict.lookup(key('DR')) || ctx.obj({})
      for (const [type, entry] of resources.entries()) {
        const group = src.context.lookup(entry)
        const existing = dest.lookup(type)
        if (!existing) dest.set(type, copy(entry))
        else if (group instanceof PDFDict && existing instanceof PDFDict) {
          for (const [name, value] of group.entries())
            if (!existing.has(name)) existing.set(name, copy(value))
        }
      }
      form.dict.set(key('DR'), dest)
    }
  }

  function branch(original, parents, depth = 0) {
    if (depth > 64) throw Error('Arborescence de formulaire incorrecte.')
    if (parents.has(original)) return parents.get(original)
    const source = original.clone()
    for (const name of ['Parent', 'Kids', 'P']) source.delete(key(name))
    const dict = copy(source)
    const ref = ctx.register(dict)
    const parent = original.lookup(key('Parent'))
    if (parent instanceof PDFDict) {
      const ancestor = branch(parent, parents, depth + 1)
      dict.set(key('Parent'), ancestor.ref)
      ancestor.dict.lookup(key('Kids')).push(ref)
    } else {
      const title = dict.lookup(key('T'))?.decodeText?.() || 'Champ'
      let name = title
      for (let suffix = 2; roots.has(name); suffix++)
        name = title + ' (' + suffix + ')'
      roots.add(name)
      dict.set(key('T'), PDFHexString.fromText(name))
      form.addField(ref)
    }
    if (depth > 0) dict.set(key('Kids'), ctx.obj([]))
    const node = { dict, ref }
    parents.set(original, node)
    return node
  }
  function isWidget(ref) {
    const annotation = src.context.lookup(ref)
    return (
      annotation instanceof PDFDict &&
      annotation.lookup(key('Subtype')) === key('Widget')
    )
  }
  function widgets(page, destination, place) {
    const parents = visitedPages.has(page.ref) ? new Map() : shared
    visitedPages.add(page.ref)
    for (const ref of page.node.Annots()?.asArray() || []) {
      if (!isWidget(ref)) continue
      prepareForm()
      const original = src.context.lookup(ref)
      const widget = branch(original, parents)
      widget.dict.set(key('P'), destination.ref)
      if (place) place(widget.dict)
      destination.node.addAnnot(widget.ref)
    }
  }
  function append(page) {
    const leaf = page.node.clone()
    const annots = page.node.Annots()
    if (annots)
      leaf.set(
        key('Annots'),
        src.context.obj(annots.asArray().filter((r) => !isWidget(r))),
      )
    const clone = copy(leaf)
    const result = target.addPage(
      PDFPage.of(clone, ctx.register(clone), target),
    )
    widgets(page, result)
  }
  return { append, widgets }
}
