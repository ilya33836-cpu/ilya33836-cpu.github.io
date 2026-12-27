import './shell.css'
import './components/mobile-portfolio.css'
import './components/mobile-glass.css'

const root = document.getElementById('root')!
const mobile = matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px)')
const aliases: Record<string, string> = {
  '#projects': '#chapter-builder',
  '#services': '#offer-web',
  '#contact': '#chapter-contact',
}
let frame: HTMLIFrameElement | undefined
let unmountMobile: (() => void) | undefined

window.addEventListener('hashchange', () => {
  frame?.contentWindow?.postMessage({
    type: 'portfolio:navigate',
    hash: aliases[location.hash] ?? location.hash,
  }, location.origin)
})
window.addEventListener('message', event => {
  if (!frame || event.origin !== location.origin || event.source !== frame.contentWindow) return
  const { type, hash } = event.data ?? {}
  if (type !== 'portfolio:location' || typeof hash !== 'string' || !/^#[a-zA-Z0-9-]*$/.test(hash)) return
  if (location.hash !== hash) history.replaceState(null, '', hash)
})

async function showPortfolio() {
  if (mobile.matches) {
    frame?.remove()
    frame = undefined
    // The existing HTML stays visible while the mobile controls load.
    const { mountMobile } = await import('./mobile-entry')
    if (mobile.matches && !unmountMobile) unmountMobile = mountMobile(root)
    return
  }
  if (frame) return
  unmountMobile?.()
  unmountMobile = undefined
  frame = document.createElement('iframe')
  frame.className = 'desktop-studio'
  frame.title = 'Илья — интерактивное портфолио: проекты, услуги и контакты'
  const mode = new URLSearchParams(location.search).get('view') === 'flat' ? '&view=flat' : ''
  const chapter = aliases[location.hash] ?? (location.hash || '#studio')
  frame.src = `${import.meta.env.BASE_URL}studio-exact/index.html?panels=2&v=studio-profile-1&ui=studio-screen-gpu-6${mode}${chapter}`
  root.replaceChildren(frame)
}

mobile.addEventListener('change', showPortfolio)
void showPortfolio()
