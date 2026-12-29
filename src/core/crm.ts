import { addDays, daysBetween, isDate, officeDay } from './dates';
import { type Db, RuleError, type Val } from './db';
import { quoteMessage } from './message';
import { CHANNELS, type Channel, DAMAGE_DEPOSIT, DEPOSIT_PCT, EXTRAS, type ExtraCode, pct, price, schedule } from './pricing';
import type * as T from './types';

export interface GuestInput { name: string; email?: string | null; phone?: string | null; language?: T.Lang }
export interface StayInput { apartmentId: number; arrival: string; departure: string; guests: number; channel: Channel }

const MAX_NIGHTS = 180;

export class Crm {
  constructor(private db: Db, private clock: () => Date = () => new Date()) {}

  get today() { return officeDay(this.clock()); }
  private get now() { return this.clock().toISOString(); }

  private one<R>(sql: string, ...p: Val[]): R {
    const row = this.db.all<R>(sql, ...p)[0];
    if (!row) throw new RuleError('This record no longer exists.', {}, 404);
    return row;
  }
  private insert(table: string, values: Record<string, Val>): number {
    const keys = Object.keys(values);
    return this.db.all<{ id: number }>(
      `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')}) RETURNING id`, ...Object.values(values))[0].id;
  }
  private log(kind: string, guestId: number | null, bookingId: number | null, text = '') {
    this.insert('activity', { guest_id: guestId, booking_id: bookingId, at: this.now, kind, text });
  }

  // ---- Bookings: reading -------------------------------------------------

  private views(where: string, ...p: Val[]): T.BookingView[] {
    const rows = this.db.all<T.Booking & { apartment: string; guest: string | null; phone: string | null; extras_total: number; paid: number }>(`
      SELECT b.*, a.name AS apartment, g.name AS guest, g.phone AS phone,
        COALESCE((SELECT SUM(qty * unit_price) FROM extras e WHERE e.booking_id = b.id), 0) AS extras_total,
        COALESCE((SELECT SUM(CASE kind WHEN 'refund' THEN -amount ELSE amount END) FROM payments p WHERE p.booking_id = b.id), 0) AS paid
      FROM bookings b JOIN apartments a ON a.id = b.apartment_id LEFT JOIN guests g ON g.id = b.guest_id
      WHERE ${where}`, ...p);
    return rows.map((b) => {
      const total = b.rent + b.cleaning + b.extras_total;
      const s = schedule(total, b.paid, officeDay(new Date(b.created_at)), b.arrival, this.today);
      const live = b.kind === 'stay' && b.status !== 'cancelled';
      return {
        ...b, total, deposit: s.deposit, deposit_due: s.depositDue, balance_due: s.balanceDue,
        outstanding: live ? s.outstanding : 0, overdue: live ? s.overdue : 0,
      };
    });
  }

  private booking(id: number): T.BookingView {
    const b = this.views('b.id = ?', id)[0];
    if (!b) throw new RuleError('This record no longer exists.', {}, 404);
    return b;
  }
  private stay(id: number, ...allowed: T.Status[]): T.BookingView {
    const b = this.booking(id);
    if (b.kind !== 'stay' || !allowed.includes(b.status)) throw new RuleError('This cannot be done at the current stage of the booking.');
    return b;
  }

  private cleaningRows(where: string, ...p: Val[]) {
    return this.db.all<T.Cleaning>(`
      SELECT c.*, a.name AS apartment, (SELECT MIN(b.arrival) FROM bookings b WHERE b.apartment_id = c.apartment_id
        AND b.kind = 'stay' AND b.status = 'confirmed' AND b.arrival >= c.date) AS next_arrival
      FROM cleanings c JOIN apartments a ON a.id = c.apartment_id WHERE ${where} ORDER BY c.date, a.name`, ...p);
  }

  /** Paid money above the non-refundable deposit can go back after a cancellation. */
  private refundable(b: T.BookingView) {
    return b.status === 'cancelled' ? Math.max(0, b.paid - pct(b.total, DEPOSIT_PCT)) : 0;
  }

  bookingDetail(id: number): T.BookingDetail {
    const booking = this.booking(id);
    return {
      booking,
      extras: this.db.all<T.Extra>('SELECT code, qty, unit_price FROM extras WHERE booking_id = ? ORDER BY code', id),
      payments: this.db.all<T.Payment>('SELECT id, kind, method, amount, paid_on FROM payments WHERE booking_id = ? ORDER BY paid_on, rowid', id),
      cleaning: this.cleaningRows('c.booking_id = ?', id)[0] ?? null,
      refundable: this.refundable(booking),
    };
  }

  todayView(): T.Today {
    const t = this.today;
    return {
      today: t,
      arrivals: this.views("b.kind = 'stay' AND b.status = 'confirmed' AND b.arrival <= ? ORDER BY b.arrival, a.name", t)
        .map((b) => ({ ...b, ready: !this.dirty(b.apartment_id, t) })),
      departures: this.views("b.kind = 'stay' AND b.status = 'checked_in' AND b.departure <= ? ORDER BY b.departure, a.name", t),
      cleanings: this.cleaningRows('c.done = 0 AND c.date <= ?', t),
      overdue: this.views("b.kind = 'stay' AND b.status IN ('confirmed','checked_in','checked_out') ORDER BY b.arrival").filter((b) => b.overdue > 0),
      enquiries: this.enquiries("e.status = 'new' ORDER BY e.created_at"),
      in_house: this.one<{ n: number }>("SELECT COUNT(*) AS n FROM bookings WHERE status = 'checked_in'").n,
      apartments: this.one<{ n: number }>('SELECT COUNT(*) AS n FROM apartments').n,
    };
  }

  calendar(from: string, days: number): T.CalendarData {
    return {
      today: this.today, from, days, apartments: this.apartments(),
      bookings: this.views("b.status <> 'cancelled' AND b.arrival < ? AND b.departure > ? ORDER BY b.arrival", addDays(from, days), from),
    };
  }

  // ---- Availability and price --------------------------------------------

  apartments() { return this.db.all<T.Apartment>('SELECT * FROM apartments ORDER BY name'); }

  private checkDates(arrival: string, departure: string) {
    if (!isDate(arrival) || !isDate(departure)) throw new RuleError('Enter both dates.', {}, 400);
    if (departure <= arrival) throw new RuleError('Departure has to be after arrival.', {}, 400);
    if (daysBetween(arrival, departure) > MAX_NIGHTS) throw new RuleError('A booking can last at most {n} nights.', { n: MAX_NIGHTS }, 400);
  }

  private clash(apartmentId: number, arrival: string, departure: string, except = 0) {
    return this.db.all<{ arrival: string; departure: string }>(
      "SELECT arrival, departure FROM bookings WHERE apartment_id = ? AND status <> 'cancelled' AND arrival < ? AND departure > ? AND id <> ? ORDER BY arrival LIMIT 1",
      apartmentId, departure, arrival, except)[0];
  }

  availability(arrival: string, departure: string, guests: number, except = 0): T.Option[] {
    this.checkDates(arrival, departure);
    const rank = { '': 0, short: 1, small: 2, taken: 3 };
    return this.apartments().map((apartment): T.Option => {
      const p = price(apartment, arrival, departure);
      const why = this.clash(apartment.id, arrival, departure, except) ? 'taken'
        : guests > apartment.max_guests ? 'small' : p.nights < apartment.min_nights ? 'short' : '';
      return { apartment, free: !why, why, ...p };
    }).sort((a, b) => rank[a.why] - rank[b.why] || a.total - b.total);
  }

  /** Throws the reason if the apartment cannot take this stay; returns the price if it can. */
  private offer(apartmentId: number, arrival: string, departure: string, guests: number, except = 0) {
    this.checkDates(arrival, departure);
    const a = this.one<T.Apartment>('SELECT * FROM apartments WHERE id = ?', apartmentId);
    const c = this.clash(apartmentId, arrival, departure, except);
    if (c) throw new RuleError('{apartment} is already taken from {from} to {to}.', { apartment: a.name, from: c.arrival, to: c.departure });
    if (guests > a.max_guests) throw new RuleError('{apartment} sleeps {n} at most.', { apartment: a.name, n: a.max_guests });
    const p = price(a, arrival, departure);
    if (p.nights < a.min_nights) throw new RuleError('{apartment} has a minimum stay of {n} nights.', { apartment: a.name, n: a.min_nights });
    return { apartment: a, ...p };
  }

  // ---- Bookings: changing ------------------------------------------------

  createBooking(stay: StayInput, guest: GuestInput): number {
    return this.db.tx(() => {
      const o = this.offer(stay.apartmentId, stay.arrival, stay.departure, stay.guests);
      return this.addStay(stay, this.guestFor(guest), o.rent, o.cleaning);
    });
  }

  private addStay(s: StayInput, guestId: number, rent: number, cleaning: number): number {
    if (s.arrival < this.today) throw new RuleError('The arrival date has already passed.');
    const owner = this.one<T.Owner>('SELECT o.* FROM owners o JOIN apartments a ON a.owner_id = o.id WHERE a.id = ?', s.apartmentId);
    const id = this.insert('bookings', {
      kind: 'stay', apartment_id: s.apartmentId, guest_id: guestId, arrival: s.arrival, departure: s.departure, guests: s.guests,
      channel: s.channel, channel_pct: CHANNELS[s.channel], commission_pct: owner.commission_pct,
      status: 'confirmed', rent, cleaning, created_at: this.now,
    });
    this.insert('cleanings', { booking_id: id, apartment_id: s.apartmentId, date: s.departure });
    this.log('booked', guestId, id);
    return id;
  }

  /** Changing dates or apartment gives a new price at current rates. Extras stay as they are. */
  move(id: number, to: Omit<StayInput, 'channel'>) {
    this.db.tx(() => {
      const b = this.stay(id, 'confirmed');
      if (to.arrival < this.today) throw new RuleError('The arrival date has already passed.');
      const o = this.offer(to.apartmentId, to.arrival, to.departure, to.guests, id);
      const owner = this.one<T.Owner>('SELECT * FROM owners WHERE id = ?', o.apartment.owner_id);
      this.db.run('UPDATE bookings SET apartment_id = ?, arrival = ?, departure = ?, guests = ?, rent = ?, cleaning = ?, commission_pct = ? WHERE id = ?',
        to.apartmentId, to.arrival, to.departure, to.guests, o.rent, o.cleaning, owner.commission_pct, id);
      this.db.run('UPDATE cleanings SET apartment_id = ?, date = ? WHERE booking_id = ?', to.apartmentId, to.departure, id);
      if (this.booking(id).outstanding < 0) throw new RuleError('The new stay costs less than the guest has already paid. Cancel this booking and make a new one.');
      this.log('moved', b.guest_id, id, `${b.apartment}, ${b.arrival} – ${b.departure}`);
    });
  }

  cancel(id: number) {
    this.db.tx(() => {
      const b = this.stay(id, 'confirmed');
      this.db.run("UPDATE bookings SET status = 'cancelled' WHERE id = ?", id);
      this.db.run('DELETE FROM cleanings WHERE booking_id = ?', id);
      this.log('cancelled', b.guest_id, id);
    });
  }

  private dirty(apartmentId: number, by: string) {
    return this.db.all('SELECT 1 FROM cleanings WHERE apartment_id = ? AND done = 0 AND date <= ? LIMIT 1', apartmentId, by).length > 0;
  }

  checkIn(id: number) {
    this.db.tx(() => {
      const b = this.stay(id, 'confirmed');
      if (b.arrival > this.today) throw new RuleError('Check-in opens on the day of arrival.');
      if (b.outstanding > 0) throw new RuleError('Take the open balance before handing over the keys.');
      if (this.dirty(b.apartment_id, this.today)) throw new RuleError('{apartment} has not been cleaned yet.', { apartment: b.apartment });
      this.db.run("UPDATE bookings SET status = 'checked_in', damage_status = 'held' WHERE id = ?", id);
      this.log('checked_in', b.guest_id, id);
    });
  }

  checkOut(id: number, kept: number, note: string) {
    this.db.tx(() => {
      const b = this.stay(id, 'checked_in');
      if (b.outstanding > 0) throw new RuleError('Take the open balance before check-out.');
      if (kept < 0 || kept > DAMAGE_DEPOSIT) throw new RuleError('You can keep at most the damage deposit.', {}, 400);
      if (kept > 0 && !note) throw new RuleError('Write down what was damaged.', {}, 400);
      this.db.run("UPDATE bookings SET status = 'checked_out', damage_status = ?, damage_kept = ?, damage_note = ? WHERE id = ?",
        kept ? 'part_kept' : 'returned', kept, kept ? note : null, id);
      // A guest who leaves early: the apartment can be cleaned today. The nights stay booked, as they are paid for.
      if (b.departure > this.today) this.db.run('UPDATE cleanings SET date = ? WHERE booking_id = ?', this.today, id);
      this.log('checked_out', b.guest_id, id, kept ? note : '');
    });
  }

  setExtra(id: number, code: ExtraCode, qty: number) {
    this.db.tx(() => {
      this.stay(id, 'confirmed', 'checked_in');
      if (qty === 0) this.db.run('DELETE FROM extras WHERE booking_id = ? AND code = ?', id, code);
      else this.db.run('INSERT INTO extras (booking_id, code, qty, unit_price) VALUES (?,?,?,?) ON CONFLICT (booking_id, code) DO UPDATE SET qty = excluded.qty',
        id, code, qty, EXTRAS[code].price);
      if (this.booking(id).outstanding < 0) throw new RuleError('This is already paid for, so it cannot be removed here.');
    });
  }

  /** `key` is made by the browser for each payment form, so sending the form twice records it once. */
  pay(id: number, key: string, kind: 'payment' | 'refund', method: string, amount: number) {
    this.db.tx(() => {
      if (this.db.all('SELECT 1 FROM payments WHERE id = ?', key).length) return;
      const b = this.booking(id);
      if (b.kind !== 'stay') throw new RuleError('This cannot be done at the current stage of the booking.');
      const limit = kind === 'refund' ? this.refundable(b) : b.outstanding;
      if (amount > limit) throw new RuleError(kind === 'refund' ? 'That is more than can be refunded.' : 'That is more than the guest still owes.');
      this.db.run('INSERT INTO payments (id, booking_id, kind, method, amount, paid_on) VALUES (?,?,?,?,?,?)', key, id, kind, method, amount, this.today);
      this.log(kind, b.guest_id, id, String(amount));
    });
  }

  block(apartmentId: number, arrival: string, departure: string, reason: string): number {
    return this.db.tx(() => {
      this.checkDates(arrival, departure);
      if (departure <= this.today) throw new RuleError('These dates have already passed.');
      const a = this.one<T.Apartment>('SELECT * FROM apartments WHERE id = ?', apartmentId);
      const c = this.clash(apartmentId, arrival, departure);
      if (c) throw new RuleError('{apartment} is already taken from {from} to {to}.', { apartment: a.name, from: c.arrival, to: c.departure });
      return this.insert('bookings', { kind: 'block', apartment_id: apartmentId, arrival, departure, status: 'confirmed', reason, created_at: this.now });
    });
  }

  unblock(id: number) {
    if (this.booking(id).kind !== 'block') throw new RuleError('This cannot be done at the current stage of the booking.');
    this.db.run('DELETE FROM bookings WHERE id = ?', id);
  }

  setCleaning(id: number, done: boolean, cleaner: string | null) {
    const c = this.one<{ booking_id: number }>('SELECT booking_id FROM cleanings WHERE id = ?', id);
    if (done && this.booking(c.booking_id).status !== 'checked_out') throw new RuleError('Check the guest out first.');
    this.db.run('UPDATE cleanings SET done = ?, cleaner = ? WHERE id = ?', done ? 1 : 0, cleaner, id);
  }

  // ---- Enquiries ---------------------------------------------------------

  enquiries(where = '1 = 1 ORDER BY e.created_at DESC, e.id DESC', ...p: Val[]): T.Enquiry[] {
    const rows = this.db.all<Omit<T.Enquiry, 'reply'> & { area: string }>(`
      SELECT e.*, g.name AS guest, g.email, g.phone, g.language, a.name AS apartment, a.area
      FROM enquiries e JOIN guests g ON g.id = e.guest_id LEFT JOIN apartments a ON a.id = e.apartment_id WHERE ${where}`, ...p);
    return rows.map(({ area, ...e }) => {
      const total = (e.quote_rent ?? 0) + (e.quote_cleaning ?? 0);
      return {
        ...e, reply: e.apartment ? quoteMessage(e.language, {
          name: e.guest, apartment: e.apartment, area, arrival: e.arrival, departure: e.departure,
          nights: daysBetween(e.arrival, e.departure), total, deposit: pct(total, DEPOSIT_PCT),
        }) : null,
      };
    });
  }

  private enquiry(id: number, ...allowed: T.Enquiry['status'][]) {
    const e = this.enquiries('e.id = ?', id)[0];
    if (!e) throw new RuleError('This record no longer exists.', {}, 404);
    if (!allowed.includes(e.status)) throw new RuleError('This enquiry is already closed.');
    return e;
  }

  createEnquiry(e: { arrival: string; departure: string; guests: number; message: string; source: string }, guest: GuestInput): number {
    return this.db.tx(() => {
      this.checkDates(e.arrival, e.departure);
      if (e.arrival < this.today) throw new RuleError('The arrival date has already passed.');
      const guestId = this.guestFor(guest);
      const id = this.insert('enquiries', { ...e, guest_id: guestId, status: 'new', created_at: this.now });
      this.log('enquiry', guestId, null, e.message);
      return id;
    });
  }

  quote(id: number, apartmentId: number) {
    this.db.tx(() => {
      const e = this.enquiry(id, 'new', 'quoted');
      const o = this.offer(apartmentId, e.arrival, e.departure, e.guests);
      this.db.run("UPDATE enquiries SET status = 'quoted', apartment_id = ?, quote_rent = ?, quote_cleaning = ?, quoted_at = ? WHERE id = ?",
        apartmentId, o.rent, o.cleaning, this.now, id);
      this.log('quoted', e.guest_id, null, o.apartment.name);
    });
  }

  /** The guest gets the price that was quoted, even if rates changed since. The dates are checked again. */
  bookEnquiry(id: number): number {
    return this.db.tx(() => {
      const e = this.enquiry(id, 'quoted');
      this.offer(e.apartment_id!, e.arrival, e.departure, e.guests);
      const bookingId = this.addStay(
        { apartmentId: e.apartment_id!, arrival: e.arrival, departure: e.departure, guests: e.guests, channel: 'direct' },
        e.guest_id, e.quote_rent!, e.quote_cleaning!);
      this.db.run("UPDATE enquiries SET status = 'booked', booking_id = ? WHERE id = ?", bookingId, id);
      return bookingId;
    });
  }

  loseEnquiry(id: number, reason: string) {
    this.db.tx(() => {
      const e = this.enquiry(id, 'new', 'quoted');
      this.db.run("UPDATE enquiries SET status = 'lost', lost_reason = ? WHERE id = ?", reason, id);
      this.log('lost', e.guest_id, null, reason);
    });
  }

  // ---- Guests ------------------------------------------------------------

  /** The same email means the same person, so returning guests keep one history. */
  private guestFor(g: GuestInput): number {
    const email = g.email?.toLowerCase() || null;
    const known = email ? this.db.all<T.Guest>('SELECT * FROM guests WHERE email = ?', email)[0] : undefined;
    if (known) {
      if (!known.phone && g.phone) this.db.run('UPDATE guests SET phone = ? WHERE id = ?', g.phone, known.id);
      return known.id;
    }
    return this.insert('guests', { name: g.name, email, phone: g.phone || null, language: g.language ?? 'en', created_at: this.now });
  }

  guests(): T.GuestRow[] {
    return this.db.all<T.GuestRow>(`
      SELECT g.*, COUNT(b.id) AS stays,
        MAX(CASE WHEN b.status = 'checked_out' THEN b.departure END) AS last_departure,
        MIN(CASE WHEN b.status = 'confirmed' THEN b.arrival END) AS next_arrival,
        COALESCE(SUM((SELECT SUM(CASE p.kind WHEN 'refund' THEN -p.amount ELSE p.amount END) FROM payments p WHERE p.booking_id = b.id)), 0) AS spent
      FROM guests g LEFT JOIN bookings b ON b.guest_id = g.id AND b.status <> 'cancelled'
      WHERE g.erased = 0 GROUP BY g.id ORDER BY g.name`);
  }

  guestDetail(id: number): T.GuestDetail {
    return {
      guest: this.one<T.Guest>('SELECT * FROM guests WHERE id = ?', id),
      bookings: this.views('b.guest_id = ? ORDER BY b.arrival DESC', id),
      enquiries: this.enquiries('e.guest_id = ? ORDER BY e.created_at DESC', id),
      activity: this.db.all<T.Activity>('SELECT id, booking_id, at, kind, text FROM activity WHERE guest_id = ? ORDER BY at DESC, id DESC LIMIT 100', id),
    };
  }

  private activeGuest(id: number) {
    const g = this.one<T.Guest>('SELECT * FROM guests WHERE id = ?', id);
    if (g.erased) throw new RuleError('This record no longer exists.', {}, 404);
    return g;
  }

  updateGuest(id: number, g: Required<GuestInput>) {
    this.activeGuest(id);
    const email = g.email?.toLowerCase() || null;
    if (email && this.db.all('SELECT 1 FROM guests WHERE email = ? AND id <> ?', email, id).length) throw new RuleError('Another guest already uses this email.');
    this.db.run('UPDATE guests SET name = ?, email = ?, phone = ?, language = ? WHERE id = ?', g.name, email, g.phone || null, g.language, id);
  }

  addNote(id: number, text: string) { this.activeGuest(id); this.log('note', id, null, text); }

  /** Removes the person and keeps the bookings, because the accounts still need the amounts. */
  eraseGuest(id: number) {
    this.db.tx(() => {
      this.activeGuest(id);
      if (this.db.all("SELECT 1 FROM bookings WHERE guest_id = ? AND status IN ('confirmed','checked_in')", id).length)
        throw new RuleError('This guest has an open booking. Finish or cancel it first.');
      this.db.run("UPDATE guests SET name = '', email = NULL, phone = NULL, erased = 1 WHERE id = ?", id);
      this.db.run("UPDATE enquiries SET message = '', status = CASE WHEN status IN ('new','quoted') THEN 'lost' ELSE status END WHERE guest_id = ?", id);
      this.db.run('UPDATE bookings SET damage_note = NULL WHERE guest_id = ?', id);
      this.db.run('DELETE FROM activity WHERE guest_id = ?', id);
    });
  }

  // ---- Owners ------------------------------------------------------------

  addOwner(name: string, email: string, commission_pct: number) { return this.insert('owners', { name, email: email || null, commission_pct }); }

  addApartment(a: Omit<T.Apartment, 'id'>) {
    this.one('SELECT id FROM owners WHERE id = ?', a.owner_id);
    if (this.db.all('SELECT 1 FROM apartments WHERE name = ?', a.name).length) throw new RuleError('There is already an apartment with this name.');
    return this.insert('apartments', { ...a });
  }

  updateRates(id: number, r: Pick<T.Apartment, 'rate_low' | 'rate_mid' | 'rate_high' | 'cleaning_fee' | 'min_nights'>) {
    this.one('SELECT id FROM apartments WHERE id = ?', id);
    this.db.run('UPDATE apartments SET rate_low = ?, rate_mid = ?, rate_high = ?, cleaning_fee = ?, min_nights = ? WHERE id = ?',
      r.rate_low, r.rate_mid, r.rate_high, r.cleaning_fee, r.min_nights, id);
  }

  /** Stays that ended in the month. Portal fee comes off the rent first, the company's commission off what is left. */
  statements(month: string): T.Statement[] {
    const apartments = this.apartments();
    return this.db.all<T.Owner>('SELECT * FROM owners ORDER BY name').map((owner) => {
      const lines = this.views("b.kind = 'stay' AND b.status = 'checked_out' AND a.owner_id = ? AND substr(b.departure, 1, 7) = ? ORDER BY b.departure, b.id", owner.id, month)
        .map((b): T.StatementLine => {
          const channel_fee = pct(b.rent, b.channel_pct);
          const commission = pct(b.rent - channel_fee, b.commission_pct);
          return {
            booking_id: b.id, apartment: b.apartment, arrival: b.arrival, departure: b.departure, channel: b.channel,
            rent: b.rent, channel_fee, commission, payout: b.rent - channel_fee - commission,
          };
        });
      const sum = (k: 'rent' | 'channel_fee' | 'commission' | 'payout') => lines.reduce((n, l) => n + l[k], 0);
      return {
        owner, apartments: apartments.filter((a) => a.owner_id === owner.id), lines,
        rent: sum('rent'), channel_fee: sum('channel_fee'), commission: sum('commission'), payout: sum('payout'),
      };
    });
  }
}
