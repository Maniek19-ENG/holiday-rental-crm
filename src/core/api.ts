import { Crm, type GuestInput } from './crm';
import { addDays, isDate } from './dates';
import { type Db, RuleError } from './db';
import { CHANNELS, type Channel, EXTRAS, type ExtraCode } from './pricing';
import { seed } from './seed';
import type { Lang } from './types';

export interface Reply { status: number; body: unknown }
type Body = Record<string, unknown>;

// Nothing from outside is trusted: every field goes through one of these.
const bad = (field: string) => new RuleError('Check this field: {field}.', { field }, 400);
function text(b: Body, k: string, max: number, required = true): string {
  const v = b[k] ?? '';
  if (typeof v !== 'string' || v.length > max || (required && !v.trim())) throw bad(k);
  return v.trim();
}
function int(b: Body, k: string, min: number, max: number): number {
  const v = b[k];
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw bad(k);
  return v;
}
function oneOf<V extends string>(b: Body, k: string, allowed: readonly V[]): V {
  if (!allowed.includes(b[k] as V)) throw bad(k);
  return b[k] as V;
}
function date(b: Body, k: string): string {
  const v = b[k];
  if (!isDate(v)) throw bad(k);
  return v;
}
function email(b: Body): string {
  const v = text(b, 'email', 120, false);
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw bad('email');
  return v;
}
function guest(v: unknown): Required<GuestInput> {
  if (!v || typeof v !== 'object') throw bad('guest');
  const b = v as Body;
  const phone = text(b, 'phone', 30, false);
  if (phone && !/^[+\d][\d ()-]{4,}$/.test(phone)) throw bad('phone');
  return { name: text(b, 'name', 80), email: email(b), phone, language: oneOf<Lang>(b, 'language', ['en', 'pl', 'es']) };
}
const stay = (b: Body) => ({ apartmentId: int(b, 'apartmentId', 1, 1e9), arrival: date(b, 'arrival'), departure: date(b, 'departure'), guests: int(b, 'guests', 1, 20) });

const rates = (b: Body) => ({
  rate_low: int(b, 'rate_low', 1000, 1e6), rate_mid: int(b, 'rate_mid', 1000, 1e6), rate_high: int(b, 'rate_high', 1000, 1e6),
  cleaning_fee: int(b, 'cleaning_fee', 0, 1e6), min_nights: int(b, 'min_nights', 1, 60),
});

/** One entry point for every request. The Worker, the tests and the browser demo all call this. */
export function handle(db: Db, method: string, url: string, input: unknown, { clock, demo = false }: { clock?: () => Date; demo?: boolean } = {}): Reply {
  const crm = new Crm(db, clock);
  const u = new URL(url, 'http://crm');
  const b = (input && typeof input === 'object' ? input : {}) as Body;
  const [root, rawId, action] = u.pathname.split('/').filter(Boolean);
  const id = Number(rawId);
  const ok = (body: unknown = { ok: true }): Reply => ({ status: 200, body });
  const q = (k: string) => u.searchParams.get(k) ?? '';

  try {
    if (rawId !== undefined && !Number.isSafeInteger(id)) throw new RuleError('Not found.', {}, 404);
    switch (`${method} /${root}${rawId !== undefined ? '/:id' : ''}${action ? '/' + action : ''}`) {
      case 'GET /today': return ok(crm.todayView());
      case 'GET /calendar': {
        const from = q('from') || addDays(crm.today, -3);
        if (!isDate(from)) throw bad('from');
        return ok(crm.calendar(from, Math.min(92, Math.max(7, Number(q('days')) || 35))));
      }
      case 'GET /availability': return ok(crm.availability(q('arrival'), q('departure'), Number(q('guests')) || 1, Number(q('except')) || 0));

      case 'GET /enquiries': return ok(crm.enquiries());
      case 'POST /enquiries': return ok({ id: crm.createEnquiry({
        arrival: date(b, 'arrival'), departure: date(b, 'departure'), guests: int(b, 'guests', 1, 20),
        message: text(b, 'message', 2000, false), source: oneOf(b, 'source', ['website', 'whatsapp', 'phone', 'email']),
      }, guest(b.guest)) });
      case 'POST /enquiries/:id/quote': crm.quote(id, int(b, 'apartmentId', 1, 1e9)); return ok();
      case 'POST /enquiries/:id/book': return ok({ id: crm.bookEnquiry(id) });
      case 'POST /enquiries/:id/lost': crm.loseEnquiry(id, oneOf(b, 'reason', ['price', 'dates', 'no_reply', 'other'])); return ok();

      case 'POST /bookings': return ok({ id: crm.createBooking({ ...stay(b), channel: oneOf(b, 'channel', Object.keys(CHANNELS) as Channel[]) }, guest(b.guest)) });
      case 'GET /bookings/:id': return ok(crm.bookingDetail(id));
      case 'POST /bookings/:id/move': crm.move(id, stay(b)); return ok();
      case 'POST /bookings/:id/cancel': crm.cancel(id); return ok();
      case 'POST /bookings/:id/check-in': crm.checkIn(id); return ok();
      case 'POST /bookings/:id/check-out': crm.checkOut(id, int(b, 'kept', 0, 1e7), text(b, 'note', 500, false)); return ok();
      case 'POST /bookings/:id/extras': crm.setExtra(id, oneOf(b, 'code', Object.keys(EXTRAS) as ExtraCode[]), int(b, 'qty', 0, 20)); return ok();
      case 'POST /bookings/:id/payments':
        crm.pay(id, text(b, 'key', 40), oneOf(b, 'kind', ['payment', 'refund']), oneOf(b, 'method', ['transfer', 'card', 'cash', 'portal']), int(b, 'amount', 1, 1e8));
        return ok();
      case 'POST /blocks': return ok({ id: crm.block(int(b, 'apartmentId', 1, 1e9), date(b, 'arrival'), date(b, 'departure'), oneOf(b, 'reason', ['owner', 'repair'])) });
      case 'DELETE /blocks/:id': crm.unblock(id); return ok();
      case 'POST /cleanings/:id': crm.setCleaning(id, b.done === true, text(b, 'cleaner', 60, false) || null); return ok();

      case 'GET /guests': return ok(crm.guests());
      case 'GET /guests/:id': return ok(crm.guestDetail(id));
      case 'POST /guests/:id': crm.updateGuest(id, guest(b)); return ok();
      case 'POST /guests/:id/notes': crm.addNote(id, text(b, 'text', 1000)); return ok();
      case 'POST /guests/:id/erase': crm.eraseGuest(id); return ok();

      case 'GET /statements':
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(q('month'))) throw bad('month');
        return ok(crm.statements(q('month')));
      case 'POST /owners': return ok({ id: crm.addOwner(text(b, 'name', 80), email(b), int(b, 'commission_pct', 0, 100)) });
      case 'POST /apartments': return ok({ id: crm.addApartment({
        name: text(b, 'name', 60), area: text(b, 'area', 60), bedrooms: int(b, 'bedrooms', 0, 20), max_guests: int(b, 'max_guests', 1, 20),
        owner_id: int(b, 'owner_id', 1, 1e9), ...rates(b),
      }) });
      case 'POST /apartments/:id': crm.updateRates(id, rates(b)); return ok();
      case 'POST /reset':
        if (!demo) throw new RuleError('Not found.', {}, 404);
        seed(db, clock?.() ?? new Date());
        return ok();
      default: throw new RuleError('Not found.', {}, 404);
    }
  } catch (e) {
    if (e instanceof RuleError) return { status: e.status, body: { error: e.message, params: e.params } };
    throw e;
  }
}
