import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ArrowLeft, ArrowRight, Plus, ChevronDown, Box } from 'lucide-react'
import { projects, projectFromHash, type Project } from '../data/projects'
import { contact } from '../data/site'
import './portfolio-editorial.css'

const assets = import.meta.env.BASE_URL + 'studio-exact/'
const sites = projects.filter(project => project.category === 'LANDING PAGE')
const apps = projects.filter(project => project.category !== 'LANDING PAGE')
export const services = [
  {
    name: 'Сайты и лендинги', from: 20000,
    description: 'Проектирую структуру, пишу текст, делаю дизайн и публикую сайт. На телефоне и компьютере посетитель может посмотреть цены, выбрать услугу и оставить заявку.',
    examples: ['express-region', 'dentaline', 'north-barber', 'autotech-service', 'forma-home'],
  },
  {
    name: 'Сайт + CRM', from: 50000,
    description: 'Подключаю сайт к системе учёта заявок. Например, в AUTOHUB клиент записывается в автосервис и видит историю обслуживания в личном кабинете. Сотрудник работает с заявками в CRM.',
    examples: ['autohub'],
  },
  {
    name: 'AI-агенты', from: null,
    description: 'Настраиваю ИИ-агента на материалах компании. Он отвечает на вопросы об услугах и ценах, уточняет задачу и передаёт заявку сотруднику вместе с историей диалога.',
    examples: ['ai-sales-agent'],
  },
  {
    name: 'Автоматизация бизнеса', from: 19900,
    description: 'Связываю сайт, CRM, таблицы и Telegram. Например, когда клиент оставляет заявку, система сохраняет данные и уведомляет менеджера. Ему не нужно переносить контакты вручную.',
    examples: ['ai-receptionist'],
  },
  {
    name: 'Telegram-боты', from: 15000,
    description: 'Разрабатываю Telegram-ботов для записи и консультаций. Бот показывает услуги, задаёт вопросы и отправляет заявку в CRM или в чат сотрудника.',
    examples: ['ai-receptionist'],
  },
  {
    name: 'Дизайн и разработка', from: null,
    description: 'Сначала собираю прототип и показываю, как клиент пройдёт от первого экрана до заказа. Затем оформляю страницы, программирую формы и проверяю их перед запуском.',
    examples: [],
  },
]
const formatPrice = (from: number | null) =>
  from === null ? 'По задаче' : 'От ' + from.toLocaleString('ru-RU') + ' ₽'
const navigation = [
  { id: 'projects', label: 'Проекты' },
  { id: 'services', label: 'Услуги' },
  { id: 'contact', label: 'Связаться' },
]
const workSteps = [
  { title: 'Понять задачу', text: 'Разбираю путь клиента и то, как сейчас работает команда.' },
  { title: 'Собрать структуру', text: 'Определяю нужные экраны, данные и связи между ними.' },
  { title: 'Разработать', text: 'Делаю интерфейс, серверную часть и интеграции.' },
  { title: 'Проверить и запустить', text: 'Прохожу сценарии на телефоне и компьютере, затем публикую.' },
]
const questions = [
  {
    question: 'С чего начинается работа?',
    answer: 'С короткого разговора о задаче, пользователях и нужных функциях. После этого можно определить состав работ и оценить стоимость.',
  },
  {
    question: 'Можно подключить CRM к уже существующему сайту?',
    answer: 'Да. Сначала смотрю, как устроен сайт и где хранятся заявки, затем предлагаю подходящую интеграцию.',
  },
  {
    question: 'Что означает цена «от»?',
    answer: 'Это цена стартового варианта. Итог зависит от количества экранов, функций и подключаемых сервисов.',
  },
  {
    question: 'Как посмотреть проекты?',
    answer: 'Выберите проект в списке, нажмите на изображение, затем на «Открыть демо». Для некоторых демонстраций может потребоваться VPN или немного времени на первый запуск.',
  },
]

export function MobilePortfolio({ staticOnly = false, desktop = false, originalHero, onEnterStudio }: {
  staticOnly?: boolean
  desktop?: boolean
  originalHero?: HTMLElement
  onEnterStudio?: () => void
}) {
  const [filter, setFilter] = useState('Все')
  const [position, setPosition] = useState(0)
  const swipe = useRef<{x: number, y: number} | null>(null)
  const [active, setActive] = useState('')
  const [opened, setOpened] = useState<Project | 'studio' | null>(null)
  const [studioLoaded, setStudioLoaded] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const heroSlot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (desktop) return
    document.documentElement.classList.add('mobile-portfolio-view')
    document.body.classList.add('mobile-portfolio-active')
    return () => {
      document.documentElement.classList.remove('mobile-portfolio-view')
      document.body.classList.remove('mobile-portfolio-active')
    }
  }, [desktop])

  useEffect(() => {
    if (!desktop || !originalHero || !heroSlot.current) return
    heroSlot.current.appendChild(originalHero)
  }, [desktop, originalHero])

  useEffect(() => {
    const navigate = () => {
      const hash = location.hash
      const project = projectFromHash(hash)
      if (project) {
        const isSite = sites.includes(project)
        setFilter(isSite ? 'Сайты' : 'Все')
        setPosition((isSite ? sites : projects).indexOf(project))
        if (hash.startsWith('#case-')) setOpened(project)
      }
      const section = project ? 'projects' : hash.includes('contact') ? 'contact'
        : /process/.test(hash) ? 'process'
        : /faq|questions/.test(hash) ? 'faq'
        : /about/.test(hash) ? 'about'
        : /offer|wall-video|wall-films|passage|services/.test(hash) ? 'services'
        : /chapter-(?!overview|contact)|mobile-projects|#projects/.test(hash) ? 'projects' : 'home'
      const destination = page.current?.querySelector('#mobile-' + section)
      if (destination) destination.scrollIntoView({ behavior: 'instant' })
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [desktop])

  useEffect(() => {
    if (!desktop) return
    const update = () => {
      let section = ''
      for (const { id } of navigation) {
        const element = page.current?.querySelector('#mobile-' + id)
        if ((element?.getBoundingClientRect().top ?? Infinity) < innerHeight * .45) section = id
      }
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) section = 'contact'
      setActive(section)
    }
    window.addEventListener('scroll', update, { passive: true })
    update()
    return () => window.removeEventListener('scroll', update)
  }, [desktop])

  useEffect(() => {
    if (!opened) return
    const modal = dialog.current!
    returnFocus.current = document.activeElement as HTMLElement
    const previousOverflow = document.body.style.overflow
    const previousScroll = document.documentElement.style.overflow
    const closeStudio = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === modal.querySelector('iframe')?.contentWindow
        && event.data?.type === 'portfolio:close-studio') setOpened(null)
    }
    if (opened === 'studio') window.addEventListener('message', closeStudio)
    modal.showModal()
    modal.scrollTop = 0
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('message', closeStudio)
      document.documentElement.style.overflow = previousScroll
      document.body.style.overflow = previousOverflow
      modal.close()
      returnFocus.current?.focus({ preventScroll: true })
    }
  }, [opened])

  const jump = (id: string) => {
    page.current?.querySelector('#mobile-' + id)?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
    setActive(id)
  }
  const shown = filter === 'Все' ? projects : filter === 'Сайты' ? sites : apps
  const selected = shown[position] || shown[0]
  const step = (direction: number) => setPosition(index => (index + direction + shown.length) % shown.length)
  const openStudio = () => { setStudioLoaded(false); setOpened('studio') }
  const number = (value: number) => String(value).padStart(2, '0')
  const openProject = (project: Project) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setOpened(project)
  }

  return <div className={'mobile-site ' + (desktop ? 'desktop-flat' : 'm-glass-layout')} ref={page}>
    <header className="m-header">
      <a href="#mobile-home" onClick={event => { event.preventDefault(); jump('home') }} className="m-brand">
        <span className="m-brand-symbol" aria-hidden="true">и</span>
        <span>Илья<span className="m-brand-sub">Веб-разработчик</span></span>
      </a>
      {desktop && (
        <nav className="d-header-nav" aria-label="Разделы сайта">
          {navigation.map(({ id, label }) => (
            <a key={id} href={'#mobile-' + id} onClick={event => { event.preventDefault(); jump(id) }}
              aria-current={active === id ? 'location' : undefined}>{label}</a>
          ))}
        </nav>
      )}
      <a className="m-header-contact" href={contact.telegramUrl} target="_blank" rel="noopener noreferrer">
        Написать <ArrowUpRight size={17} />
      </a>
    </header>
    <main>
      {desktop && originalHero ? <div id="mobile-home" className="d-original-hero" ref={heroSlot} onClick={event => {
        const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[data-jump]')
        if (!anchor) return
        event.preventDefault()
        event.stopPropagation()
        jump(anchor.dataset.jump === 'contact' ? 'contact' : 'projects')
      }}/> : <section id="mobile-home" className="m-hero">
        <div className="m-intro">
          {desktop && <p className="m-kicker">Сайты · CRM · AI</p>}
          <h1>Веб-сервисы<br/>для бизнеса</h1>
          <p className="m-lead">Делаю сайты для бизнеса, подключаю CRM и разрабатываю Telegram-ботов и ИИ-агентов для работы с клиентами.</p>
          <a className="m-primary" href="#mobile-projects" onClick={event => { event.preventDefault(); jump('projects') }}>
            Посмотреть проекты <ArrowUpRight size={20} />
          </a>
        </div>
        <div className="m-studio-preview">
          <img src={assets + 'apple-media/studio-palette-mobile.jpg?v=studio-palette-50'} alt="Проекты на ноутбуках и телефонах в 3D-студии"
            loading={staticOnly ? 'lazy' : undefined} fetchPriority={staticOnly ? undefined : 'high'} width="835" height="1884" />
          {!staticOnly && <button onClick={openStudio} className="m-studio-button" aria-haspopup="dialog">
            <span className="m-studio-symbol" aria-hidden="true"><span className="m-studio-cube"><i /><i /><i /></span></span>
            <span className="m-studio-label">Зайти в 3D-студию<small>Интерактивная прогулка по проектам</small></span>
            <ArrowUpRight size={20} aria-hidden="true" />
          </button>}
        </div>
      </section>}

      {!desktop && (
        <nav className="m-anchor-row" aria-label="Разделы портфолио">
          {[
            { id: 'projects', label: 'Работы' },
            { id: 'process', label: 'Как работаю' },
            { id: 'services', label: 'Услуги' },
            { id: 'faq', label: 'Вопросы' },
          ].map(item => (
            <a key={item.id} href={'#mobile-' + item.id} onClick={event => { event.preventDefault(); jump(item.id) }}>{item.label}</a>
          ))}
        </nav>
      )}

      <div className="folio">
        <section id="mobile-projects" className="collection">
          <div className="wrap">
            <div className="collection-head">
              <h2>Проекты<sup>{number(shown.length)}</sup></h2>
              <div className="selectors" role="group" aria-label="Фильтр проектов">
                {['Все', 'Сайты', 'AI и сервисы'].map(label =>
                  <button key={label} aria-pressed={filter === label} onClick={() => { setFilter(label); setPosition(0) }}>{label}</button>)}
              </div>
            </div>
            <div className="showroom">
              <div className="exhibit">
                <a className="proof" data-art={selected.id} href={selected.url} onClick={openProject(selected)}
                  aria-haspopup="dialog" aria-label={'Открыть проект ' + selected.title}
                  onTouchStart={event => {
                    const point = event.touches[0]
                    swipe.current = event.touches.length === 1 ? {x:point.clientX, y:point.clientY} : null
                  }}
                  onTouchCancel={() => { swipe.current = null }}
                  onTouchEnd={event => {
                    if (!swipe.current) return
                    const point = event.changedTouches[0]
                    const dx = point.clientX - swipe.current.x
                    const dy = point.clientY - swipe.current.y
                    swipe.current = null
                    if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.6)) step(dx < 0 ? 1 : -1)
                  }}>
                  <span className="print" key={selected.id}>
                    <img src={selected.image} alt={'Интерфейс ' + selected.title} decoding="async" loading="lazy"
                      onError={event => { if (selected.fallbackImage && event.currentTarget.getAttribute('src') !== selected.fallbackImage) event.currentTarget.src = selected.fallbackImage }}/>
                  </span>
                  <span className="proof-mark" aria-hidden="true">{number(position + 1)} / {number(shown.length)}</span>
                  <ArrowUpRight aria-hidden="true"/>
                </a>
                <div className="caption">
                  <div aria-live="polite" aria-atomic="true">
                    <h3><a href={selected.url} onClick={openProject(selected)} aria-haspopup="dialog">{selected.title} <ArrowUpRight size={22}/></a></h3>
                    <p>{selected.description}</p>
                  </div>
                  <div className="pager">
                    <button aria-label="Предыдущий проект" onClick={() => step(-1)}><ArrowLeft/></button>
                    <button aria-label="Следующий проект" onClick={() => step(1)}><ArrowRight/></button>
                  </div>
                </div>
              </div>
              <div className="directory" aria-label="Выбор проекта" role="group">
                {shown.map((project, index) => <button key={project.id} aria-pressed={selected === project}
                  onClick={() => setPosition(index)}>
                  <span>{project.title}</span><small>{project.category === 'LANDING PAGE' ? 'Сайт' : project.category}</small>
                </button>)}
              </div>
            </div>
          </div>
        </section>

        <section id="mobile-services" className="rates">
          <div className="wrap split">
            <div>
              <h2>Услуги<br/>и цены</h2>
              <p>Окончательную стоимость согласуем до начала работы, когда определим функции и число экранов.</p>
              <img src={assets + 'apple-media/workroom.svg'} className="sketch" loading="lazy" alt="" width="420" height="235"/>
            </div>
            <div className="ledger">
              {services.map(({ name, from, description, examples }) => (
                <details key={name}>
                  <summary><strong>{name}</strong><span>{formatPrice(from)}</span><Plus aria-hidden="true"/></summary>
                  <div className="answer">
                    <p>{description}</p>
                    {examples.map(id => {
                      const project = projects.find(item => item.id === id)
                      return project && <a key={id} href={project.url} aria-haspopup="dialog" onClick={openProject(project)}>
                        {project.title} <ArrowUpRight size={16}/>
                      </a>
                    })}
                    <a href={contact.telegramUrl} target="_blank" rel="noopener noreferrer">Обсудить в Telegram <ArrowUpRight size={16}/></a>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="mobile-process" className="method wrap">
          <h2>Как я работаю</h2>
          <ol>{workSteps.map((step, index) => (
            <li key={step.title}>
              <svg viewBox="0 0 124 102" aria-hidden="true">
                {Array.from({ length: index + 1 }, (_, layer) =>
                  <g key={layer} transform={'translate(0 ' + (33 - layer * 11) + ')'}>
                    <path d="M5 31 62 3 119 31 62 59Z" fill={layer === index ? '#ffd0aa' : '#f8faf5'}/>
                    <path d="M5 31v5l57 28 57-28v-5L62 59ZM62 59v5" fill={layer === index ? '#ef693e' : '#b5cfc3'}/>
                    {layer === index && <g strokeWidth="2">
                      <path d="m27 30 35-17 13 6-35 17z" fill="#fffbef"/>
                      <path d="m47 39 35-17m-28 21 35-17m-28 21 14-7"/>
                    </g>}
                  </g>)}
              </svg>
              <h3>{step.title}</h3><p>{step.text}</p>
            </li>
          ))}</ol>
        </section>
        <section id="mobile-about" className="bio wrap">
          <h2>Илья<span> / </span>Веб-разработчик</h2>
          <p>Больше двух лет разрабатываю сайты и сервисы. Сам проектирую экраны, пишу код и связываю сайт с CRM и Telegram.</p>
          <dl><div><dt>Интерфейсы</dt><dd>React + TypeScript</dd></div><div><dt>Сервер</dt><dd>FastAPI + PostgreSQL</dd></div></dl>
        </section>
        <section id="mobile-faq" className="questions wrap split">
          <h2>Частые <br/>вопросы</h2>
          <div className="ledger">
            {questions.map(item => (
              <details key={item.question}>
                <summary><strong>{item.question}</strong><Plus aria-hidden="true"/></summary>
                <p className="answer">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section id="mobile-contact" className="letter">
          <div className="wrap">
            <div>
              <h2>Обсудим проект?</h2>
              <p>Напишите в Telegram, что хотите запустить или упростить. Я уточню детали и предложу план работы.</p>
              <a href={contact.telegramUrl} target="_blank" rel="noopener noreferrer">{contact.telegramLabel} <ArrowUpRight/></a>
            </div>
            <svg viewBox="0 0 340 234" aria-hidden="true">
              <path d="M3 190c109 26 172-93 90-74-58 13-27 122 95 59" stroke="#1b544a" strokeWidth="1.5" strokeDasharray="6 6" fill="none"/>
              <g stroke="#713923" strokeWidth="1.3" strokeLinejoin="round">
                <path d="M64 86 323 13 224 220 167 130Z" fill="#ff7544"/>
                <path d="M64 86 323 13 144 113Z" fill="#fff8e9"/>
                <path d="M144 113 323 13 169 135 141 182Z" fill="#c9542e"/>
                <path d="m141 182 28-47 34 31Z" fill="#97391e"/>
                <path d="M169 135 323 13 224 220Z" fill="#ff9963"/>
              </g>
            </svg>
          </div>
        </section>
        <footer className="wrap"><span>Илья · веб-разработка</span>
          <a href="#mobile-home" onClick={event => { event.preventDefault(); jump('home') }}>Наверх ↑</a>
        </footer>
      </div>
    </main>
    {desktop && <button className="d-return-studio" onClick={onEnterStudio}><Box size={18}/>Включить 3D</button>}
    <dialog ref={dialog} className={'m-dialog ' + (opened === 'studio' ? 'm-dialog-studio' : '')}
      onCancel={() => setOpened(null)} aria-label={opened === 'studio' ? '3D-студия' : opened?.title || 'Проект'}>
      <div className="m-dialog-bar">
        <button autoFocus onClick={() => setOpened(null)}><ArrowLeft size={20}/> К портфолио</button>
        <span>{opened === 'studio' ? '3D-студия' : 'Пример проекта'}</span>
      </div>
      {opened === 'studio' ? <div className="m-studio-frame">
        {!studioLoaded && <p className="m-frame-loading" role="status">Открываем студию…</p>}
        <iframe title="Интерактивная 3D-студия" src={assets + 'index.html?phoneDialog=1&panels=2&v=studio-profile-1&ui=light-glass-4#studio'}
          onLoad={() => setStudioLoaded(true)}/>
      </div> : opened && <article className="m-project-detail">
        <div className="detail-meta">{opened.category} · {opened.stack.join(' / ')}</div>
        <h2>{opened.title}</h2><p>{opened.description}</p>
        {opened.id === 'ai-receptionist' && <p>Демо в Telegram — <a href="https://t.me/DEMOTESTONGS_bot" target="_blank" rel="noopener noreferrer">@DEMOTESTONGS_bot</a></p>}
        <img src={opened.image} alt={'Главный экран ' + opened.title} />
        <ul>{opened.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
        <a className="m-project-demo" href={opened.url} target="_blank" rel="noopener noreferrer">
          {opened.actionLabel ?? 'Открыть демо'} <span className="m-project-action-icon" aria-hidden="true"><ArrowUpRight size={17}/></span>
        </a>
        {opened.demoNote && <p className="m-price-note">{opened.demoNote}</p>}
        {opened.coldStart && <p className="m-price-note">Первый запуск демо может занять до минуты.</p>}
        {!!opened.accounts?.length && <details className="m-demo-access">
          <summary>Доступы для демо <ChevronDown size={18}/></summary>
          {opened.accounts.map(account => <div key={account.role} data-nosnippet="">
            <strong>{account.role}</strong><p>Логин: <code>{account.email || account.login}</code></p><p>Пароль: <code>{account.password}</code></p>
          </div>)}
        </details>}
        {(opened.gallery || []).filter(src => src !== opened.image).map((src, index) => (
          <img key={src} src={src} alt={opened.galleryAlt?.[index + 1] ?? opened.title + ': экран ' + (index + 2)} loading="lazy"/>
        ))}
        <a className="m-detail-contact" href={contact.telegramUrl} target="_blank" rel="noopener noreferrer">
          Обсудить похожий проект <span className="m-project-action-icon" aria-hidden="true"><ArrowUpRight size={17}/></span>
        </a>
      </article>}
    </dialog>
  </div>
}
