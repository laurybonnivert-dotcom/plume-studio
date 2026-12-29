import {
  PDFName,
  PDFString,
  PDFStream,
  PDFObjectCopier,
  PDFPage,
  PDFDict,
  PDFArray,
  PDFNull,
  PDFHexString,
} from 'pdf-lib'
const key = PDFName.of

// A page copy omits document-level information. Keep the original file
// specifications and streams, including their descriptions and Unicode names.
function preserveDocument(src, target, copy) {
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

// Build a single name tree for all sources. Keep the original file
// specifications (including descriptions, MIME types and associated files).
export function mergedFiles(target, uniqueName) {
  const ctx = target.context,
    entries = [],
    used = new Set()
  function collect(src, copy) {
    const seen = new Set()
    function walk(node, depth = 0) {
      if (!node || seen.has(node)) return
      if (depth > 64) throw Error('Liste de pièces jointes trop imbriquée.')
      seen.add(node)
      const names = node.lookup(key('Names'))
      for (let j = 0; j < (names?.size() || 0); j += 2) {
        const spec = names.lookup(j + 1)
        const title =
          spec.lookup(key('UF'))?.decodeText() ||
          spec.lookup(key('F'))?.decodeText() ||
          names.lookup(j).decodeText()
        const label = uniqueName(title, used)
        entries.push([PDFHexString.fromText(label), copy(names.get(j + 1))])
      }
      for (const kid of node.lookup(key('Kids'))?.asArray() || [])
        walk(src.context.lookup(kid), depth + 1)
    }
    walk(src.catalog.lookup(key('Names'))?.lookup(key('EmbeddedFiles')))
    const links = src.catalog.lookup(key('AF'))
    if (links instanceof PDFArray) {
      const combined = target.catalog.lookup(key('AF')) || ctx.obj([])
      for (const spec of links.asArray()) combined.push(copy(spec))
      target.catalog.set(key('AF'), combined)
    }
  }
  function finish() {
    if (!entries.length) return
    entries.sort(([a], [b]) => (a.asString() < b.asString() ? -1 : 1))
    const tree = target.catalog.lookup(key('Names')) || ctx.obj({})
    tree.set(key('EmbeddedFiles'), ctx.obj({ Names: entries.flat() }))
    target.catalog.set(key('Names'), tree)
  }
  return { collect, finish }
}
// Resolve names before copying. A name from one input must never point to a
// different file's page after merging.
function localDestinations(src) {
  const values = new Map(),
    seen = new Set()
  const legacy = src.catalog.lookup(key('Dests'))
  if (legacy instanceof PDFDict)
    for (const [name, value] of legacy.entries())
      values.set(name.decodeText(), value)
  function walk(node, depth = 0) {
    if (!(node instanceof PDFDict) || seen.has(node) || depth > 64) return
    seen.add(node)
    const entries = node.lookup(key('Names'))
    for (let i = 0; i + 1 < (entries?.size() || 0); i += 2)
      values.set(entries.lookup(i).decodeText(), entries.get(i + 1))
    for (const child of node.lookup(key('Kids'))?.asArray() || [])
      walk(src.context.lookup(child), depth + 1)
  }
  walk(src.catalog.lookup(key('Names'))?.lookup(key('Dests')))
  return (value) => {
    let dest = src.context.lookup(value)
    if (dest?.decodeText)
      dest = src.context.lookup(values.get(dest.decodeText()))
    if (dest instanceof PDFDict) dest = dest.lookup(key('D'))
    return dest instanceof PDFArray ? dest : null
  }
}

// Rebuild sibling and parent references so discarded branches are never
// pulled into the output by a Next or Parent reference.
function outlines(src, target, navigate, copy) {
  const source = src.catalog.lookup(key('Outlines'))
  if (!source) return
  const ctx = target.context,
    seen = new Set()
  function children(original, parent, depth) {
    if (depth > 64) throw Error('Signets trop imbriqués.')
    let previous = ctx.lookup(parent).get(key('Last')),
      visible = 0
    for (
      let node = original.lookup(key('First'));
      node instanceof PDFDict && !seen.has(node);
      node = node.lookup(key('Next'))
    ) {
      seen.add(node)
      const entry = ctx.obj({ Parent: parent })
      const ref = ctx.register(entry)
      const count = children(node, ref, depth + 1)
      const kept = navigate(node, entry)
      if (!kept && !count) {
        ctx.delete(ref)
        continue
      }
      for (const field of ['Title', 'C', 'F']) {
        const value = node.get(key(field))
        if (value) entry.set(key(field), copy(value))
      }
      if (count) {
        const open = (node.lookup(key('Count'))?.asNumber() ?? 1) > 0
        entry.set(key('Count'), ctx.obj(open ? count : -count))
        if (open) visible += count
      }
      const owner = ctx.lookup(parent)
      if (previous) {
        entry.set(key('Prev'), previous)
        ctx.lookup(previous).set(key('Next'), ref)
      } else owner.set(key('First'), ref)
      owner.set(key('Last'), ref)
      previous = ref
      visible++
    }
    return visible
  }
  // Register a placeholder before linking children to their parent.
  const ref =
    target.catalog.get(key('Outlines')) ||
    ctx.register(ctx.obj({ Type: 'Outlines' }))
  const root = ctx.lookup(ref)
  const prior = root.lookup(key('Count'))?.asNumber() || 0
  const count = children(source, ref, 0)
  if (count) {
    root.set(key('Count'), ctx.obj(prior + count))
    target.catalog.set(key('Outlines'), ref)
  }
}

// A widget is part of both a page and a document-wide field tree. Copy only
// branches used by selected pages. A second occurrence gets independent fields.
export function pageTransfer(
  src,
  target,
  selection = src.getPageIndices(),
  preserve = false,
  merge,
) {
  const ctx = target.context
  const copier = PDFObjectCopier.for(src.context, ctx)
  const { copy } = copier
  // Seed the pinned pdf-lib copier before walking any objects. Even an
  // indirect reference (e.g. /P in a popup) must not import a hidden page.
  const refs = new Map()
  for (const index of selection) {
    const ref = src.getPage(index).ref
    if (!refs.has(ref)) refs.set(ref, ctx.nextRef())
  }
  for (const page of src.getPages())
    copier.traversedObjects.set(page.ref, refs.get(page.ref) ?? PDFNull)
  let resolve
  function navigate(original, out) {
    const action = original.lookup(key('A'))
    const go = action?.lookup(key('S')) === key('GoTo')
    const value = go ? action.get(key('D')) : original.get(key('Dest'))
    if (!value && !go) {
      if (action) out.set(key('A'), copy(action))
      return true
    }
    resolve ??= localDestinations(src)
    const dest = resolve(value)
    if (!dest || !refs.has(dest.get(0))) return false
    out.set(key('Dest'), copy(dest))
    return true
  }
  if (preserve) preserveDocument(src, target, copy)
  if (merge) merge.collect(src, copy)
  if (preserve || merge) {
    outlines(src, target, navigate, copy)
  }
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
      if (!isWidget(ref)) {
        const annotation = src.context.lookup(ref)
        if (place && annotation?.lookup(key('Subtype')) === key('Text')) {
          const note = annotation.clone()
          // The viewer builds a fresh popup for this note on its new sheet.
          for (const k of ['P', 'Popup', 'AP', 'IRT', 'RT']) note.delete(key(k))
          const placed = copy(note)
          placed.set(key('P'), destination.ref)
          place(placed)
          destination.node.addAnnot(ctx.register(placed))
        }
        continue
      }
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
    leaf.delete(key('Annots'))
    const clone = copy(leaf)
    const ref = visitedPages.has(page.ref) ? ctx.nextRef() : refs.get(page.ref)
    if (!ref) throw Error('Page hors sélection.')
    ctx.assign(ref, clone)
    const result = target.addPage(PDFPage.of(clone, ref, target))
    for (const item of page.node.Annots()?.asArray() || []) {
      if (isWidget(item)) continue
      const original = src.context.lookup(item)
      if (!(original instanceof PDFDict)) continue
      if (original.lookup(key('Subtype')) === key('Link')) {
        const link = ctx.obj({})
        if (!navigate(original, link)) continue
        for (const [name, value] of original.entries()) {
          if (['Dest', 'A', 'P'].includes(name.decodeText())) continue
          link.set(name, copy(value))
        }
        link.set(key('P'), ref)
        clone.addAnnot(ctx.register(link))
      } else clone.addAnnot(copy(item))
    }
    widgets(page, result)
  }
  return { append, widgets }
}

// Map into a sheet or into the visible crop of a rotated base page.
export function placeWidget(widget, view, x, y, scale, base) {
  const ctx = widget.context
  const box = widget.lookup(key('Rect'))?.asRectangle()
  if (!box) throw Error('Champ sans position dans le formulaire.')
  const [a, b, c, d, e, f] = view.matrix
  const map = (u, v) => [a * u + c * v + e, b * u + d * v + f]
  const [u, v] = map(box.x, box.y)
  const [p, q] = map(box.x + box.width, box.y + box.height)
  const left = Math.max(0, Math.min(u, p)),
    right = Math.min(view.width, Math.max(u, p))
  const bottom = Math.max(0, Math.min(v, q)),
    top = Math.min(view.height, Math.max(v, q))
  if (left >= right || bottom >= top) {
    // Do not expose a field located entirely outside the source crop.
    const flags = widget.lookup(key('F'))?.asNumber() || 0
    widget.set(key('F'), ctx.obj(flags | 2))
    return
  }
  const sy = base ? base.height / view.height : scale
  const toPage = (u, v) =>
    base
      ? base.point(u * scale, v * sy)
      : { x: x + u * scale, y: y + v * scale }
  const low = toPage(left, bottom),
    high = toPage(right, top)
  widget.set(
    key('Rect'),
    ctx.obj([
      Math.min(low.x, high.x),
      Math.min(low.y, high.y),
      Math.max(low.x, high.x),
      Math.max(low.y, high.y),
    ]),
  )
  if (widget.lookup(key('Subtype')) === key('Text')) return
  // Keep fixed text sizes proportional when the viewer enters edit mode.
  const da =
    widget.lookup(key('DA')) || widget.lookup(key('Parent'))?.lookup(key('DA'))
  if (da?.decodeText) {
    const value = da
      .decodeText()
      .replace(
        /(\d+(?:\.\d+)?)\s+Tf\b/g,
        (_, size) => Number((+size * Math.min(scale, sy)).toFixed(3)) + ' Tf',
      )
    widget.set(key('DA'), PDFString.of(value))
  }
  const angle = (view.angle - (base?.angle || 0) + 360) % 360
  if (!angle) return
  const style = widget.lookup(key('MK'))?.clone() || ctx.obj({})
  const rotation = style.lookup(key('R'))?.asNumber() || 0
  style.set(key('R'), ctx.obj((rotation - angle + 360) % 360))
  widget.set(key('MK'), style)
  function rotate(value, depth = 0) {
    const obj = ctx.lookup(value)
    if (obj instanceof PDFStream) {
      const stream = obj.clone(ctx)
      const matrix = stream.dict.lookup(key('Matrix'))
      const m = matrix
        ? matrix.asArray().map((n) => ctx.lookup(n).asNumber())
        : [1, 0, 0, 1, 0, 0]
      const rotated = []
      for (let i = 0; i < 6; i += 2) {
        const u = a * m[i] + c * m[i + 1],
          v = b * m[i] + d * m[i + 1]
        if (base) {
          const [r, s, t, w] = base.matrix
          rotated.push(r * u + s * v, t * u + w * v)
        } else rotated.push(u, v)
      }
      stream.dict.set(key('Matrix'), ctx.obj(rotated))
      return ctx.register(stream)
    }
    if (obj instanceof PDFDict && depth < 2) {
      const result = ctx.obj({})
      for (const [name, ref] of obj.entries())
        result.set(name, rotate(ref, depth + 1))
      return result
    }
    return value
  }
  const appearance = widget.get(key('AP'))
  if (appearance) widget.set(key('AP'), rotate(appearance))
}
