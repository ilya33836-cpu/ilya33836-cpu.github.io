import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ArrowLeft, ChevronLeft, ChevronRight, Box, Grid2X2, List, Send, ChevronDown, PanelTop, Database, Bot, Workflow, PenTool } from 'lucide-react'
import { projects, type Project } from '../data/projects'
import { contact } from '../data/site'

const assets = `${import.meta.env.BASE_URL}studio-exact/`
export const services = [
  {
    Icon: PanelTop, name: 'Сайты и лендинги', from: 20000,
    description: 'Проектирую структуру, пишу текст, делаю дизайн и публикую сайт. На телефоне и компьютере посетитель может посмотреть цены, выбрать услугу и оставить заявку.',
    examples: ['dentaline', 'north-barber', 'autotech-service', 'forma-home'],
  },
  {
    Icon: Database, name: 'Сайт + CRM', from: 50000,
    description: 'Подключаю сайт к системе учёта заявок. Например, в AUTOHUB клиент записывается в автосервис и видит историю обслуживания в личном кабинете. Сотрудник работает с заявками в CRM.',
    examples: ['autohub'],
  },
  {
    Icon: Bot, name: 'AI-агенты', from: null,
    description: 'Настраиваю ИИ-агента на материалах компании. Он отвечает на вопросы об услугах и ценах, уточняет задачу и передаёт заявку сотруднику вместе с историей диалога.',
    examples: ['ai-sales-agent'],
  },
  {
    Icon: Workflow, name: 'Автоматизация бизнеса', from: 19900,
    description: 'Связываю сайт, CRM, таблицы и Telegram. Например, когда клиент оставляет заявку, система сохраняет данные и уведомляет менеджера. Ему не нужно переносить контакты вручную.',
    examples: ['ai-receptionist'],
  },
  {
    Icon: Send, name: 'Telegram-боты', from: 15000,
    description: 'Разрабатываю Telegram-ботов для записи и консультаций. Бот показывает услуги, задаёт вопросы и отправляет заявку в CRM или в чат сотрудника.',
    examples: [],
  },
  {
    Icon: PenTool, name: 'Дизайн и разработка', from: null,
    description: 'Сначала собираю прототип и показываю, как клиент пройдёт от первого экрана до заказа. Затем оформляю страницы, программирую формы и проверяю их перед запуском.',
    examples: [],
  },
]
const formatPrice = (from: number | null) =>
  from === null ? 'По задаче' : `От ${from.toLocaleString('ru-RU')} ₽`
const navigation = [
  { id: 'projects', label: 'Проекты', Icon: Grid2X2 },
  { id: 'services', label: 'Услуги', Icon: List },
  { id: 'contact', label: 'Связаться', Icon: Send },
]
const landingIds = new Set(['dentaline', 'north-barber', 'autotech-service', 'forma-home'])

export function MobilePortfolio({ staticOnly = false, desktop = false, originalHero, onEnterStudio }: {
  staticOnly?: boolean
  desktop?: boolean
  originalHero?: HTMLElement
  onEnterStudio?: () => void
}) {
  const [filter, setFilter] = useState('Все')
  const [currentProject, setCurrentProject] = useState(0)
  const projectTrack = useRef<HTMLDivElement>(null)
  const useShowcase = !desktop && !staticOnly
  const [active, setActive] = useState('')
  const [opened, setOpened] = useState<Project | 'studio' | null>(null)
  const [studioLoaded, setStudioLoaded] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const heroSlot = useRef<HTMLDivElement>(null)
  const sectionNavigation = navigation

  useEffect(() => {
    if (!desktop || !originalHero || !heroSlot.current) return
    heroSlot.current.appendChild(originalHero)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const frame = heroSlot.current
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const bounds = frame.getBoundingClientRect()
      const x = (event.clientX - bounds.left) / bounds.width - .5
      const y = (event.clientY - bounds.top) / bounds.height - .5
      frame.style.setProperty('--hero-shift-x', `${-x * 9}px`)
      frame.style.setProperty('--hero-shift-y', `${-y * 7}px`)
    }
    const reset = () => {
      frame.style.setProperty('--hero-shift-x', '0px')
      frame.style.setProperty('--hero-shift-y', '0px')
    }
    frame.addEventListener('pointermove', move, { passive: true })
    frame.addEventListener('pointerleave', reset)
    return () => {
      frame.removeEventListener('pointermove', move)
      frame.removeEventListener('pointerleave', reset)
      reset()
    }
  }, [desktop, originalHero])

  useEffect(() => {
    if (!desktop) return
    const navigate = () => {
      const hash = location.hash
      const section = hash.includes('contact') ? 'contact'
        : /offer|wall-video|wall-films|passage|services/.test(hash) ? 'services'
        : /chapter-(?!overview|contact)|mobile-projects|#projects/.test(hash) ? 'projects' : 'home'
      page.current?.querySelector(`#mobile-${section}`)?.scrollIntoView({ behavior: 'instant' })
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [desktop])

  useEffect(() => {
    const root = page.current
    if (!desktop || !root || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('m-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { root, threshold: .08 })
    const blocks = root.querySelectorAll('.m-project, .m-section-heading, .m-about, .m-service')
    blocks.forEach(block => { block.classList.add('m-reveal'); observer.observe(block) })
    return () => { observer.disconnect(); blocks.forEach(block => block.classList.remove('m-reveal')) }
  }, [desktop, filter])

  useEffect(() => {
    const root = page.current
    if (!root) return
    const update = () => {
      let section = ''
      for (const { id } of sectionNavigation) {
        if ((root.querySelector(`#mobile-${id}`)?.getBoundingClientRect().top ?? Infinity) < innerHeight * .45) section = id
      }
      setActive(section)
    }
    root.addEventListener('scroll', update, { passive: true })
    return () => root.removeEventListener('scroll', update)
  }, [desktop])

  useEffect(() => {
    if (!opened) return
    const modal = dialog.current!
    returnFocus.current = document.activeElement as HTMLElement
    modal.showModal()
    const root = page.current!
    root.style.overflowY = 'hidden'
    return () => {
      root.style.overflowY = ''
      modal.close()
      returnFocus.current?.focus({ preventScroll: true })
    }
  }, [opened])

  const jump = (id: string) => {
    page.current?.querySelector(`#mobile-${id}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    setActive(id)
  }
  const shown = projects.filter(project => filter === 'Все' || (filter === 'Сайты' ? landingIds.has(project.id) : !landingIds.has(project.id)))
  const openStudio = () => { setStudioLoaded(false); setOpened('studio') }

  const updateProjectCount = () => {
    const track = projectTrack.current
    if (!track || track.children.length < 2) return
    const [first, second] = track.children as HTMLCollectionOf<HTMLElement>
    const step = second.offsetLeft - first.offsetLeft
    if (step > 0) setCurrentProject(Math.max(0, Math.min(shown.length - 1, Math.round(track.scrollLeft / step))))
  }

  const moveProject = (delta: number) => {
    const track = projectTrack.current
    const target = track?.children[currentProject + delta] as HTMLElement | undefined
    if (!track || !target) return
    track.scrollTo({
      left: target.offsetLeft - (track.firstElementChild as HTMLElement).offsetLeft,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  return <div className={`mobile-site ${desktop ? 'desktop-flat' : 'm-glass-layout'}`} ref={page}>
    <header className="m-header">
      <a href="#mobile-home" onClick={event => { event.preventDefault(); jump('home') }} className="m-brand"><span className="m-brand-symbol" aria-hidden="true">и</span><span>Илья<span className="m-brand-sub">Веб-разработчик</span></span></a>
      {desktop && <nav className="d-header-nav" aria-label="Разделы сайта">{sectionNavigation.map(({id,label}) => <a key={id} href={`#mobile-${id}`} onClick={event => {event.preventDefault();jump(id)}} aria-current={active === id ? 'location' : undefined}>{label}</a>)}</nav>}
      <a className="m-header-contact" href={contact.telegramUrl} target="_blank" rel="noopener noreferrer">Написать <ArrowUpRight size={17} /></a>
    </header>
    <main>
      {desktop && originalHero ? <div id="mobile-home" className="d-original-hero" ref={heroSlot} onClick={event => {
        const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[data-jump]')
        if (!anchor) return
        event.preventDefault()
        event.stopPropagation()
        jump(anchor.dataset.jump === 'contact' ? 'contact' : 'projects')
      }}/> : <section id="mobile-home" className="m-hero">
        <div className="m-intro">{desktop && <p className="m-kicker">Сайты · CRM · AI</p>}<h1>Веб-сервисы<br/>для бизнеса</h1><p className="m-lead">Делаю сайты для бизнеса, подключаю CRM и разрабатываю Telegram-ботов и ИИ-агентов для работы с клиентами.</p>
          <a className="m-primary" href="#mobile-projects" onClick={event => { event.preventDefault(); jump('projects') }}>Посмотреть проекты <ArrowUpRight size={20} /></a>
        </div>
        <div className="m-studio-preview">
          <img src={`${assets}apple-media/studio-palette-mobile.webp`} alt="Проекты на ноутбуках и телефонах в 3D-студии" loading={staticOnly ? 'lazy' : undefined} fetchPriority={staticOnly ? undefined : 'high'} width="900" height="1200" />
          {!staticOnly && <button onClick={openStudio} className="m-studio-button" aria-haspopup="dialog">
            <span className="m-studio-symbol" aria-hidden="true"><span className="m-studio-cube"><i /><i /><i /></span></span>
            <span className="m-studio-label">Зайти в 3D-студию<small>Интерактивная прогулка по проектам</small></span>
            <ArrowUpRight size={20} aria-hidden="true" />
          </button>}
        </div>
      </section>}
      <section id="mobile-projects" className="m-section">
        <div className="m-section-heading"><h2>Проекты</h2>{!useShowcase && <span>{projects.length} примеров</span>}</div>
        <p className="m-section-intro">Откройте демо, чтобы проверить запись на услугу, личный кабинет или диалог с ИИ-агентом.</p>
        {!staticOnly && <div className="m-filters" aria-label="Фильтр проектов">{['Все', 'Сайты', 'AI и сервисы'].map(label => <button key={label} aria-pressed={filter === label} onClick={() => { setFilter(label); if (label !== filter) setCurrentProject(0) }}>{label}</button>)}</div>}
        <div
          id={useShowcase ? 'mobile-project-showcase' : undefined}
          className={useShowcase ? 'm-projects m-projects-showcase' : 'm-projects'}
          key={useShowcase ? filter : undefined}
          ref={useShowcase ? projectTrack : undefined}
          onScroll={useShowcase ? updateProjectCount : undefined}
        >{shown.map(project => <a className="m-project" key={project.id} href={project.url} aria-haspopup={staticOnly ? undefined : 'dialog'} onClick={event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          setOpened(project)
        }}>
          <div className="m-project-image"><img src={project.image} alt={`Интерфейс ${project.title}`} loading="lazy" decoding="async" onError={event => { if (project.fallbackImage && event.currentTarget.src !== new URL(project.fallbackImage, location.href).href) event.currentTarget.src = project.fallbackImage }} /></div>
          <div className="m-project-copy"><div><h3>{project.title}</h3><p>{project.description}</p></div><span className="m-round-arrow"><ArrowUpRight size={20} /></span></div>
        </a>)}</div>
        {useShowcase && <div className="m-showcase-toolbar">
          <output className="m-showcase-position" aria-label="Текущий проект">{currentProject + 1} из {shown.length}</output>
          <div className="m-showcase-progress" aria-hidden="true">
            <span style={{ transform: `scaleX(${(currentProject + 1) / shown.length})` }} />
          </div>
          <div className="m-showcase-controls">
            <button type="button" aria-controls="mobile-project-showcase" aria-label="Предыдущий проект" aria-disabled={currentProject === 0} onClick={() => moveProject(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
            <button type="button" aria-controls="mobile-project-showcase" aria-label="Следующий проект" aria-disabled={currentProject >= shown.length - 1} onClick={() => moveProject(1)}><ChevronRight size={20} aria-hidden="true" /></button>
          </div>
        </div>}
      </section>
      <section id="mobile-services" className="m-section m-services">
        <h2>Услуги и цены</h2><p className="m-section-intro">Откройте услугу, чтобы узнать, что входит в стоимость.</p>
        {services.map(({ Icon, name, from, description, examples }) => (
          <details className="m-service" key={name}>
            <summary>
              <span className="m-service-glyph" aria-hidden="true"><Icon size={20}/></span>
              <span className="m-service-label"><strong>{name}</strong><small>{formatPrice(from)}</small></span>
              <ChevronDown size={20} aria-hidden="true"/>
            </summary>
            <p>{description}</p>
            {examples.map(id => {
              const project = projects.find(item => item.id === id)
              if (!project) return null
              return <a key={id} className="m-service-project" href={project.url}
                aria-haspopup={staticOnly ? undefined : 'dialog'}
                onClick={event => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  setOpened(project)
                }}>
                Посмотреть проект {id === 'ai-receptionist' ? 'LUMI AI' : project.title} <ArrowUpRight size={18}/>
              </a>
            })}
            <a href={contact.telegramUrl} target="_blank" rel="noopener noreferrer">Обсудить задачу <ArrowUpRight size={18}/></a>
          </details>
        ))}
        <p className="m-price-note">Итоговая стоимость зависит от объёма работ и интеграций. Уточню её после обсуждения задачи.</p>
      </section>
      <section id="mobile-contact" className="m-section m-contact">{desktop && <p className="m-kicker">Связаться</p>}<h2>Расскажите<br/>о вашей задаче</h2><p>Пришлите описание или пример. Обсудим решение, сроки и стоимость.</p><a className="m-primary" href={contact.telegramUrl} target="_blank" rel="noopener noreferrer">Написать в Telegram <Send size={20}/></a><span className="m-contact-handle">{contact.telegramLabel}</span></section>
      <footer className="m-footer">Илья — веб-разработчик <a href="#mobile-home" onClick={event => { event.preventDefault(); jump('home') }}>Наверх ↑</a></footer>
    </main>
    <nav className="m-bottom-nav" aria-label="Разделы портфолио">{sectionNavigation.map(({ id, label, Icon }) => <a key={id} href={`#mobile-${id}`} onClick={event => { event.preventDefault(); jump(id) }} aria-current={active === id ? 'location' : undefined}><Icon size={21}/><span>{label}</span></a>)}</nav>
    {desktop && <button className="d-return-studio" onClick={onEnterStudio}><Box size={18}/>Включить 3D</button>}
    <dialog ref={dialog} className={`m-dialog ${opened === 'studio' ? 'm-dialog-studio' : ''}`} onCancel={() => setOpened(null)} aria-label={opened === 'studio' ? '3D-студия' : opened?.title || 'Проект'}>
      <div className="m-dialog-bar"><button autoFocus onClick={() => setOpened(null)}><ArrowLeft size={20}/> К портфолио</button><span>{opened === 'studio' ? '3D-студия' : 'Пример проекта'}</span></div>
      {opened === 'studio' ? <div className="m-studio-frame">{!studioLoaded && <p className="m-frame-loading" role="status">Открываем студию…</p>}<iframe title="Интерактивная 3D-студия" src={`${assets}index.html?panels=2&v=studio-profile-1&ui=light-glass-3#studio`} onLoad={() => setStudioLoaded(true)}/></div> : opened && <article className="m-project-detail">
        <h2>{opened.title}</h2><p>{opened.description}</p>
        {opened.id === 'ai-receptionist' && <p>Демо в Telegram — <a href="https://t.me/DEMOTESTONGS_bot" target="_blank" rel="noopener noreferrer">@DEMOTESTONGS_bot</a></p>}
        <img src={opened.image} alt={`Главный экран ${opened.title}`} /><ul>{opened.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
        <a className="m-project-demo" href={opened.url} target="_blank" rel="noopener noreferrer">Открыть демо <span className="m-project-action-icon" aria-hidden="true"><ArrowUpRight size={17}/></span></a>
        {opened.coldStart && <p className="m-price-note">Первый запуск демо может занять до минуты.</p>}
        {!!opened.accounts?.length && <details className="m-demo-access"><summary>Доступы для демо <ChevronDown size={18}/></summary>{opened.accounts.map(account => <div key={account.role} data-nosnippet=""><strong>{account.role}</strong><p>Логин: <code>{account.email || account.login}</code></p><p>Пароль: <code>{account.password}</code></p></div>)}</details>}
        {(opened.gallery || []).filter(src => src !== opened.image).map((src, index) => <img key={src} src={src} alt={`${opened.title}: экран ${index + 2}`} loading="lazy"/>)}
        <a className="m-detail-contact" href={contact.telegramUrl} target="_blank" rel="noopener noreferrer">Хочу обсудить похожий проект <span className="m-project-action-icon" aria-hidden="true"><ArrowUpRight size={17}/></span></a>
      </article>}
    </dialog>
  </div>
}
