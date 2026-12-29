import Zip from 'jszip'
import { extractRawText } from 'mammoth/mammoth.browser'
const make = (tag, text = '') =>
  Object.assign(document.createElement(tag), { textContent: text })
export function picture(host, source, tag = 'img') {
  const m = make(tag),
    url = source.videoRef ? source.url : URL.createObjectURL(source)
  m.controls = true
  m.src = url
  m.alt = 'Aperçu'
  m.onerror = () => {
    if (host.contains(m))
      host.replaceChildren(make('p', 'Ce format ne peut pas être lu ici.'))
  }
  host.replaceChildren(m)
  return () => {
    if (tag !== 'img') m.pause()
    if (!source.videoRef) URL.revokeObjectURL(url)
  }
}
export async function inspect(
  host,
  source,
  name,
  read,
  render,
  initialPage = 1,
) {
  const suffix = name.split('.').pop().toLowerCase()
  let release = () => {},
    n = 1,
    token = 0
  if (suffix === 'pdf') {
    const doc = await read(source),
      bar = make('div'),
      page = make('input'),
      panel = make('div')
    bar.className = 'tools'
    panel.className = 'paper'
    const prev = make('button', '←'),
      next = make('button', '→')
    prev.title = 'Page précédente'
    next.title = 'Page suivante'
    page.type = 'number'
    page.min = 1
    page.max = doc.numPages
    page.setAttribute('aria-label', 'Page de l’aperçu')
    bar.append(prev, page, make('span', 'sur ' + doc.numPages), next)
    host.replaceChildren(bar, panel)
    async function show(num) {
      const seq = ++token
      page.value = n = Math.max(1, Math.min(doc.numPages, Math.trunc(num) || 1))
      prev.disabled = n === 1
      next.disabled = n === doc.numPages
      try {
        const p = await doc.getPage(n),
          v = p.getViewport({ scale: 1 }),
          c = await render(
            doc,
            n,
            Math.min(3, 1500 / Math.max(v.width, v.height)),
          )
        if (seq === token) {
          c.title = 'Cliquer pour zoomer'
          c.onclick = () => c.classList.toggle('zoom')
          panel.replaceChildren(c)
        }
        p.cleanup()
      } catch (e) {
        if (seq === token) panel.textContent = 'Échec de l’aperçu. ' + e.message
      }
    }
    prev.onclick = () => show(n - 1)
    next.onclick = () => show(n + 1)
    page.onchange = () => show(page.value)
    await show(initialPage)
    return () => {
      token++
      doc.loadingTask?.destroy()
    }
  }
  if (suffix === 'zip') {
    const zip = await Zip.loadAsync(source),
      select = make('select'),
      panel = make('div')
    for (const entry of Object.values(zip.files))
      if (!entry.dir) select.add(new Option(entry.name, entry.name))
    select.setAttribute('aria-label', 'Fichier de l’archive')
    host.replaceChildren(select, panel)
    select.onchange = async () => {
      const key = select.value,
        seq = ++token
      release()
      panel.replaceChildren()
      try {
        const data = await zip.file(key).async('blob')
        if (seq !== token) return
        const closer = await inspect(panel, data, key, read, render)
        if (seq !== token) closer()
        else release = closer
      } catch {
        panel.textContent = 'Aperçu indisponible pour ce fichier.'
      }
    }
    await select.onchange()
    return () => {
      token++
      release()
    }
  }
  if (suffix === 'docx' || suffix === 'txt') {
    const text =
      suffix === 'docx'
        ? (await extractRawText({ arrayBuffer: await source.arrayBuffer() }))
            .value
        : await source.text()
    host.replaceChildren(
      make(
        'p',
        suffix === 'docx'
          ? 'Aperçu du texte Word, sans mise en forme'
          : 'Texte',
      ),
      make('pre', text || 'Aucun texte détecté.'),
    )
  } else if (
    /^(png|jpeg|jpg|gif|webp|bmp|avif)$/.test(suffix) ||
    source.type.startsWith('image/')
  )
    release = picture(host, source)
  else
    host.replaceChildren(
      make('p', 'Aperçu indisponible pour ce type de pièce jointe.'),
    )
  return release
}
