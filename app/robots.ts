import type { MetadataRoute } from 'next';

import { getSiteUrl } from '@/lib/seo';
import { PREFIXED_ROUTE_LOCALES } from '@/lib/i18n/routing';

const PRIVATE_PATHS = ['/profile', '/booking', '/payment', '/login', '/register'];

/**
 * Search engines and AI assistants that may read and quote the public pages
 * (ChatGPT, Claude, Perplexity, Gemini, Yandex/Alice, Bing/Copilot, Apple). Listed explicitly
 * so a later blanket rule for unknown bots never shuts them out by accident.
 */
const AI_AND_SEARCH_AGENTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
  'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'anthropic-ai',
  'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Googlebot',
  'YandexBot', 'YandexAdditional', 'YandexAdditionalBot',
  'Bingbot', 'Applebot', 'Applebot-Extended',
  'DuckAssistBot', 'MistralAI-User', 'cohere-ai',
];

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  const disallow = [
    '/admin/',
    ...PRIVATE_PATHS,
    ...PREFIXED_ROUTE_LOCALES.flatMap((locale) => PRIVATE_PATHS.map((path) => `/${locale}${path}`)),
  ];

  return {
    rules: [
      { userAgent: AI_AND_SEARCH_AGENTS, allow: '/', disallow },
      { userAgent: '*', allow: '/', disallow },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
