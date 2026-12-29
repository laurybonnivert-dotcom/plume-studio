import { PDFName, PDFRef, decodePDFRawStream } from 'pdf-lib'

const rdf = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'
const dc = 'http://purl.org/dc/elements/1.1/'
const adobeNS = 'http://ns.adobe.com/pdf/1.3/'
const fields = [
  ['title', 'Title', 'Alt'],
  ['creator', 'Author', 'Seq'],
  ['description', 'Subject', 'Alt'],
]

function parsePacket(stream) {
  const bytes = decodePDFRawStream(stream).decode()
  const encoding =
    bytes[0] === 255 && bytes[1] === 254
      ? 'utf-16le'
      : bytes[0] === 254 && bytes[1] === 255
        ? 'utf-16be'
        : 'utf-8'
  const raw = new TextDecoder(encoding, { fatal: true }).decode(bytes)
  const xml = new DOMParser().parseFromString(raw, 'application/xml')
  const root = xml.getElementsByTagNameNS(rdf, 'RDF')[0]
  if (!root || xml.querySelector('parsererror')) throw Error()
  const descriptions = [...root.children].filter(
    (e) => e.namespaceURI === rdf && e.localName === 'Description',
  )
  if (!descriptions.length) throw Error()

  return { xml, descriptions }
}

export function metadataValues(doc) {
  const values = [doc.getTitle(), doc.getAuthor(), doc.getSubject()]
  const stream = doc.catalog.lookup(PDFName.of('Metadata'))
  if (!stream) return values
  try {
    const { descriptions } = parsePacket(stream)
    for (const [index, [name, alias]] of fields.entries()) {
      if (values[index]) continue
      for (const desc of descriptions) {
        const prop = [...desc.children].find(
          (e) =>
            (e.namespaceURI === dc && e.localName === name) ||
            (e.namespaceURI === adobeNS && e.localName === alias),
        )
        const value =
          prop?.getElementsByTagNameNS(rdf, 'li')[0]?.textContent ||
          prop?.textContent ||
          desc.getAttributeNS(dc, name) ||
          desc.getAttributeNS(adobeNS, alias)
        if (value) {
          values[index] = value.trim()
          break
        }
      }
    }
  } catch {
    // Keep the readable fields. syncMetadata blocks an unsafe edit on export.
  }
  return values
}

// A PDF may store the same property in both Info and an XMP packet.
// Replace all representations of an edited field, keeping other namespaces.
export function syncMetadata(doc, values) {
  const key = PDFName.of('Metadata')
  const ref = doc.catalog.get(key)
  if (!ref || values.every((v) => v === undefined)) return
  const stream = doc.context.lookup(ref)
  try {
    const { xml, descriptions } = parsePacket(stream)
    for (const [index, value] of values.entries()) {
      if (value === undefined) continue
      const [name, alias, group] = fields[index]
      for (const desc of descriptions) {
        for (const [ns, tag] of [
          [dc, name],
          [adobeNS, alias],
        ]) {
          desc.removeAttributeNS(ns, tag)
          for (const child of [...desc.children])
            if (child.namespaceURI === ns && child.localName === tag)
              child.remove()
        }
      }
      if (!value) continue
      const prop = xml.createElementNS(dc, 'dc:' + name)
      const list = xml.createElementNS(rdf, 'rdf:' + group)
      const item = xml.createElementNS(rdf, 'rdf:li')
      if (group === 'Alt')
        item.setAttributeNS(
          'http://www.w3.org/XML/1998/namespace',
          'xml:lang',
          'x-default',
        )
      item.textContent = value
      list.append(item)
      prop.append(list)
      descriptions[0].append(prop)
    }
    const serialized = new XMLSerializer().serializeToString(xml)
    if (
      new DOMParser()
        .parseFromString(serialized, 'application/xml')
        .querySelector('parsererror')
    )
      throw Error()
    const updated = doc.context.stream(new TextEncoder().encode(serialized), {
      Type: 'Metadata',
      Subtype: 'XML',
    })
    // Overwrite the indirect object. Adding a second stream leaves stale bytes.
    if (ref instanceof PDFRef) doc.context.assign(ref, updated)
    else doc.catalog.set(key, doc.context.register(updated))
  } catch {
    throw Error(
      'Métadonnées XMP illisibles. Export interrompu pour éviter de conserver une ancienne valeur.',
    )
  }
}
