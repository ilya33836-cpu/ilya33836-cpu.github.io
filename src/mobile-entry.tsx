import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MobilePortfolio } from './components/MobilePortfolio'

export function mountMobile(container: HTMLElement) {
  const root = createRoot(container)
  root.render(<StrictMode><MobilePortfolio /></StrictMode>)
  return () => root.unmount()
}
