'use client';
// Account deletion (App Store guideline 5.1.1(v), Google Play account deletion policy).
// The API anonymizes the client account and disables login; booking records stay for accounting.
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/i18n/AuthProvider';
import { useLocale } from '@/lib/i18n/LocaleProvider';

const COPY = {
  ru: {
    button: 'Удалить аккаунт',
    title: 'Удалить аккаунт?',
    text: 'Имя, e-mail, телефон и настройки профиля будут удалены, войти в аккаунт больше не получится. Записи о прошлых бронированиях мы храним только для бухгалтерии. Это действие нельзя отменить.',
    confirm: 'Да, удалить навсегда',
    cancel: 'Отмена',
    working: 'Удаляем…',
    done: 'Аккаунт удалён.',
    failed: 'Не получилось удалить аккаунт. Напишите нам в WhatsApp или Telegram, мы удалим его вручную.',
  },
  en: {
    button: 'Delete account',
    title: 'Delete your account?',
    text: 'Your name, e-mail, phone and profile settings will be erased and you will no longer be able to sign in. Records of past bookings are kept only for accounting. This cannot be undone.',
    confirm: 'Yes, delete permanently',
    cancel: 'Cancel',
    working: 'Deleting…',
    done: 'Your account has been deleted.',
    failed: 'Could not delete the account. Message us on WhatsApp or Telegram and we will delete it manually.',
  },
};

export default function DeleteAccount({ dark = true }: { dark?: boolean }) {
  const { locale } = useLocale();
  const { signOut } = useAuth();
  const c = locale === 'ru' ? COPY.ru : COPY.en;
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'failed'>('idle');
  const fg = dark ? '#fff' : '#0A0A0F';

  const run = async () => {
    setState('working');
    try {
      await api('/profile/', { method: 'DELETE', auth: true });
      setState('done');
      await signOut().catch(() => {});
    } catch {
      setState('failed');
    }
  };

  if (state === 'done') return <p style={{ color: fg, fontSize: 14 }}>{c.done}</p>;
  return (
    <div style={{ marginTop: 12 }}>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)}
          style={{ background: 'transparent', border: 0, color: dark ? 'rgba(255,255,255,0.55)' : '#B42318', fontSize: 13, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>
          {c.button}
        </button>
      ) : (
        <div role="alertdialog" style={{ border: '1px solid rgba(220,38,38,0.5)', borderRadius: 14, padding: 16, color: fg, maxWidth: 520 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>{c.title}</div>
          <p style={{ fontSize: 13, opacity: 0.8, margin: '0 0 12px' }}>{c.text}</p>
          {state === 'failed' ? <p style={{ fontSize: 13, color: '#F87171', margin: '0 0 12px' }}>{c.failed}</p> : null}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" onClick={run} disabled={state === 'working'}
              style={{ background: '#DC2626', color: '#fff', border: 0, borderRadius: 999, padding: '10px 16px', fontWeight: 600, cursor: 'pointer' }}>
              {state === 'working' ? c.working : c.confirm}
            </button>
            <button type="button" onClick={() => { setOpen(false); setState('idle'); }}
              style={{ background: 'transparent', color: fg, border: `1px solid ${dark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)'}`, borderRadius: 999, padding: '10px 16px', cursor: 'pointer' }}>
              {c.cancel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
