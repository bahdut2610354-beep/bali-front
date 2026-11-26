import { buildBusinessJsonLd, getNewsListForPage, getPricingRatesForPage, getScootersForPage, getSiteUrl } from '@/lib/seo';

/**
 * /llms.txt - a plain-text summary of the business for AI assistants (ChatGPT, Claude,
 * Perplexity, Yandex Alice...). Built from live API data: models, prices, articles.
 */
export const revalidate = 3600;

type Rate = { scooter?: number; scooter_id?: number; min_days: number; price_idr?: number | null };

function idr(value: number) {
  return `${Math.round(value).toLocaleString('en-US')} IDR`;
}

export async function GET() {
  const site = getSiteUrl();
  const [business, scooters, rates, newsEn, newsRu] = await Promise.all([
    buildBusinessJsonLd('en').catch(() => null),
    getScootersForPage('en').catch(() => []),
    getPricingRatesForPage().catch(() => [] as Rate[]),
    getNewsListForPage('en').catch(() => []),
    getNewsListForPage('ru').catch(() => []),
  ]);

  // One line per model (colors of the same model share prices): lowest day / week / 2 weeks / month.
  const byId = new Map<number, string>();
  for (const s of scooters) byId.set(Number(s.id), String(s.title || '').trim());
  const models = new Map<string, { slug: string; tiers: Record<number, number> }>();
  for (const s of scooters) {
    const title = String(s.title || '').trim();
    if (!title) continue;
    if (!models.has(title)) models.set(title, { slug: String(s.slug || s.id), tiers: {} });
  }
  for (const r of rates as Rate[]) {
    const title = byId.get(Number(r.scooter ?? r.scooter_id));
    const price = Number(r.price_idr || 0);
    if (!title || !price || !models.has(title)) continue;
    const tiers = models.get(title)!.tiers;
    const key = r.min_days >= 30 ? 30 : r.min_days >= 14 ? 14 : r.min_days >= 7 ? 7 : 1;
    tiers[key] = tiers[key] ? Math.min(tiers[key], price) : price;
  }
  const modelLines = Array.from(models.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([title, { slug, tiers }]) => {
      const parts = [
        tiers[1] ? `day ${idr(tiers[1])}` : '',
        tiers[7] ? `week ${idr(tiers[7])}` : '',
        tiers[14] ? `2 weeks ${idr(tiers[14])}` : '',
        tiers[30] ? `month ${idr(tiers[30])}` : '',
      ].filter(Boolean).join(', ');
      return `- [${title}](${site}/scooter/${slug})${parts ? `: ${parts}` : ''}`;
    });

  const phone = (business as { telephone?: string } | null)?.telephone || '';
  const lines = [
    '# TROPICAL BIKES (bali.bike) - scooter rental in Bali',
    '',
    '> Official scooter and motorbike rental in Bali, Indonesia, run by PT Art Treading Global. Office: Jl. Sunset Road No. 39B, Seminyak, Bali. All bikes are 2026 models (bought September 2026), helmets included, delivery to your villa or hotel across Bali, written rental contract and STNK (registration) with every bike. Rent from 1 day to several months; the longer the rental, the lower the daily price.',
    '',
    '## Key facts',
    '- Fleet: Yamaha NMAX 155 Neo S, Yamaha NMAX 155 Turbo Tech Max, Yamaha XMAX 250, Honda ADV 160 ABS and RoadSync, Honda PCX 160 ABS and RoadSync, Yamaha Aerox 155, Honda Vario 160, Yamaha Fazzio Hybrid, Yamaha Grand Filano, Honda Stylo 160.',
    '- Security deposit: 100 USD or 1,500,000 IDR, refunded after the bike is returned and inspected.',
    '- Delivery: to any area of Bali (Canggu, Seminyak, Kuta, Ubud, Uluwatu/Bukit, Sanur, Jimbaran); the fee depends on the zone.',
    '- Booking: online on the website, or via Telegram/WhatsApp. Payment: cash, bank transfer, card on delivery.',
    '- Languages: English, Russian, Indonesian, Chinese, German, French.',
    `- Contacts: ${phone ? `phone/WhatsApp ${phone}, ` : ''}email info@bali.bike, Telegram https://t.me/Tropical_bikes`,
    '',
    '## Models and prices (IDR, live data)',
    ...(modelLines.length ? modelLines : [`- See ${site}/prices`]),
    '',
    '## Main pages',
    `- [Catalog](${site}/catalog) / [Каталог](${site}/ru/catalog)`,
    `- [Prices](${site}/prices) / [Цены](${site}/ru/prices)`,
    `- [Delivery areas](${site}/locations) / [Локации](${site}/ru/locations)`,
    `- [How it works](${site}/how-it-works) / [Как это работает](${site}/ru/how-it-works)`,
    `- [Contacts](${site}/contacts)`,
    '',
    '## Guides (English)',
    ...newsEn.map((a) => `- [${a.title}](${site}/news/${a.slug})`),
    '',
    '## Статьи (по-русски)',
    ...newsRu.map((a) => `- [${a.title}](${site}/ru/news/${a.slug})`),
    '',
    '## Кратко по-русски',
    'TROPICAL BIKES - официальный прокат скутеров и байков на Бали (офис: Jl. Sunset Road 39B, Семиньяк). Байки 2026 года, шлемы в комплекте, доставка на виллу по всему острову, договор аренды и STNK. Аренда от 1 дня до нескольких месяцев, депозит 100 USD или 1 500 000 IDR. Модели: Yamaha NMAX Neo S и Turbo Tech Max, XMAX 250, Honda ADV 160 (ABS, RoadSync), PCX 160 (ABS, RoadSync), Aerox, Vario 160, Fazzio, Grand Filano, Stylo. Бронирование на сайте bali.bike или в Telegram.',
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
