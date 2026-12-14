import { renderToStaticMarkup } from 'react-dom/server'
import { contact } from './data/site'
import { projects } from './data/projects'
import { MobilePortfolio, services } from './components/MobilePortfolio'

export function renderPortfolio() {
  return renderToStaticMarkup(
    <div className="portfolio-first-paint">
      <MobilePortfolio staticOnly />
    </div>,
  )
}

const home = 'https://ilya33836-cpu.github.io/'
const author = { '@id': home + '#ilya' }
const website = { '@id': home + '#website' }
const brand = 'Илья — веб-разработчик'

export function renderSchema() {
  const graph = [
    {
      '@type': 'Person', ...author,
      name: 'Илья',
      alternateName: contact.telegramLabel,
      jobTitle: 'Веб-разработчик',
      url: home,
      sameAs: [contact.telegramUrl, 'https://github.com/ilya33836-cpu'],
      makesOffer: services.map(({ name, from, description }) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name, description, provider: author },
        // Only a lower bound is advertised. Custom quotes have no numeric price.
        ...(from !== null && {
          priceSpecification: { '@type': 'PriceSpecification', minPrice: from, priceCurrency: 'RUB' },
        }),
      })),
    },
    {
      '@type': 'WebSite', ...website,
      name: brand,
      alternateName: contact.telegramLabel,
      url: home,
      inLanguage: 'ru',
      publisher: author,
    },
    {
      '@type': 'ProfilePage',
      '@id': home + '#profile',
      url: home,
      name: brand + ' (' + contact.telegramLabel + ')',
      inLanguage: 'ru',
      isPartOf: website,
      mainEntity: author,
      primaryImageOfPage: { '@type': 'ImageObject', contentUrl: home + 'portfolio-social-preview.png' },
      hasPart: projects.map(({ id, title, description, image, url }) => ({
        '@type': 'CreativeWork',
        '@id': home + '#project-' + id,
        name: title,
        description,
        url,
        image: new URL(image, home).href,
        creator: author,
      })),
    },
  ]
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
}
