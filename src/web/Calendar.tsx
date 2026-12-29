import { type CSSProperties, type FormEvent, type MouseEvent, useState } from 'react';
import { addDays, daysBetween } from '../core/dates';
import { CHANNELS, type Channel } from '../core/pricing';
import type { BookingView, CalendarData } from '../core/types';
import { change, useAction, useData } from './client';
import { emptyGuest, GuestFields } from './GuestFields';
import { type Stay, StayPicker } from './StayPicker';
import { Field, Load, Panel, Problem, useUi } from './ui';

const DAYS = 42;

export function Calendar() {
  const { t, day } = useUi();
  const [from, setFrom] = useState('');
  const [draft, setDraft] = useState<Stay | null>(null);
  const cal = useData<CalendarData>(`/calendar?days=${DAYS}&from=${from}`);
  return (
    <>
      <header className="page-head"><h1>{t('Calendar')}</h1>
        <button className="main" onClick={() => setDraft({ arrival: '', departure: '', guests: 2, apartmentId: null })}>{t('New booking')}</button></header>
      <Load from={cal}>{(d) => <>
        <div className="cal-bar">
          <div className="row">
            <button onClick={() => setFrom(addDays(d.from, -28))}>{t('Earlier')}</button>
            <button onClick={() => setFrom('')}>{t('Today')}</button>
            <button onClick={() => setFrom(addDays(d.from, 28))}>{t('Later')}</button>
          </div>
          <ul className="legend"><li className="direct">{t('Direct')}</li><li className="portal">{t('Portal')}</li><li className="owes">{t('Payment overdue')}</li><li className="closed">{t('Closed')}</li></ul>
        </div>
        <Grid d={d} onPick={(apartmentId, arrival) => setDraft({ apartmentId, arrival, departure: departureFor(d, apartmentId, arrival), guests: 2 })} />
        <p className="none">{t('Click an empty day to book it. {from} to {to}.', { from: day(d.from), to: day(addDays(d.from, d.days - 1)) })}</p>
      </>}</Load>
      {draft && <NewBooking start={draft} onClose={() => setDraft(null)} />}
    </>
  );
}

/** Suggests a week, or less if the next guest comes sooner. */
function departureFor(d: CalendarData, apartmentId: number, arrival: string) {
  const next = d.bookings.find((b) => b.apartment_id === apartmentId && b.arrival > arrival)?.arrival;
  const week = addDays(arrival, 7);
  return next && next < week ? next : week;
}

function Grid({ d, onPick }: { d: CalendarData; onPick: (apartmentId: number, day: string) => void }) {
  const { t, day } = useUi();
  const days = Array.from({ length: d.days }, (_, i) => addDays(d.from, i));
  const months: { name: string; n: number }[] = [];
  for (const x of days) {
    const name = day(x, { month: 'long', year: 'numeric' }), last = months.at(-1);
    if (last?.name === name) last.n++; else months.push({ name, n: 1 });
  }
  const weekend = (x: string) => [0, 6].includes(new Date(x + 'T00:00:00Z').getUTCDay());
  const now = daysBetween(d.from, d.today);
  // Mouse shortcut only. The "New booking" button does the same from the keyboard.
  const pick = (e: MouseEvent<HTMLDivElement>, apartmentId: number) => {
    if (e.target !== e.currentTarget) return;
    const box = e.currentTarget.getBoundingClientRect();
    const chosen = days[Math.floor(((e.clientX - box.left) / box.width) * d.days)];
    if (chosen >= d.today) onPick(apartmentId, chosen);
  };
  return (
    <div className="cal" tabIndex={0} role="region" aria-label={t('Bookings by apartment and day')}>
      <div className="cal-in" style={{ '--days': d.days } as CSSProperties}>
        <div className="corner" />
        <div className="months">{months.map((m) => <span key={m.name} style={{ gridColumn: `span ${m.n}` }}>{m.n > 4 && <b>{m.name}</b>}</span>)}</div>
        <div className="corner" />
        <div className="days" aria-hidden="true">{days.map((x) => (
          <span key={x} className={x === d.today ? 'now' : weekend(x) ? 'we' : ''}><small>{day(x, { weekday: 'narrow' })}</small>{Number(x.slice(8))}</span>))}</div>
        {d.apartments.map((a) => <div className="cal-row" key={a.id}>
          <div className="flat"><strong>{a.name}</strong><small>{t('Sleeps {n}', { n: a.max_guests })}</small></div>
          <div className="lane" onClick={(e) => pick(e, a.id)}>
            {now >= 0 && now < d.days && <i style={{ left: `${(now / d.days) * 100}%` }} />}
            {d.bookings.filter((b) => b.apartment_id === a.id).map((b) => <Bar key={b.id} b={b} d={d} />)}
          </div>
        </div>)}
      </div>
    </div>
  );
}

/** A stay runs from the middle of the arrival day to the middle of the departure day, so a turnover fits in one column. */
function Bar({ b, d }: { b: BookingView; d: CalendarData }) {
  const { t, range, openBooking } = useUi();
  const start = Math.max(0, daysBetween(d.from, b.arrival) + 0.5), end = Math.min(d.days, daysBetween(d.from, b.departure) + 0.5);
  const name = b.kind === 'block' ? (b.reason === 'owner' ? t('Owner stays') : t('Repair')) : b.guest || t('Deleted guest');
  const kind = b.kind === 'block' ? 'closed' : b.channel === 'direct' ? 'direct' : 'portal';
  const label = `${name}, ${range(b.arrival, b.departure)}`;
  return (
    <button className={`bar ${kind} ${b.overdue > 0 ? 'owes' : ''} ${b.status === 'checked_out' ? 'past' : ''}`}
      style={{ left: `${(start / d.days) * 100}%`, width: `${((end - start) / d.days) * 100}%` }}
      title={label} aria-label={`${b.apartment}: ${label}${b.overdue > 0 ? `, ${t('Payment overdue')}` : ''}`} onClick={() => openBooking(b.id)}><span>{name}</span></button>
  );
}

function NewBooking({ start, onClose }: { start: Stay; onClose: () => void }) {
  const { t, say, openBooking } = useUi();
  const act = useAction();
  const [stay, setStay] = useState(start);
  const [guest, setGuest] = useState(emptyGuest);
  const [channel, setChannel] = useState<Channel>('direct');
  const [purpose, setPurpose] = useState<'guest' | 'owner' | 'repair'>('guest');
  const save = (e: FormEvent) => {
    e.preventDefault();
    act.run(async () => {
      if (purpose === 'guest') {
        const { id } = await change<{ id: number }>('POST', '/bookings', { ...stay, channel, guest });
        onClose(); openBooking(id); say(t('Booking saved.'));
      } else {
        await change('POST', '/blocks', { apartmentId: stay.apartmentId, arrival: stay.arrival, departure: stay.departure, reason: purpose });
        onClose(); say(t('The dates are closed.'));
      }
    });
  };
  return (
    <Panel title={purpose === 'guest' ? t('New booking') : t('Close dates')} onClose={onClose}><form onSubmit={save}>
      <Field label={t('For')}><select value={purpose} onChange={(e) => setPurpose(e.target.value as typeof purpose)}>
        <option value="guest">{t('A guest')}</option><option value="owner">{t('The owner')}</option><option value="repair">{t('Repair work')}</option></select></Field>
      <StayPicker value={stay} onChange={setStay} />
      {purpose === 'guest' && <>
        <GuestFields value={guest} onChange={setGuest} />
        <Field label={t('Booked through')}><select value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
          {Object.entries(CHANNELS).map(([k, fee]) => <option key={k} value={k}>{k === 'direct' ? t('Direct') : `${k} (${t('{n}% fee', { n: fee })})`}</option>)}</select></Field></>}
      <Problem error={act.error} />
      <button className="main full" disabled={act.busy || !stay.apartmentId}>{purpose === 'guest' ? t('Save booking') : t('Close dates')}</button>
    </form></Panel>
  );
}
