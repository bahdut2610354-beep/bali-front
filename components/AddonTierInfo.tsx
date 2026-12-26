'use client';

import { ADDON_TIERS, tierDayLabel } from '@/lib/addonTiers';

const grp = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// 2612: neat tariff chips, deposit and stock badge for add-ons with 1/7/14/30-day prices
export default function AddonTierInfo({
  code,
  locale,
  stock,
  dim,
}: {
  code?: string;
  locale: string;
  stock?: { free: number; total: number } | null;
  dim?: boolean;
}) {
  const t = ADDON_TIERS[code || ''];
  const soldOut = Boolean(stock && stock.free <= 0);
  const stockText = stock
    ? stock.free > 0
      ? locale === 'ru' ? `Свободно: ${stock.free}` : locale === 'id' ? `Tersedia: ${stock.free}` : `Available: ${stock.free}`
      : stock.total === 0
        ? locale === 'ru' ? 'Нет для этого байка' : locale === 'id' ? 'Tidak untuk motor ini' : 'Not for this bike'
        : locale === 'ru' ? 'Нет в наличии' : locale === 'id' ? 'Habis' : 'Out of stock'
    : null;
  const stockBadge = stockText ? (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        background: soldOut ? 'rgba(180,35,24,0.08)' : 'rgba(6,118,71,0.10)',
        color: soldOut ? '#B42318' : '#067647',
        width: 'fit-content',
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: 999, background: 'currentColor' }} />
      {stockText}
    </span>
  ) : null;
  if (!t) return stockBadge;
  const dep = t.deposit;
  return (
    <div style={{ display: 'grid', gap: 8, marginTop: 6, opacity: dim ? 0.6 : 1 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
        {t.tiers.map(([d, p]) => (
          <div
            key={d}
            style={{
              background: '#fff',
              border: '1px solid rgba(0,0,0,0.07)',
              borderRadius: 10,
              padding: '6px 4px',
              textAlign: 'center',
              lineHeight: 1.25,
            }}
          >
            <div style={{ fontSize: 11, color: 'rgba(0,0,0,0.5)' }}>{tierDayLabel(d, locale)}</div>
            <div className="br-mono" style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{grp(p)}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: 'rgba(0,0,0,0.45)', marginTop: -4 }}>
        {locale === 'ru' ? 'Цены в IDR за весь срок' : locale === 'id' ? 'Harga dalam IDR untuk seluruh masa sewa' : 'Prices in IDR for the whole period'}
      </div>
      {dep ? (
        <div
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'flex-start',
            padding: '7px 10px',
            borderRadius: 10,
            background: 'rgba(255,215,0,0.14)',
            fontSize: 12,
            lineHeight: 1.35,
          }}
        >
          <span aria-hidden>🔒</span>
          <span>
            <b>
              {locale === 'ru' ? 'Залог' : locale === 'id' ? 'Deposit' : 'Deposit'} {dep.usd} $ / {grp(dep.idr)} IDR
            </b>
            <br />
            <span style={{ color: 'rgba(0,0,0,0.6)' }}>
              {locale === 'ru'
                ? 'возвращается после аренды, в стоимость не входит'
                : locale === 'id'
                  ? 'dikembalikan setelah sewa, tidak termasuk harga'
                  : 'refunded after the rental, not part of the price'}
            </span>
          </span>
        </div>
      ) : null}
      {stockBadge}
    </div>
  );
}
