import { PDFDocument, rgb, degrees, PDFPageLeaf, PDFStream } from 'pdf-lib'
import { blocks } from './pdf-text'
import { exportPDF } from './pdf-export'
const assert = (ok, label) => {
  if (!ok) throw Error('Éditeur PDF · ' + label)
}
export async function fixture() {
  const d = await PDFDocument.create()
  const page = d.addPage([612, 540]),
    navy = rgb(0.08, 0.15, 0.25),
    teal = rgb(0.05, 0.46, 0.43)
  const bold = await d.embedFont('Helvetica-Bold')
  const txt = (str, x, y, size, color = navy, strong = false) =>
    page.drawText(str, { x, y, size, color, font: strong ? bold : undefined })
  page.drawRectangle({ x: 38, y: 468, width: 26, height: 26, color: teal })
  txt('ATELIER     /     RIVAGE', 76, 476, 10, teal, true)
  txt('NOTE DE PROJET     01', 442, 476, 10, navy, true)
  txt('Jardin des Dunes', 38, 399, 36, navy, true)
  txt('Aménagement du sentier côtier', 40, 370, 16, teal)
  page.drawLine({
    start: { x: 40, y: 337 },
    end: { x: 572, y: 337 },
    thickness: 1,
    color: navy,
  })
  txt('Décisions de la réunion', 40, 295, 18, navy, true)
  txt('Le nouveau tracé respecte la végétation existante.', 40, 262, 14)
  txt('Visite du site le 16 septembre.', 40, 233, 14)
  txt('Livraison de la maquette le 22 septembre.', 40, 204, 14)
  txt('Budget prévisionnel', 40, 148, 13, teal, true)
  txt('12 500 euros', 40, 121, 18, navy, true)
  txt('Validation', 406, 148, 13, teal, true)
  page.drawLine({
    start: { x: 405, y: 72 },
    end: { x: 570, y: 72 },
    thickness: 1,
    color: teal,
  })
  const other = d.addPage([420, 612])
  other.setRotation(degrees(90))
  other.setCropBox(10, 20, 390, 540)
  other.drawText('Annexe', { x: 225, y: 90, size: 20, rotate: degrees(90) })
  await d.attach(new Uint8Array([4, 5, 6]), 'annexe.txt')
  return new File([await d.save()], 'Jardin des Dunes.pdf', {
    type: 'application/pdf',
  })
}
export async function checkPDF(api) {
  const file = await fixture(),
    src = await api.read(file)
  const page = await src.getPage(1)
  const items = await blocks(file, 1, page.getViewport({ scale: 1 }))
  const original = items.find((t) => t.text === '12 500 euros')
  assert(original, 'bloc de texte introuvable')
  const base = {
    page: 1,
    x: 40,
    y: 310,
    w: 165,
    h: 17,
    color: '#235add',
    weight: 2,
  }
  const edits = [
    { ...original, text: '13 700 euros', w: 150, h: 20 },
    {
      ...base,
      kind: 'text',
      x: 40,
      y: 480,
      text: '«\u202f1\u202f234,56 €\u202f»',
      size: 15,
      font: 'Helvetica',
    },
    { ...base, kind: 'highlight', color: '#ffdd23' },
    { ...base, kind: 'rect', x: 200 },
    {
      ...base,
      kind: 'pen',
      points: [
        [0, 0],
        [0.5, 0.4],
        [1, 1],
      ],
    },
    {
      ...base,
      kind: 'arrow',
      points: [
        [0, 0],
        [1, 1],
      ],
    },
    { ...base, kind: 'field', text: 'Contact', y: 475 },
    {
      ...base,
      kind: 'check',
      text: 'Validation',
      w: 18,
      h: 18,
      x: 380,
      y: 440,
    },
    { ...base, kind: 'text', text: 'Ajout', size: 15, page: 2, x: 45, y: 40 },
    {
      ...base,
      kind: 'rect',
      page: 2,
      color: '#ff0000',
      x: 90,
      y: 100,
      w: 75,
      h: 75,
      weight: 7,
    },
  ]
  const [bytes] = await exportPDF(file, edits, api)
  const edited = await PDFDocument.load(bytes)
  assert(edited.getForm().getFields().length === 2, 'champs non interactifs')
  const doc = await api.read(new Blob([bytes]))
  const strings = (await (await doc.getPage(1)).getTextContent()).items
    .map((t) => t.str)
    .join(' ')
  assert(
    strings.includes('13 700 euros') &&
      !strings.includes('12 500 euros') &&
      strings.includes('sentier'),
    'remplacement effectif',
  )
  assert(
    strings.includes('« 1 234,56 € »'),
    'espaces fines et prix en français',
  )
  console.log('PASS espaces fines insécables et montant en euros')
  const cv = await api.render(doc, 2, 1)
  const rgba = cv.getContext('2d').getImageData(90, 130, 1, 1).data
  assert(
    rgba[0] > 230 && rgba[1] < 40,
    'placement sur page recadrée et tournée',
  )
  const [masked] = await exportPDF(
    file,
    [...edits, { ...base, kind: 'mask', x: 20, y: 380, w: 220, h: 70 }],
    api,
  )
  const flat = await api.read(new Blob([masked]))
  assert(
    flat.numPages === 2 &&
      !(await flat.getAttachments()) &&
      !(await (await flat.getPage(1)).getTextContent()).items.length,
    'contenu restant sous le masque',
  )
  const pixels = (await api.render(flat, 1, 1))
    .getContext('2d')
    .getImageData(85, 410, 1, 1).data
  assert(
    pixels[0] === 0 && pixels[1] === 0 && pixels[2] === 0,
    'masquage absent',
  )
  for (const d of [doc, flat, src]) await d.loadingTask.destroy()
  console.log(
    'PASS remplacement vectoriel, champs, rotation, masquage et suppression des pièces jointes',
  )
}

export async function checkWorkbench() {
  const $ = (s) => document.querySelector(s)
  const step = (ms) => new Promise((r) => setTimeout(r, ms))
  const ready = async () => {
    for (let i = 0; i < 400; i++) {
      if ($('.wb-paper canvas')?.style.visibility === 'visible') return
      await step(25)
    }
    throw Error('Chargement éditeur PDF · ' + $('.wb-message')?.textContent)
  }
  await ready()
  const canvas = $('.wb-paper canvas')
  const mode = (k) => $('[data-mode="' + k + '"]').onclick()
  const act = (k) => $('[data-act="' + k + '"]').onclick()
  const prop = (k) => $('[data-prop="' + k + '"]')
  const set = (k, value) => {
    const input = prop(k)
    input.value = value
    input.dispatchEvent(new Event('input'))
  }
  function stroke(points, pad = canvas) {
    const r = pad.getBoundingClientRect()
    const [w, h] = pad === canvas ? [612, 540] : [840, 270]
    // La capture native ne s’applique pas aux événements synthétiques.
    const capture = pad.setPointerCapture
    pad.setPointerCapture = () => {}
    try {
      const send = (type, [x, y]) =>
        pad.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId: 1,
            button: 0,
            clientX: r.left + (x * r.width) / w,
            clientY: r.top + (y * r.height) / h,
          }),
        )
      send('pointerdown', points[0])
      for (const p of points.slice(1)) send('pointermove', p)
      send('pointerup', points.at(-1))
    } finally {
      pad.setPointerCapture = capture
    }
  }
  await mode('field')
  stroke([
    [35, 385],
    [185, 412],
  ])
  const name = prop('text').value
  act('duplicate')
  const copy = prop('text').value
  $('.wb-list button').click()
  act('duplicate')
  assert(
    new Set([name, copy, prop('text').value]).size === 3,
    'noms de champs dupliqués',
  )
  for (let i = 0; i < 3; i++) {
    act('undo')
    await ready()
  }
  await mode('check')
  stroke([[375, 375]])
  act('undo')
  await ready()
  act('redo')
  await ready()
  $('.wb-list button').click()
  set('text', 'Approuvé')
  assert(!$('[data-act=undo]').disabled, 'annulation inactive')
  act('delete')
  await mode('replace')
  stroke([[74, 412]])
  await ready()
  assert(
    prop('text')?.value === '12 500 euros',
    'sélection du texte sous le pointeur',
  )
  set('text', '13 700 euros')
  await mode('highlight')
  stroke([
    [39, 294],
    [237, 312],
  ])
  await mode('rect')
  stroke([
    [30, 365],
    [188, 431],
  ])
  set('color', '#11776d')
  stroke([
    [188, 431],
    [203, 435],
  ])
  assert(+prop('w').value > 169, 'redimensionnement')
  await mode('text')
  stroke([[396, 124]])
  set('text', 'VALIDÉ')
  set('color', '#127966')
  prop('bold').click()
  stroke([
    [409, 131],
    [451, 131],
  ])
  assert(+prop('x').value > 432, 'déplacement')
  await mode('signature')
  assert($('.wb-sign').open, 'zone de signature')
  stroke(
    [
      [60, 195],
      [175, 38],
      [153, 202],
      [242, 126],
      [299, 187],
      [360, 127],
      [401, 169],
      [467, 143],
      [500, 164],
      [770, 130],
    ],
    $('.wb-sign canvas'),
  )
  act('insert')
  act('undo')
  await ready()
  assert(
    document.querySelectorAll('.wb-list button').length === 4,
    'annulation',
  )
  act('redo')
  await ready()
  $('.wb-list button:last-child').click()
  set('w', 146)
  set('h', 48)
  set('x', 407)
  set('y', 412)
  await act('next')
  assert($('.wb-page').value === '2', 'navigation')
  await $('#run').onclick()
  assert(
    $('#out input')?.value === '2' && $('#out canvas'),
    'aperçu de la page courante',
  )
  console.log('PASS aperçu du résultat sur la page courante')
  await act('prev')
  assert(
    document.querySelectorAll('.wb-list button').length === 5,
    'rétablissement',
  )
  await $('#run').onclick()
  assert(
    $('#out a') && $('#out canvas'),
    'aperçu et téléchargement · ' + $('#msg').textContent,
  )
  const ask = window.confirm
  try {
    let prompts = 0
    window.confirm = () => {
      prompts++
      return false
    }
    $('#pick').addFiles([await fixture()])
    $('#files button').click()
    assert(
      prompts === 2 &&
        $('#out a') &&
        document.querySelectorAll('.wb-list button').length === 5,
      'perte du travail après remplacement annulé',
    )
  } finally {
    window.confirm = ask
  }
  stroke([[445, 131]])
  assert(prop('text')?.value === 'VALIDÉ', 'sélection après clic')
  $('.wb-list button').click()
  window.scrollTo(0, 0)
  $('.wb-side').scrollTo(0, 0)
  await step(450)
  console.log(
    'PASS éditeur PDF, sélection, correction, signature, historique, déplacement, taille et aperçu',
  )
}

export async function checkLayout({ pdf, read, render }) {
  await checkFormFormat({ pdf, read, render })
  const d = await PDFDocument.create()
  for (const angle of [0, 90, 180, 270]) {
    const page = d.addPage([300, 400])
    page.setRotation(degrees(angle))
    page.setCropBox(60, 80, 140, 220)
    page.drawRectangle({
      x: 0,
      y: 0,
      width: 300,
      height: 400,
      color: rgb(1, 0, 0),
    })
    page.drawRectangle({
      x: 60,
      y: 80,
      width: 140,
      height: 220,
      color: rgb(1, 1, 1),
    })
    page.drawRectangle({
      x: 60,
      y: 80,
      width: 35,
      height: 55,
      color: rgb(0, 0, 1),
    })
  }
  const f = new File([await d.save()], 'rotation.pdf')
  const [cropped] = await pdf(17, [f], ['10'])
  const box = (await PDFDocument.load(cropped)).getPage(0).getCropBox()
  assert(
    box.x === 70 && box.y === 90 && box.width === 120 && box.height === 200,
    'la découpe a réaffiché les marges',
  )
  const [resized] = await pdf(19, [f], ['A4'])
  const [grid] = await pdf(10, [f], ['4'])
  const [numbered] = await pdf(14, [f], ['1'])
  const nums = await read(new Blob([numbered]))
  for (const [bytes, scale] of [
    [resized, 1],
    [grid, 0.5],
  ]) {
    const doc = await read(new Blob([bytes]))
    for (let j = 0; j < 4; j++) {
      const page = await nums.getPage(j + 1)
      const vp = page.getViewport({ scale: 1 })
      const label = (await page.getTextContent()).items.find(
        (t) => t.str === String(j + 1),
      )
      const [x, y] = vp.convertToViewportPoint(...label.transform.slice(4))
      assert(
        Math.abs(x - vp.width / 2) < 10 && Math.abs(y - vp.height + 18) < 1,
        'numérotation latérale ou invisible',
      )
      const cv = await render(doc, scale === 1 ? j + 1 : 1, 1)
      const ctx = cv.getContext('2d')
      const ratio = Math.min(595 / vp.width, 842 / vp.height)
      const dx = (scale === 1 ? 0 : j % 2) * 595 * scale,
        dy = (scale === 1 ? 0 : Math.floor(j / 2)) * 842 * scale
      const [px, py] = vp.convertToViewportPoint(76, 104)
      const pixels = ctx.getImageData(0, 0, cv.width, cv.height).data
      const sx = Math.floor(dx + scale * (297.5 + (px - vp.width / 2) * ratio))
      const sy = Math.floor(dy + scale * (421 + (py - vp.height / 2) * ratio))
      const offset = 4 * (sx + sy * cv.width)
      assert(
        pixels[offset + 2] > 240 && pixels[offset] < 10,
        'orientation incorrecte ' + j * 90,
      )
      for (let k = 0; k < pixels.length; k += 4)
        if (pixels[k] > 220 && pixels[k + 1] < 30 && pixels[k + 2] < 30)
          throw Error('Marge hors cadre visible')
    }
    await doc.loadingTask.destroy()
  }
  await nums.loadingTask.destroy()
  console.log(
    'PASS découpe, numéros, redimensionnement et planche pour quatre rotations',
  )
}

async function checkFormFormat({ pdf, read, render }) {
  const source = await PDFDocument.create()
  const form = source.getForm()
  const first = source.addPage([300, 400])
  first.drawText('Document', { x: 40, y: 350, size: 15 })
  const client = form.createTextField('Client')
  client.addToPage(first, { x: 45, y: 200, width: 150, height: 32 })
  client.setText('Bonjour Plume')
  const second = source.addPage([400, 600])
  second.setCropBox(40, 70, 300, 450)
  second.setRotation(degrees(90))
  const consent = form.createCheckBox('Accord')
  consent.addToPage(second, { x: 100, y: 120, width: 24, height: 24 })
  consent.check()
  const f = new File([await source.save()], 'formulaire.pdf')
  for (const [format, w, h] of [
    ['A4', 595, 842],
    ['A3', 842, 1191],
    ['Lettre', 612, 792],
  ]) {
    const [data] = await pdf(19, [f], [format])
    const modified = await PDFDocument.load(data)
    const fields = modified.getForm()
    assert(
      fields.getFields().length === 2,
      'champs perdus après conversion ' + format,
    )
    assert(
      fields.getTextField('Client').getText() === 'Bonjour Plume' &&
        fields.getCheckBox('Accord').isChecked(),
      'valeurs perdues',
    )
    const doc = await read(new Blob([data]))
    try {
      const names = await doc.getFieldObjects()
      assert(names?.Client && names?.Accord, 'formulaire illisible')
      for (const n of [1, 2]) {
        const pg = await doc.getPage(n)
        const vp = pg.getViewport({ scale: 1 })
        assert(vp.width === w && vp.height === h, 'dimensions du formulaire')
        const widget = (await pg.getAnnotations()).find(
          (a) => a.subtype === 'Widget',
        )
        assert(widget, 'champ absent de la page ' + n)
        const [x0, y0, x1, y1] = vp.convertToViewportRectangle(widget.rect)
        const scale = Math.min(
          w / (n === 1 ? 300 : 450),
          h / (n === 1 ? 400 : 300),
        )
        const x = w / 2 + scale * (n === 1 ? 120 - 150 : 132 - 70 - 225)
        const y = h / 2 + scale * (n === 1 ? 200 - 216 : 112 - 40 - 150)
        assert(
          Math.abs((x0 + x1) / 2 - x) < 1 && Math.abs((y0 + y1) / 2 - y) < 1,
          'position du champ ' + n,
        )
        const c = await render(doc, n, 1)
        const pixels = c
          .getContext('2d')
          .getImageData(
            Math.min(x0, x1) + 5,
            Math.min(y0, y1) + 5,
            Math.abs(x0 - x1) - 10,
            Math.abs(y0 - y1) - 10,
          ).data
        assert(
          pixels.some((v, i) => i % 4 === 0 && v < 128),
          'valeur du champ invisible ' + n,
        )
      }
    } finally {
      await doc.loadingTask.destroy()
    }
    fields.getTextField('Client').setText('Après')
    fields.getCheckBox('Accord').uncheck()
    const checked = (await PDFDocument.load(await modified.save())).getForm()
    assert(
      checked.getTextField('Client').getText() === 'Après' &&
        !checked.getCheckBox('Accord').isChecked(),
      'édition après conversion',
    )
  }
  console.log(
    'PASS formulaires visibles et modifiables en A4, A3 et Lettre sur pages droites et tournées',
  )
}

export async function checkDocumentCopy({ pdf, read }) {
  const doc = await PDFDocument.create()
  doc.setTitle('Titre du document')
  doc.setAuthor('Mme Exemple')
  doc.setSubject('Assemblage')
  doc.addPage([300, 400])
  doc.addPage([450, 600])
  await doc.attach(new Uint8Array([5, 6, 7]), 'Annexe été.txt')
  const file = new File([await doc.save()], 'test.pdf')
  for (const order of ['1,2', '2,1', '2,2,1']) {
    const [data] = await pdf(0, [file], [order])
    const edited = await PDFDocument.load(data)
    assert(
      edited.getTitle() === 'Titre du document' &&
        edited.getAuthor() === 'Mme Exemple' &&
        edited.getSubject() === 'Assemblage',
      'informations du document modifiées',
    )
    assert(
      edited
        .getPages()
        .map((p) => (p.getWidth() === 300 ? 1 : 2))
        .join() === order,
      'ordre des pages incorrect',
    )
    const parsed = await read(new Blob([data]))
    try {
      const files = await parsed.getAttachments()
      assert(
        files?.['Annexe été.txt']?.content.join() === '5,6,7',
        'annexe absente ou incomplète',
      )
    } finally {
      await parsed.loadingTask.destroy()
    }
  }
  console.log(
    'PASS titre, auteur, sujet et pièce jointe après organisation et duplication',
  )
}

export async function checkFieldTransfer({ pdf, read }) {
  const d = await PDFDocument.create()
  const first = d.addPage([300, 400])
  const second = d.addPage([300, 400])
  first.drawText('Réservation', { x: 40, y: 350, size: 15 })
  const form = d.getForm()
  const field = form.createTextField('Client')
  field.addToPage(first, { x: 40, y: 190, width: 180, height: 28 })
  field.setText('Bonjour Plume')
  const check = form.createCheckBox('Accord')
  check.addToPage(second, { x: 50, y: 130, width: 24, height: 24 })
  check.check()
  const city = form.createTextField('Adresse.Ville')
  city.addToPage(second, { x: 70, y: 250, width: 150, height: 22 })
  city.setText('Paris')
  const file = new File([await d.save()], 'réservation.pdf')
  for (const [id, files, options, expected] of [
    [1, [file, file], [], 6],
    [0, [file], ['2,1'], 3],
    [0, [file], ['1,1,2'], 4],
    [6, [file], ['1'], 1],
    [4, [file], ['2'], 1],
    [7, [file], ['Inversé'], 3],
    [5, [file], [], 3],
  ]) {
    const [bytes] = await pdf(id, files, options)
    const doc = await PDFDocument.load(bytes)
    const out = doc.getForm()
    assert(
      out.getFields().length === expected,
      'nombre de champs après copie ' + id,
    )
    assert(
      out.getTextField('Client').getText() === 'Bonjour Plume',
      'valeur du champ copié',
    )
    if (expected > 1) {
      assert(out.getCheckBox('Accord').isChecked(), 'case cochée perdue')
      assert(
        out.getTextField('Adresse.Ville').getText() === 'Paris',
        'nom de champ imbriqué perdu',
      )
    }
    const parsed = await read(new Blob([bytes]))
    try {
      assert(
        (await parsed.getFieldObjects())?.Client,
        'champ non détecté dans le lecteur',
      )
      const widgets = []
      for (let i = 1; i <= parsed.numPages; i++) {
        const page = await parsed.getPage(i)
        widgets.push(
          ...(await page.getAnnotations()).filter(
            (a) => a.subtype === 'Widget',
          ),
        )
      }
      assert(
        new Set(widgets.map((a) => a.id)).size === expected,
        'références de champs partagées',
      )
    } finally {
      await parsed.loadingTask.destroy()
    }
    out.getTextField('Client').setText('Modifié')
    const after = (await PDFDocument.load(await doc.save())).getForm()
    assert(
      after.getTextField('Client').getText() === 'Modifié',
      'champ non éditable',
    )
    if (expected > 3)
      assert(
        after.getTextField('Client (2)').getText() === 'Bonjour Plume',
        'modification propagée à la copie',
      )
  }
  console.log(
    'PASS formulaires modifiables après fusion, organisation et extraction, copies indépendantes',
  )
}

export async function checkSheetForms({ pdf, read, render }) {
  const source = await PDFDocument.create()
  const form = source.getForm()
  for (let n = 0; n < 4; n++) {
    const page = source.addPage([340, 480])
    page.setRotation(degrees(90 * n))
    page.setCropBox(20, 40, 300, 400)
    const text = form.createTextField('Client ' + n)
    text.addToPage(page, {
      x: 60,
      y: 205,
      width: 170,
      height: 35,
      borderWidth: 0,
    })
    text.setText('Bonjour Plume')
    const box = form.createCheckBox('Accord ' + n)
    box.addToPage(page, { x: 80, y: 125, width: 35, height: 35 })
    box.check()
  }
  const file = new File([await source.save()], 'champs seuls.pdf')
  for (const count of [2, 4, 9]) {
    const [data] = await pdf(10, [file], [String(count)])
    const edited = await PDFDocument.load(data)
    const fields = edited.getForm()
    assert(fields.getFields().length === 8, 'champs perdus sur la planche')
    const doc = await read(new Blob([data]))
    try {
      assert(doc.numPages === Math.ceil(4 / count), 'nombre de planches')
      const cols = count === 2 ? 2 : Math.sqrt(count)
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p)
        const view = page.getViewport({ scale: 1 })
        const canvas = await render(doc, p, 2)
        const pixels = canvas
          .getContext('2d')
          .getImageData(0, 0, canvas.width, canvas.height).data
        const widgets = (await page.getAnnotations()).filter(
          (a) => a.subtype === 'Widget',
        )
        assert(
          widgets.length === Math.min(count, 4 - (p - 1) * count) * 2,
          'liaison entre feuille et champs',
        )
        for (const widget of widgets) {
          const id = Number(widget.fieldName.split(' ')[1])
          const [x0, y0, x1, y1] = view.convertToViewportRectangle(widget.rect)
          const x = Math.min(x0, x1),
            y = Math.min(y0, y1)
          const w = Math.abs(x0 - x1),
            h = Math.abs(y0 - y1)
          const cw = view.width / cols,
            ch = (view.height * cols) / count
          assert(
            Math.floor(x / cw) === id % cols &&
              Math.floor(y / ch) === Math.floor((id % count) / cols),
            'mauvaise cellule',
          )
          let ink = 0
          for (let j = Math.ceil(2 * y) + 3; j < 2 * (y + h) - 3; j++)
            for (let i = Math.ceil(2 * x) + 3; i < 2 * (x + w) - 3; i++)
              if (pixels[(j * canvas.width + i) * 4] < 170) ink++
          assert(
            ink > 3,
            'apparence invisible ' + widget.fieldName + ' / ' + count,
          )
          if (widget.fieldName.startsWith('Client')) {
            assert(
              widget.fieldValue === 'Bonjour Plume' && w > h === (id % 2 === 0),
              'contenu ou orientation',
            )
          } else
            assert(
              fields.getCheckBox(widget.fieldName).isChecked(),
              'case décochée',
            )
        }
      }
    } finally {
      await doc.loadingTask.destroy()
    }
    fields.getTextField('Client 1').setText('Modifié')
    fields.getCheckBox('Accord 2').uncheck()
    const result = (await PDFDocument.load(await edited.save())).getForm()
    assert(
      result.getTextField('Client 1').getText() === 'Modifié' &&
        !result.getCheckBox('Accord 2').isChecked(),
      'planche non modifiable',
    )
  }
  console.log(
    'PASS formulaires visibles et modifiables sur les planches de 2, 4 et 9 pages, quatre rotations',
  )
}

export async function checkAudit({ pdf, read, images }) {
  const wrap = (bytes) => new File([bytes], 'exemple.pdf')
  const d = await PDFDocument.create()
  const a = d.addPage([300, 400]),
    b = d.addPage([300, 400]),
    ctx = d.context
  a.drawText('Intro', { x: 40, y: 200 })
  b.drawText('Uniquement page B', { x: 40, y: 210 })
  const dest = [b.ref, 'Fit']
  for (const target of [
    { Dest: dest },
    { A: { S: 'GoTo', D: dest } },
    { Dest: ctx.obj('cible') },
  ]) {
    a.node.addAnnot(
      ctx.register(
        ctx.obj({
          Type: 'Annot',
          Subtype: 'Link',
          Rect: [20, 20, 90, 90],
          P: a.ref,
          ...target,
        }),
      ),
    )
  }
  d.catalog.set(ctx.obj('Dests'), ctx.obj({ cible: dest }))
  const file = wrap(
    (await pdf(11, [wrap(await d.save())], ['1 Ouverture\n2 Suite']))[0],
  )
  const stream = b.node.Contents().lookup(0).getContents()
  for (const [id, args] of [
    [4, ['2']],
    [6, ['1']],
    [0, ['1']],
    [0, ['2,1']],
    [0, ['1,2,1']],
  ]) {
    const [bytes] = await pdf(id, [file], args)
    const result = await PDFDocument.load(bytes)
    const doc = await read(wrap(bytes))
    try {
      const objects = result.context.enumerateIndirectObjects()
      assert(
        objects.filter(([, o]) => o instanceof PDFPageLeaf).length ===
          doc.numPages,
        'page cachée',
      )
      const pos = args[0].split(',').indexOf('1') + 1
      const links = await (await doc.getPage(pos || 1)).getAnnotations()
      const marks = (await doc.getOutline()) || []
      if (doc.numPages === 1) {
        assert(!links.length, 'lien vers une page absente')
        assert(
          !objects.some(
            ([, o]) =>
              o instanceof PDFStream &&
              String(o.getContents()) === String(stream),
          ),
          'contenu de page écartée',
        )
        if (id === 0)
          assert(
            marks.length === 1 && marks[0].title === 'Ouverture',
            'signet écarté',
          )
      } else {
        const target = args[0].split(',').indexOf('2')
        assert(links.length === 3 && marks.length === 2, 'signets et liens')
        for (const link of [...links, marks[1]])
          assert(
            (await doc.getPageIndex(link.dest[0])) === target,
            'mauvaise destination',
          )
      }
    } finally {
      await doc.destroy()
    }
  }
  console.log(
    'PASS liens internes, signets et absence du contenu de la page retirée',
  )
  const tagged = await PDFDocument.create()
  tagged.addPage()
  tagged.setAuthor('Ancien nom')
  const context = tagged.context
  const xml =
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" pdf:Author="Ancien nom" pdf:Keywords="conserver"><dc:creator><rdf:Seq><rdf:li>Ancien nom</rdf:li></rdf:Seq></dc:creator></rdf:Description></rdf:RDF></x:xmpmeta>'
  for (const kind of ['stream', 'flateStream']) {
    const packet = context[kind](new TextEncoder().encode(xml), {
      Type: 'Metadata',
      Subtype: 'XML',
    })
    const ref = tagged.catalog.get(context.obj('Metadata')) || context.nextRef()
    context.assign(ref, packet)
    tagged.catalog.set(context.obj('Metadata'), ref)
    const input = wrap(await tagged.save())
    for (const name of ['', 'Léa & Tom']) {
      const [data] = await pdf(18, [input], ['Été', name, 'Analyse'])
      const parsed = await read(wrap(data))
      try {
        const { info, metadata } = await parsed.getMetadata()
        assert(
          info.Author === name &&
            (metadata.get('dc:creator')?.[0] || '') === name,
          'auteur XMP',
        )
        assert(
          metadata.get('dc:title') === 'Été' &&
            metadata.get('dc:description') === 'Analyse',
          'titre et sujet XMP',
        )
        const raw = metadata.getRaw()
        assert(
          raw.includes('conserver') && !raw.includes('Ancien nom'),
          'autres propriétés XMP',
        )
        const result = await PDFDocument.load(data)
        assert(
          result.context
            .enumerateIndirectObjects()
            .filter(
              ([, obj]) =>
                obj instanceof PDFStream &&
                obj.dict.get(context.obj('Type')) === context.obj('Metadata'),
            ).length === 1,
          'ancien flux XMP conservé',
        )
      } finally {
        await parsed.destroy()
      }
    }
  }
  console.log(
    'PASS synchronisation XMP et propriétés classiques, effacement et remplacement',
  )
  const notes = await PDFDocument.create()
  for (let n = 0; n < 4; n++)
    notes.addPage([300, 400]).setRotation(degrees(90 * n))
  const [annotated] = await pdf(
    16,
    [wrap(await notes.save())],
    [],
    [1, 2, 3, 4].map((n) => [String(n), '40', '50', 'Rappel ' + n]),
  )
  for (const count of [2, 4, 9]) {
    const [data] = await pdf(10, [wrap(annotated)], [String(count)])
    const doc = await read(wrap(data))
    try {
      const found = []
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const view = page.getViewport({ scale: 1 })
        const cols = count === 2 ? 2 : Math.sqrt(count)
        for (const note of await page.getAnnotations()) {
          const n = Number(note.contentsObj.str.split(' ')[1]) - 1
          const [x, y] = view.convertToViewportPoint(note.rect[0], note.rect[1])
          assert(
            Math.floor((x * cols) / view.width) === n % cols &&
              Math.floor((y * count) / (cols * view.height)) ===
                Math.floor((n % count) / cols),
            'position de note',
          )
          found.push(note.contentsObj.str)
        }
      }
      assert(
        found.join(',') === 'Rappel 1,Rappel 2,Rappel 3,Rappel 4',
        'notes perdues',
      )
    } finally {
      await doc.destroy()
    }
  }
  console.log('PASS notes sur les planches de 2, 4 et 9 pages tournées')
  const [text] = await pdf(
    21,
    [new File(['E\u0301le\u0300ve 1\u202f234,56 €'], 'accent.txt')],
    [],
  )
  const txtDoc = await read(wrap(text))
  try {
    const content = await (await txtDoc.getPage(1)).getTextContent()
    assert(
      content.items
        .map((x) => x.str)
        .join('')
        .includes('Élève 1 234,56 €'),
      'accents décomposés',
    )
  } finally {
    await txtDoc.destroy()
  }
  console.log('PASS accents décomposés et espaces fines dans le TXT converti')
  const pattern = document.createElement('canvas')
  pattern.width = 320
  pattern.height = 180
  const paint = pattern.getContext('2d')
  paint.fillStyle = 'white'
  paint.fillRect(0, 0, 320, 180)
  paint.fillStyle = 'black'
  for (let i = 0; i < 320; i += 2) paint.fillRect(i, 0, 1, 180)
  const image = new File(
    [await new Promise((resolve) => pattern.toBlob(resolve))],
    'motif.png',
  )
  for (const preview of [true, false]) {
    const [png] = await images(3, [image], ['85,3', '100'], preview)
    const result = await createImageBitmap(png)
    assert(result.width === 273 && result.height === 180, 'taille du recadrage')
    paint.drawImage(result, 0, 0)
    result.close()
    const row = paint.getImageData(0, 0, 273, 1).data
    assert(
      row.every(
        (x, k) => k % 4 === 3 || x === (Math.floor(k / 4) % 2 ? 0 : 255),
      ),
      'recadrage flou',
    )
  }
  console.log('PASS recadrage impair sans lissage en aperçu et export')
}

export async function check145({ pdf, read, images, render }) {
  const wrap = (bytes) => new File([bytes], 'source.pdf')
  const d = await PDFDocument.create()
  d.addPage([300, 400]).drawText('A')
  d.addPage([300, 400]).drawText('B')
  d.addPage([300, 400])
  d.setTitle('Titre')
  d.setAuthor('Alice')
  await d.attach(new Uint8Array([95, 38, 12]), 'archive.txt')
  const source = wrap(
    (await pdf(11, [wrap(await d.save())], ['1 Ouverture\n2 Suite']))[0],
  )
  for (const [id, args] of [
    [5, []],
    [7, ['Inversé']],
    [4, ['3']],
  ]) {
    const [res] = await pdf(id, [source], args)
    const doc = await read(wrap(res))
    try {
      const m = await doc.getMetadata(),
        marks = await doc.getOutline()
      assert(
        doc.numPages === (id === 7 ? 3 : 2) &&
          m.info.Title === 'Titre' &&
          m.info.Author === 'Alice',
        'propriétés perdues',
      )
      assert(
        marks?.length === 2 &&
          (await doc.getPageIndex(marks[0].dest[0])) === (id === 7 ? 2 : 0),
        'signet invalide',
      )
      assert(
        String((await doc.getAttachments())?.['archive.txt']?.content) ===
          '95,38,12',
        'annexe manquante',
      )
    } finally {
      await doc.destroy()
    }
  }
  console.log(
    'PASS propriétés, signets et annexes après tri et suppression de pages',
  )
  const overlay = await PDFDocument.create(),
    page = overlay.addPage([300, 400])
  const field = overlay.getForm().createTextField('Client')
  field.setText('Bonjour Plume')
  field.addToPage(page, { x: 10, y: 215, width: 222, height: 40 })
  const noted = wrap(
    (
      await pdf(16, [wrap(await overlay.save())], ['1', '10', '22', 'Une note'])
    )[0],
  )
  const base = await PDFDocument.create()
  for (const angle of [0, 90, 180, 270])
    base.addPage([350, 500]).setRotation(degrees(angle))
  const [result] = await pdf(15, [wrap(await base.save()), noted], [])
  const merged = await PDFDocument.load(result)
  assert(
    merged.getForm().getFields().length === 4,
    'copie des champs superposés',
  )
  const doc = await read(wrap(result))
  try {
    for (let n = 1; n <= 4; n++) {
      const p = await doc.getPage(n),
        notes = await p.getAnnotations()
      assert(
        notes.some((x) => x.contentsObj?.str === 'Une note') &&
          notes.some((x) => x.fieldValue === 'Bonjour Plume'),
        'note ou champ absent',
      )
      const canvas = await render(doc, n, 1)
      const pixels = canvas
        .getContext('2d')
        .getImageData(0, 0, canvas.width, canvas.height).data
      assert(
        pixels.filter((v, k) => k % 4 === 0 && v < 220).length > 250,
        'superposition blanche',
      )
    }
  } finally {
    await doc.destroy()
  }
  console.log('PASS superposition de champs et notes sur quatre orientations')
  const textOf = async (data) => {
    const parsed = await read(wrap(data))
    try {
      return (await (await parsed.getPage(1)).getTextContent()).items
        .map((item) => item.str)
        .join('')
        .normalize('NFC')
    } finally {
      await parsed.destroy()
    }
  }
  const value = 'Élodie Łódź – Αθήνα – 東京'
  for (const [id, files, params] of [
    [21, [new File([value], 'nom.txt')], []],
    [27, [], [value, 'Comptabilité', 'Candidature']],
  ]) {
    const [data] = await pdf(id, files, params)
    const actual = await textOf(data)
    for (const name of ['Élodie', 'Łódź', 'Αθήνα', '東京'])
      assert(actual.includes(name), 'caractères manquants ' + name)
  }
  console.log(
    'PASS noms internationaux dans le TXT et la lettre de candidature',
  )
  const receipt = document.createElement('canvas')
  receipt.width = 1200
  receipt.height = 480
  const pen = receipt.getContext('2d')
  pen.fillStyle = 'white'
  pen.fillRect(0, 0, 1200, 480)
  pen.fillStyle = 'black'
  pen.font = '64px Arial'
  for (const [index, line] of [
    'Prix 450 € TTC',
    'Total 1 200 €',
    'Montant 350 €',
    'Paiement : 50 €',
  ].entries())
    pen.fillText(line, 45, 95 + 105 * index)
  const image = new File(
    [await new Promise((ok) => receipt.toBlob(ok))],
    'reçu.png',
  )
  const receiptFile = wrap((await pdf(23, [image], []))[0])
  const [plain] = await pdf(25, [receiptFile], ['TXT'])
  const [searchable] = await pdf(25, [receiptFile], ['PDF consultable'])
  const countEuros = (text) => text.split('€').length - 1
  assert(
    countEuros(plain) > 0 &&
      countEuros(plain) === countEuros(await textOf(searchable)),
    'symbole euro OCR',
  )
  console.log(
    'PASS conservation des symboles € reconnus dans le PDF consultable',
  )
  const [rotated] = await pdf(3, [source], ['1-2,2', '90'])
  assert(
    (await PDFDocument.load(rotated))
      .getPages()
      .map((p) => p.getRotation().angle)
      .join(',') === '90,90,0',
    'rotation double',
  )
  for (const v of ['1,5', '2.1', '-1', '']) {
    let rejected = false
    try {
      await pdf(14, [source], [v])
    } catch (e) {
      rejected = e.message.includes('entier')
    }
    assert(rejected, 'numéro initial non entier')
  }
  assert(
    (await textOf((await pdf(14, [source], ['0']))[0])).includes('0'),
    'premier numéro zéro',
  )
  console.log('PASS rotation sans doublons et numérotation entière')
  const colour = document.createElement('canvas')
  colour.width = 320
  colour.height = 180
  const colourCtx = colour.getContext('2d', { willReadFrequently: true })
  for (const alpha of [255, 128]) {
    colourCtx.clearRect(0, 0, 320, 180)
    colourCtx.fillStyle = alpha === 255 ? 'red' : '#ff000080'
    colourCtx.fillRect(0, 0, 320, 180)
    const solid = new File(
      [await new Promise((ok) => colour.toBlob(ok))],
      'rouge.png',
    )
    for (const preview of [true, false]) {
      const [out] = await images(8, [solid], ['8'], preview)
      const result = await createImageBitmap(out)
      colourCtx.clearRect(0, 0, 320, 180)
      colourCtx.drawImage(result, 0, 0)
      result.close()
      const pixels = colourCtx.getImageData(0, 0, 320, 180).data
      assert(
        pixels.every((x, k) => k % 4 !== 3 || Math.abs(x - alpha) <= 1),
        'opacité du flou',
      )
    }
  }
  console.log('PASS flou sans halo, entrée opaque et semi-transparente')
}

export async function check146({ pdf, read, images }) {
  const wrap = (bytes) => new File([bytes], 'test.pdf')
  async function fixture(n) {
    const d = await PDFDocument.create()
    for (let i = 0; i < n; i++) d.addPage().drawText('Page ' + i)
    await d.attach(new Uint8Array([n]), 'budget.txt')
    const raw = await PDFDocument.load(await d.save())
    const k = raw.context
    const names = raw.catalog
      .lookup(k.obj('Names'))
      .lookup(k.obj('EmbeddedFiles'))
      .lookup(k.obj('Names'))
    names.set(0, names.lookup(0).constructor.fromText('Annexe'))
    return wrap(
      (
        await pdf(
          11,
          [wrap(await raw.save())],
          [
            Array.from({ length: n }, (_, i) => i + 1 + ' Entrée ' + i).join(
              '\n',
            ),
          ],
        )
      )[0],
    )
  }
  const [one, two, three] = await Promise.all([1, 2, 3].map(fixture))
  for (const id of [1, 27]) {
    const start = id === 27 ? 1 : 0
    const [result] = await pdf(
      id,
      [two, three],
      ['Nom', 'Poste', 'Candidature'],
    )
    const doc = await read(wrap(result))
    try {
      const marks = await doc.getOutline()
      assert(
        doc.numPages === 5 + start && marks?.length === 5,
        'fusion des signets',
      )
      for (const [j, mark] of marks.entries())
        assert(
          (await doc.getPageIndex(mark.dest[0])) === j + start,
          'destination après fusion',
        )
      const files = await doc.getAttachments()
      assert(
        Object.keys(files).length === 2 &&
          Object.values(files)
            .map((f) => f.content[0])
            .sort()
            .join() === '2,3',
        'fusion des annexes',
      )
    } finally {
      await doc.destroy()
    }
  }
  console.log(
    'PASS signets et annexes homonymes dans la fusion et la candidature',
  )
  for (const files of [
    [one, three],
    [three, two],
    [three, one],
    [two, two],
  ]) {
    let blocked = false
    try {
      await pdf(15, files, [])
    } catch (e) {
      if (!e.message.includes('même longueur')) throw e
      blocked = true
    }
    assert(
      blocked ===
        (files[1] === three || (files[0] === three && files[1] === two)),
      'superposition de longueurs différentes',
    )
  }
  for (const i of [12, 16, 20]) {
    let blocked = false
    try {
      await pdf(i, [two], ['1,5', '10', '10', 'Essai', '16'])
    } catch (e) {
      blocked = e.message.includes('entier')
    }
    assert(blocked, 'numéro de page décimal')
  }
  console.log('PASS superposition sans troncature et numéro de page entier')
  const [zip] = await pdf(9, [one], [])
  const archive = await (await import('jszip')).default.loadAsync(zip)
  assert(
    (await archive.file('budget.txt').async('uint8array'))[0] === 1,
    'nom de pièce jointe',
  )
  console.log('PASS extension de la pièce jointe distincte du libellé PDF')
  const txtItems = async (data) => {
    const [out] = await pdf(21, [new File([data], 'colonnes.txt')], [])
    const parsed = await read(wrap(out))
    try {
      return (await (await parsed.getPage(1)).getTextContent()).items
    } finally {
      await parsed.destroy()
    }
  }
  const columns = await txtItems('Nom\tPrix\rABC     350\r\nXY\t200')
  const positions = columns
    .filter((item) => ['Prix', '350', '200'].includes(item.str))
    .map((item) => item.transform)
  assert(
    positions.length === 3 &&
      positions.every((t) => Math.abs(t[4] - positions[0][4]) < 1) &&
      positions[2][5] < positions[1][5] &&
      positions[1][5] < positions[0][5],
    'espaces, tabulations et retours',
  )
  for (const txt of [
    'Café €',
    new Uint8Array([67, 97, 102, 233, 32, 128]),
    new Uint8Array([255, 254, 67, 0, 97, 0, 102, 0, 233, 0, 32, 0, 172, 32]),
  ]) {
    assert(
      (await txtItems(txt))
        .map((it) => it.str)
        .join('')
        .includes('Café €'),
      'encodage TXT',
    )
  }
  console.log(
    'PASS colonnes TXT, retours CR et CRLF, UTF-8, UTF-16 et Windows-1252',
  )
  const panorama = document.createElement('canvas')
  panorama.width = 32000
  panorama.height = 24
  const g = panorama.getContext('2d', { willReadFrequently: true })
  g.fillStyle = 'red'
  g.fillRect(0, 0, 32000, 24)
  const wide = new File(
    [await new Promise((ok) => panorama.toBlob(ok))],
    'large.png',
  )
  const [blur] = await images(8, [wide], ['96'])
  const bitmap = await createImageBitmap(blur)
  assert(bitmap.width === 32000 && bitmap.height === 24, 'taille du panorama')
  g.clearRect(0, 0, 32000, 24)
  g.drawImage(bitmap, 0, 0)
  bitmap.close()
  const row = g.getImageData(0, 0, 32000, 1).data
  assert(
    row.every((x, k) => (k % 4 === 0 || k % 4 === 3 ? x >= 254 : x === 0)),
    'raccord du flou',
  )
  console.log('PASS flou du panorama de 32 000 pixels sans raccord visible')
}
