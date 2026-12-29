import { type FormEvent, useRef, useState } from 'react';
import { daysBetween } from '../core/dates';
import { DAMAGE_DEPOSIT, EXTRAS, type ExtraCode } from '../core/pricing';
import type { BookingDetail, BookingView } from '../core/types';
import { ApiError, change, useAction, useData } from './client';
import { parseEuro, plainEuro, ref } from './format';
import { type Stay, StayPicker } from './StayPicker';
import { Field, Load, Panel, Problem, useUi } from './ui';

export const STATUS = { confirmed: 'Confirmed', checked_in: 'In the apartment', checked_out: 'Finished', cancelled: 'Cancelled' } as const;
const METHOD: Record<string, string> = { transfer: 'Bank transfer', card: 'Card', cash: 'Cash', portal: 'Through the portal' };

export function BookingPanel({ id, onClose }: { id: number; onClose: () => void }) {
  const from = useData<BookingDetail>(`/bookings/${id}`);
  const { t, range, say } = useUi();
  const act = useAction();
  const b = from.last?.booking;
  if (b?.kind === 'block') {
    const open = () => act.run(async () => { onClose(); await change('DELETE', `/blocks/${id}`); say(t('The dates are open again.')); });
    return (
      <Panel title={b.apartment} onClose={onClose}>
        <p className="lead">{b.reason === 'owner' ? t('Owner stays') : t('Repair')}, {range(b.arrival, b.departure)}</p>
        <Problem error={act.error} />
        <button className="main full" disabled={act.busy} onClick={open}>{t('Open these dates')}</button>
      </Panel>
    );
  }
  return <Panel title={b ? b.guest || t('Deleted guest') : ref(id)} onClose={onClose}><Load from={from}>{(d) => <Detail d={d} />}</Load></Panel>;
}

function Detail({ d }: { d: BookingDetail }) {
  const { t, range, money, say, openGuest } = useUi();
  const { booking: b } = d;
  const act = useAction();
  const [mode, setMode] = useState<'' | 'move' | 'cancel'>('');
  const checkIn = () => act.run(async () => { await change('POST', `/bookings/${b.id}/check-in`); say(t('Checked in. Take {sum} damage deposit.', { sum: money(DAMAGE_DEPOSIT) })); });
  const cancel = () => act.run(async () => { await change('POST', `/bookings/${b.id}/cancel`); say(t('Booking cancelled.')); });
  const facts = [ref(b.id), t(STATUS[b.status]), t('{n} nights', { n: daysBetween(b.arrival, b.departure) }), t('{n} guests', { n: b.guests }), b.channel === 'direct' ? t('Direct') : b.channel];
  const suggested = b.overdue > 0 ? b.overdue : b.paid < b.deposit ? b.deposit - b.paid : b.outstanding;

  return <>
    <p className="lead">{b.apartment}, {range(b.arrival, b.departure)}</p>
    <p>{facts.join(', ')}</p>
    {b.guest && <p>{b.phone} <button className="link" onClick={() => openGuest(b.guest_id!)}>{t('Guest card')}</button></p>}

    {b.status === 'confirmed' && <button className="main full" disabled={act.busy} onClick={checkIn}>{t('Check in')}</button>}
    <Problem error={act.error} />
    {b.status === 'checked_in' && <CheckOut b={b} />}

    <Bill d={d} />
    {b.outstanding > 0 && <Pay key={`p${d.payments.length}-${b.total}`} b={b} kind="payment" suggested={suggested} />}
    {d.refundable > 0 && <><p>{t('The 30% deposit stays with the company. {sum} goes back to the guest.', { sum: money(d.refundable) })}</p>
      <Pay key={`r${d.payments.length}`} b={b} kind="refund" suggested={d.refundable} /></>}

    {b.damage_status === 'returned' && <p>{t('Damage deposit returned in full.')}</p>}
    {b.damage_status === 'part_kept' && <p>{t('{sum} of the damage deposit was kept.', { sum: money(b.damage_kept) })} {b.damage_note}</p>}
    {d.cleaning && <CleaningForm key={`${d.cleaning.cleaner}${d.cleaning.done}`} d={d} />}

    {b.status === 'confirmed' && mode === '' && <div className="row foot">
      <button onClick={() => setMode('move')}>{t('Change dates or apartment')}</button><button className="danger" onClick={() => setMode('cancel')}>{t('Cancel booking')}</button></div>}
    {b.status === 'confirmed' && mode === 'move' && <Move b={b} done={() => setMode('')} />}
    {b.status === 'confirmed' && mode === 'cancel' && <section>
      <h3>{t('Cancel this booking?')}</h3><p>{t('The dates open for others. This cannot be undone.')}</p>
      <div className="row"><button className="danger" disabled={act.busy} onClick={cancel}>{t('Yes, cancel it')}</button><button className="quiet" onClick={() => setMode('')}>{t('Keep it')}</button></div>
    </section>}
  </>;
}

function Bill({ d }: { d: BookingDetail }) {
  const { t, money, day } = useUi();
  const { booking: b } = d;
  const act = useAction();
  const open = b.status === 'confirmed' || b.status === 'checked_in';
  const setExtra = (code: ExtraCode, qty: number) => act.run(() => change('POST', `/bookings/${b.id}/extras`, { code, qty }));
  return (
    <section><h3>{t('Bill')}</h3>
      <table className="bill"><tbody>
        <tr><th>{t('Rent')}</th><td>{money(b.rent)}</td></tr>
        <tr><th>{t('Cleaning')}</th><td>{money(b.cleaning)}</td></tr>
        {d.extras.map((x) => <tr key={x.code}><th>{t(EXTRAS[x.code].name)}{x.qty > 1 && ` × ${x.qty}`} {open && b.outstanding >= x.unit_price && <button className="link" disabled={act.busy} onClick={() => setExtra(x.code, x.qty - 1)}>{t('Remove one')}</button>}</th><td>{money(x.qty * x.unit_price)}</td></tr>)}
        <tr className="sum"><th>{t('Total')}</th><td>{money(b.total)}</td></tr>
        {d.payments.map((p) => <tr key={p.id} className="soft"><th>{p.kind === 'refund' ? t('Refund') : t('Paid')} {day(p.paid_on)}, {t(METHOD[p.method])}</th><td>{p.kind === 'refund' ? '+' : '−'}{money(p.amount)}</td></tr>)}
        {b.status !== 'cancelled' && <tr className={b.overdue > 0 ? 'sum late' : 'sum'}><th>{b.outstanding > 0 ? t('Left to pay') : t('Paid in full')}</th><td>{money(b.outstanding)}</td></tr>}
      </tbody></table>
      {b.overdue > 0 && <p className="late">{t('{sum} should have been paid by now.', { sum: money(b.overdue) })}</p>}
      {b.outstanding > 0 && b.overdue === 0 && <p className="none">{b.paid < b.deposit ? t('First {sum} due {day}.', { sum: money(b.deposit), day: day(b.deposit_due) }) : t('The rest is due {day}.', { day: day(b.balance_due) })}</p>}
      {open && <div className="chips" role="group" aria-label={t('Add to the bill')}><span className="none">{t('Add to the bill')}</span>
        {(Object.keys(EXTRAS) as ExtraCode[]).map((c) => (
          <button key={c} disabled={act.busy} onClick={() => setExtra(c, (d.extras.find((x) => x.code === c)?.qty ?? 0) + 1)}>{t(EXTRAS[c].name)}, {money(EXTRAS[c].price)}</button>))}</div>}
      <Problem error={act.error} />
    </section>
  );
}

function Pay({ b, kind, suggested }: { b: BookingView; kind: 'payment' | 'refund'; suggested: number }) {
  const { t, say, money } = useUi();
  const act = useAction();
  const key = useRef(crypto.randomUUID()); // one key per form: a repeated send is recorded once
  const [amount, setAmount] = useState(plainEuro(suggested));
  const [method, setMethod] = useState(b.channel === 'direct' ? 'transfer' : 'portal');
  const save = (e: FormEvent) => {
    e.preventDefault();
    act.run(async () => {
      const cents = parseEuro(amount);
      if (!cents) throw new ApiError('Enter an amount above zero.');
      await change('POST', `/bookings/${b.id}/payments`, { key: key.current, kind, method, amount: cents });
      say(t('{sum} recorded.', { sum: money(cents) }));
    });
  };
  return (
    <form onSubmit={save}><div className="row end">
      <Field label={kind === 'refund' ? t('Refund, €') : t('Payment, €')}><input inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <Field label={t('How')}><select value={method} onChange={(e) => setMethod(e.target.value)}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></Field>
      <button disabled={act.busy}>{kind === 'refund' ? t('Record refund') : t('Record payment')}</button>
    </div><Problem error={act.error} /></form>
  );
}

function CheckOut({ b }: { b: BookingView }) {
  const { t, money, say } = useUi();
  const act = useAction();
  const [damage, setDamage] = useState(false);
  const [kept, setKept] = useState('');
  const [note, setNote] = useState('');
  const save = (e: FormEvent) => {
    e.preventDefault();
    act.run(async () => {
      const cents = damage ? parseEuro(kept) : 0;
      if (cents === null) throw new ApiError('Enter an amount above zero.');
      await change('POST', `/bookings/${b.id}/check-out`, { kept: cents, note: damage ? note : '' });
      say(t('Checked out. Give back {sum}.', { sum: money(DAMAGE_DEPOSIT - cents) }));
    });
  };
  return (
    <form onSubmit={save} className="boxed">
      <label className="check"><input type="checkbox" checked={damage} onChange={(e) => setDamage(e.target.checked)} />{t('Something is damaged or missing')}</label>
      {damage && <div className="fields two">
        <Field label={t('Keep from the {sum} deposit, €', { sum: money(DAMAGE_DEPOSIT) })}><input inputMode="decimal" required value={kept} onChange={(e) => setKept(e.target.value)} /></Field>
        <Field label={t('What happened')}><input required maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>}
      <Problem error={act.error} />
      <button className="main full" disabled={act.busy}>{t('Check out')}</button>
    </form>
  );
}

function CleaningForm({ d }: { d: BookingDetail }) {
  const { t, day, say } = useUi();
  const act = useAction();
  const c = d.cleaning!;
  const [cleaner, setCleaner] = useState(c.cleaner ?? '');
  const send = (done: boolean) => act.run(async () => {
    await change('POST', `/cleanings/${c.id}`, { done, cleaner });
    say(done ? t('{apartment} is clean.', { apartment: c.apartment }) : t('Saved.'));
  });
  return (
    <section><h3>{t('Cleaning after the stay')}</h3>
      {c.done ? <p>{t('Done')}{c.cleaner && `, ${c.cleaner}`}</p> : <form className="row end" onSubmit={(e) => { e.preventDefault(); send(false); }}>
        <Field label={day(c.date)}><input maxLength={60} placeholder={t('Who cleans')} value={cleaner} onChange={(e) => setCleaner(e.target.value)} /></Field>
        <button disabled={act.busy}>{t('Save')}</button>
        {d.booking.status === 'checked_out' && <button type="button" className="main" disabled={act.busy} onClick={() => send(true)}>{t('Mark as clean')}</button>}
      </form>}
      <Problem error={act.error} />
    </section>
  );
}

function Move({ b, done }: { b: BookingView; done: () => void }) {
  const { t, say } = useUi();
  const act = useAction();
  const [stay, setStay] = useState<Stay>({ arrival: b.arrival, departure: b.departure, guests: b.guests, apartmentId: b.apartment_id });
  const save = (e: FormEvent) => {
    e.preventDefault();
    act.run(async () => { await change('POST', `/bookings/${b.id}/move`, stay); say(t('Booking changed.')); done(); });
  };
  return (
    <form onSubmit={save}>
      <h3>{t('Change dates or apartment')}</h3><p className="none">{t('The stay gets a new price at current rates.')}</p>
      <StayPicker value={stay} onChange={setStay} except={b.id} />
      <Problem error={act.error} />
      <div className="row"><button className="main" disabled={act.busy || !stay.apartmentId}>{t('Save the change')}</button><button type="button" className="quiet" onClick={done}>{t('Keep it')}</button></div>
    </form>
  );
}
