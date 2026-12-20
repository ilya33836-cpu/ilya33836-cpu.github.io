import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MobilePortfolio } from './components/MobilePortfolio'

export function mountMobile(container: HTMLElement) {
  document.documentElement.classList.add('mobile-portfolio-view')
  document.body.classList.add('mobile-portfolio-active')
  const root = createRoot(container)
  root.render(<StrictMode><MobilePortfolio /></StrictMode>)
  return () => root.unmount()
}
