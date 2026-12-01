import './globals.css';
import type { Metadata } from 'next';
import Providers from '@/components/Providers';
import { SeoProvider } from '@/components/SeoImage';
import { buildBusinessJsonLd, buildManagedPageMetadata, buildWebsiteJsonLd, getSiteUrl, getSeoSettings, serializeJsonLd } from '@/lib/seo';
import { getRequestRouteLocale } from '@/lib/i18n/requestLocale';

const GOOGLE_TAG_MANAGER_ID = 'GTM-M6JD3FLW';
const GOOGLE_ANALYTICS_ID = 'G-NH1PZRH7XL';
const GOOGLE_ADS_ID = 'AW-18373201500';

export async function generateMetadata(): Promise<Metadata> {
  const metadata = await buildManagedPageMetadata('home');
  return {
    metadataBase: new URL(getSiteUrl()),
    applicationName: 'TROPICAL BIKES',
    authors: [{ name: 'TROPICAL BIKES', url: getSiteUrl() }],
    creator: 'TROPICAL BIKES',
    publisher: 'PT ART TREADING GLOBAL',
    title: metadata.title,
    description: metadata.description,
    alternates: metadata.alternates,
    openGraph: metadata.openGraph,
    twitter: metadata.twitter,
    robots: metadata.robots,
    icons: {
      icon: '/logo1.svg',
      shortcut: '/logo1.svg',
      apple: '/logo1.svg',
    },
    manifest: '/manifest.webmanifest',
    itunes: { appId: '6840342460' },
    other: {
      HandheldFriendly: 'true',
      MobileOptimized: 'width',
    },
    formatDetection: {
      email: false,
      address: false,
      telephone: true,
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const seoSettings = await getSeoSettings();
  const routeLocale = getRequestRouteLocale();
  const businessJsonLd = await buildBusinessJsonLd(routeLocale || 'en');
  const websiteJsonLd = buildWebsiteJsonLd(routeLocale || 'en');
  return (
    <html lang={routeLocale || 'en'}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />

        {/* Google Analytics 4 + Google Ads + Tag Manager. Not loaded inside the mobile app
            (no cross-app tracking there, so the App Store / Play privacy labels stay "no tracking"). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(){
                var w=window,d=document,inApp=false;
                try{inApp=!!(w.Capacitor&&w.Capacitor.isNativePlatform&&w.Capacitor.isNativePlatform())||/[?&]app=1/.test(location.search)||sessionStorage.getItem('tb_app')==='1';if(inApp)sessionStorage.setItem('tb_app','1');}catch(e){}
                w.__tbInApp=inApp;
                if(inApp)return;
                w.dataLayer=w.dataLayer||[];
                w.gtag=function(){w.dataLayer.push(arguments);};
                w.gtag('js',new Date());
                w.gtag('config','${GOOGLE_ANALYTICS_ID}');
                w.gtag('config','${GOOGLE_ADS_ID}');
                function add(src){var j=d.createElement('script');j.async=true;j.src=src;d.head.appendChild(j);}
                add('https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}');
                w.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});
                add('https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_MANAGER_ID}');
              })();
            `,
          }}
        />
      </head>
      <body className="br" style={{ margin: 0, background: '#fff' }}>
        {/* Google Tag Manager (noscript) */}
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GOOGLE_TAG_MANAGER_ID}`}
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
            title="Google Tag Manager"
          />
        </noscript>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(businessJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd) }}
        />
        <SeoProvider settings={seoSettings}><Providers routeLocale={routeLocale}>{children}</Providers></SeoProvider>
        <script src="/bali-bike-messenger-conversions.js" defer />
      </body>
    </html>
  );
}
