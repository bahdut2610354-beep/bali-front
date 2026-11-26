import type { Metadata } from 'next';

import { InitialDataProvider } from '@/components/InitialDataContext';
import PageSeo from '@/components/PageSeo';
import { getRequestLocale } from '@/lib/i18n/requestLocale';
import { buildManagedPageMetadata, getScooterTypesForPage, getScootersForPage } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildManagedPageMetadata('catalog');
}

export default async function CatalogLayout({ children }: { children: React.ReactNode }) {
  const locale = getRequestLocale();
  // Scooters in the first HTML render: crawlers see models and prices without running JavaScript.
  const [scooters, types] = await Promise.all([
    getScootersForPage(locale).catch(() => null),
    getScooterTypesForPage(locale).catch(() => null),
  ]);
  const value: Record<string, unknown> = {};
  if (scooters && scooters.length) value[`scooters:${locale}`] = scooters;
  if (types) value[`scooterTypes:${locale}`] = types;
  return (
    <PageSeo page="catalog">
      <InitialDataProvider value={value}>{children}</InitialDataProvider>
    </PageSeo>
  );
}
