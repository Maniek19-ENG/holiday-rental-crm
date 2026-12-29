import { createContext, type ReactNode, useContext, useEffect, useId, useRef } from 'react';
import type { ApiError } from './client';
import { type Locale, translate } from './i18n';

export interface Ui {
  locale: Locale; t: (s: string, p?: Record<string, string | number>) => string;
  openBooking: (id: number) => void; openGuest: (id: number) => void; say: (text: string) => void;
}
export const UiContext = createContext<Ui>({ locale: 'en', t: (s, p) => translate('en', s, p), openBooking() {}, openGuest() {}, say() {} });

export function useUi() {
  const ui = useContext(UiContext);
  const loc = ui.locale === 'pl' ? 'pl-PL' : 'en-GB';
  const day = (d: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
    new Intl.DateTimeFormat(loc, { ...o, timeZone: 'UTC' }).format(new Date(d.slice(0, 10) + 'T00:00:00Z'));
  return {
    ...ui, day,
    money: (c: number) => new Intl.NumberFormat(loc, { style: 'currency', currency: 'EUR' }).format(c / 100),
    range: (a: string, b: string) => `${day(a, { day: 'numeric', month: 'short' })} – ${day(b, { day: 'numeric', month: 'short', year: 'numeric' })}`,
    moment: (iso: string) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }).format(new Date(iso)),
    /** Error messages carry dates and field names; both are shown in the reader's language. */
    explain: (e: ApiError) => ui.t(e.message, Object.fromEntries(Object.entries(e.params).map(([k, v]) =>
      [k, k === 'field' ? ui.t(String(v)) : typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? day(v) : v]))),
  };
}

export function Problem({ error }: { error: ApiError | null }) {
  const { explain } = useUi();
  return error ? <p className="problem" role="alert">{explain(error)}</p> : null;
}

/** Loading, failed or ready. Shown the same way everywhere. */
export function Load<T>({ from, children }: { from: { last?: T; error?: ApiError; again: () => void }; children: (data: T) => ReactNode }) {
  const { t, explain } = useUi();
  if (from.error) return <div className="empty"><p role="alert">{explain(from.error)}</p><button type="button" onClick={from.again}>{t('Try again')}</button></div>;
  return from.last === undefined ? <p className="empty">{t('Loading…')}</p> : <>{children(from.last)}</>;
}

export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useUi();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    return () => { if (back?.isConnected) back.focus(); };
  }, []);
  return (
    <dialog ref={ref} className="panel" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="panel-in">
        <header><h2 id={id}>{title}</h2><button className="quiet" onClick={onClose}>{t('Close')}</button></header>
        {children}
      </div>
    </dialog>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
