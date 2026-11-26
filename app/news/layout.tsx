import type { Metadata } from 'next';

import { InitialDataProvider } from '@/components/InitialDataContext';
import PageSeo from '@/components/PageSeo';
import { getRequestLocale } from '@/lib/i18n/requestLocale';
import { buildManagedPageMetadata, getNewsListForPage } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildManagedPageMetadata('news');
}

export default async function NewsLayout({ children }: { children: React.ReactNode }) {
  const locale = getRequestLocale();
  const list = await getNewsListForPage(locale).catch(() => null);
  return (
    <PageSeo page="news">
      <InitialDataProvider value={list ? { [`newsList:${locale}`]: list } : {}}>{children}</InitialDataProvider>
    </PageSeo>
  );
}
