import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { MobilePortfolio } from './components/MobilePortfolio'
import './components/mobile-portfolio.css'
import './components/desktop-flat.css'
import { projects, projectFromHash } from './data/projects'

const deskImage = 'apple-media/studio-desk-hd.webp?v=studio-palette-50'

export async function prepareFlatView() {
  const hash = location.hash
  const showProjects = !hash.includes('contact') && !/offer|wall-video|wall-films|passage|services/.test(hash)
    && /chapter-(?!overview|contact)|mobile-projects|#projects/.test(hash)
  const urls = showProjects ? [(projectFromHash(hash) ?? projects[0]).image]
    : [deskImage]
  await Promise.all(urls.map(async url => {
    const image = new Image()
    image.src = url
    await image.decode().catch(() => {})
  }))
}

export function mountDesktopFlat(onEnterStudio: () => Promise<void>) {
  const host = document.createElement('div')
  host.id = 'desktop-flat-app'
  const hero = document.querySelector<HTMLElement>('#chapter-overview')!
  const heroDescription = hero.querySelector<HTMLElement>('.chapter-description')!
  const wasInert = hero.inert
  hero.inert = false
  const originalDescription = heroDescription.textContent
  heroDescription.textContent = 'Разрабатываю сайты и веб-сервисы, автоматизирую процессы и внедряю ИИ там, где он приносит пользу бизнесу.'
  // Use a native-resolution scene capture on desktop, preserving phone posters.
  const picture = hero.querySelector<HTMLPictureElement>('.intro-fallback')!
  const desktopPoster = document.createElement('source')
  desktopPoster.media = '(min-width: 761px)'
  desktopPoster.srcset = deskImage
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
  document.documentElement.classList.add('desktop-flat-view')
  const root = createRoot(host)
  let entering = false
  const enterStudio = async () => {
    if (entering) return
    entering = true
    try { await onEnterStudio() }
    finally { entering = false }
  }
  flushSync(() => root.render(<MobilePortfolio desktop originalHero={hero} onEnterStudio={enterStudio}/>))
  // The view transition keeps the old screen until the React commit and all
  // visible images are ready; it never exposes an empty mount container.
  const ready = (async () => {
    const visibleImages = [...host.querySelectorAll<HTMLImageElement>('img')].filter(image => {
      const bounds = image.getBoundingClientRect()
      return bounds.bottom > 0 && bounds.top < innerHeight
    })
    await Promise.all(visibleImages.map(image => image.decode().catch(() => {})))
  })()
  return {
    ready,
    unmount() {
      hero.inert = wasInert
      heroDescription.textContent = originalDescription
      desktopPoster.remove()
      poster.loading = previousLoading
      poster.fetchPriority = previousPriority
      marker.replaceWith(hero)
      root.unmount()
      host.remove()
      document.body.classList.remove('desktop-flat-active')
      document.documentElement.classList.remove('desktop-flat-view')
    },
  }
}
