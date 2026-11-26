import type { Metadata } from 'next';

import { InitialDataProvider } from '@/components/InitialDataContext';
import PageSeo from '@/components/PageSeo';
import { getRequestLocale } from '@/lib/i18n/requestLocale';
import { buildNewsArticleMetadata, getNewsArticleForSeo } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  return buildNewsArticleMetadata(params.slug);
}

export default async function NewsArticleLayout({ children, params }: { children: React.ReactNode; params: { slug: string } }) {
  const locale = getRequestLocale();
  // The article goes into the first HTML render, so crawlers that do not run JavaScript read the full text.
  const article = await getNewsArticleForSeo(params.slug, locale).catch(() => null);
  return (
    <PageSeo newsSlug={params.slug}>
      <InitialDataProvider value={article ? { [`news:${locale}:${params.slug}`]: article } : {}}>{children}</InitialDataProvider>
    </PageSeo>
  );
}
