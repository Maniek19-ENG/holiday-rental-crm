import { type FormEvent, useState } from 'react';
import { statementCsv } from '../core/csv';
import { officeDay } from '../core/dates';
import type { Apartment, Statement } from '../core/types';
import { ApiError, change, useAction, useData } from './client';
import { parseEuro, plainEuro, ref, saveFile } from './format';
import { Field, Load, Panel, Problem, useUi } from './ui';

export function Owners() {
  const { t, day } = useUi();
  const [month, setMonth] = useState(() => officeDay(new Date()).slice(0, 7));
  const [edit, setEdit] = useState<{ a?: Apartment; ownerId: number } | 'owner' | null>(null);
  const from = useData<Statement[]>(`/statements?month=${month}`);
  const step = (n: number) => { const d = new Date(month + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  return (
    <>
      <header className="page-head"><h1>{t('Owners')}</h1>
        <div className="row month"><button onClick={() => step(-1)}>{t('Earlier')}</button><strong aria-live="polite">{day(month + '-01', { month: 'long', year: 'numeric' })}</strong><button onClick={() => step(1)}>{t('Later')}</button></div></header>
      <p className="none">{t('Stays that ended in this month. The portal fee comes off the rent first, then our commission.')}</p>
      <Load from={from}>{(all) => <>{all.map((s) => <Owner key={s.owner.id} s={s} month={month} onApartment={(a) => setEdit({ a, ownerId: s.owner.id })} />)}
        <div className="owner">{!all.length && <p>{t('Add an owner first, then their apartments.')}</p>}<div className="row"><button onClick={() => setEdit('owner')}>{t('Add owner')}</button></div></div></>}</Load>
      {edit === 'owner' && <NewOwner onClose={() => setEdit(null)} />}
      {edit && edit !== 'owner' && <ApartmentPanel {...edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function Owner({ s, month, onApartment }: { s: Statement; month: string; onApartment: (a?: Apartment) => void }) {
  const { t, day, money, openBooking } = useUi();
  const short = (d: string) => day(d, { day: 'numeric', month: 'short' });
  return (
    <section className="owner">
      <header><div><h2>{s.owner.name}</h2><p>{t('Commission {n}%', { n: s.owner.commission_pct })}</p></div>
        <p className="pay"><span>{t('Owner receives')}</span><strong>{money(s.payout)}</strong></p></header>
      {s.lines.length ? <div className="scroll" tabIndex={0} role="region" aria-label={s.owner.name}><table className="table">
        <thead><tr><th>{t('Booking')}</th><th>{t('Apartment')}</th><th>{t('Stay')}</th><th className="num">{t('Rent')}</th><th className="num">{t('Portal fee')}</th><th className="num">{t('Commission')}</th><th className="num">{t('Owner receives')}</th></tr></thead>
        <tbody>{s.lines.map((l) => <tr key={l.booking_id}>
          <td><button className="link" onClick={() => openBooking(l.booking_id)}>{ref(l.booking_id)}</button></td><td>{l.apartment}</td><td>{short(l.arrival)} – {short(l.departure)}</td>
          <td className="num">{money(l.rent)}</td><td className="num">{money(l.channel_fee)}</td><td className="num">{money(l.commission)}</td><td className="num">{money(l.payout)}</td></tr>)}</tbody>
        <tfoot><tr><th colSpan={3}>{t('Total')}</th><td className="num">{money(s.rent)}</td><td className="num">{money(s.channel_fee)}</td><td className="num">{money(s.commission)}</td><td className="num">{money(s.payout)}</td></tr></tfoot>
      </table></div> : <p className="none">{t('No stays ended in this month.')}</p>}
      <div className="row">
        {s.lines.length > 0 && <button onClick={() => saveFile(`statement-${month}-owner-${s.owner.id}.csv`, 'text/csv', statementCsv(s))}>{t('Download CSV')}</button>}
        {s.apartments.map((a) => <button key={a.id} onClick={() => onApartment(a)}>{t('Rates: {name}', { name: a.name })}</button>)}
        <button className="quiet" onClick={() => onApartment()}>{t('Add apartment')}</button>
      </div>
    </section>
  );
}

const RATES = ['rate_low', 'rate_mid', 'rate_high', 'cleaning_fee'] as const;
const NEW = { rate_low: '', rate_mid: '', rate_high: '', cleaning_fee: '', min_nights: '3', name: '', area: '', bedrooms: '2', max_guests: '4' };

/** Edits the rates of an apartment, or adds a new one for the given owner. */
function ApartmentPanel({ a, ownerId, onClose }: { a?: Apartment; ownerId: number; onClose: () => void }) {
  const { t, say } = useUi();
  const act = useAction();
  const [f, set] = useState(a ? { ...NEW, rate_low: plainEuro(a.rate_low), rate_mid: plainEuro(a.rate_mid), rate_high: plainEuro(a.rate_high), cleaning_fee: plainEuro(a.cleaning_fee), min_nights: String(a.min_nights) } : NEW);
  const input = (k: keyof typeof NEW, label: string, numeric = true) => (
    <Field label={label}><input inputMode={numeric ? 'decimal' : 'text'} maxLength={60} required value={f[k]} onChange={(e) => set({ ...f, [k]: e.target.value })} /></Field>);
  const save = (e: FormEvent) => {
    e.preventDefault();
    act.run(async () => {
      const body: Record<string, number | string> = { min_nights: Number(f.min_nights) };
      for (const k of RATES) {
        const v = parseEuro(f[k]);
        if (v === null) throw new ApiError('Check this field: {field}.', { field: k });
        body[k] = v;
      }
      if (a) await change('POST', `/apartments/${a.id}`, body);
      else await change('POST', '/apartments', { ...body, owner_id: ownerId, name: f.name, area: f.area, bedrooms: Number(f.bedrooms), max_guests: Number(f.max_guests) });
      onClose(); say(a ? t('New rates apply to new bookings.') : t('Apartment saved.'));
    });
  };
  return (
    <Panel title={a ? a.name : t('Add apartment')} onClose={onClose}>
      {a && <p>{a.area}, {t('{n} bedrooms', { n: a.bedrooms })}, {t('Sleeps {n}', { n: a.max_guests })}</p>}
      <form onSubmit={save}>
        {!a && <div className="fields two">{input('name', t('Apartment name'), false)}{input('area', t('Town or area'), false)}{input('bedrooms', t('Bedrooms'))}{input('max_guests', t('Sleeps'))}</div>}
        {input('rate_low', t('Night, November to March, €'))}
        {input('rate_mid', t('Night, April to June, September, October, €'))}
        {input('rate_high', t('Night, July and August, €'))}
        <div className="fields two">{input('cleaning_fee', t('Cleaning, €'))}{input('min_nights', t('Shortest stay, nights'))}</div>
        {a && <p className="none">{t('Bookings and offers already made keep their price.')}</p>}
        <Problem error={act.error} />
        <button className="main full" disabled={act.busy}>{a ? t('Save rates') : t('Add apartment')}</button>
      </form>
    </Panel>
  );
}

function NewOwner({ onClose }: { onClose: () => void }) {
  const { t, say } = useUi();
  const act = useAction();
  const [f, set] = useState({ name: '', email: '', commission: '20' });
  const save = (e: FormEvent) => {
    e.preventDefault();
    act.run(async () => { await change('POST', '/owners', { name: f.name, email: f.email, commission_pct: Number(f.commission) }); onClose(); say(t('Owner saved.')); });
  };
  return (
    <Panel title={t('Add owner')} onClose={onClose}><form onSubmit={save}>
      <Field label={t('Full name')}><input required maxLength={80} value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} /></Field>
      <Field label={t('Email')}><input type="email" maxLength={120} value={f.email} onChange={(e) => set({ ...f, email: e.target.value })} /></Field>
      <Field label={t('Our commission, %')}><input inputMode="numeric" required value={f.commission} onChange={(e) => set({ ...f, commission: e.target.value })} /></Field>
      <Problem error={act.error} />
      <button className="main full" disabled={act.busy}>{t('Add owner')}</button>
    </form></Panel>
  );
}
