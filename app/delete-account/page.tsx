'use client';
// Public account-deletion page (link for Google Play "Delete account URL" and App Store review).
import Link from 'next/link';
import DeleteAccount from '@/components/DeleteAccount';
import SiteHeader from '@/components/SiteHeader';
import { useAuth } from '@/lib/i18n/AuthProvider';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { localizePath } from '@/lib/i18n/routing';

const COPY = {
  ru: {
    title: 'Удаление аккаунта Tropical Bikes',
    intro: 'Вы можете удалить свой аккаунт в приложении или на сайте Tropical Bikes (bali.bike) в любой момент.',
    steps: ['Войдите в аккаунт.', 'Нажмите «Удалить аккаунт» на этой странице или в профиле.', 'Подтвердите удаление.'],
    what: 'Что удаляется: имя, e-mail, телефон, настройки профиля и доступ к аккаунту. Что хранится: записи о прошлых бронированиях и платежах - только для бухгалтерии и налоговой отчётности.',
    other: 'Нет доступа к аккаунту? Напишите нам в WhatsApp +62 813-5915-173 или в Telegram @Tropical_bikes - удалим вручную в течение 7 дней.',
    login: 'Войти, чтобы удалить аккаунт',
  },
  en: {
    title: 'Delete your Tropical Bikes account',
    intro: 'You can delete your account in the Tropical Bikes app or on the website (bali.bike) at any time.',
    steps: ['Sign in to your account.', 'Tap "Delete account" on this page or in your profile.', 'Confirm the deletion.'],
    what: 'What is deleted: your name, e-mail, phone, profile settings and account access. What is kept: records of past bookings and payments, only for accounting and tax reporting.',
    other: 'Cannot sign in? Message us on WhatsApp +62 813-5915-173 or Telegram @Tropical_bikes and we will delete it manually within 7 days.',
    login: 'Sign in to delete your account',
  },
};

export default function Page() {
  const { locale } = useLocale();
  const { user } = useAuth();
  const c = locale === 'ru' ? COPY.ru : COPY.en;
  return (
    <div style={{ minHeight: '100vh', background: '#FAFAF5', color: '#0A0A0F', fontFamily: 'var(--br-body)' }}>
      <SiteHeader />
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '48px 16px 80px' }}>
        <h1 className="br-display" style={{ fontSize: 'clamp(28px, 6vw, 44px)', lineHeight: 1.1, margin: '0 0 16px' }}>{c.title}</h1>
        <p style={{ fontSize: 16, lineHeight: 1.6 }}>{c.intro}</p>
        <ol style={{ fontSize: 16, lineHeight: 1.8, paddingLeft: 22 }}>{c.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p style={{ fontSize: 15, lineHeight: 1.6, opacity: 0.8 }}>{c.what}</p>
        <p style={{ fontSize: 15, lineHeight: 1.6, opacity: 0.8 }}>{c.other}</p>
        <div style={{ marginTop: 24 }}>
          {user ? <DeleteAccount dark={false} /> : (
            <Link href={localizePath('/login', locale as never)} className="br-btn br-btn-primary">{c.login}</Link>
          )}
        </div>
      </main>
    </div>
  );
}
