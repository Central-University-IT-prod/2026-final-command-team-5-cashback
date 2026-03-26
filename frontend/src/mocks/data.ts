import { Category, Client, Period, AuditEntry } from "@/api/types";

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeHistory(name: string): AuditEntry[] {
  return [
    { date: "2027-06-01", action: "Created", author: "admin" },
    { date: "2027-06-03", action: `Budget set`, author: "admin" },
    { date: "2027-06-05", action: "Status: Draft → Active", author: "admin" },
  ];
}

const catDefs: Omit<
  Category,
  | "id"
  | "budget"
  | "spent"
  | "clientsSelected"
  | "clientsActive"
  | "audienceFilter"
  | "createdAt"
  | "history"
>[] = [
  {
    name: "Restaurants",
    emoji: "🍽️",
    description: "Cafes, restaurants, fast food",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Pharmacies",
    emoji: "💊",
    description: "Pharmacies and medical goods",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Supermarkets",
    emoji: "🛒",
    description: "Grocery stores",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Taxi",
    emoji: "🚕",
    description: "Taxi and car sharing",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Clothing & Shoes",
    emoji: "👗",
    description: "Clothing and shoe stores",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Entertainment",
    emoji: "🎭",
    description: "Cinema, theatres, concerts",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Beauty",
    emoji: "💄",
    description: "Beauty salons, cosmetics",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Education",
    emoji: "🎓",
    description: "Courses, textbooks, online schools",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "paused",
    periodMonth: "2027-06",
  },
  {
    name: "Train tickets",
    emoji: "🚂",
    description: "Railway tickets",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Sports goods",
    emoji: "🏋️",
    description: "Sports stores and fitness",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Pets",
    emoji: "🐾",
    description: "Pet stores, veterinary clinics",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Art",
    emoji: "🎨",
    description: "Galleries, workshops",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "draft",
    periodMonth: "2027-06",
  },
  {
    name: "Books & Stationery",
    emoji: "📚",
    description: "Bookstores and stationery shops",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Gifts & Crafts",
    emoji: "🎁",
    description: "Gift and craft stores",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Home improvement & Furniture",
    emoji: "🔧",
    description: "Hardware and furniture stores",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Flowers",
    emoji: "🌸",
    description: "Flower shops",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Долями",
    emoji: "💳",
    description: "Оплата долями в рассрочку",
    type: "partner",
    rateMin: 10,
    rateMax: 10,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Страховка для путешествий",
    emoji: "🛡️",
    description: "Туристическое страхование",
    type: "partner",
    rateMin: 20,
    rateMax: 20,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "EUROSPAR",
    emoji: "🏪",
    description: "Сеть супермаркетов EUROSPAR",
    type: "partner",
    rateMin: 10,
    rateMax: 10,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Дикси доставка",
    emoji: "🛵",
    description: "Доставка из Дикси",
    type: "partner",
    rateMin: 18,
    rateMax: 19,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Супермаркеты в Городе",
    emoji: "🏬",
    description: "Супермаркеты партнёрской сети",
    type: "partner",
    rateMin: 10,
    rateMax: 17,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Топливо в Городе",
    emoji: "⛽",
    description: "АЗС партнёрской сети",
    type: "partner",
    rateMin: 4,
    rateMax: 8,
    status: "exhausted",
    periodMonth: "2027-06",
  },
  {
    name: "Афиша в Городе",
    emoji: "🎪",
    description: "Билеты на мероприятия",
    type: "partner",
    rateMin: 27,
    rateMax: 27,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Шопинг в Городе",
    emoji: "🛍️",
    description: "Партнёрские магазины",
    type: "partner",
    rateMin: 7,
    rateMax: 20,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Технопарк в Шопинге",
    emoji: "💻",
    description: "Электроника и техника",
    type: "partner",
    rateMin: 15,
    rateMax: 15,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Детский мир в Шопинге",
    emoji: "🧸",
    description: "Товары для детей",
    type: "partner",
    rateMin: 20,
    rateMax: 20,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Дом и ремонт в Шопинге",
    emoji: "🏠",
    description: "Товары для дома и ремонта",
    type: "partner",
    rateMin: 20,
    rateMax: 20,
    status: "paused",
    periodMonth: "2027-06",
  },
  {
    name: "Перекрёсток доставка",
    emoji: "🥦",
    description: "Доставка из Перекрёстка",
    type: "partner",
    rateMin: 12,
    rateMax: 12,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Тануки",
    emoji: "🍣",
    description: "Доставка суши и роллов",
    type: "partner",
    rateMin: 5,
    rateMax: 5,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Кофейня «Хвост»",
    emoji: "☕",
    description: "Сеть кофеен",
    type: "partner",
    rateMin: 20,
    rateMax: 20,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Подписка Mail Space",
    emoji: "📧",
    description: "Облачное хранилище",
    type: "partner",
    rateMin: 35,
    rateMax: 35,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Поезда в Т-Путешествиях",
    emoji: "🚆",
    description: "Ж/д билеты через Т-Путешествия",
    type: "partner",
    rateMin: 10,
    rateMax: 12,
    status: "active",
    periodMonth: "2027-06",
  },
  {
    name: "Приведи друга Т-Мобайл",
    emoji: "👥",
    description: "Реферальная программа",
    type: "partner",
    rateMin: 100,
    rateMax: 100,
    status: "active",
    periodMonth: "2027-06",
  },
  // a couple extras for variety
  {
    name: "Игры",
    emoji: "🎮",
    description: "Игровые платформы и магазины",
    type: "category",
    rateMin: 5,
    rateMax: 5,
    status: "draft",
    periodMonth: "2027-07",
  },
  {
    name: "Маркетплейсы",
    emoji: "📦",
    description: "Ozon, Wildberries и др.",
    type: "category",
    rateMin: 3,
    rateMax: 3,
    status: "active",
    periodMonth: "2027-07",
  },
];

export const categories: Category[] = catDefs.map((def, i) => {
  const budget = rand(100000, 2000000);
  const spentPct = rand(20, 95);
  const selected = rand(1000, 50000);
  return {
    ...def,
    id: `cat-${i + 1}`,
    budget,
    spent: Math.round((budget * spentPct) / 100),
    clientsSelected: selected,
    clientsActive: Math.round((selected * rand(40, 80)) / 100),
    audienceFilter: null,
    createdAt: "2027-06-01",
    history: makeHistory(def.name),
  };
});

export const clients: Client[] = Array.from({ length: 10 }, (_, i) => {
  const ages = ["<=25", "26-35", "36-45", "46-55", "65+"];
  const incomes = [
    "<=30k",
    "30-60k",
    "60-100k",
    "100-150k",
    "150-250k",
    "250k+",
  ];
  const activeCats = categories
    .filter((c) => c.status === "active")
    .slice(0, rand(2, 4));
  const selected: Client["selectedCategories"] = activeCats.map((c) => {
    const gmv = rand(500, 30000);
    const rate = c.rateMin;
    return {
      categoryId: c.id,
      categoryName: c.name,
      emoji: c.emoji,
      rate,
      active: true,
      gmv,
      cashback: Math.round((gmv * rate) / 100),
    };
  });
  return {
    id: i + 1,
    ageBucket: ages[rand(0, ages.length - 1)],
    incomeBucket: incomes[rand(0, incomes.length - 1)],
    selectedCategories: selected,
    totalCashback: selected.reduce((s, c) => s + c.cashback, 0),
    totalGmv: selected.reduce((s, c) => s + c.gmv, 0),
  };
});

export const periods: Period[] = [
  {
    id: "p-1",
    month: "2027-04",
    label: "Апрель 2027",
    status: "closed",
    categoriesCount: 28,
    totalBudget: 15000000,
    totalSpent: 12400000,
  },
  {
    id: "p-2",
    month: "2027-05",
    label: "Май 2027",
    status: "closed",
    categoriesCount: 30,
    totalBudget: 18000000,
    totalSpent: 14200000,
  },
  {
    id: "p-3",
    month: "2027-06",
    label: "Июнь 2027",
    status: "active",
    categoriesCount: 33,
    totalBudget: 22000000,
    totalSpent: 9800000,
  },
  {
    id: "p-4",
    month: "2027-07",
    label: "Июль 2027",
    status: "upcoming",
    categoriesCount: 2,
    totalBudget: 5000000,
    totalSpent: 0,
  },
];

interface StoredSelection {
  recommendationSessionId: string;
  cashbackIds: string[];
  selectedAt: string;
}

/** key: `${clientId}-${period}` */
export const clientSelectionsStore = new Map<string, StoredSelection>();

export const recommendationReasons = [
  {
    title: "Почему Рестораны?",
    factors: [
      { label: "Частые покупки в этой категории", value: 85 },
      { label: "Популярно в вашем возрасте", value: 70 },
      { label: "Высокий средний чек", value: 60 },
    ],
    disclaimer: "Рекомендация основана на агрегированных данных",
  },
  {
    title: "Почему Супермаркеты?",
    factors: [
      { label: "Ежедневные покупки", value: 95 },
      { label: "Стабильный оборот", value: 80 },
      { label: "Максимальная выгода", value: 75 },
    ],
    disclaimer: "Рекомендация основана на агрегированных данных",
  },
  {
    title: "Почему Такси?",
    factors: [
      { label: "Регулярное использование", value: 90 },
      { label: "Растущие траты", value: 65 },
      { label: "Высокий кэшбэк", value: 55 },
    ],
    disclaimer: "Рекомендация основана на агрегированных данных",
  },
];
