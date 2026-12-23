import { PDFDocument, rgb, degrees } from 'pdf-lib'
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
