import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COMPANY } from '../core/message';
import type { Today } from '../core/types';
import { BookingPanel } from './BookingPanel';
import { Calendar } from './Calendar';
import { api, change, DEMO, onSignedOut, useAction, useData } from './client';
import { Enquiries } from './Enquiries';
import { GuestPanel, Guests } from './Guests';
import { type Locale, translate } from './i18n';
import { Owners } from './Owners';
import { TodayPage } from './Today';
import { Field, Problem, UiContext, useUi } from './ui';

const PAGES = { today: 'Today', enquiries: 'Enquiries', calendar: 'Calendar', guests: 'Guests', owners: 'Owners' };
type Page = keyof typeof PAGES;
const pageNow = (): Page => { const h = location.hash.slice(2); return Object.hasOwn(PAGES, h) ? (h as Page) : 'today'; };
const firstLocale = (): Locale => {
  try { const s = localStorage.getItem('locale'); if (s === 'pl' || s === 'en') return s; } catch { /* storage is off */ }
  return navigator.language.startsWith('pl') ? 'pl' : 'en';
};

export function App() {
  const [page, setPage] = useState<Page>(pageNow);
  const [locale, setLocale] = useState<Locale>(firstLocale);
  const [booking, setBooking] = useState<number | null>(null);
  const [guest, setGuest] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  const [locked, setLocked] = useState(false);
  const toastBox = useRef<HTMLDivElement>(null);
  const today = useData<Today>('/today');
  const t = useCallback((s: string, p?: Record<string, string | number>) => translate(locale, s, p), [locale]);

  useEffect(() => onSignedOut(() => { setBooking(null); setGuest(null); setLocked(true); }), []);
  useEffect(() => {
    const go = () => { setPage(pageNow()); setBooking(null); setGuest(null); window.scrollTo(0, 0); };
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = `${t(PAGES[page])} | ${COMPANY}`;
    try { localStorage.setItem('locale', locale); } catch { /* storage is off */ }
  }, [locale, page, t]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  // Runs after a panel has opened, so the message always lands on top of it.
  useEffect(() => {
    const box = toastBox.current;
    if (box?.matches(':popover-open')) box.hidePopover();
    if (toast) box?.showPopover();
  }, [toast, booking, guest]);

  const ui = useMemo(() => ({
    locale, t, say: setToast,
    openBooking: (id: number) => { setGuest(null); setBooking(id); },
    openGuest: (id: number) => { setBooking(null); setGuest(id); },
  }), [locale, t]);
  const waiting = today.last?.enquiries.length ?? 0;

  if (locked) return <UiContext.Provider value={ui}><SignIn done={() => { setLocked(false); today.again(); }} /></UiContext.Provider>;
  return (
    <UiContext.Provider value={ui}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>{t('Skip to content')}</a>
      <div className="shell">
        <nav aria-label={t('Main menu')}>
          <p className="brand">{COMPANY}</p>
          <ul>{(Object.keys(PAGES) as Page[]).map((p) => (
            <li key={p}><a href={`#/${p}`} aria-current={p === page ? 'page' : undefined}>{t(PAGES[p])}
              {p === 'enquiries' && waiting > 0 && <span className="count" aria-label={t('{n} new', { n: waiting })}>{waiting}</span>}</a></li>
          ))}</ul>
          <div className={page === 'today' ? 'nav-foot' : 'nav-foot short'}>
            <div className="switch" role="group" aria-label={t('Language')}>
              {(['en', 'pl'] as const).map((l) => <button key={l} lang={l} aria-pressed={locale === l} onClick={() => setLocale(l)}>{l === 'en' ? 'English' : 'Polski'}</button>)}
            </div>
            {DEMO ? <><p>{t('Demo. The company and all people are invented. Your changes stay in this browser.')}</p>
              <Reset done={() => setToast(t('Demo data is back to the start.'))} t={t} /></>
              : <button className="quiet" onClick={() => api('POST', '/sign-out').then(() => location.reload(), () => setToast(t('No connection. Try again.')))}>{t('Sign out')}</button>}
          </div>
        </nav>
        <main id="main" tabIndex={-1}>
          {page === 'today' && <TodayPage from={today} />}
          {page === 'enquiries' && <Enquiries />}
          {page === 'calendar' && <Calendar />}
          {page === 'guests' && <Guests />}
          {page === 'owners' && <Owners />}
        </main>
      </div>
      {booking !== null && <BookingPanel key={booking} id={booking} onClose={() => setBooking(null)} />}
      {guest !== null && <GuestPanel key={guest} id={guest} onClose={() => setGuest(null)} />}
      <div className="toast" role="status" popover="manual" ref={toastBox}>{toast}</div>
    </UiContext.Provider>
  );
}

function SignIn({ done }: { done: () => void }) {
  const { t } = useUi();
  const act = useAction();
  const [password, setPassword] = useState('');
  return (
    <main className="sign-in"><form onSubmit={(e) => { e.preventDefault(); act.run(async () => { await change('POST', '/sign-in', { password }); done(); }); }}>
      <h1>{COMPANY}</h1>
      <Field label={t('Password')}><input type="password" required autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <Problem error={act.error} />
      <button className="main full" disabled={act.busy}>{t('Sign in')}</button>
    </form></main>
  );
}

function Reset({ done, t }: { done: () => void; t: (s: string) => string }) {
  const [asking, setAsking] = useState(false);
  const act = useAction();
  if (!asking) return <button className="quiet" onClick={() => setAsking(true)}>{t('Reset the demo')}</button>;
  return <>
    <div className="row"><button disabled={act.busy} onClick={() => act.run(async () => { await change('POST', '/reset'); setAsking(false); done(); })}>{t('Yes, reset')}</button>
      <button className="quiet" onClick={() => setAsking(false)}>{t('No')}</button></div>
    <Problem error={act.error} />
  </>;
}
