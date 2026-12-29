import { blocks, removeOriginals } from './pdf-text'
import { strokePoints, standardText } from './pdf-export'

const tools = [
  [
    'select',
    'Sélection',
    'mouse-pointer-2',
    'Cliquez sur un ajout pour le déplacer. Étirez la poignée du coin pour le redimensionner.',
  ],
  [
    'replace',
    'Corriger',
    'text-cursor-input',
    'Choisissez un bloc encadré. Le texte de remplacement utilise une police standard.',
  ],
  [
    'text',
    'Texte',
    'type',
    'Cliquez à l’endroit où ajouter le texte, puis saisissez-le dans le panneau de droite.',
  ],
  [
    'highlight',
    'Surligner',
    'highlighter',
    'Glissez sur le passage à surligner.',
  ],
  ['pen', 'Dessin', 'pencil', 'Dessinez librement sur la page.'],
  ['rect', 'Rectangle', 'square', 'Glissez pour encadrer une zone.'],
  [
    'arrow',
    'Flèche',
    'move-up-right',
    'Pointez la destination en faisant glisser la souris.',
  ],
  ['image', 'Image', 'image-plus', 'Placez une image PNG ou JPEG.'],
  [
    'signature',
    'Signature',
    'signature',
    'Ajoutez votre signature manuscrite.',
  ],
  [
    'field',
    'Champ texte',
    'text-select',
    'Dessinez un champ à remplir puis donnez-lui un nom unique.',
  ],
  [
    'check',
    'Case à cocher',
    'square-check',
    'Cliquez sur la page pour placer une case à cocher.',
  ],
  [
    'mask',
    'Masquer',
    'square-dashed',
    'Glissez sur la zone à retirer. Vérifiez le résultat avant de l’enregistrer.',
  ],
]
const ink = '#1c395e',
  accent = '#4562d5'
const clamp = (v, l, h) => Math.max(l, Math.min(v, h))
const family = {
  Helvetica: 'Arial',
  Times: 'Times New Roman',
  Courier: 'Courier New',
}
const label = (o) =>
  o.source != null
    ? 'Correction'
    : tools.find((t) => t[0] === o.kind)?.[1] || ''
const template = `
<div class="wb">
<div class="wb-bar">
<button data-act="undo" title="Annuler (⌘/Ctrl Z)" aria-label="Annuler"><b data-lucide="undo-2"></b></button>
<button data-act="redo" title="Rétablir (⌘/Ctrl Maj Z)" aria-label="Rétablir"><b data-lucide="redo-2"></b></button>
<div class="wb-group">
<button data-act="prev" aria-label="Page précédente"><b data-lucide="chevron-left"></b></button>
<input class="wb-page" type="number" aria-label="Page" min="1"><span class="wb-total"></span>
<button data-act="next" aria-label="Page suivante"><b data-lucide="chevron-right"></b></button>
</div>
<div class="wb-group">
<button data-act="less" aria-label="Réduire"><b data-lucide="minus"></b></button>
<button data-act="fit" title="Ajuster à la fenêtre">Ajuster</button>
<button data-act="more" aria-label="Agrandir"><b data-lucide="plus"></b></button>
</div>
<button data-act="preview" class="primary"><b data-lucide="file-check"></b>Aperçu et export</button>
</div>
<div class="wb-message" role="status"></div>
<div class="wb-main">
<div class="wb-rail">${tools.map(([key, title, icon]) => '<button data-mode="' + key + '" title="' + title + '"><b data-lucide="' + icon + '"></b>' + title + '</button>').join('')}</div>
<div class="wb-paper"><canvas tabindex="0" aria-label="Page PDF modifiable"></canvas></div>
<div class="wb-side">
<h3>Propriétés</h3><div class="wb-props"></div>
<div class="wb-edit-actions">
<button data-act="duplicate">Dupliquer</button><button data-act="delete">Retirer</button>
</div>
<h3 class="wb-count"></h3><div class="wb-list"></div>
</div>
</div>
<div class="wb-alert" hidden>Masquage actif. Le PDF exporté sera entièrement converti en images, sans texte sélectionnable, liens, pièces jointes ni champs interactifs. L’original et le brouillon restent inchangés.</div>
<input class="wb-image" type="file" accept="image/png,image/jpeg,image/webp" hidden>
<dialog class="wb-sign">
<h2>Tracer ma signature</h2><p>Cette signature est un dessin. Elle sera conservée dans le brouillon local si la sauvegarde est active.</p>
<canvas width="840" height="270" aria-label="Zone de signature"></canvas>
<div class="tools"><button data-act="erase">Effacer</button><button data-act="close">Annuler</button><button data-act="insert" class="primary">Insérer</button></div>
</dialog>
</div>`
function fitText(o, c) {
  c.font =
    (o.italic ? 'italic ' : '') +
    (o.bold ? 'bold ' : '') +
    o.size +
    'px "' +
    family[o.font] +
    '"'
  const lines = standardText(o.text).split('\n')
  o.w = Math.max(8, ...lines.map((s) => c.measureText(s).width))
  o.h = o.size * (1 + 1.22 * (lines.length - 1))
  return lines
}
function drawObject(ctx, o, images, paint) {
  const { x, y, w, h, kind } = o
  ctx.save()
  ctx.strokeStyle = ctx.fillStyle = o.color || ink
  ctx.lineWidth = o.weight || 1
  ctx.lineJoin = ctx.lineCap = 'round'
  if (kind === 'text') {
    const lines = fitText(o, ctx)
    lines.forEach((s, i) => ctx.fillText(s, x, y + o.size * (0.8 + 1.22 * i)))
  } else if (kind === 'image' || kind === 'signature') {
    if (!images.has(o.src)) {
      const img = new Image()
      img.onload = paint
      img.src = o.src
      images.set(o.src, img)
    }
    const img = images.get(o.src)
    if (img.naturalWidth) ctx.drawImage(img, x, y, w, h)
  } else if (kind === 'mask') {
    ctx.fillStyle = '#000'
    ctx.fillRect(x, y, w, h)
  } else if (kind === 'highlight') {
    ctx.globalAlpha = 0.38
    ctx.fillRect(x, y, w, h)
  } else if (kind === 'rect') ctx.strokeRect(x, y, w, h)
  else if (kind === 'field' || kind === 'check') {
    ctx.lineWidth = 1
    ctx.fillStyle = '#e2edff'
    ctx.fillRect(x, y, w, h)
    ctx.strokeRect(x, y, w, h)
    if (kind === 'field') {
      ctx.fillStyle = '#375697'
      ctx.font = Math.min(h * 0.55, 12) + 'px Arial'
      ctx.fillText(o.text, x + 4, y + h * 0.68, Math.max(w - 7, 1))
    }
  } else {
    ctx.beginPath()
    strokePoints(o).forEach(([a, b], i) =>
      i ? ctx.lineTo(a, b) : ctx.moveTo(a, b),
    )
    ctx.stroke()
  }
  ctx.restore()
}
const point = (e, canvas, width, height) => {
  const r = canvas.getBoundingClientRect()
  return [
    clamp(((e.clientX - r.left) * width) / r.width, 0, width),
    clamp(((e.clientY - r.top) * height) / r.height, 0, height),
  ]
}
function sign(root, insert) {
  const dialog = root.querySelector('.wb-sign'),
    pad = dialog.querySelector('canvas'),
    ctx = pad.getContext('2d')
  let active = false,
    drawn = false
  function clear() {
    ctx.clearRect(0, 0, pad.width, pad.height)
    drawn = false
  }
  function pos(e) {
    return point(e, pad, pad.width, pad.height)
  }
  pad.onpointerdown = (e) => {
    active = true
    pad.setPointerCapture(e.pointerId)
    ctx.beginPath()
    ctx.moveTo(...pos(e))
  }
  pad.onpointermove = (e) => {
    if (active) {
      ctx.strokeStyle = '#162e63'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.lineTo(...pos(e))
      ctx.stroke()
      drawn = true
    }
  }
  pad.onpointerup = pad.onpointercancel = () => {
    active = false
  }
  dialog.querySelector('[data-act=erase]').onclick = clear
  dialog.querySelector('[data-act=close]').onclick = () => dialog.close()
  dialog.querySelector('[data-act=insert]').onclick = () => {
    if (!drawn) return
    insert(pad, 'signature')
    dialog.close()
  }
  dialog.onclose = clear
  return () => dialog.showModal()
}
export function workbench({
  file,
  doc,
  stage,
  objects,
  read,
  render,
  draw,
  initialPage,
  onPage,
}) {
  stage.innerHTML = template
  const $ = (sel) => stage.querySelector(sel),
    root = $('.wb'),
    paper = $('.wb-paper'),
    canvas = $('.wb-paper canvas'),
    ctx = canvas.getContext('2d')
  const action = (k) => $('[data-act="' + k + '"]'),
    message = (s) => {
      $('.wb-message').textContent = s
    }
  const history = [],
    future = [],
    sources = new Map(),
    images = new Map()
  let num =
      Number.isInteger(initialPage) &&
      initialPage >= 1 &&
      initialPage <= doc.numPages
        ? initialPage
        : 1,
    vp,
    base,
    token = 0,
    mode = 'select',
    selected = null,
    zoom = 1,
    drag = null,
    stopped = false,
    pending = false,
    lastInput = null
  let existingNames = []
  const namesReady = doc
    .getFieldObjects()
    .then((fields) => {
      existingNames = Object.keys(fields || {})
    })
    .catch(() => {})
  function fieldName(prefix) {
    const used = new Set(existingNames)
    for (const o of objects)
      if (o.kind === 'field' || o.kind === 'check') used.add(o.text.trim())
    let index = 1
    while (used.has(prefix + ' ' + index)) index++
    return prefix + ' ' + index
  }
  const pageItems = () => objects.filter((o) => o.page === num)
  const masks = () => objects.some((o) => o.kind === 'mask')
  const mark = () => {
    stage.dispatchEvent(new Event('draft-change'))
    updateButtons()
  }
  const save = () => ({ num, objects: objects.map((o) => ({ ...o })) })
  function record(snapshot = save()) {
    history.push(snapshot)
    if (history.length > 60) history.shift()
    future.length = 0
    lastInput = null
  }
  function paint() {
    if (!base || !vp || stopped) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(base, 0, 0, canvas.width, canvas.height)
    ctx.setTransform(
      canvas.width / vp.width,
      0,
      0,
      canvas.height / vp.height,
      0,
      0,
    )
    const unit = vp.width / Math.max(1, canvas.clientWidth)
    if (mode === 'replace') {
      ctx.save()
      ctx.fillStyle = '#4073ee18'
      ctx.strokeStyle = '#3964db'
      ctx.lineWidth = unit
      for (const block of sources.get(num) || []) {
        if (pageItems().some((o) => o.source === block.source)) continue
        const [x, y, w, h] = block.box
        ctx.fillRect(x - 2, y - 2, w + 4, h + 4)
        ctx.strokeRect(x - 2, y - 2, w + 4, h + 4)
      }
      ctx.restore()
    }
    const list = pageItems()
    for (const o of list.filter((o) => o.kind !== 'mask'))
      drawObject(ctx, o, images, paint)
    for (const o of list.filter((o) => o.kind === 'mask'))
      drawObject(ctx, o, images, paint)
    if (selected) {
      const { x, y, w, h } = selected
      ctx.save()
      ctx.strokeStyle = ctx.fillStyle = accent
      ctx.lineWidth = unit * 1.6
      ctx.setLineDash([5 * unit, 2 * unit])
      ctx.strokeRect(x - 2 * unit, y - 2 * unit, w + 4 * unit, h + 4 * unit)
      ctx.fillRect(x + w - 4 * unit, y + h - 4 * unit, 10 * unit, 10 * unit)
      ctx.restore()
    }
  }
  function updateButtons() {
    action('undo').disabled = !history.length || pending
    action('redo').disabled = !future.length || pending
    action('prev').disabled = num === 1
    action('next').disabled = num === doc.numPages
    action('fit').textContent =
      zoom === 1 ? 'Ajuster' : Math.round(zoom * 100) + ' %'
    $('.wb-page').value = num
    $('.wb-total').textContent = '/ ' + doc.numPages
    $('.wb-alert').hidden = !masks()
    for (const btn of root.querySelectorAll('[data-mode]'))
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode))
  }
  function sizeView() {
    if (!vp || stopped) return
    const factor = Math.min(
      (paper.clientWidth - 38) / vp.width,
      (paper.clientHeight - 38) / vp.height,
    )
    canvas.style.width = Math.max(20, vp.width * factor * zoom) + 'px'
    canvas.style.height = Math.max(20, vp.height * factor * zoom) + 'px'
    paint()
  }
  function redrawList() {
    const list = pageItems()
    $('.wb-count').textContent = 'Sur cette page · ' + list.length
    const box = $('.wb-list')
    box.replaceChildren()
    for (const o of list) {
      const b = document.createElement('button')
      b.textContent = label(o) + (o.text ? ' · ' + o.text : '')
      b.title = b.textContent
      b.classList.toggle('picked', o === selected)
      b.onclick = () => choose(o)
      box.append(b)
    }
    if (!list.length) box.textContent = 'Aucun ajout'
  }
  function position(o) {
    o.x = clamp(o.x, 0, Math.max(0, vp.width - o.w))
    o.y = clamp(o.y, 0, Math.max(0, vp.height - o.h))
  }
  const defaults = {
    color: ink,
    weight: 2,
    size: 16,
    font: 'Helvetica',
    bold: false,
    italic: false,
  }
  function properties() {
    const props = $('.wb-props'),
      o = selected || defaults,
      kind = selected?.kind || mode
    props.replaceChildren()
    $('.wb-edit-actions').hidden = !selected
    if (!selected && ['replace', 'select'].includes(mode)) {
      props.textContent =
        mode === 'replace'
          ? 'Les cadres montrent les blocs accessibles. Les scans nécessitent l’OCR.'
          : 'Choisissez un outil ou sélectionnez un ajout.'
      return
    }
    const binding = (key, title, tag, attrs = {}) => {
      const row = document.createElement('label')
      row.textContent = title
      const input = document.createElement(tag)
      input.dataset.prop = key
      if (tag === 'select')
        for (const val of Object.keys(family)) input.add(new Option(val, val))
      Object.assign(input, attrs)
      if (input.type === 'checkbox') input.checked = o[key]
      else input.value = o[key] ?? ''
      input.oninput = () => {
        if (input.type === 'number' && !input.value) return
        if (selected && lastInput !== input) {
          record()
          lastInput = input
        }
        const value =
          input.type === 'checkbox'
            ? input.checked
            : input.type === 'number'
              ? clamp(+input.value, +input.min, +input.max)
              : input.value
        o[key] = value
        if (!selected) defaults[key] = value
        if (selected) {
          if (kind === 'text') fitText(o, ctx)
          if (kind === 'check') o.h = o.w = Math.min(o.w, vp.height)
          position(o)
          for (const axis of ['x', 'y']) {
            const coord = props.querySelector('[data-prop="' + axis + '"]')
            if (coord && coord !== input) coord.value = o[axis]
          }
          mark()
          redrawList()
        }
        paint()
      }
      input.onchange = () => {
        lastInput = null
        if (input.type === 'number') input.value = o[key]
      }
      row.append(input)
      props.append(row)
    }
    const number = (key, title, min, max) =>
      binding(key, title, 'input', { type: 'number', min, max, step: 1 })
    if (selected && kind === 'text')
      binding(
        'text',
        selected.source != null ? 'Remplacement' : 'Contenu',
        'textarea',
        { rows: 3, maxLength: 4000 },
      )
    if (kind === 'text') {
      binding('font', 'Police', 'select')
      number('size', 'Taille (pt)', 4, 400)
      binding('bold', 'Gras', 'input', { type: 'checkbox' })
      binding('italic', 'Italique', 'input', { type: 'checkbox' })
    }
    if (['field', 'check'].includes(kind) && selected)
      binding('text', 'Nom du champ', 'input', { maxLength: 100 })
    if (['rect', 'pen', 'arrow'].includes(kind))
      number('weight', 'Épaisseur', 1, 30)
    if (
      ['pen', 'arrow', 'text', 'rect', 'field', 'check', 'highlight'].includes(
        kind,
      )
    )
      binding('color', 'Couleur', 'input', { type: 'color' })
    if (selected) {
      if (kind !== 'text') {
        number('w', 'Largeur', 2, Math.floor(vp.width))
        if (kind !== 'check') number('h', 'Hauteur', 2, Math.floor(vp.height))
      }
      number('x', 'Position X', 0, Math.floor(vp.width))
      number('y', 'Position Y', 0, Math.floor(vp.height))
    }
    if (kind === 'mask' && !selected)
      props.textContent =
        'Dessinez un rectangle sur les informations à masquer.'
  }
  function refresh() {
    updateButtons()
    properties()
    redrawList()
    paint()
  }
  function choose(o) {
    selected = o
    mode = 'select'
    lastInput = null
    message(tools[0][3])
    refresh()
  }
  async function load() {
    const seq = ++token,
      n = num
    pending = true
    canvas.style.visibility = 'hidden'
    updateButtons()
    message('Ouverture de la page…')
    let edited
    try {
      await namesReady
      if (seq !== token || stopped) return
      const page = await doc.getPage(n),
        viewport = page.getViewport({ scale: 1 })
      const removed = pageItems().filter((o) => o.source != null)
      if (removed.length)
        edited = await read(await removeOriginals(file, removed))
      const photo = await render(
        edited || doc,
        n,
        Math.min(3, 2600 / Math.max(viewport.width, viewport.height)),
      )
      if (seq !== token || stopped) return
      vp = viewport
      base = photo
      canvas.width = base.width
      canvas.height = base.height
      canvas.style.visibility = 'visible'
      sizeView()
      message(tools.find((t) => t[0] === mode)[3])
    } catch (e) {
      if (!stopped && seq === token) message('Aperçu impossible. ' + e.message)
    } finally {
      if (seq === token && !stopped) {
        pending = false
        updateButtons()
        redrawList()
        if (!selected) properties()
        paint()
      }
      await edited?.loadingTask?.destroy()
    }
  }
  async function go(n) {
    if (!Number.isInteger(n) || n < 1 || n > doc.numPages) {
      updateButtons()
      return
    }
    cancelDrag()
    if (num !== n) onPage(n)
    num = n
    selected = null
    mode = 'select'
    drag = null
    properties()
    redrawList()
    paper.scrollTo(0, 0)
    await load()
  }
  function undo(from, to) {
    if (!from.length || pending) return
    const snap = from.pop()
    to.push(save())
    objects.splice(0, objects.length, ...snap.objects)
    mark()
    go(snap.num)
  }
  function add(o, focus = false) {
    record()
    if (o.kind === 'text') fitText(o, ctx)
    position(o)
    objects.push(o)
    choose(o)
    mark()
    if (o.source != null) load()
    if (focus) {
      const field = $('[data-prop=text]')
      field.focus()
      field.select()
    }
  }
  function remove() {
    if (!selected) return
    const wasText = selected.source != null
    record()
    objects.splice(objects.indexOf(selected), 1)
    choose(null)
    mark()
    if (wasText) load()
  }
  function insert(bitmap, kind) {
    const w = Math.min(vp.width * 0.42, bitmap.width),
      h = (w * bitmap.height) / bitmap.width
    const ratio = Math.min(1, (vp.height * 0.6) / h)
    add({
      kind,
      page: num,
      x: vp.width * 0.28,
      y: vp.height * 0.33,
      w: w * ratio,
      h: h * ratio,
      src: bitmap.toDataURL('image/png'),
    })
  }
  const signature = sign(root, insert)
  $('.wb-image').onchange = async (e) => {
    const f = e.target.files[0],
      seq = token
    e.target.value = ''
    if (!f) return
    try {
      const im = await createImageBitmap(f),
        ratio = Math.min(1, 1400 / Math.max(im.width, im.height))
      const c = document.createElement('canvas')
      c.width = Math.max(1, im.width * ratio)
      c.height = Math.max(1, im.height * ratio)
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
      im.close()
      if (!stopped && seq === token) insert(c, 'image')
      else if (!stopped)
        message('La page a changé. Sélectionnez à nouveau votre image.')
    } catch {
      message('Image illisible. Choisissez un fichier PNG ou JPEG.')
    }
  }
  for (const btn of root.querySelectorAll('[data-mode]'))
    btn.onclick = async () => {
      if (pending || !vp) return
      const next = btn.dataset.mode
      if (next === 'signature') {
        signature()
        return
      }
      if (next === 'image') {
        $('.wb-image').click()
        return
      }
      selected = null
      mode = next
      defaults.color = mode === 'highlight' ? '#ffcd19' : ink
      message(tools.find((t) => t[0] === mode)[3])
      refresh()
      if (next === 'replace') {
        const n = num,
          v = vp
        try {
          if (!sources.has(n)) sources.set(n, await blocks(file, n, v))
          if (stopped || n !== num || mode !== 'replace') return
          if (!sources.get(n).length)
            message(
              'Aucun texte horizontal modifiable sur cette page. Pour un scan, utilisez l’outil OCR.',
            )
          paint()
        } catch (e) {
          if (!stopped) message('Lecture du texte impossible. ' + e.message)
        }
      }
    }
  function inside(x, y, [a, b, w, h], pad = 3) {
    return x >= a - pad && x <= a + w + pad && y >= b - pad && y <= b + h + pad
  }
  function coords(e) {
    return point(e, canvas, vp.width, vp.height)
  }
  function createStroke(points, kind) {
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1])
    const x = Math.min(...xs),
      y = Math.min(...ys),
      w = Math.max(1, Math.max(...xs) - x),
      h = Math.max(1, Math.max(...ys) - y)
    const o = {
      kind,
      page: num,
      x,
      y,
      w,
      h,
      color: defaults.color,
      weight: defaults.weight,
    }
    if (kind === 'arrow' || kind === 'pen')
      o.points = points.map(([a, b]) => [(a - x) / w, (b - y) / h])

    return o
  }
  canvas.onpointerdown = (e) => {
    if (pending || !vp || drag || e.button !== 0) return
    const [x, y] = coords(e)
    canvas.focus({ preventScroll: true })
    if (mode === 'replace') {
      const match = (sources.get(num) || [])
        .filter(
          (o) =>
            inside(x, y, o.box) &&
            !pageItems().some((obj) => obj.source === o.source),
        )
        .sort((a, b) => a.box[2] - b.box[2])[0]
      if (match) add({ ...match }, true)
      else message('Cliquez dans un cadre bleu pour corriger son texte.')
      return
    }
    if (mode === 'text') {
      add(
        { ...defaults, kind: 'text', x, y, page: num, text: 'Votre texte' },
        true,
      )
      return
    }
    if (mode === 'check') {
      add(
        {
          kind: 'check',
          page: num,
          x,
          y,
          w: 17,
          h: 17,
          text: fieldName('Case'),
          color: defaults.color,
        },
        true,
      )
      return
    }
    const snapshot = save()
    if (mode === 'select') {
      const pad = (11 * vp.width) / canvas.clientWidth
      const resize =
        selected &&
        Math.hypot(x - selected.x - selected.w, y - selected.y - selected.h) <
          pad
      if (!resize)
        choose(
          pageItems()
            .reverse()
            .find((o) => inside(x, y, [o.x, o.y, o.w, o.h], pad / 3)) || null,
        )
      if (!selected) return
      drag = {
        kind: resize ? 'resize' : 'move',
        snapshot,
        start: [x, y],
        initial: { ...selected },
      }
    } else {
      drag = { kind: mode, points: [[x, y]], snapshot, start: [x, y] }
      selected = createStroke(drag.points, mode)
      if (mode === 'field') selected.text = fieldName('Champ')
      objects.push(selected)
    }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!drag || !selected) return
    const [x, y] = coords(e),
      [a, b] = drag.start,
      initial = drag.initial
    if (drag.kind === 'move') {
      selected.x = initial.x + x - a
      selected.y = initial.y + y - b
      position(selected)
    } else if (drag.kind === 'resize') {
      if (selected.kind === 'text') {
        selected.size = clamp(
          Math.round((initial.size * (x - initial.x)) / initial.w),
          4,
          400,
        )
        fitText(selected, ctx)
      } else {
        selected.w = clamp(x - initial.x, 2, vp.width - initial.x)
        selected.h = clamp(y - initial.y, 2, vp.height - initial.y)
        if (
          selected.kind === 'check' ||
          (['signature', 'image'].includes(selected.kind) && !e.shiftKey)
        ) {
          const ratio = initial.h / initial.w
          selected.w = Math.min(selected.w, (vp.height - initial.y) / ratio)
          selected.h = selected.w * ratio
        }
      }
      position(selected)
    } else {
      if (drag.kind === 'pen') {
        const last = drag.points.at(-1)
        if (
          Math.hypot(x - last[0], y - last[1]) < 0.6 ||
          drag.points.length >= 6000
        )
          return
        drag.points.push([x, y])
      } else drag.points = [drag.start, [x, y]]
      Object.assign(selected, createStroke(drag.points, drag.kind))
    }
    drag.changed = true
    paint()
  }
  function cancelDrag() {
    if (!drag) return
    objects.splice(0, objects.length, ...drag.snapshot.objects)
    drag = null
    selected = null
    refresh()
  }
  canvas.onpointercancel = cancelDrag
  canvas.onpointerup = (e) => {
    if (!drag) return
    if (!drag.changed && drag.initial && selected) {
      drag = null
      refresh()
      return
    }
    if (!drag.changed || !selected) {
      cancelDrag()
      return
    }
    const kind = drag.kind
    if (
      !drag.initial &&
      ['rect', 'highlight', 'mask', 'field'].includes(kind) &&
      (selected.w < 3 || selected.h < 3)
    ) {
      cancelDrag()
      return
    }
    record(drag.snapshot)
    drag = null
    mark()
    if (kind === 'pen') {
      selected = null
      refresh()
    } else choose(selected)
    if (kind === 'field') {
      $('[data-prop=text]').focus()
      $('[data-prop=text]').select()
    }
  }
  action('prev').onclick = () => go(num - 1)
  action('next').onclick = () => go(num + 1)
  $('.wb-page').max = doc.numPages
  $('.wb-page').onchange = (e) => go(+e.target.value)
  action('duplicate').onclick = () => {
    if (!selected) return
    const copy = { ...selected, x: selected.x + 12, y: selected.y + 14 }
    delete copy.source
    delete copy.original
    if (['field', 'check'].includes(copy.kind))
      copy.text = fieldName(copy.text.trim().slice(0, 84) + ' copie')
    add(copy)
  }
  action('delete').onclick = remove
  action('undo').onclick = () => undo(history, future)
  action('redo').onclick = () => undo(future, history)
  function resize(f) {
    zoom = clamp(f, 1, 5)
    sizeView()
    updateButtons()
  }
  action('more').onclick = () => resize(zoom * 1.25)
  action('less').onclick = () => resize(zoom / 1.25)
  action('fit').onclick = () => resize(1)
  action('preview').onclick = () => {
    const run = document.querySelector('#run')
    run.click()
    run.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  function key(e) {
    if (
      !root.isConnected ||
      root.closest('[inert]') ||
      document.querySelector('dialog[open]') ||
      e.target.matches('input,textarea,select')
    )
      return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopImmediatePropagation()
      cancelDrag()
      choose(null)
      return
    }
    if (drag || pending) return
    const k = e.key.toLowerCase(),
      cmd = e.metaKey || e.ctrlKey
    if (cmd && (k === 'z' || k === 'y')) {
      e.preventDefault()
      action(k === 'y' || e.shiftKey ? 'redo' : 'undo').click()
    } else if (selected && (k === 'delete' || k === 'backspace')) {
      e.preventDefault()
      remove()
    } else if (selected && cmd && k === 'd') {
      e.preventDefault()
      action('duplicate').click()
    } else if (selected && k.startsWith('arrow')) {
      e.preventDefault()
      record()
      const delta = e.shiftKey ? 10 : 1
      selected.x += k === 'arrowright' ? delta : k === 'arrowleft' ? -delta : 0
      selected.y += k === 'arrowdown' ? delta : k === 'arrowup' ? -delta : 0
      position(selected)
      mark()
      refresh()
    }
  }
  const observer = new ResizeObserver(sizeView)
  observer.observe(paper)
  window.addEventListener('keydown', key, true)
  draw()
  load()
  return () => {
    stopped = true
    token++
    observer.disconnect()
    window.removeEventListener('keydown', key, true)
    base = null
    images.clear()
    sources.clear()
  }
}
