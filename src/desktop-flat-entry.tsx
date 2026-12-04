import { createRoot } from 'react-dom/client'
import { MobilePortfolio } from './components/MobilePortfolio'
import './components/mobile-portfolio.css'
import './components/desktop-flat.css'

export function mountDesktopFlat(onEnterStudio: () => Promise<void>) {
  const host = document.createElement('div')
  host.id = 'desktop-flat-app'
  const hero = document.querySelector<HTMLElement>('#chapter-overview')!
  const heroDescription = hero.querySelector<HTMLElement>('.chapter-description')!
  const originalDescription = heroDescription.textContent
  heroDescription.textContent = 'Разрабатываю сайты и веб-сервисы, автоматизирую процессы и внедряю ИИ там, где он приносит пользу бизнесу.'
  // Use a native-resolution scene capture on desktop, preserving phone posters.
  const picture = hero.querySelector<HTMLPictureElement>('.intro-fallback')!
  const desktopPoster = document.createElement('source')
  desktopPoster.media = '(min-width: 761px)'
  desktopPoster.srcset = 'apple-media/studio-hero-desktop-4k.webp'
  picture.prepend(desktopPoster)
  const poster = picture.querySelector('img')!
  const previousLoading = poster.loading
  const previousPriority = poster.fetchPriority
  poster.loading = 'eager'
  poster.fetchPriority = 'high'
  const marker = document.createComment('original studio hero')
  hero.before(marker)
  document.body.appendChild(host)
  document.body.classList.add('desktop-flat-active')
  const root = createRoot(host)
  let entering = false
  const enterStudio = async () => {
    if (entering) return
    entering = true
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await onEnterStudio()
      return
    }
    // Freeze the current screen so only opacity changes as the ready scene appears.
    const currentPage = host.querySelector<HTMLElement>('.desktop-flat')!
    const snapshot = currentPage.cloneNode(true) as HTMLElement
    snapshot.inert = true
    snapshot.style.width = `${currentPage.clientWidth}px`
    snapshot.querySelectorAll('dialog').forEach(element => element.remove())
    const portal = document.createElement('div')
    portal.className = 'studio-portal'
    portal.setAttribute('role', 'status')
    portal.setAttribute('aria-label', 'Открываем 3D-студию')
    portal.appendChild(snapshot)
    document.body.appendChild(portal)
    snapshot.scrollTop = currentPage.scrollTop
    document.body.classList.add('studio-portal-active')
    try {
      await onEnterStudio()
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      portal.classList.add('studio-portal-reveal')
      await new Promise(resolve => setTimeout(resolve, 1100))
    } finally {
      portal.remove()
      document.body.classList.remove('studio-portal-active')
      entering = false
    }
  }
  root.render(<MobilePortfolio desktop originalHero={hero} onEnterStudio={enterStudio}/>)
  return {
    unmount() {
      heroDescription.textContent = originalDescription
      desktopPoster.remove()
      poster.loading = previousLoading
      poster.fetchPriority = previousPriority
      marker.replaceWith(hero)
      root.unmount()
      host.remove()
      document.body.classList.remove('desktop-flat-active')
    },
  }
}
