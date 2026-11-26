import type { Metadata } from 'next';

import { InitialDataProvider } from '@/components/InitialDataContext';
import PageSeo from '@/components/PageSeo';
import { getRequestLocale } from '@/lib/i18n/requestLocale';
import { buildManagedPageMetadata, getPricingRatesForPage, getScootersForPage } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildManagedPageMetadata('prices');
}

export default async function PricesLayout({ children }: { children: React.ReactNode }) {
  const locale = getRequestLocale();
  // Price table in the first HTML render, so crawlers and AI assistants can quote real prices.
  const [rates, scooters] = await Promise.all([
    getPricingRatesForPage().catch(() => null),
    getScootersForPage(locale).catch(() => null),
  ]);
  const value: Record<string, unknown> = {};
  if (rates && rates.length && scooters && scooters.length) {
    value.pricingRates = rates;
    value[`scooters:${locale}`] = scooters;
  }
  return (
    <PageSeo page="prices">
      <InitialDataProvider value={value}>{children}</InitialDataProvider>
    </PageSeo>
  );
}
