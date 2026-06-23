export function formatPrice(
  amount: number,
  locale = 'en-IE',
  currency = 'EUR',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTrend(trend: number): string {
  return `${trend > 0 ? '+' : ''}${trend}%`;
}

export function trendLabel(trend: number): string {
  return trend < 0 ? 'drop' : 'rise';
}
