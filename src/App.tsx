import { useEffect, useRef, useState } from 'react'
import { MobilePortfolio } from './components/MobilePortfolio'

const aliases: Record<string, string> = {
  '#projects': '#chapter-builder',
  '#services': '#offer-web',
  '#contact': '#chapter-contact',
  '#about': '#wall-team',
}

export default function App() {
  const frame = useRef<HTMLIFrameElement>(null)
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px)').matches)
  useEffect(() => {
    const query = matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px)')
    const update = () => setMobile(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  // Every fresh page load starts in the studio scene. Navigation hashes are
  // still synchronized after the iframe has loaded.
  const initialHash = useRef('#studio')

  useEffect(() => {
    const syncToScene = () => frame.current?.contentWindow?.postMessage({
      type: 'portfolio:navigate',
      hash: aliases[window.location.hash] ?? window.location.hash,
    }, window.location.origin)
    const syncFromScene = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return
      if (event.data?.type !== 'portfolio:location' || typeof event.data.hash !== 'string') return
      if (!/^#[a-zA-Z0-9-]*$/.test(event.data.hash)) return
      if (window.location.hash !== event.data.hash) window.history.replaceState(null, '', event.data.hash)
    }
    window.addEventListener('hashchange', syncToScene)
    window.addEventListener('message', syncFromScene)
    return () => {
      window.removeEventListener('hashchange', syncToScene)
      window.removeEventListener('message', syncFromScene)
    }
  }, [])

  if (mobile) return <MobilePortfolio />
  return (
    <iframe
      ref={frame}
      src={`${import.meta.env.BASE_URL}studio-exact/index.html?panels=2&v=service-projects-1${initialHash.current}`}
      title="Илья — интерактивное портфолио: проекты, услуги и контакты"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, background: '#f0f3f1' }}
    />
  )
}
