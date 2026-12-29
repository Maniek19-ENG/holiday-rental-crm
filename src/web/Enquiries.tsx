import { type FormEvent, useState } from 'react';
import type { Enquiry } from '../core/types';
import { change, useAction, useData } from './client';
import { emptyGuest, GuestFields } from './GuestFields';
import { type Stay, StayPicker } from './StayPicker';
import { Field, Load, Panel, Problem, useUi } from './ui';

const COLUMNS = [['new', 'New'], ['quoted', 'Offer sent'], ['booked', 'Booked'], ['lost', 'Lost']] as const;
const LOST: Record<string, string> = { price: 'Too expensive', dates: 'Dates not free', no_reply: 'No reply', other: 'Other reason' };
const SOURCE: Record<string, string> = { website: 'Website', whatsapp: 'WhatsApp', phone: 'Phone', email: 'Email' };

export function Enquiries() {
  const { t, range, moment } = useUi();
  const from = useData<Enquiry[]>('/enquiries');
  const [open, setOpen] = useState<number | 'new' | null>(null);
  return (
    <>
      <header className="page-head"><h1>{t('Enquiries')}</h1><button className="main" onClick={() => setOpen('new')}>{t('Add enquiry')}</button></header>
      <Load from={from}>{(all) => {
        const selected = all.find((e) => e.id === open);
        return <>
          <div className="board">{COLUMNS.map(([status, title]) => {
            const list = all.filter((e) => e.status === status);
            return (
              <section key={status}><h2>{t(title)} <span>{list.length}</span></h2>
                {list.length ? <ul>{list.map((e) => (
                  <li key={e.id}><button className="card" onClick={() => setOpen(e.id)}>
                    <strong>{e.guest || t('Deleted guest')}</strong>
                    <span>{range(e.arrival, e.departure)}</span>
                    <span>{t('{n} guests', { n: e.guests })}{e.apartment && `, ${e.apartment}`}</span>
                    <small>{status === 'lost' && e.lost_reason ? t(LOST[e.lost_reason]) : `${t(SOURCE[e.source])}, ${moment(e.created_at)}`}</small>
                  </button></li>))}</ul> : <p className="none">{t('Empty')}</p>}
              </section>
            );
          })}</div>
          {selected && <EnquiryPanel key={selected.id} e={selected} onClose={() => setOpen(null)} />}
        </>;
      }}</Load>
      {open === 'new' && <NewEnquiry onClose={() => setOpen(null)} />}
    </>
  );
}

function EnquiryPanel({ e, onClose }: { e: Enquiry; onClose: () => void }) {
  const { t, range, money, say, openBooking, openGuest } = useUi();
  const act = useAction();
  const [stay, setStay] = useState<Stay>({ arrival: e.arrival, departure: e.departure, guests: e.guests, apartmentId: e.apartment_id });
  const [choosing, setChoosing] = useState(e.status === 'new');
  const [lost, setLost] = useState('');
  const isOpen = e.status === 'new' || e.status === 'quoted';

  const copy = () => act.run(async () => {
    try { await navigator.clipboard.writeText(e.reply!); say(t('Copied. Paste it into WhatsApp or email.')); }
    catch { say(t('Select the text and copy it by hand.')); }
  });
  const quote = (ev: FormEvent) => {
    ev.preventDefault();
    act.run(async () => { await change('POST', `/enquiries/${e.id}/quote`, { apartmentId: stay.apartmentId }); setChoosing(false); });
  };
  const book = () => act.run(async () => {
    const { id } = await change<{ id: number }>('POST', `/enquiries/${e.id}/book`);
    onClose(); openBooking(id); say(t('Booked at the offered price.'));
  });
  const lose = (ev: FormEvent) => {
    ev.preventDefault();
    act.run(async () => { await change('POST', `/enquiries/${e.id}/lost`, { reason: lost }); onClose(); });
  };

  return (
    <Panel title={e.guest || t('Deleted guest')} onClose={onClose}>
      <p className="lead">{range(e.arrival, e.departure)}, {t('{n} guests', { n: e.guests })}</p>
      {e.message && <blockquote>{e.message}</blockquote>}
      {(e.phone || e.email) && <p>{[e.phone, e.email].filter(Boolean).join(', ')} <button className="link" onClick={() => { onClose(); openGuest(e.guest_id); }}>{t('Guest card')}</button></p>}

      {e.status === 'quoted' && !choosing && <section>
        <h3>{e.apartment}, {money(e.quote_rent! + e.quote_cleaning!)}</h3>
        <textarea readOnly rows={11} value={e.reply!} aria-label={t('Reply to the guest')} lang={e.language} />
        <div className="row"><button onClick={copy}>{t('Copy the reply')}</button><button className="quiet" onClick={() => setChoosing(true)}>{t('Offer another apartment')}</button></div>
        <button className="main full" disabled={act.busy} onClick={book}>{t('Guest accepted, make the booking')}</button>
      </section>}

      {isOpen && choosing && <form onSubmit={quote}>
        <StayPicker value={stay} onChange={setStay} fixed />
        <button className="main full" disabled={act.busy || !stay.apartmentId}>{t('Prepare the offer')}</button>
      </form>}

      <Problem error={act.error} />
      {isOpen && <form className="row end foot" onSubmit={lose}>
        <Field label={t('Not happening?')}><select required value={lost} onChange={(ev) => setLost(ev.target.value)}>
          <option value="">{t('Choose a reason')}</option>{Object.entries(LOST).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></Field>
        <button disabled={act.busy || !lost}>{t('Mark as lost')}</button>
      </form>}
      {e.status === 'booked' && <button className="main full" onClick={() => { onClose(); openBooking(e.booking_id!); }}>{t('Open the booking')}</button>}
      {e.status === 'lost' && e.lost_reason && <p>{t('Lost')}: {t(LOST[e.lost_reason])}</p>}
    </Panel>
  );
}

function NewEnquiry({ onClose }: { onClose: () => void }) {
  const { t, say } = useUi();
  const act = useAction();
  const [guest, setGuest] = useState(emptyGuest);
  const [f, set] = useState({ arrival: '', departure: '', guests: 2, source: 'phone', message: '' });
  const save = (ev: FormEvent) => {
    ev.preventDefault();
    act.run(async () => { await change('POST', '/enquiries', { ...f, guest }); onClose(); say(t('Enquiry saved.')); });
  };
  return (
    <Panel title={t('Add enquiry')} onClose={onClose}><form onSubmit={save}>
      <GuestFields value={guest} onChange={setGuest} />
      <div className="fields three">
        <Field label={t('Arrival')}><input type="date" required value={f.arrival} onChange={(e) => set({ ...f, arrival: e.target.value })} /></Field>
        <Field label={t('Departure')}><input type="date" required min={f.arrival} value={f.departure} onChange={(e) => set({ ...f, departure: e.target.value })} /></Field>
        <Field label={t('Guests')}><input type="number" inputMode="numeric" required min={1} max={20} value={f.guests || ''} onChange={(e) => set({ ...f, guests: Math.trunc(Number(e.target.value)) })} /></Field>
      </div>
      <Field label={t('Came by')}><select value={f.source} onChange={(e) => set({ ...f, source: e.target.value })}>{Object.entries(SOURCE).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}</select></Field>
      <Field label={t('What they asked')}><textarea rows={4} maxLength={2000} value={f.message} onChange={(e) => set({ ...f, message: e.target.value })} /></Field>
      <Problem error={act.error} />
      <button className="main full" disabled={act.busy}>{t('Save enquiry')}</button>
    </form></Panel>
  );
}
