import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from '../src/core/api';
import { addDays, isDate, officeDay } from '../src/core/dates';
import type { Db } from '../src/core/db';
import { pct, price, schedule } from '../src/core/pricing';
import { SCHEMA } from '../src/core/schema';
import { seed } from '../src/core/seed';
import type { BookingDetail, Enquiry, GuestDetail, GuestRow, Option, Statement, Today } from '../src/core/types';
import { nodeDb } from './helpers';

let db: Db, now: Date;
const anna = { name: 'Anna Żółć', email: 'Anna@Example.com', phone: '+44 7700 900111', language: 'pl' };
const call = (m: string, p: string, b?: unknown) => handle(db, m, p, b, { clock: () => now, demo: true });
const get = <T,>(p: string) => { const r = call('GET', p); expect(r.status).toBe(200); return r.body as T; };
const post = (p: string, b: unknown = {}) => call('POST', p, b);
const made = (r: ReturnType<typeof post>) => { expect(r).toMatchObject({ status: 200 }); return (r.body as { id: number }).id; };
const error = (r: ReturnType<typeof post>) => (r.body as { error: string }).error;
const stay = (arrival: string, departure: string, over = {}) => ({ apartmentId: 1, arrival, departure, guests: 2, channel: 'direct', guest: anna, ...over });
const detail = (id: number) => get<BookingDetail>(`/bookings/${id}`);
let n = 0;
const pay = (id: number, amount: number, over = {}) => post(`/bookings/${id}/payments`, { key: `k${n++}`, kind: 'payment', method: 'card', amount, ...over });
const goto = (day: string) => { now = new Date(`${day}T10:00:00Z`); };

beforeEach(() => {
  db = nodeDb(); db.script(SCHEMA); goto('2027-03-01');
  db.run("INSERT INTO owners VALUES (1,'Owner','o@example.com',20)");
  db.run("INSERT INTO apartments VALUES (1,'One','Area',2,4,1,3,5000,7000,10000,6000),(2,'Two','Area',1,2,1,3,4000,6000,9000,5000)");
});

describe('dates', () => {
  it('rejects days that do not exist', () => {
    expect([isDate('2027-02-29'), isDate('2028-02-29'), isDate('2027-2-1'), isDate(null)]).toEqual([false, true, false, false]);
  });
  it('counts across month ends and clock changes', () => expect([addDays('2027-03-27', 2), addDays('2027-12-31', 1)]).toEqual(['2027-03-29', '2028-01-01']));
  it('uses the day in Madrid, not in UTC', () => expect(officeDay(new Date('2027-06-30T22:30:00Z'))).toBe('2027-07-01'));
});

describe('price', () => {
  const r = { rate_low: 5000, rate_mid: 7000, rate_high: 10000, cleaning_fee: 6000 };
  it('prices each night by its own season', () => expect(price(r, '2027-06-29', '2027-07-02')).toMatchObject({ nights: 3, rent: 24000, total: 30000, discount: 0 }));
  it('gives 5% from 7 nights and 20% from 28, not on cleaning', () => {
    expect(price(r, '2027-01-01', '2027-01-08')).toMatchObject({ rent: 33250, cleaning: 6000 });
    expect(price(r, '2027-01-01', '2027-01-29').rent).toBe(112000);
  });
  it('asks for 30% after three days and everything 30 days before arrival', () => {
    const due = (today: string, paid = 0) => schedule(100000, paid, '2027-01-01', '2027-06-01', today).overdue;
    expect([due('2027-01-03'), due('2027-01-04'), due('2027-01-04', 30000), due('2027-05-01', 30000), due('2027-05-02', 30000)]).toEqual([0, 30000, 0, 0, 70000]);
  });
  it('asks for everything at once when the stay is close', () => expect(schedule(50000, 0, '2027-05-20', '2027-06-01', '2027-05-20').overdue).toBe(50000));
  it('rounds percentages to whole cents', () => expect(pct(12345, 15)).toBe(1852));
});

describe('double bookings', () => {
  beforeEach(() => { made(post('/bookings', stay('2027-05-10', '2027-05-17'))); });
  it.each([['2027-05-08', '2027-05-11'], ['2027-05-12', '2027-05-15'], ['2027-05-16', '2027-05-20'], ['2027-05-01', '2027-05-30']])('refuses %s to %s', (a, b) => {
    const r = post('/bookings', stay(a, b));
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ error: '{apartment} is already taken from {from} to {to}.', params: { apartment: 'One', from: '2027-05-10', to: '2027-05-17' } });
  });
  it('allows leaving and arriving on the same day', () => {
    made(post('/bookings', stay('2027-05-17', '2027-05-20')));
    made(post('/bookings', stay('2027-05-06', '2027-05-10')));
  });
  it('is also refused by the database itself', () => {
    expect(() => db.run("INSERT INTO bookings (kind,apartment_id,arrival,departure,status,created_at) VALUES ('stay',1,'2027-05-12','2027-05-13','confirmed','x')")).toThrow(/overlap/);
  });
  it('covers owner blocks in both directions', () => {
    expect(post('/blocks', { apartmentId: 1, arrival: '2027-05-16', departure: '2027-05-19', reason: 'owner' }).status).toBe(409);
    const id = made(post('/blocks', { apartmentId: 1, arrival: '2027-06-01', departure: '2027-06-08', reason: 'repair' }));
    expect(post('/bookings', stay('2027-06-02', '2027-06-06')).status).toBe(409);
    expect(call('DELETE', `/blocks/${id}`).status).toBe(200);
    made(post('/bookings', stay('2027-06-02', '2027-06-06')));
  });
  it('leaves nothing behind when refused', () => {
    const before = get<GuestRow[]>('/guests').length;
    post('/bookings', stay('2027-05-12', '2027-05-15', { guest: { ...anna, email: 'new@example.com' } }));
    expect(get<GuestRow[]>('/guests').length).toBe(before);
  });
  it('shows why an apartment is not available', () => {
    const o = get<Option[]>('/availability?arrival=2027-05-12&departure=2027-05-16&guests=3');
    expect(o.map((x) => [x.apartment.id, x.why])).toEqual([[2, 'small'], [1, 'taken']]);
  });
});

describe('booking life', () => {
  it('works out the price on the server and ignores one sent by the browser', () => {
    const id = made(post('/bookings', stay('2027-05-10', '2027-05-14', { rent: 1, total: 1 })));
    expect(detail(id).booking).toMatchObject({ rent: 28000, cleaning: 6000, total: 34000, deposit: 10200, outstanding: 34000 });
  });
  it('records a payment once when the form is sent twice, and never above the balance', () => {
    const id = made(post('/bookings', stay('2027-05-10', '2027-05-14')));
    expect(pay(id, 10200, { key: 'same' }).status).toBe(200);
    expect(pay(id, 10200, { key: 'same' }).status).toBe(200);
    expect(detail(id).booking.paid).toBe(10200);
    expect(error(pay(id, 23801))).toBe('That is more than the guest still owes.');
  });
  it('hands over keys only on the day, when paid and clean', () => {
    const first = made(post('/bookings', stay('2027-03-01', '2027-03-04'))); pay(first, detail(first).booking.total);
    const second = made(post('/bookings', stay('2027-03-04', '2027-03-08')));
    expect(post(`/bookings/${first}/check-in`).status).toBe(200);
    expect(error(post(`/bookings/${second}/check-in`))).toBe('Check-in opens on the day of arrival.');
    goto('2027-03-04');
    const task = detail(first).cleaning!.id;
    expect(error(post(`/cleanings/${task}`, { done: true }))).toBe('Check the guest out first.');
    expect(post(`/bookings/${first}/check-out`, { kept: 0 }).status).toBe(200);
    expect(error(post(`/bookings/${second}/check-in`))).toBe('Take the open balance before handing over the keys.');
    pay(second, detail(second).booking.total);
    expect(error(post(`/bookings/${second}/check-in`))).toBe('{apartment} has not been cleaned yet.');
    post(`/cleanings/${task}`, { done: true, cleaner: 'Dolores' });
    expect(post(`/bookings/${second}/check-in`).status).toBe(200);
    expect(detail(second).booking).toMatchObject({ status: 'checked_in', damage_status: 'held' });
  });
  it('keeps part of the damage deposit only with a reason', () => {
    const id = made(post('/bookings', stay('2027-03-01', '2027-03-04'))); pay(id, detail(id).booking.total); post(`/bookings/${id}/check-in`);
    expect(error(post(`/bookings/${id}/check-out`, { kept: 5000 }))).toBe('Write down what was damaged.');
    expect(post(`/bookings/${id}/check-out`, { kept: 20001, note: 'x' }).status).toBe(400);
    expect(post(`/bookings/${id}/check-out`, { kept: 5000, note: 'Broken blind' }).status).toBe(200);
    expect(detail(id).booking).toMatchObject({ damage_status: 'part_kept', damage_kept: 5000 });
  });
  it('moves a stay, prices it again and takes the cleaning along', () => {
    const id = made(post('/bookings', stay('2027-05-10', '2027-05-14')));
    expect(post(`/bookings/${id}/move`, { apartmentId: 2, arrival: '2027-05-11', departure: '2027-05-16', guests: 2 }).status).toBe(200);
    const d = detail(id);
    expect(d.booking).toMatchObject({ apartment: 'Two', rent: 30000, cleaning: 5000 });
    expect(d.cleaning).toMatchObject({ apartment_id: 2, date: '2027-05-16' });
    made(post('/bookings', stay('2027-05-10', '2027-05-14')));
  });
  it('refunds after a cancellation what is above the 30% deposit, and frees the dates', () => {
    const id = made(post('/bookings', stay('2027-05-10', '2027-05-14'))); pay(id, 34000);
    expect(post(`/bookings/${id}/cancel`).status).toBe(200);
    expect(detail(id)).toMatchObject({ refundable: 23800, cleaning: null, booking: { outstanding: 0 } });
    expect(pay(id, 23801, { kind: 'refund' }).status).toBe(409);
    expect(pay(id, 23800, { kind: 'refund' }).status).toBe(200);
    expect(detail(id).refundable).toBe(0);
    made(post('/bookings', stay('2027-05-10', '2027-05-14')));
  });
  it('adds extras to the bill and will not remove one that is paid', () => {
    const id = made(post('/bookings', stay('2027-05-10', '2027-05-14')));
    post(`/bookings/${id}/extras`, { code: 'transfer', qty: 2 });
    expect(detail(id).booking.total).toBe(47000);
    pay(id, 47000);
    expect(post(`/bookings/${id}/extras`, { code: 'transfer', qty: 0 }).status).toBe(409);
    expect(detail(id).extras).toHaveLength(1);
  });
});

describe('enquiries', () => {
  const ask = () => made(post('/enquiries', { arrival: '2027-05-10', departure: '2027-05-14', guests: 2, message: 'Hi', source: 'website', guest: anna }));
  it('keeps the quoted price after the rates go up', () => {
    const id = ask();
    expect(post(`/enquiries/${id}/quote`, { apartmentId: 1 }).status).toBe(200);
    expect(get<Enquiry[]>('/enquiries')[0].reply).toMatch(/^Dzień dobry Anna,[\s\S]*340,00[\s\S]*102,00/);
    post('/apartments/1', { rate_low: 9000, rate_mid: 9000, rate_high: 9000, cleaning_fee: 9000, min_nights: 3 });
    expect(detail(made(post(`/enquiries/${id}/book`))).booking.total).toBe(34000);
    expect(error(post(`/enquiries/${id}/book`))).toBe('This enquiry is already closed.');
  });
  it('will not book a quote when someone else took the dates', () => {
    const id = ask(); post(`/enquiries/${id}/quote`, { apartmentId: 1 });
    made(post('/bookings', stay('2027-05-12', '2027-05-16', { guest: { ...anna, email: 'b@example.com' } })));
    expect(post(`/enquiries/${id}/book`).status).toBe(409);
    expect(get<Enquiry[]>('/enquiries')[0].status).toBe('quoted');
  });
});

describe('guests', () => {
  it('recognises a returning guest by email, in any letter case', () => {
    made(post('/bookings', stay('2027-05-10', '2027-05-14')));
    made(post('/bookings', stay('2027-06-10', '2027-06-14', { guest: { ...anna, email: 'anna@example.COM' } })));
    expect(get<GuestRow[]>('/guests')).toMatchObject([{ name: 'Anna Żółć', stays: 2 }]);
  });
  it('erases the person but keeps the amounts', () => {
    const id = made(post('/bookings', stay('2027-03-01', '2027-03-04'))), g = get<GuestRow[]>('/guests')[0].id;
    post(`/guests/${g}/notes`, { text: 'Allergic to cats' });
    expect(post(`/guests/${g}/erase`).status).toBe(409);
    pay(id, detail(id).booking.total); post(`/bookings/${id}/check-in`); post(`/bookings/${id}/check-out`, { kept: 0 });
    expect(post(`/guests/${g}/erase`).status).toBe(200);
    expect(get<GuestRow[]>('/guests')).toEqual([]);
    expect(JSON.stringify(get<GuestDetail>(`/guests/${g}`))).not.toMatch(/anna|cats|7700/i);
    expect(detail(id).booking.paid).toBeGreaterThan(0);
  });
});

describe('owner statement', () => {
  it('takes the portal fee first, then the commission, and adds up', () => {
    const id = made(post('/bookings', stay('2027-03-01', '2027-03-04', { channel: 'Airbnb' })));
    pay(id, detail(id).booking.total); post(`/bookings/${id}/check-in`); post(`/bookings/${id}/check-out`, { kept: 0 });
    const s = get<Statement[]>('/statements?month=2027-03')[0];
    expect(s.lines).toHaveLength(1);
    expect(s).toMatchObject({ rent: 15000, channel_fee: 2250, commission: 2550, payout: 10200 });
    expect(get<Statement[]>('/statements?month=2027-04')[0].lines).toEqual([]);
  });
});

describe('an empty office', () => {
  it('can add its first owner, apartment and booking', () => {
    db = nodeDb(); db.script(SCHEMA);
    const owner_id = made(post('/owners', { name: 'Marta', email: '', commission_pct: 15 }));
    const flat = { name: 'Uno', area: 'Alicante', bedrooms: 0, max_guests: 2, owner_id, rate_low: 5000, rate_mid: 6000, rate_high: 7000, cleaning_fee: 4000, min_nights: 2 };
    const apartmentId = made(post('/apartments', flat));
    expect(error(post('/apartments', flat))).toBe('There is already an apartment with this name.');
    expect(detail(made(post('/bookings', stay('2027-05-10', '2027-05-12', { apartmentId })))).booking).toMatchObject({ total: 16000, commission_pct: 15 });
  });
  it('cannot be wiped by the demo reset', () => expect(handle(db, 'POST', '/reset', {}).status).toBe(404));
});

describe('bad input', () => {
  it.each([
    ['/bookings', stay('2027-05-14', '2027-05-10')], ['/bookings', stay('2027-05-10', '2027-05-14', { guests: 1.5 })],
    ['/bookings', stay('2027-05-10', '2027-05-14', { guest: { ...anna, name: '  ' } })], ['/bookings', stay('2027-05-10', '2027-05-14', { guest: null })],
    ['/bookings', stay('2027-05-10', '2027-05-14', { channel: 'toString' })], ['/bookings', null], ['/bookings/1/payments', { key: 'a', kind: 'payment', method: 'card', amount: '5' }],
  ])('%s is refused', (p, b) => expect(post(p, b).status).toBe(400));
  it('answers 404 for things that are not there', () => {
    expect([call('GET', '/bookings/99').status, call('GET', '/bookings/abc').status, call('GET', '/nope').status, post('/bookings/99/cancel').status]).toEqual([404, 404, 404, 404]);
  });
  it('stores hostile text as text', () => {
    const name = `Robert'); DROP TABLE guests;--`;
    made(post('/bookings', stay('2027-05-10', '2027-05-14', { guest: { ...anna, name } })));
    expect(get<GuestRow[]>('/guests')[0].name).toBe(name);
  });
});

describe('demo data', () => {
  it('can be built on any day of the year and always has work for today', () => {
    for (let i = 0; i < 365; i += 5) {
      db = nodeDb(); now = new Date(Date.parse('2027-01-01T09:00:00Z') + i * 86_400_000);
      expect(post('/reset').status).toBe(200);
      const t = get<Today>('/today');
      expect([t.arrivals.length, t.departures.length, t.cleanings.length, t.enquiries.length >= 3, t.overdue.length > 0], t.today).toEqual([2, 2, 2, true, true]);
    }
  }, 60_000);
  it('never puts one guest in two apartments today', () => {
    seed(db, now);
    const names = get<Today>('/today').arrivals.concat(get<Today>('/today').departures as never).map((b) => b.guest);
    expect(new Set(names).size).toBe(names.length);
    const all = get<GuestRow[]>('/guests').map((g) => g.name);
    expect(new Set(all).size).toBe(all.length);
  });
  it('never contains two bookings on the same night', () => {
    seed(db, now);
    expect(db.all("SELECT 1 FROM bookings a JOIN bookings b ON a.id < b.id AND a.apartment_id = b.apartment_id AND a.arrival < b.departure AND b.arrival < a.departure WHERE a.status <> 'cancelled' AND b.status <> 'cancelled'")).toEqual([]);
  });
});
