import { PDFName, PDFObjectCopier } from 'pdf-lib'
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
