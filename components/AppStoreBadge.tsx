'use client';
import { useEffect, useState } from 'react';

export const APP_STORE_URL = 'https://apps.apple.com/app/id6840342460';

const BADGE_SRC = 'https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg';

/** Official "Download on the App Store" badge. Hidden inside the app itself (Capacitor / ?app=1). */
export default function AppStoreBadge({ height = 46 }: { height?: number }) {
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
  return (
    <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="App Store - Tropical Bikes" style={{ display: 'inline-flex', lineHeight: 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={BADGE_SRC}
        alt="Download on the App Store"
        height={height}
        style={{ height, width: 'auto' }}
        loading="lazy"
      />
    </a>
  );
}
