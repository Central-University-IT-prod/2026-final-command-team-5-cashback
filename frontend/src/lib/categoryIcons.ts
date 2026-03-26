import type { LucideIcon } from "lucide-react";
import {
  Sofa,
  Baby,
  Bike,
  BookOpen,
  Building2,
  Car,
  Clapperboard,
  Coffee,
  CreditCard,
  Dumbbell,
  Flower2,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  Grid2X2,
  House,
  Laptop,
  Mail,
  Music,
  Package,
  Paintbrush,
  PawPrint,
  Pizza,
  Pill,
  Plane,
  Shield,
  ShoppingBag,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  Store,
  Ticket,
  Train,
  Users,
  UtensilsCrossed,
  Wrench,
} from "lucide-react";

export const categoryIconMap: Record<string, LucideIcon> = {
  "\u{1F37D}\uFE0F": UtensilsCrossed,
  "\u{1F48A}": Pill,
  "\u{1F6D2}": ShoppingCart,
  "\u{1F695}": Car,
  "\u{1F457}": ShoppingBag,
  "\u{1F3AD}": Clapperboard,
  "\u{1F484}": Sparkles,
  "\u{1F4DA}": BookOpen,
  "\u{1F3CB}\uFE0F": Dumbbell,
  "\u{1F43E}": PawPrint,
  "\u26FD": Fuel,
  "\u2708\uFE0F": Plane,
  "\u{1F3A8}": Paintbrush,
  "\u{1F338}": Flower2,
  "\u{1F3E0}": House,
  "\u{1F3AE}": Gamepad2,
  "\u{1F4B3}": CreditCard,
  "\u{1F6E1}\uFE0F": Shield,
  "\u{1F3EA}": Store,
  "\u{1F6F5}": Bike,
  "\u{1F3EC}": Building2,
  "\u{1F3AA}": Ticket,
  "\u{1F6CD}\uFE0F": ShoppingBasket,
  "\u{1F4BB}": Laptop,
  "\u{1F9F8}": Baby,
  "\u{1F966}": ShoppingBasket,
  "\u{1F363}": UtensilsCrossed,
  "\u2615": Coffee,
  "\u{1F4E7}": Mail,
  "\u{1F686}": Train,
  "\u{1F465}": Users,
  "\u{1F4E6}": Package,
  "\u{1F381}": Gift,
  "\u{1F527}": Wrench,
  "\u{1F393}": GraduationCap,
  "\u{1F682}": Train,
  "\u{1F4CB}": Grid2X2,
  "\u{1F6CB}\uFE0F": Sofa,
  "\u{1F3B5}": Music,
  "\u{1F355}": Pizza,
};

export const categoryIconOptions = Object.keys(categoryIconMap);
export const defaultCategoryIcon = Grid2X2;

const iconSlugToCategoryIconKey: Record<string, string> = {
  restaurants: "\u{1F37D}\uFE0F",
  grocery: "\u{1F6D2}",
  taxi: "\u{1F695}",
  pharmacy: "\u{1F48A}",
  marketplace: "\u{1F4E6}",
  travel: "\u2708\uFE0F",
  beauty: "\u{1F484}",
  home: "\u{1F3E0}",
};

const categoryNameToIconKey: Record<string, string> = {
  "образование": "\u{1F393}",
  "education": "\u{1F393}",
  "рестораны": "\u{1F37D}\uFE0F",
  "restaurants": "\u{1F37D}\uFE0F",
  "аптеки": "\u{1F48A}",
  "pharmacy": "\u{1F48A}",
  "развлечения": "\u{1F3AD}",
  "entertainment": "\u{1F3AD}",
  "ж/д билеты": "\u{1F686}",
  "railway tickets": "\u{1F686}",
  "книги и канцтовары": "\u{1F4DA}",
  "books and stationery": "\u{1F4DA}",
  "ремонт и мебель": "\u{1F6CB}\uFE0F",
  "home and furniture": "\u{1F6CB}\uFE0F",
  "красота": "\u{1F484}",
  "beauty": "\u{1F484}",
  "такси": "\u{1F695}",
  "taxi": "\u{1F695}",
  "одежда и обувь": "\u{1F457}",
  "clothing and shoes": "\u{1F457}",
  "цветы": "\u{1F338}",
  "flowers": "\u{1F338}",
  "искусство": "\u{1F3A8}",
  "art": "\u{1F3A8}",
  "спорттовары": "\u{1F3CB}\uFE0F",
  "sports goods": "\u{1F3CB}\uFE0F",
  "музыка": "\u{1F3B5}",
  "music": "\u{1F3B5}",
  "каршеринг": "\u{1F695}",
  "car sharing": "\u{1F695}",
  "супермаркеты": "\u{1F6D2}",
  "supermarkets": "\u{1F6D2}",
  "подарки и творчество": "\u{1F381}",
  "gifts and crafts": "\u{1F381}",
  "автоуслуги": "\u{1F527}",
  "auto services": "\u{1F527}",
  "животные": "\u{1F43E}",
  "pets": "\u{1F43E}",
  "фастфуд": "\u{1F355}",
  "fast food": "\u{1F355}",
  "заправки": "\u26FD",
  "gas stations": "\u26FD",
};

function normalizeCategoryName(value?: string | null): string | undefined {
  if (!value) {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  return normalized ? normalized : undefined;
}

export function getCategoryIconKeyFromName(name?: string | null): string | undefined {
  const normalized = normalizeCategoryName(name);
  if (!normalized) {
    return undefined;
  }
  return categoryNameToIconKey[normalized];
}

export function getCategoryIconKey(params?: {
  name?: string | null;
  iconUrl?: string | null;
}): string | undefined {
  if (!params) {
    return undefined;
  }
  return getCategoryIconKeyFromUrl(params.iconUrl ?? undefined) ?? getCategoryIconKeyFromName(params.name);
}

export function getCategoryIconKeyFromUrl(iconUrl?: string): string | undefined {
  if (!iconUrl) {
    return undefined;
  }

  const slug = iconUrl.split("/").pop()?.split(".")[0];
  if (!slug) {
    return undefined;
  }

  if (slug.startsWith("emoji-")) {
    const encoded = slug.slice("emoji-".length);
    try {
      const decoded = decodeURIComponent(encoded);
      return decoded in categoryIconMap ? decoded : undefined;
    } catch {
      return undefined;
    }
  }

  return iconSlugToCategoryIconKey[slug];
}
