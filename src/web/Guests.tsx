import { type FormEvent, useState } from 'react';
import type { GuestDetail, GuestRow } from '../core/types';
import { STATUS } from './BookingPanel';
import { change, useAction, useData } from './client';
import { plain, ref, saveFile } from './format';
import { GuestFields, type GuestForm } from './GuestFields';
import { Load, Panel, Problem, useUi } from './ui';

export function Guests() {
  const { t, day, money, openGuest } = useUi();
  const from = useData<GuestRow[]>('/guests');
  const [q, setQ] = useState('');
  return (
    <>
      <header className="page-head"><h1>{t('Guests')}</h1>
        <input type="search" placeholder={t('Name, email or phone')} aria-label={t('Search guests')} value={q} onChange={(e) => setQ(e.target.value)} /></header>
      <Load from={from}>{(all) => {
        const list = all.filter((g) => plain([g.name, g.email, g.phone].join(' ')).includes(plain(q.trim())));
        if (!list.length) return <p className="empty">{t('No guest matches "{q}".', { q })}</p>;
        return (
          <table className="table">
            <thead><tr><th>{t('Name')}</th><th className="wide-only">{t('Contact')}</th><th className="num">{t('Stays')}</th><th className="wide-only">{t('Next arrival')}</th><th className="wide-only">{t('Last stay ended')}</th><th className="num">{t('Paid')}</th></tr></thead>
            <tbody>{list.map((g) => <tr key={g.id}>
              <td><button className="link" onClick={() => openGuest(g.id)}>{g.name}</button></td>
              <td className="wide-only">{g.phone ?? g.email}</td><td className="num">{g.stays}</td>
              <td className="wide-only">{g.next_arrival && day(g.next_arrival)}</td><td className="wide-only">{g.last_departure && day(g.last_departure)}</td>
              <td className="num">{money(g.spent)}</td></tr>)}</tbody>
          </table>
        );
      }}</Load>
    </>
  );
}

export function GuestPanel({ id, onClose }: { id: number; onClose: () => void }) {
  const { t } = useUi();
  const from = useData<GuestDetail>(`/guests/${id}`);
  return (
    <Panel title={from.last?.guest.name || t('Guest card')} onClose={onClose}>
      <Load from={from}>{(d) => d.guest.erased ? <p>{t('Deleted guest')}</p> : <Card d={d} onClose={onClose} />}</Load>
    </Panel>
  );
}

const EVENT: Record<string, string> = {
  booked: 'Booking made', moved: 'Booking changed, before: {x}', cancelled: 'Booking cancelled', checked_in: 'Checked in', checked_out: 'Checked out',
  payment: 'Paid {x}', refund: 'Refunded {x}', enquiry: 'Asked: {x}', quoted: 'Offer sent: {x}', lost: 'Enquiry closed', note: '{x}',
};
const LANGUAGE = { en: 'English', pl: 'Polish', es: 'Spanish' };

function Card({ d, onClose }: { d: GuestDetail; onClose: () => void }) {
  const { t, range, money, moment, say, openBooking } = useUi();
  const { guest: g } = d;
  const act = useAction();
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'' | 'edit' | 'erase'>('');
  const [form, setForm] = useState<GuestForm>({ name: g.name, email: g.email ?? '', phone: g.phone ?? '', language: g.language });
  const save = (e: FormEvent) => { e.preventDefault(); act.run(async () => { await change('POST', `/guests/${g.id}`, form); setMode(''); say(t('Saved.')); }); };
  const add = (e: FormEvent) => { e.preventDefault(); act.run(async () => { await change('POST', `/guests/${g.id}/notes`, { text: note }); setNote(''); }); };
  const erase = () => act.run(async () => { await change('POST', `/guests/${g.id}/erase`); onClose(); say(t('Personal data deleted.')); });
  return <>
    {mode === 'edit' ? <form onSubmit={save}><GuestFields value={form} onChange={setForm} />
      <div className="row"><button className="main" disabled={act.busy}>{t('Save')}</button><button type="button" className="quiet" onClick={() => setMode('')}>{t('Keep it')}</button></div></form>
      : <p>{[g.phone, g.email].filter(Boolean).join(', ')}<br />{t('Writes in')} {t(LANGUAGE[g.language])}. <button className="link" onClick={() => setMode('edit')}>{t('Edit')}</button></p>}

    <section><h3>{t('Bookings')}</h3>
      {d.bookings.length ? <ul className="list">{d.bookings.map((b) => (
        <li key={b.id}><div><strong>{b.apartment}</strong><span>{range(b.arrival, b.departure)}, {t(STATUS[b.status])}</span></div><button onClick={() => openBooking(b.id)}>{ref(b.id)}</button></li>))}</ul>
        : <p className="none">{t('No bookings yet.')}</p>}
    </section>

    <section><h3>{t('Notes and history')}</h3>
      <form className="row end" onSubmit={add}>
        <input required maxLength={1000} aria-label={t('New note')} placeholder={t('New note')} value={note} onChange={(e) => setNote(e.target.value)} /><button disabled={act.busy || !note.trim()}>{t('Add')}</button></form>
      <ol className="history">{d.activity.map((a) => (
        <li key={a.id} className={a.kind === 'note' ? 'note' : ''}><time dateTime={a.at}>{moment(a.at)}</time>
          <span>{t(EVENT[a.kind], { x: a.kind === 'payment' || a.kind === 'refund' ? money(Number(a.text)) : a.text })}{a.booking_id && ` (${ref(a.booking_id)})`}</span></li>))}</ol>
    </section>

    <Problem error={act.error} />
    {mode === 'erase' ? <section><h3>{t('Delete personal data?')}</h3>
      <p>{t('Name, contact, notes and messages are removed for good. Bookings stay in the accounts without a name.')}</p>
      <div className="row"><button className="danger" disabled={act.busy} onClick={erase}>{t('Yes, delete')}</button><button className="quiet" onClick={() => setMode('')}>{t('Keep it')}</button></div></section>
      : <div className="row foot"><button onClick={() => saveFile(`guest-${g.id}.json`, 'application/json', JSON.stringify(d, null, 2))}>{t('Download their data')}</button>
        <button className="danger" onClick={() => setMode('erase')}>{t('Delete personal data')}</button></div>}
  </>;
}
