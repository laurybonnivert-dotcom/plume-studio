import { listDrafts, hasDraft, clearDraft } from './drafts'
const $ = (s) => document.querySelector(s)
const get = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('plume.' + k)) ?? fallback
  } catch {
    return fallback
  }
}
const put = (k, v) => localStorage.setItem('plume.' + k, JSON.stringify(v))
const clean = (s) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
const saved = new Set(get('stars', []))
let recent = get('recent', []),
  area = 'home'
const theme = $('#theme'),
  system = matchMedia('(prefers-color-scheme: dark)')
theme.value = get('theme', 'auto')
function apply() {
  document.documentElement.dataset.mode =
    theme.value === 'auto' ? (system.matches ? 'dark' : 'light') : theme.value
}
theme.onchange = () => {
  put('theme', theme.value)
  apply()
}
system.onchange = apply
apply()
export function workspace(lists, names, draw, leave, enter) {
  const tools = lists.flatMap((groups, t) => {
    let i = 0
    return groups.flatMap(([group, ...labels]) =>
      labels.map((raw) => {
        const [label, icon] = raw.split('|')
        return { label, group, icon, t, key: t + '-' + i, id: i++ }
      }),
    )
  })
  const find = (k) => tools.find((x) => x.key === k)
  function open(tool) {
    if (!tool || !leave()) return
    recent = [tool.key, ...recent.filter((k) => k !== tool.key)].slice(0, 8)
    put('recent', recent)
    $('#q').value = ''
    enter(tool)
  }
  function show(target = area, query = false) {
    if (!leave()) return
    area = target
    if (!query) $('#q').value = ''
    const term = clean($('#q').value)
    const menu = [
      ['home', 'Accueil', 'layout-dashboard'],
      ['stars', 'Favoris', 'star'],
      ['draft', 'Brouillons', 'files'],
      ['recent', 'Récents', 'history'],
      ...[0, 1, 2].map((t) => [
        t,
        names[t],
        ['file-text', 'images', 'clapperboard'][t],
      ]),
    ]
    const nav = $('nav')
    nav.replaceChildren()
    for (const [key, name, ic] of menu) {
      if (key === 0)
        nav.insertAdjacentHTML('beforeend', '<small>ATELIERS</small>')
      const b = document.createElement('button')
      b.innerHTML = '<b data-lucide="' + ic + '"></b>' + name
      if (key === area && !term) {
        b.classList.add('active')
        b.setAttribute('aria-current', 'page')
      }
      b.onclick = () => show(key)
      nav.append(b)
    }
    const a = $('article')
    a.replaceChildren()
    a.className = 'catalogue'
    const heading = (tag, text) => {
      const h = document.createElement(tag)
      h.textContent = text
      a.append(h)
      return h
    }
    function group(title, items, draft = false) {
      const rows = items.filter(Boolean)
      if (!rows.length) return
      if (title) heading('h2', title)
      const g = document.createElement('div')
      g.className = 'cards'
      for (const tool of rows) {
        const card = document.createElement('div')
        card.className = 'card kind' + tool.t
        const start = document.createElement('button')
        start.className = 'open'
        start.dataset.tool = tool.key
        const extra = draft
          ? listDrafts().find((d) => d.key === tool.key)
          : null
        const subtitle = extra
          ? extra.temporary
            ? 'Cette session'
            : new Date(extra.time).toLocaleString('fr-FR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })
          : names[tool.t] + (hasDraft(tool.key) ? ' · Reprendre' : '')
        start.innerHTML =
          '<i><b data-lucide="' +
          tool.icon +
          '"></b></i><span>' +
          tool.label +
          '<small>' +
          subtitle +
          '</small></span>'
        start.onclick = () => open(tool)
        const star = document.createElement('button')
        star.className = 'star'
        const isFav = saved.has(tool.key)
        star.title = draft
          ? 'Effacer ce brouillon'
          : isFav
            ? 'Retirer des favoris'
            : 'Ajouter aux favoris'
        star.setAttribute('aria-label', star.title + ' · ' + tool.label)
        if (!draft) star.setAttribute('aria-pressed', String(isFav))
        star.innerHTML =
          '<b data-lucide="' + (draft ? 'trash-2' : 'star') + '"></b>'
        star.onclick = () => {
          const y = scrollY
          if (draft) {
            if (
              !confirm(
                'Effacer le brouillon « ' +
                  tool.label +
                  ' » ? Les originaux seront conservés.',
              )
            )
              return
            if (!clearDraft(tool.key)) {
              alert('Impossible d’effacer le brouillon.')
              return
            }
          } else {
            if (isFav) saved.delete(tool.key)
            else saved.add(tool.key)
            put('stars', [...saved])
          }
          show(area, true)
          window.scrollTo(0, y)
        }
        card.append(start, star)
        g.append(card)
      }
      a.append(g)
    }
    const drafts = listDrafts().map((d) => find(d.key))
    const title = term
      ? 'Recherche'
      : area === 'home'
        ? 'Votre studio'
        : typeof target === 'number'
          ? 'Atelier ' + names[target]
          : menu.find((m) => m[0] === area)[1]
    heading('h1', title)
    if (term) {
      const results = tools.filter((x) =>
        term
          .split(/\s+/)
          .every((word) =>
            clean(x.label + ' ' + names[x.t] + ' ' + x.group).includes(word),
          ),
      )
      heading(
        'p',
        results.length + ' outil(s) trouvé(s) dans les trois ateliers.',
      )
      group('', results)
    } else if (area === 'home') {
      heading(
        'p',
        'Retrouvez vos outils et reprenez vos projets sur cet appareil.',
      )
      const strip = document.createElement('div')
      strip.className = 'strip'
      for (let t = 0; t < 3; t++) {
        const b = document.createElement('button')
        b.className = 'kind' + t
        b.innerHTML =
          '<b data-lucide="' +
          menu[t + 4][2] +
          '"></b><span>' +
          names[t] +
          '<small>' +
          tools.filter((x) => x.t === t).length +
          ' outils</small></span><b data-lucide="arrow-up-right"></b>'
        b.onclick = () => show(t)
        strip.append(b)
      }
      a.append(strip)
      group('Reprendre', drafts.slice(0, 3))
      if (saved.size) group('Favoris', [...saved].map(find))
      if (recent.length) group('Outils récents', recent.map(find).slice(0, 3))
      group(
        'Accès rapide',
        ['0-30', '0-1', '0-0', '1-2', '1-0', '2-0', '0-26', '0-25', '2-7'].map(
          find,
        ),
      )
    } else if (area === 'stars') {
      group('', [...saved].map(find))
      if (!saved.size)
        heading('p', 'Cliquez sur l’étoile d’un outil pour le retrouver ici.')
    } else if (area === 'draft') {
      heading(
        'p',
        'Un brouillon par outil. Les réglages, le texte saisi et les chemins des fichiers sont conservés localement. Les captures restent disponibles pendant la session.',
      )
      const label = heading('label', ''),
        box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = localStorage.getItem('plume.persist') !== 'off'
      box.onchange = () =>
        localStorage.setItem('plume.persist', box.checked ? 'on' : 'off')
      label.className = 'savePref'
      label.append(box, 'Conserver les prochains changements après fermeture')
      label.title =
        'Si cette option est désactivée, les changements restent en mémoire pendant la session. Les anciens brouillons restent sur le disque.'
      heading(
        'small',
        'Désactiver cette option laisse les anciens brouillons sur le disque. La corbeille efface le brouillon sélectionné sans toucher aux originaux.',
      )
      group('', drafts, true)
      if (!drafts.length) heading('p', 'Aucun brouillon enregistré.')
    } else if (area === 'recent') {
      group('', recent.map(find))
      if (recent.length) {
        const b = heading('button', 'Effacer les outils récents')
        b.onclick = () => {
          recent = []
          put('recent', [])
          show(area)
        }
      } else heading('p', 'Vos derniers outils apparaîtront ici.')
    } else {
      for (const [label] of area === 0
        ? [lists[0].at(-1), ...lists[0].slice(0, -1)]
        : lists[area])
        group(
          label,
          tools.filter((x) => x.t === area && x.group === label),
        )
    }
    draw()
  }
  $('#q').oninput = () => show(area, true)
  $('#q').onkeydown = (e) => {
    if (e.key === 'Enter') $('.open')?.click()
  }
  return { show, open: (key) => open(find(key)) }
}
