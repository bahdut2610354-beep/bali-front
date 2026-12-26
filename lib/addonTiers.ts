// Artur 26.12: add-ons with 1/7/14/30-day tariffs (IDR), camera has a separate refundable deposit
export const ADDON_TIERS: Record<string, { tiers: [number, number][]; image?: string; deposit?: { usd: number; idr: number } }> = {
  bt_headset: { tiers: [[1, 50000], [7, 250000], [14, 450000], [30, 750000]] },
  dji_osmo_action6: {
    tiers: [[1, 200000], [7, 1000000], [14, 1500000], [30, 2500000]],
    image: 'https://api.bali.bike/media/addons/dji-osmo-action-6.png',
    deposit: { usd: 300, idr: 5500000 },
  },
};

export function tierDayLabel(days: number, locale: string) {
  if (locale === 'ru') return days === 1 ? '1 день' : days === 30 ? '30 дней' : `${days} дней`;
  if (locale === 'id') return `${days} hari`;
  return days === 1 ? '1 day' : `${days} days`;
}

const grp = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function tierGridText(code: string | undefined, locale: string) {
  const t = ADDON_TIERS[code || ''];
  return t ? t.tiers.map(([d, p]) => `${tierDayLabel(d, locale)} ${grp(p)}`).join(' · ') + ' IDR' : null;
}

export function depositText(code: string | undefined, locale: string) {
  const dep = ADDON_TIERS[code || '']?.deposit;
  if (!dep) return null;
  return locale === 'ru'
    ? `Возвратный залог за камеру: ${dep.usd} $ или ${grp(dep.idr)} IDR - в стоимость аренды не входит`
    : locale === 'id'
      ? `Deposit kamera (dikembalikan): ${dep.usd} USD atau ${grp(dep.idr)} IDR - tidak termasuk harga sewa`
      : `Refundable camera deposit: ${dep.usd} USD or ${grp(dep.idr)} IDR - not part of the rental price`;
}

export function stockLabel(info: { free: number; total: number } | undefined, locale: string) {
  if (!info) return null;
  if (info.free > 0) return locale === 'ru' ? `Свободно: ${info.free}` : locale === 'id' ? `Tersedia: ${info.free}` : `Available: ${info.free}`;
  if (info.total === 0) return locale === 'ru' ? 'Нет для этого байка' : locale === 'id' ? 'Tidak tersedia untuk motor ini' : 'Not available for this bike';
  return locale === 'ru' ? 'Нет в наличии' : locale === 'id' ? 'Habis' : 'Not available';
}
