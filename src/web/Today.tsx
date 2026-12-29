import type { ReactNode } from 'react';
import type { Cleaning, Today } from '../core/types';
import { type ApiError, change, useAction } from './client';
import { Load, Problem, useUi } from './ui';

function Section({ title, n, empty, children }: { title: string; n: number; empty: string; children: ReactNode }) {
  return <section className="block"><h2>{title}</h2>{n ? <ul className="list">{children}</ul> : <p className="none">{empty}</p>}</section>;
}

function CleaningRow({ c, today, leaving }: { c: Cleaning; today: string; leaving: boolean }) {
  const { t, day, say } = useUi();
  const act = useAction();
  const next = c.next_arrival === today ? t('next guest arrives today') : c.next_arrival && t('next guest {day}', { day: day(c.next_arrival) });
  const done = () => act.run(async () => { await change('POST', `/cleanings/${c.id}`, { done: true, cleaner: c.cleaner }); say(t('{apartment} is clean.', { apartment: c.apartment })); });
  return (
    <li>
      <div><strong>{c.apartment}</strong><span>{[c.cleaner ?? t('Nobody assigned'), next].filter(Boolean).join(', ')}</span><Problem error={act.error} /></div>
      {leaving ? <span className="state">{t('Guest still inside')}</span> : <button disabled={act.busy} onClick={done}>{t('Mark as clean')}</button>}
    </li>
  );
}

export function TodayPage({ from }: { from: { last?: Today; error?: ApiError; again: () => void } }) {
  const { t, day, money, openBooking } = useUi();
  return (
    <Load from={from}>{(d) => {
      const leaving = new Set(d.departures.map((b) => b.id));
      return <>
        <header className="page-head">
          <h1>{day(d.today, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
          <p>{t('Guests are in {n} of {all} apartments.', { n: d.in_house, all: d.apartments })}</p>
        </header>
        <div className="today">
          <div>
            <Section title={t('Leaving')} n={d.departures.length} empty={t('Nobody else leaves today.')}>
              {d.departures.map((b) => <li key={b.id}><div><strong>{b.apartment}</strong>
                <span>{b.guest}{b.departure < d.today && `, ${t('was due {day}', { day: day(b.departure) })}`}</span></div>
                <button onClick={() => openBooking(b.id)}>{t('Check out')}</button></li>)}
            </Section>
            <Section title={t('To clean')} n={d.cleanings.length} empty={t('Every apartment is clean.')}>
              {d.cleanings.map((c) => <CleaningRow key={c.id} c={c} today={d.today} leaving={leaving.has(c.booking_id)} />)}
            </Section>
            <Section title={t('Arriving')} n={d.arrivals.length} empty={t('Nobody else arrives today.')}>
              {d.arrivals.map((b) => <li key={b.id}><div><strong>{b.apartment}</strong>
                <span>{b.guest}, {t('{n} guests', { n: b.guests })}{b.arrival < d.today && `, ${t('was due {day}', { day: day(b.arrival) })}`}</span>
                {b.outstanding > 0 && <span className="late">{t('{sum} to pay', { sum: money(b.outstanding) })}</span>}
                {!b.ready && <span className="late">{t('Not clean yet')}</span>}</div>
                <button onClick={() => openBooking(b.id)}>{b.ready && b.outstanding <= 0 ? t('Check in') : t('Open')}</button></li>)}
            </Section>
          </div>
          <div>
            <Section title={t('Waiting for a reply')} n={d.enquiries.length} empty={t('No new enquiries.')}>
              {d.enquiries.map((e) => <li key={e.id}><div><strong>{e.guest}</strong>
                <span>{t('{n} guests', { n: e.guests })}, {day(e.arrival, { day: 'numeric', month: 'short' })} – {day(e.departure, { day: 'numeric', month: 'short' })}</span></div>
                <a className="button" href="#/enquiries">{t('Reply')}</a></li>)}
            </Section>
            <Section title={t('Payments overdue')} n={d.overdue.length} empty={t('Nobody is late with a payment.')}>
              {d.overdue.map((b) => <li key={b.id}><div><strong>{b.guest}</strong>
                <span>{b.apartment}, {t('arrives {day}', { day: day(b.arrival) })}</span><span className="late">{money(b.overdue)}</span></div>
                <button onClick={() => openBooking(b.id)}>{t('Open')}</button></li>)}
            </Section>
          </div>
        </div>
      </>;
    }}</Load>
  );
}
