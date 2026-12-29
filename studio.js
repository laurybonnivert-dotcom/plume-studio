import { syncMetadata, metadataValues } from './pdf-metadata'
import {
  PDFDocument as PDF,
  PDFPage,
  degrees,
  rgb,
  PDFName,
  PDFHexString,
} from 'pdf-lib'
import * as js from 'pdfjs-dist/legacy/build/pdf.mjs'
import Zip from 'jszip'
import { createWorker } from 'tesseract.js'
import { wordPage, writeWord, wordToPdf } from './word'
import { inspect, picture, decodeText } from './preview'
import { arrange, edit } from './editor'
import { workbench } from './pdf-workbench'
import { exportPDF, standardText } from './pdf-export'
import { resizePage } from './pdf-format'
import { pageTransfer, placeWidget, mergedFiles } from './pdf-pages'
import {
  checkPDF,
  fixture,
  checkWorkbench,
  checkLayout,
  checkDocumentCopy,
  checkFieldTransfer,
  checkSheetForms,
  checkAudit,
  check145,
  check146,
} from './pdf-tests'
import { workspace } from './workspace'
import { hasDraft, storeDraft, recover, clearDraft } from './drafts'
let cleanup = () => {}
nativePDF.progress((message) => {
  if ($('#msg') && busy) msg(message)
})
import { Document, Paragraph, Packer } from 'docx'
import { createIcons, icons } from 'lucide'
js.GlobalWorkerOptions.workerSrc = new URL(
  'pdf.worker.min.mjs',
  location.href,
).href
const $ = (s) => document.querySelector(s),
  el = (tag, txt) =>
    Object.assign(document.createElement(tag), { textContent: txt }),
  icon = (x) => '<b data-lucide="' + x + '"></b>',
  draw = () => createIcons({ icons, attrs: { width: 21, height: 21 } })
const lists = [
  [
    [
      'Organiser',
      'Organiser les pages|Files',
      'Fusionner|Combine',
      'Diviser|Scissors',
      'Rotation|RotateCw',
      'Supprimer des pages|Trash2',
      'Retirer les pages blanches|Eraser',
      'Extraire des pages|Copy',
      'Trier les pages|ListOrdered',
      'Extraire les images|Images',
      'Pièces jointes|Paperclip',
      'Pages par feuille|Grid2x2',
      'Modifier les signets|Bookmark',
    ],
    [
      'Modifier',
      'Ajouter du texte|Type',
      'Filigrane|Droplets',
      'Numéroter|Hash',
      'Superposer|Layers',
      'Annoter|Highlighter',
      'Recadrer|Crop',
      'Métadonnées|Info',
      'Format de page|Scaling',
      'Champ de formulaire|TextCursorInput',
    ],
    [
      'Convertir et créer',
      'Convertir en PDF|FileInput',
      'Exporter le texte|FileOutput',
      'Images en PDF|ImagePlus',
      'PDF en images|Images',
      'OCR bilingue|ScanText',
      'Compresser|Minimize2',
      'Dossier de candidature|Briefcase',
      'Capture d’écran|Monitor',
      'Scanner ou photo|Camera',
    ],
    ['Édition avancée', 'Éditeur PDF avancé|file-pen-line'],
  ],
  [
    [
      'Transformer',
      'Convertir|RefreshCw',
      'Compresser|Minimize2',
      'Redimensionner|Scaling',
      'Recadrer|Crop',
      'Rotation|RotateCw',
      'Miroir|FlipHorizontal',
    ],
    [
      'Retoucher',
      'Réglages de lumière|Sun',
      'Noir et blanc|Contrast',
      'Flouter|Blend',
      'Filigrane|Type',
      'Assembler|GalleryVertical',
      'Images en PDF|FileImage',
      'Lire le texte · OCR|ScanText',
    ],
  ],
  [
    [
      'Montage',
      'Découper|Scissors',
      'Assembler|Combine',
      'Recadrer|Crop',
      'Rotation|RotateCw',
      'Vitesse|Gauge',
      'Inverser|Rewind',
    ],
    [
      'Exporter',
      'Convertir|RefreshCw',
      'Compresser|Minimize2',
      'Redimensionner|Scaling',
      'Extraire le son|AudioLines',
      'Couper le son|VolumeX',
      'Extraire une image|Camera',
      'Créer un GIF|Film',
      'Noir et blanc|Contrast',
    ],
  ],
]
const names = ['PDF', 'Images', 'Vidéos']
let tab = 0,
  files = [],
  url,
  stream,
  busy = false
function leave() {
  if (busy) return false
  cleanup()
  cleanup = () => {}
  window.scrollTo(0, 0)
  stream?.getTracks().forEach((x) => x.stop())
  files = []
  URL.revokeObjectURL(url)
  return true
}
const dashboard = workspace(lists, names, draw, leave, (tool) => {
  tab = tool.t
  openTool(tool.id, tool.label, tool.icon, true)
})
function home(t) {
  if (typeof t === 'number') tab = t
  dashboard.show(t)
}
window.addEventListener('beforeunload', () => cleanup())
onkeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') $('#q').focus()
  if (document.querySelector('dialog[open]')) return
  if (e.key === 'Escape' && !$('.wb')) home()
  if (
    !busy &&
    (e.ctrlKey || e.metaKey) &&
    !e.target.matches('input,textarea,select') &&
    $('#page-undo')
  ) {
    const key = e.key.toLowerCase()
    if (key === 'z' || key === 'y') {
      e.preventDefault()
      $(key === 'y' || e.shiftKey ? '#page-redo' : '#page-undo').click()
    }
  }
}
ondragover = (e) => e.preventDefault()
ondrop = (e) => {
  e.preventDefault()
  if ($('#pick') && !busy) $('#pick').addFiles(e.dataTransfer.files)
}
const range = 'Pages dans l’ordre souhaité (ex. 3, 1-2, 5) =1',
  ang = 'Angle=90|180|270',
  pos = 'Page=1;X depuis la gauche (%)=10;Y depuis le haut (%)=20',
  fmt = 'Format=PNG|JPEG|WebP',
  size = 'Largeur en pixels=1280',
  time = 'Début (secondes)=0;Durée (secondes)=5',
  crop = 'Largeur conservée (%)=80;Hauteur conservée (%)=80'
const params = [
  [
    range,
    '',
    '',
    'Pages (vide pour toutes)=;' + ang,
    range,
    '',
    range,
    'Ordre=Inversé|Impair puis pair|Pair puis impair',
    '',
    '',
    'Grille=2|4|9',
    'Signets à remplacer, un par ligne (page puis titre)=~1 Introduction',
    pos + ';Texte=Votre texte;Taille=16',
    'Texte=CONFIDENTIEL',
    'Premier numéro (entier)=1',
    '',
    pos + ';Note=À vérifier',
    'Marge à retirer sur chaque bord (points)=20',
    'Titre=;Auteur=;Sujet=',
    'Format=A4|A3|Lettre',
    pos + ';Nom du champ=Nom',
    '',
    'Format=DOCX|TXT',
    '',
    'Format=PNG|JPEG;Échelle=2|1|3',
    'Sortie=PDF consultable|TXT',
    'Qualité=Sans perte|Équilibrée|Maximale compression|Haute fidélité',
    'Nom et prénom=;Poste=;Lettre de motivation=~',
    '',
    '',
    '',
  ],
  [
    fmt,
    'Qualité JPEG (%)=70',
    size,
    crop,
    ang,
    'Axe=Horizontal|Vertical',
    'Luminosité (%)=115;Contraste (%)=110',
    '',
    'Rayon (px)=8',
    'Texte=© Plume',
    'Direction=Vertical|Horizontal',
    '',
    '',
  ],
  [
    time,
    'Cadre=Paysage|Portrait|Carré',
    crop,
    ang,
    'Facteur=2|0.5|1.5',
    '',
    'Format=MP4|WebM|MOV|MKV',
    'Compression=Équilibrée|Forte|Légère',
    size,
    'Format=MP3|WAV',
    '',
    'Position (secondes)=0',
    time,
    '',
  ],
]
const msg = (s) => {
  if ($('#msg')) $('#msg').textContent = s
}
function openTool(i, title, ic, resume = false) {
  if (busy) return
  if (!resume) leave()
  const draftKey = tab + '-' + i
  $('article').className = 'toolView'
  const multi = tab === 0 ? [1, 15, 23, 27].includes(i) : tab === 1 || i === 1
  const accept =
    tab === 2
      ? '.mp4,.mov,.avi,.mkv,.webm,.m4v'
      : tab === 1 || [23, 29].includes(i)
        ? 'image/*'
        : i === 21
          ? '.txt,.docx,image/*'
          : '.pdf'
  const hint =
    tab === 0
      ? {
          0: 'Glissez les vignettes pour déplacer les pages. Utilisez + pour les dupliquer et × pour les retirer.',
          12: 'Cliquez sur la page pour placer le texte. Ajoutez plusieurs éléments avant de vérifier le résultat.',
          16: 'Cliquez pour positionner une note. Le PDF affichera une icône de commentaire.',
          20: 'Placez chaque champ sur la page et donnez-lui un nom unique.',
          1: 'Ajoutez au moins deux PDF. Les signets et les pièces jointes seront conservés.',
          5: 'Seules les pages entièrement blanches sans texte ni annotation sont retirées. Vérifiez le résultat avant de l’enregistrer.',
          18: 'Les informations existantes sont préremplies. Videz un champ pour effacer sa valeur.',
          11: 'Remplace les signets par une liste simple.',
          15: 'Choisissez deux PDF de même longueur, ou une seule page en deuxième position pour la répéter sur toutes les pages. Les champs et les notes sont conservés.',
          21: 'TXT, DOCX (titres, images, tableaux) ou image.',
          22: 'Word conserve les sauts de page et les tailles de texte approximatives. Pour un scan, utilisez OCR.',
          26: 'Le mode sans perte conserve le texte et les liens. Les autres modes transforment les pages en images JPEG.',
          27: 'Ajoutez votre CV et vos justificatifs PDF après la lettre. Vérifiez aussi leurs pièces jointes avant tout envoi.',
          28: 'Capture le premier écran après avoir masqué la fenêtre.',
          30: 'Ouvrez un PDF pour corriger son texte, ajouter des éléments, remplir ou signer le document.',
          29: 'Numérisez avec l’utilitaire du système, puis ajoutez l’image enregistrée.',
        }[i] || ''
      : tab === 1
        ? 'PNG, JPEG, WebP et autres images lisibles. Recadrage centré.'
        : i === 1
          ? 'Les clips sont adaptés au format choisi. Des bandes noires complètent le cadre si nécessaire.'
          : i === 5
            ? 'Réservé aux clips courts. Le traitement utilise beaucoup de mémoire.'
            : 'MP4, MOV, MKV, AVI ou WebM. Recadrage centré.'
  $('article').innerHTML =
    '<button id=back>← Tous les outils</button><h1>' +
    title +
    '</h1><p>' +
    hint +
    '</p><section><div id=extra></div><input hidden type=file id=pick accept="' +
    accept +
    '" ' +
    (multi ? 'multiple' : '') +
    '><button class=drop>' +
    icon('upload') +
    ' Déposer ou choisir ' +
    (multi ? 'des fichiers' : 'un fichier') +
    '</button><div id=files></div><div id=options></div><div id=view></div><button id=run class=primary>Créer le résultat →</button><p id=msg role=status></p><div id=out></div></section>'
  $('#back').onclick = () => home()
  $('#back').textContent = '← Retour'
  const saveLabel = el(
    'small',
    localStorage.getItem('plume.persist') === 'off'
      ? 'Session uniquement'
      : 'Sauvegarde locale automatique',
  )
  saveLabel.id = 'draft-status'
  const top = el('div', '')
  top.className = 'toolTop'
  $('#back').before(top)
  top.append($('#back'), saveLabel)
  draw()
  const inputs = (params[tab][i] || '')
    .split(';')
    .filter(Boolean)
    .map((s) => {
      const [key, v] = s.split('='),
        l = el('label', key),
        f = el(
          v.includes('|') ? 'select' : v.startsWith('~') ? 'textarea' : 'input',
          '',
        )
      if (f.tagName === 'SELECT')
        v.split('|').forEach((o) => f.add(new Option(o, o)))
      else f.value = v.replace(/^~/, '')
      l.append(f)
      $('#options').append(l)
      return f
    })
  let showWidth
  if (tab === 2 && i === 8) {
    const note = el('small', '')
    note.id = 'width-result'
    note.setAttribute('role', 'status')
    inputs[0].setAttribute('aria-describedby', note.id)
    inputs[0].parentElement.append(note)
    showWidth = () => {
      const width = Number(inputs[0].value.trim().replace(',', '.'))
      const actual = 2 * Math.round(width / 2)
      note.textContent =
        width >= 2 && width <= 8192
          ? 'Largeur de sortie : ' +
            actual +
            ' px' +
            (actual !== width ? ' (arrondie à un nombre pair)' : '')
          : 'Indiquez une largeur entre 2 et 8 192 pixels.'
    }
    inputs[0].addEventListener('input', showWidth)
    showWidth()
  }
  const pick = $('#pick')
  $('.drop').onclick = () => pick.click()
  const saved = [],
    stage = $('#view'),
    out = $('#out'),
    original = el('div', ''),
    edited = el('div', '')
  const isEditor = !tab && [12, 16, 20].includes(i),
    isGrid = !tab && i === 0,
    isMetadata = !tab && i === 18
  const run = $('#run'),
    cancel = el('button', 'Annuler'),
    trial = el('button', 'Aperçu · 6 s')
  const actions = el('div', '')
  actions.className = 'tools actions'
  run.before(actions)
  if (tab === 2) {
    actions.append(trial)
    run.textContent = 'Exporter…'
    trial.onclick = () => processFiles(true)
    cancel.onclick = () => nativePDF.cancel()
  } else run.textContent = 'Aperçu du résultat'
  const progress = el('progress', '')
  progress.hidden = true
  progress.setAttribute('aria-label', 'Progression du traitement')
  if (tab !== 2)
    cancel.onclick = () => {
      if (job) {
        job.cancelled = true
        cancel.disabled = true
        msg('Arrêt après l’étape en cours…')
      }
    }
  actions.append(run, cancel, progress)
  cancel.hidden = true
  let before = () => {},
    after = () => {},
    generation = 0,
    version = 0,
    timer,
    selected = 0
  let metaEdits = isMetadata ? [false, false, false] : undefined,
    metadataReady,
    pdfPage,
    orderReady,
    dirty = false,
    saveTimer,
    restoring = false
  const flush = () => {
    clearTimeout(saveTimer)
    if (!dirty || restoring || !pick.isConnected) return
    try {
      const ok = storeDraft(
        draftKey,
        files,
        inputs,
        saved,
        selected,
        pdfPage,
        metaEdits,
      )
      saveLabel.textContent = ok
        ? '✓ Brouillon enregistré sur cet appareil'
        : 'Brouillon en mémoire pour cette session'
      dirty = false
    } catch {
      saveLabel.textContent = 'Sauvegarde indisponible'
    }
  }
  function change() {
    if (restoring || !pick.isConnected) return
    dirty = true
    saveLabel.textContent = 'Enregistrement…'
    clearTimeout(saveTimer)
    saveTimer = setTimeout(flush, 350)
  }
  if (isMetadata)
    inputs.forEach((f, j) =>
      f.addEventListener('input', () => {
        metaEdits[j] = true
      }),
    )
  $('#options').addEventListener('input', change)
  stage.addEventListener('draft-change', () => {
    resetOutput()
    change()
  })
  cleanup = () => {
    flush()
    generation++
    version++
    clearTimeout(timer)
    before()
    after()
  }
  function resetOutput() {
    version++
    after()
    after = () => {}
    URL.revokeObjectURL(url)
    out.replaceChildren()
    edited.replaceChildren()
    edited.hidden = true
  }
  const canReplace = () =>
    !saved.length ||
    confirm(
      'Retirer le PDF et ses modifications de cet atelier ? Le brouillon sera remplacé. Enregistrez le résultat avant de continuer. Le fichier original sera conservé.',
    )
  async function display(restore = false) {
    const seq = ++generation
    before()
    before = () => {}
    resetOutput()
    if (isGrid) {
      orderReady = null
      inputs[0].disabled = true
      // An empty saved order means all pages, even if the user leaves during loading.
      if (!restore) inputs[0].value = ''
    }
    if (!restore) {
      saved.length = 0
      pdfPage = undefined
      if (isMetadata) {
        metaEdits.fill(false)
        inputs.forEach((f) => {
          f.value = ''
        })
      }
      change()
    }
    $('#files').replaceChildren()
    const gifs = files.filter(
      (f) => f.type === 'image/gif' || /\.gif$/i.test(f.name),
    )
    if (gifs.length) {
      const warning = el(
        'p',
        'GIF · Si votre fichier est animé, seule la première image sera traitée. Le résultat sera fixe.',
      )
      warning.setAttribute('role', 'status')
      warning.className = 'gifNotice'
      $('#files').append(warning)
    }
    stage.replaceChildren()
    msg('')
    selected = Math.min(selected, Math.max(0, files.length - 1))
    files.forEach((f, j) => {
      const row = el('div', '')
      for (const [s, k, label] of [
        ['↑', j - 1, 'Monter'],
        ['↓', j + 1, 'Descendre'],
        ['×', -1, 'Retirer'],
      ]) {
        if (s !== '×' && !files[k]) continue
        const b = el('button', s)
        b.title = label + ' ' + f.name
        b.setAttribute('aria-label', b.title)
        b.onclick = () => {
          if (busy || (s === '×' && !canReplace())) return
          files.splice(j, 1)
          if (s !== '×') files.splice(k, 0, f)
          selected = Math.max(0, k)
          display()
        }
        row.append(b)
      }
      const item = el(
        'button',
        f.name + ' · ' + Math.ceil(f.size / 1024) + ' Ko',
      )
      if (selected === j) item.className = 'selected'
      item.onclick = () => {
        if (!busy && j !== selected) {
          selected = j
          display()
        }
      }
      row.append(item)
      $('#files').append(row)
    })
    const f = files[selected]
    if (!f) return
    try {
      if (isMetadata) {
        metadataReady = (async () => {
          const doc = await PDF.load(await f.arrayBuffer(), {
            updateMetadata: false,
          })
          if (seq !== generation) return
          const values = metadataValues(doc)
          inputs.forEach((input, j) => {
            if (!metaEdits[j]) input.value = values[j] ?? ''
          })
        })()
        await metadataReady
        if (seq !== generation) return
      }
      if (!tab && i === 30) {
        const doc = await read(f)
        if (seq !== generation) {
          doc.loadingTask.destroy()
          return
        }
        const dispose = workbench({
          file: f,
          doc,
          stage,
          objects: saved,
          initialPage: pdfPage,
          onPage: (n) => {
            pdfPage = n
            change()
          },
          read,
          render,
          draw,
        })
        before = () => {
          dispose()
          doc.loadingTask.destroy()
        }
        return
      }
      if (isEditor || isGrid) {
        if (isGrid) {
          msg('Lecture de la liste des pages…')
          orderReady = read(f).then((doc) => {
            if (seq === generation) {
              if (!restore || !inputs[0].value.trim())
                inputs[0].value = Array.from(
                  { length: doc.numPages },
                  (_, n) => n + 1,
                ).join(', ')
              inputs[0].disabled = false
              msg('')
            }
            return doc
          })
        }
        const doc = await (isGrid ? orderReady : read(f))
        if (seq !== generation) {
          doc.loadingTask?.destroy()
          return
        }
        before = () => doc.loadingTask?.destroy()
        if (isGrid)
          await arrange(doc, stage, inputs[0], render, indexes, restore)
        else edit(doc, stage, inputs, render, saved, i, msg)
        return
      }
      const panel = el('div', '')
      panel.className = 'proof'
      original.replaceChildren(el('h3', 'Original'), panel)
      stage.append(original, edited)
      stage.className = 'compare'
      if (tab === 2) {
        before = picture(panel, f, 'video')
        if ([0, 11, 12].includes(i)) {
          const player = panel.firstChild,
            at = el('button', 'Démarrer à cette position')
          at.onclick = () => {
            inputs[0].value = String(player.currentTime)
            change()
            resetOutput()
          }
          original.append(at)
        }
      } else {
        const close = await inspect(panel, f, f.name, read, render)
        if (seq !== generation) {
          close()
          return
        }
        before = close
        live()
      }
    } catch (e) {
      if (seq === generation) msg('Aperçu indisponible. ' + e.message)
    }
  }
  function live() {
    clearTimeout(timer)
    if (tab !== 1 || i >= 10 || !files.length || busy) return
    const seq = ++version
    timer = setTimeout(async () => {
      if (seq !== version || busy) return
      try {
        const [data] = await images(
          i,
          [files[selected]],
          inputs.map((x) => x.value.trim()),
          true,
        )
        if (seq !== version || busy) return
        after()
        const panel = el('div', '')
        panel.className = 'proof'
        edited.replaceChildren(el('h3', 'Après · aperçu'), panel)
        edited.hidden = false
        after = picture(panel, data)
      } catch (e) {
        if (seq === version) msg(e.message)
      }
    }, 320)
  }
  $('#options').addEventListener('input', () => {
    if (!busy) {
      resetOutput()
      msg('')
      live()
    }
  })
  stage.addEventListener('click', (e) => {
    if ((isGrid || isEditor) && !busy) resetOutput()
  })
  pick.addFiles = (fs) => {
    if (busy || restoring || !fs.length || !pick.isConnected) return
    const allowed = [...fs].filter((f) =>
      accept
        .split(',')
        .some((t) =>
          t === 'image/*'
            ? f.type.startsWith('image/') ||
              /\.(jpe?g|png|gif|webp|bmp|avif)$/i.test(f.name)
            : f.name.toLowerCase().endsWith(t),
        ),
    )
    if (allowed.length !== fs.length) {
      msg(
        'Formats acceptés pour cet outil : ' +
          accept.replace('image/*', 'images'),
      )
      return
    }
    if (!multi && allowed.length > 1) {
      msg('Choisissez un seul fichier.')
      return
    }
    if (!multi && !canReplace()) return
    selected = 0
    files = multi ? files.concat(allowed) : allowed
    display()
  }
  pick.onchange = () => {
    pick.addFiles(pick.files)
    pick.value = ''
  }
  if (!tab && [28, 29].includes(i)) {
    const add = (name, fn) => {
      const b = el('button', name)
      $('#extra').append(b)
      b.onclick = async () => {
        if (b.disabled || !pick.isConnected) return
        b.disabled = true
        try {
          await fn()
        } catch (e) {
          if (pick.isConnected) msg(e.message)
        } finally {
          b.disabled = false
        }
      }
      return b
    }
    if (i === 28)
      add('Capturer l’écran', async () =>
        pick.addFiles([
          new File([await nativePDF.screen()], 'capture.png', {
            type: 'image/png',
          }),
        ]),
      )
    else {
      add('Ouvrir le scanner', async () => {
        if (!(await nativePDF.scanner()))
          msg('Ouvrez votre logiciel de numérisation puis importez une image.')
      })
      const activate = add('Activer la caméra', async () => {
        if (stream?.active) return
        const camera = await navigator.mediaDevices.getUserMedia({
          video: true,
        })
        const video = document.createElement('video')
        let capture, stop
        const close = () => {
          camera.getTracks().forEach((track) => track.stop())
          if (stream === camera) stream = null
          video.srcObject = null
          video.remove()
          capture?.remove()
          stop?.remove()
          activate.hidden = false
        }
        if (!pick.isConnected) {
          close()
          return
        }
        stream = camera
        video.srcObject = camera
        video.muted = true
        $('#extra').append(video)
        try {
          await video.play()
          if (!pick.isConnected || !camera.active) {
            close()
            return
          }
          activate.hidden = true
          capture = add('Prendre la photo', async () => {
            if (!video.videoWidth || !video.videoHeight)
              throw Error('Attendez que la caméra soit prête.')
            const c = canvas(video.videoWidth, video.videoHeight)
            c.getContext('2d').drawImage(video, 0, 0)
            close()
            pick.addFiles([
              new File([await blob(c)], 'photo.png', { type: 'image/png' }),
            ])
          })
          stop = add('Arrêter la caméra', async () => close())
          camera
            .getVideoTracks()[0]
            ?.addEventListener('ended', close, { once: true })
        } catch (e) {
          close()
          throw e
        }
      })
    }
  }
  if (resume && hasDraft(draftKey)) {
    restoring = true
    const section = pick.closest('section')
    section.inert = true
    saveLabel.textContent = 'Ouverture du brouillon…'
    recover(draftKey)
      .then((d) => {
        if (!pick.isConnected || !d) return
        inputs.forEach((f, j) => {
          if (d.values[j] !== undefined) f.value = d.values[j]
        })
        showWidth?.()
        saved.push(...d.notes)
        files = d.files.slice()
        selected = d.selected || 0
        pdfPage = d.pdfPage
        if (isMetadata)
          metaEdits = d.metaEdits?.slice() ?? d.values.map(Boolean)
        saveLabel.textContent = 'Brouillon restauré'
        display(true)
      })
      .catch(() => {
        if (pick.isConnected) {
          saveLabel.textContent = 'Brouillon indisponible'
          msg(
            'Un fichier a été déplacé, supprimé ou modifié. Rouvrez les originaux pour commencer un nouveau brouillon.',
          )
        }
      })
      .finally(() => {
        restoring = false
        section.inert = false
      })
  }
  run.onclick = () => processFiles(false)
  async function processFiles(sample) {
    if (busy || restoring || !pick.isConnected) return
    busy = true
    clearTimeout(timer)
    resetOutput()
    msg('Traitement en cours…')
    const controls = [
      run,
      trial,
      $('.drop'),
      $('#options'),
      stage,
      $('#extra'),
      $('#files'),
      $('#q'),
    ]
    controls.forEach((x) => (x.inert = true))
    cancel.hidden = false
    cancel.disabled = false
    if (tab !== 2) {
      progress.hidden = false
      progress.removeAttribute('value')
      job = { progress, cancelled: false, last: 0 }
    }
    try {
      if (!files.length && !(tab === 0 && i === 27))
        throw Error('Ajoutez un fichier.')
      if (isGrid) {
        await orderReady
        await tick()
      }
      if (isMetadata) await metadataReady
      const v = inputs.map((x, j) =>
        isMetadata && !metaEdits[j] ? undefined : x.value.trim(),
      )
      if (tab === 2 && !sample) {
        msg(await nativePDF.video(files, i, v, false))
        return
      }
      const host = el('div', '')
      host.className = 'proof'
      const show = () => {
        edited.hidden = false
        edited.replaceChildren(
          el('h3', sample ? 'Extrait du résultat' : 'Résultat'),
          host,
        )
        if (!edited.isConnected) out.append(edited)
      }
      if (sample) {
        const { data, ext } = await nativePDF.video(files, i, v, true)
        const tag = ['wav', 'mp3'].includes(ext)
          ? 'audio'
          : ['gif', 'png'].includes(ext)
            ? 'img'
            : 'video'
        show()
        after = picture(
          host,
          new Blob([data], {
            type:
              tag === 'img'
                ? 'image/' + ext
                : tag +
                  '/' +
                  ({ mkv: 'x-matroska', mov: 'quicktime', mp3: 'mpeg' }[ext] ||
                    ext),
          }),
          tag,
        )
        msg(
          i === 1
            ? 'Extrait de 2 secondes par clip, sur les trois premiers clips.'
            : i === 5
              ? 'Aperçu des six premières secondes inversées.'
              : 'Extrait de six secondes maximum.',
        )
        edited.scrollIntoView({ block: 'nearest' })
        return
      }
      const [data, name] = await (tab
        ? images(i, files, v)
        : pdf(i, files, v, saved))
      await tick()
      cancel.hidden = true
      progress.hidden = true
      const result = new Blob([data])
      url = URL.createObjectURL(result)
      const link = el(
        'a',
        'Enregistrer · ' + Math.ceil(result.size / 1024) + ' Ko',
      )
      link.download =
        tab === 1 && files.length === 1 && name.startsWith('1-')
          ? name.slice(2).replace(/(\.[^.]+)$/, ' - Plume$1')
          : (files[0]?.name.replace(/\.[^.]+$/, '') || 'Document') +
            ' - ' +
            name
      link.href = url
      out.append(link)
      show()
      const seq = version
      try {
        const close = await inspect(
          host,
          result,
          name,
          read,
          render,
          !tab && i === 30 ? pdfPage : 1,
        )
        if (seq !== version) close()
        else after = close
      } catch {
        host.textContent = 'Aperçu indisponible. Le fichier est prêt.'
      }
      const gain = files.length
        ? Math.round((1 - result.size / files[0].size) * 100)
        : 0
      msg(
        (!tab && i === 26) || (tab === 1 && i === 1 && files.length === 1)
          ? gain > 0
            ? 'Taille réduite de ' + gain + ' %.'
            : 'Aucun gain de taille. Conservez votre original.'
          : 'Vérifiez le résultat avant de l’enregistrer.',
      )
      out.scrollIntoView({ block: 'nearest' })
    } catch (e) {
      msg('Traitement interrompu. ' + e.message)
    } finally {
      busy = false
      progress.hidden = true
      job = null
      cancel.hidden = true
      controls.forEach((x) => (x.inert = false))
    }
  }
}
home()
let job = null
async function tick(index, total, kind = 'Page') {
  if (!job) return
  if (total) {
    job.progress.max = total
    job.progress.value = index
    msg(kind + ' ' + (index + 1) + ' / ' + total)
  }
  if (performance.now() - job.last > 30) {
    job.last = performance.now()
    await new Promise((r) => setTimeout(r, 0))
  }
  if (job.cancelled) throw Error('Opération annulée.')
}
const canvas = (w, h) => {
  if (w * h > 67000000 || w > 32767 || h > 32767)
    throw Error('Image trop grande. Diminuez les dimensions.')
  return Object.assign(document.createElement('canvas'), {
    width: Math.max(1, Math.round(w)),
    height: Math.max(1, Math.round(h)),
  })
}
const blob = (c, fmt = 'png', q = 0.92) =>
  new Promise((ok, no) =>
    c.toBlob(
      (b) => (b ? ok(b) : no(Error('Image trop grande'))),
      'image/' + fmt,
      q,
    ),
  )
const check = (x, max = 10000, min = 1) => {
  if (typeof x === 'string') x = x.trim().replace(',', '.')
  if (!Number.isFinite(+x) || +x < min || +x > max)
    throw Error('Valeur attendue entre ' + min + ' et ' + max)
  return +x
}
const read = async (f) =>
  js.getDocument({
    data: await f.arrayBuffer(),
    standardFontDataUrl: new URL('standard_fonts/', location.href).href,
    cMapUrl: new URL('cmaps/', location.href).href,
    cMapPacked: true,
    wasmUrl: new URL('wasm/', location.href).href,
  }).promise
async function render(doc, n, scale = 1) {
  const p = await doc.getPage(n),
    viewport = p.getViewport({ scale }),
    c = canvas(viewport.width, viewport.height)
  await p.render({ canvasContext: c.getContext('2d'), viewport }).promise
  return c
}
const pack = async (z, name = 'Plume') => {
  if (!Object.keys(z.files).length) throw Error('Aucun élément trouvé.')
  return [await z.generateAsync({ type: 'blob' }), name + '.zip']
}
const save = async (d) => [await d.save(), 'Plume.pdf']
async function photo(
  d,
  c,
  format = 'png',
  quality = 0.92,
  w = c.width,
  h = c.height,
) {
  const img = await d[format === 'png' ? 'embedPng' : 'embedJpg'](
    await (await blob(c, format, quality)).arrayBuffer(),
  )
  const page = d.addPage([w, h])
  page.drawImage(img, { width: w, height: h })
  return page
}
async function ocr() {
  const root = new URL('./', location.href).href
  return createWorker(['fra', 'eng'], 1, {
    workerPath: root + 'worker.min.js',
    corePath: root + 'tesseract-core-simd-lstm.wasm.js',
    langPath: root.slice(0, -1),
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: (e) => {
      if (e.status === 'recognizing text' && $('#msg'))
        msg('Reconnaissance · ' + Math.round(e.progress * 100) + ' %')
    },
  })
}
// Bound the temporary surface independently of panorama width. Overlap tiles
// by four standard deviations so only real image edges need to be extended.
function blurImage(ctx, im, radius) {
  const { width: w, height: h } = ctx.canvas
  const border = Math.ceil(radius * 4) + 2
  const tile = 2048
  ctx.resetTransform()
  for (let y = 0; y < h; y += tile)
    for (let x = 0; x < w; x += tile) {
      const tw = Math.min(tile, w - x),
        th = Math.min(tile, h - y)
      const pad = canvas(tw + 2 * border, th + 2 * border)
      const g = pad.getContext('2d')
      const left = border - x,
        top = border - y,
        right = left + w,
        bottom = top + h
      g.drawImage(im, left, top, w, h)
      g.imageSmoothingEnabled = false
      if (left > 0)
        g.drawImage(pad, left, 0, 1, pad.height, 0, 0, left, pad.height)
      if (right < pad.width)
        g.drawImage(
          pad,
          right - 1,
          0,
          1,
          pad.height,
          right,
          0,
          pad.width - right,
          pad.height,
        )
      if (top > 0) g.drawImage(pad, 0, top, pad.width, 1, 0, 0, pad.width, top)
      if (bottom < pad.height)
        g.drawImage(
          pad,
          0,
          bottom - 1,
          pad.width,
          1,
          0,
          bottom,
          pad.width,
          pad.height - bottom,
        )
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, tw, th)
      ctx.clip()
      ctx.filter = 'blur(' + radius + 'px)'
      ctx.drawImage(pad, x - border, y - border)
      ctx.restore()
      pad.width = 0
    }
}
async function images(i, fs, [a, b], preview = false) {
  if (i === 11) return pdf(23, fs, [])
  const z = new Zip(),
    worker = i === 12 ? await ocr() : null
  let result,
    all = []
  try {
    for (const [k, f] of fs.entries()) {
      if (!preview) await tick(k, fs.length, 'Image')
      const im = await createImageBitmap(f)
      try {
        const ratio = preview
            ? Math.min(1, 1280 / Math.max(im.width, im.height))
            : 1,
          w = im.width * ratio,
          h = im.height * ratio
        const target = i === 2 ? check(a, 16000) : 0
        const resizeWidth = preview
          ? Math.min(target, 1280, (1280 * im.width) / im.height)
          : target
        if (i === 10) {
          all.push(im)
          continue
        }
        const swap = i === 4 && a !== '180'
        const c =
          i === 2
            ? canvas(resizeWidth, (h * resizeWidth) / w)
            : i === 3
              ? canvas((w * check(a, 100)) / 100, (h * check(b, 100)) / 100)
              : swap
                ? canvas(h, w)
                : canvas(w, h)
        const x = c.getContext('2d'),
          fmt = i === 0 ? a.toLowerCase() : i === 1 ? 'jpeg' : 'png'
        if (fmt === 'jpeg') {
          x.fillStyle = 'white'
          x.fillRect(0, 0, c.width, c.height)
        }
        x.save()
        x.translate(c.width / 2, c.height / 2)
        if (i === 4) x.rotate((+a * Math.PI) / 180)
        if (i === 5)
          x.scale(a === 'Horizontal' ? -1 : 1, a === 'Vertical' ? -1 : 1)
        if (i === 6)
          x.filter =
            'brightness(' +
            check(a, 400) +
            '%) contrast(' +
            check(b, 400) +
            '%)'
        if (i === 7) x.filter = 'grayscale(1)'
        if (i === 2) x.scale(c.width / w, c.height / h)
        if (i === 8) blurImage(x, im, check(a, 200) * ratio)
        else if (i === 3) {
          // Crop whole source pixels. Centering on half pixels blurs fine lines.
          const cw = Math.max(1, Math.round((im.width * check(a, 100)) / 100))
          const ch = Math.max(1, Math.round((im.height * check(b, 100)) / 100))
          x.drawImage(
            im,
            Math.floor((im.width - cw) / 2),
            Math.floor((im.height - ch) / 2),
            cw,
            ch,
            -c.width / 2,
            -c.height / 2,
            c.width,
            c.height,
          )
        } else x.drawImage(im, -w / 2, -h / 2, w, h)
        x.restore()
        if (i === 9) {
          x.font = 'bold ' + Math.max(12, w / 23) + 'px sans-serif'
          x.fillStyle = '#fffd'
          x.shadowColor = '#111'
          x.shadowBlur = 6
          x.fillText(a, w * 0.05, h * 0.9, w * 0.9)
        }
        result = [
          worker
            ? (await worker.recognize(c)).data.text
            : await blob(c, fmt, i === 1 ? check(a, 100) / 100 : 0.94),
          k +
            1 +
            '-' +
            f.name.replace(/\.[^.]+$/, '') +
            '.' +
            (worker ? 'txt' : fmt),
        ]
        z.file(result[1], result[0])
        c.width = 0
      } finally {
        if (i !== 10) im.close()
      }
    }
    if (i === 10) {
      const v = a === 'Vertical',
        dim = (key, sum) =>
          sum
            ? all.reduce((s, x) => s + x[key], 0)
            : Math.max(...all.map((x) => x[key]))
      const c = canvas(dim('width', !v), dim('height', v))
      let pos = 0
      for (const im of all) {
        c.getContext('2d').drawImage(im, v ? 0 : pos, v ? pos : 0)
        pos += v ? im.height : im.width
        im.close()
      }
      return [await blob(c), 'assemblage.png']
    }
    return fs.length === 1 ? result : pack(z)
  } finally {
    all.forEach((im) => im.close())
    await worker?.terminate()
  }
}
async function letter(d, txt) {
  const font = d.embedStandardFont('Helvetica'),
    allowed = new Set(font.getCharacterSet())
  const normalized = standardText(txt)
  // Keep tab stops and space-aligned columns in a fixed-width layout.
  const columns = /\t| {2,}|^ /m.test(txt)
  if (
    columns ||
    Array.from(normalized).some(
      (ch) => !(/\s/.test(ch) || allowed.has(ch.codePointAt(0))),
    )
  ) {
    const block = document.createElement('div')
    block.style.whiteSpace = 'pre-wrap'
    if (columns) {
      block.style.fontFamily = 'monospace, "Noto Sans JP"'
      block.style.tabSize = '8'
    }
    block.textContent = normalized
    const rendered = await PDF.load(await nativePDF.printWord(block.outerHTML))
    for (const page of await d.copyPages(rendered, rendered.getPageIndices()))
      d.addPage(page)
    return
  }
  let page,
    y = 0
  for (const line of normalized.split(/\r?\n/)) {
    let row = ''
    function flush() {
      if (y < 50) {
        page = d.addPage()
        y = 785
      }
      page.drawText(row, { x: 50, y, size: 12, font })
      y -= 17
      row = ''
    }
    for (const word of line.split(/\s+/)) {
      const s = word
      if (font.widthOfTextAtSize(row + s, 12) > 490 && row) flush()
      for (const ch of s) {
        if (font.widthOfTextAtSize(row + ch, 12) > 490) flush()
        row += ch
      }
      row += ' '
    }
    flush()
  }
}
function indexes(s, n) {
  if (!s) throw Error('Indiquez les pages.')
  const index = (x) => {
    if (!/^\d+$/.test(x)) throw Error('Numéro de page incorrect')
    return check(x, n) - 1
  }
  return s.split(',').flatMap((part) => {
    const [l, r, ...rest] = part.trim().split('-')
    if (rest.length) throw Error('Plage invalide')
    const a = index(l),
      b = r === undefined ? a : index(r)
    return Array.from(
      { length: Math.abs(b - a) + 1 },
      (_, j) => a + j * Math.sign(b - a),
    )
  })
}
// Map the visible crop to an upright sheet. The inverse point mapping
// lets us place new content on the original page without changing its boxes.
function layout(page) {
  const crop = page.getCropBox(),
    media = page.getMediaBox()
  const left = Math.max(crop.x, media.x),
    bottom = Math.max(crop.y, media.y)
  const right = Math.min(crop.x + crop.width, media.x + media.width),
    top = Math.min(crop.y + crop.height, media.y + media.height)
  const angle = ((page.getRotation().angle % 360) + 360) % 360
  if (right <= left || top <= bottom || angle % 90)
    throw Error('Cadre ou orientation de page non valide.')
  const matrix = {
    0: [1, 0, 0, 1, -left, -bottom],
    90: [0, -1, 1, 0, -bottom, right],
    180: [-1, 0, 0, -1, right, top],
    270: [0, 1, -1, 0, top, -left],
  }[angle]
  const [a, b, c, d, e, f] = matrix
  return {
    angle,
    matrix,
    left,
    bottom,
    width: angle % 180 ? top - bottom : right - left,
    height: angle % 180 ? right - left : top - bottom,
    point: (u, v) => ({
      x: a * (u - e) + b * (v - f),
      y: c * (u - e) + d * (v - f),
    }),
    embed: (doc) => {
      // Only page content belongs in the embedded form. Copy annotations separately.
      const leaf = page.node.clone()
      leaf.delete(PDFName.of('Annots'))
      return doc.embedPage(
        PDFPage.of(leaf, page.ref, page.doc),
        { left, bottom, right, top },
        matrix,
      )
    },
  }
}
// Keep attachment names distinct on case-insensitive Mac and Windows volumes.
function attachmentName(raw, used) {
  let name =
    raw
      .normalize('NFC')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
      .replace(/[. ]+$/g, '') || 'pièce jointe'
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))
    name = '_' + name
  const dot = name.lastIndexOf('.')
  const stem = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ''
  for (let i = 2; used.has(name.toLowerCase()); i++)
    name = stem + ' (' + i + ')' + ext
  used.add(name.toLowerCase())
  return name
}
async function pdf(i, fs, [a, b, c, t, u], saved = []) {
  if (i === 30) return exportPDF(fs[0], saved, { read, render, tick })
  const d = await PDF.create(),
    z = new Zip(),
    f = fs[0]
  async function append(file, merge) {
    const src = await PDF.load(await file.arrayBuffer())
    const transfer = pageTransfer(src, d, undefined, false, merge)
    for (const page of src.getPages()) transfer.append(page)
  }
  if (i === 1 || i === 27) {
    const merge = mergedFiles(d, attachmentName)
    if (i === 27)
      await letter(d, a + '\n\nCandidature au poste de ' + b + '\n\n' + c)
    else if (fs.length < 2) throw Error('Choisissez deux PDF ou plus.')
    for (const [k, file] of fs.entries()) {
      await tick(k, fs.length, 'Fichier')
      await append(file, merge)
    }
    merge.finish()
    return save(d)
  }
  if ([21, 23, 28, 29].includes(i)) {
    for (const [k, file] of fs.entries()) {
      await tick(k, fs.length, 'Fichier')
      if (/\.docx$/i.test(file.name))
        return [await wordToPdf(file), 'Plume.pdf']
      else if (/\.txt$/i.test(file.name))
        await letter(d, await decodeText(file))
      else {
        const im = await createImageBitmap(file),
          cv = canvas(im.width, im.height)
        cv.getContext('2d').drawImage(im, 0, 0)
        await photo(d, cv)
        im.close()
      }
    }
    return save(d)
  }
  if (i === 26 && a === 'Sans perte') {
    const doc = await PDF.load(await f.arrayBuffer(), { updateMetadata: false })
    const data = await doc.save({
      useObjectStreams: true,
      updateFieldAppearances: false,
    })
    return [data.length < f.size ? data : await f.arrayBuffer(), 'Plume.pdf']
  }
  if ([5, 8, 9, 22, 24, 25, 26].includes(i)) {
    const doc = await read(f),
      rows = [],
      worker = i === 25 ? await ocr() : null,
      ocrFont =
        i === 25 && a !== 'TXT' ? d.embedStandardFont('Helvetica') : null,
      supported = new Set(ocrFont?.getCharacterSet())
    try {
      if (i === 9) {
        const used = new Set()
        for (const [k, file] of Object.entries(
          (await doc.getAttachments()) || {},
        ))
          z.file(
            attachmentName(file.filename || file.rawFilename || k, used),
            file.content,
          )
        return await pack(z)
      }
      let imgNo = 0
      for (let j = 1; j <= doc.numPages; j++) {
        await tick(j - 1, doc.numPages)
        const p = await doc.getPage(j)
        try {
          if (i === 22) {
            rows.push(
              a === 'DOCX'
                ? await wordPage(p)
                : (await p.getTextContent()).items
                    .map((x) => x.str + (x.hasEOL ? '\n' : ' '))
                    .join(''),
            )
            continue
          }
          if (i === 8) {
            const ops = await p.getOperatorList()
            for (const [k, op] of ops.fnArray.entries()) {
              if (
                ![
                  js.OPS.paintImageXObject,
                  js.OPS.paintInlineImageXObject,
                ].includes(op)
              )
                continue
              const key = ops.argsArray[k][0],
                im =
                  typeof key === 'string'
                    ? await new Promise((ok) =>
                        (key.startsWith('g_') ? p.commonObjs : p.objs).get(
                          key,
                          ok,
                        ),
                      )
                    : key
              if (!im) continue
              const cv = canvas(im.width, im.height),
                ctx = cv.getContext('2d')
              if (im.bitmap) ctx.drawImage(im.bitmap, 0, 0)
              else {
                const px = ctx.createImageData(cv.width, cv.height)
                for (let n = 0; n < cv.width * cv.height; n++) {
                  const off = n * 4
                  if (im.kind === 1) {
                    const x = n % cv.width,
                      y = Math.floor(n / cv.width),
                      v =
                        im.data[y * Math.ceil(cv.width / 8) + (x >> 3)] &
                        (128 >> (x % 8))
                          ? 255
                          : 0
                    px.data.set([v, v, v, 255], off)
                  } else {
                    const stride = im.kind === 3 ? 4 : 3
                    px.data.set(
                      im.data.subarray(n * stride, n * stride + stride),
                      off,
                    )
                    if (stride === 3) px.data[off + 3] = 255
                  }
                }
                ctx.putImageData(px, 0, 0)
              }
              z.file('image-' + ++imgNo + '.png', await blob(cv))
            }
            continue
          }
          if (i === 5) {
            const text = await p.getTextContent()
            if (
              text.items.some((item) => item.str?.trim()) ||
              (await p.getAnnotations()).length
            ) {
              rows.push(j - 1)
              continue
            }
          }
          const scale =
            i === 24
              ? +b
              : i === 26
                ? { Équilibrée: 1.4, 'Haute fidélité': 2 }[a] || 1
                : i === 5
                  ? 1
                  : 2
          const cv = await render(doc, j, scale)
          if (i === 5) {
            const data = cv
              .getContext('2d')
              .getImageData(0, 0, cv.width, cv.height).data
            if (data.some((x, k) => k % 4 !== 3 && x !== 255)) rows.push(j - 1)
          }
          if (i === 24)
            z.file(
              'page-' + j + '.' + a.toLowerCase(),
              await blob(cv, a.toLowerCase()),
            )
          if (i === 26)
            await photo(
              d,
              cv,
              'jpeg',
              scale === 2 ? 0.86 : scale === 1 ? 0.44 : 0.68,
              cv.width / scale,
              cv.height / scale,
            )
          if (i === 25) {
            const { data } = await worker.recognize(
              cv,
              {},
              { text: true, blocks: true },
            )
            rows.push(data.text)
            if (a !== 'TXT') {
              const pg = await photo(
                d,
                cv,
                'jpeg',
                0.94,
                cv.width / 2,
                cv.height / 2,
              )
              for (const block of data.blocks || [])
                for (const para of block.paragraphs)
                  for (const line of para.lines)
                    for (const word of line.words) {
                      const { x0, y0, y1 } = word.bbox
                      pg.drawText(
                        Array.from(standardText(word.text), (ch) =>
                          supported.has(ch.codePointAt(0)) ? ch : ' ',
                        ).join(''),
                        {
                          font: ocrFont,
                          x: x0 / 2,
                          y: (cv.height - y1) / 2,
                          size: Math.max(1, (y1 - y0) / 2),
                          opacity: 0,
                        },
                      )
                    }
            }
          }
          cv.width = 0
        } finally {
          p.cleanup()
        }
      }
      if (i === 5) {
        if (!rows.length) throw Error('Toutes les pages semblent blanches.')
        const src = await PDF.load(await f.arrayBuffer())
        const transfer = pageTransfer(src, d, rows, true)
        for (const index of rows) transfer.append(src.getPage(index))
      }
      if (i === 22 && a === 'DOCX') return [await writeWord(rows), 'texte.docx']
      if (a === 'TXT') return [rows.join('\n\n'), 'texte.txt']
      if ([8, 24].includes(i)) return pack(z)
      return save(d)
    } finally {
      await worker?.terminate()
      await doc.loadingTask?.destroy()
    }
  }
  const src = await PDF.load(await f.arrayBuffer()),
    pages = src.getPages(),
    n = pages.length,
    ids = src.getPageIndices()
  if ([0, 4, 6, 7].includes(i)) {
    let seq =
      i === 7
        ? a === 'Inversé'
          ? ids.reverse()
          : ids.sort(
              (x, y) => ((x % 2) - (y % 2)) * (a.startsWith('Impair') ? 1 : -1),
            )
        : indexes(a, n)
    if (i === 4) {
      const removed = new Set(seq)
      seq = ids.filter((x) => !removed.has(x))
    }
    if (!seq.length) throw Error('Gardez au moins une page.')
    const transfer = pageTransfer(src, d, seq, i !== 6)
    for (const [offset, index] of seq.entries()) {
      if (offset % 32 === 0) await tick(offset, seq.length)
      transfer.append(pages[index])
    }
    return save(d)
  }
  if (i === 2) {
    for (const k of ids) {
      await tick(k, n)
      const out = await PDF.create()
      pageTransfer(src, out, [k]).append(pages[k])
      z.file('page-' + (k + 1) + '.pdf', await out.save())
    }
    return pack(z)
  }
  if (i === 3)
    for (const k of new Set(a ? indexes(a, n) : ids))
      pages[k].setRotation(
        degrees((pages[k].getRotation().angle + Number(b)) % 360),
      )
  if (i === 19) {
    for (const k of ids) {
      await tick(k, n)
      resizePage(pages[k], layout(pages[k]), a)
    }
    return [await src.save({ updateFieldAppearances: false }), 'Plume.pdf']
  }
  if (i === 10) {
    const count = +a,
      cols = count === 2 ? 2 : Math.sqrt(count),
      [w, h] = count === 2 ? [842, 595] : [595, 842]
    const transfer = pageTransfer(src, d, [])
    let sheet
    for (const k of ids) {
      await tick(k, n)
      if (k % count === 0) sheet = d.addPage([w, h])
      const pg = layout(pages[k]),
        cw = w / cols,
        ch = (h * cols) / count,
        r = Math.min(cw / pg.width, ch / pg.height)
      const x = (k % cols) * cw + (cw - pg.width * r) / 2
      const y =
        h - (1 + Math.floor((k % count) / cols)) * ch + (ch - pg.height * r) / 2
      if (pages[k].node.Contents())
        sheet.drawPage(await pg.embed(d), { x, y, xScale: r, yScale: r })
      transfer.widgets(pages[k], sheet, (widget) =>
        placeWidget(widget, pg, x, y, r),
      )
    }
    return save(d)
  }
  if (i === 11) {
    const ctx = src.context,
      N = PDFName.of,
      root = ctx.obj({ Type: 'Outlines' }),
      ref = ctx.register(root)
    const nodes = a.split('\n').map((line) => {
      const m = line.match(/^(\d+)\s+(.+)$/)
      if (!m) throw Error('Exemple attendu : 1 Introduction')
      return ctx.obj({
        Title: PDFHexString.fromText(m[2]),
        Parent: ref,
        Dest: [pages[check(m[1], n) - 1].ref, 'Fit'],
      })
    })
    const refs = nodes.map((x) => ctx.register(x))
    nodes.forEach((x, k) => {
      if (k) x.set(N('Prev'), refs[k - 1])
      if (k + 1 < refs.length) x.set(N('Next'), refs[k + 1])
    })
    root.set(N('First'), refs[0])
    root.set(N('Last'), refs.at(-1))
    root.set(N('Count'), ctx.obj(refs.length))
    src.catalog.set(N('Outlines'), ref)
  }
  if ([12, 16, 20].includes(i)) {
    const entries = t ? [...saved, [a, b, c, t, u]] : saved
    if (!entries.length) throw Error('Ajoutez un élément.')
    for (const [a, b, c, t, u] of entries) {
      if (!/^\d+$/.test(String(a).trim()) || +a < 1 || +a > n)
        throw Error(`Indiquez un numéro de page entier entre 1 et ${n}.`)
      const pg = pages[Number(a) - 1],
        box = pg.getCropBox(),
        angle = (pg.getRotation().angle + 360) % 360
      const fx = check(b, 99, 0) / 100,
        fy = check(c, 100, 0) / 100
      const [px, py] = {
        0: [fx, 1 - fy],
        90: [fy, fx],
        180: [1 - fx, fy],
        270: [1 - fy, 1 - fx],
      }[angle]
      const x = box.x + box.width * px,
        y = box.y + box.height * py
      if (i === 16) {
        const ctx = src.context
        const note = ctx.obj({
          Type: 'Annot',
          Subtype: 'Text',
          Rect: [x, y, x + 22, y + 22],
          Contents: PDFHexString.fromText(t),
          Name: 'Comment',
          Open: false,
        })
        pg.node.addAnnot(ctx.register(note))
      } else if (i === 20)
        src
          .getForm()
          .createTextField(t)
          .addToPage(pg, {
            x,
            y,
            width: Math.min(
              190,
              (angle % 180 ? box.height : box.width) * (1 - fx),
            ),
            height: 22,
            rotate: degrees(angle),
          })
      else
        pg.drawText(standardText(t), {
          x,
          y,
          size: check(u, 300),
          rotate: degrees(angle),
          color: rgb(0.05, 0.06, 0.12),
        })
    }
  }
  if (i === 15) {
    if (fs.length !== 2) throw Error('Ajoutez deux PDF.')
    const other = await PDF.load(await fs[1].arrayBuffer())
    const count = other.getPageCount()
    if (count !== n && count !== 1)
      throw Error(
        `Le premier PDF contient ${n} page${n > 1 ? 's' : ''} et le second ${count}. Choisissez deux PDF de même longueur ou une seule page à répéter en second.`,
      )
    const transfer = pageTransfer(other, src, [])
    for (const k of ids) {
      const pg = pages[k]
      const overlay = other.getPage(count === 1 ? 0 : k)
      const base = layout(pg),
        layer = layout(overlay)
      transfer.widgets(overlay, pg, (widget) =>
        placeWidget(widget, layer, 0, 0, base.width / layer.width, base),
      )
      if (overlay.node.Contents())
        pg.drawPage(await layer.embed(src), {
          ...base.point(0, 0),
          rotate: degrees(base.angle),
          xScale: base.width / layer.width,
          yScale: base.height / layer.height,
          opacity: 0.55,
        })
    }
  }
  if (i === 18) {
    syncMetadata(src, [a, b, c])
    if (a !== undefined) src.setTitle(a)
    if (b !== undefined) src.setAuthor(b)
    if (c !== undefined) src.setSubject(c)
  }
  if (i === 14 && !/^\d+$/.test(a?.trim() || ''))
    throw Error('Le premier numéro doit être un entier de 0 à 99 999.')
  if ([13, 14, 17].includes(i))
    for (const [k, pg] of pages.entries()) {
      const view = layout(pg),
        { width: w, height: h, angle } = view
      if (i === 13)
        pg.drawText(standardText(a), {
          ...view.point(w * 0.15, h * 0.32),
          rotate: degrees(angle + 35),
          size: Math.min(56, w / Math.max(a.length, 1)),
          opacity: 0.22,
        })
      if (i === 14)
        pg.drawText(String(check(a, 99999, 0) + k), {
          ...view.point(w / 2, Math.min(18, h / 4)),
          rotate: degrees(angle),
          size: 11,
        })
      if (i === 17) {
        const m = check(a, Math.min(w, h) / 2 - 1)
        pg.setCropBox(
          view.left + m,
          view.bottom + m,
          (angle % 180 ? h : w) - 2 * m,
          (angle % 180 ? w : h) - 2 * m,
        )
      }
    }
  return save(src)
}
window.workbenchCheck = checkWorkbench
window.workbenchSample = async () =>
  new Uint8Array(await (await fixture()).arrayBuffer())
window.selftest = async () => {
  await check146({ pdf, read, images })
  await check145({ pdf, read, images, render })
  await checkAudit({ pdf, read, images })
  await checkSheetForms({ pdf, read, render })
  await checkFieldTransfer({ pdf, read })
  await checkDocumentCopy({ pdf, read })
  await checkLayout({ pdf, read, render })
  await checkPDF({ read, render, tick })
  const cv = canvas(650, 150),
    x = cv.getContext('2d')
  x.fillStyle = 'white'
  x.fillRect(0, 0, 650, 150)
  x.fillStyle = 'black'
  x.font = '54px Arial'
  x.fillText('Bonjour Plume', 15, 85)
  const im = new File([await blob(cv)], 'test.png', { type: 'image/png' }),
    d = await PDF.create()
  await letter(d, 'Exemple')
  await photo(d, cv)
  d.addPage()
  await d.attach(new Uint8Array([1, 2]), 'piece.txt')
  const f = new File([await d.save()], 'test.pdf')
  const attachments = await PDF.create()
  attachments.addPage()
  const names = [
    'note:1.txt',
    'note_1.txt',
    'NOTE_1.TXT',
    'note_1 (2).txt',
    'CON.txt',
  ]
  for (const [index, name] of names.entries())
    await attachments.attach(new Uint8Array([index + 1]), name)
  const [packed] = await pdf(
    9,
    [new File([await attachments.save()], 'test.pdf')],
    [],
  )
  const zip = await Zip.loadAsync(packed)
  const keys = Object.keys(zip.files)
  const values = await Promise.all(
    keys.map(async (k) => (await zip.file(k).async('uint8array'))[0]),
  )
  if (
    new Set(keys.map((k) => k.toLowerCase())).size !== names.length ||
    values.sort().join() !== '1,2,3,4,5' ||
    keys.includes('CON.txt')
  )
    throw Error('Pièce jointe perdue ou écrasée')
  console.log(
    'PASS cinq pièces jointes aux noms ambigus et vérification de leur contenu',
  )
  let errors = 0
  for (const t of [0, 1, 2]) {
    home(t)
    for (let i = 0; i < params[t].length; i++) {
      try {
        openTool(i, 'Test')
        const vals = Array.from(
          document.querySelectorAll('label>*'),
          (e) => e.value,
        )
        if (t === 2) continue
        const [data, name] = await (t
          ? images(i, [im], vals)
          : pdf(
              i,
              [21, 23, 28, 29].includes(i)
                ? [im]
                : [1, 15].includes(i)
                  ? [f, f]
                  : [f],
              vals,
            ))
        if (name.endsWith('pdf')) await PDF.load(data)
        if (t === 1 && i === 12 && !data.includes('Plume')) throw Error(data)
        console.log('PASS ' + t + ' ' + i + ' ' + name)
      } catch (e) {
        console.log('FAIL ' + t + ' ' + i + ' ' + e.stack)
        errors++
      }
    }
  }
  const docx = await Packer.toBlob(
    new Document({
      sections: [{ children: [new Paragraph('Texte vérifié')] }],
    }),
  )
  const [converted] = await pdf(21, [new File([docx], 'texte.docx')], [])
  const [text] = await pdf(22, [new File([converted], 'texte.pdf')], ['TXT'])
  if (!text.includes('vérifié')) throw Error('Conversion Word incorrecte')
  const [form] = await pdf(
    20,
    [f],
    ['2', '10', '30', 'Nom'],
    [['1', '10', '30', 'Adresse']],
  )
  if ((await PDF.load(form)).getForm().getFields().length !== 2)
    throw Error('Champs manquants')
  const [compressed] = await pdf(26, [f], ['Équilibrée'])
  if ((await PDF.load(compressed)).getPageCount() !== 3)
    throw Error('Compression incorrecte')
  const waitUntil = async (fn, label) => {
    for (let n = 0; n < 150; n++) {
      if (fn()) return
      await new Promise((r) => setTimeout(r, 100))
    }
    throw Error(label + ' ' + ($('#msg')?.textContent || ''))
  }
  const pale = await PDF.create()
  pale.setTitle('Titre initial')
  pale.setAuthor('Mme Exemple')
  pale.setSubject('Sujet à conserver')
  pale.addPage().drawText('Document')
  pale.addPage().drawText('Texte pâle', { color: rgb(0.95, 0.95, 0.95) })
  pale.addPage().drawRectangle({
    x: 130,
    y: 230,
    width: 36,
    height: 15,
    color: rgb(0.97, 0.97, 0.97),
  })
  pale.addPage()
  const paleFile = new File([await pale.save()], 'pale.pdf')
  const [cleaned] = await pdf(5, [paleFile], [])
  if ((await PDF.load(cleaned)).getPageCount() !== 3)
    throw Error('Contenu clair supprimé')
  console.log(
    'PASS conservation des textes et motifs pâles, suppression de la page vide',
  )
  home(0)
  openTool(18, 'Métadonnées')
  $('#pick').addFiles([paleFile])
  const meta = Array.from(document.querySelectorAll('#options input'))
  await waitUntil(
    () =>
      meta[1].value === 'Mme Exemple' && meta[2].value === 'Sujet à conserver',
    'Métadonnées absentes',
  )
  const setMeta = async (i, value) => {
    meta[i].value = value
    meta[i].dispatchEvent(new Event('input', { bubbles: true }))
    await $('#run').onclick()
    return PDF.load(await (await fetch($('#out a').href)).arrayBuffer())
  }
  const changed = await setMeta(0, 'Nouveau titre')
  if (
    changed.getTitle() !== 'Nouveau titre' ||
    changed.getAuthor() !== 'Mme Exemple' ||
    changed.getSubject() !== 'Sujet à conserver'
  )
    throw Error('Métadonnées écrasées')
  const cleared = await setMeta(1, '')
  if (cleared.getAuthor() || cleared.getSubject() !== 'Sujet à conserver')
    throw Error('Effacement volontaire impossible')
  console.log(
    'PASS préremplissage, modification et effacement ciblé des métadonnées',
  )
  for (const id of [12, 16, 20]) {
    home(0)
    openTool(id, 'Placement')
    $('#pick').addFiles([f])
    await waitUntil(() => $('#preview'), 'Aperçu de placement absent')
    const fields = $('#options').querySelectorAll('input')
    const paint = (value) => {
      fields[1].value = value
      fields[2].value = value
      fields[2].dispatchEvent(new Event('input', { bubbles: true }))
      return $('#preview').toDataURL()
    }
    const before = paint('10')
    const point = paint('20.5')
    if (before === point || point !== paint('20,5'))
      throw Error('Virgule dans les coordonnées')
  }
  home(2)
  openTool(8, 'Largeur')
  const widthInput = $('#options input')
  widthInput.value = '321'
  widthInput.dispatchEvent(new Event('input', { bubbles: true }))
  if (!$('#width-result').textContent.includes('322'))
    throw Error('Arrondi vidéo non annoncé')
  console.log(
    'PASS coordonnées décimales en aperçu et annonce de la largeur vidéo',
  )
  home(1)
  openTool(7, 'Noir et blanc')
  const gifData = Uint8Array.fromBase64(
    'R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
  )
  $('#pick').addFiles([new File([gifData], 'anim.gif', { type: 'image/gif' })])
  if (!$('#files .gifNotice')?.textContent.includes('première image'))
    throw Error('Avertissement GIF absent')
  console.log('PASS avertissement GIF avant traitement')
  home(2)
  openTool(11, 'Extraire une image')
  $('#pick').addFiles([new File([], 'clip.mp4', { type: 'video/mp4' })])
  const player = $('#view video')
  for (const t of [0.499, 2.997]) {
    Object.defineProperty(player, 'currentTime', {
      value: t,
      configurable: true,
    })
    $('#view button').click()
    if (Number($('#options input').value) !== t)
      throw Error('Position vidéo arrondie')
  }
  console.log('PASS position vidéo à la milliseconde')
  // The permission prompt may finish after the user has left the camera.
  home(0)
  openTool(29, 'Scanner ou photo')
  const devices = navigator.mediaDevices
  const camera = cv.captureStream(1)
  try {
    let finish
    devices.getUserMedia = () =>
      new Promise((resolve) => {
        finish = resolve
      })
    const activate = $('#extra button:last-child')
    const request = activate.onclick()
    home(1)
    openTool(7, 'Noir et blanc')
    finish(camera)
    await request
    if (camera.active || $('#extra video'))
      throw Error('Caméra active après avoir quitté le scanner')
  } finally {
    delete devices.getUserMedia
    camera.getTracks().forEach((track) => track.stop())
  }
  for (const preview of [true, false]) {
    const [cropped] = await images(3, [im], ['85,5', '80'], preview)
    const decoded = await createImageBitmap(cropped)
    if (decoded.width !== 556 || decoded.height !== 120)
      throw Error('Pourcentage de recadrage avec virgule')
    decoded.close()
    const [jpeg] = await images(1, [im], ['70,5'], preview)
    if (jpeg.type !== 'image/jpeg' || !jpeg.size)
      throw Error('Qualité avec virgule')
  }
  console.log('PASS pourcentages décimaux dans les aperçus et exports image')
  const [enlarged] = await images(2, [im], ['975'], true)
  const resized = await createImageBitmap(enlarged)
  if (resized.width !== 975 || resized.height !== 225)
    throw Error('Aperçu de l’agrandissement incorrect')
  resized.close()
  console.log('PASS fermeture caméra simulée et agrandissement image')
  const large = canvas(2560, 512)
  const original = new File([await blob(large)], 'large.png', {
    type: 'image/png',
  })
  const [small] = await images(7, [original], [], true),
    [full] = await images(7, [original], [])
  const a1 = await createImageBitmap(small),
    a2 = await createImageBitmap(full)
  if (a1.width !== 1280 || a2.width !== 2560)
    throw Error('Résolution incorrecte')
  a1.close()
  a2.close()
  home(1)
  openTool(7, 'Noir et blanc')
  $('#pick').addFiles([im, im])
  const action = $('#run').onclick()
  $('.actions button:nth-child(2)').click()
  await action
  if ($('#out a') || busy || !$('#msg').textContent.includes('annulée'))
    throw Error('Annulation impossible')
  console.log('PASS résolution export et annulation de lot')
  home(1)
  openTool(7, 'Noir et blanc')
  $('#pick').addFiles([im])
  await waitUntil(
    () => document.querySelectorAll('.proof img').length === 2,
    'Aperçu image absent',
  )
  await $('#run').onclick()
  if ($('#out a')?.download !== 'test - Plume.png')
    throw Error('Nom de sortie image incorrect')
  home(0)
  openTool(0, 'Organiser les pages')
  $('#pick').addFiles([f])
  await $('#run').onclick()
  const immediate = await PDF.load(
    await (await fetch($('#out a').href)).arrayBuffer(),
  )
  if (immediate.getPageCount() !== 3)
    throw Error('Export lancé avant lecture des pages incomplet')
  console.log(
    'PASS export immédiat des trois pages sans attendre les vignettes',
  )
  await waitUntil(
    () => document.querySelectorAll('.sheets img[src]').length === 3,
    'Vignettes absentes',
  )
  $('.sheets button[title^="Avancer"]').click()
  $('#page-undo').click()
  if ($('#options input').value !== '1, 2, 3')
    throw Error('Annulation du déplacement incorrecte')
  $('#page-redo').click()
  if ($('#options input').value !== '2, 1, 3')
    throw Error('Déplacement incorrect')
  await $('#run').onclick()
  if (!$('#out a') || !$('#out canvas'))
    throw Error('Aperçu du résultat absent')
  home(0)
  openTool(2, 'Diviser')
  $('#pick').addFiles([f])
  await $('#run').onclick()
  if (!$('#view select') || $('#view select').options.length !== 3)
    throw Error('Aperçu ZIP absent')
  home(2)
  openTool(13, 'Noir et blanc')
  window.videoCheck = async () => {
    $('.actions button').click()
    await waitUntil(() => !busy, 'Encodage trop long')
    await waitUntil(
      () =>
        document.querySelectorAll('.proof video').length === 2 &&
        [...document.querySelectorAll('.proof video')].at(-1).readyState >= 2,
      'Aperçu vidéo illisible',
    )
    return true
  }
  console.log('FIN ' + errors)
  if (errors) throw Error('Tests en échec')
}
