import { renderToStaticMarkup } from 'react-dom/server'
import { MobilePortfolio } from './components/MobilePortfolio'

export function renderPortfolio() {
  return renderToStaticMarkup(
    <div className="portfolio-first-paint">
      <MobilePortfolio staticOnly />
    </div>,
  )
}
