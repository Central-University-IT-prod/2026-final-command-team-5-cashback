type StoredName = { name: string; engName?: string };

const PREFIX = "cashback-names";

function keyFor(params: {
  userId?: string | null;
  period: string;
  language?: string | null;
}) {
  const { userId, period, language } = params;
  const langPart = language ? `-${language}` : "";
  const userPart = userId ? `${userId}-` : "";
  return `${PREFIX}-${userPart}${period}${langPart}`;
}

function safeJsonParse(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function parseNameMap(raw: string | null): Record<string, StoredName> {
  const parsed = safeJsonParse(raw);
  if (!parsed || typeof parsed !== "object") return {};

  const entries = Object.entries(parsed as Record<string, unknown>).flatMap(
    ([cashbackId, value]) => {
      if (typeof value === "string") return [[cashbackId, { name: value }]];
      if (value && typeof value === "object" && "name" in value) {
        const typed = value as { name?: unknown; engName?: unknown };
        const name = typeof typed.name === "string" ? typed.name : "";
        if (!name) return [];
        const engName =
          typeof typed.engName === "string" ? typed.engName : undefined;
        return [[cashbackId, { name, engName }]];
      }
      return [];
    },
  );

  return Object.fromEntries(entries);
}

export function pickFirstNonEmptyNameMap(
  ...maps: Array<Record<string, StoredName>>
): Record<string, StoredName> {
  return maps.find((m) => Object.keys(m).length > 0) ?? {};
}

export function readCashbackNameMap(params: {
  userId?: string | null;
  period: string;
  language: string;
}): Record<string, StoredName> {
  const { userId, period, language } = params;
  const altLang = language === "en" ? "ru" : "en";

  const preferredKey = keyFor({ userId, period, language });
  const fallbackKey = keyFor({ userId, period, language: null });
  const altKey = keyFor({ userId, period, language: altLang });

  if (userId) {
    return pickFirstNonEmptyNameMap(
      parseNameMap(localStorage.getItem(preferredKey)),
      parseNameMap(localStorage.getItem(fallbackKey)),
      parseNameMap(localStorage.getItem(altKey)),
    );
  }

  const legacyPreferredKey = keyFor({ userId: null, period, language });
  const legacyFallbackKey = keyFor({ userId: null, period, language: null });
  const legacyAltKey = keyFor({ userId: null, period, language: altLang });

  return pickFirstNonEmptyNameMap(
    parseNameMap(localStorage.getItem(legacyPreferredKey)),
    parseNameMap(localStorage.getItem(legacyFallbackKey)),
    parseNameMap(localStorage.getItem(legacyAltKey)),
  );
}

export function writeCashbackNameMap(params: {
  userId?: string | null;
  period: string;
  language: string;
  nameMap: Record<string, StoredName>;
}) {
  const { userId, period, language, nameMap } = params;
  const scopedLangKey = keyFor({ userId, period, language });
  const scopedFallbackKey = keyFor({ userId, period, language: null });
  localStorage.setItem(scopedLangKey, JSON.stringify(nameMap));
  localStorage.setItem(scopedFallbackKey, JSON.stringify(nameMap));

  if (!userId) {
    // Backward-compatible fallback key (kept for older code paths)
    const legacyKey = keyFor({ userId: null, period, language: null });
    localStorage.setItem(legacyKey, JSON.stringify(nameMap));
  }
}

export function clearCashbackNameCache() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (k === PREFIX || k.startsWith(`${PREFIX}-`)) {
      localStorage.removeItem(k);
    }
  }
}

export function mergeNameMaps(
  ...maps: Array<Record<string, StoredName>>
): Record<string, StoredName> {
  return maps.reduce<Record<string, StoredName>>((acc, map) => {
    Object.entries(map).forEach(([cashbackId, value]) => {
      acc[cashbackId] = value;
    });
    return acc;
  }, {});
}
