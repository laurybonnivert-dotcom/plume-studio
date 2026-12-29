const sourceIds = new WeakMap()
const memory = new Map()
const existing = new Map(nativePDF.draftList().map((d) => [d.key, d]))
export function listDrafts() {
  return [...existing.values()].sort((a, b) => b.time - a.time)
}
export function clearDraft(key) {
  const ok = nativePDF.writeDraft(key, null, [])
  if (ok) {
    existing.delete(key)
    memory.delete(key)
  }
  return ok
}
export function storeDraft(
  key,
  files,
  fields,
  notes,
  selected,
  pdfPage,
  metaEdits,
) {
  const data = {
    values: fields.map((f) => f.value),
    notes: structuredClone(notes),
    selected,
    pdfPage,
    metaEdits: metaEdits?.slice(),
    time: Date.now(),
  }
  memory.set(key, { ...data, files: files.slice() })
  const ok =
    localStorage.getItem('plume.persist') !== 'off' &&
    nativePDF.writeDraft(
      key,
      data,
      files.map((file) => ({
        name: file.name,
        size: file.size,
        time: file.lastModified,
        file: sourceIds.get(file) || file,
      })),
    )
  existing.set(key, {
    key,
    count: files.length,
    time: data.time,
    temporary: !ok,
  })
  return ok
}
export function hasDraft(key) {
  return existing.has(key)
}
async function fromDisk(item, video) {
  const ref = { ref: item.ref }
  if (video) return { ...item, lastModified: item.time, videoRef: ref }
  const blob = await new Promise((ok, no) => {
    const xhr = new XMLHttpRequest()
    xhr.open('GET', item.url)
    xhr.responseType = 'blob'
    xhr.onload = () =>
      xhr.response?.size === item.size
        ? ok(xhr.response)
        : no(Error('Fichier absent'))
    xhr.onerror = () => no(Error('Lecture impossible'))
    xhr.send()
  })
  const f = new File([blob], item.name, {
    type: blob.type,
    lastModified: item.time,
  })
  sourceIds.set(f, ref)
  return f
}
export async function recover(key) {
  if (memory.has(key)) return memory.get(key)
  if (!existing.has(key)) return null
  const data = await nativePDF.readDraft(key)
  if (!data) throw Error('Fichier indisponible')
  const files = []
  for (const item of data.items)
    files.push(await fromDisk(item, key.startsWith('2-')))
  return { ...data, files }
}
