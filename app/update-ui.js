const pane = document.querySelector('#update-panel'),
  toggle = document.querySelector('#update-auto')
const button = document.querySelector('#updates'),
  statusText = document.querySelector('#update-status')
const check = document.querySelector('#update-check'),
  restart = document.querySelector('#update-install')
const updater = window.nativePDF
let phase
function renderUpdate(s) {
  phase = s.phase
  toggle.checked = s.auto
  statusText.textContent = s.text
  button.textContent =
    phase === 'ready'
      ? 'Mise à jour prête'
      : phase === 'download'
        ? 'Téléchargement…'
        : 'Mises à jour'
  button.classList.toggle('ready', phase === 'ready')
  document
    .querySelectorAll('.app-version')
    .forEach((el) => (el.textContent = 'Version ' + s.current))
  check.disabled = ['checking', 'download'].includes(phase)
  restart.hidden = phase !== 'ready'
  restart.disabled = !!document.querySelector('#run')?.inert
}
async function command(action) {
  try {
    renderUpdate(await updater.update(action))
  } catch {
    statusText.textContent = 'Service indisponible. Réessayez ultérieurement.'
  }
}
updater.updateStatus(renderUpdate)
button.onclick = () => {
  pane.showModal()
  command('state')
}
check.onclick = () => command('check')
restart.onclick = () => command('restart')
toggle.onchange = () => command(toggle.checked ? 'auto' : 'manual')
document.querySelector('#update-github').onclick = () => command('releases')
document.querySelector('#update-close').onclick = () => pane.close()
pane.addEventListener('keydown', (e) => e.stopPropagation())
command('state')
