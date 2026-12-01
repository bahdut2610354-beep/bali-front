'use client';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { BRLogo } from './BR';
import Breadcrumbs from './Breadcrumbs';
import { TelegramIcon } from './Icons';
import AppStoreBadge from './AppStoreBadge';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useCurrency } from '@/lib/i18n/CurrencyProvider';
import { useSiteContentPreview } from '@/lib/siteContentPreview';
import { useSiteSettings } from '@/lib/siteSettings';
import { usePagePath } from '@/lib/usePageSettings';
import { COMPANY, LEGAL_PATHS } from '@/lib/legal/company';

/** WhatsApp and Telegram buttons share one size so they line up as a pair. */
const contactButtonStyle: CSSProperties = {
  width: 'min(100%, 270px)',
  height: 46,
  boxSizing: 'border-box',
  color: '#fff',
  borderRadius: 999,
  padding: '0 16px',
  fontSize: 14,
  fontWeight: 600,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
};

export default function SiteFooter() {
  const { t, locale, localizeHref } = useLocale();
  const termsPath = localizeHref(LEGAL_PATHS.terms);
  const refundPath = localizeHref(LEGAL_PATHS.refund);
  const privacyPath = localizeHref(LEGAL_PATHS.privacy);
  const { availableCurrencies } = useCurrency();
  const { marker } = useSiteContentPreview();
  const { socialLinks, addresses } = useSiteSettings();
  const catalogPath = usePagePath('catalog');
  const pricesPath = usePagePath('prices');
  const howPath = usePagePath('how');
  const locationsPath = usePagePath('locations');
  const contactsPath = usePagePath('contacts');
  const newsPath = usePagePath('news');
  const footer = t.footer as typeof t.footer & {
    whatsappButton?: string;
    metaLine?: string;
    localesLine?: string;
  };
  const footerRouteMap = new Map<string, string>([
    [t.nav.catalog, catalogPath],
    ['Pricing', pricesPath],
    ['Цены', pricesPath],
    ['价格', pricesPath],
    ['Harga', pricesPath],
    ['Preise', pricesPath],
    ['Tarifs', pricesPath],
    [t.nav.how, howPath],
    [t.nav.locations, locationsPath],
    [t.nav.contacts, contactsPath],
    ['Contact', contactsPath],
    ['Контакты', contactsPath],
    ['联系方式', contactsPath],
    ['Kontak', contactsPath],
    ['Kontakt', contactsPath],
    ['Contacts', contactsPath],
    [t.nav.news, newsPath],
    ...['Terms', 'Условия', '条款', 'Ketentuan', 'AGB', 'CGV'].map((label) => [label, termsPath] as [string, string]),
    ...['Cancellation', 'Отмена', '取消', 'Pembatalan', 'Stornierung', 'Annulation'].map((label) => [label, refundPath] as [string, string]),
    ...['Privacy', 'Конфиденциальность', '隐私', 'Privasi', 'Datenschutz', 'Confidentialité'].map((label) => [label, privacyPath] as [string, string]),
    ...['Imprint', 'Реквизиты', '版本', 'Impressum', 'Mentions'].map((label) => [label, `${termsPath}#company`] as [string, string]),
  ]);
  const cols = Object.entries(t.footer.cols)
    .map(([heading, items]) => ({
      heading,
      items: items
        .map((label: string) => ({ label, href: footerRouteMap.get(label) }))
        .filter((item): item is { label: string; href: string } => Boolean(item.href)),
    }))
    .filter((col) => col.items.length > 0);
  const footerGridTemplate = `minmax(0, 2fr) repeat(${Math.max(cols.length, 1)}, minmax(0, 1fr))`;
  const supportedCurrencies = availableCurrencies.join(' · ');
  const extraSocials = [
    { key: 'instagram', label: 'Instagram', href: socialLinks.instagram },
    { key: 'tiktok', label: 'TikTok', href: socialLinks.tiktok },
    { key: 'facebook', label: 'Facebook', href: socialLinks.facebook },
    { key: 'youtube', label: 'YouTube', href: socialLinks.youtube },
  ].filter((item) => item.href);

  return (
    <footer className="br-site-footer" style={{ background: '#000', color: '#fff', padding: '60px 48px 24px', marginTop: 'auto', flexShrink: 0 }}>
      <Breadcrumbs locale={locale} />
      <div className="br-site-footer-grid" style={{ display: 'grid', gridTemplateColumns: footerGridTemplate, gap: 40, paddingBottom: 40, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <div>
          <BRLogo dark size={36} />
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)', marginTop: 18, lineHeight: 1.55, maxWidth: 320 }}>
            <span {...marker('footer.tagline')}>{t.footer.tagline}</span>
          </p>
          <div className="br-footer-contact-buttons" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
            <a href={socialLinks.whatsapp} target="_blank" rel="noopener noreferrer" style={{ ...contactButtonStyle, background: '#25D366' }}>
              <span style={{ fontSize: 18, lineHeight: 1 }}>◉</span> <span {...marker('footer.whatsappButton')}>{footer.whatsappButton || 'WhatsApp · +62 813-5915-173'}</span>
            </a>
            {socialLinks.telegram ? (
              <a href={socialLinks.telegram} target="_blank" rel="noopener noreferrer" aria-label="Telegram @Tropical_bikes" style={{ ...contactButtonStyle, background: '#2AABEE' }}>
                <TelegramIcon size={18} color="#fff" /> <span>Telegram · @Tropical_bikes</span>
              </a>
            ) : null}
          </div>
          <div style={{ marginTop: 14 }}>
            <AppStoreBadge />
          </div>
          {extraSocials.length ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
              {extraSocials.map((item) => (
                <a
                  key={item.key}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="br-mono"
                  style={{
                    color: 'rgba(255,255,255,0.78)',
                    textDecoration: 'none',
                    border: '1px solid rgba(255,255,255,0.14)',
                    borderRadius: 999,
                    padding: '8px 12px',
                    fontSize: 12,
                    letterSpacing: '0.08em',
                  }}
                >
                  {item.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
        {cols.map((col) => (
          <div key={col.heading}>
            <div {...marker('footer.cols')} className="br-mono" style={{ fontSize: 12, color: '#FFD700', letterSpacing: '0.16em', marginBottom: 14 }}>{col.heading.toUpperCase()}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {col.items.map((item) => (
                <Link {...marker('footer.cols')} key={item.label} href={item.href} style={{ color: 'rgba(255,255,255,0.7)', textDecoration: 'none', fontSize: 14 }}>{item.label}</Link>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="br-site-footer-legal" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 24, gap: 16, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6 }}>
          <strong style={{ color: 'rgba(255,255,255,0.85)', fontWeight: 600 }}>{COMPANY.name}</strong> · <address style={{ display: 'inline', fontStyle: 'normal' }}>{COMPANY.address}</address> · <a href={`tel:${COMPANY.phone.replace(/[^+\d]/g, '')}`} style={{ color: 'inherit', whiteSpace: 'nowrap' }}>{COMPANY.phone}</a> · <a href={`mailto:${COMPANY.email}`} style={{ color: 'inherit' }}>{COMPANY.email}</a>
        </div>
      </div>
      <div className="br-site-footer-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 24, gap: 16, flexWrap: 'wrap' }}>
        {/* The address is already shown in the company line above, so only the brand and copyright stay here. */}
        <div className="br-mono" style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.1em' }}>{[addresses.businessName || COMPANY.brand, addresses.copyright || `© ${new Date().getFullYear()}`].join(' · ')}</div>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <span {...marker('footer.localesLine')} className="br-mono" style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>{footer.localesLine || 'EN · ID · RU · DE · FR · ZH'}</span>
          <span className="br-mono" style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>{supportedCurrencies}</span>
        </div>
      </div>
    </footer>
  );
}
