type LocalizedPair = { ru: string; en: string };

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

// Fallback client-side translations for when backend doesn't provide `engName`.
// Keep in sync with category naming used in seed/demo data.
const CATEGORY_TRANSLATIONS: Record<string, LocalizedPair> = {
  "образование": { ru: "Образование", en: "Education" },
  "education": { ru: "Образование", en: "Education" },
  "рестораны": { ru: "Рестораны", en: "Restaurants" },
  "restaurants": { ru: "Рестораны", en: "Restaurants" },
  "аптеки": { ru: "Аптеки", en: "Pharmacy" },
  "pharmacy": { ru: "Аптеки", en: "Pharmacy" },
  "развлечения": { ru: "Развлечения", en: "Entertainment" },
  "entertainment": { ru: "Развлечения", en: "Entertainment" },
  "ж/д билеты": { ru: "Ж/д билеты", en: "Railway tickets" },
  "railway tickets": { ru: "Ж/д билеты", en: "Railway tickets" },
  "книги и канцтовары": { ru: "Книги и канцтовары", en: "Books and stationery" },
  "books and stationery": { ru: "Книги и канцтовары", en: "Books and stationery" },
  "ремонт и мебель": { ru: "Ремонт и мебель", en: "Home and furniture" },
  "home and furniture": { ru: "Ремонт и мебель", en: "Home and furniture" },
  "красота": { ru: "Красота", en: "Beauty" },
  "beauty": { ru: "Красота", en: "Beauty" },
  "такси": { ru: "Такси", en: "Taxi" },
  "taxi": { ru: "Такси", en: "Taxi" },
  "одежда и обувь": { ru: "Одежда и обувь", en: "Clothing and shoes" },
  "clothing and shoes": { ru: "Одежда и обувь", en: "Clothing and shoes" },
  "цветы": { ru: "Цветы", en: "Flowers" },
  "flowers": { ru: "Цветы", en: "Flowers" },
  "искусство": { ru: "Искусство", en: "Art" },
  "art": { ru: "Искусство", en: "Art" },
  "спорттовары": { ru: "Спорттовары", en: "Sports goods" },
  "sports goods": { ru: "Спорттовары", en: "Sports goods" },
  "музыка": { ru: "Музыка", en: "Music" },
  "music": { ru: "Музыка", en: "Music" },
  "каршеринг": { ru: "Каршеринг", en: "Car sharing" },
  "car sharing": { ru: "Каршеринг", en: "Car sharing" },
  "супермаркеты": { ru: "Супермаркеты", en: "Supermarkets" },
  "supermarkets": { ru: "Супермаркеты", en: "Supermarkets" },
  "подарки и творчество": { ru: "Подарки и творчество", en: "Gifts and crafts" },
  "gifts and crafts": { ru: "Подарки и творчество", en: "Gifts and crafts" },
  "автоуслуги": { ru: "Автоуслуги", en: "Auto services" },
  "auto services": { ru: "Автоуслуги", en: "Auto services" },
  "животные": { ru: "Животные", en: "Pets" },
  "pets": { ru: "Животные", en: "Pets" },
  "фастфуд": { ru: "Фастфуд", en: "Fast food" },
  "fast food": { ru: "Фастфуд", en: "Fast food" },
  "заправки": { ru: "Заправки", en: "Gas stations" },
  "gas stations": { ru: "Заправки", en: "Gas stations" },
};

function translateByName(name: string, lang: string): string | null {
  const pair = CATEGORY_TRANSLATIONS[normalize(name)];
  if (!pair) return null;
  return lang === "en" ? pair.en : pair.ru;
}

export function getLocalizedCashbackName(
  item: { name: string; engName?: string | null },
  lang: string,
): string {
  if (lang === "en" && item.engName && item.engName.trim()) {
    return item.engName.trim();
  }

  const translated = translateByName(item.name, lang);
  return translated ?? item.name;
}
