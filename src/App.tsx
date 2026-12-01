import { useEffect, useRef } from 'react'

const aliases: Record<string, string> = {
  '#projects': '#chapter-builder',
  '#services': '#offer-web',
  '#contact': '#chapter-contact',
  '#about': '#wall-team',
}

export default function App() {
  const frame = useRef<HTMLIFrameElement>(null)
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

  return (
    <iframe
      ref={frame}
      src={`${import.meta.env.BASE_URL}studio-exact/index.html?panels=2&v=services-title-1${initialHash.current}`}
      title="Илья — интерактивное портфолио: проекты, услуги и контакты"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, background: '#f0f3f1' }}
    />
  )
}
