'use client';
import { useEffect, useState } from 'react';
import { useLocale } from '@/lib/i18n/LocaleProvider';

export const APP_STORE_URL = 'https://apps.apple.com/app/id6840342460';

const BADGE_LANG: Record<string, string> = { ru: 'ru-ru', en: 'en-us', de: 'de-de', fr: 'fr-fr', id: 'id-id', zh: 'zh-cn' };

/** Official "Download on the App Store" badge. Hidden inside the app itself (Capacitor / ?app=1). */
export default function AppStoreBadge({ height = 46 }: { height?: number }) {
  const { locale } = useLocale();
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    try {
      const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
      setInApp(Boolean(w.Capacitor?.isNativePlatform?.()) || /[?&]app=1/.test(location.search) || sessionStorage.getItem('tb_app') === '1');
    } catch {
      /* storage blocked: show the badge */
    }
  }, []);
  if (inApp) return null;
  const lang = BADGE_LANG[locale] || 'en-us';
  return (
    <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="App Store - Tropical Bikes" style={{ display: 'inline-flex', lineHeight: 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://tools.applemarketingtools.com/api/badges/download-on-the-app-store/black/${lang}?size=250x83`}
        alt="Download on the App Store"
        height={height}
        style={{ height, width: 'auto', border: '1px solid rgba(255,255,255,0.35)', borderRadius: 10 }}
        loading="lazy"
      />
    </a>
  );
}
