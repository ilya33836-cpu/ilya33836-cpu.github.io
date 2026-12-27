export type ProjectAccount = {
  role: string
  login?: string
  email?: string
  password?: string
}

export type Project = {
  id: string
  studioChapter: string
  title: string
  category: string
  description: string
  url: string
  actionLabel?: string
  image: string
  /** Запасное превью, если основной файл не найден. */
  fallbackImage?: string
  /** Галерея экранов для модального окна. */
  gallery?: string[]
  galleryAlt?: string[]
  /** Демо-доступы для авторизации. */
  accounts?: ProjectAccount[]
  /** Отдельное примечание для конкретного демо. */
  demoNote?: string
  stack: string[]
  features: string[]
  featured: boolean
  /** Демо на бесплатном хостинге: первый запуск до 60 сек, вход может потребовать повтора. */
  coldStart?: boolean
  /** Метка «демо на бесплатном хостинге»: показываем предупреждение о долгом старте. */
  vpn?: boolean
}

const BASE = import.meta.env.BASE_URL
const toAsset = (path: string) => `${BASE}${path.replace(/^\//, '')}`

export const projects: Project[] = [
  {
    id: 'autohub',
    studioChapter: 'builder',
    title: 'AUTOHUB',
    category: 'WEB APP / CRM',
    description:
      'Сайт автосервиса с онлайн-записью, личным кабинетом клиента и CRM для сотрудников.',
    url: 'https://autohub-blush.vercel.app/',
    image: '/projects/autohub-home.webp',
    fallbackImage: '/projects/autohub.svg',
    gallery: [
      '/projects/autohub-home.webp',
      '/projects/autohub-crm.webp',
      '/projects/autohub-client.webp',
    ],
    galleryAlt: [
      'Главный экран AUTOHUB',
      'Сводка административной CRM AUTOHUB',
      'Личный кабинет клиента AUTOHUB',
    ],
    stack: ['React', 'FastAPI', 'PostgreSQL'],
    features: [
      'Личный кабинет клиента',
      'История обслуживания автомобиля',
      'Онлайн-запись на сервис',
      'Административная CRM',
    ],
    featured: true,
    demoNote:
      'Для открытия демо может потребоваться VPN, так как сайт размещён на зарубежном хостинге.',
    accounts: [
      { role: 'admin', login: 'admin', email: 'admin@autohub.ru', password: 'Admin-Demo-2026' },
      {
        role: 'manager',
        login: 'manager',
        email: 'manager@autohub.ru',
        password: 'Manager-Demo-2026',
      },
      {
        role: 'client',
        login: 'client',
        email: 'client@example.com',
        password: 'Client-Demo-2026',
      },
    ],
  },
  {
    id: 'express-region',
    studioChapter: 'express',
    title: 'Экспресс Регион',
    category: 'LANDING PAGE',
    description:
      'Сайт экспортёра семян и бобовых. Покупатели могут изучить ассортимент на русском и английском языках, скачать презентацию и обсудить поставку.',
    url: 'https://expressregion.ru/',
    actionLabel: 'Открыть сайт',
    image: '/projects/express-region-1.webp',
    fallbackImage: '/studio-exact/apple-media/desk-express.webp',
    gallery: [
      '/projects/express-region-1.webp',
      '/projects/express-region-2.webp',
      '/projects/express-region-3.webp',
      '/projects/express-region-4.webp',
    ],
    galleryAlt: [
      'Главная страница «Экспресс Регион»',
      'Каталог семян и бобовых',
      'О компании и контакты для связи',
      'Главная страница на английском языке',
    ],
    stack: ['HTML', 'CSS', 'JavaScript'],
    features: [
      'Каталог четырёх видов продукции',
      'Русская и английская версии',
      'Презентация компании в PDF',
      'Связь через Telegram и WhatsApp',
    ],
    featured: false,
  },
  {
    id: 'ai-sales-agent',
    studioChapter: 'knowledge',
    title: 'AI SALES AGENT',
    category: 'AI',
    description:
      'ИИ-консультант уточняет задачу клиента и собирает требования к проекту в одну заявку.',
    url: 'https://nova-digital-frontend-wom5.onrender.com',
    image: '/projects/nova-1.webp',
    fallbackImage: '/projects/ai-sales-agent.svg',
    gallery: [
      '/projects/nova-1.webp',
      '/projects/nova-2.webp',
      '/projects/nova-3.webp',
      '/projects/nova-4.webp',
    ],
    stack: ['React', 'AI', 'FastAPI'],
    features: [
      'Определение типа проекта',
      'Уточняющие вопросы по задаче',
      'Сбор требований в диалоге',
      'Готовый структурированный Lead',
    ],
    featured: true,
    coldStart: true,
    accounts: [
      { role: 'admin', email: 'admin@nova-digital.ai', password: 'ChangeMeImmediately!2024' },
    ],
  },
  {
    id: 'ai-receptionist',
    studioChapter: 'messenger',
    title: 'AI Receptionist',
    category: 'AI Agents',
    description:
      'ИИ-администратор LUMI AI отвечает на вопросы об услугах и ценах в Telegram и на сайте. Заявки и диалоги доступны сотрудникам в панели управления.',
    url: 'https://lumi-ai-receptionist.vercel.app/',
    image: '/projects/lumi-dashboard.png',
    gallery: ['/projects/lumi-dashboard.png'],
    stack: ['React'],
    features: [
      'Автоматические ответы клиентам с помощью ИИ',
      'Консультации по услугам и ценам',
      'Работа с базой знаний компании',
      'Telegram-бот',
      'Чат-виджет для сайта',
      'Сбор заявок от потенциальных клиентов',
      'Уведомления о новых заявках',
      'История диалогов',
      'Передача общения живому сотруднику',
      'Административная панель для управления системой',
    ],
    featured: true,
  },
  {
    id: 'autotech-service',
    studioChapter: 'community',
    title: 'АВТОТЕХ',
    category: 'LANDING PAGE',
    description:
      'Лендинг автосервиса полного цикла: услуги и цены, гарантии, фотогалерея, отзывы и запись на сервис.',
    url: 'https://ilya33836-cpu.github.io/autotech-service/',
    image: '/projects/autotech-1.webp',
    gallery: [
      '/projects/autotech-1.webp',
      '/projects/autotech-2.webp',
      '/projects/autotech-3.webp',
      '/projects/autotech-4.webp',
      '/projects/autotech-5.webp',
    ],
    stack: ['Дизайн', 'Адаптивность', 'Анимации'],
    features: [
      'Каталог услуг и прайс',
      'Фотогалерея сервиса и отзывы',
      'Форма записи на сервис',
      'Адаптивный дизайн',
    ],
    featured: false,
    vpn: true,
  },
  {
    id: 'dentaline',
    studioChapter: 'fitness',
    title: 'DENTALINE',
    category: 'LANDING PAGE',
    description:
      'Современный лендинг частной стоматологии с записью, услугами и ценами.',
    url: 'https://ilya33836-cpu.github.io/dentaline-site/',
    image: '/projects/dentaline-1.webp',
    fallbackImage: '/projects/dentaline.svg',
    gallery: [
      '/projects/dentaline-1.webp',
      '/projects/dentaline-2.webp',
      '/projects/dentaline-3.webp',
      '/projects/dentaline-4.webp',
    ],
    stack: ['Дизайн', 'Адаптивность', 'Анимации'],
    features: ['Онлайн-запись', 'Каталог услуг и цены', 'Адаптивный дизайн'],
    featured: false,
    vpn: true,
  },
  {
    id: 'north-barber',
    studioChapter: 'learning',
    title: 'NORTH BARBER',
    category: 'LANDING PAGE',
    description: 'Премиальный сайт барбершопа с тёмным минималистичным дизайном.',
    url: 'https://ilya33836-cpu.github.io/north-barber-landing/',
    image: '/projects/north-barber-1.webp',
    fallbackImage: '/projects/north-barber.svg',
    gallery: [
      '/projects/north-barber-1.webp',
      '/projects/north-barber-2.webp',
      '/projects/north-barber-3.webp',
      '/projects/north-barber-4.webp',
    ],
    stack: ['Дизайн', 'Адаптивность', 'Анимации'],
    features: ['Тёмная визуальная подача', 'Минималистичный интерфейс', 'Адаптивный дизайн'],
    featured: false,
    vpn: true,
  },
  {
    id: 'forma-home',
    studioChapter: 'medical',
    title: 'FORMA HOME',
    category: 'LANDING PAGE',
    description: 'Сайт студии дизайна интерьеров и архитектуры с портфолио проектов.',
    url: 'https://ilya33836-cpu.github.io/forma-home/',
    image: '/projects/forma-home-1.webp',
    fallbackImage: '/projects/forma-home.svg',
    gallery: [
      '/projects/forma-home-1.webp',
      '/projects/forma-home-2.webp',
      '/projects/forma-home-3.webp',
      '/projects/forma-home-4.webp',
    ],
    stack: ['Дизайн', 'Адаптивность', 'Анимации'],
    features: [
      'Портфолио студии',
      'Современный минимализм',
      'Адаптивный дизайн',
    ],
    featured: false,
    vpn: true,
  },
]

projects.forEach((project) => {
  project.image = toAsset(project.image)
  if (project.fallbackImage) project.fallbackImage = toAsset(project.fallbackImage)
  if (project.gallery) project.gallery = project.gallery.map(toAsset)
})

export const featuredProjects = projects.filter((project) => project.featured)
export const landingProjects = projects.filter((project) => !project.featured)

export function projectFromHash(hash: string) {
  const chapter = hash.match(/^#(?:chapter|case)-(.+)$/)?.[1]
  return projects.find(project => project.studioChapter === chapter)
}
