export interface ServiceCategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  categorySlug: string;
  name: string;
  slug: string;
  shortNote: string;
  description: string;
  durationMinutes: number;
  priceUzs: number;
  isFeatured: boolean;
  sortOrder: number;
}

export interface BarberPortfolioItem {
  id: string;
  barberId: string;
  imageUrl: string;
  caption: string;
  sortOrder: number;
}

export interface BarberItem {
  id: string;
  slug: string;
  name: string;
  grade: string;
  experienceYears: number;
  bio: string;
  approach: string;
  specializations: string[];
  avatarUrl: string;
  ratingAvg: number;
  reviewsCount: number;
  nextSlotLabel: string;
  nextSlotDate: string;
  nextSlotTime: string;
  nextSlotServiceSlug: string;
  sortOrder: number;
  portfolio: BarberPortfolioItem[];
}

export interface ReviewItem {
  id: string;
  barberId: string;
  barberSlug: string;
  barberName: string;
  clientName: string;
  serviceName: string;
  rating: number;
  comment: string;
  dateLabel: string;
  adminReply?: string;
}

export const SERVICE_CATEGORIES: ServiceCategoryItem[] = [
  {
    id: "cat-haircuts",
    name: "Стрижки",
    slug: "haircuts",
    description: "Архитектурные формы с учётом роста волос и геометрии лица.",
    sortOrder: 1,
  },
  {
    id: "cat-beard",
    name: "Борода и бритьё",
    slug: "beard",
    description: "Ритуалы опасной бритвы, горячего полотенца и точной окантовки.",
    sortOrder: 2,
  },
  {
    id: "cat-complex",
    name: "Комплексы",
    slug: "complex",
    description: "Выверенные сеты для полного обновления образа за один визит.",
    sortOrder: 3,
  },
  {
    id: "cat-care",
    name: "Уход",
    slug: "care",
    description: "Камуфляж седины, глубокий детокс кожи головы и спа-ритуалы.",
    sortOrder: 4,
  },
];

export const SERVICES: ServiceItem[] = [
  {
    id: "srv-signature-cut",
    categoryId: "cat-haircuts",
    categorySlug: "haircuts",
    name: "Фирменная мужская стрижка",
    slug: "signature-cut",
    shortNote: "Консультация, мытьё, укладка",
    description:
      "Индивидуальный подбор силуэта под анатомию головы и структуру волос. Завершается мытьём с лёгким массажем и укладкой премиальными матовыми стайлингами.",
    durationMinutes: 60,
    priceUzs: 200000,
    isFeatured: true,
    sortOrder: 1,
  },
  {
    id: "srv-skin-fade",
    categoryId: "cat-haircuts",
    categorySlug: "haircuts",
    name: "Архитектурный Skin Fade",
    slug: "skin-fade",
    shortNote: "Плавный градиент от нуля",
    description:
      "Ювелирный переход в ноль с чистой текстурой в верхней зоне. Идеальная геометрия висков и затылка, которая держит форму до трёх недель.",
    durationMinutes: 60,
    priceUzs: 190000,
    isFeatured: true,
    sortOrder: 2,
  },
  {
    id: "srv-noir-ritual",
    categoryId: "cat-complex",
    categorySlug: "complex",
    name: "Ритуал NOIR: стрижка + борода",
    slug: "noir-ritual",
    shortNote: "Наш флагманский комплекс",
    description:
      "Полная проработка образа: авторская стрижка, моделирование бороды с горячим полотенцем, окантовка опасным лезвием, увлажняющий бальзам и укладка.",
    durationMinutes: 90,
    priceUzs: 340000,
    isFeatured: true,
    sortOrder: 3,
  },
  {
    id: "srv-royal-shave",
    categoryId: "cat-beard",
    categorySlug: "beard",
    name: "Королевское бритьё",
    slug: "royal-shave",
    shortNote: "Опасная бритва и пар",
    description:
      "Классический ритуал с тремя компрессами из эвкалиптового полотенца, плотной пеной взбитого барсучьего помазка и чистым бритьём в два прохода.",
    durationMinutes: 50,
    priceUzs: 180000,
    isFeatured: true,
    sortOrder: 4,
  },
  {
    id: "srv-beard-sculpt",
    categoryId: "cat-beard",
    categorySlug: "beard",
    name: "Моделирование бороды",
    slug: "beard-sculpt",
    shortNote: "Линии, объём, питание",
    description:
      "Построение чёткого контура скул и шеи, выравнивание плотности, распаривание и финишное питание японским маслом для бороды.",
    durationMinutes: 40,
    priceUzs: 140000,
    isFeatured: true,
    sortOrder: 5,
  },
  {
    id: "srv-grey-camouflage",
    categoryId: "cat-care",
    categorySlug: "care",
    name: "Тонирование и камуфляж",
    slug: "grey-camouflage",
    shortNote: "Естественный матовый оттенок",
    description:
      "Безаммиачное тонирование волос или бороды за 15 минут. Мягко приглушает седину без искусственного блеска и резкой границы при отрастании.",
    durationMinutes: 35,
    priceUzs: 160000,
    isFeatured: true,
    sortOrder: 6,
  },
  {
    id: "srv-scissor-cut",
    categoryId: "cat-haircuts",
    categorySlug: "haircuts",
    name: "Стрижка ножницами (удлинённая)",
    slug: "scissor-cut",
    shortNote: "Работа с длиной и движением",
    description:
      "Ручная техника на средние и длинные волосы с мягкой градуировкой и естественной подвижностью прядей без использования машинки.",
    durationMinutes: 70,
    priceUzs: 230000,
    isFeatured: false,
    sortOrder: 7,
  },
  {
    id: "srv-buzz-cut",
    categoryId: "cat-haircuts",
    categorySlug: "haircuts",
    name: "Минималистичный Buzz Cut",
    slug: "buzz-cut",
    shortNote: "Чистая форма и окантовка",
    description:
      "Ровная длина по всей голове с переходом на висках, чёткой линией лба и успокаивающим тоником после бритья.",
    durationMinutes: 30,
    priceUzs: 120000,
    isFeatured: false,
    sortOrder: 8,
  },
  {
    id: "srv-beard-express",
    categoryId: "cat-beard",
    categorySlug: "beard",
    name: "Экспресс-коррекция контуров",
    slug: "beard-express",
    shortNote: "Поддержание чистоты линий",
    description:
      "Быстрое обновление контуров бороды и шеи между основными визитами триммером и шейвером.",
    durationMinutes: 25,
    priceUzs: 100000,
    isFeatured: false,
    sortOrder: 9,
  },
  {
    id: "srv-noir-executive",
    categoryId: "cat-complex",
    categorySlug: "complex",
    name: "Executive Set: всё включено",
    slug: "noir-executive",
    shortNote: "Стрижка, борода, детокс, воск",
    description:
      "Максимальный уровень ухода: фирменная стрижка, моделирование бороды, угольная маска с паром, уходовый комплекс для кожи головы и коррекция воском.",
    durationMinutes: 105,
    priceUzs: 360000,
    isFeatured: false,
    sortOrder: 10,
  },
  {
    id: "srv-black-mask",
    categoryId: "cat-care",
    categorySlug: "care",
    name: "Угольный детокс лица",
    slug: "black-mask",
    shortNote: "Очищение и снятие усталости",
    description:
      "Распаривание горячим полотенцем, маска на основе активированного угля и охлаждающая сыворотка для свежего тона кожи.",
    durationMinutes: 30,
    priceUzs: 130000,
    isFeatured: false,
    sortOrder: 11,
  },
  {
    id: "srv-scalp-spa",
    categoryId: "cat-care",
    categorySlug: "care",
    name: "Пилинг и массаж кожи головы",
    slug: "scalp-spa",
    shortNote: "Перезагрузка после долгого дня",
    description:
      "Мягкий кислотный пилинг, ментоловое очищение и глубокий точечный массаж шейно-воротниковой зоны.",
    durationMinutes: 30,
    priceUzs: 140000,
    isFeatured: false,
    sortOrder: 12,
  },
];

export const BARBERS: BarberItem[] = [
  {
    id: "brb-timur",
    slug: "timur-alimov",
    name: "Тимур Алимов",
    grade: "Head Barber",
    experienceYears: 11,
    bio: "Шеф-барбер и арт-директор NOIR CUT. Стажировался в школах Лондона и Токио, строит форму стрижки так, чтобы она безупречно лежала даже без укладки.",
    approach:
      "Каждая линия подчиняется костной структуре и направлению роста волос. Не делаю шаблонов — ищу тихую, уверенную геометрию.",
    specializations: ["Классика", "Ножницы", "Сложные текстуры", "Архитектура бороды"],
    avatarUrl: "/images/barber-timur.jpg",
    ratingAvg: 4.99,
    reviewsCount: 142,
    nextSlotLabel: "Сегодня · 14:30",
    nextSlotDate: "2026-12-26",
    nextSlotTime: "14:30",
    nextSlotServiceSlug: "noir-ritual",
    sortOrder: 1,
    portfolio: [
      {
        id: "pf-t1",
        barberId: "brb-timur",
        imageUrl: "/images/hero-craft.jpg",
        caption: "Рабочее место и финальная укладка после ритуала NOIR",
        sortOrder: 1,
      },
      {
        id: "pf-t2",
        barberId: "brb-timur",
        imageUrl: "/images/atmosphere-tools.jpg",
        caption: "Инструменты японской стали для ручной работы",
        sortOrder: 2,
      },
      {
        id: "pf-t3",
        barberId: "brb-timur",
        imageUrl: "/images/barber-timur.jpg",
        caption: "Текстурный силуэт с чистым контуром бороды",
        sortOrder: 3,
      },
    ],
  },
  {
    id: "brb-artur",
    slug: "artur-karimov",
    name: "Артур Каримов",
    grade: "Top Barber",
    experienceYears: 8,
    bio: "Специализируется на современной городской классике, чётких кропах и естественных текстурах для густых и непослушных волос.",
    approach:
      "Минимум лишнего шума, максимум внимания к деталям: затылок, посадка висков и баланс длины через три недели после визита.",
    specializations: ["Modern Crop", "Textured Fade", "Укладки", "Контуры"],
    avatarUrl: "/images/barber-artur.jpg",
    ratingAvg: 4.97,
    reviewsCount: 108,
    nextSlotLabel: "Сегодня · 16:00",
    nextSlotDate: "2026-12-26",
    nextSlotTime: "16:00",
    nextSlotServiceSlug: "signature-cut",
    sortOrder: 2,
    portfolio: [
      {
        id: "pf-a1",
        barberId: "brb-artur",
        imageUrl: "/images/barber-artur.jpg",
        caption: "Структурированный кроп с мягкой окантовкой",
        sortOrder: 1,
      },
      {
        id: "pf-a2",
        barberId: "brb-artur",
        imageUrl: "/images/atmosphere-interior.jpg",
        caption: "Свет и пространство основного зала NOIR CUT",
        sortOrder: 2,
      },
    ],
  },
  {
    id: "brb-ruslan",
    slug: "ruslan-sadykov",
    name: "Руслан Садыков",
    grade: "Master Barber",
    experienceYears: 13,
    bio: "Мастер классического бритья опасной бритвой и сложной скульптуры бороды. Создаёт выверенные образы для тех, кто ценит ремесло и спокойствие.",
    approach:
      "Опасная бритва не прощает спешки. Правильная температура полотенца и угол лезвия превращают бритьё в медитативный ритуал.",
    specializations: ["Королевское бритьё", "Полная борода", "Slick Back", "Камуфляж"],
    avatarUrl: "/images/barber-ruslan.jpg",
    ratingAvg: 4.98,
    reviewsCount: 96,
    nextSlotLabel: "Сегодня · 18:30",
    nextSlotDate: "2026-12-26",
    nextSlotTime: "18:30",
    nextSlotServiceSlug: "royal-shave",
    sortOrder: 3,
    portfolio: [
      {
        id: "pf-r1",
        barberId: "brb-ruslan",
        imageUrl: "/images/barber-ruslan.jpg",
        caption: "Классический Slick Back и скульптура бороды",
        sortOrder: 1,
      },
      {
        id: "pf-r2",
        barberId: "brb-ruslan",
        imageUrl: "/images/atmosphere-tools.jpg",
        caption: "Опасное лезвие и барсучий помазок для бритья",
        sortOrder: 2,
      },
    ],
  },
  {
    id: "brb-daniel",
    slug: "daniel-kim",
    name: "Даниэль Ким",
    grade: "Fade Specialist",
    experienceYears: 6,
    bio: "Эксперт по чистым градиентам и графичным мужским силуэтам. Работает на точность миллиметров и идеальные переходы с любых ракурсов.",
    approach:
      "Чистый фейд — это плавный свет и тень на голове. Проверяю каждый переход в зеркале под разными углами света.",
    specializations: ["Skin Fade", "Burst Fade", "Buzz Cut", "Графика"],
    avatarUrl: "/images/barber-daniel.jpg",
    ratingAvg: 4.96,
    reviewsCount: 66,
    nextSlotLabel: "Завтра · 11:00",
    nextSlotDate: "2026-12-27",
    nextSlotTime: "11:00",
    nextSlotServiceSlug: "skin-fade",
    sortOrder: 4,
    portfolio: [
      {
        id: "pf-d1",
        barberId: "brb-daniel",
        imageUrl: "/images/barber-daniel.jpg",
        caption: "Чистый skin fade с контрастным переходом",
        sortOrder: 1,
      },
      {
        id: "pf-d2",
        barberId: "brb-daniel",
        imageUrl: "/images/hero-craft.jpg",
        caption: "Вечерняя смена в минималистичном зале",
        sortOrder: 2,
      },
    ],
  },
  {
    id: "brb-aziz",
    slug: "aziz-rasulov",
    name: "Азиз Расулов",
    grade: "Senior Barber",
    experienceYears: 9,
    bio: "Мастер универсальной классики и спокойной геометрии. Отлично работает с жёсткими и вихрастыми волосами, подбирая длину под естественную посадку.",
    approach:
      "Сначала смотрю, как волосы ведут себя в движении и без стайлинга. Хорошая стрижка должна оставаться собранной даже через месяц.",
    specializations: ["Классика", "Side Part", "Укладка", "Жёсткие волосы"],
    avatarUrl: "/images/barber-aziz.jpg",
    ratingAvg: 4.97,
    reviewsCount: 84,
    nextSlotLabel: "Сегодня · 17:00",
    nextSlotDate: "2026-12-26",
    nextSlotTime: "17:00",
    nextSlotServiceSlug: "signature-cut",
    sortOrder: 5,
    portfolio: [
      {
        id: "pf-az1",
        barberId: "brb-aziz",
        imageUrl: "/images/barber-aziz.jpg",
        caption: "Классический силуэт с чистой линией висков",
        sortOrder: 1,
      },
      {
        id: "pf-az2",
        barberId: "brb-aziz",
        imageUrl: "/images/atmosphere-interior.jpg",
        caption: "Спокойный дневной свет в основном зале NOIR CUT",
        sortOrder: 2,
      },
    ],
  },
  {
    id: "brb-mark",
    slug: "mark-volkov",
    name: "Марк Волков",
    grade: "Style Director",
    experienceYears: 10,
    bio: "Специалист по удлинённым мужским стрижкам, ручной технике ножницами и подбору цельного образа под гардероб и ритм жизни клиента.",
    approach:
      "Работаю мягкими слоями и живой текстурой. Важно, чтобы силуэт выглядел естественно как в деловом костюме, так и в повседневном образе.",
    specializations: ["Ножницы", "Средняя длина", "Консультация", "Текстура"],
    avatarUrl: "/images/barber-mark.jpg",
    ratingAvg: 4.98,
    reviewsCount: 112,
    nextSlotLabel: "Сегодня · 19:00",
    nextSlotDate: "2026-12-26",
    nextSlotTime: "19:00",
    nextSlotServiceSlug: "scissor-cut",
    sortOrder: 6,
    portfolio: [
      {
        id: "pf-m1",
        barberId: "brb-mark",
        imageUrl: "/images/barber-mark.jpg",
        caption: "Удлинённая форма ножницами с естественной подвижностью",
        sortOrder: 1,
      },
      {
        id: "pf-m2",
        barberId: "brb-mark",
        imageUrl: "/images/atmosphere-tools.jpg",
        caption: "Инструменты для точной градуировки длины",
        sortOrder: 2,
      },
    ],
  },
  {
    id: "brb-sardor",
    slug: "sardor-nasimov",
    name: "Сардор Насимов",
    grade: "Beard Architect",
    experienceYears: 7,
    bio: "Профильный мастер по архитектуре бороды, коррекции асимметрии и ритуалам ухода с горячим полотенцем и опасным лезвием.",
    approach:
      "Борода формирует линию челюсти. Выверяю симметрию, плотность и чистую посадку шеи так, чтобы профиль выглядел собранно и мужественно.",
    specializations: ["Архитектура бороды", "Опасное лезвие", "Камуфляж", "Уход"],
    avatarUrl: "/images/barber-sardor.jpg",
    ratingAvg: 4.96,
    reviewsCount: 73,
    nextSlotLabel: "Завтра · 12:30",
    nextSlotDate: "2026-12-27",
    nextSlotTime: "12:30",
    nextSlotServiceSlug: "beard-sculpt",
    sortOrder: 7,
    portfolio: [
      {
        id: "pf-s1",
        barberId: "brb-sardor",
        imageUrl: "/images/barber-sardor.jpg",
        caption: "Выверенная симметрия бороды и чистый контур скул",
        sortOrder: 1,
      },
      {
        id: "pf-s2",
        barberId: "brb-sardor",
        imageUrl: "/images/hero-craft.jpg",
        caption: "Вечерний ритуал ухода и распаривания",
        sortOrder: 2,
      },
    ],
  },
  {
    id: "brb-ilya",
    slug: "ilya-morozov",
    name: "Илья Морозов",
    grade: "Creative Barber",
    experienceYears: 5,
    bio: "Мастер современных минималистичных форм: резких фейдов, чистых кропов и графичных силуэтов для тех, кто любит выразительный контраст.",
    approach:
      "Люблю свежие пропорции, чистый свет на переходах и лаконичные решения без перегруза стайлингом.",
    specializations: ["Skin Fade", "Modern Crop", "Taper", "Buzz Cut"],
    avatarUrl: "/images/barber-ilya.jpg",
    ratingAvg: 4.95,
    reviewsCount: 58,
    nextSlotLabel: "Завтра · 15:00",
    nextSlotDate: "2026-12-27",
    nextSlotTime: "15:00",
    nextSlotServiceSlug: "skin-fade",
    sortOrder: 8,
    portfolio: [
      {
        id: "pf-i1",
        barberId: "brb-ilya",
        imageUrl: "/images/barber-ilya.jpg",
        caption: "Современный taper и чистая текстура верха",
        sortOrder: 1,
      },
      {
        id: "pf-i2",
        barberId: "brb-ilya",
        imageUrl: "/images/atmosphere-interior.jpg",
        caption: "Рабочая зона у панорамного зеркала NOIR CUT",
        sortOrder: 2,
      },
    ],
  },
];

export const REVIEWS: ReviewItem[] = [
  {
    id: "rev-1",
    barberId: "brb-timur",
    barberSlug: "timur-alimov",
    barberName: "Тимур Алимов",
    clientName: "Санжар М.",
    serviceName: "Ритуал NOIR: стрижка + борода",
    rating: 5,
    comment:
      "Впервые вышел из барбершопа с ощущением, что форму вообще не придётся мучить по утрам. Тимур за три минуты считал направление роста волос, а сам зал — отдельное удовольствие от тишины и света.",
    dateLabel: "18 декабря 2026",
  },
  {
    id: "rev-2",
    barberId: "brb-ruslan",
    barberSlug: "ruslan-sadykov",
    barberName: "Руслан Садыков",
    clientName: "Алексей В.",
    serviceName: "Королевское бритьё",
    rating: 5,
    comment:
      "Лучший час за всю неделю. Горячее полотенце, спокойная музыка, идеальная чистота линий бороды и ноль раздражения после опасного лезвия. Возвращаюсь каждые десять дней.",
    dateLabel: "14 декабря 2026",
  },
  {
    id: "rev-3",
    barberId: "brb-artur",
    barberSlug: "artur-karimov",
    barberName: "Артур Каримов",
    clientName: "Фаррух Т.",
    serviceName: "Фирменная мужская стрижка",
    rating: 5,
    comment:
      "Очень редкое сочетание: никакой навязчивой болтовни, пунктуальность минута в минуту и стрижка, которая отлично отрастает даже на третьей неделе.",
    dateLabel: "11 декабря 2026",
  },
  {
    id: "rev-4",
    barberId: "brb-daniel",
    barberSlug: "daniel-kim",
    barberName: "Даниэль Ким",
    clientName: "Егор К.",
    serviceName: "Архитектурный Skin Fade",
    rating: 5,
    comment:
      "С точки зрения геометрии перехода — уровень выше всего, что пробовал в Ташкенте. Даниэль реально проверяет градиент под разным светом, пока не станет безупречно.",
    dateLabel: "6 декабря 2026",
  },
  {
    id: "rev-5",
    barberId: "brb-timur",
    barberSlug: "timur-alimov",
    barberName: "Тимур Алимов",
    clientName: "Бахром Д.",
    serviceName: "Тонирование и камуфляж",
    rating: 5,
    comment:
      "Боялся искусственного оттенка, но камуфляж получился абсолютно естественным — даже коллеги не поняли, что именно изменилось, просто вид стал свежее.",
    dateLabel: "29 ноября 2026",
  },
  {
    id: "rev-6",
    barberId: "brb-ruslan",
    barberSlug: "ruslan-sadykov",
    barberName: "Руслан Садыков",
    clientName: "Игорь П.",
    serviceName: "Моделирование бороды",
    rating: 5,
    comment:
      "Идеальный эспрессо на входе, классный интерьер без китча и безупречный сервис от записи до финишной укладки. Уровень хорошего лондонского клуба.",
    dateLabel: "22 ноября 2026",
  },
];

export const FEATURED_SERVICES: ServiceItem[] = SERVICES.filter(
  (service) => service.isFeatured,
);

export const PRIMARY_NEXT_SLOT = {
  barber: BARBERS[0],
  service: SERVICES[2],
  dateLabel: "Сегодня",
  time: "14:30",
};
