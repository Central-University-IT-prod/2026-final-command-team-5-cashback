export function formatMoney(n: number): string {
  return n.toLocaleString('ru-RU') + ' ₽';
}

/** Mobile design: ₽ prefix, space as thousands separator */
export function formatMoneyPrefix(n: number): string {
  return '₽' + n.toLocaleString('ru-RU');
}

export function formatRate(min: number, max: number): string {
  if (min === max) return `${min}%`;
  return `${min}–${max}%`;
}

export function formatPct(n: number): string {
  return `${n}%`;
}
