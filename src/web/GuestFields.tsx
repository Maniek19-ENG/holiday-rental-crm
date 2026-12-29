import type { Lang } from '../core/types';
import { Field, useUi } from './ui';

export interface GuestForm { name: string; email: string; phone: string; language: Lang }
export const emptyGuest: GuestForm = { name: '', email: '', phone: '', language: 'en' };

export function GuestFields({ value, onChange }: { value: GuestForm; onChange: (g: GuestForm) => void }) {
  const { t } = useUi();
  const set = (k: keyof GuestForm) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="fields two">
      <Field label={t('Full name')}><input required maxLength={80} autoComplete="off" value={value.name} onChange={set('name')} /></Field>
      <Field label={t('Email')}><input type="email" maxLength={120} autoComplete="off" value={value.email} onChange={set('email')} /></Field>
      <Field label={t('Phone')}><input type="tel" maxLength={30} autoComplete="off" value={value.phone} onChange={set('phone')} /></Field>
      <Field label={t('Writes in')}><select value={value.language} onChange={set('language')}>
        <option value="en">{t('English')}</option><option value="pl">{t('Polish')}</option><option value="es">{t('Spanish')}</option></select></Field>
    </div>
  );
}
