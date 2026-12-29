function button(label, fn) {
  const b = document.createElement('button')
  b.textContent = label
  b.onclick = fn
  return b
}
export async function arrange(
  doc,
  view,
  field,
  render,
  parse,
  restore = false,
) {
  const grid = document.createElement('div'),
    menu = document.createElement('div')
  grid.className = 'sheets'
  menu.className = 'tools'
  const all = Array.from({ length: doc.numPages }, (_, i) => i),
    undo = [],
    redo = [],
    thumbs = new Map()
  let order = all,
    drag
  function refresh(next, record = true) {
    if (!next.length) return
    if (record) {
      redo.length = 0
      undo.push(order)
      if (undo.length > 60) undo.shift()
    }
    const changed = order !== next
    order = next
    back.disabled = !undo.length
    forward.disabled = !redo.length
    field.value = next.map((n) => n + 1).join(', ')
    if (changed) view.dispatchEvent(new Event('draft-change'))
    grid.replaceChildren()
    const move = (j, k) => {
      if (j === k || k < 0 || k >= order.length) return
      const copy = order.slice()
      copy.splice(k, 0, ...copy.splice(j, 1))
      refresh(copy)
    }
    order.forEach((n, j) => {
      const tile = document.createElement('div'),
        bar = document.createElement('div'),
        label = document.createElement('strong')
      label.textContent = 'Page ' + (n + 1)
      tile.draggable = true
      tile.ondragstart = (e) => {
        drag = j
        e.dataTransfer.setData('text/plain', String(n))
      }
      tile.ondragend = () => (drag = undefined)
      tile.ondragover = (e) => {
        e.preventDefault()
        tile.classList.add('over')
      }
      tile.ondragleave = () => tile.classList.remove('over')
      tile.ondrop = (e) => {
        e.preventDefault()
        e.stopPropagation()
        tile.classList.remove('over')
        if (Number.isInteger(drag)) move(drag, j)
        drag = undefined
      }
      const img = document.createElement('img')
      img.alt = 'Page ' + (n + 1)
      img.draggable = false
      img.dataset.page = n
      if (thumbs.has(n)) img.src = thumbs.get(n)
      for (const [text, title, action] of [
        ['←', 'Reculer', () => move(j, j - 1)],
        ['→', 'Avancer', () => move(j, j + 1)],
        ['+', 'Dupliquer', () => refresh(order.toSpliced(j, 0, n))],
        ['×', 'Retirer', () => refresh(order.toSpliced(j, 1))],
      ]) {
        const b = button(text, action)
        b.title = title + ' la page ' + (n + 1)
        b.setAttribute('aria-label', b.title)
        bar.append(b)
      }
      tile.append(label, img, bar)
      grid.append(tile)
    })
  }
  const back = button('Annuler', () => {
    if (undo.length) {
      redo.push(order)
      refresh(undo.pop(), false)
    }
  })
  const forward = button('Rétablir', () => {
    if (redo.length) {
      undo.push(order)
      refresh(redo.pop(), false)
    }
  })
  back.id = 'page-undo'
  forward.id = 'page-redo'
  menu.append(
    back,
    forward,
    button('Ordre initial', () => refresh(all)),
  )
  view.append(menu, grid)
  if (restore) {
    try {
      refresh(parse(field.value, doc.numPages), false)
    } catch {
      refresh(all, false)
    }
  } else refresh(all, false)
  field.onchange = () => {
    try {
      refresh(parse(field.value, doc.numPages))
    } catch {
      field.reportValidity()
    }
  }
  for (const n of all) {
    if (!grid.isConnected) return
    const p = await doc.getPage(n + 1),
      vp = p.getViewport({ scale: 1 })
    const thumb = await render(doc, n + 1, 245 / Math.max(vp.width, vp.height))
    const src = thumb.toDataURL('image/jpeg', 0.78)
    thumbs.set(n, src)
    grid
      .querySelectorAll('img[data-page="' + n + '"]')
      .forEach((im) => (im.src = src))
    p.cleanup()
  }
}
export function edit(doc, view, fields, render, saved, type, notify) {
  const [page, x, y, text, size] = fields
  const frame = document.createElement('div'),
    menu = document.createElement('div'),
    count = document.createElement('span')
  frame.className = 'frame'
  menu.className = 'tools'
  const values = () => fields.map((f) => f.value.trim())
  const decimal = (value) => Number(String(value).trim().replace(',', '.'))
  let token = 0,
    base,
    scale
  function paint() {
    if (!base) return
    const c = frame.firstChild,
      ctx = c.getContext('2d')
    ctx.drawImage(base, 0, 0)
    const current = values()
    for (const entry of [...saved, current]) {
      const [p, u, v, t, s] = entry
      if (+p !== +page.value || !t) continue
      const left = (c.width * decimal(u)) / 100,
        top = (c.height * decimal(v)) / 100
      ctx.font = (type === 12 ? decimal(s) : 13) * scale + 'px Arial'
      ctx.fillStyle = entry === current ? '#384ad4' : '#142039'
      if (type === 20) {
        ctx.fillStyle = '#cee2ffc9'
        ctx.fillRect(
          left,
          top - 22 * scale,
          Math.min(190 * scale, c.width - left),
          22 * scale,
        )
        ctx.fillStyle = '#162441'
      }
      ctx.fillText(type === 16 ? '💬 ' + t : t, left, top)
    }
    count.textContent =
      saved.length + ' élément(s) ajouté(s) · ' + doc.numPages + ' page(s)'
  }
  async function load() {
    const seq = ++token
    try {
      const p = await doc.getPage(+page.value),
        vp = p.getViewport({ scale: 1 })
      const factor = Math.min(2, 1550 / Math.max(vp.width, vp.height)),
        image = await render(doc, +page.value, factor)
      if (seq !== token) return
      scale = factor
      base = image
      const c = image.cloneNode()
      c.id = 'preview'
      frame.replaceChildren(c)
      const place = (e) => {
        const r = c.getBoundingClientRect()
        x.value = Math.max(
          0,
          Math.min(99, (100 * (e.clientX - r.left)) / r.width),
        ).toFixed(1)
        y.value = Math.max(
          0,
          Math.min(100, (100 * (e.clientY - r.top)) / r.height),
        ).toFixed(1)
        paint()
        view.dispatchEvent(new Event('draft-change'))
      }
      c.onpointerdown = (e) => {
        c.setPointerCapture(e.pointerId)
        place(e)
      }
      c.onpointermove = (e) => {
        if (c.hasPointerCapture(e.pointerId)) place(e)
      }
      paint()
    } catch {
      notify('Indiquez un numéro de page entier entre 1 et ' + doc.numPages + '.')
    }
  }
  fields.forEach((f) => (f.oninput = paint))
  page.onchange = load
  menu.append(
    button('Ajouter et continuer', () => {
      if (!text.value.trim()) return
      saved.push(values())
      text.value = ''
      view.dispatchEvent(new Event('draft-change'))
      paint()
      text.focus()
    }),
    button('Reprendre le dernier', () => {
      if (!saved.length) return
      saved.pop().forEach((v, i) => (fields[i].value = v))
      view.dispatchEvent(new Event('draft-change'))
      load()
    }),
    count,
  )
  view.append(menu, frame)
  load()
}
